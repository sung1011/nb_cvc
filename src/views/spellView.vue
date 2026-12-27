<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { PHONEMES, SHORT_VOWEL_KEY, type VowelLetter } from '../data/phonemes'
import { STAGES, type WordEntry } from '../data/wordBank'
import { preloadWordAssets } from '../logic/mediaPreloader'
import type { PlayKind } from '../logic/playKind'
import { buildSpellRound, type BuilderTile, type SpellProblem } from '../logic/problems'
import {
  makeRoundSignature,
  restoreSpellCheckpoint,
  serializeSpellCheckpoint,
} from '../logic/roundCheckpoint'
import {
  playCorrectChime,
  playMagicZap,
  playSoftNudge,
  playTileTap,
  warmSoundEffects,
} from '../logic/soundEffects'
import { cancelSpeech, playBlendSequence, playPhoneme, playWord } from '../logic/speechEngine'
import { usePlayShortcuts } from '../logic/usePlayShortcuts'
import type { AppSession } from '../session/appSession'

const props = defineProps<{
  session: AppSession
}>()

const emit = defineEmits<{
  openAtlas: []
  goMode: [mode: PlayKind]
}>()

const problems = ref<SpellProblem[]>([])
const index = ref(0)
const solved = ref(false)
const finished = ref(false)
const totalMisses = ref(0)

// Vowel-fill sub-state (warm-up)
const wrongVowel = ref<'' | VowelLetter>('')
const wrongVowelCount = ref(0)

// Full-word tile-builder sub-state (level-up)
const placed = ref<BuilderTile[]>([])
const activeSlotIdx = ref(-1)
const wrongTileId = ref('')
const missesOnSlot = ref(0)
const cardHadMiss = ref(false)

let cancelSeq: (() => void) | null = null

const current = computed(() => problems.value[index.value] ?? null)
const placedIds = computed(() => new Set(placed.value.map((t) => t.id)))
const stageMeta = computed(() => {
  const s = current.value?.word.stage ?? 1
  return STAGES.find((m) => m.id === s) ?? STAGES[0]!
})
const progressBadgeLabel = computed(() => {
  const cur = current.value
  if (!cur) return stageMeta.value.shortLabel
  return cur.kind === 'vowel'
    ? `热身·补元音 · ${stageMeta.value.shortLabel}`
    : `进阶·拼全词 · ${stageMeta.value.shortLabel}`
})
const practicedWords = computed<WordEntry[]>(() => problems.value.map((p) => p.word))
const earnedStars = computed(() => (totalMisses.value === 0 ? 3 : totalMisses.value <= 2 ? 2 : 1))

function roundSignature() {
  return makeRoundSignature(
    props.session.state.activeStages,
    props.session.state.roundSize,
    props.session.state.includeExtraWords,
  )
}

function startNewRound(clearSaved = true) {
  cancelSeq?.()
  cancelSpeech()
  if (clearSaved) props.session.clearModeCheckpoint('spell')
  problems.value = buildSpellRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
    includeExtra: props.session.state.includeExtraWords,
  })
  index.value = 0
  totalMisses.value = 0
  finished.value = false
  setupCard()
}

function initOrRestoreRound() {
  const restored = restoreSpellCheckpoint(
    props.session.getModeCheckpoint('spell'),
    roundSignature(),
    props.session.state.activeStages,
    props.session.state.includeExtraWords,
  )
  if (restored) {
    cancelSeq?.()
    cancelSpeech()
    problems.value = restored.problems
    index.value = restored.index
    totalMisses.value = restored.misses
    finished.value = false
    setupCard()
    props.session.announceCheckpointRestored('spell', restored.index + 1, restored.problems.length)
    return
  }
  startNewRound(true)
}

function setupCard() {
  cancelSeq?.()
  cancelSpeech()
  solved.value = false
  wrongVowel.value = ''
  wrongVowelCount.value = 0
  placed.value = []
  activeSlotIdx.value = -1
  wrongTileId.value = ''
  missesOnSlot.value = 0
  cardHadMiss.value = false
  const cur = current.value
  if (!cur) return
  preloadWordAssets([problems.value[index.value + 1]?.word])
  window.setTimeout(() => {
    if (current.value?.id === cur.id) {
      void playWord(cur.word.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
    }
  }, 240)
}

// ==================== Warm-up: Fill Middle Short Vowel ====================
function pickVowel(v: VowelLetter) {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.kind !== 'vowel' || solved.value) return
  if (v === cur.word.vowel) {
    solved.value = true
    playCorrectChime()
    props.session.recordOutcome(cur.word.id, wrongVowelCount.value === 0, 'spell')
    window.setTimeout(() => {
      void playWord(cur.word.id)
    }, 220)
  } else {
    wrongVowel.value = v
    wrongVowelCount.value += 1
    totalMisses.value += 1
    playSoftNudge()
    props.session.recordOutcome(cur.word.id, false, 'spell')
    void playPhoneme(SHORT_VOWEL_KEY[v])
    window.setTimeout(() => {
      if (wrongVowel.value === v) wrongVowel.value = ''
    }, 520)
  }
}

function playHintVowel() {
  warmSoundEffects()
  const cur = current.value
  if (!cur) return
  void playPhoneme(SHORT_VOWEL_KEY[cur.word.vowel], { rate: 0.85 })
}

// ==================== Level-up: Full-word Magnetic Tile Builder ====================
function playWrongTileSound(tile: BuilderTile) {
  if (tile.isSilentE || tile.phoneme === null) {
    playMagicZap()
    return
  }
  void playPhoneme(tile.phoneme)
}

function onTapPlacedSlot(sIdx: number) {
  const cur = current.value
  if (!cur || cur.kind !== 'build' || !placed.value[sIdx]) return
  warmSoundEffects()
  const specTile = cur.word.tiles[sIdx]
  if (!specTile) return
  activeSlotIdx.value = sIdx
  playTileTap(sIdx)
  if (specTile.phoneme) {
    void playPhoneme(specTile.phoneme, { rate: props.session.state.slowDefault ? 0.85 : 1 })
  } else {
    playMagicZap()
  }
  window.setTimeout(() => {
    if (activeSlotIdx.value === sIdx) activeSlotIdx.value = -1
  }, 420)
}

function tapTrayTile(tile: BuilderTile) {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.kind !== 'build' || solved.value || placedIds.value.has(tile.id)) return
  const slotIdx = placed.value.length
  const expected = cur.slots[slotIdx]
  if (tile.letter === expected) {
    placed.value = [...placed.value, tile]
    missesOnSlot.value = 0
    playTileTap(slotIdx)
    const specTile = cur.word.tiles[slotIdx]
    if (specTile?.phoneme) {
      void playPhoneme(specTile.phoneme)
    } else if (specTile?.role === 'silent-e') {
      playMagicZap()
    }
    if (placed.value.length === cur.slots.length) {
      solved.value = true
      if (cur.word.kind === 'cvce') playMagicZap()
      else playCorrectChime()
      props.session.recordOutcome(cur.word.id, !cardHadMiss.value, 'spell')
      window.setTimeout(() => {
        if (current.value?.id === cur.id) void playWord(cur.word.id)
      }, 360)
    }
  } else {
    wrongTileId.value = tile.id
    missesOnSlot.value += 1
    cardHadMiss.value = true
    totalMisses.value += 1
    playSoftNudge()
    props.session.recordOutcome(cur.word.id, false, 'spell')
    playWrongTileSound(tile)
    window.setTimeout(() => {
      if (wrongTileId.value === tile.id) wrongTileId.value = ''
    }, 520)
  }
}

function playSoundOutHint() {
  warmSoundEffects()
  const cur = current.value
  if (!cur) return
  cancelSeq?.()
  cancelSeq = playBlendSequence(cur.word, { slow: true })
}

function isHintedTile(tile: BuilderTile): boolean {
  const cur = current.value
  if (
    !cur ||
    cur.kind !== 'build' ||
    solved.value ||
    missesOnSlot.value < 2 ||
    placedIds.value.has(tile.id)
  ) {
    return false
  }
  const expected = cur.slots[placed.value.length]
  return tile.letter === expected
}

function nextCard() {
  warmSoundEffects()
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(0, 0)
  if (index.value + 1 >= problems.value.length) {
    props.session.clearModeCheckpoint('spell')
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  index.value += 1
  props.session.saveModeCheckpoint(
    serializeSpellCheckpoint(roundSignature(), index.value, totalMisses.value, problems.value),
  )
  setupCard()
}

usePlayShortcuts({
  isEnabled: () => !finished.value && Boolean(current.value),
  onReplay: () => {
    const cur = current.value
    if (cur) void playWord(cur.word.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
  },
  onPrimary: () => {
    if (solved.value) nextCard()
  },
})

watch(
  () => [
    props.session.state.activeStages.join(','),
    props.session.state.roundSize,
    props.session.state.includeExtraWords,
  ],
  (_next, prev) => {
    if (prev === undefined) initOrRestoreRound()
    else startNewRound(true)
  },
  { immediate: true },
)

onUnmounted(() => {
  cancelSeq?.()
  cancelSpeech()
})
</script>

<template>
  <section class="mode-wrap">
    <RoundComplete
      v-if="finished"
      mode-title="③ 听音拼词"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      :show-zh="session.state.showZh"
      next-mode="read"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
      @next-step="emit('goMode', $event)"
    />

    <template v-else-if="current">
      <ProgressBeads
        :current="index + (solved ? 1 : 0)"
        :total="problems.length"
        :stage-label="progressBadgeLabel"
        :magic-accent="current.word.kind === 'cvce'"
      />

      <!-- ==================== PART A: Warm-up Vowel Ears (C _ C) ==================== -->
      <div v-if="current.kind === 'vowel'" class="story-card spell-card">
        <div class="spell-head">
          <WordPicture
            v-if="session.state.showPictures || solved"
            :word-id="current.word.id"
            size="md"
            clickable
            @tap="playWord(current.word.id)"
          />
          <div class="listen-row">
            <button
              type="button"
              class="pill-btn pill-btn--coral pill-btn--sm"
              @click="playWord(current.word.id)"
            >
              🔊 听单词
            </button>
            <button
              type="button"
              class="pill-btn pill-btn--cream pill-btn--sm"
              @click="playHintVowel"
            >
              👂 只听中间元音
            </button>
          </div>
          <p v-if="solved" class="solved-gloss anim-confetti">
            ✅ <strong>{{ current.word.word }}</strong>
            <span v-if="session.state.showIpa"> {{ current.word.ipa }}</span>
            <span v-if="session.state.showZh"> · {{ current.word.zh }}</span>
          </p>
        </div>

        <div class="tiles-row">
          <LetterTile
            :letter="current.word.tiles[0]!.letter"
            role="c"
            :ipa="current.word.tiles[0]!.ipa"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa"
            @tap="current.word.tiles[0]!.phoneme && playPhoneme(current.word.tiles[0]!.phoneme)"
          />
          <LetterTile
            :letter="solved ? current.word.tiles[1]!.letter : '?'"
            :role="solved ? 'v-short' : 'empty'"
            :ipa="solved ? current.word.tiles[1]!.ipa : '选元音'"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa"
            :active="solved"
            @tap="playHintVowel"
          />
          <LetterTile
            :letter="current.word.tiles[2]!.letter"
            role="c"
            :ipa="current.word.tiles[2]!.ipa"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa"
            @tap="current.word.tiles[2]!.phoneme && playPhoneme(current.word.tiles[2]!.phoneme)"
          />
        </div>

        <div v-if="!solved" class="vowel-tray">
          <button
            v-for="v in current.choices"
            :key="v"
            type="button"
            class="vowel-choice"
            :class="{
              'anim-wobble': wrongVowel === v,
              'vowel-choice--hint': wrongVowelCount >= 2 && v === current.word.vowel,
            }"
            @click="pickVowel(v)"
          >
            <span class="vowel-choice__letter">{{ v }}</span>
            <span v-if="session.state.showIpa" class="vowel-choice__ipa">
              {{ PHONEMES[SHORT_VOWEL_KEY[v]].ipa }}
            </span>
          </button>
        </div>

        <div v-if="solved && current.neighbors.length > 0" class="minimal-box">
          <span class="minimal-box__label">✨ 易混兄弟词（点一点听区别）：</span>
          <div class="minimal-chips">
            <button
              type="button"
              class="minimal-chip minimal-chip--now"
              @click="playWord(current.word.id)"
            >
              🔊 {{ current.word.word }}
            </button>
            <button
              v-for="n in current.neighbors"
              :key="n.id"
              type="button"
              class="minimal-chip"
              @click="playWord(n.id)"
            >
              🔊 {{ n.word }}
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== PART B: Level-up Tile Builder (Full Word) ==================== -->
      <div v-else class="story-card spell-card">
        <div class="spell-head">
          <WordPicture
            v-if="session.state.showPictures || solved"
            :word-id="current.word.id"
            size="md"
            clickable
            @tap="playWord(current.word.id)"
          />

          <div class="listen-row">
            <button
              type="button"
              class="pill-btn pill-btn--teal pill-btn--sm"
              @click="playWord(current.word.id)"
            >
              🔊 听整词
            </button>
            <button
              type="button"
              class="pill-btn pill-btn--cream pill-btn--sm"
              @click="playSoundOutHint"
            >
              💡 拆音提示
            </button>
          </div>

          <p v-if="solved" class="solved-pill anim-confetti">
            🎉 <strong>{{ current.word.word }}</strong>
            <span v-if="session.state.showIpa"> {{ current.word.ipa }}</span>
            <span v-if="session.state.showZh"> · {{ current.word.zh }}</span>
          </p>
          <p v-else class="spell-tip">
            按顺序点字母磁贴，拼出听到的单词吧！
          </p>
        </div>

        <div class="slots-row">
          <LetterTile
            v-for="(specTile, sIdx) in current.word.tiles"
            :key="`${current.id}-slot-${sIdx}`"
            :letter="placed[sIdx] ? specTile.letter : specTile.role === 'silent-e' ? 'e?' : ''"
            :role="placed[sIdx] ? specTile.role : 'empty'"
            :ipa="placed[sIdx] ? specTile.ipa : specTile.role === 'silent-e' ? '魔法位' : `${sIdx + 1}`"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa || !placed[sIdx]"
            :active="(placed.length === sIdx && !solved) || activeSlotIdx === sIdx"
            :zapped="solved && specTile.role === 'v-long'"
            :interactive="Boolean(placed[sIdx])"
            @tap="onTapPlacedSlot(sIdx)"
          />
        </div>

        <div v-if="!solved" class="tray-grid">
          <button
            v-for="tile in current.tray"
            :key="tile.id"
            type="button"
            class="tray-tile"
            :class="{
              'tray-tile--used': placedIds.has(tile.id),
              'tray-tile--vowel': session.state.showColorCode && tile.isVowel,
              'tray-tile--magic': session.state.showColorCode && tile.isSilentE,
              'tray-tile--hint': isHintedTile(tile),
              'anim-wobble': wrongTileId === tile.id,
            }"
            :disabled="placedIds.has(tile.id)"
            @click="tapTrayTile(tile)"
          >
            {{ tile.letter }}
          </button>
        </div>
      </div>

      <div v-if="solved" class="next-wrap">
        <button type="button" class="pill-btn pill-btn--teal" @click="nextCard">
          {{ index + 1 >= problems.length ? '完成本轮 ★' : '下一题 →' }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.mode-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.spell-card {
  padding: 16px 14px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.spell-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.listen-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.spell-tip {
  margin: 0;
  font-size: 0.86rem;
  color: var(--muted);
  font-weight: 600;
  text-align: center;
}

.solved-gloss {
  margin: 0;
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--teal-light);
  color: var(--teal-lip);
  font-size: 0.94rem;
}

.solved-pill {
  margin: 0;
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--gold-light);
  border: 1.5px solid #ffe08a;
  font-size: 0.96rem;
}

.tiles-row,
.slots-row {
  display: flex;
  gap: 6px;
  justify-content: center;
}

.vowel-tray {
  display: flex;
  gap: 8px;
  flex-wrap: nowrap;
  justify-content: center;
  width: 100%;
  padding-top: 4px;
}

.vowel-choice {
  flex: 1 1 0;
  max-width: 64px;
  min-width: 48px;
  height: 64px;
  border-radius: 18px;
  background: linear-gradient(180deg, #ffffff, #f7fbff);
  color: var(--ink);
  border: 1.5px solid #d6e5f3;
  box-shadow:
    0 4px 0 #d5e4f2,
    0 6px 14px rgba(45, 118, 196, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: transform 0.12s ease;
}

.vowel-choice:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #d5e4f2;
}

.vowel-choice--hint {
  border-color: var(--gold);
  background: var(--gold-light);
  box-shadow:
    0 4px 0 #e5c35a,
    0 0 0 4px rgba(255, 201, 56, 0.35);
  transform: scale(1.06);
}

.vowel-choice__letter {
  font-size: 1.9rem;
  font-weight: 700;
  line-height: 1;
}

.vowel-choice__ipa {
  font-size: 0.7rem;
  color: var(--muted);
}

.minimal-box {
  width: 100%;
  padding: 10px 12px;
  border-radius: 18px;
  background: #f2f8ff;
  border: 1.5px solid #dcebfa;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.minimal-box__label {
  font-size: 0.8rem;
  color: var(--muted);
  font-weight: 700;
}

.minimal-chips {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  justify-content: center;
}

.minimal-chip {
  padding: 5px 12px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #d5e5f5;
  box-shadow: 0 3px 8px rgba(45, 118, 196, 0.08);
  font-weight: 700;
  font-size: 0.9rem;
}

.minimal-chip--now {
  background: var(--gold-light);
  border-color: var(--gold);
}

.tray-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  max-width: 340px;
  padding-top: 4px;
}

.tray-tile {
  width: 58px;
  height: 62px;
  border-radius: 18px;
  background: linear-gradient(180deg, #ffffff, #f7fbff);
  color: var(--ink);
  border: 1.5px solid #d6e5f3;
  box-shadow:
    0 4px 0 #d5e4f2,
    0 6px 14px rgba(45, 118, 196, 0.08);
  font-family: 'Fredoka', sans-serif;
  font-size: 1.95rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.12s ease,
    opacity 0.2s ease;
}

.tray-tile:active:not(:disabled) {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #d5e4f2;
}

.tray-tile--vowel {
  background: linear-gradient(180deg, #ffffff, #fffdf6);
  border-color: #eedb9c;
  box-shadow:
    0 4px 0 #e6d7a8,
    0 0 12px rgba(255, 209, 76, 0.28);
}

.tray-tile--magic {
  background: rgba(255, 255, 255, 0.85);
  color: #8798ae;
  border: 2px dashed #bfd1e8;
  box-shadow: 0 3px 0 #dce7f5;
}

.tray-tile--used {
  opacity: 0.22;
  transform: scale(0.9);
  box-shadow: none;
}

.tray-tile--hint {
  background: var(--gold-light);
  border-color: var(--gold);
  box-shadow:
    0 4px 0 #e5c35a,
    0 0 0 4px rgba(255, 201, 56, 0.42);
  transform: scale(1.06);
}

.next-wrap {
  display: flex;
  justify-content: center;
}

@media (max-width: 420px) {
  .tray-grid {
    gap: 6px;
    max-width: 100%;
  }
  .tray-tile {
    width: 50px;
    height: 52px;
    font-size: 1.65rem;
    border-radius: 15px;
  }
  .vowel-choice {
    height: 56px;
    border-radius: 15px;
  }
  .vowel-choice__letter {
    font-size: 1.65rem;
  }
}

@media (max-height: 700px) {
  .mode-wrap {
    gap: 6px;
  }
  .spell-card {
    padding: 10px 10px 11px;
    gap: 7px;
  }
  .spell-head {
    gap: 5px;
  }
  .spell-tip {
    font-size: 0.78rem;
  }
  .solved-gloss,
  .solved-pill {
    padding: 3px 11px;
    font-size: 0.84rem;
  }
  .minimal-box {
    padding: 6px 8px;
    gap: 4px;
  }
  .minimal-box__label {
    font-size: 0.74rem;
  }
  .minimal-chips {
    gap: 5px;
  }
  .minimal-chip {
    padding: 3px 9px;
    font-size: 0.8rem;
  }
  .next-wrap .pill-btn {
    padding: 9px 18px;
    font-size: 0.9rem;
  }
}
</style>
