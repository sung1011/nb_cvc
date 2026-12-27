export interface SrsCard {
  /** Leitner box 1..6 (intervals: 1, 2, 4, 7, 15, 30 days) */
  box: number
  /** Local YYYY-MM-DD when next due */
  dueDate: string
  /** Last local YYYY-MM-DD reviewed */
  lastReviewed: string
  /** Total correct count */
  correct: number
  /** Consecutive correct streak */
  streak: number
  /** Recent miss count */
  misses: number
}

export type SrsDeck = Record<string, SrsCard>

export const LEITNER_INTERVALS = [1, 2, 4, 7, 15, 30] as const

export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) + days)
  return formatLocalDate(dt)
}

export function recordSrsAnswer(
  deck: SrsDeck,
  wordId: string,
  correct: boolean,
  today: string = formatLocalDate(),
): { nextDeck: SrsDeck; promotedToDays: number | null } {
  const prev = deck[wordId]
  let promotedToDays: number | null = null

  if (correct) {
    if (!prev) {
      const interval = LEITNER_INTERVALS[0]
      const card: SrsCard = {
        box: 1,
        dueDate: addDays(today, interval),
        lastReviewed: today,
        correct: 1,
        streak: 1,
        misses: 0,
      }
      return { nextDeck: { ...deck, [wordId]: card }, promotedToDays: null }
    }
    const isDueOrOverdue = prev.dueDate <= today
    const alreadyReviewedToday = prev.lastReviewed === today
    let nextBox = prev.box
    let nextDue = prev.dueDate
    if (isDueOrOverdue && !alreadyReviewedToday) {
      nextBox = Math.min(LEITNER_INTERVALS.length, prev.box + 1)
      const interval = LEITNER_INTERVALS[nextBox - 1] ?? 30
      nextDue = addDays(today, interval)
      promotedToDays = interval
    } else if (prev.dueDate <= today) {
      // Answered right after missing earlier today: schedule tomorrow
      nextBox = Math.max(1, prev.box)
      const interval = LEITNER_INTERVALS[nextBox - 1] ?? 1
      nextDue = addDays(today, interval)
    }
    const card: SrsCard = {
      box: nextBox,
      dueDate: nextDue,
      lastReviewed: today,
      correct: prev.correct + 1,
      streak: prev.streak + 1,
      misses: prev.misses,
    }
    return { nextDeck: { ...deck, [wordId]: card }, promotedToDays }
  }

  // Miss: bring back to Box 1 due today for gentle re-practice
  const card: SrsCard = {
    box: 1,
    dueDate: today,
    lastReviewed: today,
    correct: prev?.correct ?? 0,
    streak: 0,
    misses: (prev?.misses ?? 0) + 1,
  }
  return { nextDeck: { ...deck, [wordId]: card }, promotedToDays: null }
}

export function getDueWordIds(
  deck: SrsDeck,
  masteredIds: ReadonlySet<string>,
  today: string = formatLocalDate(),
): string[] {
  return Object.entries(deck)
    .filter(([id, card]) => !masteredIds.has(id) && card.dueDate <= today)
    .sort((a, b) => a[1].dueDate.localeCompare(b[1].dueDate) || b[1].misses - a[1].misses)
    .map(([id]) => id)
}

export function getTrickyWordIds(
  deck: SrsDeck,
  masteredIds: ReadonlySet<string>,
  limit = 10,
): string[] {
  return Object.entries(deck)
    .filter(([id, card]) => !masteredIds.has(id) && card.misses > 0)
    .sort((a, b) => b[1].misses - a[1].misses || a[1].streak - b[1].streak)
    .slice(0, limit)
    .map(([id]) => id)
}

export function getGraduationSuggestions(
  deck: SrsDeck,
  masteredIds: ReadonlySet<string>,
): string[] {
  return Object.entries(deck)
    .filter(([id, card]) => !masteredIds.has(id) && (card.box >= 4 || card.streak >= 4))
    .map(([id]) => id)
}

export interface SrsSummary {
  dueToday: number
  learning: number
  strong: number
  dueTomorrow: number
  dueIds: string[]
}

export function summarizeSrs(
  deck: SrsDeck,
  masteredIds: ReadonlySet<string>,
  today: string = formatLocalDate(),
): SrsSummary {
  const tomorrow = addDays(today, 1)
  const dueIds = getDueWordIds(deck, masteredIds, today)
  let learning = 0
  let strong = 0
  let dueTomorrow = 0

  for (const [id, card] of Object.entries(deck)) {
    if (masteredIds.has(id)) continue
    if (card.box >= 4) strong += 1
    else learning += 1
    if (card.dueDate === tomorrow) dueTomorrow += 1
  }

  return {
    dueToday: dueIds.length,
    learning,
    strong,
    dueTomorrow,
    dueIds,
  }
}
