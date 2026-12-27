<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DailyQuestBar from './components/dailyQuestBar.vue'
import DailyStampCard from './components/dailyStampCard.vue'
import RestBreak from './components/restBreak.vue'
import {
  clearNbCvcCacheAndReload,
  compareSemver,
  fetchVersions,
} from './logic/appVersion'
import { PLAY_MODES, type PlayKind } from './logic/playKind'
import { loadRestClock, saveRestClock, tickRestClock } from './logic/restReminder'
import { playTileTap, warmSoundEffects } from './logic/soundEffects'
import { cancelSpeech } from './logic/speechEngine'
import { parseUrlTarget, syncBrowserUrl, type UrlTarget } from './logic/urlRoute'
import { createAppSession } from './session/appSession'
import AtlasView from './views/atlasView.vue'
import BlendView from './views/blendView.vue'
import BuildView from './views/buildView.vue'
import FamilyView from './views/familyView.vue'
import MagicEView from './views/magicEView.vue'
import ReadView from './views/readView.vue'
import SettingsView from './views/settingsView.vue'
import VowelView from './views/vowelView.vue'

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
    case 'vowel':
      return VowelView
    case 'build':
      return BuildView
    case 'family':
      return FamilyView
    case 'read':
      return ReadView
    case 'blend':
    default:
      return BlendView
  }
})

function selectMode(mode: PlayKind, historyMethod: 'push' | 'replace' = 'push') {
  warmSoundEffects()
  cancelSpeech()
  playTileTap(PLAY_MODES.findIndex((m) => m.id === mode))
  session.state.activeMode = mode
  session.screen.current = 'play'
  syncBrowserUrl({ screen: 'play', mode }, historyMethod)
}

function openAtlas(historyMethod: 'push' | 'replace' = 'push') {
  warmSoundEffects()
  cancelSpeech()
  session.screen.current = 'atlas'
  syncBrowserUrl({ screen: 'atlas' }, historyMethod)
}

function backToPlay() {
  cancelSpeech()
  session.screen.current = 'play'
  syncBrowserUrl({ screen: 'play', mode: session.state.activeMode }, 'push')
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
    <!-- Top Storybook Header matching Demo #1 & Demo #2 -->
    <header class="top-bar">
      <button type="button" class="brand-badge" @click="selectMode(session.state.activeMode)">
        <span class="brand-badge__cn">一起拼</span>
        <span class="brand-badge__en">CVC</span>
      </button>

      <nav class="mode-tabs" aria-label="玩法切换">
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
          :title="`${m.titleZh} · ${m.subtitleZh}`"
          @click="selectMode(m.id)"
        >
          <span class="mode-tab__icon">{{ m.icon }}</span>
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
            @keydown.enter="session.screen.current = 'settings'"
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
          <component :is="activeComponent" :session="session" @open-atlas="openAtlas()" />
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
      />
    </main>

    <!-- Gentle floating toast -->
    <div v-if="session.screen.toast" class="toast-pill anim-confetti" role="status">
      {{ session.screen.toast }}
    </div>

    <!-- Daily Stamp Celebration Modal -->
    <DailyStampCard
      v-if="session.screen.showStampModal"
      :stamp-days="session.state.stampDays"
      :streak-days="session.streakDays.value"
      @close="session.screen.showStampModal = false"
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
}

.top-bar {
  width: 100%;
  max-width: 720px;
  padding: 10px 12px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(247, 239, 224, 0.92);
  backdrop-filter: blur(8px);
  border-bottom: 2px solid rgba(43, 60, 56, 0.14);
}

.brand-badge {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 14px;
  background: linear-gradient(180deg, #fff5dc, #f9e2b3);
  border: 2px solid var(--outline);
  box-shadow: 0 3px 0 #d5c3a1;
  flex-shrink: 0;
}

.brand-badge__cn {
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--coral-lip);
}

.brand-badge__en {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--teal-lip);
}

.mode-tabs {
  display: flex;
  align-items: center;
  gap: 5px;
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
  min-width: 48px;
  padding: 5px 7px;
  border-radius: 14px;
  background: var(--paper);
  border: 2px solid rgba(43, 60, 56, 0.22);
  box-shadow: 0 3px 0 rgba(43, 60, 56, 0.16);
  transition: transform 0.12s ease;
  flex-shrink: 0;
}

.mode-tab:active {
  transform: translateY(2px);
}

.mode-tab__icon {
  font-size: 1.12rem;
  line-height: 1.1;
}

.mode-tab__label {
  font-size: 0.66rem;
  font-weight: 700;
  margin-top: 1px;
}

.mode-tab--active {
  border-color: var(--outline);
  transform: translateY(-2px);
}

.mode-tab--active.mode-tab--teal {
  background: var(--teal);
  color: #fff;
  box-shadow: 0 3px 0 var(--teal-lip);
}

.mode-tab--active.mode-tab--purple {
  background: linear-gradient(180deg, var(--purple-bright), var(--purple));
  color: #fff;
  box-shadow:
    0 3px 0 var(--purple-lip),
    0 0 12px rgba(152, 108, 224, 0.45);
}

.mode-tab--active.mode-tab--coral {
  background: var(--coral);
  color: #fff;
  box-shadow: 0 3px 0 var(--coral-lip);
}

.mode-tab--active.mode-tab--gold {
  background: var(--gold);
  color: var(--ink);
  box-shadow: 0 3px 0 var(--gold-lip);
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.icon-btn {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  background: var(--paper);
  border: 2px solid var(--outline);
  box-shadow: 0 3px 0 #d5c3a1;
  font-size: 1.15rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.icon-btn--lit {
  background: var(--gold-light);
  border-color: var(--gold-lip);
}

.gear-wrap {
  position: relative;
}

.gear-fill {
  position: absolute;
  inset: auto 0 0 0;
  background: rgba(29, 138, 127, 0.35);
  pointer-events: none;
}

.gear-icon {
  position: relative;
  z-index: 1;
}

.hold-tip {
  position: absolute;
  right: 0;
  top: 46px;
  white-space: nowrap;
  padding: 5px 10px;
  border-radius: 10px;
  background: var(--ink);
  color: #fff;
  font-size: 0.74rem;
  font-weight: 700;
  z-index: 40;
}

.update-banner {
  width: min(680px, calc(100% - 24px));
  margin-top: 8px;
  padding: 8px 14px;
  border-radius: 16px;
  background: var(--gold-light);
  border: 2px solid var(--gold-lip);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.88rem;
  font-weight: 700;
}

.main-stage {
  width: 100%;
  max-width: 680px;
  padding: 12px 14px 36px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toast-pill {
  position: fixed;
  bottom: 22px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 70;
  padding: 10px 18px;
  border-radius: 999px;
  background: var(--ink);
  color: #fff;
  font-size: 0.9rem;
  font-weight: 700;
  box-shadow: 0 10px 24px rgba(35, 51, 47, 0.28);
  white-space: nowrap;
}

@media (max-width: 520px) {
  .top-bar {
    flex-wrap: wrap;
    padding: 8px 10px;
  }
  .mode-tabs {
    order: 3;
    width: 100%;
    justify-content: space-between;
  }
  .mode-tab {
    flex: 1;
    min-width: 44px;
  }
}
</style>
