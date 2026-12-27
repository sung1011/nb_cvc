<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import LetterTile from '../components/letterTile.vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import { STAGES, type WordEntry } from '../data/wordBank'
import { buildMagicRound, type MagicProblem } from '../logic/problems'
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

const problems = ref<MagicProblem[]>([])
const index = ref(0)
const solved = ref(false)
const finished = ref(false)
const castDone = ref(false)
const activeCompare = ref<'cvc' | 'cvce'>('cvc')
const wrongChoice = ref<'' | 'cvc' | 'cvce'>('')
const missesThisRound = ref(0)
const activeTileIdx = ref(-1)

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

function startNewRound() {
  cancelSeq?.()
  cancelSpeech()
  problems.value = buildMagicRound({
    activeStages: props.session.state.activeStages,
    masteredIds: props.session.masteredSet.value,
    focusIds: props.session.state.focusIds,
    dueIds: props.session.dueWordIds.value,
    count: props.session.state.roundSize,
  })
  index.value = 0
  missesThisRound.value = 0
  finished.value = false
  setupCard()
}

function setupCard() {
  cancelSeq?.()
  cancelSpeech()
  solved.value = false
  castDone.value = false
  wrongChoice.value = ''
  activeTileIdx.value = -1
  const cur = current.value
  if (!cur) return
  activeCompare.value = cur.promptMode === 'cast' ? 'cvc' : cur.targetSide
  window.setTimeout(() => {
    if (!current.value || current.value.id !== cur.id) return
    const speakTarget = cur.promptMode === 'cast' ? cur.pair.cvce : cur.targetSide === 'cvc' ? cur.pair.cvc : cur.pair.cvce
    void playWord(speakTarget.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
  }, 260)
}

function castMagicE() {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.promptMode !== 'cast' || castDone.value) return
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
  if (index.value + 1 >= problems.value.length) {
    props.session.recordRoundFinished()
    finished.value = true
    return
  }
  index.value += 1
  setupCard()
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
      mode-title="魔法 E 工坊"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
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
                type="button"
                class="magic-drop-slot"
                aria-label="在此放入魔法 e"
                @click="castMagicE"
              >
                <span>+ e</span>
                <span class="magic-drop-slot__sub">魔法位</span>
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

        <!-- Before cast: big glowing Magic E wand button! -->
        <div v-if="!castDone" class="cast-tray">
          <button type="button" class="magic-wand-cta" @click="castMagicE">
            <span class="magic-wand-cta__tile">e</span>
            <span class="magic-wand-cta__text">🪄 施放魔法 e！（{{ current.pair.cvc.word }} → {{ current.pair.cvce.word }}）</span>
          </button>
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
            <WordPicture :word-id="displayedWord.id" size="md" clickable @tap="speakCurrent(false)" />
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
                v-if="session.state.showPictures || solved"
                :word-id="side === 'cvc' ? current.pair.cvc.id : current.pair.cvce.id"
                size="sm"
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
  gap: 14px;
}

.magic-card {
  padding: 20px 16px 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.magic-scene {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.before-inset {
  position: absolute;
  top: 0;
  left: 4px;
  z-index: 2;
  padding: 5px;
  border-radius: 16px;
  background: var(--paper);
  border: 2px dashed rgba(43, 60, 56, 0.4);
  box-shadow: 0 4px 10px rgba(35, 51, 47, 0.12);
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
  font-size: 0.95rem;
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
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--purple-light);
  border: 2px solid var(--purple);
  color: var(--purple-lip);
  font-weight: 700;
}

.magic-zh {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--teal-lip);
}

.tiles-stage {
  position: relative;
  padding-top: 24px;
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
  gap: 10px;
}

.magic-drop-slot {
  width: 72px;
  height: 78px;
  border-radius: 18px;
  border: 3px dashed var(--purple);
  background: linear-gradient(180deg, rgba(241, 232, 255, 0.92), rgba(230, 212, 255, 0.72));
  color: var(--purple-lip);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 1.4rem;
  font-weight: 700;
  animation: magicPulse 1.5s ease-in-out infinite;
}

.magic-drop-slot__sub {
  font-size: 0.7rem;
}

.phonics-note {
  margin: 0;
  padding: 6px 12px;
  border-radius: 12px;
  background: var(--purple-light);
  color: var(--purple-lip);
  font-size: 0.84rem;
  font-weight: 600;
}

.audio-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: min(320px, 100%);
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--paper-warm);
  border: 2px solid rgba(43, 60, 56, 0.2);
}

.audio-pill__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 1.05rem;
}

.audio-pill__ipa {
  color: var(--muted);
  font-size: 0.92rem;
}

.audio-pill__slow {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--teal-light);
  border: 1.5px solid var(--teal);
  font-size: 1.15rem;
}

.cast-tray {
  display: flex;
  justify-content: center;
}

.magic-wand-cta {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 10px 22px 10px 12px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--purple-bright), var(--purple));
  color: #fff;
  border: 2.5px solid var(--outline);
  box-shadow:
    0 5px 0 var(--purple-lip),
    0 0 18px rgba(152, 108, 224, 0.4);
  font-size: 1rem;
  font-weight: 700;
  transition: transform 0.12s ease;
}

.magic-wand-cta:active {
  transform: translateY(3px);
  box-shadow: 0 2px 0 var(--purple-lip);
}

.magic-wand-cta__tile {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.22);
  border: 2px dashed #ffda75;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
}

.after-cast {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.compare-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  width: 100%;
}

.compare-btn {
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--paper);
  border: 2.5px solid var(--outline);
  box-shadow: 0 4px 0 #d5c3a1;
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
  background: var(--coral-light);
  border-color: var(--coral);
  box-shadow: 0 4px 0 var(--coral-lip);
}

.compare-btn--active-cvce {
  background: linear-gradient(180deg, var(--purple-bright), var(--purple));
  color: #fff;
  border-color: #3c226b;
  box-shadow:
    0 4px 0 var(--purple-lip),
    0 0 16px rgba(244, 183, 64, 0.45);
}

.compare-btn--active-cvce .compare-btn__zh {
  color: #fff5d6;
}

.compare-btn__word {
  font-size: 1.25rem;
  font-weight: 700;
}

.compare-btn__zh {
  font-size: 0.8rem;
  color: var(--muted);
}

.next-btn {
  min-width: 170px;
}

.listen-title {
  margin: 0;
  font-size: 1.15rem;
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
  gap: 12px;
  width: 100%;
}

.listen-card {
  padding: 14px 8px;
  border-radius: 20px;
  background: var(--paper-warm);
  border: 2.5px solid var(--outline);
  box-shadow: 0 4px 0 #d5c3a1;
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
  box-shadow: 0 4px 0 var(--teal-lip);
}

.listen-card--muted {
  opacity: 0.65;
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
</style>
