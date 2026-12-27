export type PlayKind = 'blend' | 'magic' | 'spell' | 'read'

export interface PlayModeMeta {
  id: PlayKind
  step: 1 | 2 | 3 | 4
  icon: string
  shortTitle: string
  titleZh: string
  titleEn: string
  subtitleZh: string
  accent: 'teal' | 'purple' | 'coral' | 'gold'
  nextMode?: PlayKind
}

export const PLAY_MODES: readonly PlayModeMeta[] = [
  {
    id: 'blend',
    step: 1,
    icon: '🚂',
    shortTitle: '拼读',
    titleZh: '① 拼读入门',
    titleEn: 'Step 1 · Blend & Rhymes',
    subtitleZh: '滑轨连读单音成词，顺带听同族押韵词',
    accent: 'teal',
    nextMode: 'magic',
  },
  {
    id: 'magic',
    step: 2,
    icon: '🪄',
    shortTitle: '魔法E',
    titleZh: '② 魔法 E',
    titleEn: 'Step 2 · Magic E',
    subtitleZh: '拖入静音魔法 e 变身，再听音辨别长短元音',
    accent: 'purple',
    nextMode: 'spell',
  },
  {
    id: 'spell',
    step: 3,
    icon: '🧩',
    shortTitle: '听拼',
    titleZh: '③ 听音拼词',
    titleEn: 'Step 3 · Listen & Spell',
    subtitleZh: '先听音补中间元音，再进阶拼出完整单词',
    accent: 'coral',
    nextMode: 'read',
  },
  {
    id: 'read',
    step: 4,
    icon: '🃏',
    shortTitle: '自读',
    titleZh: '④ 开口自读',
    titleEn: 'Step 4 · Read & Echo',
    subtitleZh: '独立看词开口拼读，录音对比示范音验收',
    accent: 'gold',
  },
] as const

export const DEFAULT_PLAY_KIND: PlayKind = 'blend'

export function normalizeLegacyPlayKind(raw: string | null | undefined): PlayKind {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'magic':
      return 'magic'
    case 'spell':
    case 'vowel':
    case 'build':
      return 'spell'
    case 'read':
      return 'read'
    case 'blend':
    case 'family':
    default:
      return 'blend'
  }
}

export function getPlayModeMeta(kind: PlayKind): PlayModeMeta {
  return PLAY_MODES.find((m) => m.id === kind) ?? PLAY_MODES[0]!
}
