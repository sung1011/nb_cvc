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
    </div>
  </div>
</template>

<style scoped>
.word-pic {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fffdf9;
  border-radius: 24px;
  overflow: hidden;
  border: 1.5px solid #dfecf8;
  box-shadow: 0 6px 18px rgba(45, 118, 196, 0.07);
}

.word-pic--sm {
  width: 72px;
  height: 72px;
  border-radius: 16px;
}

.word-pic--md {
  width: 148px;
  height: 148px;
}

.word-pic--lg {
  width: min(204px, 50vw);
  height: min(204px, 50vw);
}

.word-pic--click {
  cursor: pointer;
}

.word-pic__img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  transition:
    filter 0.3s ease,
    transform 0.3s ease;
}

.word-pic--veiled .word-pic__img {
  filter: blur(16px) opacity(0.35);
  transform: scale(0.92);
}

.word-pic__veil {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.78), rgba(226, 242, 254, 0.94));
  color: var(--ink);
  font-weight: 700;
}

.word-pic__veil-icon {
  font-size: 2rem;
}

.word-pic__veil-text {
  font-size: 0.9rem;
  color: var(--muted);
}

.word-pic__fallback {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--muted);
}
</style>
