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
      <!-- Tiny soft sky-violet & gold wizard hat on Magic E -->
      <svg
        v-if="colorCoded && role === 'silent-e'"
        class="wizard-hat"
        viewBox="0 0 40 30"
        aria-hidden="true"
      >
        <path
          d="M4 25 Q20 20 36 25 Q20 29 4 25 Z"
          fill="#ffd24c"
          stroke="#5a3bc0"
          stroke-width="1.6"
        />
        <path
          d="M10 23 L22 3 L30 23 Z"
          fill="#8c6df0"
          stroke="#5a3bc0"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path d="M12 20 Q20 18 28 20" stroke="#ffd24c" stroke-width="2.4" fill="none" />
        <circle cx="21" cy="11" r="1.7" fill="#fff4b8" />
      </svg>

      <!-- Subtle long-vowel macron bar above letter -->
      <span v-if="colorCoded && role === 'v-long'" class="macron-bar" aria-hidden="true" />

      <span class="tile__letter">{{ letter }}</span>

      <!-- Gentle golden sparkle only when actively zapped by Magic E -->
      <span v-if="colorCoded && zapped && role === 'v-long'" class="sparkle s1">✦</span>
    </button>

    <!-- Demo A signature: delicate butter-yellow smile arc floating right under short vowel tile -->
    <svg
      v-if="colorCoded && role === 'v-short'"
      class="breve-under"
      :class="`breve-under--${size}`"
      viewBox="0 0 44 10"
      aria-hidden="true"
    >
      <path
        d="M5 2 Q22 10 39 2"
        fill="none"
        stroke="#ffc836"
        stroke-width="3.2"
        stroke-linecap="round"
      />
    </svg>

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
  border-radius: 20px;
  border: 1.5px solid #d7e6f5;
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
  border-radius: 14px;
}

.tile--md {
  width: 58px;
  height: 64px;
  font-size: 2.15rem;
  border-radius: 17px;
}

.tile--lg {
  width: 70px;
  height: 76px;
  font-size: 2.65rem;
  border-radius: 20px;
}

.tile:not(.tile--static):active {
  transform: translateY(3px) scale(0.97);
}

/* Demo A unified snow-white smooth pebble tiles with deep navy-charcoal natural print ink */
.tile--c,
.tile--plain,
.tile--plain-silent {
  background: linear-gradient(180deg, #ffffff 0%, #f7fbff 100%);
  color: var(--ink);
  border-color: #d6e5f3;
  box-shadow:
    0 4px 0 #d5e4f2,
    0 8px 18px rgba(45, 118, 196, 0.08);
}

.tile--v-short {
  background: linear-gradient(180deg, #ffffff 0%, #fffdf6 100%);
  color: var(--ink);
  border-color: #eedb9c;
  box-shadow:
    0 4px 0 #e6d7a8,
    0 0 18px rgba(255, 209, 76, 0.38);
}

.tile--v-long {
  background: linear-gradient(180deg, #ffffff 0%, #f8f5ff 100%);
  color: var(--ink);
  border-color: #d1c4f5;
  box-shadow:
    0 4px 0 #cfc4ee,
    0 0 16px rgba(125, 92, 230, 0.2);
}

.tile--silent-e {
  background: rgba(255, 255, 255, 0.78);
  color: #8c9eb4;
  border: 2px dashed #bfd1e8;
  box-shadow: 0 3px 0 #dce7f5;
}

.tile--empty {
  background: #f2f8ff;
  color: var(--muted);
  border: 2px dashed #b9d4ee;
  box-shadow: inset 0 2px 6px rgba(45, 118, 196, 0.08);
}

.tile--active {
  transform: translateY(-6px) scale(1.06);
  border-color: #5ca4f7;
  box-shadow:
    0 6px 0 #bcd8f7,
    0 0 0 4px rgba(69, 150, 255, 0.22);
}

.tile--empty.tile--active {
  transform: none;
  border-color: #f4be2a;
  background: var(--gold-light);
  box-shadow: 0 0 0 4px rgba(255, 201, 56, 0.32);
}

.tile--zapped {
  border-color: #9b7df7;
  box-shadow:
    0 4px 0 #c9bdf2,
    0 0 18px rgba(255, 209, 76, 0.58);
  transform: translateY(-3px) scale(1.04);
}

.tile__letter {
  text-shadow: none;
}

.macron-bar {
  position: absolute;
  top: 9px;
  width: 24px;
  height: 3.5px;
  border-radius: 99px;
  background: #8c6df0;
}

.tile--sm .macron-bar {
  top: 6px;
  width: 16px;
  height: 2.5px;
}

.breve-under {
  width: 42px;
  height: 9px;
  margin-top: -1px;
  display: block;
}

.breve-under--sm {
  width: 28px;
  height: 7px;
}

.wizard-hat {
  position: absolute;
  top: -14px;
  right: -7px;
  width: 28px;
  height: 22px;
  transform: rotate(10deg);
  pointer-events: none;
  filter: drop-shadow(0 2px 4px rgba(90, 59, 192, 0.18));
}

.tile--sm .wizard-hat {
  top: -10px;
  right: -5px;
  width: 20px;
  height: 15px;
}

.sparkle {
  position: absolute;
  color: #f3b518;
  font-size: 0.74rem;
  pointer-events: none;
  animation: floatSparkle 1.8s ease-in-out infinite;
}

.sparkle.s1 {
  top: 5px;
  right: 7px;
}

.tile__ipa {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.02em;
}

.tile__ipa--silent {
  color: #8c9eb4;
  font-size: 0.74rem;
}

@media (max-width: 390px) {
  .tile--lg {
    width: 62px;
    height: 70px;
    font-size: 2.35rem;
  }
}

@media (max-height: 700px) {
  .tile-wrap {
    gap: 3px;
  }
  .tile--lg {
    width: 58px;
    height: 60px;
    font-size: 2.1rem;
    border-radius: 17px;
  }
  .tile__ipa {
    font-size: 0.74rem;
  }
  .breve-under {
    width: 34px;
    height: 7px;
  }
  .macron-bar {
    top: 6px;
    width: 20px;
    height: 3px;
  }
}
</style>
