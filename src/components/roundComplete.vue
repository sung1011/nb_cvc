<script setup lang="ts">
import { computed, onMounted } from 'vue'
import type { WordEntry } from '../data/wordBank'
import { getPlayModeMeta, type PlayKind } from '../logic/playKind'
import { playRoundFanfare } from '../logic/soundEffects'
import { playCue, playWord } from '../logic/speechEngine'
import WordPicture from './wordPicture.vue'

const props = defineProps<{
  modeTitle: string
  practicedWords: readonly WordEntry[]
  stars: number
  nextMode?: PlayKind
}>()

const emit = defineEmits<{
  again: []
  atlas: []
  nextStep: [mode: PlayKind]
}>()

const nextMeta = computed(() => (props.nextMode ? getPlayModeMeta(props.nextMode) : null))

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
    <p class="complete-sub">点一点刚才拼过的词卡，再听听标准读音吧</p>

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
        <span class="mini-word__zh">{{ w.zh }}</span>
      </button>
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
        ⭐ 看词墙勋章
      </button>
    </div>
  </div>
</template>

<style scoped>
.complete-card {
  padding: 24px 18px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.stars-row {
  display: flex;
  gap: 10px;
  font-size: 2.4rem;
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
  font-size: 1.38rem;
}

.complete-sub {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
}

.word-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  margin: 4px 0;
}

.mini-word {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 8px;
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
  font-size: 1.02rem;
  color: var(--ink);
}

.mini-word__zh {
  font-size: 0.74rem;
  color: var(--muted);
}

.complete-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 6px;
}
</style>
