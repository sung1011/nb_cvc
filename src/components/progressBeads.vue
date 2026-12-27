<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  current: number
  total: number
  stageLabel: string
  magicAccent?: boolean
}>()

const fillPct = computed(() =>
  props.total > 0 ? Math.min(100, Math.max(8, Math.round((props.current / props.total) * 100))) : 0,
)
</script>

<template>
  <div class="progress-bar-wrap">
    <div
      class="sky-track"
      role="progressbar"
      :aria-valuenow="current"
      aria-valuemin="0"
      :aria-valuemax="total"
      :aria-label="`进度 ${current} / ${total}`"
    >
      <div
        class="sky-track__fill"
        :class="{ 'sky-track__fill--magic': magicAccent }"
        :style="{ width: current === 0 ? '0%' : `${fillPct}%` }"
      />
      <div class="sky-dots">
        <span
          v-for="idx in total"
          :key="idx"
          class="sky-dot"
          :class="{ 'sky-dot--done': idx <= current }"
        />
      </div>
    </div>

    <span class="stage-pill" :class="{ 'stage-pill--magic': magicAccent }">
      {{ stageLabel }}
    </span>
  </div>
</template>

<style scoped>
.progress-bar-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
}

.sky-track {
  position: relative;
  flex: 1;
  min-width: 110px;
  height: 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  border: 2.5px solid #ffffff;
  box-shadow: 0 4px 12px rgba(45, 118, 196, 0.11);
  overflow: hidden;
  display: flex;
  align-items: center;
}

.sky-track__fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #ffdf6d 0%, var(--gold) 100%);
  transition: width 0.35s cubic-bezier(0.22, 1.2, 0.36, 1);
}

.sky-track__fill--magic {
  background: linear-gradient(90deg, #b59dff 0%, var(--purple) 100%);
}

.sky-dots {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex;
  justify-content: space-evenly;
  align-items: center;
}

.sky-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(98, 122, 148, 0.25);
}

.sky-dot--done {
  background: rgba(158, 107, 5, 0.38);
}

.stage-pill {
  padding: 5px 14px;
  border-radius: 999px;
  background: linear-gradient(180deg, #ffe37a, var(--gold));
  border: 2.5px solid #ffffff;
  box-shadow: 0 4px 12px rgba(221, 161, 18, 0.22);
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.stage-pill--magic {
  background: linear-gradient(180deg, #b196ff, var(--purple));
  color: #fff;
  box-shadow: 0 4px 12px rgba(125, 92, 230, 0.25);
}

@media (max-height: 700px) {
  .sky-track {
    height: 14px;
  }
  .stage-pill {
    padding: 3px 10px;
    font-size: 0.74rem;
  }
}
</style>
