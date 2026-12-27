<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import BadgeUnlockModal from './components/badgeUnlockModal.vue'
import CelebrationBurst from './components/celebrationBurst.vue'
import DailyQuestBar from './components/dailyQuestBar.vue'
import DailyStampCard from './components/dailyStampCard.vue'
import RestBreak from './components/restBreak.vue'
import {
  clearNbCvcCacheAndReload,
  compareSemver,
  fetchVersions,
} from './logic/appVersion'
import type { PhonicsSkillReport } from './logic/phonicsStats'
import { PLAY_MODES, type PlayKind } from './logic/playKind'
import { loadRestClock, saveRestClock, tickRestClock } from './logic/restReminder'
import { playTileTap, warmSoundEffects } from './logic/soundEffects'
import { cancelSpeech } from './logic/speechEngine'
import { parseUrlTarget, syncBrowserUrl, type UrlTarget } from './logic/urlRoute'
import { createAppSession } from './session/appSession'
import AtlasView from './views/atlasView.vue'
import BlendView from './views/blendView.vue'
import MagicEView from './views/magicEView.vue'
import ReadView from './views/readView.vue'
import SettingsView from './views/settingsView.vue'
import SpellView from './views/spellView.vue'

const session = createAppSession()
const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0'

// If opened via a shared deep link (e.g. ?mode=magic or ?mode=atlas), land directly on that mode
function applyInitialUrlTarget() {
  if (typeof window === 'undefined') return
  const fromUrl = parseUrlTarget(window.location.search, window.location.hash)
  if (fromUrl) {
    if (fromUrl.screen === 'atlas') {
      session.screen.current = 'atlas'
    } else {
      session.state.activeMode = fromUrl.mode
      session.screen.current = 'play'
    }
    syncBrowserUrl(fromUrl, 'replace')
  } else {
    syncBrowserUrl({ screen: 'play', mode: session.state.activeMode }, 'replace')
  }
}

applyInitialUrlTarget()

const newerVersion = ref('')
const showRestBreak = ref(false)
const holdPct = ref(0)
const holdTip = ref(false)

let holdTimer = 0
let holdTipTimer = 0
let restInterval = 0
let restClock = loadRestClock()

const activeComponent = computed(() => {
  switch (session.state.activeMode) {
    case 'magic':
      return MagicEView
    case 'spell':
      return SpellView
    case 'read':
      return ReadView
    case 'blend':
    default:
      return BlendView
  }
})

function scrollViewportTop() {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo(0, 0)
  }
}

function selectMode(mode: PlayKind, historyMethod: 'push' | 'replace' = 'push') {
  warmSoundEffects()
  cancelSpeech()
  playTileTap(PLAY_MODES.findIndex((m) => m.id === mode))
  session.state.activeMode = mode
  session.screen.current = 'play'
  syncBrowserUrl({ screen: 'play', mode }, historyMethod)
  scrollViewportTop()
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null
  if (activeEl instanceof HTMLElement && activeEl.closest('.mode-tab')) {
    activeEl.blur()
  }
}

function openAtlas(historyMethod: 'push' | 'replace' = 'push') {
  warmSoundEffects()
  cancelSpeech()
  session.screen.current = 'atlas'
  syncBrowserUrl({ screen: 'atlas' }, historyMethod)
  scrollViewportTop()
}

function backToPlay() {
  cancelSpeech()
  session.screen.current = 'play'
  syncBrowserUrl({ screen: 'play', mode: session.state.activeMode }, 'push')
  scrollViewportTop()
}

function onPracticeSkill(skill: PhonicsSkillReport) {
  warmSoundEffects()
  cancelSpeech()
  const mode = session.focusSkillPractice(skill)
  syncBrowserUrl({ screen: 'play', mode }, 'push')
  scrollViewportTop()
}

function openAtlasFromBadge() {
  session.dismissBadgeModal()
  openAtlas('push')
}

function onPopState() {
  const fromUrl = parseUrlTarget(window.location.search, window.location.hash)
  const target: UrlTarget = fromUrl ?? { screen: 'play', mode: session.state.activeMode }
  cancelSpeech()
  if (target.screen === 'atlas') {
    session.screen.current = 'atlas'
  } else {
    session.state.activeMode = target.mode
    session.screen.current = 'play'
  }
  syncBrowserUrl(target, 'replace')
  scrollViewportTop()
}

function startSettingsHold() {
  if (holdTimer) window.clearInterval(holdTimer)
  holdPct.value = 0
  const started = Date.now()
  holdTimer = window.setInterval(() => {
    const pct = Math.min(100, ((Date.now() - started) / 900) * 100)
    holdPct.value = pct
    if (pct >= 100) {
      stopSettingsHold(false)
      cancelSpeech()
      session.screen.current = 'settings'
      scrollViewportTop()
    }
  }, 35)
}

function stopSettingsHold(showHint = true) {
  const wasShort = holdPct.value > 0 && holdPct.value < 100
  if (holdTimer) {
    window.clearInterval(holdTimer)
    holdTimer = 0
  }
  holdPct.value = 0
  if (showHint && wasShort) {
    holdTip.value = true
    if (holdTipTimer) window.clearTimeout(holdTipTimer)
    holdTipTimer = window.setTimeout(() => {
      holdTip.value = false
    }, 1800)
  }
}

function finishRestBreak() {
  showRestBreak.value = false
  restClock = { accumulatedSec: 0, lastTickAt: Date.now() }
  saveRestClock(restClock)
}

onMounted(async () => {
  window.addEventListener('popstate', onPopState)
  window.addEventListener('hashchange', onPopState)

  // Check remote versions.json for newer release
  const list = await fetchVersions()
  const latest = list[0]?.version
  if (latest && compareSemver(latest, appVersion) > 0) {
    newerVersion.value = latest
  }

  // Eye-care active screen-time ticker
  restInterval = window.setInterval(() => {
    const isPlaying =
      session.screen.current === 'play' &&
      !showRestBreak.value &&
      document.visibilityState === 'visible'
    const { next, shouldRest } = tickRestClock(
      restClock,
      Date.now(),
      isPlaying,
      session.state.restLimit,
    )
    restClock = next
    saveRestClock(restClock)
    if (shouldRest) {
      cancelSpeech()
      showRestBreak.value = true
    }
  }, 5000)
})

onUnmounted(() => {
  window.removeEventListener('popstate', onPopState)
  window.removeEventListener('hashchange', onPopState)
  if (holdTimer) window.clearInterval(holdTimer)
  if (holdTipTimer) window.clearTimeout(holdTipTimer)
  if (restInterval) window.clearInterval(restInterval)
  cancelSpeech()
})
</script>

<template>
  <div class="app-shell">
    <!-- Subtle airy Nordic sky cloud silhouettes -->
    <div class="sky-clouds" aria-hidden="true">
      <span class="cloud cloud--1" />
      <span class="cloud cloud--2" />
      <span class="cloud cloud--3" />
      <span class="sky-star sky-star--1">✦</span>
      <span class="sky-star sky-star--2">✦</span>
    </div>

    <!-- Top Nordic Sky Header matching Demo A -->
    <header class="top-bar">
      <button type="button" class="brand-badge" @click="selectMode(session.state.activeMode)">
        <span class="brand-badge__cn">一起拼</span>
      </button>

      <nav class="mode-tabs" aria-label="4 步学习主线">
        <button
          v-for="m in PLAY_MODES"
          :key="m.id"
          type="button"
          class="mode-tab"
          :class="[
            `mode-tab--${m.accent}`,
            { 'mode-tab--active': session.screen.current === 'play' && session.state.activeMode === m.id },
          ]"
          :aria-label="m.titleZh"
          :aria-current="session.screen.current === 'play' && session.state.activeMode === m.id ? 'step' : undefined"
          :title="`${m.titleZh} · ${m.subtitleZh}`"
          @click="selectMode(m.id)"
        >
          <span class="mode-tab__top">
            <span class="mode-tab__step">{{ m.step }}</span>
            <span class="mode-tab__icon">{{ m.icon }}</span>
          </span>
          <span class="mode-tab__label">{{ m.shortTitle }}</span>
        </button>
      </nav>

      <div class="top-actions">
        <button
          type="button"
          class="icon-btn"
          :class="{ 'icon-btn--lit': session.screen.current === 'atlas' }"
          aria-label="词墙与勋章"
          title="词墙与勋章"
          @click="openAtlas()"
        >
          ⭐
        </button>

        <div class="gear-wrap">
          <button
            type="button"
            class="icon-btn gear-btn"
            :class="{ 'icon-btn--lit': session.screen.current === 'settings' }"
            aria-label="家长设置（长按 1 秒）"
            title="长按 1 秒进入家长设置"
            @pointerdown="startSettingsHold"
            @pointerup="stopSettingsHold(true)"
            @pointerleave="stopSettingsHold(false)"
            @pointercancel="stopSettingsHold(false)"
            @keydown.enter=";(session.screen.current = 'settings'), scrollViewportTop()"
          >
            <span class="gear-fill" :style="{ height: `${holdPct}%` }" />
            <span class="gear-icon">⚙️</span>
          </button>
          <div v-if="holdTip" class="hold-tip">长按 1 秒进家长设置</div>
        </div>
      </div>
    </header>

    <!-- Newer version banner -->
    <div v-if="newerVersion" class="update-banner">
      <span>✨ 发现新版本 v{{ newerVersion }}</span>
      <button
        type="button"
        class="pill-btn pill-btn--gold pill-btn--sm"
        @click="clearNbCvcCacheAndReload"
      >
        立即更新
      </button>
    </div>

    <!-- Main Container -->
    <main class="main-stage">
      <template v-if="session.screen.current === 'play'">
        <DailyQuestBar :quest="session.state.dailyQuest" @jump="selectMode($event)" />
        <KeepAlive>
          <component
            :is="activeComponent"
            :session="session"
            @open-atlas="openAtlas()"
            @go-mode="selectMode($event)"
          />
        </KeepAlive>
      </template>

      <AtlasView
        v-else-if="session.screen.current === 'atlas'"
        :session="session"
        @back="backToPlay"
      />

      <SettingsView
        v-else
        :session="session"
        @back="backToPlay"
        @practice-skill="onPracticeSkill"
      />
    </main>

    <!-- Joyful floating pastel burst on solved cards -->
    <CelebrationBurst :tick="session.screen.burstTick" :kind="session.screen.burstKind" />

    <!-- Gentle floating toast -->
    <div v-if="session.screen.toast" class="toast-pill anim-confetti" role="status">
      {{ session.screen.toast }}
    </div>

    <!-- Daily Stamp Celebration Modal -->
    <DailyStampCard
      v-if="session.screen.showStampModal"
      :stamp-days="session.state.stampDays"
      :streak-days="session.streakDays.value"
      @close="session.dismissStampModal()"
    />

    <!-- Newly Unlocked Stage / Master Badge Celebration Modal -->
    <BadgeUnlockModal
      v-if="session.screen.unlockedBadge !== null && !session.screen.showStampModal"
      :badge-id="session.screen.unlockedBadge"
      @close="session.dismissBadgeModal()"
      @open-atlas="openAtlasFromBadge"
    />

    <!-- Eye-Care Rest Break Overlay -->
    <RestBreak v-if="showRestBreak" @done="finishRestBreak" />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  overflow-x: hidden;
}

.sky-clouds {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
}

.cloud {
  position: absolute;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
}

.cloud::before,
.cloud::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.72);
}

.cloud--1 {
  top: 110px;
  left: -34px;
  width: 150px;
  height: 52px;
}

.cloud--1::before {
  width: 68px;
  height: 68px;
  top: -28px;
  left: 24px;
}

.cloud--1::after {
  width: 52px;
  height: 52px;
  top: -18px;
  right: 22px;
}

.cloud--2 {
  top: 165px;
  right: -40px;
  width: 170px;
  height: 56px;
}

.cloud--2::before {
  width: 74px;
  height: 74px;
  top: -32px;
  left: 34px;
}

.cloud--2::after {
  width: 56px;
  height: 56px;
  top: -18px;
  right: 26px;
}

.cloud--3 {
  bottom: 70px;
  left: -26px;
  width: 140px;
  height: 46px;
  opacity: 0.65;
}

.cloud--3::before {
  width: 60px;
  height: 60px;
  top: -24px;
  left: 28px;
}

.sky-star {
  position: absolute;
  color: rgba(255, 255, 255, 0.92);
  font-size: 1.3rem;
}

.sky-star--1 {
  top: 120px;
  right: 12%;
}

.sky-star--2 {
  bottom: 220px;
  left: 8%;
  font-size: 1rem;
}

.top-bar {
  width: 100%;
  max-width: 720px;
  padding: 12px 14px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(226, 242, 255, 0.8);
  backdrop-filter: blur(12px);
}

.brand-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 16px;
  border-radius: 999px;
  background: linear-gradient(180deg, #62b2ff, #3891f4);
  border: 2.5px solid #ffffff;
  box-shadow: 0 6px 16px rgba(45, 130, 232, 0.25);
  flex-shrink: 0;
}

.brand-badge__cn {
  font-size: 1.05rem;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: 0.04em;
}

.mode-tabs {
  display: flex;
  align-items: center;
  gap: 7px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 2px 4px;
}

.mode-tabs::-webkit-scrollbar {
  display: none;
}

.mode-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 68px;
  padding: 6px 12px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.95);
  border: 1.5px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 5px 14px rgba(45, 118, 196, 0.1);
  color: var(--ink);
  transition:
    transform 0.14s ease,
    box-shadow 0.14s ease,
    background 0.18s ease;
  flex-shrink: 0;
}

.mode-tab:active {
  transform: translateY(2px) scale(0.97);
}

.mode-tab__top {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.mode-tab__step {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #eaf3fc;
  color: var(--muted);
  font-size: 0.65rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.mode-tab--active .mode-tab__step {
  background: rgba(255, 255, 255, 0.28);
  color: #ffffff;
}

.mode-tab__icon {
  font-size: 1.12rem;
  line-height: 1.1;
}

.mode-tab__label {
  font-size: 0.72rem;
  font-weight: 700;
  margin-top: 2px;
}

.mode-tab--active {
  transform: translateY(-2px);
}

.mode-tab--active.mode-tab--teal,
.mode-tab--active.mode-tab--coral {
  background: linear-gradient(180deg, #3e93fa, #2474e5);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 6px 16px rgba(36, 116, 229, 0.34);
}

.mode-tab--active.mode-tab--purple {
  background: linear-gradient(180deg, #987df5, #7b5ce0);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 6px 16px rgba(123, 92, 224, 0.34);
}

.mode-tab--active.mode-tab--gold {
  background: linear-gradient(180deg, #48d6aa, #30be92);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 6px 16px rgba(48, 190, 146, 0.34);
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.icon-btn {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: #ffffff;
  border: 1.5px solid rgba(255, 255, 255, 0.95);
  box-shadow: 0 5px 14px rgba(45, 118, 196, 0.12);
  font-size: 1.15rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  transition: transform 0.12s ease;
}

.icon-btn:active {
  transform: scale(0.95);
}

.icon-btn--lit {
  background: var(--gold-light);
  box-shadow:
    0 5px 14px rgba(221, 161, 18, 0.24),
    0 0 0 2px var(--gold);
}

.gear-wrap {
  position: relative;
}

.gear-fill {
  position: absolute;
  inset: auto 0 0 0;
  background: rgba(40, 123, 232, 0.25);
  pointer-events: none;
}

.gear-icon {
  position: relative;
  z-index: 1;
}

.hold-tip {
  position: absolute;
  right: 0;
  top: 48px;
  white-space: nowrap;
  padding: 6px 12px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  font-size: 0.74rem;
  font-weight: 700;
  z-index: 40;
  box-shadow: 0 8px 18px rgba(28, 42, 58, 0.22);
}

.update-banner {
  position: relative;
  z-index: 10;
  width: min(680px, calc(100% - 28px));
  margin-top: 8px;
  padding: 9px 16px;
  border-radius: 18px;
  background: #ffffff;
  border: 1.5px solid #ffe08a;
  box-shadow: 0 8px 20px rgba(221, 161, 18, 0.16);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.88rem;
  font-weight: 700;
}

.main-stage {
  position: relative;
  z-index: 5;
  width: 100%;
  max-width: 680px;
  padding: 8px 14px 28px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.toast-pill {
  position: fixed;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 80;
  padding: 8px 18px;
  border-radius: 999px;
  background: rgba(28, 42, 58, 0.94);
  color: #fff;
  font-size: 0.86rem;
  font-weight: 700;
  box-shadow: 0 10px 24px rgba(28, 42, 58, 0.24);
  white-space: nowrap;
  max-width: calc(100vw - 24px);
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
}

@media (max-width: 520px) {
  .top-bar {
    flex-wrap: wrap;
    padding: 8px 12px 6px;
    gap: 6px;
  }
  .brand-badge {
    padding: 5px 13px;
  }
  .brand-badge__cn {
    font-size: 0.98rem;
  }
  .icon-btn {
    width: 38px;
    height: 38px;
    font-size: 1.05rem;
  }
  .mode-tabs {
    order: 3;
    width: 100%;
    justify-content: space-between;
    padding: 1px 0 2px;
    gap: 5px;
  }
  .mode-tab {
    flex: 1;
    min-width: 44px;
    padding: 5px 4px;
    border-radius: 14px;
  }
  .mode-tab__icon {
    font-size: 1.05rem;
  }
  .mode-tab__label {
    font-size: 0.64rem;
    margin-top: 1px;
  }
  .main-stage {
    padding: 6px 12px 16px;
    gap: 8px;
  }
}

@media (max-height: 700px) {
  .top-bar {
    padding: 5px 10px 4px;
    gap: 4px;
  }
  .brand-badge {
    padding: 4px 11px;
  }
  .brand-badge__cn {
    font-size: 0.92rem;
  }
  .icon-btn {
    width: 34px;
    height: 34px;
    font-size: 0.98rem;
  }
  .mode-tab {
    padding: 3px 4px;
    border-radius: 12px;
  }
  .mode-tab__icon {
    font-size: 0.95rem;
  }
  .mode-tab__label {
    font-size: 0.62rem;
    margin-top: 0;
  }
  .main-stage {
    padding: 4px 10px 8px;
    gap: 5px;
  }
}
</style>
