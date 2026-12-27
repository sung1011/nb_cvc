<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getWordArtPath } from '../data/wordBank'
import { resolvePublicUrl } from '../logic/speechEngine'

const props = withDefaults(
  defineProps<{
    wordId: string
    alt?: string
    size?: 'sm' | 'md' | 'lg'
    veiled?: boolean
    clickable?: boolean
  }>(),
  {
    alt: '',
    size: 'md',
    veiled: false,
    clickable: false,
  },
)

const emit = defineEmits<{
  tap: []
}>()

const failed = ref(false)
const src = computed(() => resolvePublicUrl(getWordArtPath(props.wordId)))

watch(
  () => props.wordId,
  () => {
    failed.value = false
  },
)
</script>

<template>
  <div
    class="word-pic"
    :class="[`word-pic--${size}`, { 'word-pic--veiled': veiled, 'word-pic--click': clickable }]"
    @click="clickable && emit('tap')"
  >
    <img
      v-if="!failed"
      :src="src"
      :alt="alt || wordId"
      class="word-pic__img"
      draggable="false"
      loading="lazy"
      @error="failed = true"
    />
    <div v-else class="word-pic__fallback">{{ wordId }}</div>

    <div v-if="veiled" class="word-pic__veil">
      <span class="word-pic__veil-icon">☁️</span>
      <span class="word-pic__veil-text">拼出来揭晓！</span>
      <span class="word-pic__veil-sub">点图偷看</span>
    </div>
  </div>
</template>

<style scoped>
.word-pic {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border-radius: 24px;
  overflow: hidden;
  border: 1.5px solid transparent;
  transition:
    background 0.25s ease,
    border-color 0.25s ease;
}

.word-pic--veiled {
  background: #edf6ff;
  border-color: #d6e7f7;
  box-shadow: 0 6px 18px rgba(45, 118, 196, 0.08);
}

.word-pic--sm {
  width: 68px;
  height: 68px;
  border-radius: 16px;
}

.word-pic--md {
  width: 128px;
  height: 128px;
}

.word-pic--lg {
  width: min(168px, 42vw);
  height: min(168px, 42vw);
}

@media (max-height: 820px) {
  .word-pic--lg {
    width: min(148px, 40vw);
    height: min(148px, 40vw);
  }
  .word-pic--md {
    width: 112px;
    height: 112px;
  }
}

@media (max-height: 700px) {
  .word-pic--lg {
    width: min(108px, 32vw);
    height: min(108px, 32vw);
  }
  .word-pic--md {
    width: 88px;
    height: 88px;
  }
}

.word-pic--click {
  cursor: pointer;
}

.word-pic__img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 6px 12px rgba(45, 118, 196, 0.1));
  transition:
    filter 0.3s ease,
    transform 0.3s ease;
}

.word-pic--veiled .word-pic__img {
  filter: blur(18px) opacity(0.28);
  transform: scale(0.9);
}

.word-pic__veil {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.72), rgba(224, 241, 254, 0.92));
  color: var(--ink);
  font-weight: 700;
}

.word-pic__veil-icon {
  font-size: 2.1rem;
  line-height: 1;
}

.word-pic__veil-text {
  font-size: 0.88rem;
  color: var(--ink);
}

.word-pic__veil-sub {
  font-size: 0.72rem;
  color: var(--muted);
  font-weight: 600;
}

.word-pic__fallback {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--muted);
}
</style>
