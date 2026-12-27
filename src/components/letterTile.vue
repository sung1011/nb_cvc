<script setup lang="ts">
import { computed } from 'vue'
import type { PhonemeRole } from '../data/phonemes'

const props = withDefaults(
  defineProps<{
    letter: string
    role: PhonemeRole | 'empty'
    ipa?: string
    colorCoded?: boolean
    showIpa?: boolean
    active?: boolean
    zapped?: boolean
    wobble?: boolean
    size?: 'sm' | 'md' | 'lg'
    interactive?: boolean
  }>(),
  {
    ipa: '',
    colorCoded: true,
    showIpa: false,
    active: false,
    zapped: false,
    wobble: false,
    size: 'lg',
    interactive: true,
  },
)

const emit = defineEmits<{
  tap: []
}>()

const visualClass = computed(() => {
  if (props.role === 'empty') return 'tile--empty'
  if (!props.colorCoded) {
    return props.role === 'silent-e' ? 'tile--plain-silent' : 'tile--plain'
  }
  return `tile--${props.role}`
})
</script>

<template>
  <div class="tile-wrap" :class="`tile-wrap--${size}`">
    <button
      type="button"
      class="tile"
      :class="[
        visualClass,
        `tile--${size}`,
        {
          'tile--active': active,
          'tile--zapped': zapped,
          'anim-wobble': wobble,
          'tile--static': !interactive,
        },
      ]"
      :disabled="!interactive && role === 'empty'"
      @click="interactive && emit('tap')"
    >
      <!-- Tiny storybook wizard hat perched lightly on Magic E -->
      <svg
        v-if="colorCoded && role === 'silent-e'"
        class="wizard-hat"
        viewBox="0 0 40 30"
        aria-hidden="true"
      >
        <path
          d="M4 25 Q20 20 36 25 Q20 29 4 25 Z"
          fill="#f4c762"
          stroke="#2b3c38"
          stroke-width="2"
        />
        <path
          d="M10 23 L22 3 L30 23 Z"
          fill="#9274c4"
          stroke="#2b3c38"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path d="M12 20 Q20 18 28 20" stroke="#f4c762" stroke-width="2.6" fill="none" />
        <circle cx="21" cy="11" r="1.7" fill="#ffe08a" />
      </svg>

      <!-- Subtle long-vowel macron bar above letter -->
      <span v-if="colorCoded && role === 'v-long'" class="macron-bar" aria-hidden="true" />

      <span class="tile__letter">{{ letter }}</span>

      <!-- Subtle short-vowel smile breve below letter -->
      <svg
        v-if="colorCoded && role === 'v-short'"
        class="breve-smile"
        viewBox="0 0 28 10"
        aria-hidden="true"
      >
        <path
          d="M4 2 Q14 9.5 24 2"
          fill="none"
          stroke="rgba(208, 102, 68, 0.78)"
          stroke-width="2.6"
          stroke-linecap="round"
        />
      </svg>

      <!-- Gentle golden sparkle only when actively illuminated by Magic E -->
      <span v-if="colorCoded && zapped && role === 'v-long'" class="sparkle s1">✦</span>
    </button>

    <span v-if="showIpa && ipa" class="tile__ipa" :class="{ 'tile__ipa--silent': role === 'silent-e' }">
      {{ ipa }}
    </span>
  </div>
</template>

<style scoped>
.tile-wrap {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.tile {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  border: 2px solid var(--outline);
  font-family: 'Fredoka', 'Nunito', sans-serif;
  font-weight: 700;
  line-height: 1;
  transition:
    transform 0.14s cubic-bezier(0.22, 1.3, 0.36, 1),
    box-shadow 0.14s ease,
    background 0.25s ease,
    border-color 0.25s ease;
}

.tile--sm {
  width: 44px;
  height: 50px;
  font-size: 1.55rem;
  border-radius: 12px;
}

.tile--md {
  width: 58px;
  height: 64px;
  font-size: 2.15rem;
  border-radius: 15px;
}

.tile--lg {
  width: 68px;
  height: 76px;
  font-size: 2.6rem;
  border-radius: 16px;
}

.tile:not(.tile--static):active {
  transform: translateY(3px) scale(0.97);
}

/* Unified natural dark-ink-on-warm-ivory paper tiles so every word reads like a real book */
.tile--c,
.tile--plain {
  background: linear-gradient(180deg, #fffefb 0%, #f7efe0 100%);
  color: var(--ink);
  border-color: rgba(43, 60, 56, 0.72);
  box-shadow: 0 4px 0 #d4c4a8;
}

.tile--v-short {
  background: linear-gradient(180deg, #fffdf9 0%, #faf0e4 100%);
  color: var(--ink);
  border-color: rgba(168, 92, 66, 0.62);
  box-shadow: 0 4px 0 #dec2ac;
}

.tile--v-long {
  background: linear-gradient(180deg, #fefdff 0%, #f3eef9 100%);
  color: var(--ink);
  border-color: rgba(122, 92, 174, 0.65);
  box-shadow: 0 4px 0 #cbc0df;
}

.tile--silent-e {
  background: linear-gradient(180deg, rgba(255, 253, 248, 0.92), rgba(246, 241, 252, 0.88));
  color: #8b859a;
  border: 2px dashed rgba(125, 92, 180, 0.48);
  box-shadow: 0 3px 0 #d8d0e4;
}

.tile--plain-silent {
  background: linear-gradient(180deg, #fffefb, #f7efe0);
  color: var(--ink);
  border-color: rgba(43, 60, 56, 0.72);
  box-shadow: 0 4px 0 #d4c4a8;
}

.tile--empty {
  background: rgba(244, 235, 218, 0.62);
  color: var(--muted);
  border: 2px dashed rgba(43, 60, 56, 0.32);
  box-shadow: inset 0 2px 5px rgba(35, 51, 47, 0.07);
}

.tile--active {
  transform: translateY(-6px) scale(1.06);
  border-color: var(--teal);
  box-shadow:
    0 6px 0 #c5d9d4,
    0 0 0 3px rgba(29, 138, 127, 0.22);
}

.tile--empty.tile--active {
  transform: none;
  border-color: var(--gold-lip);
  background: var(--gold-light);
  box-shadow: 0 0 0 3px rgba(244, 183, 64, 0.36);
}

.tile--zapped {
  border-color: rgba(125, 82, 196, 0.8);
  box-shadow:
    0 4px 0 #c4b5df,
    0 0 14px rgba(244, 183, 64, 0.55);
  transform: translateY(-3px) scale(1.03);
}

.tile__letter {
  text-shadow: none;
}

.macron-bar {
  position: absolute;
  top: 9px;
  width: 22px;
  height: 3.5px;
  border-radius: 99px;
  background: rgba(130, 94, 188, 0.78);
}

.tile--sm .macron-bar {
  top: 6px;
  width: 15px;
  height: 2.5px;
}

.breve-smile {
  position: absolute;
  bottom: 7px;
  width: 24px;
  height: 8px;
}

.tile--sm .breve-smile {
  bottom: 4px;
  width: 16px;
  height: 6px;
}

.wizard-hat {
  position: absolute;
  top: -15px;
  right: -8px;
  width: 28px;
  height: 22px;
  transform: rotate(10deg);
  pointer-events: none;
  opacity: 0.92;
  filter: drop-shadow(0 1.5px 2px rgba(35, 51, 47, 0.16));
}

.tile--sm .wizard-hat {
  top: -10px;
  right: -5px;
  width: 20px;
  height: 15px;
}

.sparkle {
  position: absolute;
  color: #e2a428;
  font-size: 0.72rem;
  pointer-events: none;
  animation: floatSparkle 1.8s ease-in-out infinite;
}

.sparkle.s1 {
  top: 5px;
  right: 6px;
}

.tile__ipa {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.02em;
}

.tile__ipa--silent {
  color: #8b859a;
  font-size: 0.74rem;
}

@media (max-width: 390px) {
  .tile--lg {
    width: 62px;
    height: 70px;
    font-size: 2.35rem;
  }
}
</style>
