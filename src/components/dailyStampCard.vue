<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { getRecentCalendarDays } from '../logic/dailyQuest'
import { playRoundFanfare } from '../logic/soundEffects'
import { playCue } from '../logic/speechEngine'

const props = defineProps<{
  stampDays: readonly string[]
  streakDays: number
}>()

const emit = defineEmits<{
  close: []
}>()

const weekDays = computed(() => getRecentCalendarDays(7))
const stampSet = computed(() => new Set(props.stampDays))

onMounted(() => {
  playRoundFanfare()
  window.setTimeout(() => {
    void playCue('daily_done')
  }, 360)
})
</script>

<template>
  <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="今日打卡大印章">
    <div class="story-card stamp-modal anim-confetti">
      <div class="stamp-seal">
        <span class="stamp-seal__top">今日打卡</span>
        <span class="stamp-seal__star">★</span>
        <span class="stamp-seal__sub">一起拼</span>
      </div>
      <h2 class="stamp-title">今日小任务全部完成！</h2>
      <p class="stamp-sub">已连续打卡 <strong>{{ streakDays }}</strong> 天，继续保持好耳感！</p>

      <div class="week-strip">
        <div
          v-for="day in weekDays"
          :key="day"
          class="day-cell"
          :class="{ 'day-cell--lit': stampSet.has(day) }"
        >
          <span class="day-cell__num">{{ day.slice(8) }}</span>
          <span class="day-cell__mark">{{ stampSet.has(day) ? '⭐' : '·' }}</span>
        </div>
      </div>

      <button type="button" class="pill-btn pill-btn--teal" @click="emit('close')">
        收下印章！
      </button>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(28, 42, 58, 0.42);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.stamp-modal {
  max-width: 380px;
  width: 100%;
  padding: 26px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.stamp-seal {
  width: 104px;
  height: 104px;
  border-radius: 50%;
  border: 4px solid #ffffff;
  background: linear-gradient(180deg, #ffe37a, var(--gold));
  color: var(--ink);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transform: rotate(-6deg);
  box-shadow: 0 10px 24px rgba(255, 201, 56, 0.36);
}

.stamp-seal__top {
  font-size: 0.78rem;
  font-weight: 700;
}

.stamp-seal__star {
  font-size: 1.9rem;
  line-height: 1;
  color: #ffffff;
  text-shadow: 0 2px 6px rgba(221, 161, 18, 0.5);
}

.stamp-seal__sub {
  font-size: 0.72rem;
  font-weight: 700;
}

.stamp-title {
  margin: 0;
  font-size: 1.35rem;
}

.stamp-sub {
  margin: 0;
  font-size: 0.92rem;
  color: var(--muted);
}

.week-strip {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  width: 100%;
}

.day-cell {
  padding: 6px 2px;
  border-radius: 12px;
  background: #f2f8ff;
  border: 1.5px solid #ddebfa;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 0.75rem;
}

.day-cell--lit {
  background: var(--gold-light);
  border-color: var(--gold);
}
</style>
