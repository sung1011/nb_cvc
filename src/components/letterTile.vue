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
      <!-- Tiny golden-purple wizard hat perched on Magic E! -->
      <svg
        v-if="role === 'silent-e'"
        class="wizard-hat"
        viewBox="0 0 40 30"
        aria-hidden="true"
      >
        <path
          d="M4 25 Q20 20 36 25 Q20 29 4 25 Z"
          fill="#f4b740"
          stroke="#2b3c38"
          stroke-width="2"
        />
        <path
          d="M10 23 L22 3 L30 23 Z"
          fill="#7d52c4"
          stroke="#2b3c38"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path d="M12 20 Q20 18 28 20" stroke="#f4b740" stroke-width="3" fill="none" />
        <circle cx="21" cy="11" r="1.8" fill="#ffcb5c" />
      </svg>

      <!-- Long vowel macron bar above letter -->
      <span v-if="colorCoded && role === 'v-long'" class="macron-bar" aria-hidden="true" />

      <span class="tile__letter">{{ letter }}</span>

      <!-- Short vowel friendly smile breve below letter -->
      <svg
        v-if="colorCoded && role === 'v-short'"
        class="breve-smile"
        viewBox="0 0 28 10"
        aria-hidden="true"
      >
        <path
          d="M4 2 Q14 10 24 2"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          stroke-width="3"
          stroke-linecap="round"
        />
      </svg>

      <!-- Magic sparkles on long vowel or silent-e -->
      <span v-if="colorCoded && (role === 'v-long' || role === 'silent-e')" class="sparkle s1">✦</span>
      <span v-if="colorCoded && (role === 'v-long' || role === 'silent-e')" class="sparkle s2">✧</span>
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
  border-radius: 18px;
  border: 2.5px solid var(--outline);
  font-family: 'Fredoka', 'Nunito', sans-serif;
  font-weight: 700;
  line-height: 1;
  transition:
    transform 0.14s cubic-bezier(0.22, 1.3, 0.36, 1),
    box-shadow 0.14s ease,
    background 0.25s ease;
}

.tile--sm {
  width: 48px;
  height: 52px;
  font-size: 1.6rem;
  border-radius: 13px;
}

.tile--md {
  width: 60px;
  height: 66px;
  font-size: 2.15rem;
  border-radius: 16px;
}

.tile--lg {
  width: 72px;
  height: 78px;
  font-size: 2.6rem;
  border-radius: 18px;
}

.tile:not(.tile--static):active {
  transform: translateY(3px) scale(0.97);
}

.tile--c {
  background: linear-gradient(180deg, #35b2a6 0%, var(--teal) 100%);
  color: #fff;
  box-shadow: 0 5px 0 var(--teal-lip);
}

.tile--v-short {
  background: linear-gradient(180deg, #f58869 0%, var(--coral) 100%);
  color: #fff;
  box-shadow: 0 5px 0 var(--coral-lip);
}

.tile--v-long {
  background: linear-gradient(180deg, #a87cf0 0%, var(--purple) 100%);
  color: #fff;
  border-color: #3c226b;
  box-shadow:
    0 5px 0 var(--purple-lip),
    0 0 18px rgba(244, 183, 64, 0.65);
}

.tile--silent-e {
  background: linear-gradient(180deg, rgba(186, 148, 245, 0.92), rgba(140, 96, 214, 0.88));
  color: #fff;
  border: 2.5px dashed #ffcb5c;
  box-shadow:
    0 5px 0 var(--purple-lip),
    0 0 16px rgba(152, 108, 224, 0.45);
}

.tile--plain {
  background: linear-gradient(180deg, #fffdf8, #f3e6cc);
  color: var(--ink);
  box-shadow: 0 5px 0 #c9b58f;
}

.tile--plain-silent {
  background: linear-gradient(180deg, #faf5ff, #ede2fa);
  color: var(--purple);
  border: 2.5px dashed var(--purple);
  box-shadow: 0 4px 0 #b89ce0;
}

.tile--empty {
  background: rgba(244, 235, 218, 0.65);
  color: var(--muted);
  border: 2.5px dashed rgba(43, 60, 56, 0.35);
  box-shadow: inset 0 3px 6px rgba(35, 51, 47, 0.08);
}

.tile--active {
  transform: translateY(-7px) scale(1.09);
  filter: brightness(1.06);
}

.tile--empty.tile--active {
  transform: none;
  filter: none;
  border-color: var(--gold-lip);
  background: var(--gold-light);
  box-shadow: 0 0 0 3px rgba(244, 183, 64, 0.38);
}

.tile--zapped {
  animation: magicPulse 1.1s ease-in-out infinite;
  transform: translateY(-4px) scale(1.06);
}

.tile__letter {
  text-shadow: 0 1.5px 0 rgba(35, 51, 47, 0.22);
}

.tile--plain .tile__letter,
.tile--empty .tile__letter {
  text-shadow: none;
}

.macron-bar {
  position: absolute;
  top: 9px;
  width: 24px;
  height: 4px;
  border-radius: 99px;
  background: #ffda75;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
}

.tile--sm .macron-bar {
  top: 6px;
  width: 16px;
  height: 3px;
}

.breve-smile {
  position: absolute;
  bottom: 7px;
  width: 26px;
  height: 9px;
}

.tile--sm .breve-smile {
  bottom: 4px;
  width: 18px;
  height: 7px;
}

.wizard-hat {
  position: absolute;
  top: -17px;
  right: -10px;
  width: 34px;
  height: 26px;
  transform: rotate(12deg);
  pointer-events: none;
  filter: drop-shadow(0 2px 3px rgba(35, 51, 47, 0.22));
}

.tile--sm .wizard-hat {
  top: -12px;
  right: -7px;
  width: 24px;
  height: 18px;
}

.sparkle {
  position: absolute;
  color: #ffe382;
  font-size: 0.72rem;
  pointer-events: none;
  animation: floatSparkle 1.8s ease-in-out infinite;
}

.sparkle.s1 {
  top: 5px;
  left: 6px;
}

.sparkle.s2 {
  bottom: 6px;
  right: 6px;
  animation-delay: 0.7s;
}

.tile__ipa {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.02em;
}

.tile__ipa--silent {
  color: var(--purple);
  font-size: 0.76rem;
}

@media (max-width: 390px) {
  .tile--lg {
    width: 64px;
    height: 70px;
    font-size: 2.3rem;
  }
}
</style>
