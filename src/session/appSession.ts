import { computed, reactive, watch } from 'vue'
import { STAGES, WORD_BANK, WORD_BY_ID, type StageId } from '../data/wordBank'
import {
  advanceDailyQuest,
  computeStreakDays,
  createDailyQuest,
  type DailyQuestState,
} from '../logic/dailyQuest'
import {
  DEFAULT_PLAY_KIND,
  normalizeLegacyPlayKind,
  type PlayKind,
} from '../logic/playKind'
import {
  computePhonicsDiagnostics,
  findWeakestSkill,
  type PhonicsSkillReport,
} from '../logic/phonicsStats'
import {
  decodeBackup,
  encodeBackup,
  type BackupPayload,
} from '../logic/progressBackup'
import type { RestLimitMinutes } from '../logic/restReminder'
import type { CheckpointMap, ModeCheckpoint } from '../logic/roundCheckpoint'
import { setEffectsMuted } from '../logic/soundEffects'
import {
  formatLocalDate,
  getDueWordIds,
  getGraduationSuggestions,
  getTrickyWordIds,
  recordSrsAnswer,
  summarizeSrs,
  type SrsDeck,
} from '../logic/spacedReview'
import { setSpeechMuted } from '../logic/speechEngine'

export const STORAGE_KEY = 'nbCvc.v1'
export const ACKED_VERSION_KEY = 'nbCvc.ackedVersion'
export const MAX_FOCUS_WORDS = 12

export type AppScreen = 'play' | 'atlas' | 'settings'

export interface PersistedState {
  activeMode: PlayKind
  activeStages: StageId[]
  /** Default false: focus on 121 core high-frequency everyday words; true includes all 153 words */
  includeExtraWords: boolean
  roundSize: 5 | 10
  showColorCode: boolean
  showIpa: boolean
  showZh: boolean
  showPictures: boolean
  slowDefault: boolean
  muted: boolean
  restLimit: RestLimitMinutes
  masteredIds: string[]
  focusIds: string[]
  srs: SrsDeck
  dailyQuest: DailyQuestState
  stampDays: string[]
  totalSolved: number
  roundsDone: number
  /** Per-mode round index saved so reload/tab-switch knows where the child stopped */
  modeProgress: Record<PlayKind, number>
  /** Serializable per-mode mid-round checkpoints for lossless resume after page reload */
  modeCheckpoints: CheckpointMap
}

function defaultState(): PersistedState {
  const today = formatLocalDate()
  return {
    activeMode: DEFAULT_PLAY_KIND,
    activeStages: [1, 2, 3, 4, 5, 6, 7],
    includeExtraWords: false,
    roundSize: 5,
    showColorCode: true,
    showIpa: true,
    showZh: true,
    showPictures: true,
    slowDefault: false,
    muted: false,
    restLimit: 15,
    masteredIds: [],
    focusIds: [],
    srs: {},
    dailyQuest: createDailyQuest(today, 0, true),
    stampDays: [],
    totalSolved: 0,
    roundsDone: 0,
    modeProgress: {
      blend: 0,
      magic: 0,
      spell: 0,
      read: 0,
    },
    modeCheckpoints: {},
  }
}

function sanitizeCheckpoints(raw: unknown): CheckpointMap {
  if (!raw || typeof raw !== 'object') return {}
  const out: CheckpointMap = {}
  const modes: PlayKind[] = ['blend', 'magic', 'spell', 'read']
  for (const mode of modes) {
    const entry = (raw as Record<string, unknown>)[mode]
    if (!entry || typeof entry !== 'object') continue
    const candidate = entry as Partial<ModeCheckpoint>
    if (
      candidate.mode === mode &&
      typeof candidate.signature === 'string' &&
      typeof candidate.index === 'number' &&
      Number.isFinite(candidate.index) &&
      candidate.index > 0
    ) {
      out[mode] = candidate as ModeCheckpoint
    }
  }
  return out
}

function loadPersisted(): PersistedState {
  const base = defaultState()
  if (typeof window === 'undefined') return base
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    const validStages = Array.isArray(parsed.activeStages)
      ? parsed.activeStages.filter((s): s is StageId => typeof s === 'number' && s >= 1 && s <= 7)
      : base.activeStages
    const stages: StageId[] = validStages.length > 0 ? validStages : [1, 2, 3, 4, 5, 6, 7]
    const masteredIds = Array.isArray(parsed.masteredIds)
      ? parsed.masteredIds.filter((id) => typeof id === 'string' && id in WORD_BY_ID)
      : []
    const focusIds = Array.isArray(parsed.focusIds)
      ? parsed.focusIds.filter((id) => typeof id === 'string' && id in WORD_BY_ID).slice(0, MAX_FOCUS_WORDS)
      : []
    const srs: SrsDeck = parsed.srs && typeof parsed.srs === 'object' ? parsed.srs : {}
    const today = formatLocalDate()
    const masteredSet = new Set(masteredIds)
    const dueCount = getDueWordIds(srs, masteredSet, today).length
    const magicEnabled = stages.includes(6) || stages.includes(7)

    let dailyQuest = parsed.dailyQuest
    if (!dailyQuest || dailyQuest.date !== today || !Array.isArray(dailyQuest.items)) {
      dailyQuest = createDailyQuest(today, dueCount, magicEnabled)
    } else {
      dailyQuest = {
        ...dailyQuest,
        items: dailyQuest.items.map((item) => ({
          ...item,
          recommendedMode: normalizeLegacyPlayKind(item.recommendedMode),
        })),
      }
    }

    const rawProg = (parsed.modeProgress ?? {}) as Partial<Record<string, number>>
    const modeCheckpoints = sanitizeCheckpoints(parsed.modeCheckpoints)

    return {
      activeMode: normalizeLegacyPlayKind(parsed.activeMode ?? base.activeMode),
      activeStages: stages,
      includeExtraWords: parsed.includeExtraWords === true,
      roundSize: parsed.roundSize === 10 ? 10 : 5,
      showColorCode: parsed.showColorCode !== false,
      showIpa: parsed.showIpa !== false,
      showZh: parsed.showZh !== false,
      showPictures: parsed.showPictures !== false,
      slowDefault: parsed.slowDefault === true,
      muted: parsed.muted === true,
      restLimit:
        parsed.restLimit === 0 ||
        parsed.restLimit === 10 ||
        parsed.restLimit === 15 ||
        parsed.restLimit === 20
          ? parsed.restLimit
          : 15,
      masteredIds,
      focusIds,
      srs,
      dailyQuest,
      stampDays: Array.isArray(parsed.stampDays)
        ? [...new Set(parsed.stampDays.filter((x): x is string => typeof x === 'string'))]
        : [],
      totalSolved: typeof parsed.totalSolved === 'number' ? Math.max(0, parsed.totalSolved) : 0,
      roundsDone: typeof parsed.roundsDone === 'number' ? Math.max(0, parsed.roundsDone) : 0,
      modeProgress: {
        blend: typeof rawProg.blend === 'number' ? rawProg.blend : 0,
        magic: typeof rawProg.magic === 'number' ? rawProg.magic : 0,
        spell: typeof rawProg.spell === 'number' ? rawProg.spell : 0,
        read: typeof rawProg.read === 'number' ? rawProg.read : 0,
      },
      modeCheckpoints,
    }
  } catch {
    return base
  }
}

export interface StageBadgeStatus {
  stageId: StageId
  total: number
  practiced: number
  mastered: number
  unlocked: boolean
  completed: boolean
}

export function createAppSession() {
  const state = reactive<PersistedState>(loadPersisted())
  const screen = reactive<{
    current: AppScreen
    showStampModal: boolean
    unlockedBadge: StageId | 'master' | null
    pendingBadges: (StageId | 'master')[]
    burstTick: number
    burstKind: 'sky' | 'magic'
    toast: string
  }>({
    current: 'play',
    showStampModal: false,
    unlockedBadge: null,
    pendingBadges: [],
    burstTick: 0,
    burstKind: 'sky',
    toast: '',
  })

  let toastTimer = 0
  function showToast(msg: string, ms = 2400) {
    screen.toast = msg
    if (toastTimer) window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      screen.toast = ''
      toastTimer = 0
    }, ms)
  }

  // Sync mute state immediately
  setSpeechMuted(state.muted)
  setEffectsMuted(state.muted)

  function persistStateNow() {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state }))
    } catch {
      /* ignore */
    }
  }

  watch(
    () => ({ ...state }),
    (val) => {
      setSpeechMuted(val.muted)
      setEffectsMuted(val.muted)
      persistStateNow()
    },
    { deep: true },
  )

  const masteredSet = computed(() => new Set(state.masteredIds))
  const focusSet = computed(() => new Set(state.focusIds))
  const dueWordIds = computed(() => getDueWordIds(state.srs, masteredSet.value))
  const trickyWordIds = computed(() => getTrickyWordIds(state.srs, masteredSet.value))
  const graduationSuggestions = computed(() =>
    getGraduationSuggestions(state.srs, masteredSet.value),
  )
  const srsSummary = computed(() => summarizeSrs(state.srs, masteredSet.value))
  const streakDays = computed(() => computeStreakDays(state.stampDays))
  const phonicsDiagnostics = computed(() => computePhonicsDiagnostics(state.srs))
  const weakestSkill = computed(() => findWeakestSkill(phonicsDiagnostics.value))

  const stageBadges = computed<StageBadgeStatus[]>(() =>
    STAGES.map((stage) => {
      const words = WORD_BANK.filter((w) => w.stage === stage.id)
      let practiced = 0
      let mastered = 0
      for (const w of words) {
        if (masteredSet.value.has(w.id)) {
          mastered += 1
          practiced += 1
        } else if ((state.srs[w.id]?.correct ?? 0) > 0) {
          practiced += 1
        }
      }
      const threshold = Math.min(5, Math.ceil(words.length * 0.35))
      return {
        stageId: stage.id,
        total: words.length,
        practiced,
        mastered,
        unlocked: practiced >= threshold,
        completed: words.length > 0 && mastered === words.length,
      }
    }),
  )

  const masterBadgeUnlocked = computed(() => stageBadges.value.every((b) => b.unlocked))

  const practicedWordCount = computed(() => {
    const ids = new Set(state.masteredIds)
    for (const [id, card] of Object.entries(state.srs)) {
      if (card.correct > 0) ids.add(id)
    }
    return ids.size
  })

  function flushPendingBadges() {
    if (screen.showStampModal || screen.unlockedBadge !== null) return
    const next = screen.pendingBadges.shift()
    if (next !== undefined) {
      screen.unlockedBadge = next
    }
  }

  function dismissBadgeModal(): void {
    screen.unlockedBadge = null
    flushPendingBadges()
  }

  function dismissStampModal(): void {
    screen.showStampModal = false
    flushPendingBadges()
  }

  function ensureTodayQuest() {
    const today = formatLocalDate()
    if (state.dailyQuest.date !== today) {
      const magicEnabled = state.activeStages.includes(6) || state.activeStages.includes(7)
      state.dailyQuest = createDailyQuest(today, dueWordIds.value.length, magicEnabled)
    }
  }

  function recordOutcome(wordId: string, correct: boolean, mode: PlayKind): void {
    ensureTodayQuest()
    const today = formatLocalDate()
    const wasDue = dueWordIds.value.includes(wordId)

    // Snapshot unlocked badges before updating SRS so we can celebrate newly unlocked medals
    const prevUnlocked = new Set(
      stageBadges.value.filter((b) => b.unlocked).map((b) => b.stageId),
    )
    const prevMaster = masterBadgeUnlocked.value

    const { nextDeck, promotedToDays } = recordSrsAnswer(state.srs, wordId, correct, today)
    state.srs = nextDeck

    if (correct) {
      state.totalSolved += 1
      screen.burstKind = WORD_BY_ID[wordId]?.kind === 'cvce' ? 'magic' : 'sky'
      screen.burstTick += 1

      if (promotedToDays !== null) {
        showToast(`🔁 复习成功！${promotedToDays} 天后再见面`)
      }
      const { next, justCompletedAll } = advanceDailyQuest(state.dailyQuest, { mode, wasDue })
      state.dailyQuest = next
      if (justCompletedAll) {
        if (!state.stampDays.includes(today)) {
          state.stampDays = [...state.stampDays, today]
        }
        screen.showStampModal = true
      }

      // Queue celebratory modal for any newly unlocked stage or master badge
      for (const b of stageBadges.value) {
        if (b.unlocked && !prevUnlocked.has(b.stageId)) {
          screen.pendingBadges.push(b.stageId)
        }
      }
      if (masterBadgeUnlocked.value && !prevMaster) {
        screen.pendingBadges.push('master')
      }
      flushPendingBadges()
    }
  }

  function recordRoundFinished(): void {
    state.roundsDone += 1
  }

  function toggleStage(stageId: StageId): void {
    const exists = state.activeStages.includes(stageId)
    if (exists) {
      if (state.activeStages.length <= 1) {
        showToast('至少保留 1 个学习阶段哦')
        return
      }
      state.activeStages = state.activeStages.filter((s) => s !== stageId)
    } else {
      state.activeStages = [...state.activeStages, stageId].sort((a, b) => a - b)
    }
  }

  function applyStagePreset(preset: 'short' | 'magic' | 'all'): void {
    if (preset === 'short') state.activeStages = [1, 2, 3, 4, 5]
    else if (preset === 'magic') state.activeStages = [6, 7]
    else state.activeStages = [1, 2, 3, 4, 5, 6, 7]
  }

  function focusSkillPractice(skill: PhonicsSkillReport): PlayKind {
    state.activeStages = [...skill.stages]
    state.activeMode = skill.recommendedMode
    screen.current = 'play'
    showToast(`🎯 已切换到「${skill.labelZh}」专项练习`)
    return skill.recommendedMode
  }

  function toggleMastered(wordId: string): void {
    if (masteredSet.value.has(wordId)) {
      state.masteredIds = state.masteredIds.filter((id) => id !== wordId)
    } else {
      state.masteredIds = [...state.masteredIds, wordId]
      state.focusIds = state.focusIds.filter((id) => id !== wordId)
    }
  }

  function setStageMastered(stageId: StageId, mastered: boolean): void {
    const stageIds = WORD_BANK.filter((w) => w.stage === stageId).map((w) => w.id)
    const stageSet = new Set(stageIds)
    if (mastered) {
      const merged = new Set([...state.masteredIds, ...stageIds])
      state.masteredIds = [...merged]
      state.focusIds = state.focusIds.filter((id) => !stageSet.has(id))
    } else {
      state.masteredIds = state.masteredIds.filter((id) => !stageSet.has(id))
    }
  }

  function toggleFocus(wordId: string): void {
    if (focusSet.value.has(wordId)) {
      state.focusIds = state.focusIds.filter((id) => id !== wordId)
      return
    }
    if (state.focusIds.length >= MAX_FOCUS_WORDS) {
      showToast(`今日重点最多固定 ${MAX_FOCUS_WORDS} 个词哦`)
      return
    }
    state.masteredIds = state.masteredIds.filter((id) => id !== wordId)
    state.focusIds = [...state.focusIds, wordId]
  }

  function exportBackupCode(): string {
    const payload: BackupPayload = {
      v: 1,
      stages: [...state.activeStages],
      includeExtraWords: state.includeExtraWords,
      roundSize: state.roundSize,
      showColorCode: state.showColorCode,
      showIpa: state.showIpa,
      showZh: state.showZh,
      showPictures: state.showPictures,
      slowDefault: state.slowDefault,
      restLimit: state.restLimit,
      mastered: [...state.masteredIds],
      focus: [...state.focusIds],
      srs: state.srs,
      stampDays: [...state.stampDays],
      totalSolved: state.totalSolved,
      roundsDone: state.roundsDone,
    }
    return encodeBackup(payload)
  }

  const announcedResume = new Set<PlayKind>()

  function getModeCheckpoint(mode: PlayKind): ModeCheckpoint | undefined {
    return state.modeCheckpoints[mode]
  }

  function saveModeCheckpoint(cp: ModeCheckpoint): void {
    announcedResume.add(cp.mode)
    state.modeProgress[cp.mode] = cp.index
    state.modeCheckpoints = {
      ...state.modeCheckpoints,
      [cp.mode]: cp,
    }
    persistStateNow()
  }

  function clearModeCheckpoint(mode: PlayKind): void {
    state.modeProgress[mode] = 0
    if (mode in state.modeCheckpoints) {
      const next: CheckpointMap = { ...state.modeCheckpoints }
      delete next[mode]
      state.modeCheckpoints = next
    }
    persistStateNow()
  }

  function announceCheckpointRestored(mode: PlayKind, questionNum: number, total: number): void {
    if (announcedResume.has(mode)) return
    announcedResume.add(mode)
    showToast(`📌 已恢复上次进度（第 ${questionNum}/${total} 题）`)
  }

  function importBackupCode(code: string): boolean {
    const decoded = decodeBackup(code)
    if (!decoded) return false
    state.activeStages = decoded.stages
    state.includeExtraWords = decoded.includeExtraWords === true
    state.roundSize = decoded.roundSize
    state.showColorCode = decoded.showColorCode
    state.showIpa = decoded.showIpa
    state.showZh = decoded.showZh
    state.showPictures = decoded.showPictures
    state.slowDefault = decoded.slowDefault
    state.restLimit = decoded.restLimit
    state.masteredIds = decoded.mastered.filter((id) => id in WORD_BY_ID)
    state.focusIds = decoded.focus.filter((id) => id in WORD_BY_ID)
    state.srs = decoded.srs
    state.stampDays = decoded.stampDays
    state.totalSolved = decoded.totalSolved
    state.roundsDone = decoded.roundsDone
    state.modeProgress = { blend: 0, magic: 0, spell: 0, read: 0 }
    state.modeCheckpoints = {}
    announcedResume.clear()
    showToast('进度已从备份码成功恢复！')
    return true
  }

  function resetAllProgress(): void {
    const fresh = defaultState()
    Object.assign(state, fresh)
    announcedResume.clear()
    screen.unlockedBadge = null
    screen.pendingBadges = []
    showToast('已重置本机学习进度')
  }

  return {
    state,
    screen,
    masteredSet,
    focusSet,
    dueWordIds,
    trickyWordIds,
    graduationSuggestions,
    srsSummary,
    streakDays,
    phonicsDiagnostics,
    weakestSkill,
    stageBadges,
    masterBadgeUnlocked,
    practicedWordCount,
    showToast,
    ensureTodayQuest,
    recordOutcome,
    recordRoundFinished,
    getModeCheckpoint,
    saveModeCheckpoint,
    clearModeCheckpoint,
    announceCheckpointRestored,
    dismissBadgeModal,
    dismissStampModal,
    toggleStage,
    applyStagePreset,
    focusSkillPractice,
    toggleMastered,
    setStageMastered,
    toggleFocus,
    exportBackupCode,
    importBackupCode,
    resetAllProgress,
  }
}

export type AppSession = ReturnType<typeof createAppSession>
