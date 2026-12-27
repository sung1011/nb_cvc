<script setup lang="ts">
defineProps<{
  current: number
  total: number
  stageLabel: string
  magicAccent?: boolean
}>()
</script>

<template>
  <div class="beads-row">
    <div class="beads" :aria-label="`进度 ${current} / ${total}`">
      <span
        v-for="idx in total"
        :key="idx"
        class="bead"
        :class="{
          'bead--done': idx <= current,
          'bead--now': idx === current + 1,
          'bead--magic': magicAccent && idx <= current,
        }"
      />
    </div>
    <span class="stage-pill" :class="{ 'stage-pill--magic': magicAccent }">
      {{ stageLabel }}
    </span>
  </div>
</template>

<style scoped>
.beads-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.beads {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  position: relative;
}

.bead {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  border: 2px solid var(--outline);
  background: rgba(255, 253, 248, 0.85);
  transition:
    transform 0.2s ease,
    background 0.2s ease;
}

.bead--done {
  background: radial-gradient(circle at 35% 30%, #ffe38b, var(--gold));
  box-shadow: 0 2px 4px rgba(148, 93, 14, 0.25);
}

.bead--magic {
  background: radial-gradient(circle at 35% 30%, #e5caff, var(--purple));
  box-shadow: 0 0 8px rgba(125, 82, 196, 0.45);
}

.bead--now {
  transform: scale(1.16);
  background: var(--gold-light);
}

.stage-pill {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--paper-warm);
  border: 2px solid rgba(43, 60, 56, 0.24);
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink);
}

.stage-pill--magic {
  background: var(--purple-light);
  border-color: var(--purple);
  color: var(--purple-lip);
}
</style>
