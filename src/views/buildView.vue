<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { SHORT_VOWEL_KEY, type PhonemeKey, type VowelLetter } from '../data/phonemes'
import { STAGES, type WordEntry } from '../data/wordBank'
import { buildTileBuildRound, type BuildProblem, type BuilderTile } from '../logic/problems'
import {
  playCorrectChime,
  playMagicZap,
  playSoftNudge,
  playTileTap,
  warmSoundEffects,
} from '../logic/soundEffects'
import { cancelSpeech, playBlendSequence, playPhoneme, playWord } from '../logic/speechEngine'
import type { AppSession } from '../session/appSession'

const props = defineProps<{
  session: AppSession
}>()

const emit = defineEmits<{
  openAtlas: []
}>()

const problems = ref<BuildProblem[]>([])
const index = ref(0)
const placed = ref<BuilderTile[]>([])
const wrongTileId = ref('')
const missesOnSlot = ref(0)
const cardHadMiss = ref(false)
const totalMisses = ref(0)
const solved = ref(false)
const finished = ref(false)

let cancelSeq: (() => void) | null = null

const current = computed(() => problems.value[index.value] ?? null)
const placedIds = computed(() => new Set(placed.value.map((t) => t.id)))
const stageMeta = computed(() => {
  const s = current.value?.word.stage ?? 1
  return STAGES.find((m) => m.id === s) ?? STAGES[0]!
})
const practicedWords = computed<WordEntry[]>(() => problems.value.map((p) => p.word))
const earnedStars = computed(() => (totalMisses.value === 0 ? 3 : totalMisses.value <= 2 ? 2 : 1))

function startNewRound() {
  cancelSeq?.()
  cancelSpeech()
  problems.value = buildTileBuildRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
  })
  index.value = 0
  totalMisses.value = 0
  finished.value = false
  setupCard()
}

function setupCard() {
  cancelSeq?.()
  cancelSpeech()
  placed.value = []
  wrongTileId.value = ''
  missesOnSlot.value = 0
  cardHadMiss.value = false
  solved.value = false
  const cur = current.value
  if (!cur) return
  window.setTimeout(() => {
    if (current.value?.id === cur.id) {
      void playWord(cur.word.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
    }
  }, 240)
}

function playLetterSound(letter: string, isSilentE: boolean) {
  if (isSilentE) {
    playMagicZap()
    return
  }
  const lower = letter.toLowerCase()
  if ('aeiou'.includes(lower)) {
    void playPhoneme(SHORT_VOWEL_KEY[lower as VowelLetter])
  } else {
    void playPhoneme(lower as PhonemeKey)
  }
}

function tapTrayTile(tile: BuilderTile) {
  warmSoundEffects()
  const cur = current.value
  if (!cur || solved.value || placedIds.value.has(tile.id)) return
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
      props.session.recordOutcome(cur.word.id, !cardHadMiss.value, 'build')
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
    props.session.recordOutcome(cur.word.id, false, 'build')
    playLetterSound(tile.letter, tile.isSilentE)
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

function nextCard() {
  warmSoundEffects()
  if (index.value + 1 >= problems.value.length) {
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  index.value += 1
  setupCard()
}

function isHintedTile(tile: BuilderTile): boolean {
  const cur = current.value
  if (!cur || solved.value || missesOnSlot.value < 2 || placedIds.value.has(tile.id)) return false
  const expected = cur.slots[placed.value.length]
  return tile.letter === expected
}

watch(
  () => [props.session.state.activeStages.join(','), props.session.state.roundSize],
  startNewRound,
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
      mode-title="磁贴拼拼乐"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
    />

    <template v-else-if="current">
      <ProgressBeads
        :current="index + (solved ? 1 : 0)"
        :total="problems.length"
        :stage-label="stageMeta.titleEn"
        :magic-accent="current.word.kind === 'cvce'"
      />

      <div class="story-card build-card">
        <div class="build-head">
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
          <p v-else class="build-tip">
            按顺序点击下面的字母磁贴，拼出听到的单词吧！
          </p>
        </div>

        <!-- Target slots -->
        <div class="slots-row">
          <LetterTile
            v-for="(specTile, sIdx) in current.word.tiles"
            :key="`${current.id}-slot-${sIdx}`"
            :letter="placed[sIdx] ? specTile.letter : specTile.role === 'silent-e' ? 'e?' : ''"
            :role="placed[sIdx] ? specTile.role : 'empty'"
            :ipa="placed[sIdx] ? specTile.ipa : specTile.role === 'silent-e' ? '魔法位' : `${sIdx + 1}`"
            :color-coded="session.state.showColorCode"
            :show-ipa="session.state.showIpa || !placed[sIdx]"
            :active="placed.length === sIdx && !solved"
            :zapped="solved && specTile.role === 'v-long'"
            :interactive="false"
          />
        </div>

        <!-- Magnetic letter tray -->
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
  gap: 14px;
}

.build-card {
  padding: 20px 16px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.build-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.listen-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.build-tip {
  margin: 0;
  font-size: 0.88rem;
  color: var(--muted);
  font-weight: 600;
  text-align: center;
}

.solved-pill {
  margin: 0;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--gold-light);
  border: 2px solid var(--gold);
  font-size: 0.98rem;
}

.slots-row {
  display: flex;
  gap: 6px;
  justify-content: center;
}

.tray-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  max-width: 340px;
  padding-top: 6px;
}

.tray-tile {
  width: 60px;
  height: 64px;
  border-radius: 15px;
  background: linear-gradient(180deg, #fffefb, #f7efe0);
  color: var(--ink);
  border: 2px solid rgba(43, 60, 56, 0.72);
  box-shadow: 0 4px 0 #d4c4a8;
  font-family: 'Fredoka', sans-serif;
  font-size: 2rem;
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
  box-shadow: 0 1px 0 #d4c4a8;
}

.tray-tile--vowel {
  background: linear-gradient(180deg, #fffdf9, #faf0e4);
  border-color: rgba(168, 92, 66, 0.58);
  box-shadow: 0 4px 0 #dec2ac;
}

.tray-tile--magic {
  background: linear-gradient(180deg, rgba(255, 253, 248, 0.94), rgba(246, 241, 252, 0.9));
  color: #7d778d;
  border: 2px dashed rgba(125, 92, 180, 0.52);
  box-shadow: 0 3px 0 #d8d0e4;
}

.tray-tile--used {
  opacity: 0.22;
  transform: scale(0.9);
  box-shadow: none;
}

.tray-tile--hint {
  background: var(--gold-light);
  border-color: var(--gold-lip);
  box-shadow:
    0 4px 0 var(--gold-lip),
    0 0 0 4px rgba(244, 183, 64, 0.5);
  transform: scale(1.06);
}

.next-wrap {
  display: flex;
  justify-content: center;
}
</style>
