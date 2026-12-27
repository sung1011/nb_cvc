export type PhonemeRole = 'c' | 'v-short' | 'v-long' | 'silent-e'

export type PhonemeKey =
  | 'b'
  | 'c'
  | 'd'
  | 'f'
  | 'g'
  | 'g_soft'
  | 'h'
  | 'j'
  | 'k'
  | 'l'
  | 'm'
  | 'n'
  | 'p'
  | 'r'
  | 's'
  | 't'
  | 'v'
  | 'w'
  | 'x'
  | 'z'
  | 'a_short'
  | 'e_short'
  | 'i_short'
  | 'o_short'
  | 'u_short'
  | 'a_long'
  | 'e_long'
  | 'i_long'
  | 'o_long'
  | 'u_long_ju'
  | 'u_long_u'

export interface PhonemeSpec {
  key: PhonemeKey
  ipa: string
  role: Exclude<PhonemeRole, 'silent-e'>
  /** Fallback text hint for Web Speech API if offline clip is unavailable */
  fallbackText: string
  /** Kid-friendly Chinese phonetic description */
  hintZh: string
}

export const PHONEMES: Record<PhonemeKey, PhonemeSpec> = {
  b: { key: 'b', ipa: '/b/', role: 'c', fallbackText: 'buh', hintZh: '双唇轻爆破' },
  c: { key: 'c', ipa: '/k/', role: 'c', fallbackText: 'kuh', hintZh: '舌根轻吐气' },
  d: { key: 'd', ipa: '/d/', role: 'c', fallbackText: 'duh', hintZh: '舌尖轻弹' },
  f: { key: 'f', ipa: '/f/', role: 'c', fallbackText: 'fff', hintZh: '上齿轻咬下唇吹气' },
  g: { key: 'g', ipa: '/ɡ/', role: 'c', fallbackText: 'guh', hintZh: '舌根浊音' },
  g_soft: { key: 'g_soft', ipa: '/dʒ/', role: 'c', fallbackText: 'juh', hintZh: 'g 在 e 前软化为 /dʒ/' },
  h: { key: 'h', ipa: '/h/', role: 'c', fallbackText: 'hhh', hintZh: '轻轻哈气' },
  j: { key: 'j', ipa: '/dʒ/', role: 'c', fallbackText: 'juh', hintZh: '舌叶轻弹' },
  k: { key: 'k', ipa: '/k/', role: 'c', fallbackText: 'kuh', hintZh: '舌根轻吐气' },
  l: { key: 'l', ipa: '/l/', role: 'c', fallbackText: 'lll', hintZh: '舌尖抵上齿龈' },
  m: { key: 'm', ipa: '/m/', role: 'c', fallbackText: 'mmm', hintZh: '闭唇鼻音' },
  n: { key: 'n', ipa: '/n/', role: 'c', fallbackText: 'nnn', hintZh: '舌尖鼻音' },
  p: { key: 'p', ipa: '/p/', role: 'c', fallbackText: 'puh', hintZh: '双唇轻喷气' },
  r: { key: 'r', ipa: '/r/', role: 'c', fallbackText: 'rrr', hintZh: '舌尖微微卷起' },
  s: { key: 's', ipa: '/s/', role: 'c', fallbackText: 'sss', hintZh: '小蛇嘶嘶声' },
  t: { key: 't', ipa: '/t/', role: 'c', fallbackText: 'tuh', hintZh: '舌尖轻吐气' },
  v: { key: 'v', ipa: '/v/', role: 'c', fallbackText: 'vvv', hintZh: '咬下唇微震动' },
  w: { key: 'w', ipa: '/w/', role: 'c', fallbackText: 'wuh', hintZh: '双唇收圆前突' },
  x: { key: 'x', ipa: '/ks/', role: 'c', fallbackText: 'ks', hintZh: '合读 /k/ + /s/' },
  z: { key: 'z', ipa: '/z/', role: 'c', fallbackText: 'zzz', hintZh: '小蜜蜂嗡嗡声' },

  a_short: { key: 'a_short', ipa: '/æ/', role: 'v-short', fallbackText: 'aa', hintZh: '短音 a：张大嘴像咬苹果' },
  e_short: { key: 'e_short', ipa: '/ɛ/', role: 'v-short', fallbackText: 'eh', hintZh: '短音 e：微笑微张口' },
  i_short: { key: 'i_short', ipa: '/ɪ/', role: 'v-short', fallbackText: 'ih', hintZh: '短音 i：短促轻点' },
  o_short: { key: 'o_short', ipa: '/ɑː/', role: 'v-short', fallbackText: 'ah', hintZh: '短音 o：嘴张圆读啊' },
  u_short: { key: 'u_short', ipa: '/ʌ/', role: 'v-short', fallbackText: 'uh', hintZh: '短音 u：放松轻读呃' },

  a_long: { key: 'a_long', ipa: '/eɪ/', role: 'v-long', fallbackText: 'ay', hintZh: '长音 ā：喊出字母 A 的名字' },
  e_long: { key: 'e_long', ipa: '/iː/', role: 'v-long', fallbackText: 'ee', hintZh: '长音 ē：喊出字母 E 的名字' },
  i_long: { key: 'i_long', ipa: '/aɪ/', role: 'v-long', fallbackText: 'eye', hintZh: '长音 ī：喊出字母 I 的名字' },
  o_long: { key: 'o_long', ipa: '/oʊ/', role: 'v-long', fallbackText: 'oh', hintZh: '长音 ō：喊出字母 O 的名字' },
  u_long_ju: { key: 'u_long_ju', ipa: '/juː/', role: 'v-long', fallbackText: 'you', hintZh: '长音 ū：喊出字母 U 的名字' },
  u_long_u: { key: 'u_long_u', ipa: '/uː/', role: 'v-long', fallbackText: 'oo', hintZh: '长音 ū：圆唇读 /uː/' },
}

export const ALL_PHONEME_KEYS = Object.keys(PHONEMES) as PhonemeKey[]

export const VOWEL_LETTERS = ['a', 'e', 'i', 'o', 'u'] as const
export type VowelLetter = (typeof VOWEL_LETTERS)[number]

export const SHORT_VOWEL_KEY: Record<VowelLetter, PhonemeKey> = {
  a: 'a_short',
  e: 'e_short',
  i: 'i_short',
  o: 'o_short',
  u: 'u_short',
}

export const LONG_VOWEL_MACRON: Record<VowelLetter, string> = {
  a: 'ā',
  e: 'ē',
  i: 'ī',
  o: 'ō',
  u: 'ū',
}
