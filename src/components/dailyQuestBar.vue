<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { DailyQuestState } from '../logic/dailyQuest'
import type { PlayKind } from '../logic/playKind'

const props = defineProps<{
  quest: DailyQuestState
}>()

const emit = defineEmits<{
  jump: [mode: PlayKind]
}>()

const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)

const doneCount = computed(
  () => props.quest.items.filter((item) => item.progress >= item.target).length,
)
const allDone = computed(
  () => props.quest.items.length > 0 && doneCount.value === props.quest.items.length,
)
const nextItem = computed(
  () => props.quest.items.find((item) => item.progress < item.target) ?? null,
)

function toggleOpen() {
  open.value = !open.value
}

function jumpTo(mode: PlayKind) {
  open.value = false
  emit('jump', mode)
}

function onDocPointerDown(ev: PointerEvent) {
  if (!open.value) return
  const target = ev.target as Node | null
  if (rootEl.value && target && !rootEl.value.contains(target)) {
    open.value = false
  }
}

function onDocKeyDown(ev: KeyboardEvent) {
  if (ev.key === 'Escape' && open.value) {
    open.value = false
  }
}

onMounted(() => {
  window.addEventListener('pointerdown', onDocPointerDown)
  window.addEventListener('keydown', onDocKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('pointerdown', onDocPointerDown)
  window.removeEventListener('keydown', onDocKeyDown)
})
</script>

<template>
  <div ref="rootEl" class="quest-shell" role="region" aria-label="今日小任务">
    <button
      type="button"
      class="quest-trigger"
      :class="{ 'quest-trigger--done': allDone, 'quest-trigger--open': open }"
      :aria-expanded="open"
      @click="toggleOpen"
    >
      <span class="quest-trigger__badge">{{ allDone ? '🏆' : '🎯' }}</span>
      <span class="quest-trigger__title">
        {{ allDone ? '今日任务已完成' : '今日任务' }}
      </span>
      <span class="quest-trigger__count">{{ doneCount }}/{{ quest.items.length }}</span>

      <span class="quest-pips" aria-hidden="true">
        <span
          v-for="item in quest.items"
          :key="item.id"
          class="quest-pip"
          :class="{ 'quest-pip--done': item.progress >= item.target }"
        />
      </span>

      <span v-if="nextItem" class="quest-trigger__next">
        {{ nextItem.icon }} {{ nextItem.label }} {{ nextItem.progress }}/{{ nextItem.target }}
      </span>

      <span class="quest-trigger__caret" aria-hidden="true">{{ open ? '▴' : '▾' }}</span>
    </button>

    <div v-if="open" class="quest-popover story-card anim-confetti">
      <div class="quest-popover__head">
        <span>🎯 今日 3 项小任务</span>
        <span class="quest-popover__sub">集齐得今日打卡大印章</span>
      </div>
      <div class="quest-list">
        <button
          v-for="item in quest.items"
          :key="item.id"
          type="button"
          class="quest-row"
          :class="{ 'quest-row--done': item.progress >= item.target }"
          @click="jumpTo(item.recommendedMode)"
        >
          <span class="quest-row__icon">{{ item.progress >= item.target ? '✅' : item.icon }}</span>
          <span class="quest-row__label">{{ item.label }}</span>
          <span class="quest-row__count">{{ item.progress }}/{{ item.target }}</span>
          <span class="quest-row__go">{{ item.progress >= item.target ? '已完成' : '去练 →' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.quest-shell {
  position: relative;
  display: flex;
  justify-content: center;
  z-index: 20;
}

.quest-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 100%;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  border: 1.5px solid rgba(255, 255, 255, 0.96);
  box-shadow: 0 4px 12px rgba(45, 118, 196, 0.09);
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink);
  transition:
    transform 0.12s ease,
    box-shadow 0.14s ease;
}

.quest-trigger:active {
  transform: scale(0.97);
}

.quest-trigger--open {
  box-shadow:
    0 6px 16px rgba(40, 123, 232, 0.16),
    0 0 0 2px rgba(40, 123, 232, 0.22);
}

.quest-trigger--done {
  background: var(--teal-light);
  border-color: #9be5cd;
  color: #167a5c;
}

.quest-trigger__count {
  padding: 1px 7px;
  border-radius: 999px;
  background: #edf5fd;
  color: var(--coral);
  font-size: 0.72rem;
}

.quest-trigger--done .quest-trigger__count {
  background: rgba(48, 190, 146, 0.18);
  color: #167a5c;
}

.quest-pips {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.quest-pip {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d5e6f7;
}

.quest-pip--done {
  background: var(--teal);
}

.quest-trigger__next {
  color: var(--muted);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 170px;
}

.quest-trigger__caret {
  color: var(--muted);
  font-size: 0.72rem;
}

.quest-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  width: min(350px, calc(100vw - 24px));
  padding: 12px;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow:
    0 18px 40px rgba(28, 42, 58, 0.18),
    0 4px 12px rgba(45, 118, 196, 0.1);
}

.quest-popover__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.84rem;
  font-weight: 700;
  padding: 0 4px;
}

.quest-popover__sub {
  font-size: 0.72rem;
  color: var(--muted);
  font-weight: 600;
}

.quest-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.quest-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 9px 12px;
  border-radius: 15px;
  background: #f4f9ff;
  border: 1.5px solid #e0eefb;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink);
  text-align: left;
  transition: transform 0.12s ease;
}

.quest-row:active {
  transform: scale(0.98);
}

.quest-row--done {
  background: var(--teal-light);
  border-color: #a1e5ce;
  color: #167a5c;
}

.quest-row__label {
  flex: 1;
}

.quest-row__count {
  padding: 2px 8px;
  border-radius: 99px;
  background: #ffffff;
  color: var(--muted);
  font-size: 0.74rem;
}

.quest-row--done .quest-row__count {
  color: #167a5c;
}

.quest-row__go {
  font-size: 0.74rem;
  color: var(--coral);
}

.quest-row--done .quest-row__go {
  color: #167a5c;
}

@media (max-width: 420px) {
  .quest-trigger__next {
    max-width: 118px;
    font-size: 0.73rem;
  }
}

@media (max-height: 700px) {
  .quest-trigger {
    padding: 3px 10px;
    font-size: 0.73rem;
    gap: 5px;
  }
}
</style>
