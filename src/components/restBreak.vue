<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { REST_BREAK_SECONDS } from '../logic/restReminder'
import { playCue } from '../logic/speechEngine'

const emit = defineEmits<{
  done: []
}>()

const remaining = ref(REST_BREAK_SECONDS)
const holdProgress = ref(0)

let tickTimer = 0
let holdInterval = 0

onMounted(() => {
  void playCue('rest_break')
  tickTimer = window.setInterval(() => {
    if (remaining.value > 0) {
      remaining.value -= 1
    } else if (tickTimer) {
      window.clearInterval(tickTimer)
      tickTimer = 0
    }
  }, 1000)
})

onUnmounted(() => {
  if (tickTimer) window.clearInterval(tickTimer)
  if (holdInterval) window.clearInterval(holdInterval)
})

function startHold() {
  if (holdInterval) window.clearInterval(holdInterval)
  holdProgress.value = 0
  const started = Date.now()
  holdInterval = window.setInterval(() => {
    const pct = Math.min(100, ((Date.now() - started) / 1000) * 100)
    holdProgress.value = pct
    if (pct >= 100) {
      stopHold()
      emit('done')
    }
  }, 40)
}

function stopHold() {
  if (holdInterval) {
    window.clearInterval(holdInterval)
    holdInterval = 0
  }
  holdProgress.value = 0
}
</script>

<template>
  <div class="rest-backdrop" role="dialog" aria-modal="true" aria-label="护眼休息提醒">
    <div class="story-card rest-card">
      <div class="rest-scene">🌳 🌤️ 🐦</div>
      <h2 class="rest-title">小眼睛休息一下吧</h2>
      <p class="rest-tips">看看窗外远处 · 轻轻眨眨眼 · 深呼吸三次</p>

      <div class="rest-ring">
        <span class="rest-num">{{ remaining }}s</span>
      </div>

      <button
        type="button"
        class="pill-btn pill-btn--teal"
        :disabled="remaining > 0"
        @click="emit('done')"
      >
        {{ remaining > 0 ? `还剩 ${remaining} 秒…` : '休息好了，继续玩！' }}
      </button>

      <button
        v-if="remaining > 0"
        type="button"
        class="hold-skip"
        @pointerdown="startHold"
        @pointerup="stopHold"
        @pointerleave="stopHold"
        @pointercancel="stopHold"
      >
        <span class="hold-skip__fill" :style="{ width: `${holdProgress}%` }" />
        <span class="hold-skip__label">家长长按 1 秒提前跳过</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.rest-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: linear-gradient(180deg, #dcefe6 0%, #eef5e3 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.rest-card {
  max-width: 390px;
  width: 100%;
  padding: 28px 22px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.rest-scene {
  font-size: 2.6rem;
}

.rest-title {
  margin: 0;
  font-size: 1.45rem;
}

.rest-tips {
  margin: 0;
  color: var(--muted);
  font-size: 0.95rem;
}

.rest-ring {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  border: 6px solid var(--teal);
  background: var(--teal-light);
  display: flex;
  align-items: center;
  justify-content: center;
}

.rest-num {
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--teal-lip);
}

.hold-skip {
  position: relative;
  overflow: hidden;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1.5px dashed rgba(43, 60, 56, 0.3);
  font-size: 0.8rem;
  color: var(--muted);
}

.hold-skip__fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: rgba(29, 138, 127, 0.22);
  pointer-events: none;
}

.hold-skip__label {
  position: relative;
}
</style>
