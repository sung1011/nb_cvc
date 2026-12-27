<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import EchoRecorder from '../components/echoRecorder.vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { STAGES, type WordEntry } from '../data/wordBank'
import { preloadWordAssets } from '../logic/mediaPreloader'
import { buildReadRound, type ReadProblem } from '../logic/problems'
import {
  makeRoundSignature,
  restoreReadCheckpoint,
  serializeReadCheckpoint,
} from '../logic/roundCheckpoint'
import {
  playCorrectChime,
  playMagicZap,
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
}>()

const problems = ref<ReadProblem[]>([])
const index = ref(0)
const flipped = ref(false)
const finished = ref(false)
const activeTileIdx = ref(-1)
const reviewCount = ref(0)

let cancelSeq: (() => void) | null = null

const current = computed(() => problems.value[index.value] ?? null)
const stageMeta = computed(() => {
  const s = current.value?.word.stage ?? 1
  return STAGES.find((m) => m.id === s) ?? STAGES[0]!
})
const practicedWords = computed<WordEntry[]>(() => problems.value.map((p) => p.word))
const earnedStars = computed(() => (reviewCount.value === 0 ? 3 : reviewCount.value <= 2 ? 2 : 1))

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
  if (clearSaved) props.session.clearModeCheckpoint('read')
  problems.value = buildReadRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
    includeExtra: props.session.state.includeExtraWords,
  })
  index.value = 0
  reviewCount.value = 0
  flipped.value = false
  activeTileIdx.value = -1
  finished.value = false
  preloadWordAssets([problems.value[0]?.word, problems.value[1]?.word])
}

function initOrRestoreRound() {
  const restored = restoreReadCheckpoint(
    props.session.getModeCheckpoint('read'),
    roundSignature(),
  )
  if (restored) {
    cancelSeq?.()
    cancelSpeech()
    problems.value = restored.problems
    index.value = restored.index
    reviewCount.value = restored.reviewCount
    flipped.value = false
    activeTileIdx.value = -1
    finished.value = false
    preloadWordAssets([problems.value[index.value]?.word, problems.value[index.value + 1]?.word])
    props.session.announceCheckpointRestored('read', restored.index + 1, restored.problems.length)
    return
  }
  startNewRound(true)
}

function flipToVerify() {
  warmSoundEffects()
  const w = current.value?.word
  if (!w) return
  flipped.value = true
  if (w.kind === 'cvce') playMagicZap()
  else playTileTap(3)
  window.setTimeout(() => {
    void playWord(w.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
  }, 180)
}

function tapTile(idx: number) {
  warmSoundEffects()
  const w = current.value?.word
  if (!w) return
  const t = w.tiles[idx]
  if (!t) return
  activeTileIdx.value = idx
  playTileTap(idx)
  if (t.phoneme) void playPhoneme(t.phoneme)
  else playMagicZap()
  window.setTimeout(() => {
    if (activeTileIdx.value === idx) activeTileIdx.value = -1
  }, 420)
}

function playSlowBlend() {
  warmSoundEffects()
  const w = current.value?.word
  if (!w) return
  cancelSeq?.()
  cancelSeq = playBlendSequence(w, {
    slow: true,
    onStep: (i) => {
      activeTileIdx.value = i
    },
    onBlend: () => {
      activeTileIdx.value = -1
    },
  })
}

function judge(gotIt: boolean) {
  warmSoundEffects()
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(0, 0)
  const w = current.value?.word
  if (!w) return
  if (gotIt) {
    playCorrectChime()
  } else {
    reviewCount.value += 1
    playTileTap(0)
  }
  props.session.recordOutcome(w.id, gotIt, 'read')
  if (index.value + 1 >= problems.value.length) {
    props.session.clearModeCheckpoint('read')
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  cancelSeq?.()
  cancelSpeech()
  index.value += 1
  props.session.saveModeCheckpoint(
    serializeReadCheckpoint(roundSignature(), index.value, reviewCount.value, problems.value),
  )
  flipped.value = false
  activeTileIdx.value = -1
  preloadWordAssets([problems.value[index.value]?.word, problems.value[index.value + 1]?.word])
}

usePlayShortcuts({
  isEnabled: () => !finished.value && Boolean(current.value),
  onReplay: () => {
    const w = current.value?.word
    if (!w) return
    if (flipped.value) void playWord(w.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
    else flipToVerify()
  },
  onPrimary: () => {
    if (flipped.value) judge(true)
    else flipToVerify()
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
      mode-title="④ 开口自读"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      :show-zh="session.state.showZh"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
    />

    <template v-else-if="current">
      <ProgressBeads
        :current="index + (flipped ? 1 : 0)"
        :total="problems.length"
        :stage-label="stageMeta.titleEn"
        :magic-accent="current.word.kind === 'cvce'"
      />

      <div class="story-card read-card">
        <p class="read-prompt">
          {{
            flipped
              ? '👂 听听示范音，和自己刚才读的一样吗？'
              : '🗣️ 先自己大声拼读出来，再翻牌核对答案！'
          }}
        </p>

        <!-- Word tiles always visible on front for active decoding -->
        <div class="tiles-row">
          <LetterTile
            v-for="(tile, tIdx) in current.word.tiles"
            :key="`${current.id}-${tIdx}`"
            :letter="tile.letter"
            :role="tile.role"
            :ipa="tile.ipa"
            :color-coded="session.state.showColorCode"
            :show-ipa="flipped && session.state.showIpa"
            :active="activeTileIdx === tIdx"
            :zapped="flipped && tile.role === 'v-long'"
            @tap="tapTile(tIdx)"
          />
        </div>

        <!-- Kid self-recording echo box -->
        <EchoRecorder :word-key="current.id" @start-record="cancelSpeech" />

        <!-- Before flip: mysterious flip CTA -->
        <div v-if="!flipped" class="flip-front">
          <button type="button" class="pill-btn pill-btn--coral" @click="flipToVerify">
            🔄 翻牌听示范音 & 看插画
          </button>
          <p class="front-hint">卡壳了？可以点单个字母磁贴偷听单音哦</p>
        </div>

        <!-- After flip: gouache picture + audio controls + self check -->
        <div v-else class="flip-back anim-confetti">
          <WordPicture
            :word-id="current.word.id"
            size="md"
            clickable
            @tap="playWord(current.word.id)"
          />
          <div class="back-meta">
            <strong class="back-word">{{ current.word.word }}</strong>
            <span v-if="session.state.showIpa" class="back-ipa">{{ current.word.ipa }}</span>
            <span v-if="session.state.showZh" class="back-zh">{{ current.word.zh }}</span>
          </div>
          <div class="back-audio">
            <button
              type="button"
              class="pill-btn pill-btn--cream pill-btn--sm"
              @click="playWord(current.word.id)"
            >
              🔊 听示范音
            </button>
            <button
              type="button"
              class="pill-btn pill-btn--cream pill-btn--sm"
              @click="playSlowBlend"
            >
              🐢 慢速拆读
            </button>
          </div>
        </div>
      </div>

      <div v-if="flipped" class="judge-bar">
        <button type="button" class="pill-btn pill-btn--cream" @click="judge(false)">
          🔁 再练一次
        </button>
        <button type="button" class="pill-btn pill-btn--teal" @click="judge(true)">
          ⭐ 我读对啦！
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

.read-card {
  padding: 16px 14px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.read-prompt {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--ink);
  text-align: center;
}

.tiles-row {
  display: flex;
  gap: 6px;
  justify-content: center;
  padding-top: 8px;
}

.flip-front {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-top: 6px;
}

.front-hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--muted);
}

.flip-back {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding-top: 4px;
}

.back-meta {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.back-word {
  font-size: 1.4rem;
}

.back-ipa {
  color: var(--muted);
  font-size: 0.94rem;
}

.back-zh {
  font-weight: 700;
  color: var(--teal-lip);
}

.back-audio {
  display: flex;
  gap: 10px;
}

.judge-bar {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}

@media (max-height: 700px) {
  .mode-wrap {
    gap: 6px;
  }
  .read-card {
    padding: 10px 10px 11px;
    gap: 6px;
  }
  .read-prompt {
    font-size: 0.84rem;
  }
  .tiles-row {
    padding-top: 2px;
  }
  .flip-front {
    gap: 5px;
    padding-top: 2px;
  }
  .flip-back {
    gap: 5px;
    padding-top: 2px;
  }
  .back-word {
    font-size: 1.18rem;
  }
  .back-ipa,
  .back-zh {
    font-size: 0.82rem;
  }
  .judge-bar {
    gap: 8px;
  }
  .judge-bar .pill-btn {
    padding: 9px 16px;
    font-size: 0.88rem;
  }
}
</style>
