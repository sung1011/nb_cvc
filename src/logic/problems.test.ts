import { describe, expect, it } from 'vitest'
import { WORD_BY_ID } from '../data/wordBank'
import {
  buildBlendRound,
  buildFamilyRound,
  buildMagicRound,
  buildReadRound,
  buildSpellRound,
  buildTileBuildRound,
  buildVowelRound,
  getWordFamilySiblings,
} from './problems'

function makeRng(seed = 42) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('all 6 phonics play mode generators', () => {
  it('buildBlendRound respects active stages, focus words, and round size', () => {
    const round = buildBlendRound({
      activeStages: [1],
      masteredIds: new Set(),
      focusIds: ['cat', 'cap'],
      dueIds: ['hat'],
      count: 5,
      rng: makeRng(1),
    })
    expect(round).toHaveLength(5)
    expect(round.every((p) => p.word.stage === 1)).toBe(true)
    const ids = round.map((p) => p.word.id)
    expect(new Set(ids).size).toBe(5)
    expect(ids).toContain('hat')
  })

  it('buildMagicRound alternates cast/listen and gracefully falls back when only short stages active', () => {
    const round = buildMagicRound({
      activeStages: [1, 2],
      masteredIds: new Set(),
      focusIds: ['hope'],
      dueIds: [],
      count: 6,
      rng: makeRng(2),
    })
    expect(round).toHaveLength(6)
    expect(round[0]?.promptMode).toBe('cast')
    expect(round[1]?.promptMode).toBe('listen')
    expect(round.some((p) => p.pair.cvce.id === 'hope')).toBe(true)
  })

  it('buildVowelRound always includes target vowel and canonical ordering', () => {
    const round = buildVowelRound({
      activeStages: [1, 2, 3, 4, 5],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 10,
      rng: makeRng(3),
    })
    expect(round).toHaveLength(10)
    for (const p of round) {
      expect(p.word.kind).toBe('cvc')
      expect(p.choices).toContain(p.word.vowel)
      expect(p.choices.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('buildTileBuildRound includes all required slots plus phonics distractors', () => {
    const round = buildTileBuildRound({
      activeStages: [6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 5,
      rng: makeRng(4),
    })
    expect(round).toHaveLength(5)
    for (const p of round) {
      expect(p.slots.length).toBe(4)
      expect(p.tray.length).toBeGreaterThan(p.slots.length)
      for (const ch of p.slots) {
        expect(p.tray.some((t) => t.letter === ch)).toBe(true)
      }
    }
  })

  it('buildFamilyRound creates both wheel and two-house sort problems', () => {
    const round = buildFamilyRound({
      activeStages: [1, 2, 3, 6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 5,
      rng: makeRng(5),
    })
    expect(round).toHaveLength(5)
    expect(round.some((p) => p.kind === 'wheel')).toBe(true)
    expect(round.some((p) => p.kind === 'sort')).toBe(true)
    for (const p of round) {
      if (p.kind === 'wheel') {
        expect(p.familyWords[p.startIndex]?.id).not.toBe(p.target.id)
      } else {
        expect(p.bubbles.length).toBe(4)
      }
    }
  })

  it('buildReadRound produces unique decode flashcards', () => {
    const round = buildReadRound({
      activeStages: [1, 2, 3, 4, 5, 6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 10,
      rng: makeRng(6),
    })
    expect(round).toHaveLength(10)
    expect(new Set(round.map((p) => p.word.id)).size).toBe(10)
  })

  it('respects includeExtra: false across generators and attaches word-specific phonemes to BuilderTile', () => {
    const blendCore = buildBlendRound({
      activeStages: [1, 2, 3, 4, 5, 6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 20,
      includeExtra: false,
      rng: makeRng(11),
    })
    expect(blendCore.every((p) => p.word.tier === 'core')).toBe(true)

    const magicCore = buildMagicRound({
      activeStages: [6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 10,
      includeExtra: false,
      rng: makeRng(12),
    })
    expect(magicCore.every((p) => p.pair.cvc.tier === 'core' && p.pair.cvce.tier === 'core')).toBe(true)

    // Verify context-aware phonemes on required BuilderTile entries (hope -> o_long, nose -> z, huge -> g_soft/u_long_ju)
    const buildRound = buildTileBuildRound({
      activeStages: [7],
      masteredIds: new Set(),
      focusIds: ['hope', 'nose', 'huge', 'pete'],
      dueIds: [],
      count: 10,
      includeExtra: false,
      rng: makeRng(13),
    })
    const hopeProb = buildRound.find((p) => p.word.id === 'hope')
    expect(hopeProb).toBeDefined()
    const hopeO = hopeProb!.tray.find((t) => t.id.startsWith('req-') && t.letter === 'o')
    expect(hopeO?.phoneme).toBe('o_long')

    const noseProb = buildRound.find((p) => p.word.id === 'nose')
    if (noseProb) {
      const noseS = noseProb.tray.find((t) => t.id.startsWith('req-') && t.letter === 's')
      expect(noseS?.phoneme).toBe('z')
    }

    const hugeProb = buildRound.find((p) => p.word.id === 'huge')
    if (hugeProb) {
      const hugeG = hugeProb.tray.find((t) => t.id.startsWith('req-') && t.letter === 'g')
      const hugeU = hugeProb.tray.find((t) => t.id.startsWith('req-') && t.letter === 'u')
      expect(hugeG?.phoneme).toBe('g_soft')
      expect(hugeU?.phoneme).toBe('u_long_ju')
    }
  })

  it('buildSpellRound pairs vowel warm-up with full-word tile build and getWordFamilySiblings returns rhyming words', () => {
    const round = buildSpellRound({
      activeStages: [1, 2, 3, 4, 5, 6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 5,
      includeExtra: false,
      rng: makeRng(21),
    })
    expect(round).toHaveLength(5)
    expect(round.slice(0, 2).every((p) => p.kind === 'vowel')).toBe(true)
    expect(round.slice(2).every((p) => p.kind === 'build')).toBe(true)
    expect(new Set(round.map((p) => p.word.id)).size).toBe(5)

    // Magic-E-only stages run 100% tile-build cards
    const magicSpell = buildSpellRound({
      activeStages: [6, 7],
      masteredIds: new Set(),
      focusIds: [],
      dueIds: [],
      count: 5,
      includeExtra: false,
      rng: makeRng(22),
    })
    expect(magicSpell).toHaveLength(5)
    expect(magicSpell.every((p) => p.kind === 'build')).toBe(true)

    const catSiblings = getWordFamilySiblings(WORD_BY_ID.cat!, false, 3)
    expect(catSiblings.length).toBeGreaterThanOrEqual(2)
    expect(catSiblings.every((w) => w.rime === '-at' && w.id !== 'cat' && w.tier === 'core')).toBe(true)
  })
})
