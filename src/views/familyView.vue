<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import ProgressBeads from '../components/progressBeads.vue'
import RoundComplete from '../components/roundComplete.vue'
import WordPicture from '../components/wordPicture.vue'
import type { WordEntry } from '../data/wordBank'
import { buildFamilyRound, type FamilyProblem } from '../logic/problems'
import {
  playCorrectChime,
  playMagicZap,
  playSoftNudge,
  playTileTap,
  warmSoundEffects,
} from '../logic/soundEffects'
import { cancelSpeech, playWord } from '../logic/speechEngine'
import type { AppSession } from '../session/appSession'

const props = defineProps<{
  session: AppSession
}>()

const emit = defineEmits<{
  openAtlas: []
}>()

const problems = ref<FamilyProblem[]>([])
const index = ref(0)
const wheelIdx = ref(0)
const solved = ref(false)
const finished = ref(false)
const wrongBounce = ref(false)
const sortIdx = ref(0)
const sortedLeft = ref<WordEntry[]>([])
const sortedRight = ref<WordEntry[]>([])
const wrongHouse = ref<'' | 'left' | 'right'>('')
const totalMisses = ref(0)

const current = computed(() => problems.value[index.value] ?? null)
const wheelWord = computed<WordEntry | null>(() => {
  const cur = current.value
  if (!cur || cur.kind !== 'wheel') return null
  return cur.familyWords[wheelIdx.value] ?? cur.familyWords[0] ?? null
})
const currentBubble = computed(() => {
  const cur = current.value
  if (!cur || cur.kind !== 'sort') return null
  return cur.bubbles[sortIdx.value] ?? null
})
const practicedWords = computed<WordEntry[]>(() => {
  const out: WordEntry[] = []
  for (const p of problems.value) {
    if (p.kind === 'wheel') out.push(p.target)
    else if (p.bubbles[0]) out.push(p.bubbles[0].word)
  }
  return out
})
const earnedStars = computed(() => (totalMisses.value === 0 ? 3 : totalMisses.value <= 2 ? 2 : 1))

function startNewRound() {
  cancelSpeech()
  problems.value = buildFamilyRound({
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

function setupCard() {
  cancelSpeech()
  solved.value = false
  wrongBounce.value = false
  wrongHouse.value = ''
  sortIdx.value = 0
  sortedLeft.value = []
  sortedRight.value = []
  const cur = current.value
  if (!cur) return
  if (cur.kind === 'wheel') {
    wheelIdx.value = cur.startIndex
    window.setTimeout(() => {
      if (current.value?.id === cur.id) {
        void playWord(cur.target.id, { rate: props.session.state.slowDefault ? 0.82 : 1 })
      }
    }, 240)
  } else {
    const first = cur.bubbles[0]
    if (first) {
      window.setTimeout(() => {
        if (current.value?.id === cur.id) void playWord(first.word.id)
      }, 240)
    }
  }
}

function spinWheel(delta: number) {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.kind !== 'wheel' || solved.value) return
  const len = cur.familyWords.length
  wheelIdx.value = (wheelIdx.value + delta + len) % len
  playTileTap(wheelIdx.value)
  const w = cur.familyWords[wheelIdx.value]
  if (w) void playWord(w.id)
}

function selectWheelIndex(idx: number) {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.kind !== 'wheel' || solved.value) return
  wheelIdx.value = idx
  playTileTap(idx)
  const w = cur.familyWords[idx]
  if (w) void playWord(w.id)
}

function confirmWheel() {
  warmSoundEffects()
  const cur = current.value
  if (!cur || cur.kind !== 'wheel' || solved.value || !wheelWord.value) return
  if (wheelWord.value.id === cur.target.id) {
    solved.value = true
    if (cur.target.kind === 'cvce') playMagicZap()
    else playCorrectChime()
    props.session.recordOutcome(cur.target.id, true, 'family')
    window.setTimeout(() => void playWord(cur.target.id), 220)
  } else {
    wrongBounce.value = true
    totalMisses.value += 1
    playSoftNudge()
    props.session.recordOutcome(cur.target.id, false, 'family')
    void playWord(cur.target.id)
    window.setTimeout(() => {
      wrongBounce.value = false
    }, 480)
  }
}

function dropIntoHouse(side: 'left' | 'right') {
  warmSoundEffects()
  const cur = current.value
  const bubble = currentBubble.value
  if (!cur || cur.kind !== 'sort' || !bubble || solved.value) return
  if (bubble.side === side) {
    playTileTap(sortIdx.value + 1)
    if (side === 'left') sortedLeft.value = [...sortedLeft.value, bubble.word]
    else sortedRight.value = [...sortedRight.value, bubble.word]
    props.session.recordOutcome(bubble.word.id, true, 'family')
    if (sortIdx.value + 1 >= cur.bubbles.length) {
      solved.value = true
      playCorrectChime()
    } else {
      sortIdx.value += 1
      const nextB = cur.bubbles[sortIdx.value]
      if (nextB) {
        window.setTimeout(() => void playWord(nextB.word.id), 320)
      }
    }
  } else {
    wrongHouse.value = side
    totalMisses.value += 1
    playSoftNudge()
    props.session.recordOutcome(bubble.word.id, false, 'family')
    void playWord(bubble.word.id)
    window.setTimeout(() => {
      wrongHouse.value = ''
    }, 480)
  }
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
  () => [
    props.session.state.activeStages.join(','),
    props.session.state.roundSize,
    props.session.state.includeExtraWords,
  ],
  startNewRound,
  { immediate: true },
)

onUnmounted(cancelSpeech)
</script>

<template>
  <section class="mode-wrap">
    <RoundComplete
      v-if="finished"
      mode-title="音族摩天轮"
      :practiced-words="practicedWords"
      :stars="earnedStars"
      @again="startNewRound"
      @atlas="emit('openAtlas')"
    />

    <template v-else-if="current">
      <ProgressBeads
        :current="index + (solved ? 1 : 0)"
        :total="problems.length"
        :stage-label="
          current.kind === 'wheel'
            ? `音族 ${current.rime}`
            : `${current.leftRime} vs ${current.rightRime}`
        "
        :magic-accent="
          current.kind === 'wheel'
            ? current.target.kind === 'cvce'
            : current.leftRime.endsWith('e') || current.rightRime.endsWith('e')
        "
      />

      <!-- ==================== WHEEL MODE: Spin Onset + Fixed Rime ==================== -->
      <div v-if="current.kind === 'wheel' && wheelWord" class="story-card family-card">
        <div class="wheel-head">
          <WordPicture
            v-if="session.state.showPictures || solved"
            :word-id="current.target.id"
            size="md"
            clickable
            @tap="playWord(current.target.id)"
          />
          <button
            type="button"
            class="pill-btn pill-btn--teal pill-btn--sm"
            @click="playWord(current.target.id)"
          >
            🔊 听目标词
          </button>
          <p class="family-tip">
            {{ solved ? `🎉 拼对啦！${current.target.word}（${current.target.zh}）` : '拨动左侧首字母转轮，转出听到的同族单词！' }}
          </p>
        </div>

        <div class="wheel-machine" :class="{ 'anim-wobble': wrongBounce }">
          <!-- Left spinning onset wheel -->
          <div class="onset-wheel">
            <button
              type="button"
              class="wheel-arrow"
              aria-label="上一个首字母"
              :disabled="solved"
              @click="spinWheel(-1)"
            >
              ▲
            </button>
            <div class="onset-window">
              {{ wheelWord.word[0] }}
            </div>
            <button
              type="button"
              class="wheel-arrow"
              aria-label="下一个首字母"
              :disabled="solved"
              @click="spinWheel(1)"
            >
              ▼
            </button>
          </div>

          <span class="plus-sign">+</span>

          <!-- Right fixed glowing rime block -->
          <div
            class="rime-block"
            :class="{ 'rime-block--magic': current.target.kind === 'cvce' }"
          >
            {{ current.rime.slice(1) }}
          </div>
        </div>

        <!-- Quick onset chips for effortless 5-year-old tapping -->
        <div v-if="!solved" class="onset-chips">
          <button
            v-for="(fw, fIdx) in current.familyWords"
            :key="fw.id"
            type="button"
            class="onset-chip"
            :class="{ 'onset-chip--active': fIdx === wheelIdx }"
            @click="selectWheelIndex(fIdx)"
          >
            {{ fw.word[0] }}
          </button>
        </div>

        <button
          v-if="!solved"
          type="button"
          class="pill-btn pill-btn--coral"
          @click="confirmWheel"
        >
          ✅ 就是 {{ wheelWord.word }}！
        </button>

        <!-- After solve: whole word family showcase strip -->
        <div v-else class="family-showcase">
          <span class="family-showcase__label">✨ 同族 {{ current.rime }} 大家庭（点词听押韵）：</span>
          <div class="family-pills">
            <button
              v-for="fw in current.familyWords"
              :key="fw.id"
              type="button"
              class="family-pill"
              :class="{ 'family-pill--target': fw.id === current.target.id }"
              @click="playWord(fw.id)"
            >
              🔊 {{ fw.word }}
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== SORT MODE: 2 Contrasting Rime Houses ==================== -->
      <div v-else-if="current.kind === 'sort'" class="story-card family-card">
        <p class="family-tip">
          {{ solved ? '🎉 泡泡全部送回正确的音族小屋啦！' : '🫧 把单词泡泡送进押韵的音族小屋吧！' }}
        </p>

        <div v-if="!solved && currentBubble" class="bubble-stage anim-confetti" :key="currentBubble.word.id">
          <button
            type="button"
            class="word-bubble"
            @click="playWord(currentBubble.word.id)"
          >
            <WordPicture
              v-if="session.state.showPictures"
              :word-id="currentBubble.word.id"
              size="sm"
            />
            <span class="word-bubble__en">{{ currentBubble.word.word }}</span>
            <span class="word-bubble__spk">🔊</span>
          </button>
        </div>

        <div class="houses-grid">
          <button
            type="button"
            class="rime-house rime-house--left"
            :class="{ 'anim-wobble': wrongHouse === 'left' }"
            @click="dropIntoHouse('left')"
          >
            <span class="house-roof">🏠</span>
            <span class="house-rime">{{ current.leftRime }}</span>
            <div class="house-words">
              <span v-for="w in sortedLeft" :key="w.id" class="house-tag">{{ w.word }}</span>
            </div>
          </button>

          <button
            type="button"
            class="rime-house rime-house--right"
            :class="{ 'anim-wobble': wrongHouse === 'right' }"
            @click="dropIntoHouse('right')"
          >
            <span class="house-roof">{{ current.rightRime.endsWith('e') ? '🪄' : '🏡' }}</span>
            <span class="house-rime">{{ current.rightRime }}</span>
            <div class="house-words">
              <span v-for="w in sortedRight" :key="w.id" class="house-tag">{{ w.word }}</span>
            </div>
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

.family-card {
  padding: 16px 14px 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.wheel-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.family-tip {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--ink);
  text-align: center;
}

.wheel-machine {
  display: flex;
  align-items: center;
  gap: 8px;
}

.onset-wheel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.wheel-arrow {
  width: 58px;
  height: 30px;
  border-radius: 999px;
  background: #f2f8ff;
  border: 1.5px solid #d5e5f5;
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 700;
}

.onset-window {
  width: 74px;
  height: 80px;
  border-radius: 20px;
  background: linear-gradient(180deg, #ffffff, #f7fbff);
  color: var(--ink);
  border: 1.5px solid #d6e5f3;
  box-shadow:
    0 4px 0 #d5e4f2,
    0 8px 18px rgba(45, 118, 196, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Fredoka', sans-serif;
  font-size: 2.85rem;
  font-weight: 700;
}

.plus-sign {
  font-size: 1.2rem;
  font-weight: 700;
  color: rgba(98, 122, 148, 0.42);
}

.rime-block {
  min-width: 112px;
  height: 80px;
  padding: 0 18px;
  border-radius: 20px;
  background: linear-gradient(180deg, #ffffff, #fffdf6);
  color: var(--ink);
  border: 1.5px solid #eedb9c;
  box-shadow:
    0 4px 0 #e6d7a8,
    0 0 16px rgba(255, 209, 76, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Fredoka', sans-serif;
  font-size: 2.85rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.rime-block--magic {
  background: linear-gradient(180deg, #ffffff, #f8f5ff);
  border-color: #d1c4f5;
  box-shadow:
    0 4px 0 #cfc4ee,
    0 0 16px rgba(125, 92, 230, 0.18);
}

.onset-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.onset-chip {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: #f2f8ff;
  border: 1.5px solid #d5e5f5;
  color: var(--ink);
  font-family: 'Fredoka', sans-serif;
  font-size: 1.35rem;
  font-weight: 700;
}

.onset-chip--active {
  background: var(--gold-light);
  border-color: var(--gold);
  color: var(--ink);
  transform: scale(1.06);
  box-shadow: 0 4px 10px rgba(255, 201, 56, 0.25);
}

.family-showcase {
  width: 100%;
  padding: 12px;
  border-radius: 18px;
  background: #f2f8ff;
  border: 1.5px solid #dcebfa;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.family-showcase__label {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--muted);
}

.family-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.family-pill {
  padding: 6px 13px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #d5e5f5;
  box-shadow: 0 3px 8px rgba(45, 118, 196, 0.08);
  font-weight: 700;
}

.family-pill--target {
  background: var(--gold-light);
  border-color: var(--gold);
}

.bubble-stage {
  display: flex;
  justify-content: center;
}

.word-bubble {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 10px 20px 10px 12px;
  border-radius: 999px;
  background: #ffffff;
  border: 2px solid #ffe08a;
  box-shadow:
    0 4px 0 #ebd17d,
    0 8px 20px rgba(255, 201, 56, 0.22);
}

.word-bubble__en {
  font-family: 'Fredoka', sans-serif;
  font-size: 1.8rem;
  font-weight: 700;
}

.word-bubble__spk {
  font-size: 1.25rem;
}

.houses-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  width: 100%;
}

.rime-house {
  min-height: 138px;
  padding: 14px 10px;
  border-radius: 24px;
  border: 1.5px solid #d6e6f5;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.rime-house--left {
  background: #f2f8ff;
  border-color: #c8e1f8;
  box-shadow: 0 4px 0 #d0e3f6;
}

.rime-house--right {
  background: #f6f3ff;
  border-color: #d6c8f8;
  box-shadow: 0 4px 0 #d7cdf2;
}

.house-roof {
  font-size: 1.6rem;
}

.house-rime {
  font-family: 'Fredoka', sans-serif;
  font-size: 1.7rem;
  font-weight: 700;
}

.house-words {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  justify-content: center;
}

.house-tag {
  padding: 3px 10px;
  border-radius: 99px;
  background: #ffffff;
  border: 1.5px solid #d5e5f5;
  font-size: 0.85rem;
  font-weight: 700;
}

.next-wrap {
  display: flex;
  justify-content: center;
}
</style>
