<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  pickDecodableSentence,
  tokenizeDecodableSentence,
} from '../data/decodableSentences'
import type { WordEntry } from '../data/wordBank'
import { getPlayModeMeta, type PlayKind } from '../logic/playKind'
import { playRoundFanfare, playTileTap, warmSoundEffects } from '../logic/soundEffects'
import { playCue, playSentence, playWord } from '../logic/speechEngine'
import WordPicture from './wordPicture.vue'

const props = withDefaults(
  defineProps<{
    modeTitle: string
    practicedWords: readonly WordEntry[]
    stars: number
    nextMode?: PlayKind
    showZh?: boolean
  }>(),
  {
    showZh: true,
  },
)

const emit = defineEmits<{
  again: []
  atlas: []
  nextStep: [mode: PlayKind]
}>()

const readingSentence = ref(false)
const activeWordId = ref('')

const nextMeta = computed(() => (props.nextMode ? getPlayModeMeta(props.nextMode) : null))
const sentence = computed(() => pickDecodableSentence(props.practicedWords))
const practicedSet = computed(() => new Set(props.practicedWords.map((w) => w.id)))
const sentenceTokens = computed(() =>
  tokenizeDecodableSentence(sentence.value, practicedSet.value),
)

async function readMiniSentence(slow = false) {
  warmSoundEffects()
  readingSentence.value = true
  await playSentence(sentence.value.id, sentence.value.en, { rate: slow ? 0.82 : 1 })
  readingSentence.value = false
}

function tapSentenceWord(wordId: string) {
  warmSoundEffects()
  activeWordId.value = wordId
  playTileTap(2)
  void playWord(wordId)
  window.setTimeout(() => {
    if (activeWordId.value === wordId) activeWordId.value = ''
  }, 450)
}

onMounted(() => {
  playRoundFanfare()
  window.setTimeout(() => {
    void playCue('round_done')
  }, 420)
})
</script>

<template>
  <div class="story-card complete-card anim-confetti">
    <div class="stars-row" aria-label="获得星星">
      <span v-for="n in 3" :key="n" class="star" :class="{ 'star--lit': n <= stars }">★</span>
    </div>
    <h2 class="complete-title">太棒啦！完成一轮{{ modeTitle }}</h2>
    <p class="complete-sub">点一点刚练过的词卡，再试试读下面这句英文小短句吧！</p>

    <div class="word-strip">
      <button
        v-for="w in practicedWords"
        :key="w.id"
        type="button"
        class="mini-word"
        @click="playWord(w.id)"
      >
        <WordPicture :word-id="w.id" size="sm" />
        <span class="mini-word__text">{{ w.word }}</span>
        <span v-if="showZh" class="mini-word__zh">{{ w.zh }}</span>
      </button>
    </div>

    <!-- Decodable Mini-Sentence bridge from word decoding to real sentence reading -->
    <div class="sentence-card" role="region" aria-label="本轮拼读小短句">
      <div class="sentence-card__head">
        <span class="sentence-card__kicker">📖 拼读小短句</span>
        <div class="sentence-card__audio">
          <button
            type="button"
            class="sent-btn"
            :class="{ 'sent-btn--playing': readingSentence }"
            @click="readMiniSentence(false)"
          >
            🔊 听整句
          </button>
          <button
            type="button"
            class="sent-btn sent-btn--slow"
            aria-label="慢速听整句"
            @click="readMiniSentence(true)"
          >
            🐢
          </button>
        </div>
      </div>

      <p class="sentence-text">
        <template v-for="(tok, idx) in sentenceTokens" :key="idx">
          <button
            v-if="tok.wordId"
            type="button"
            class="sent-word"
            :class="{
              'sent-word--practiced': tok.practiced,
              'sent-word--active': activeWordId === tok.wordId,
            }"
            @click="tapSentenceWord(tok.wordId)"
          >
            {{ tok.text }}
          </button>
          <span v-else>{{ tok.text }}</span>
        </template>
      </p>

      <p v-if="showZh" class="sentence-zh">{{ sentence.zh }}</p>
    </div>

    <div class="complete-actions">
      <button
        v-if="nextMeta"
        type="button"
        class="pill-btn pill-btn--coral"
        @click="emit('nextStep', nextMeta.id)"
      >
        {{ nextMeta.icon }} 下一步：{{ nextMeta.titleZh }} →
      </button>
      <button type="button" class="pill-btn pill-btn--teal" @click="emit('again')">
        🔄 再来一轮
      </button>
      <button type="button" class="pill-btn pill-btn--gold" @click="emit('atlas')">
        🏅 看词墙勋章
      </button>
    </div>
  </div>
</template>

<style scoped>
.complete-card {
  padding: 22px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.stars-row {
  display: flex;
  gap: 10px;
  font-size: 2.3rem;
}

.star {
  color: #dbe8f5;
}

.star--lit {
  color: var(--gold);
  text-shadow: 0 3px 10px rgba(255, 201, 56, 0.45);
}

.complete-title {
  margin: 0;
  font-size: 1.32rem;
}

.complete-sub {
  margin: 0;
  color: var(--muted);
  font-size: 0.88rem;
}

.word-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: 2px 0;
}

.mini-word {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 7px;
  border-radius: 18px;
  background: #f5faff;
  border: 1.5px solid #dcebfa;
  transition: transform 0.12s ease;
}

.mini-word:active {
  transform: scale(0.95);
}

.mini-word__text {
  font-weight: 700;
  font-size: 1rem;
  color: var(--ink);
}

.mini-word__zh {
  font-size: 0.72rem;
  color: var(--muted);
}

.sentence-card {
  width: 100%;
  padding: 13px 14px;
  border-radius: 22px;
  background: linear-gradient(180deg, #f3f9ff, #ebf5ff);
  border: 1.5px solid #d5e8fa;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.sentence-card__head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sentence-card__kicker {
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--coral);
}

.sentence-card__audio {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.sent-btn {
  padding: 5px 12px;
  border-radius: 999px;
  background: #ffffff;
  border: 1.5px solid #cde4fa;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ink);
  box-shadow: 0 3px 8px rgba(45, 118, 196, 0.09);
  min-height: 34px;
}

.sent-btn--playing {
  background: var(--teal-light);
  border-color: var(--teal);
  color: var(--teal-lip);
}

.sent-btn--slow {
  padding: 5px 10px;
}

.sentence-text {
  margin: 2px 0 0;
  font-family: 'Fredoka', 'Nunito', sans-serif;
  font-size: clamp(1.22rem, 4.4vw, 1.48rem);
  font-weight: 600;
  line-height: 1.55;
  color: var(--ink);
}

.sent-word {
  display: inline-block;
  padding: 0 5px;
  margin: 0 1px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.9);
  border-bottom: 2.5px solid #b9d7f5;
  font-family: inherit;
  font-size: inherit;
  font-weight: 700;
  color: var(--ink);
  transition: transform 0.12s ease, background 0.15s ease;
}

.sent-word--practiced {
  background: var(--gold-light);
  border-bottom-color: var(--gold);
}

.sent-word--active {
  transform: scale(1.08);
  background: #fff3c4;
}

.sentence-zh {
  margin: 0;
  font-size: 0.84rem;
  color: var(--muted);
  font-weight: 600;
}

.complete-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 4px;
}
</style>
