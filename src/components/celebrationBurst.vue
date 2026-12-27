<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  tick: number
  kind: 'sky' | 'magic'
}>()

interface Particle {
  id: number
  symbol: string
  color: string
  dx: number
  dy: number
  rot: number
  scale: number
}

const particles = ref<Particle[]>([])
let clearTimer = 0

const SKY_COLORS = ['#ffc938', '#30be92', '#4596ff', '#ffdf66', '#62b2ff']
const MAGIC_COLORS = ['#9b7df7', '#ffc938', '#48d6aa', '#7d5ce6', '#ffdf66']
const SYMBOLS = ['✦', '★', '●', '✨', '◆']

watch(
  () => props.tick,
  (val) => {
    if (val <= 0) return
    const palette = props.kind === 'magic' ? MAGIC_COLORS : SKY_COLORS
    const next: Particle[] = []
    const count = 12
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + ((i % 2 === 0 ? 1 : -1) * 0.14)
      const dist = 56 + (i % 3) * 28
      next.push({
        id: val * 100 + i,
        symbol: SYMBOLS[i % SYMBOLS.length]!,
        color: palette[i % palette.length]!,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist - 18),
        rot: (i % 2 === 0 ? 1 : -1) * (40 + (i % 4) * 25),
        scale: 0.85 + (i % 3) * 0.22,
      })
    }
    particles.value = next
    if (clearTimer) window.clearTimeout(clearTimer)
    clearTimer = window.setTimeout(() => {
      particles.value = []
      clearTimer = 0
    }, 760)
  },
)

onUnmounted(() => {
  if (clearTimer) window.clearTimeout(clearTimer)
})
</script>

<template>
  <div v-if="particles.length > 0" class="burst-layer" aria-hidden="true">
    <span
      v-for="p in particles"
      :key="p.id"
      class="burst-dot"
      :style="{
        color: p.color,
        '--dx': `${p.dx}px`,
        '--dy': `${p.dy}px`,
        '--rot': `${p.rot}deg`,
        '--sc': String(p.scale),
      }"
    >
      {{ p.symbol }}
    </span>
  </div>
</template>

<style scoped>
.burst-layer {
  position: fixed;
  top: 34%;
  left: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 62;
}

.burst-dot {
  position: absolute;
  left: 0;
  top: 0;
  font-size: 1.2rem;
  line-height: 1;
  text-shadow: 0 2px 6px rgba(255, 255, 255, 0.85);
  animation: burstFly 0.72s cubic-bezier(0.18, 0.88, 0.32, 1) forwards;
}

@keyframes burstFly {
  0% {
    transform: translate(-50%, -50%) scale(0.35) rotate(0deg);
    opacity: 0;
  }
  20% {
    opacity: 1;
  }
  100% {
    transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(var(--sc)) rotate(var(--rot));
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .burst-layer {
    display: none;
  }
}
</style>
