import {
  SHORT_VOWEL_KEY,
  VOWEL_LETTERS,
  type PhonemeKey,
  type VowelLetter,
} from '../data/phonemes'
import {
  MAGIC_PAIRS,
  VOWEL_MINIMAL_SETS,
  WORD_BANK,
  WORD_BY_ID,
  getWordsForStages,
  type MagicPair,
  type StageId,
  type WordEntry,
} from '../data/wordBank'

export interface SelectionContext {
  activeStages: readonly StageId[]
  masteredIds: ReadonlySet<string>
  focusIds: readonly string[]
  dueIds: readonly string[]
  count: number
  /** Whether optional extension ('extra') words are included; defaults to true when omitted */
  includeExtra?: boolean
  rng?: () => number
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr
}

/**
 * Pick `count` unique words balancing:
 * - pinned focus words (high priority)
 * - SRS due words (up to ~40% of round, e.g. 2/5 or 4/10)
 * - unmastered active-stage words
 * - graceful fallback to mastered words when the entire active range is mastered
 */
export function selectRoundWords(
  candidates: readonly WordEntry[],
  ctx: SelectionContext,
): WordEntry[] {
  const rng = ctx.rng ?? Math.random
  const includeExtra = ctx.includeExtra !== false
  const fallbackBank = includeExtra ? WORD_BANK : WORD_BANK.filter((w) => w.tier === 'core')
  const pool = candidates.length > 0 ? candidates : fallbackBank
  const poolById = new Map(pool.map((w) => [w.id, w]))
  const unmastered = pool.filter((w) => !ctx.masteredIds.has(w.id))
  const workingPool = unmastered.length >= Math.min(ctx.count, 3) ? unmastered : pool

  const picked: WordEntry[] = []
  const seen = new Set<string>()
  const addWord = (w: WordEntry | undefined) => {
    if (!w || seen.has(w.id)) return
    seen.add(w.id)
    picked.push(w)
  }

  // 1. Focus words first (up to half of round)
  const focusQuota = Math.max(1, Math.floor(ctx.count * 0.5))
  for (const id of shuffle(ctx.focusIds, rng)) {
    if (picked.length >= focusQuota) break
    const w = poolById.get(id)
    if (w && !ctx.masteredIds.has(w.id)) addWord(w)
  }

  // 2. Due SRS words (up to 40% of round)
  const dueQuota = Math.max(1, Math.floor(ctx.count * 0.4))
  let dueAdded = 0
  for (const id of ctx.dueIds) {
    if (picked.length >= ctx.count || dueAdded >= dueQuota) break
    const w = poolById.get(id)
    if (w && !ctx.masteredIds.has(w.id) && !seen.has(w.id)) {
      addWord(w)
      dueAdded += 1
    }
  }

  // 3. Remaining from working pool (prefer vowel variety)
  for (const w of shuffle(workingPool, rng)) {
    if (picked.length >= ctx.count) break
    addWord(w)
  }

  // 4. Final fallback if pool is smaller than count
  if (picked.length < ctx.count) {
    for (const w of shuffle(pool, rng)) {
      if (picked.length >= ctx.count) break
      addWord(w)
    }
  }

  return shuffle(picked, rng)
}

// ======================= 1. Blend Rail =======================
export interface BlendProblem {
  id: string
  word: WordEntry
}

export function buildBlendRound(ctx: SelectionContext): BlendProblem[] {
  const pool = getWordsForStages(ctx.activeStages, ctx.includeExtra !== false)
  return selectRoundWords(pool, ctx).map((word, idx) => ({
    id: `blend-${word.id}-${idx}`,
    word,
  }))
}

// ======================= 2. Magic E Workshop =======================
export type MagicPromptMode = 'cast' | 'listen'

export interface MagicProblem {
  id: string
  pair: MagicPair
  promptMode: MagicPromptMode
  /** In 'listen' mode, whether target spoken word is the cvc or cvce side */
  targetSide: 'cvc' | 'cvce'
  /** Order of two choice cards in 'listen' mode */
  choices: readonly ('cvc' | 'cvce')[]
}

export function buildMagicRound(ctx: SelectionContext): MagicProblem[] {
  const rng = ctx.rng ?? Math.random
  const includeExtra = ctx.includeExtra !== false
  const tierPairs = includeExtra
    ? MAGIC_PAIRS
    : MAGIC_PAIRS.filter((p) => p.cvc.tier === 'core' && p.cvce.tier === 'core')
  const stageSet = new Set(ctx.activeStages)
  const stageFiltered = tierPairs.filter((p) => stageSet.has(p.stage))
  const available = stageFiltered.length > 0 ? stageFiltered : tierPairs

  // Prioritize unmastered / due / focus pairs
  const scored = shuffle(available, rng).sort((a, b) => {
    const score = (p: MagicPair) => {
      let s = 0
      if (ctx.focusIds.includes(p.cvce.id) || ctx.focusIds.includes(p.cvc.id)) s += 4
      if (ctx.dueIds.includes(p.cvce.id) || ctx.dueIds.includes(p.cvc.id)) s += 3
      if (!ctx.masteredIds.has(p.cvce.id)) s += 2
      return s
    }
    return score(b) - score(a)
  })

  const chosen = scored.slice(0, Math.min(ctx.count, scored.length))
  return chosen.map((pair, idx) => {
    // Alternate cast-magic-e and listen-distinguish (start with cast so the signature hop->hope magic shines first!)
    const promptMode: MagicPromptMode = idx % 2 === 0 ? 'cast' : 'listen'
    const targetSide: 'cvc' | 'cvce' =
      promptMode === 'cast' ? 'cvce' : rng() < 0.55 ? 'cvce' : 'cvc'
    const choices: readonly ('cvc' | 'cvce')[] =
      rng() < 0.5 ? ['cvc', 'cvce'] : ['cvce', 'cvc']
    return {
      id: `magic-${pair.id}-${idx}`,
      pair,
      promptMode,
      targetSide,
      choices,
    }
  })
}

// ======================= 3. Vowel Ears =======================
export interface VowelProblem {
  id: string
  word: WordEntry
  choices: readonly VowelLetter[]
  /** Optional contrasting minimal-pair words to show after solving */
  neighbors: readonly WordEntry[]
}

const CONFUSABLE_VOWELS: Record<VowelLetter, readonly VowelLetter[]> = {
  a: ['e', 'u', 'i', 'o'],
  e: ['a', 'i', 'u', 'o'],
  i: ['e', 'a', 'u', 'o'],
  o: ['u', 'a', 'e', 'i'],
  u: ['o', 'a', 'e', 'i'],
}

export function buildVowelRound(ctx: SelectionContext): VowelProblem[] {
  const includeExtra = ctx.includeExtra !== false
  const stageWords = getWordsForStages(ctx.activeStages, includeExtra).filter((w) => w.kind === 'cvc')
  const fallbackCvc = WORD_BANK.filter((w) => w.kind === 'cvc' && (includeExtra || w.tier === 'core'))
  const cvcPool = stageWords.length >= 3 ? stageWords : fallbackCvc

  // Build map from word id -> minimal pair neighbors
  const neighborMap = new Map<string, WordEntry[]>()
  for (const group of VOWEL_MINIMAL_SETS) {
    const entries = group.map((id) => WORD_BY_ID[id]).filter((w): w is WordEntry => Boolean(w))
    for (const w of entries) {
      neighborMap.set(
        w.id,
        entries.filter((other) => other.id !== w.id),
      )
    }
  }

  // Determine how many vowel choices to offer (3 when <=2 vowels active, 4-5 when more active)
  const activeVowels = new Set(cvcPool.map((w) => w.vowel))
  const choiceCount = activeVowels.size <= 2 ? 3 : activeVowels.size === 3 ? 4 : 5

  return selectRoundWords(cvcPool, ctx).map((word, idx) => {
    const chosen = new Set<VowelLetter>([word.vowel])
    // Prefer vowels that form real minimal-pair words with this frame!
    const neighbors = neighborMap.get(word.id) ?? []
    for (const n of neighbors) {
      if (chosen.size < choiceCount) chosen.add(n.vowel)
    }
    for (const v of CONFUSABLE_VOWELS[word.vowel]) {
      if (chosen.size < choiceCount) chosen.add(v)
    }
    for (const v of VOWEL_LETTERS) {
      if (chosen.size < choiceCount) chosen.add(v)
    }
    // Keep canonical a-e-i-o-u button order so muscle memory stays predictable for kids
    const ordered = VOWEL_LETTERS.filter((v) => chosen.has(v))
    return {
      id: `vowel-${word.id}-${idx}`,
      word,
      choices: ordered,
      neighbors,
    }
  })
}

// ======================= 4. Tile Builder =======================
export interface BuilderTile {
  id: string
  letter: string
  isVowel: boolean
  isSilentE: boolean
  /** Exact target-word phoneme for required tiles (e.g. o_long in hope, z in nose), or default sound for distractors */
  phoneme: PhonemeKey | null
}

export interface BuildProblem {
  id: string
  word: WordEntry
  /** Expected lowercase letters per slot */
  slots: readonly string[]
  /** Shuffled letter tray including 2-3 smart phonics distractors */
  tray: readonly BuilderTile[]
}

const CONFUSABLE_CONSONANTS: Record<string, readonly string[]> = {
  b: ['d', 'p', 'm'],
  d: ['b', 't', 'p'],
  p: ['b', 't', 'd'],
  t: ['d', 'p', 'k'],
  c: ['k', 'g', 's'],
  k: ['c', 'g', 't'],
  g: ['c', 'k', 'd'],
  m: ['n', 'w', 'b'],
  n: ['m', 'r', 'l'],
  f: ['v', 's', 'p'],
  v: ['f', 'w', 'b'],
  s: ['z', 'c', 'f'],
  z: ['s', 'x', 'v'],
  r: ['l', 'w', 'n'],
  l: ['r', 't', 'n'],
  h: ['n', 'm', 'w'],
  j: ['g', 'd', 'y'],
  w: ['v', 'm', 'r'],
  x: ['s', 'z', 'k'],
}

export function createVowelProblemForWord(
  word: WordEntry,
  activeStages: readonly StageId[],
  idx: number,
  includeExtra = true,
): VowelProblem {
  const stageWords = getWordsForStages(activeStages, includeExtra).filter((w) => w.kind === 'cvc')
  const fallbackCvc = WORD_BANK.filter(
    (w) => w.kind === 'cvc' && (includeExtra || w.tier === 'core'),
  )
  const cvcPool = stageWords.length >= 3 ? stageWords : fallbackCvc
  const activeVowels = new Set(cvcPool.map((w) => w.vowel))
  const choiceCount = activeVowels.size <= 2 ? 3 : activeVowels.size === 3 ? 4 : 5

  const neighbors: WordEntry[] = []
  for (const group of VOWEL_MINIMAL_SETS) {
    if (!group.includes(word.id)) continue
    for (const id of group) {
      if (id !== word.id && WORD_BY_ID[id]) neighbors.push(WORD_BY_ID[id]!)
    }
    break
  }

  const chosen = new Set<VowelLetter>([word.vowel])
  for (const n of neighbors) {
    if (chosen.size < choiceCount) chosen.add(n.vowel)
  }
  for (const v of CONFUSABLE_VOWELS[word.vowel]) {
    if (chosen.size < choiceCount) chosen.add(v)
  }
  for (const v of VOWEL_LETTERS) {
    if (chosen.size < choiceCount) chosen.add(v)
  }
  const ordered = VOWEL_LETTERS.filter((v) => chosen.has(v))
  return {
    id: `vowel-${word.id}-${idx}`,
    word,
    choices: ordered,
    neighbors,
  }
}

export function createBuildProblemForWord(
  word: WordEntry,
  activeStages: readonly StageId[],
  idx: number,
  rng: () => number = Math.random,
): BuildProblem {
  const slots = [...word.word.toLowerCase()]
  const tray: BuilderTile[] = slots.map((ch, sIdx) => ({
    id: `req-${idx}-${sIdx}-${ch}`,
    letter: ch,
    isVowel: 'aeiou'.includes(ch) && !(word.kind === 'cvce' && sIdx === 3),
    isSilentE: word.kind === 'cvce' && sIdx === 3,
    phoneme: word.tiles[sIdx]?.phoneme ?? null,
  }))

  // Add 2 smart distractors (1 confusable vowel + 1 confusable consonant)
  const used = new Set(slots)
  const vowelDist: VowelLetter = CONFUSABLE_VOWELS[word.vowel].find((v) => !used.has(v)) ?? 'e'
  tray.push({
    id: `dist-v-${idx}-${vowelDist}`,
    letter: vowelDist,
    isVowel: true,
    isSilentE: false,
    phoneme: SHORT_VOWEL_KEY[vowelDist],
  })
  used.add(vowelDist)

  const c1 = slots[0] ?? 't'
  const c2 = slots[2] ?? 'p'
  const candCons = [
    ...(CONFUSABLE_CONSONANTS[c1] ?? []),
    ...(CONFUSABLE_CONSONANTS[c2] ?? []),
    'm',
    's',
    't',
    'b',
    'p',
  ]
  const consDist = candCons.find((c) => !used.has(c)) ?? 's'
  tray.push({
    id: `dist-c-${idx}-${consDist}`,
    letter: consDist,
    isVowel: false,
    isSilentE: false,
    phoneme: consDist as PhonemeKey,
  })

  // For CVC words that have a Magic E pair when Magic E stages are active, occasionally add decoy silent 'e'
  if (
    word.kind === 'cvc' &&
    word.magicPairId &&
    (activeStages.includes(6) || activeStages.includes(7)) &&
    !used.has('e')
  ) {
    tray.push({
      id: `dist-e-${idx}`,
      letter: 'e',
      isVowel: false,
      isSilentE: true,
      phoneme: null,
    })
  }

  return {
    id: `build-${word.id}-${idx}`,
    word,
    slots,
    tray: shuffle(tray, rng),
  }
}

export function buildTileBuildRound(ctx: SelectionContext): BuildProblem[] {
  const rng = ctx.rng ?? Math.random
  const pool = getWordsForStages(ctx.activeStages, ctx.includeExtra !== false)
  return selectRoundWords(pool, ctx).map((word, idx) =>
    createBuildProblemForWord(word, ctx.activeStages, idx, rng),
  )
}

// ======================= 5. Word Family Wheel & Sort =======================
export interface FamilyWheelProblem {
  kind: 'wheel'
  id: string
  rime: string
  target: WordEntry
  /** All words in this rime family shown on the onset wheel */
  familyWords: readonly WordEntry[]
  /** Initial onset index on wheel (guaranteed different from target) */
  startIndex: number
}

export interface FamilySortProblem {
  kind: 'sort'
  id: string
  leftRime: string
  rightRime: string
  /** 4 word bubbles (2 from leftRime, 2 from rightRime) */
  bubbles: readonly { word: WordEntry; side: 'left' | 'right' }[]
}

export type FamilyProblem = FamilyWheelProblem | FamilySortProblem

export function buildFamilyRound(ctx: SelectionContext): FamilyProblem[] {
  const rng = ctx.rng ?? Math.random
  const includeExtra = ctx.includeExtra !== false
  const stagePool = getWordsForStages(ctx.activeStages, includeExtra)
  const fallbackPool = includeExtra ? WORD_BANK : WORD_BANK.filter((w) => w.tier === 'core')
  const pool = stagePool.length >= 6 ? stagePool : fallbackPool

  // Group words by rime where at least 2 words exist
  const byRime = new Map<string, WordEntry[]>()
  for (const w of pool) {
    const arr = byRime.get(w.rime) ?? []
    arr.push(w)
    byRime.set(w.rime, arr)
  }
  const richRimes = [...byRime.entries()].filter(([, list]) => list.length >= 2)
  const wheelRimes = richRimes.filter(([, list]) => list.length >= 3)
  const usableWheel = wheelRimes.length > 0 ? wheelRimes : richRimes

  const problems: FamilyProblem[] = []
  const usedTargets = new Set<string>()
  const shuffledRimes = shuffle(usableWheel, rng)

  for (let i = 0; i < ctx.count; i += 1) {
    // Every 3rd item (index 2, 5, 8) is a 2-house rime sort if we have >=2 distinct rimes with >=2 words
    if (i % 3 === 2 && richRimes.length >= 2) {
      const rimesForSort = shuffle(richRimes, rng)
      const [leftRime, leftAll] = rimesForSort[0]!
      // Prefer a contrasting Magic-E pair rime (e.g. -ap vs -ape, -op vs -ope) if available!
      const magicCounterpart = rimesForSort.find(
        ([r]) => r === `${leftRime}e` || `${r}e` === leftRime,
      )
      const [rightRime, rightAll] = magicCounterpart ?? rimesForSort[1]!
      const leftPick = shuffle(leftAll, rng).slice(0, 2)
      const rightPick = shuffle(rightAll, rng).slice(0, 2)
      const bubbles = shuffle(
        [
          ...leftPick.map((word) => ({ word, side: 'left' as const })),
          ...rightPick.map((word) => ({ word, side: 'right' as const })),
        ],
        rng,
      )
      problems.push({
        kind: 'sort',
        id: `family-sort-${leftRime}-${rightRime}-${i}`,
        leftRime,
        rightRime,
        bubbles,
      })
      continue
    }

    const [rime, members] = shuffledRimes[i % shuffledRimes.length]!
    const orderedMembers = shuffle(members, rng).slice(0, 5)
    const target =
      orderedMembers.find((w) => !usedTargets.has(w.id) && !ctx.masteredIds.has(w.id)) ??
      orderedMembers.find((w) => !usedTargets.has(w.id)) ??
      orderedMembers[0]!
    usedTargets.add(target.id)
    const targetIdx = orderedMembers.findIndex((w) => w.id === target.id)
    const startIndex = (targetIdx + 1) % orderedMembers.length

    problems.push({
      kind: 'wheel',
      id: `family-wheel-${target.id}-${i}`,
      rime,
      target,
      familyWords: orderedMembers,
      startIndex,
    })
  }

  return problems
}

// ======================= 6. Independent Read & Echo =======================
export interface ReadProblem {
  id: string
  word: WordEntry
}

export function buildReadRound(ctx: SelectionContext): ReadProblem[] {
  const pool = getWordsForStages(ctx.activeStages, ctx.includeExtra !== false)
  return selectRoundWords(pool, ctx).map((word, idx) => ({
    id: `read-${word.id}-${idx}`,
    word,
  }))
}

// ======================= Unified Step 1 Rhyming Siblings & Step 3 Listen & Spell =======================
export function getWordFamilySiblings(
  word: WordEntry,
  includeExtra = true,
  limit = 3,
): WordEntry[] {
  return WORD_BANK.filter(
    (w) =>
      w.id !== word.id &&
      w.rime === word.rime &&
      (includeExtra || w.tier === 'core'),
  ).slice(0, limit)
}

export type SpellProblem =
  | ({ kind: 'vowel' } & VowelProblem)
  | ({ kind: 'build' } & BuildProblem)

/**
 * Step 3 (③ 听音拼词): Progressive round combining Vowel Ears warm-up (fill middle short vowel)
 * followed by full-word Tile Builder (spell the whole word with magnetic tiles).
 * - If activeStages contain short-vowel stages (1-5): ~40% vowel fill first, then ~60% full tile build (unique words!).
 * - If activeStages are Magic-E-only (6-7): 100% full tile build so every card stays inside selected stages!
 */
export function buildSpellRound(ctx: SelectionContext): SpellProblem[] {
  const hasShortStage = ctx.activeStages.some((s) => s <= 5)
  const vowelCount = hasShortStage ? Math.max(1, Math.floor(ctx.count * 0.4)) : 0
  const buildCount = Math.max(0, ctx.count - vowelCount)

  const vowelItems: SpellProblem[] =
    vowelCount > 0
      ? buildVowelRound({ ...ctx, count: vowelCount }).map((p) => ({
          ...p,
          kind: 'vowel' as const,
        }))
      : []

  const usedIds = new Set(vowelItems.map((p) => p.word.id))
  const buildItems: SpellProblem[] =
    buildCount > 0
      ? buildTileBuildRound({
          ...ctx,
          count: buildCount + usedIds.size,
        })
          .filter((p) => !usedIds.has(p.word.id))
          .slice(0, buildCount)
          .map((p) => ({
            ...p,
            kind: 'build' as const,
          }))
      : []

  return [...vowelItems, ...buildItems]
}
