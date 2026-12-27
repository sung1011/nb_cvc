import { MAGIC_PAIRS, WORD_BY_ID, type StageId } from '../data/wordBank'
import type { PlayKind } from './playKind'
import {
  createBuildProblemForWord,
  createVowelProblemForWord,
  type BlendProblem,
  type MagicProblem,
  type MagicPromptMode,
  type ReadProblem,
  type SpellProblem,
} from './problems'

export interface BlendCheckpoint {
  mode: 'blend'
  signature: string
  index: number
  wordIds: string[]
}

export interface MagicCheckpointItem {
  pairId: string
  promptMode: MagicPromptMode
  targetSide: 'cvc' | 'cvce'
  choices: ('cvc' | 'cvce')[]
}

export interface MagicCheckpoint {
  mode: 'magic'
  signature: string
  index: number
  misses: number
  items: MagicCheckpointItem[]
}

export interface SpellCheckpointItem {
  kind: 'vowel' | 'build'
  wordId: string
}

export interface SpellCheckpoint {
  mode: 'spell'
  signature: string
  index: number
  misses: number
  items: SpellCheckpointItem[]
}

export interface ReadCheckpoint {
  mode: 'read'
  signature: string
  index: number
  reviewCount: number
  wordIds: string[]
}

export type ModeCheckpoint =
  | BlendCheckpoint
  | MagicCheckpoint
  | SpellCheckpoint
  | ReadCheckpoint

export type CheckpointMap = Partial<Record<PlayKind, ModeCheckpoint>>

export function makeRoundSignature(
  activeStages: readonly StageId[],
  roundSize: 5 | 10,
  includeExtraWords: boolean,
): string {
  return `${activeStages.join(',')}|${roundSize}|${includeExtraWords ? 'all' : 'core'}`
}

export function serializeBlendCheckpoint(
  signature: string,
  index: number,
  problems: readonly BlendProblem[],
): BlendCheckpoint {
  return {
    mode: 'blend',
    signature,
    index,
    wordIds: problems.map((p) => p.word.id),
  }
}

export function restoreBlendCheckpoint(
  cp: ModeCheckpoint | undefined,
  signature: string,
): { problems: BlendProblem[]; index: number } | null {
  if (!cp || cp.mode !== 'blend' || cp.signature !== signature) return null
  if (!Array.isArray(cp.wordIds) || cp.wordIds.length === 0) return null
  if (typeof cp.index !== 'number' || cp.index <= 0 || cp.index >= cp.wordIds.length) return null
  const problems: BlendProblem[] = []
  for (let i = 0; i < cp.wordIds.length; i += 1) {
    const w = WORD_BY_ID[cp.wordIds[i]!]
    if (!w) return null
    problems.push({ id: `blend-${w.id}-${i}`, word: w })
  }
  return { problems, index: cp.index }
}

export function serializeMagicCheckpoint(
  signature: string,
  index: number,
  misses: number,
  problems: readonly MagicProblem[],
): MagicCheckpoint {
  return {
    mode: 'magic',
    signature,
    index,
    misses,
    items: problems.map((p) => ({
      pairId: p.pair.id,
      promptMode: p.promptMode,
      targetSide: p.targetSide,
      choices: [...p.choices],
    })),
  }
}

export function restoreMagicCheckpoint(
  cp: ModeCheckpoint | undefined,
  signature: string,
): { problems: MagicProblem[]; index: number; misses: number } | null {
  if (!cp || cp.mode !== 'magic' || cp.signature !== signature) return null
  if (!Array.isArray(cp.items) || cp.items.length === 0) return null
  if (typeof cp.index !== 'number' || cp.index <= 0 || cp.index >= cp.items.length) return null
  const pairMap = new Map(MAGIC_PAIRS.map((p) => [p.id, p]))
  const problems: MagicProblem[] = []
  for (let i = 0; i < cp.items.length; i += 1) {
    const it = cp.items[i]!
    const pair = pairMap.get(it.pairId)
    if (!pair) return null
    problems.push({
      id: `magic-${pair.id}-${i}`,
      pair,
      promptMode: it.promptMode === 'listen' ? 'listen' : 'cast',
      targetSide: it.targetSide === 'cvc' ? 'cvc' : 'cvce',
      choices:
        Array.isArray(it.choices) && it.choices.length === 2
          ? [it.choices[0] === 'cvc' ? 'cvc' : 'cvce', it.choices[1] === 'cvc' ? 'cvc' : 'cvce']
          : ['cvc', 'cvce'],
    })
  }
  return { problems, index: cp.index, misses: Math.max(0, Number(cp.misses) || 0) }
}

export function serializeSpellCheckpoint(
  signature: string,
  index: number,
  misses: number,
  problems: readonly SpellProblem[],
): SpellCheckpoint {
  return {
    mode: 'spell',
    signature,
    index,
    misses,
    items: problems.map((p) => ({ kind: p.kind, wordId: p.word.id })),
  }
}

export function restoreSpellCheckpoint(
  cp: ModeCheckpoint | undefined,
  signature: string,
  activeStages: readonly StageId[],
  includeExtraWords: boolean,
): { problems: SpellProblem[]; index: number; misses: number } | null {
  if (!cp || cp.mode !== 'spell' || cp.signature !== signature) return null
  if (!Array.isArray(cp.items) || cp.items.length === 0) return null
  if (typeof cp.index !== 'number' || cp.index <= 0 || cp.index >= cp.items.length) return null
  const problems: SpellProblem[] = []
  for (let i = 0; i < cp.items.length; i += 1) {
    const it = cp.items[i]!
    const w = WORD_BY_ID[it.wordId]
    if (!w) return null
    if (it.kind === 'vowel' && w.kind === 'cvc') {
      problems.push({
        kind: 'vowel',
        ...createVowelProblemForWord(w, activeStages, i, includeExtraWords),
      })
    } else {
      problems.push({
        kind: 'build',
        ...createBuildProblemForWord(w, activeStages, i),
      })
    }
  }
  return { problems, index: cp.index, misses: Math.max(0, Number(cp.misses) || 0) }
}

export function serializeReadCheckpoint(
  signature: string,
  index: number,
  reviewCount: number,
  problems: readonly ReadProblem[],
): ReadCheckpoint {
  return {
    mode: 'read',
    signature,
    index,
    reviewCount,
    wordIds: problems.map((p) => p.word.id),
  }
}

export function restoreReadCheckpoint(
  cp: ModeCheckpoint | undefined,
  signature: string,
): { problems: ReadProblem[]; index: number; reviewCount: number } | null {
  if (!cp || cp.mode !== 'read' || cp.signature !== signature) return null
  if (!Array.isArray(cp.wordIds) || cp.wordIds.length === 0) return null
  if (typeof cp.index !== 'number' || cp.index <= 0 || cp.index >= cp.wordIds.length) return null
  const problems: ReadProblem[] = []
  for (let i = 0; i < cp.wordIds.length; i += 1) {
    const w = WORD_BY_ID[cp.wordIds[i]!]
    if (!w) return null
    problems.push({ id: `read-${w.id}-${i}`, word: w })
  }
  return {
    problems,
    index: cp.index,
    reviewCount: Math.max(0, Number(cp.reviewCount) || 0),
  }
}
