<script setup lang="ts">
import { onMounted } from 'vue'
import type { WordEntry } from '../data/wordBank'
import { playRoundFanfare } from '../logic/soundEffects'
import { playCue, playWord } from '../logic/speechEngine'
import WordPicture from './wordPicture.vue'

defineProps<{
  modeTitle: string
  practicedWords: readonly WordEntry[]
  stars: number
}>()

const emit = defineEmits<{
  again: []
  atlas: []
}>()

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
  padding: 26px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.stars-row {
  display: flex;
  gap: 10px;
  font-size: 2.5rem;
}

.star {
  color: #e4d7bd;
  text-shadow: 0 2px 0 rgba(43, 60, 56, 0.2);
}

.star--lit {
  color: var(--gold);
  text-shadow: 0 3px 0 var(--gold-lip);
}

.complete-title {
  margin: 0;
  font-size: 1.45rem;
}

.complete-sub {
  margin: 0;
  color: var(--muted);
  font-size: 0.92rem;
}

.word-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin: 4px 0;
}

.mini-word {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 8px;
  border-radius: 16px;
  background: var(--paper-warm);
  border: 2px solid rgba(43, 60, 56, 0.18);
  transition: transform 0.12s ease;
}

.mini-word:active {
  transform: scale(0.95);
}

.mini-word__text {
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--ink);
}

.mini-word__zh {
  font-size: 0.75rem;
  color: var(--muted);
}

.complete-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 6px;
}
</style>
