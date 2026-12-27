<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { STAGES, WORD_BANK, WORD_BY_ID } from '../data/wordBank'
import {
  clearNbCvcCacheAndReload,
  fetchVersions,
  type VersionEntry,
} from '../logic/appVersion'
import { precacheOfflineMedia } from '../logic/offlineAudioCache'
import type { RestLimitMinutes } from '../logic/restReminder'
import { playMagicZap, warmSoundEffects } from '../logic/soundEffects'
import { playWord } from '../logic/speechEngine'
import type { AppSession } from '../session/appSession'

const props = defineProps<{
  session: AppSession
}>()

const emit = defineEmits<{
  back: []
}>()

const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0'
const versions = ref<VersionEntry[]>([])
const backupOut = ref('')
const backupIn = ref('')
const backupMsg = ref('')
const precaching = ref(false)
const precacheStatus = ref('')
const resetConfirmStep = ref(false)

const REST_OPTIONS: readonly { value: RestLimitMinutes; label: string }[] = [
  { value: 0, label: '关闭' },
  { value: 10, label: '10 分钟' },
  { value: 15, label: '15 分钟' },
  { value: 20, label: '20 分钟' },
]

function stageWordCount(stageId: number): number {
  return WORD_BANK.filter((w) => w.stage === stageId).length
}

function testAudioSample() {
  warmSoundEffects()
  void playWord('hop')
  window.setTimeout(() => playMagicZap(), 580)
  window.setTimeout(() => void playWord('hope'), 860)
}

async function generateAndCopyBackup() {
  const code = props.session.exportBackupCode()
  backupOut.value = code
  try {
    await navigator.clipboard.writeText(code)
    backupMsg.value = '已复制备份码到剪贴板！'
  } catch {
    backupMsg.value = '已生成备份码，请手动长按全选复制。'
  }
}

function restoreBackup() {
  if (!backupIn.value.trim()) return
  const ok = props.session.importBackupCode(backupIn.value)
  backupMsg.value = ok ? '✅ 进度已成功恢复！' : '❌ 备份码格式不正确（应以 YQP1: 开头）。'
  if (ok) backupIn.value = ''
}

async function runPrecache() {
  if (precaching.value) return
  precaching.value = true
  precacheStatus.value = '正在准备离线语音与水粉插画…'
  const res = await precacheOfflineMedia(({ done, total }) => {
    precacheStatus.value = `已缓存 ${done} / ${total} 项素材…`
  })
  precaching.value = false
  precacheStatus.value = `✅ 离线素材已就绪（${res.cached} / ${res.total}），断网也能流畅听读！`
}

function confirmReset() {
  if (!resetConfirmStep.value) {
    resetConfirmStep.value = true
    return
  }
  props.session.resetAllProgress()
  resetConfirmStep.value = false
}

onMounted(async () => {
  versions.value = await fetchVersions()
})
</script>

<template>
  <section class="settings-page">
    <header class="settings-top">
      <button type="button" class="pill-btn pill-btn--cream pill-btn--sm" @click="emit('back')">
        ← 返回练习
      </button>
      <h1 class="settings-title">⚙️ 家长设置</h1>
      <span class="ver-pill">v{{ appVersion }}</span>
    </header>

    <!-- 1. Stage Range -->
    <div class="story-card set-card">
      <h2 class="set-heading">📚 学习阶段范围</h2>
      <div class="preset-row">
        <button type="button" class="mini-pill" @click="session.applyStagePreset('short')">
          🔤 仅短元音 (1–5)
        </button>
        <button type="button" class="mini-pill mini-pill--magic" @click="session.applyStagePreset('magic')">
          🪄 专攻 Silent E (6–7)
        </button>
        <button type="button" class="mini-pill" @click="session.applyStagePreset('all')">
          🌈 全部 7 阶段
        </button>
      </div>
      <div class="stage-grid">
        <button
          v-for="s in STAGES"
          :key="s.id"
          type="button"
          class="stage-check"
          :class="{
            'stage-check--on': session.state.activeStages.includes(s.id),
            'stage-check--magic': s.isMagicStage,
          }"
          @click="session.toggleStage(s.id)"
        >
          <span class="stage-check__top">
            <strong>S{{ s.id }} · {{ s.titleZh }}</strong>
            <span>{{ session.state.activeStages.includes(s.id) ? '✓' : '+' }}</span>
          </span>
          <span class="stage-check__sub">{{ s.subtitleZh }}（{{ stageWordCount(s.id) }}词）</span>
        </button>
      </div>
    </div>

    <!-- 2. Scaffolding & Round Size -->
    <div class="story-card set-card">
      <h2 class="set-heading">🎛️ 题量与拼读辅助</h2>
      <div class="row-between">
        <span>每轮题量</span>
        <div class="seg-group">
          <button
            type="button"
            class="seg-btn"
            :class="{ 'seg-btn--on': session.state.roundSize === 5 }"
            @click="session.state.roundSize = 5"
          >
            5 题短局
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ 'seg-btn--on': session.state.roundSize === 10 }"
            @click="session.state.roundSize = 10"
          >
            10 题标准局
          </button>
        </div>
      </div>

      <label class="toggle-row">
        <span>🎨 三色拼读编码与长短音标（˘ / ¯）</span>
        <input v-model="session.state.showColorCode" type="checkbox" />
      </label>
      <label class="toggle-row">
        <span>🔤 显示美式音标 /IPA/</span>
        <input v-model="session.state.showIpa" type="checkbox" />
      </label>
      <label class="toggle-row">
        <span>🇨🇳 显示中文小字释义</span>
        <input v-model="session.state.showZh" type="checkbox" />
      </label>
      <label class="toggle-row">
        <span>🖼️ 显示水粉插画提示（关闭可练纯听音/纯拼读）</span>
        <input v-model="session.state.showPictures" type="checkbox" />
      </label>
      <label class="toggle-row">
        <span>🐢 默认慢速清晰朗读</span>
        <input v-model="session.state.slowDefault" type="checkbox" />
      </label>
      <label class="toggle-row">
        <span>🔇 静音（同时关闭朗读与木琴音效）</span>
        <input v-model="session.state.muted" type="checkbox" />
      </label>

      <div class="test-audio-row">
        <button type="button" class="pill-btn pill-btn--teal pill-btn--sm" @click="testAudioSample">
          🔊 一键测音（hop → hope）
        </button>
      </div>
    </div>

    <!-- 3. SRS Spaced Review Plan -->
    <div class="story-card set-card">
      <h2 class="set-heading">🔁 遗忘曲线复习计划（Leitner）</h2>
      <div class="srs-stats">
        <div class="srs-box">
          <strong>{{ session.srsSummary.value.dueToday }}</strong>
          <span>今天待复习</span>
        </div>
        <div class="srs-box">
          <strong>{{ session.srsSummary.value.learning }}</strong>
          <span>记忆中</span>
        </div>
        <div class="srs-box">
          <strong>{{ session.srsSummary.value.strong }}</strong>
          <span>长期记牢</span>
        </div>
        <div class="srs-box">
          <strong>{{ session.srsSummary.value.dueTomorrow }}</strong>
          <span>明天到期</span>
        </div>
      </div>

      <div v-if="session.trickyWordIds.value.length > 0" class="tricky-zone">
        <p class="tricky-label">最近容易卡壳的词（点一下加入「📌 今日重点」）：</p>
        <div class="tricky-chips">
          <button
            v-for="id in session.trickyWordIds.value"
            :key="id"
            type="button"
            class="mini-pill"
            :class="{ 'mini-pill--magic': session.focusSet.value.has(id) }"
            @click="session.toggleFocus(id)"
          >
            {{ session.focusSet.value.has(id) ? '📌' : '+' }} {{ WORD_BY_ID[id]?.word ?? id }}
          </button>
        </div>
      </div>
    </div>

    <!-- 4. Eye-Care Rest Reminder -->
    <div class="story-card set-card">
      <h2 class="set-heading">🌳 护眼休息提醒</h2>
      <p class="set-desc">只累计孩子真正在看屏幕的时间，到点温和弹出 20 秒「看远方」休息页。</p>
      <div class="seg-group">
        <button
          v-for="opt in REST_OPTIONS"
          :key="opt.value"
          type="button"
          class="seg-btn"
          :class="{ 'seg-btn--on': session.state.restLimit === opt.value }"
          @click="session.state.restLimit = opt.value"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 5. Offline Precache & Cross-Device Backup -->
    <div class="story-card set-card">
      <h2 class="set-heading">📥 离线缓存与进度备份</h2>
      <button
        type="button"
        class="pill-btn pill-btn--teal pill-btn--sm"
        :disabled="precaching"
        @click="runPrecache"
      >
        {{ precaching ? '正在缓存素材…' : '📥 一键离线存全部语音与插画' }}
      </button>
      <p v-if="precacheStatus" class="set-desc">{{ precacheStatus }}</p>

      <div class="backup-block">
        <button type="button" class="pill-btn pill-btn--cream pill-btn--sm" @click="generateAndCopyBackup">
          📋 生成并复制备份码（YQP1）
        </button>
        <textarea
          v-if="backupOut"
          :value="backupOut"
          readonly
          rows="2"
          class="backup-textarea"
        />
        <div class="restore-row">
          <input
            v-model="backupIn"
            type="text"
            class="backup-input"
            placeholder="粘贴 YQP1:... 备份码恢复进度"
          />
          <button type="button" class="pill-btn pill-btn--gold pill-btn--sm" @click="restoreBackup">
            恢复
          </button>
        </div>
        <p v-if="backupMsg" class="set-desc">{{ backupMsg }}</p>
      </div>
    </div>

    <!-- 6. Maintenance, Changelog & Reset -->
    <div class="story-card set-card">
      <h2 class="set-heading">🛠️ 更新、缓存与重置</h2>
      <p class="set-desc">
        清缓存仅限 <code>/nb_cvc/</code> 与 <code>nbCvc.*</code> 作用域，绝不影响同域名下的「一起算」「一起认」「星词岛」。
      </p>
      <div class="maint-btns">
        <button
          type="button"
          class="pill-btn pill-btn--cream pill-btn--sm"
          @click="clearNbCvcCacheAndReload"
        >
          🔄 清空本应用缓存并更新
        </button>
        <button
          type="button"
          class="pill-btn pill-btn--coral pill-btn--sm"
          @click="confirmReset"
        >
          {{ resetConfirmStep ? '⚠️ 再次点击确认清空进度' : '🗑️ 重置本机进度' }}
        </button>
      </div>

      <div v-if="versions.length > 0" class="changelog">
        <h3>更新日志</h3>
        <div v-for="v in versions" :key="v.id" class="ver-entry">
          <strong>v{{ v.version }}</strong> <span class="ver-date">({{ v.date }})</span>
          <p>{{ v.summary }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 28px;
}

.settings-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.settings-title {
  margin: 0;
  font-size: 1.25rem;
}

.ver-pill {
  padding: 4px 10px;
  border-radius: 99px;
  background: var(--paper-warm);
  border: 1.5px solid rgba(43, 60, 56, 0.25);
  font-size: 0.8rem;
  font-weight: 700;
}

.set-card {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.set-heading {
  margin: 0;
  font-size: 1.05rem;
}

.set-desc {
  margin: 0;
  font-size: 0.84rem;
  color: var(--muted);
  line-height: 1.45;
}

.preset-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.mini-pill {
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--paper-warm);
  border: 2px solid rgba(43, 60, 56, 0.25);
  font-size: 0.82rem;
  font-weight: 700;
}

.mini-pill--magic {
  background: var(--purple-light);
  border-color: var(--purple);
  color: var(--purple-lip);
}

.stage-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.stage-check {
  padding: 9px 10px;
  border-radius: 14px;
  background: var(--paper-warm);
  border: 2px solid rgba(43, 60, 56, 0.18);
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.stage-check--on {
  background: var(--teal-light);
  border-color: var(--teal);
}

.stage-check--on.stage-check--magic {
  background: var(--purple-light);
  border-color: var(--purple);
}

.stage-check__top {
  display: flex;
  justify-content: space-between;
  font-size: 0.84rem;
}

.stage-check__sub {
  font-size: 0.72rem;
  color: var(--muted);
}

.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-weight: 700;
}

.seg-group {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.seg-btn {
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--paper-warm);
  border: 2px solid rgba(43, 60, 56, 0.2);
  font-size: 0.84rem;
  font-weight: 700;
}

.seg-btn--on {
  background: var(--teal);
  color: #fff;
  border-color: var(--outline);
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
}

.toggle-row input {
  width: 20px;
  height: 20px;
  accent-color: var(--teal);
}

.test-audio-row {
  padding-top: 4px;
}

.srs-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.srs-box {
  padding: 10px 6px;
  border-radius: 14px;
  background: var(--paper-warm);
  border: 1.5px solid rgba(43, 60, 56, 0.16);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.srs-box strong {
  font-size: 1.3rem;
  color: var(--teal-lip);
}

.srs-box span {
  font-size: 0.72rem;
  color: var(--muted);
}

.tricky-zone {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tricky-label {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--muted);
}

.tricky-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.backup-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1.5px dashed rgba(43, 60, 56, 0.16);
  padding-top: 10px;
}

.backup-textarea,
.backup-input {
  width: 100%;
  padding: 8px 10px;
  border-radius: 12px;
  border: 2px solid rgba(43, 60, 56, 0.22);
  background: var(--paper-warm);
  font-size: 0.82rem;
}

.restore-row {
  display: flex;
  gap: 8px;
}

.maint-btns {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.changelog {
  border-top: 1.5px dashed rgba(43, 60, 56, 0.16);
  padding-top: 8px;
  font-size: 0.82rem;
}

.changelog h3 {
  margin: 0 0 6px;
  font-size: 0.9rem;
}

.ver-entry p {
  margin: 4px 0 8px;
  color: var(--muted);
  line-height: 1.45;
}

.ver-date {
  color: var(--muted);
}

@media (max-width: 480px) {
  .stage-grid {
    grid-template-columns: 1fr;
  }
  .srs-stats {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
