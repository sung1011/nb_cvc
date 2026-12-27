import {
  PHONEMES,
  SHORT_VOWEL_KEY,
  type PhonemeKey,
  type PhonemeRole,
  type VowelLetter,
} from './phonemes'

export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type WordKind = 'cvc' | 'cvce'
export type WordTier = 'core' | 'extra'

export interface PhonicsTile {
  /** Displayed letter (e.g. 'c', 'a', 't', 'e', 'P') */
  letter: string
  /** Role determines magnetic tile color and breve/macron styling */
  role: PhonemeRole
  /** Phoneme audio key (null for silent-e) */
  phoneme: PhonemeKey | null
  /** IPA shown beneath tile */
  ipa: string
}

export interface WordEntry {
  /** Canonical lowercase id matching art & audio filenames */
  id: string
  /** Display spelling (e.g. 'hop', 'hope', 'Pete') */
  word: string
  stage: StageId
  kind: WordKind
  /** 'core' = everyday kid-friendly vocabulary (default); 'extra' = optional extension vocabulary */
  tier: WordTier
  vowel: VowelLetter
  /** Rime pattern like '-at', '-op', '-ope' */
  rime: string
  /** US English IPA for the whole word */
  ipa: string
  /** Concise kid-friendly Chinese gloss */
  zh: string
  /** Partner word id when part of a true CVC <-> CVCe Silent E pair */
  magicPairId?: string
  /** Optional phonics note (e.g. soft g in huge, voiced s in nose/rose) */
  noteZh?: string
  /** Pre-computed magnetic tiles */
  tiles: PhonicsTile[]
}

export interface StageMeta {
  id: StageId
  shortLabel: string
  titleZh: string
  titleEn: string
  subtitleZh: string
  badgeArt: string
  accent: 'coral' | 'teal' | 'gold' | 'purple'
  isMagicStage: boolean
}

export const STAGES: readonly StageMeta[] = [
  {
    id: 1,
    shortLabel: 'Short A',
    titleZh: '短音 A 家族',
    titleEn: 'Stage 1 · Short A',
    subtitleZh: '-at / -ap / -an / -ad / -ag / -am',
    badgeArt: 'art/badges/stage_1.webp',
    accent: 'coral',
    isMagicStage: false,
  },
  {
    id: 2,
    shortLabel: 'Short I',
    titleZh: '短音 I 家族',
    titleEn: 'Stage 2 · Short I',
    subtitleZh: '-it / -in / -ip / -ig / -id / -im',
    badgeArt: 'art/badges/stage_2.webp',
    accent: 'teal',
    isMagicStage: false,
  },
  {
    id: 3,
    shortLabel: 'Short O',
    titleZh: '短音 O 家族',
    titleEn: 'Stage 3 · Short O',
    subtitleZh: '-op / -ot / -og / -ob / -od / -ox',
    badgeArt: 'art/badges/stage_3.webp',
    accent: 'coral',
    isMagicStage: false,
  },
  {
    id: 4,
    shortLabel: 'Short U',
    titleZh: '短音 U 家族',
    titleEn: 'Stage 4 · Short U',
    subtitleZh: '-ug / -un / -ub / -ut / -up / -ud',
    badgeArt: 'art/badges/stage_4.webp',
    accent: 'gold',
    isMagicStage: false,
  },
  {
    id: 5,
    shortLabel: 'Short E',
    titleZh: '短音 E 与辨音',
    titleEn: 'Stage 5 · Short E',
    subtitleZh: '-et / -en / -ed / -eg / 易混元音',
    badgeArt: 'art/badges/stage_5.webp',
    accent: 'teal',
    isMagicStage: false,
  },
  {
    id: 6,
    shortLabel: 'Magic a_e / i_e',
    titleZh: '魔法 E · a_e / i_e',
    titleEn: 'Stage 6 · Magic a_e & i_e',
    subtitleZh: 'cap→cape · kit→kite · cake · bike',
    badgeArt: 'art/badges/stage_6.webp',
    accent: 'purple',
    isMagicStage: true,
  },
  {
    id: 7,
    shortLabel: 'Magic o_e / u_e',
    titleZh: '魔法 E · o_e / u_e / e_e',
    titleEn: 'Stage 7 · Magic o_e, u_e & e_e',
    subtitleZh: 'hop→hope · cub→cube · pet→Pete',
    badgeArt: 'art/badges/stage_7.webp',
    accent: 'purple',
    isMagicStage: true,
  },
] as const

interface RawWordSeed {
  word: string
  stage: StageId
  kind: WordKind
  vowel: VowelLetter
  ipa: string
  zh: string
  magicPairId?: string
  longPhoneme?: PhonemeKey
  finalPhoneme?: PhonemeKey
  noteZh?: string
}

const LONG_VOWEL_DEFAULT: Record<VowelLetter, PhonemeKey> = {
  a: 'a_long',
  e: 'e_long',
  i: 'i_long',
  o: 'o_long',
  u: 'u_long_ju',
}

function letterToConsonantPhoneme(letter: string): PhonemeKey {
  const lower = letter.toLowerCase()
  return lower as PhonemeKey
}

function buildTiles(seed: RawWordSeed): PhonicsTile[] {
  const chars = [...seed.word]
  if (seed.kind === 'cvc') {
    const [c1, v, c2] = chars
    if (!c1 || !v || !c2) throw new Error(`Invalid CVC word: ${seed.word}`)
    const p1 = letterToConsonantPhoneme(c1)
    const pv = SHORT_VOWEL_KEY[seed.vowel]
    const p2 = seed.finalPhoneme ?? letterToConsonantPhoneme(c2)
    return [
      { letter: c1, role: 'c', phoneme: p1, ipa: PHONEMES[p1].ipa },
      { letter: v, role: 'v-short', phoneme: pv, ipa: PHONEMES[pv].ipa },
      { letter: c2, role: 'c', phoneme: p2, ipa: PHONEMES[p2].ipa },
    ]
  }
  const [c1, v, c2, e] = chars
  if (!c1 || !v || !c2 || !e) throw new Error(`Invalid CVCe word: ${seed.word}`)
  const p1 = letterToConsonantPhoneme(c1)
  const pv = seed.longPhoneme ?? LONG_VOWEL_DEFAULT[seed.vowel]
  const p2 = seed.finalPhoneme ?? letterToConsonantPhoneme(c2)
  return [
    { letter: c1, role: 'c', phoneme: p1, ipa: PHONEMES[p1].ipa },
    { letter: v, role: 'v-long', phoneme: pv, ipa: PHONEMES[pv].ipa },
    { letter: c2, role: 'c', phoneme: p2, ipa: PHONEMES[p2].ipa },
    { letter: e, role: 'silent-e', phoneme: null, ipa: '静音' },
  ]
}

const RAW_SEEDS: readonly RawWordSeed[] = [
  // ===================== STAGE 1: Short A (26 words) =====================
  { word: 'cat', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/kæt/', zh: '小猫' },
  { word: 'hat', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/hæt/', zh: '帽子', magicPairId: 'hate' },
  { word: 'bat', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/bæt/', zh: '蝙蝠' },
  { word: 'mat', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/mæt/', zh: '小垫子', magicPairId: 'mate' },
  { word: 'rat', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/ræt/', zh: '小老鼠', magicPairId: 'rate' },
  { word: 'cap', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/kæp/', zh: '鸭舌帽', magicPairId: 'cape' },
  { word: 'tap', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/tæp/', zh: '水龙头', magicPairId: 'tape' },
  { word: 'map', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/mæp/', zh: '藏宝图' },
  { word: 'nap', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/næp/', zh: '小憩打盹' },
  { word: 'zap', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/zæp/', zh: '小闪电' },
  { word: 'can', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/kæn/', zh: '小罐头', magicPairId: 'cane' },
  { word: 'man', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/mæn/', zh: '叔叔', magicPairId: 'mane' },
  { word: 'pan', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/pæn/', zh: '平底锅', magicPairId: 'pane' },
  { word: 'fan', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/fæn/', zh: '小风扇' },
  { word: 'van', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/væn/', zh: '面包车', magicPairId: 'vane' },
  { word: 'dad', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/dæd/', zh: '爸爸' },
  { word: 'mad', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/mæd/', zh: '气鼓鼓', magicPairId: 'made' },
  { word: 'sad', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/sæd/', zh: '难过' },
  { word: 'pad', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/pæd/', zh: '画本' },
  { word: 'bag', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/bæɡ/', zh: '小书包' },
  { word: 'tag', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/tæɡ/', zh: '小吊牌' },
  { word: 'wag', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/wæɡ/', zh: '摇尾巴' },
  { word: 'jam', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/dʒæm/', zh: '草莓酱' },
  { word: 'ham', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/hæm/', zh: '火腿' },
  { word: 'ram', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/ræm/', zh: '卷角羊' },
  { word: 'dam', stage: 1, kind: 'cvc', vowel: 'a', ipa: '/dæm/', zh: '河狸水坝' },

  // ===================== STAGE 2: Short I (24 words) =====================
  { word: 'sit', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/sɪt/', zh: '坐下', magicPairId: 'site' },
  { word: 'hit', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/hɪt/', zh: '挥棒击球' },
  { word: 'bit', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/bɪt/', zh: '一小块', magicPairId: 'bite' },
  { word: 'kit', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/kɪt/', zh: '工具箱', magicPairId: 'kite' },
  { word: 'pit', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/pɪt/', zh: '桃核' },
  { word: 'pin', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/pɪn/', zh: '别针', magicPairId: 'pine' },
  { word: 'fin', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/fɪn/', zh: '鱼鳍', magicPairId: 'fine' },
  { word: 'win', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/wɪn/', zh: '得奖赢了' },
  { word: 'bin', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/bɪn/', zh: '收纳桶' },
  { word: 'tin', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/tɪn/', zh: '铁皮盒' },
  { word: 'lip', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/lɪp/', zh: '嘴唇' },
  { word: 'rip', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/rɪp/', zh: '撕开纸', magicPairId: 'ripe' },
  { word: 'zip', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/zɪp/', zh: '拉链' },
  { word: 'dip', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/dɪp/', zh: '蘸酱' },
  { word: 'sip', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/sɪp/', zh: '抿一口' },
  { word: 'pig', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/pɪɡ/', zh: '小粉猪' },
  { word: 'big', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/bɪɡ/', zh: '大大的' },
  { word: 'dig', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/dɪɡ/', zh: '挖沙土' },
  { word: 'wig', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/wɪɡ/', zh: '彩色假发' },
  { word: 'kid', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/kɪd/', zh: '小朋友' },
  { word: 'lid', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/lɪd/', zh: '锅盖' },
  { word: 'hid', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/hɪd/', zh: '藏好啦', magicPairId: 'hide' },
  { word: 'rid', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/rɪd/', zh: '清扫干净', magicPairId: 'ride' },
  { word: 'dim', stage: 2, kind: 'cvc', vowel: 'i', ipa: '/dɪm/', zh: '微弱灯光', magicPairId: 'dime' },

  // ===================== STAGE 3: Short O (23 words) =====================
  { word: 'hop', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/hɑːp/', zh: '单脚跳', magicPairId: 'hope' },
  { word: 'mop', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/mɑːp/', zh: '拖把', magicPairId: 'mope' },
  { word: 'cop', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/kɑːp/', zh: '小警察' },
  { word: 'top', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/tɑːp/', zh: '陀螺' },
  { word: 'pop', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/pɑːp/', zh: '爆米花砰' },
  { word: 'hot', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/hɑːt/', zh: '热腾腾' },
  { word: 'pot', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/pɑːt/', zh: '小汤锅' },
  { word: 'dot', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/dɑːt/', zh: '小圆点' },
  { word: 'not', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/nɑːt/', zh: '摇摇头不', magicPairId: 'note' },
  { word: 'tot', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/tɑːt/', zh: '小宝宝', magicPairId: 'tote' },
  { word: 'cot', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/kɑːt/', zh: '婴儿小床' },
  { word: 'dog', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/dɑːɡ/', zh: '小狗' },
  { word: 'log', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/lɑːɡ/', zh: '圆木头' },
  { word: 'fog', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/fɑːɡ/', zh: '白雾蒙蒙' },
  { word: 'jog', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/dʒɑːɡ/', zh: '慢跑' },
  { word: 'rob', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/rɑːb/', zh: '小浣熊偷拿', magicPairId: 'robe' },
  { word: 'cob', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/kɑːb/', zh: '玉米棒' },
  { word: 'sob', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/sɑːb/', zh: '抽泣哭鼻子' },
  { word: 'rod', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/rɑːd/', zh: '钓鱼竿', magicPairId: 'rode' },
  { word: 'cod', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/kɑːd/', zh: '小鳕鱼', magicPairId: 'code' },
  { word: 'pod', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/pɑːd/', zh: '豌豆荚' },
  { word: 'box', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/bɑːks/', zh: '礼物盒' },
  { word: 'fox', stage: 3, kind: 'cvc', vowel: 'o', ipa: '/fɑːks/', zh: '小狐狸' },

  // ===================== STAGE 4: Short U (20 words) =====================
  { word: 'bug', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/bʌɡ/', zh: '七星瓢虫' },
  { word: 'hug', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/hʌɡ/', zh: '抱一抱', magicPairId: 'huge' },
  { word: 'mug', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/mʌɡ/', zh: '马克杯' },
  { word: 'rug', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/rʌɡ/', zh: '编织地毯' },
  { word: 'jug', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/dʒʌɡ/', zh: '牛奶壶' },
  { word: 'sun', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/sʌn/', zh: '太阳公公' },
  { word: 'run', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/rʌn/', zh: '快跑' },
  { word: 'bun', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/bʌn/', zh: '小圆面包' },
  { word: 'cub', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/kʌb/', zh: '小熊幼崽', magicPairId: 'cube' },
  { word: 'tub', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/tʌb/', zh: '泡泡浴缸', magicPairId: 'tube' },
  { word: 'sub', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/sʌb/', zh: '小潜水艇' },
  { word: 'cut', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/kʌt/', zh: '剪纸', magicPairId: 'cute' },
  { word: 'nut', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/nʌt/', zh: '小松果坚果' },
  { word: 'hut', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/hʌt/', zh: '茅草小屋' },
  { word: 'cup', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/kʌp/', zh: '茶杯' },
  { word: 'pup', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/pʌp/', zh: '小奶狗' },
  { word: 'mud', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/mʌd/', zh: '小泥坑' },
  { word: 'bud', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/bʌd/', zh: '小花苞' },
  { word: 'dud', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/dʌd/', zh: '哑炮小烟花', magicPairId: 'dude' },
  { word: 'gum', stage: 4, kind: 'cvc', vowel: 'u', ipa: '/ɡʌm/', zh: '泡泡糖' },

  // ===================== STAGE 5: Short E (16 words) =====================
  { word: 'pet', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/pɛt/', zh: '小宠物', magicPairId: 'pete' },
  { word: 'net', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/nɛt/', zh: '捕蝶网' },
  { word: 'wet', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/wɛt/', zh: '湿漉漉' },
  { word: 'jet', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/dʒɛt/', zh: '喷气飞机' },
  { word: 'vet', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/vɛt/', zh: '宠物医生' },
  { word: 'hen', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/hɛn/', zh: '母鸡' },
  { word: 'pen', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/pɛn/', zh: '钢笔' },
  { word: 'ten', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/tɛn/', zh: '数字十' },
  { word: 'den', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/dɛn/', zh: '小熊山洞' },
  { word: 'bed', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/bɛd/', zh: '暖暖小床' },
  { word: 'red', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/rɛd/', zh: '红色颜料' },
  { word: 'leg', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/lɛɡ/', zh: '小青蛙腿' },
  { word: 'peg', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/pɛɡ/', zh: '木衣夹' },
  { word: 'beg', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/bɛɡ/', zh: '讨零食' },
  { word: 'web', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/wɛb/', zh: '蜘蛛网' },
  { word: 'men', stage: 5, kind: 'cvc', vowel: 'e', ipa: '/mɛn/', zh: '两位叔叔' },

  // ===================== STAGE 6: Magic E a_e & i_e (25 words) =====================
  { word: 'cape', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/keɪp/', zh: '魔法披风', magicPairId: 'cap' },
  { word: 'tape', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/teɪp/', zh: '彩色胶带', magicPairId: 'tap' },
  { word: 'cane', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/keɪn/', zh: '拐杖糖', magicPairId: 'can' },
  { word: 'mane', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/meɪn/', zh: '狮子鬃毛', magicPairId: 'man' },
  { word: 'pane', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/peɪn/', zh: '小窗玻璃', magicPairId: 'pan' },
  { word: 'hate', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/heɪt/', zh: '摆手不喜欢', magicPairId: 'hat' },
  { word: 'mate', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/meɪt/', zh: '好伙伴', magicPairId: 'mat' },
  { word: 'made', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/meɪd/', zh: '做好的手工', magicPairId: 'mad' },
  { word: 'rate', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/reɪt/', zh: '五星好评', magicPairId: 'rat' },
  { word: 'vane', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/veɪn/', zh: '公鸡风向标', magicPairId: 'van' },
  { word: 'cake', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/keɪk/', zh: '生日蛋糕' },
  { word: 'lake', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/leɪk/', zh: '小湖泊' },
  { word: 'gate', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/ɡeɪt/', zh: '花园木门' },
  { word: 'wave', stage: 6, kind: 'cvce', vowel: 'a', ipa: '/weɪv/', zh: '海浪波纹' },

  { word: 'bite', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/baɪt/', zh: '咬一口苹果', magicPairId: 'bit' },
  { word: 'kite', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/kaɪt/', zh: '飞翔风筝', magicPairId: 'kit' },
  { word: 'pine', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/paɪn/', zh: '青青松树', magicPairId: 'pin' },
  { word: 'fine', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/faɪn/', zh: '晴朗好心情', magicPairId: 'fin' },
  { word: 'hide', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/haɪd/', zh: '玩捉迷藏', magicPairId: 'hid' },
  { word: 'ride', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/raɪd/', zh: '骑小木马', magicPairId: 'rid' },
  { word: 'ripe', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/raɪp/', zh: '熟透的桃子', magicPairId: 'rip' },
  { word: 'dime', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/daɪm/', zh: '亮闪闪硬币', magicPairId: 'dim' },
  { word: 'site', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/saɪt/', zh: '露营营地', magicPairId: 'sit' },
  { word: 'bike', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/baɪk/', zh: '小自行车' },
  { word: 'hive', stage: 6, kind: 'cvce', vowel: 'i', ipa: '/haɪv/', zh: '小蜂巢' },

  // ===================== STAGE 7: Magic E o_e, u_e & e_e (19 words) =====================
  { word: 'hope', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/hoʊp/', zh: '许愿希望', magicPairId: 'hop' },
  { word: 'note', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/noʊt/', zh: '小便签纸', magicPairId: 'not' },
  { word: 'robe', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/roʊb/', zh: '暖暖浴袍', magicPairId: 'rob' },
  { word: 'rode', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/roʊd/', zh: '骑小马出发', magicPairId: 'rod' },
  { word: 'mope', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/moʊp/', zh: '托腮发呆', magicPairId: 'mop' },
  { word: 'code', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/koʊd/', zh: '小小密码锁', magicPairId: 'cod' },
  { word: 'tote', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/toʊt/', zh: '帆布手提袋', magicPairId: 'tot' },
  { word: 'cone', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/koʊn/', zh: '冰淇淋甜筒' },
  { word: 'bone', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/boʊn/', zh: '小骨头' },
  {
    word: 'nose',
    stage: 7,
    kind: 'cvce',
    vowel: 'o',
    ipa: '/noʊz/',
    zh: '小鼻子',
    finalPhoneme: 'z',
    noteZh: '这里的 s 读浊音 /z/',
  },
  {
    word: 'rose',
    stage: 7,
    kind: 'cvce',
    vowel: 'o',
    ipa: '/roʊz/',
    zh: '红玫瑰',
    finalPhoneme: 'z',
    noteZh: '这里的 s 读浊音 /z/',
  },
  { word: 'home', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/hoʊm/', zh: '温馨小家' },
  { word: 'rope', stage: 7, kind: 'cvce', vowel: 'o', ipa: '/roʊp/', zh: '麻绳跳绳' },

  { word: 'cube', stage: 7, kind: 'cvce', vowel: 'u', ipa: '/kjuːb/', zh: '木头方积木', magicPairId: 'cub', longPhoneme: 'u_long_ju' },
  { word: 'tube', stage: 7, kind: 'cvce', vowel: 'u', ipa: '/tuːb/', zh: '颜料管', magicPairId: 'tub', longPhoneme: 'u_long_u' },
  { word: 'cute', stage: 7, kind: 'cvce', vowel: 'u', ipa: '/kjuːt/', zh: '萌萌哒可爱', magicPairId: 'cut', longPhoneme: 'u_long_ju' },
  {
    word: 'huge',
    stage: 7,
    kind: 'cvce',
    vowel: 'u',
    ipa: '/hjuːdʒ/',
    zh: '大鲸鱼超大',
    magicPairId: 'hug',
    longPhoneme: 'u_long_ju',
    finalPhoneme: 'g_soft',
    noteZh: '魔法 e 不仅拉长 u，还让 g 软化为 /dʒ/',
  },
  { word: 'dude', stage: 7, kind: 'cvce', vowel: 'u', ipa: '/duːd/', zh: '墨镜酷小子', magicPairId: 'dud', longPhoneme: 'u_long_u' },
  { word: 'Pete', stage: 7, kind: 'cvce', vowel: 'e', ipa: '/piːt/', zh: '皮特男孩', magicPairId: 'pet', longPhoneme: 'e_long' },
]

/**
 * 32 lower-frequency / extension words reserved for the optional 'extra' tier
 * so 5-7yo beginners default to 121 super-familiar everyday words + 20 core Magic E pairs.
 */
const EXTRA_WORD_IDS: ReadonlySet<string> = new Set([
  // Stage 1
  'zap',
  'pad',
  'ram',
  'dam',
  // Stage 2
  'pit',
  'tin',
  'rid',
  'dim',
  // Stage 3
  'tot',
  'cot',
  'cob',
  'sob',
  'rod',
  'cod',
  'pod',
  // Stage 4
  'bud',
  'dud',
  // Stage 5
  'den',
  'peg',
  'beg',
  // Stage 6
  'hate',
  'pane',
  'rate',
  'vane',
  'ride',
  'dime',
  'site',
  // Stage 7
  'rode',
  'mope',
  'code',
  'tote',
  'dude',
])

export const WORD_BANK: readonly WordEntry[] = RAW_SEEDS.map((seed) => {
  const id = seed.word.toLowerCase()
  const rime = `-${id.slice(1)}`
  const tier: WordTier = EXTRA_WORD_IDS.has(id) ? 'extra' : 'core'
  return {
    id,
    word: seed.word,
    stage: seed.stage,
    kind: seed.kind,
    tier,
    vowel: seed.vowel,
    rime,
    ipa: seed.ipa,
    zh: seed.zh,
    magicPairId: seed.magicPairId,
    noteZh: seed.noteZh,
    tiles: buildTiles(seed),
  }
})

export const CORE_WORD_COUNT = WORD_BANK.filter((w) => w.tier === 'core').length
export const EXTRA_WORD_COUNT = WORD_BANK.length - CORE_WORD_COUNT

export const WORD_BY_ID: Readonly<Record<string, WordEntry>> = Object.fromEntries(
  WORD_BANK.map((w) => [w.id, w]),
)

export interface MagicPair {
  id: string
  cvc: WordEntry
  cvce: WordEntry
  stage: 6 | 7
  vowel: VowelLetter
}

/** All 32 genuine CVC <-> CVCe Silent E pairs (e.g. hop <-> hope, cap <-> cape) */
export const MAGIC_PAIRS: readonly MagicPair[] = WORD_BANK.filter(
  (w) => w.kind === 'cvce' && Boolean(w.magicPairId),
).map((cvce) => {
  const cvc = WORD_BY_ID[cvce.magicPairId!]
  if (!cvc) throw new Error(`Missing CVC partner "${cvce.magicPairId}" for "${cvce.id}"`)
  return {
    id: `${cvc.id}_${cvce.id}`,
    cvc,
    cvce,
    stage: cvce.stage as 6 | 7,
    vowel: cvce.vowel,
  }
})

/** Curated minimal-pair short vowel sets for Vowel Ears discrimination */
export const VOWEL_MINIMAL_SETS: readonly (readonly string[])[] = [
  ['hat', 'hit', 'hot', 'hut'],
  ['pan', 'pen', 'pin'],
  ['bag', 'beg', 'big', 'bug'],
  ['bat', 'bit'],
  ['pat', 'pet', 'pit', 'pot'].filter((id) => id in WORD_BY_ID),
  ['cap', 'cop', 'cup'],
  ['cat', 'cot', 'cut'],
  ['dig', 'dog'],
  ['fan', 'fin'],
  ['ham', 'hem'].filter((id) => id in WORD_BY_ID),
  ['mad', 'mud'],
  ['man', 'men'],
  ['map', 'mop'],
  ['mat', 'met'].filter((id) => id in WORD_BY_ID),
  ['net', 'not', 'nut'],
  ['pet', 'pit', 'pot'],
  ['rag', 'rug'].filter((id) => id in WORD_BY_ID),
  ['rat', 'rot'].filter((id) => id in WORD_BY_ID),
  ['red', 'rid', 'rod'],
  ['run', 'ran'].filter((id) => id in WORD_BY_ID),
  ['sad', 'sub'].filter((id) => id in WORD_BY_ID),
  ['tap', 'top'],
  ['ten', 'tin'],
  ['bad', 'bed', 'bud'].filter((id) => id in WORD_BY_ID),
  ['hid', 'hud'].filter((id) => id in WORD_BY_ID),
  ['cub', 'cob'],
  ['tub', 'tab'].filter((id) => id in WORD_BY_ID),
  ['leg', 'log'],
  ['lip', 'lap'].filter((id) => id in WORD_BY_ID),
  ['hug', 'hog'].filter((id) => id in WORD_BY_ID),
].filter((set) => set.length >= 2)

export function getWordsForStages(
  activeStages: readonly StageId[],
  includeExtra = true,
): WordEntry[] {
  const allowed = new Set(activeStages)
  return WORD_BANK.filter(
    (w) => allowed.has(w.stage) && (includeExtra || w.tier === 'core'),
  )
}

export function getWordArtPath(wordId: string): string {
  return `art/words/${wordId.toLowerCase()}.webp`
}

export function getWordAudioPath(wordId: string): string {
  return `audio/words/${wordId.toLowerCase()}.mp3`
}

export function getPhonemeAudioPath(key: PhonemeKey): string {
  return `audio/phonemes/${key}.mp3`
}
