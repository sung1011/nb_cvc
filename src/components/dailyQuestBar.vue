<script setup lang="ts">
import type { DailyQuestState } from '../logic/dailyQuest'
import type { PlayKind } from '../logic/playKind'

defineProps<{
  quest: DailyQuestState
}>()

const emit = defineEmits<{
  jump: [mode: PlayKind]
}>()
</script>

<template>
  <div class="quest-bar" role="region" aria-label="今日小任务">
    <button
      v-for="item in quest.items"
      :key="item.id"
      type="button"
      class="quest-pill"
      :class="{ 'quest-pill--done': item.progress >= item.target }"
      @click="emit('jump', item.recommendedMode)"
    >
      <span class="quest-pill__icon">{{ item.progress >= item.target ? '✅' : item.icon }}</span>
      <span class="quest-pill__label">{{ item.label }}</span>
      <span class="quest-pill__count">{{ item.progress }}/{{ item.target }}</span>
    </button>
  </div>
</template>

<style scoped>
.quest-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quest-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(255, 253, 248, 0.88);
  border: 1.5px solid rgba(43, 60, 56, 0.2);
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink);
  transition: transform 0.12s ease;
}

.quest-pill:active {
  transform: scale(0.96);
}

.quest-pill--done {
  background: var(--teal-light);
  border-color: var(--teal);
  color: var(--teal-lip);
}

.quest-pill__count {
  padding: 1px 6px;
  border-radius: 99px;
  background: rgba(43, 60, 56, 0.08);
  font-size: 0.74rem;
}

.quest-pill--done .quest-pill__count {
  background: rgba(29, 138, 127, 0.18);
}
</style>
