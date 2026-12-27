<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { STAGES, type WordEntry } from '../data/wordBank'
import { preloadWordAssets } from '../logic/mediaPreloader'
import type { PlayKind } from '../logic/playKind'
import { buildMagicRound, type MagicProblem } from '../logic/problems'
import {
  makeRoundSignature,
  restoreMagicCheckpoint,
  serializeMagicCheckpoint,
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

const problems = ref<MagicProblem[]>([])
const index = ref(0)
const solved = ref(false)
const finished = ref(false)
const castDone = ref(false)
const activeCompare = ref<'cvc' | 'cvce'>('cvc')
const wrongChoice = ref<'' | 'cvc' | 'cvce'>('')
const missesThisRound = ref(0)
const activeTileIdx = ref(-1)

// Real pointer drag-and-drop state for dragging Magic 'e' into the glowing slot
const dropSlotEl = ref<HTMLElement | null>(null)
const draggingE = ref(false)
const hoveringDrop = ref(false)
const dragX = ref(0)
const dragY = ref(0)
let dragPointerId: number | null = null
let dragStartX = 0
let dragStartY = 0
let suppressNextClick = false

let cancelSeq: (() => void) | null = null

const current = computed(() => problems.value[index.value] ?? null)
const stageMeta = computed(() => {
  const s = current.value?.pair.stage ?? 6
  return STAGES.find((m) => m.id === s) ?? STAGES[5]!
})
const displayedWord = computed<WordEntry | null>(() => {
  const cur = current.value
  if (!cur) return null
  if (cur.promptMode === 'cast') {
    return castDone.value ? (activeCompare.value === 'cvc' ? cur.pair.cvc : cur.pair.cvce) : cur.pair.cvc
  }
  if (solved.value) {
    return activeCompare.value === 'cvc' ? cur.pair.cvc : cur.pair.cvce
  }
  return cur.targetSide === 'cvc' ? cur.pair.cvc : cur.pair.cvce
})
const practicedWords = computed<WordEntry[]>(() =>
  problems.value.map((p) => (p.targetSide === 'cvce' ? p.pair.cvce : p.pair.cvc)),
)
const earnedStars = computed(() =>
  missesThisRound.value === 0 ? 3 : missesThisRound.value <= 2 ? 2 : 1,
)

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
  if (clearSaved) props.session.clearModeCheckpoint('magic')
  problems.value = buildMagicRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
    includeExtra: props.session.state.includeExtraWords,
  })
  index.value = 0
  missesThisRound.value = 0
  finished.value = false
  setupCard()
}

function initOrRestoreRound() {
  const restored = restoreMagicCheckpoint(
    props.session.getModeCheckpoint('magic'),
    roundSignature(),
  )
  if (restored) {
    cancelSeq?.()
    cancelSpeech()
    problems.value = restored.problems
    index.value = restored.index
    missesThisRound.value = restored.misses
    finished.value = false
    setupCard()
    props.session.announceCheckpointRestored('magic', restored.index + 1, restored.problems.length)
    return
  }
  startNewRound(true)
}

function resetDragState() {
  draggingE.value = false
  hoveringDrop.value = false
  dragPointerId = null
}

function setupCard() {
  cancelSeq?.()
  cancelSpeech()
  resetDragState()
  solved.value = false
  castDone.value = false
  wrongChoice.value = ''
  activeTileIdx.value = -1
  const cur = current.value
  if (!cur) return
  const nextPair = problems.value[index.value + 1]?.pair
  preloadWordAssets([cur.pair.cvc, cur.pair.cvce, nextPair?.cvc, nextPair?.cvce])
  activeCompare.value = cur.promptMode === 'cast' ? 'cvc' : cur.targetSide
  window.setTimeout(() => {
    if (!current.value || current.value.id !== cur.id) return
    const speakTarget = cur.promptMode === 'cast' ? cur.pair.cvce : cur.targetSide === 'cvc' ? cur.pair.cvc : cur.pair.cvce
    void playWord(speakTarget.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
  }, 260)
}

function isPointNearDropSlot(clientX: number, clientY: number): boolean {
  const el = dropSlotEl.value
  if (!el) return false
  const rect = el.getBoundingClientRect()
  const pad = 38
  return (
    clientX >= rect.left - pad &&
    clientX <= rect.right + pad &&
    clientY >= rect.top - pad &&
    clientY <= rect.bottom + pad
  )
}

function onMagicPointerDown(ev: PointerEvent) {
  const cur = current.value
  if (!cur || cur.promptMode !== 'cast' || castDone.value) return
  warmSoundEffects()
  dragPointerId = ev.pointerId
  dragStartX = ev.clientX
  dragStartY = ev.clientY
  dragX.value = ev.clientX
  dragY.value = ev.clientY
  draggingE.value = false
  hoveringDrop.value = false
  ;(ev.currentTarget as HTMLElement | null)?.setPointerCapture?.(ev.pointerId)
}

function onMagicPointerMove(ev: PointerEvent) {
  if (dragPointerId !== ev.pointerId || castDone.value) return
  const dx = ev.clientX - dragStartX
  const dy = ev.clientY - dragStartY
  if (!draggingE.value && Math.hypot(dx, dy) >= 10) {
    draggingE.value = true
    playTileTap(3)
  }
  if (draggingE.value) {
    dragX.value = ev.clientX
    dragY.value = ev.clientY
    hoveringDrop.value = isPointNearDropSlot(ev.clientX, ev.clientY)
  }
}

function onMagicPointerUp(ev: PointerEvent) {
  if (dragPointerId !== ev.pointerId) return
  const wasDragging = draggingE.value
  const droppedInSlot = wasDragging && isPointNearDropSlot(ev.clientX, ev.clientY)
  resetDragState()
  if (wasDragging) {
    // Suppress the synthetic click that follows pointerup after a real drag gesture
    suppressNextClick = true
    window.setTimeout(() => {
      suppressNextClick = false
    }, 80)
    if (droppedInSlot) {
      castMagicE()
    } else {
      playSoftNudge()
    }
  }
}

function onWandClick() {
  if (suppressNextClick) {
    suppressNextClick = false
    return
  }
  castMagicE()
}

function castMagicE() {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.promptMode !== 'cast' || castDone.value) return
  resetDragState()
  castDone.value = true
  solved.value = true
  activeCompare.value = 'cvce'
  playMagicZap()
  props.session.recordOutcome(cur.pair.cvce.id, true, 'magic')
  window.setTimeout(() => {
    if (current.value?.id !== cur.id) return
    void playWord(cur.pair.cvce.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
  }, 340)
}

function chooseListenSide(side: 'cvc' | 'cvce') {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.promptMode !== 'listen' || solved.value) return
  const chosenWord = side === 'cvc' ? cur.pair.cvc : cur.pair.cvce
  if (side === cur.targetSide) {
    solved.value = true
    activeCompare.value = side
    if (side === 'cvce') playMagicZap()
    else playCorrectChime()
    props.session.recordOutcome(chosenWord.id, true, 'magic')
    window.setTimeout(() => {
      void playWord(chosenWord.id)
    }, 240)
  } else {
    wrongChoice.value = side
    missesThisRound.value += 1
    playSoftNudge()
    props.session.recordOutcome(
      cur.targetSide === 'cvc' ? cur.pair.cvc.id : cur.pair.cvce.id,
      false,
      'magic',
    )
    // Speak what the kid tapped so their ear notices the difference!
    void playWord(chosenWord.id)
    window.setTimeout(() => {
      wrongChoice.value = ''
    }, 520)
  }
}

function switchCompare(side: 'cvc' | 'cvce') {
  warmSoundEffects()
  const cur = current.value
  if (!cur) return
  activeCompare.value = side
  if (side === 'cvce') playMagicZap()
  else playTileTap(1)
  const w = side === 'cvc' ? cur.pair.cvc : cur.pair.cvce
  void playWord(w.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
}

function speakCurrent(slow = false) {
  warmSoundEffects()
  const cur = current.value
  if (!cur) return
  if (cur.promptMode === 'listen' && !solved.value) {
    const target = cur.targetSide === 'cvc' ? cur.pair.cvc : cur.pair.cvce
    void playWord(target.id, { rate: slow ? 0.78 : 1 })
    return
  }
  const w = displayedWord.value
  if (!w) return
  if (slow) {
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
  } else {
    void playWord(w.id)
  }
}

function onTapTile(idx: number) {
  warmSoundEffects()
  const w = displayedWord.value
  if (!w) return
  const tile = w.tiles[idx]
  if (!tile) return
  activeTileIdx.value = idx
  playTileTap(idx)
  if (tile.phoneme) void playPhoneme(tile.phoneme)
  else playMagicZap()
  window.setTimeout(() => {
    if (activeTileIdx.value === idx) activeTileIdx.value = -1
  }, 420)
}

function nextCard() {
  warmSoundEffects()
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo(0, 0)
  if (index.value + 1 >= problems.value.length) {
    props.session.clearModeCheckpoint('magic')
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  index.value += 1
  props.session.saveModeCheckpoint(
    serializeMagicCheckpoint(roundSignature(), index.value, missesThisRound.value, problems.value),
  )
  setupCard()
}

usePlayShortcuts({
  isEnabled: () => !finished.value && Boolean(current.value),
  onReplay: () => speakCurrent(false),
  onPrimary: () => {
    const cur = current.value
    if (!cur) return
    if (solved.value) nextCard()
    else if (cur.promptMode === 'cast') castMagicE()
    else speakCurrent(false)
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
  resetDragState()
  cancelSeq?.()
  cancelSpeech()
})
</script>

<template>
  <section class="mode-wrap">
    <RoundComplete
      v-if="finished"
      mode-title="② 魔法 E"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      :show-zh="session.state.showZh"
      next-mode="spell"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
      @next-step="emit('goMode', $event)"
    />

    <template v-else-if="current && displayedWord">
      <ProgressBeads
        :current="index + (solved ? 1 : 0)"
        :total="problems.length"
        :stage-label="`${stageMeta.shortLabel} · ${current.pair.cvc.vowel}_e`"
        magic-accent
      />

      <!-- ==================== MODE A: Cast Magic E (hop -> hope) ==================== -->
      <template v-if="current.promptMode === 'cast'">
        <div class="story-card magic-card">
          <div class="magic-scene">
            <!-- Inset BEFORE badge just like Demo #1! -->
            <div v-if="castDone && activeCompare === 'cvce'" class="before-inset" @click="switchCompare('cvc')">
              <WordPicture :word-id="current.pair.cvc.id" size="sm" />
              <span class="before-inset__word">{{ current.pair.cvc.word }}</span>
            </div>

            <WordPicture
              :word-id="displayedWord.id"
              :alt="displayedWord.word"
              size="lg"
              clickable
              @tap="speakCurrent(false)"
            />

            <p v-if="!castDone" class="magic-prompt">
              🪄 点一点或拖入魔法 <strong>e</strong>，把 <em>{{ current.pair.cvc.word }}</em> 变成 <strong>{{ current.pair.cvce.word }}</strong>！
            </p>
            <div v-else class="magic-badge-row anim-confetti">
              <span class="magic-tag">
                ✨ {{ current.pair.cvc.word }} → {{ current.pair.cvce.word }}
              </span>
              <span v-if="session.state.showZh" class="magic-zh">
                {{ current.pair.cvc.zh }} → {{ current.pair.cvce.zh }}
              </span>
            </div>
          </div>

          <!-- Letter Tiles + Animated Golden Magic Arc -->
          <div class="tiles-stage">
            <svg
              v-if="castDone && activeCompare === 'cvce'"
              class="zap-arc"
              viewBox="0 0 300 62"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="zapGrad" x1="100%" y1="0%" x2="0%" y2="0%">
                  <stop offset="0%" stop-color="#c39bff" />
                  <stop offset="50%" stop-color="#ffda6b" />
                  <stop offset="100%" stop-color="#f4b740" />
                </linearGradient>
              </defs>
              <path
                class="zap-arc__path"
                d="M254 54 Q178 -10 112 46"
                fill="none"
                stroke="url(#zapGrad)"
                stroke-width="6"
                stroke-linecap="round"
              />
              <circle cx="112" cy="46" r="7" fill="#ffe68a" />
            </svg>

            <div class="tiles-row">
              <LetterTile
                v-for="(tile, tIdx) in displayedWord.tiles"
                :key="`${current.id}-${displayedWord.id}-${tIdx}`"
                :letter="tile.letter"
                :role="tile.role"
                :ipa="tile.ipa"
                :color-coded="session.state.showColorCode"
                :show-ipa="session.state.showIpa"
                :active="activeTileIdx === tIdx"
                :zapped="castDone && activeCompare === 'cvce' && tile.role === 'v-long'"
                @tap="onTapTile(tIdx)"
              />

              <!-- Pulsing empty 4th magic slot waiting for Silent E -->
              <button
                v-if="!castDone"
                ref="dropSlotEl"
                type="button"
                class="magic-drop-slot"
                :class="{
                  'magic-drop-slot--dragging': draggingE,
                  'magic-drop-slot--hot': hoveringDrop,
                }"
                aria-label="在此放入魔法 e"
                @click="castMagicE"
              >
                <span>{{ hoveringDrop ? '✨ e' : '+ e' }}</span>
                <span class="magic-drop-slot__sub">{{ hoveringDrop ? '松手施法' : '拖入魔法位' }}</span>
              </button>
            </div>
          </div>

          <p v-if="castDone && current.pair.cvce.noteZh" class="phonics-note">
            💡 {{ current.pair.cvce.noteZh }}
          </p>

          <!-- Audio pill bar matching Demo #1 -->
          <div class="audio-pill">
            <button type="button" class="audio-pill__btn" @click="speakCurrent(false)">
              🔊 <strong>{{ displayedWord.word }}</strong>
              <span v-if="session.state.showIpa" class="audio-pill__ipa">· {{ displayedWord.ipa }}</span>
            </button>
            <button
              type="button"
              class="audio-pill__slow"
              aria-label="慢速拆音朗读"
              @click="speakCurrent(true)"
            >
              🐢
            </button>
          </div>
        </div>

        <!-- Before cast: big glowing draggable/clickable Magic E wand button! -->
        <div v-if="!castDone" class="cast-tray">
          <button
            type="button"
            class="magic-wand-cta"
            :class="{ 'magic-wand-cta--dragging': draggingE }"
            @pointerdown="onMagicPointerDown"
            @pointermove="onMagicPointerMove"
            @pointerup="onMagicPointerUp"
            @pointercancel="onMagicPointerUp"
            @click="onWandClick"
          >
            <span class="magic-wand-cta__tile">e</span>
            <span class="magic-wand-cta__text">🪄 拖入或点击施放魔法 e（{{ current.pair.cvc.word }} → {{ current.pair.cvce.word }}）</span>
          </button>
        </div>

        <!-- Floating Magic E orb while dragging -->
        <div
          v-if="draggingE"
          class="magic-drag-ghost"
          :class="{ 'magic-drag-ghost--hot': hoveringDrop }"
          :style="{ left: `${dragX}px`, top: `${dragY}px` }"
          aria-hidden="true"
        >
          <span class="magic-drag-ghost__spark">🪄</span>
          <span class="magic-drag-ghost__letter">e</span>
        </div>

        <!-- After cast: side-by-side live compare cards (hop vs hope) + Next -->
        <div v-else class="after-cast">
          <div class="compare-row">
            <button
              type="button"
              class="compare-btn"
              :class="{ 'compare-btn--active-cvc': activeCompare === 'cvc' }"
              @click="switchCompare('cvc')"
            >
              <span class="compare-btn__word">{{ current.pair.cvc.word }}</span>
              <span v-if="session.state.showZh" class="compare-btn__zh">{{ current.pair.cvc.zh }}</span>
            </button>
            <button
              type="button"
              class="compare-btn"
              :class="{ 'compare-btn--active-cvce': activeCompare === 'cvce' }"
              @click="switchCompare('cvce')"
            >
              <span class="compare-btn__word">{{ current.pair.cvce.word }} ✨</span>
              <span v-if="session.state.showZh" class="compare-btn__zh">{{ current.pair.cvce.zh }}</span>
            </button>
          </div>

          <button type="button" class="pill-btn pill-btn--teal next-btn" @click="nextCard">
            {{ index + 1 >= problems.length ? '完成本轮 ★' : 'Next →' }}
          </button>
        </div>
      </template>

      <!-- ==================== MODE B: Listen & Distinguish (Short vs Magic E) ==================== -->
      <template v-else>
        <div class="story-card magic-card">
          <p class="listen-title">👂 听一听：有没有魔法 e？</p>

          <div class="listen-controls">
            <button type="button" class="pill-btn pill-btn--purple" @click="speakCurrent(false)">
              🔊 再听一遍
            </button>
            <button type="button" class="pill-btn pill-btn--cream pill-btn--sm" @click="speakCurrent(true)">
              🐢 慢读
            </button>
          </div>

          <div v-if="solved" class="listen-reveal anim-confetti">
            <div class="magic-badge-row">
              <span class="magic-tag">✅ {{ displayedWord.word }}</span>
              <span v-if="session.state.showIpa" class="audio-pill__ipa">{{ displayedWord.ipa }}</span>
              <span v-if="session.state.showZh" class="magic-zh">{{ displayedWord.zh }}</span>
            </div>
          </div>

          <div class="choice-grid">
            <button
              v-for="side in current.choices"
              :key="side"
              type="button"
              class="listen-card"
              :class="{
                'listen-card--correct': solved && side === current.targetSide,
                'listen-card--muted': solved && side !== current.targetSide,
                'anim-wobble': wrongChoice === side,
              }"
              @click="solved ? switchCompare(side) : chooseListenSide(side)"
            >
              <WordPicture
                v-if="solved && session.state.showPictures"
                :word-id="side === 'cvc' ? current.pair.cvc.id : current.pair.cvce.id"
                size="sm"
                class="anim-confetti"
              />
              <div class="mini-tiles">
                <LetterTile
                  v-for="(tile, tIdx) in (side === 'cvc' ? current.pair.cvc : current.pair.cvce).tiles"
                  :key="tIdx"
                  :letter="tile.letter"
                  :role="tile.role"
                  :color-coded="session.state.showColorCode"
                  size="sm"
                  :interactive="false"
                />
              </div>
              <span class="listen-card__tag">
                {{ side === 'cvc' ? '短元音 CVC' : '🪄 魔法 E' }}
              </span>
            </button>
          </div>
        </div>

        <div v-if="solved" class="after-cast">
          <button type="button" class="pill-btn pill-btn--teal next-btn" @click="nextCard">
            {{ index + 1 >= problems.length ? '完成本轮 ★' : 'Next →' }}
          </button>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.mode-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.magic-card {
  padding: 16px 14px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.magic-scene {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.before-inset {
  position: absolute;
  top: 0;
  left: 4px;
  z-index: 2;
  padding: 5px;
  border-radius: 18px;
  background: #ffffff;
  border: 1.5px dashed #b9d4ee;
  box-shadow: 0 6px 16px rgba(45, 118, 196, 0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  cursor: pointer;
}

.before-inset__word {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--ink);
}

.magic-prompt {
  margin: 0;
  font-size: 0.9rem;
  color: var(--ink);
  text-align: center;
}

.magic-badge-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}

.magic-tag {
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--purple-light);
  color: var(--purple-lip);
  font-weight: 700;
}

.magic-zh {
  font-size: 0.92rem;
  font-weight: 700;
  color: #167a5c;
}

.tiles-stage {
  position: relative;
  padding-top: 20px;
}

.zap-arc {
  position: absolute;
  top: -18px;
  left: 50%;
  transform: translateX(-50%);
  width: 280px;
  height: 58px;
  pointer-events: none;
}

.zap-arc__path {
  stroke-dasharray: 240;
  animation: arcDraw 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.tiles-row {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
}

.magic-drop-slot {
  width: 70px;
  height: 76px;
  border-radius: 20px;
  border: 2px dashed #b8a4f2;
  background: #f6f3ff;
  color: var(--purple);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 1.3rem;
  font-weight: 700;
  box-shadow: 0 4px 12px rgba(125, 92, 230, 0.12);
  transition:
    transform 0.15s ease,
    background 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.magic-drop-slot--dragging {
  border-color: var(--purple);
  background: #efe9ff;
  box-shadow: 0 0 0 4px rgba(125, 92, 230, 0.18);
}

.magic-drop-slot--hot {
  transform: scale(1.1);
  border-color: var(--gold);
  background: var(--gold-light);
  color: var(--purple-lip);
  box-shadow:
    0 0 0 5px rgba(255, 201, 56, 0.42),
    0 10px 24px rgba(125, 92, 230, 0.25);
}

.magic-drop-slot__sub {
  font-size: 0.66rem;
}

.phonics-note {
  margin: 0;
  padding: 5px 13px;
  border-radius: 14px;
  background: var(--purple-light);
  color: var(--purple-lip);
  font-size: 0.82rem;
  font-weight: 600;
}

.audio-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: min(310px, 100%);
  padding: 7px 14px;
  border-radius: 999px;
  background: #f2f8ff;
  border: 1.5px solid #dcebfa;
}

.audio-pill__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 1.02rem;
}

.audio-pill__ipa {
  color: var(--muted);
  font-size: 0.9rem;
}

.audio-pill__slow {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--teal-light);
  border: 1.5px solid #a0e8d0;
  font-size: 1.1rem;
}

.cast-tray {
  display: flex;
  justify-content: center;
}

.magic-wand-cta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 9px 18px 9px 10px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--purple-bright), var(--purple));
  color: #fff;
  border: none;
  box-shadow:
    0 4px 0 var(--purple-lip),
    0 10px 22px rgba(125, 92, 230, 0.3);
  font-size: 0.94rem;
  font-weight: 700;
  touch-action: none;
  cursor: grab;
  transition:
    transform 0.12s ease,
    opacity 0.15s ease;
}

.magic-wand-cta:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 var(--purple-lip);
}

.magic-wand-cta--dragging {
  opacity: 0.45;
  cursor: grabbing;
}

.magic-wand-cta__tile {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.22);
  border: 2px dashed #ffdf6d;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  flex-shrink: 0;
}

.magic-drag-ghost {
  position: fixed;
  z-index: 80;
  transform: translate(-50%, -85%);
  width: 72px;
  height: 76px;
  border-radius: 22px;
  background: linear-gradient(180deg, var(--purple-bright), var(--purple));
  color: #ffffff;
  border: 2.5px solid #ffdf6d;
  box-shadow:
    0 14px 30px rgba(125, 92, 230, 0.45),
    0 0 22px rgba(255, 201, 56, 0.45);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: transform 0.1s ease;
}

.magic-drag-ghost--hot {
  transform: translate(-50%, -85%) scale(1.12);
  box-shadow:
    0 16px 34px rgba(125, 92, 230, 0.52),
    0 0 28px rgba(255, 201, 56, 0.8);
}

.magic-drag-ghost__spark {
  font-size: 0.9rem;
  line-height: 1;
}

.magic-drag-ghost__letter {
  font-family: 'Fredoka', sans-serif;
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1;
}

.after-cast {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.compare-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
}

.compare-btn {
  padding: 10px 12px;
  border-radius: 20px;
  background: #ffffff;
  color: var(--ink);
  border: 1.5px solid #dcebfa;
  box-shadow: 0 6px 16px rgba(45, 118, 196, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: transform 0.12s ease;
}

.compare-btn:active {
  transform: translateY(2px);
}

.compare-btn--active-cvc {
  background: var(--gold-light);
  border-color: #ffd561;
  box-shadow: 0 6px 18px rgba(255, 201, 56, 0.22);
}

.compare-btn--active-cvce {
  background: var(--purple-light);
  color: var(--ink);
  border-color: #b59dff;
  box-shadow: 0 6px 18px rgba(125, 92, 230, 0.2);
}

.compare-btn--active-cvce .compare-btn__zh {
  color: var(--purple-lip);
}

.compare-btn__word {
  font-size: 1.2rem;
  font-weight: 700;
}

.compare-btn__zh {
  font-size: 0.78rem;
  color: var(--muted);
}

.next-btn {
  min-width: 170px;
}

.listen-title {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
}

.listen-controls {
  display: flex;
  gap: 10px;
  align-items: center;
}

.listen-reveal {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.choice-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  width: 100%;
}

.listen-card {
  padding: 14px 8px;
  border-radius: 22px;
  background: #f5faff;
  border: 1.5px solid #d8eaf9;
  box-shadow: 0 6px 16px rgba(45, 118, 196, 0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  transition: transform 0.12s ease;
}

.listen-card:active {
  transform: translateY(2px);
}

.listen-card--correct {
  background: var(--teal-light);
  border-color: var(--teal);
  box-shadow: 0 6px 18px rgba(48, 190, 146, 0.22);
}

.listen-card--muted {
  opacity: 0.62;
}

.mini-tiles {
  display: flex;
  gap: 4px;
  justify-content: center;
  flex-wrap: nowrap;
}

.listen-card__tag {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--muted);
}

@media (max-width: 400px) {
  .choice-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 390px) {
  .magic-drop-slot {
    width: 62px;
    height: 70px;
    font-size: 1.18rem;
  }
}

@media (max-height: 820px) {
  .magic-card {
    padding: 12px 14px 14px;
    gap: 8px;
  }
  .magic-scene {
    gap: 5px;
  }
  .tiles-stage {
    padding-top: 12px;
  }
  .zap-arc {
    top: -16px;
    height: 48px;
  }
  .audio-pill {
    padding: 5px 12px;
  }
  .after-cast {
    gap: 7px;
  }
  .compare-btn {
    padding: 7px 10px;
  }
}

@media (max-height: 700px) {
  .mode-wrap {
    gap: 6px;
  }
  .magic-card {
    padding: 9px 10px 10px;
    gap: 6px;
  }
  .magic-prompt {
    font-size: 0.78rem;
  }
  .magic-tag {
    padding: 3px 10px;
    font-size: 0.82rem;
  }
  .magic-zh {
    font-size: 0.8rem;
  }
  .tiles-stage {
    padding-top: 8px;
  }
  .magic-drop-slot {
    width: 58px;
    height: 60px;
    border-radius: 17px;
    font-size: 1.1rem;
  }
  .magic-drop-slot__sub {
    font-size: 0.6rem;
  }
  .phonics-note {
    padding: 3px 10px;
    font-size: 0.74rem;
  }
  .audio-pill {
    padding: 4px 10px;
  }
  .audio-pill__btn {
    font-size: 0.9rem;
  }
  .audio-pill__slow {
    width: 32px;
    height: 32px;
    font-size: 0.98rem;
  }
  .magic-wand-cta {
    padding: 6px 14px 6px 8px;
    font-size: 0.82rem;
    gap: 7px;
  }
  .magic-wand-cta__tile {
    width: 30px;
    height: 30px;
    font-size: 1.2rem;
  }
  .compare-row {
    gap: 8px;
  }
  .compare-btn {
    padding: 5px 8px;
    border-radius: 15px;
    flex-direction: row;
    justify-content: center;
    gap: 6px;
  }
  .compare-btn__word {
    font-size: 1rem;
  }
  .compare-btn__zh {
    font-size: 0.74rem;
  }
  .next-btn {
    padding: 9px 18px;
    font-size: 0.9rem;
  }
  .listen-title {
    font-size: 0.95rem;
  }
  .choice-grid {
    gap: 7px;
  }
  .listen-card {
    padding: 8px;
    gap: 5px;
    flex-direction: row;
    justify-content: center;
    flex-wrap: wrap;
  }
  .listen-card :deep(.word-pic--sm) {
    width: 48px;
    height: 48px;
  }
}
</style>
