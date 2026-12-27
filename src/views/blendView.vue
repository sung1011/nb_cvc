<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { STAGES, type WordEntry } from '../data/wordBank'
import { preloadWordAssets } from '../logic/mediaPreloader'
import type { PlayKind } from '../logic/playKind'
import {
  buildBlendRound,
  getWordFamilySiblings,
  type BlendProblem,
} from '../logic/problems'
import {
  makeRoundSignature,
  restoreBlendCheckpoint,
  serializeBlendCheckpoint,
} from '../logic/roundCheckpoint'
import {
  playCorrectChime,
  playMagicZap,
  playRailTick,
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

const problems = ref<BlendProblem[]>([])
const index = ref(0)
const blended = ref(false)
const peeked = ref(false)
const finished = ref(false)
const activeTileIdx = ref(-1)
const trainPct = ref(0)
const dragging = ref(false)
const trackEl = ref<HTMLElement | null>(null)
const lastSpokenIdx = ref(-1)

let cancelSeq: (() => void) | null = null

const current = computed(() => problems.value[index.value] ?? null)
const stageMeta = computed(() => {
  const w = current.value?.word
  return STAGES.find((s) => s.id === w?.stage) ?? STAGES[0]!
})
const familySiblings = computed<WordEntry[]>(() => {
  const w = current.value?.word
  if (!w) return []
  return getWordFamilySiblings(w, props.session.state.includeExtraWords, 3)
})
const practicedWords = computed<WordEntry[]>(() => problems.value.map((p) => p.word))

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
  if (clearSaved) props.session.clearModeCheckpoint('blend')
  problems.value = buildBlendRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
    includeExtra: props.session.state.includeExtraWords,
  })
  index.value = 0
  resetCardState()
  finished.value = false
}

function initOrRestoreRound() {
  const restored = restoreBlendCheckpoint(
    props.session.getModeCheckpoint('blend'),
    roundSignature(),
  )
  if (restored) {
    cancelSeq?.()
    cancelSpeech()
    problems.value = restored.problems
    index.value = restored.index
    finished.value = false
    resetCardState()
    props.session.announceCheckpointRestored('blend', restored.index + 1, restored.problems.length)
    return
  }
  startNewRound(true)
}

function resetCardState() {
  cancelSeq?.()
  cancelSpeech()
  blended.value = false
  peeked.value = false
  activeTileIdx.value = -1
  trainPct.value = 0
  dragging.value = false
  lastSpokenIdx.value = -1
  preloadWordAssets([problems.value[index.value + 1]?.word, ...familySiblings.value])
}

function onPictureTap() {
  warmSoundEffects()
  if (!blended.value && !peeked.value) {
    peeked.value = true
    playTileTap(2)
    return
  }
  finishBlend()
}

function finishBlend() {
  const w = current.value?.word
  if (!w) return
  trainPct.value = 100
  activeTileIdx.value = -1
  peeked.value = true
  if (!blended.value) {
    blended.value = true
    if (w.kind === 'cvce') playMagicZap()
    else playCorrectChime()
    props.session.recordOutcome(w.id, true, 'blend')
  }
  void playWord(w.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
}

function onTapTile(idx: number) {
  warmSoundEffects()
  const w = current.value?.word
  if (!w) return
  const tile = w.tiles[idx]
  if (!tile) return
  activeTileIdx.value = idx
  playTileTap(idx)
  if (tile.phoneme) {
    void playPhoneme(tile.phoneme, { rate: props.session.state.slowDefault ? 0.85 : 1 })
  } else {
    playMagicZap()
  }
  const pct = Math.round(((idx + 0.5) / w.tiles.length) * 85)
  if (pct > trainPct.value) trainPct.value = pct
  window.setTimeout(() => {
    if (activeTileIdx.value === idx) activeTileIdx.value = -1
  }, 420)
}

function runAutoBlend(slow: boolean) {
  warmSoundEffects()
  const w = current.value?.word
  if (!w) return
  cancelSeq?.()
  trainPct.value = 6
  cancelSeq = playBlendSequence(w, {
    slow,
    onStep: (tileIdx) => {
      activeTileIdx.value = tileIdx
      playRailTick(tileIdx)
      trainPct.value = Math.round(((tileIdx + 0.5) / w.tiles.length) * 84)
    },
    onBlend: () => {
      activeTileIdx.value = -1
      trainPct.value = 100
      peeked.value = true
      if (!blended.value) {
        blended.value = true
        if (w.kind === 'cvce') playMagicZap()
        else playCorrectChime()
        props.session.recordOutcome(w.id, true, 'blend')
      }
    },
  })
}

function updateTrainFromClientX(clientX: number) {
  const el = trackEl.value
  const w = current.value?.word
  if (!el || !w) return
  const rect = el.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)))
  trainPct.value = Math.round(ratio * 100)

  if (ratio >= 0.9) {
    dragging.value = false
    finishBlend()
    return
  }

  const tileIdx = Math.min(w.tiles.length - 1, Math.floor((ratio / 0.88) * w.tiles.length))
  if (tileIdx !== lastSpokenIdx.value && tileIdx >= 0) {
    lastSpokenIdx.value = tileIdx
    activeTileIdx.value = tileIdx
    const tile = w.tiles[tileIdx]
    if (tile?.phoneme) {
      playRailTick(tileIdx)
      void playPhoneme(tile.phoneme)
    } else if (tile?.role === 'silent-e') {
      playMagicZap()
    }
  }
}

function onRailPointerDown(ev: PointerEvent) {
  warmSoundEffects()
  cancelSeq?.()
  dragging.value = true
  lastSpokenIdx.value = -1
  ;(ev.currentTarget as HTMLElement | null)?.setPointerCapture?.(ev.pointerId)
  updateTrainFromClientX(ev.clientX)
}

function onRailPointerMove(ev: PointerEvent) {
  if (!dragging.value) return
  updateTrainFromClientX(ev.clientX)
}

function onRailPointerUp() {
  if (!dragging.value) return
  dragging.value = false
  if (trainPct.value >= 78) {
    finishBlend()
  }
}

function nextCard() {
  warmSoundEffects()
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(0, 0)
  if (index.value + 1 >= problems.value.length) {
    props.session.clearModeCheckpoint('blend')
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  index.value += 1
  props.session.saveModeCheckpoint(
    serializeBlendCheckpoint(roundSignature(), index.value, problems.value),
  )
  resetCardState()
}

usePlayShortcuts({
  isEnabled: () => !finished.value && Boolean(current.value),
  onReplay: () => runAutoBlend(false),
  onPrimary: () => {
    if (blended.value) nextCard()
    else finishBlend()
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
      mode-title="① 拼读入门"
      :practiced-words="practicedWords"
      :stars="3"
      :show-zh="session.state.showZh"
      next-mode="magic"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
      @next-step="emit('goMode', $event)"
    />

    <template v-else-if="current">
      <ProgressBeads
        :current="index + (blended ? 1 : 0)"
        :total="problems.length"
        :stage-label="stageMeta.titleEn"
        :magic-accent="current.word.kind === 'cvce'"
      />

      <div class="story-card blend-card">
        <div class="art-stage">
          <WordPicture
            v-if="session.state.showPictures || blended"
            :word-id="current.word.id"
            :alt="current.word.word"
            size="lg"
            :veiled="!blended && !peeked"
            clickable
            @tap="onPictureTap"
          />
          <button
            type="button"
            class="speaker-fab"
            aria-label="朗读完整单词"
            @click="finishBlend"
          >
            🔊
          </button>

          <div v-if="blended" class="word-reveal anim-confetti">
            <span class="word-reveal__en">{{ current.word.word }}</span>
            <span v-if="session.state.showIpa" class="word-reveal__ipa">{{ current.word.ipa }}</span>
            <span v-if="session.state.showZh" class="word-reveal__zh">{{ current.word.zh }}</span>
          </div>
          <p v-else class="prompt-hint">👉 点字母听单音，或拖动小火车连读揭晓插画！</p>
        </div>

        <!-- Magnetic phonics tiles + optional Magic E golden arc -->
        <div class="tiles-zone">
          <svg
            v-if="current.word.kind === 'cvce' && session.state.showColorCode"
            class="magic-arc-svg"
            viewBox="0 0 280 54"
            aria-hidden="true"
          >
            <path
              d="M236 46 Q165 -6 104 42"
              fill="none"
              stroke="#f4b740"
              stroke-width="4"
              stroke-linecap="round"
              stroke-dasharray="6 5"
            />
            <polygon points="99,45 109,35 112,47" fill="#f4b740" />
          </svg>

          <div class="tiles-row">
            <LetterTile
              v-for="(tile, tIdx) in current.word.tiles"
              :key="`${current.id}-${tIdx}`"
              :letter="tile.letter"
              :role="tile.role"
              :ipa="tile.ipa"
              :color-coded="session.state.showColorCode"
              :show-ipa="session.state.showIpa"
              :active="activeTileIdx === tIdx"
              :zapped="blended && tile.role === 'v-long'"
              @tap="onTapTile(tIdx)"
            />
          </div>
        </div>

        <!-- Inline rhyming word-family strip after blending -->
        <div v-if="blended && familySiblings.length > 0" class="rhyme-strip anim-confetti">
          <span class="rhyme-strip__tag">同族 {{ current.word.rime }}</span>
          <button
            v-for="sib in familySiblings"
            :key="sib.id"
            type="button"
            class="rhyme-chip"
            @click="playWord(sib.id)"
          >
            🔊 {{ sib.word }}
          </button>
        </div>

        <p v-if="current.word.noteZh" class="phonics-note">💡 {{ current.word.noteZh }}</p>

        <!-- Interactive wooden phonics blending train track -->
        <div class="rail-box">
          <div
            ref="trackEl"
            class="rail-track"
            role="slider"
            :aria-valuenow="trainPct"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="拖动小火车拼读"
            @pointerdown="onRailPointerDown"
            @pointermove="onRailPointerMove"
            @pointerup="onRailPointerUp"
            @pointercancel="onRailPointerUp"
          >
            <div class="rail-ties" />
            <div class="rail-glow" :style="{ width: `${trainPct}%` }" />

            <!-- Cheerful toy steam train -->
            <div
              class="train-knob"
              :style="{ left: `calc(6px + (100% - 150px) * ${trainPct} / 100)` }"
            >
              <span class="train-emoji" aria-hidden="true">🚂</span>
            </div>

            <!-- Finish flag -->
            <div class="finish-flag" :class="{ 'finish-flag--hit': blended }">
              <span>🏁</span>
              <span class="finish-flag__word">{{ blended ? `${current.word.word}!` : '连读' }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="action-bar">
        <button type="button" class="pill-btn pill-btn--teal action-btn" @click="runAutoBlend(true)">
          🐢 慢速拆读
        </button>
        <button type="button" class="pill-btn pill-btn--coral action-btn" @click="runAutoBlend(false)">
          🔊 连读·{{ current.word.word }}
        </button>
        <button
          type="button"
          class="pill-btn pill-btn--gold action-btn"
          @click="nextCard"
        >
          {{ index + 1 >= problems.length ? '完成 ★' : '下一题 →' }}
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

.blend-card {
  padding: 16px 16px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.art-stage {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.speaker-fab {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: linear-gradient(180deg, var(--teal-bright), var(--teal));
  color: #fff;
  border: 2.5px solid #ffffff;
  box-shadow: 0 6px 16px rgba(48, 190, 146, 0.34);
  font-size: 1.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.12s ease;
}

.speaker-fab:active {
  transform: scale(0.94);
}

.prompt-hint {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--muted);
  text-align: center;
}

.word-reveal {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--gold-light);
  border: 1.5px solid #ffe08a;
}

.word-reveal__en {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--ink);
}

.word-reveal__ipa {
  font-size: 0.9rem;
  color: var(--muted);
}

.word-reveal__zh {
  font-size: 0.9rem;
  font-weight: 700;
  color: #167a5c;
}

.tiles-zone {
  position: relative;
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.magic-arc-svg {
  position: absolute;
  top: -16px;
  width: 260px;
  height: 48px;
  pointer-events: none;
}

.tiles-row {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
}

.rhyme-strip {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 16px;
  background: #f2f8ff;
  border: 1.5px solid #dcebfa;
}

.rhyme-strip__tag {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--muted);
  margin-right: 2px;
}

.rhyme-chip {
  padding: 3px 10px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #d5e5f5;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink);
  box-shadow: 0 2px 6px rgba(45, 118, 196, 0.08);
  transition: transform 0.12s ease;
}

.rhyme-chip:active {
  transform: scale(0.95);
}

.phonics-note {
  margin: 0;
  padding: 5px 13px;
  border-radius: 14px;
  background: var(--purple-light);
  color: var(--purple-lip);
  font-size: 0.8rem;
  font-weight: 600;
}

.rail-box {
  width: 100%;
  padding: 4px 2px 0;
}

.rail-track {
  position: relative;
  height: 52px;
  border-radius: 999px;
  background: #edf6ff;
  border: 2.5px solid #ffffff;
  box-shadow:
    inset 0 2px 6px rgba(45, 118, 196, 0.12),
    0 6px 18px rgba(45, 118, 196, 0.1);
  touch-action: none;
  cursor: grab;
  overflow: hidden;
}

.rail-track:active {
  cursor: grabbing;
}

.rail-ties {
  position: absolute;
  inset: 50% 18px auto 18px;
  height: 6px;
  transform: translateY(-50%);
  background: radial-gradient(circle, rgba(98, 152, 210, 0.42) 3px, transparent 3.5px);
  background-size: 28px 6px;
}

.rail-glow {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #9ed2ff 0%, #6cb8ff 100%);
  pointer-events: none;
  transition: width 0.08s linear;
}

.train-knob {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 54px;
  height: 40px;
  border-radius: 999px;
  background: #ffffff;
  border: 2px solid #cce3f9;
  box-shadow: 0 4px 12px rgba(45, 118, 196, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: left 0.08s linear;
}

.train-emoji {
  font-size: 1.7rem;
  transform: scaleX(-1);
}

.finish-flag {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  padding: 5px 11px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #cde5fa;
  box-shadow: 0 3px 10px rgba(45, 118, 196, 0.12);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink);
  pointer-events: none;
}

.finish-flag--hit {
  background: linear-gradient(180deg, var(--teal-bright), var(--teal));
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(48, 190, 146, 0.35);
}

.action-bar {
  display: flex;
  gap: 8px;
  flex-wrap: nowrap;
  justify-content: center;
  width: 100%;
}

.action-btn {
  flex: 1 1 0;
  min-width: 0;
  white-space: nowrap;
  padding: 11px 10px;
  font-size: 0.92rem;
  gap: 5px;
}

@media (max-width: 420px) {
  .blend-card {
    padding: 14px 12px 15px;
    gap: 10px;
  }
  .action-btn {
    padding: 10px 6px;
    font-size: 0.84rem;
    gap: 4px;
  }
}

@media (max-height: 700px) {
  .mode-wrap {
    gap: 6px;
  }
  .blend-card {
    padding: 10px 10px 11px;
    gap: 6px;
  }
  .art-stage {
    gap: 4px;
  }
  .speaker-fab {
    width: 38px;
    height: 38px;
    font-size: 1.05rem;
  }
  .prompt-hint {
    font-size: 0.78rem;
  }
  .word-reveal {
    padding: 3px 11px;
    gap: 6px;
  }
  .word-reveal__en {
    font-size: 1.12rem;
  }
  .word-reveal__ipa,
  .word-reveal__zh {
    font-size: 0.8rem;
  }
  .tiles-zone {
    padding-top: 6px;
  }
  .rhyme-strip {
    padding: 3px 8px;
    gap: 5px;
  }
  .rhyme-chip {
    padding: 2px 8px;
    font-size: 0.78rem;
  }
  .phonics-note {
    padding: 3px 10px;
    font-size: 0.74rem;
  }
  .rail-box {
    padding-top: 2px;
  }
  .rail-track {
    height: 44px;
  }
  .train-knob {
    width: 48px;
    height: 34px;
  }
  .train-emoji {
    font-size: 1.45rem;
  }
  .finish-flag {
    padding: 3px 9px;
    font-size: 0.76rem;
  }
  .action-btn {
    padding: 8px 6px;
    font-size: 0.82rem;
  }
}
</style>
