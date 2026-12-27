<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { STAGES, type StageId } from '../data/wordBank'
import { playRoundFanfare } from '../logic/soundEffects'
import { playCue, resolvePublicUrl } from '../logic/speechEngine'

const props = defineProps<{
  badgeId: StageId | 'master'
}>()

const emit = defineEmits<{
  close: []
  openAtlas: []
}>()

const badgeMeta = computed(() => {
  if (props.badgeId === 'master') {
    return {
      art: resolvePublicUrl('art/badges/master.webp'),
      kicker: '👑 终极自然拼读大师',
      title: '集齐全部 7 枚阶段勋章！',
      sub: '短元音 CVC 与魔法 Silent E 全部点亮，你已经能自己读出超多英文词啦！',
    }
  }
  const st = STAGES.find((s) => s.id === props.badgeId) ?? STAGES[0]!
  return {
    art: resolvePublicUrl(st.badgeArt),
    kicker: `🏅 解锁阶段勋章 · Stage ${st.id}`,
    title: st.titleZh,
    sub: `${st.subtitleZh} 已顺利入门，点亮词墙勋章！`,
  }
})

onMounted(() => {
  playRoundFanfare()
  window.setTimeout(() => {
    void playCue('praise_3')
  }, 360)
})
</script>

<template>
  <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="解锁新勋章">
    <div class="story-card badge-modal anim-confetti">
      <div class="badge-halo">
        <div class="sunburst" aria-hidden="true" />
        <img :src="badgeMeta.art" :alt="badgeMeta.title" class="badge-modal__img" />
      </div>

      <span class="badge-kicker">{{ badgeMeta.kicker }}</span>
      <h2 class="badge-title">{{ badgeMeta.title }}</h2>
      <p class="badge-sub">{{ badgeMeta.sub }}</p>

      <div class="badge-actions">
        <button type="button" class="pill-btn pill-btn--teal" @click="emit('close')">
          继续练习
        </button>
        <button type="button" class="pill-btn pill-btn--gold" @click="emit('openAtlas')">
          ⭐ 看词墙勋章
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 65;
  background: rgba(28, 42, 58, 0.44);
  backdrop-filter: blur(5px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.badge-modal {
  max-width: 370px;
  width: 100%;
  padding: 26px 20px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.badge-halo {
  position: relative;
  width: 136px;
  height: 136px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sunburst {
  position: absolute;
  inset: -8px;
  border-radius: 50%;
  background:
    repeating-conic-gradient(
      from 0deg,
      rgba(255, 209, 76, 0.32) 0deg 15deg,
      rgba(255, 255, 255, 0) 15deg 30deg
    );
  mask-image: radial-gradient(circle, #000 32%, transparent 72%);
  animation: badgeSpin 14s linear infinite;
}

.badge-modal__img {
  position: relative;
  z-index: 1;
  width: 112px;
  height: 112px;
  object-fit: contain;
  filter: drop-shadow(0 10px 18px rgba(45, 118, 196, 0.2));
}

.badge-kicker {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--gold-light);
  color: var(--gold-dark);
  font-size: 0.78rem;
  font-weight: 800;
}

.badge-title {
  margin: 0;
  font-size: 1.38rem;
  color: var(--ink);
}

.badge-sub {
  margin: 0;
  font-size: 0.9rem;
  color: var(--muted);
  line-height: 1.45;
}

.badge-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
  margin-top: 8px;
}

@keyframes badgeSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sunburst {
    animation: none;
  }
}
</style>
