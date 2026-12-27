export type PlayKind = 'blend' | 'magic' | 'vowel' | 'build' | 'family' | 'read'

export interface PlayModeMeta {
  id: PlayKind
  icon: string
  shortTitle: string
  titleZh: string
  titleEn: string
  subtitleZh: string
  accent: 'teal' | 'purple' | 'coral' | 'gold'
}

export const PLAY_MODES: readonly PlayModeMeta[] = [
  {
    id: 'blend',
    icon: '🚂',
    shortTitle: '滑轨',
    titleZh: '拼读滑轨',
    titleEn: 'Blend Rail',
    subtitleZh: '滑动小火车，从左到右把单音连成整词',
    accent: 'teal',
  },
  {
    id: 'magic',
    icon: '🪄',
    shortTitle: '魔法E',
    titleZh: '魔法 E 工坊',
    titleEn: 'Magic E',
    subtitleZh: '加上静音魔法 e，看短元音变身长元音',
    accent: 'purple',
  },
  {
    id: 'vowel',
    icon: '👂',
    shortTitle: '元音',
    titleZh: '元音小耳朵',
    titleEn: 'Vowel Ears',
    subtitleZh: '听音辨别易混短元音 a / e / i / o / u',
    accent: 'coral',
  },
  {
    id: 'build',
    icon: '🧩',
    shortTitle: '拼词',
    titleZh: '磁贴拼拼乐',
    titleEn: 'Tile Builder',
    subtitleZh: '听音挑磁贴，一步步拼出完整单词',
    accent: 'gold',
  },
  {
    id: 'family',
    icon: '🎡',
    shortTitle: '音族',
    titleZh: '音族摩天轮',
    titleEn: 'Word Family',
    subtitleZh: '换首字母造新词、分清同族韵脚',
    accent: 'teal',
  },
  {
    id: 'read',
    icon: '🃏',
    shortTitle: '自读',
    titleZh: '自己读一读',
    titleEn: 'Read & Echo',
    subtitleZh: '先看词开口读，再翻牌录音对比示范音',
    accent: 'coral',
  },
] as const

export const DEFAULT_PLAY_KIND: PlayKind = 'blend'

export function getPlayModeMeta(kind: PlayKind): PlayModeMeta {
  return PLAY_MODES.find((m) => m.id === kind) ?? PLAY_MODES[0]!
}
