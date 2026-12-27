import { describe, expect, it } from 'vitest'
import { compareSemver } from './appVersion'
import {
  classifyRecorderError,
  detectAppleWebKit,
  pickPreferredAudioMimeType,
} from './audioRecorder'
import { advanceDailyQuest, computeStreakDays, createDailyQuest } from './dailyQuest'
import { computePhonicsDiagnostics, findWeakestSkill } from './phonicsStats'
import { buildBlendRound, buildMagicRound, buildReadRound, buildSpellRound } from './problems'
import { decodeBackup, encodeBackup } from './progressBackup'
import { AWAY_RESET_MS, tickRestClock } from './restReminder'
import {
  makeRoundSignature,
  restoreBlendCheckpoint,
  restoreMagicCheckpoint,
  restoreReadCheckpoint,
  restoreSpellCheckpoint,
  serializeBlendCheckpoint,
  serializeMagicCheckpoint,
  serializeReadCheckpoint,
  serializeSpellCheckpoint,
} from './roundCheckpoint'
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
    q = advanceDailyQuest(q, { mode: 'spell', wasDue: true }).next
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

  it('negotiates audio/mp4 first on iOS Safari / Apple WebKit and classifies recorder permission errors', () => {
    const iosUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
    const chromeUa =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'

    expect(detectAppleWebKit(iosUa)).toBe(true)
    expect(detectAppleWebKit(chromeUa)).toBe(false)

    // Both webm and mp4 supported -> iOS picks mp4, Chrome picks webm
    const bothSupported = (m: string) => m === 'audio/mp4' || m === 'audio/webm;codecs=opus'
    expect(pickPreferredAudioMimeType(bothSupported, iosUa)).toBe('audio/mp4')
    expect(pickPreferredAudioMimeType(bothSupported, chromeUa)).toBe('audio/webm;codecs=opus')
    expect(pickPreferredAudioMimeType(() => false, iosUa)).toBe('')

    expect(classifyRecorderError(null, { isSecureContext: false })).toContain('HTTPS')
    expect(
      classifyRecorderError({ name: 'NotAllowedError' }, { isStandaloneIos: true }),
    ).toContain('系统设置')
    expect(
      classifyRecorderError({ name: 'NotAllowedError' }, { isStandaloneIos: false }),
    ).toContain('未开启麦克风权限')
    expect(classifyRecorderError({ name: 'NotFoundError' })).toContain('未检测到麦克风')
    expect(classifyRecorderError({ name: 'NotReadableError' })).toContain('占用')
  })

  it('serializes and restores mid-round checkpoints across all 4 modes and rejects mismatched signatures', () => {
    const stages = [1, 2, 3, 4, 5, 6, 7] as const
    const sig = makeRoundSignature(stages, 5, false)
    const opts = {
      activeStages: [...stages],
      masteredIds: new Set<string>(),
      focusIds: [],
      dueIds: [],
      count: 5,
      includeExtra: false,
    }

    const blend = buildBlendRound(opts)
    const blendCp = serializeBlendCheckpoint(sig, 2, blend)
    const blendRestored = restoreBlendCheckpoint(blendCp, sig)
    expect(blendRestored?.index).toBe(2)
    expect(blendRestored?.problems.map((p) => p.word.id)).toEqual(blend.map((p) => p.word.id))
    expect(restoreBlendCheckpoint(blendCp, makeRoundSignature(stages, 10, false))).toBeNull()

    const magic = buildMagicRound(opts)
    const magicCp = serializeMagicCheckpoint(sig, 3, 1, magic)
    const magicRestored = restoreMagicCheckpoint(magicCp, sig)
    expect(magicRestored?.index).toBe(3)
    expect(magicRestored?.misses).toBe(1)
    expect(magicRestored?.problems[3]?.pair.id).toBe(magic[3]?.pair.id)
    expect(magicRestored?.problems[3]?.promptMode).toBe(magic[3]?.promptMode)

    const spell = buildSpellRound(opts)
    const spellCp = serializeSpellCheckpoint(sig, 2, 2, spell)
    const spellRestored = restoreSpellCheckpoint(spellCp, sig, stages, false)
    expect(spellRestored?.index).toBe(2)
    expect(spellRestored?.misses).toBe(2)
    expect(spellRestored?.problems.map((p) => `${p.kind}:${p.word.id}`)).toEqual(
      spell.map((p) => `${p.kind}:${p.word.id}`),
    )

    const read = buildReadRound(opts)
    const readCp = serializeReadCheckpoint(sig, 1, 1, read)
    const readRestored = restoreReadCheckpoint(readCp, sig)
    expect(readRestored?.index).toBe(1)
    expect(readRestored?.reviewCount).toBe(1)
    expect(readRestored?.problems.map((p) => p.word.id)).toEqual(read.map((p) => p.word.id))
  })
})
