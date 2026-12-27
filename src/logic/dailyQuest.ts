import type { PlayKind } from './playKind'
import { addDays, formatLocalDate } from './spacedReview'

export type QuestType = 'review' | 'magic' | 'read' | 'correct'

export interface DailyQuestItem {
  id: string
  type: QuestType
  icon: string
  label: string
  target: number
  progress: number
  recommendedMode: PlayKind
}

export interface DailyQuestState {
  date: string
  items: DailyQuestItem[]
  stamped: boolean
}

export function createDailyQuest(
  today: string,
  dueCount: number,
  magicEnabled: boolean,
): DailyQuestState {
  const q1: DailyQuestItem =
    dueCount > 0
      ? {
          id: 'q-review',
          type: 'review',
          icon: '🔁',
          label: `复习到期词`,
          target: Math.min(3, dueCount),
          progress: 0,
          recommendedMode: 'vowel',
        }
      : {
          id: 'q-correct',
          type: 'correct',
          icon: '⭐',
          label: '答对拼读题',
          target: 5,
          progress: 0,
          recommendedMode: 'blend',
        }

  const q2: DailyQuestItem = magicEnabled
    ? {
        id: 'q-magic',
        type: 'magic',
        icon: '🪄',
        label: '魔法 E 变身',
        target: 3,
        progress: 0,
        recommendedMode: 'magic',
      }
    : {
        id: 'q-build',
        type: 'correct',
        icon: '🧩',
        label: '磁贴拼新词',
        target: 3,
        progress: 0,
        recommendedMode: 'build',
      }

  const q3: DailyQuestItem = {
    id: 'q-read',
    type: 'read',
    icon: '🃏',
    label: '自主开口读',
    target: 2,
    progress: 0,
    recommendedMode: 'read',
  }

  return {
    date: today,
    items: [q1, q2, q3],
    stamped: false,
  }
}

export function advanceDailyQuest(
  state: DailyQuestState,
  event: { mode: PlayKind; wasDue: boolean },
): { next: DailyQuestState; justCompletedAll: boolean } {
  let changed = false
  const items = state.items.map((item) => {
    if (item.progress >= item.target) return item
    let hit = false
    if (item.type === 'review' && event.wasDue) hit = true
    else if (item.type === 'magic' && event.mode === 'magic') hit = true
    else if (item.type === 'read' && event.mode === 'read') hit = true
    else if (item.type === 'correct') {
      if (item.recommendedMode === 'build') hit = event.mode === 'build'
      else hit = true
    }
    if (!hit) return item
    changed = true
    return { ...item, progress: Math.min(item.target, item.progress + 1) }
  })

  if (!changed) return { next: state, justCompletedAll: false }

  const allDone = items.every((i) => i.progress >= i.target)
  const justCompletedAll = allDone && !state.stamped
  return {
    next: {
      ...state,
      items,
      stamped: state.stamped || allDone,
    },
    justCompletedAll,
  }
}

export function computeStreakDays(
  stampDays: readonly string[],
  today: string = formatLocalDate(),
): number {
  const set = new Set(stampDays)
  let streak = 0
  let cursor = set.has(today) ? today : addDays(today, -1)
  while (set.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function getRecentCalendarDays(
  days = 14,
  today: string = formatLocalDate(),
): string[] {
  const list: string[] = []
  for (let i = days - 1; i >= 0; i -= 1) {
    list.push(addDays(today, -i))
  }
  return list
}
