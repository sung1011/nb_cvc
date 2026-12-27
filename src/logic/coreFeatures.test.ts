import { describe, expect, it } from 'vitest'
import { compareSemver } from './appVersion'
import { advanceDailyQuest, computeStreakDays, createDailyQuest } from './dailyQuest'
import { computePhonicsDiagnostics, findWeakestSkill } from './phonicsStats'
import { decodeBackup, encodeBackup } from './progressBackup'
import { AWAY_RESET_MS, tickRestClock } from './restReminder'
import {
  addDays,
  getDueWordIds,
  recordSrsAnswer,
  summarizeSrs,
  type SrsDeck,
} from './spacedReview'

describe('SRS spaced review, daily quests, rest reminder, backup, and semver', () => {
  it('promotes Leitner boxes on due days, avoids same-day double promotion, and resets on miss', () => {
    let deck: SrsDeck = {}
    const d1 = '2026-12-26'
    const r1 = recordSrsAnswer(deck, 'hop', true, d1)
    deck = r1.nextDeck
    expect(deck.hop?.box).toBe(1)
    expect(deck.hop?.dueDate).toBe(addDays(d1, 1))

    // Same day again: no double promotion
    const rSame = recordSrsAnswer(deck, 'hop', true, d1)
    deck = rSame.nextDeck
    expect(deck.hop?.box).toBe(1)

    // Next day due: promotes to Box 2 (2 days)
    const d2 = addDays(d1, 1)
    expect(getDueWordIds(deck, new Set(), d2)).toContain('hop')
    const r2 = recordSrsAnswer(deck, 'hop', true, d2)
    deck = r2.nextDeck
    expect(deck.hop?.box).toBe(2)
    expect(r2.promotedToDays).toBe(2)

    // Miss resets to Box 1 due today
    const rMiss = recordSrsAnswer(deck, 'hop', false, d2)
    deck = rMiss.nextDeck
    expect(deck.hop?.box).toBe(1)
    expect(deck.hop?.dueDate).toBe(d2)
    expect(summarizeSrs(deck, new Set(), d2).dueToday).toBe(1)
  })

  it('tracks daily quest progress and streak days accurately', () => {
    let q = createDailyQuest('2026-12-26', 1, true)
    expect(q.items).toHaveLength(3)

    // Complete review (1), magic (3), read (2)
    q = advanceDailyQuest(q, { mode: 'vowel', wasDue: true }).next
    for (let i = 0; i < 3; i += 1) q = advanceDailyQuest(q, { mode: 'magic', wasDue: false }).next
    q = advanceDailyQuest(q, { mode: 'read', wasDue: false }).next
    const fin = advanceDailyQuest(q, { mode: 'read', wasDue: false })
    expect(fin.justCompletedAll).toBe(true)
    expect(fin.next.stamped).toBe(true)

    expect(
      computeStreakDays(['2026-12-24', '2026-12-25', '2026-12-26'], '2026-12-26'),
    ).toBe(3)
  })

  it('accumulates active screen time only and resets after 5m away', () => {
    const t0 = 1_000_000
    let clock = { accumulatedSec: 0, lastTickAt: t0 }
    // Paused in settings -> no accumulation
    clock = tickRestClock(clock, t0 + 5000, false, 10).next
    expect(clock.accumulatedSec).toBe(0)

    // Active 5s -> +5s
    clock = tickRestClock(clock, t0 + 10000, true, 10).next
    expect(clock.accumulatedSec).toBe(5)

    // Away >= 5 minutes -> reset to 0
    clock = tickRestClock(clock, t0 + 10000 + AWAY_RESET_MS + 1000, true, 10).next
    expect(clock.accumulatedSec).toBe(0)
  })

  it('round-trips YQP1 backup codes and rejects malformed strings', () => {
    const code = encodeBackup({
      v: 1,
      stages: [6, 7],
      roundSize: 10,
      showColorCode: true,
      showIpa: false,
      showZh: true,
      showPictures: true,
      slowDefault: true,
      restLimit: 15,
      mastered: ['hop', 'hope'],
      focus: ['cap'],
      srs: {},
      stampDays: ['2026-12-26'],
      totalSolved: 25,
      roundsDone: 4,
    })
    expect(code.startsWith('YQP1:')).toBe(true)
    const parsed = decodeBackup(code)
    expect(parsed?.stages).toEqual([6, 7])
    expect(parsed?.mastered).toEqual(['hop', 'hope'])
    expect(parsed?.roundSize).toBe(10)
    expect(decodeBackup('INVALID:123')).toBeNull()
  })

  it('compares semver cleanly', () => {
    expect(compareSemver('0.2.0', '0.1.0')).toBeGreaterThan(0)
    expect(compareSemver('0.1.0', '0.1.0')).toBe(0)
    expect(compareSemver('0.1.0', '0.1.1')).toBeLessThan(0)
  })

  it('computes per-vowel and Magic E accuracy diagnostics and flags the weakest skill', () => {
    const deck: SrsDeck = {
      cat: { box: 2, dueDate: '2026-12-28', lastReviewed: '2026-12-27', correct: 5, streak: 5, misses: 0 },
      pet: { box: 1, dueDate: '2026-12-27', lastReviewed: '2026-12-27', correct: 1, streak: 0, misses: 3 },
      hope: { box: 1, dueDate: '2026-12-27', lastReviewed: '2026-12-27', correct: 3, streak: 1, misses: 1 },
    }
    const reports = computePhonicsDiagnostics(deck)
    const shortA = reports.find((r) => r.id === 'short_a')
    const shortE = reports.find((r) => r.id === 'short_e')
    const magicE = reports.find((r) => r.id === 'magic_e')
    expect(shortA?.accuracyPct).toBe(100)
    expect(shortA?.status).toBe('strong')
    expect(shortE?.accuracyPct).toBe(25)
    expect(shortE?.status).toBe('weak')
    expect(magicE?.accuracyPct).toBe(75)
    expect(findWeakestSkill(reports)?.id).toBe('short_e')
  })
})
