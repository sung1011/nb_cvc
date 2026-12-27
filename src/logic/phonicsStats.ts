import { WORD_BY_ID, type StageId } from '../data/wordBank'
import type { PlayKind } from './playKind'
import type { SrsDeck } from './spacedReview'

export type PhonicsSkillId = 'short_a' | 'short_e' | 'short_i' | 'short_o' | 'short_u' | 'magic_e'
export type SkillStatus = 'untested' | 'weak' | 'growing' | 'strong'

export interface PhonicsSkillReport {
  id: PhonicsSkillId
  labelZh: string
  ipaHint: string
  stages: readonly StageId[]
  recommendedMode: PlayKind
  correct: number
  misses: number
  attempts: number
  accuracyPct: number | null
  status: SkillStatus
}

const SKILL_DEFS: readonly {
  id: PhonicsSkillId
  labelZh: string
  ipaHint: string
  stages: readonly StageId[]
  recommendedMode: PlayKind
}[] = [
  { id: 'short_a', labelZh: '短音 a', ipaHint: '/æ/', stages: [1], recommendedMode: 'spell' },
  { id: 'short_e', labelZh: '短音 e', ipaHint: '/ɛ/', stages: [5], recommendedMode: 'spell' },
  { id: 'short_i', labelZh: '短音 i', ipaHint: '/ɪ/', stages: [2], recommendedMode: 'spell' },
  { id: 'short_o', labelZh: '短音 o', ipaHint: '/ɑː/', stages: [3], recommendedMode: 'spell' },
  { id: 'short_u', labelZh: '短音 u', ipaHint: '/ʌ/', stages: [4], recommendedMode: 'spell' },
  { id: 'magic_e', labelZh: '魔法 E', ipaHint: 'a_e…u_e', stages: [6, 7], recommendedMode: 'magic' },
]

export function getSkillForWord(wordId: string): PhonicsSkillId | null {
  const entry = WORD_BY_ID[wordId]
  if (!entry) return null
  if (entry.kind === 'cvce') return 'magic_e'
  return `short_${entry.vowel}` as PhonicsSkillId
}

export function computePhonicsDiagnostics(srs: SrsDeck): PhonicsSkillReport[] {
  const counts: Record<PhonicsSkillId, { correct: number; misses: number }> = {
    short_a: { correct: 0, misses: 0 },
    short_e: { correct: 0, misses: 0 },
    short_i: { correct: 0, misses: 0 },
    short_o: { correct: 0, misses: 0 },
    short_u: { correct: 0, misses: 0 },
    magic_e: { correct: 0, misses: 0 },
  }

  for (const [wordId, card] of Object.entries(srs)) {
    const skill = getSkillForWord(wordId)
    if (!skill) continue
    counts[skill].correct += Math.max(0, card.correct)
    counts[skill].misses += Math.max(0, card.misses)
  }

  return SKILL_DEFS.map((def) => {
    const { correct, misses } = counts[def.id]
    const attempts = correct + misses
    const accuracyPct = attempts > 0 ? Math.round((correct / attempts) * 100) : null
    let status: SkillStatus = 'untested'
    if (attempts > 0 && accuracyPct !== null) {
      if (attempts >= 2 && accuracyPct < 75) status = 'weak'
      else if (accuracyPct < 90) status = 'growing'
      else status = 'strong'
    }
    return {
      ...def,
      correct,
      misses,
      attempts,
      accuracyPct,
      status,
    }
  })
}

export function findWeakestSkill(
  reports: readonly PhonicsSkillReport[],
): PhonicsSkillReport | null {
  const candidates = reports.filter(
    (r) => r.attempts >= 1 && r.accuracyPct !== null && (r.misses > 0 || r.accuracyPct < 90),
  )
  if (candidates.length === 0) return null
  return [...candidates].sort((a, b) => {
    const accDiff = (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100)
    if (accDiff !== 0) return accDiff
    return b.misses - a.misses
  })[0]!
}
