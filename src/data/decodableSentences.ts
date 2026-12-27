import { WORD_BY_ID, type StageId, type WordEntry } from './wordBank'

export interface DecodableSentence {
  id: string
  stage: StageId
  en: string
  zh: string
  /** Canonical lowercase WORD_BANK word IDs featured in this sentence */
  targetWordIds: readonly string[]
}

export interface SentenceToken {
  text: string
  wordId?: string
  practiced?: boolean
}

export const DECODABLE_SENTENCES: readonly DecodableSentence[] = [
  // Stage 1: Short A
  {
    id: 's01_cat_mat',
    stage: 1,
    en: 'A cat can nap on a mat.',
    zh: '一只小猫在垫子上打盹。',
    targetWordIds: ['cat', 'can', 'nap', 'mat'],
  },
  {
    id: 's02_dad_cap',
    stage: 1,
    en: 'Dad has a cap and a map.',
    zh: '爸爸有一顶鸭舌帽和一张藏宝图。',
    targetWordIds: ['dad', 'cap', 'map'],
  },
  {
    id: 's03_man_van',
    stage: 1,
    en: 'A man has a fan in a van.',
    zh: '叔叔的面包车里有一台小风扇。',
    targetWordIds: ['man', 'fan', 'van'],
  },
  {
    id: 's04_jam_ham',
    stage: 1,
    en: 'I see jam and ham by a pan.',
    zh: '我看见平底锅旁有草莓酱和火腿。',
    targetWordIds: ['jam', 'ham', 'pan'],
  },
  {
    id: 's05_bat_hat',
    stage: 1,
    en: 'A bat is on a big hat.',
    zh: '一只小蝙蝠停在大帽子上。',
    targetWordIds: ['bat', 'big', 'hat'],
  },
  {
    id: 's06_bag_tag',
    stage: 1,
    en: 'My bag has a red tag.',
    zh: '我的小书包上挂着红吊牌。',
    targetWordIds: ['bag', 'red', 'tag'],
  },

  // Stage 2: Short I
  {
    id: 's07_pig_dig',
    stage: 2,
    en: 'A big pig can dig in mud.',
    zh: '一只大粉猪在泥坑里挖呀挖。',
    targetWordIds: ['big', 'pig', 'dig', 'mud'],
  },
  {
    id: 's08_kid_zip',
    stage: 2,
    en: 'The kid can zip a red bag.',
    zh: '小朋友拉上了红书包的拉链。',
    targetWordIds: ['kid', 'zip', 'red', 'bag'],
  },
  {
    id: 's09_pin_bin',
    stage: 2,
    en: 'A pin and a kit are in a bin.',
    zh: '别针和工具箱都收在收纳桶里。',
    targetWordIds: ['pin', 'kit', 'bin'],
  },
  {
    id: 's10_sit_sip',
    stage: 2,
    en: 'Sit and sip from a cup!',
    zh: '坐下来抿一口茶杯里的水吧！',
    targetWordIds: ['sit', 'sip', 'cup'],
  },
  {
    id: 's11_wig_win',
    stage: 2,
    en: 'The kid in a wig can win!',
    zh: '戴彩色假发的小朋友赢啦！',
    targetWordIds: ['kid', 'wig', 'win'],
  },

  // Stage 3: Short O
  {
    id: 's12_fox_box',
    stage: 3,
    en: 'A red fox is in a box.',
    zh: '一只小红狐狸躲在礼物盒里。',
    targetWordIds: ['red', 'fox', 'box'],
  },
  {
    id: 's13_dog_log',
    stage: 3,
    en: 'My dog can jog on a log.',
    zh: '我的小狗能在圆木头上慢跑。',
    targetWordIds: ['dog', 'jog', 'log'],
  },
  {
    id: 's14_hot_pot',
    stage: 3,
    en: 'A hot pot is on the mat.',
    zh: '一只热腾腾的小汤锅放在垫子上。',
    targetWordIds: ['hot', 'pot', 'mat'],
  },
  {
    id: 's15_hop_top',
    stage: 3,
    en: 'Hop, hop! See a big top!',
    zh: '单脚跳一跳，看一只大陀螺！',
    targetWordIds: ['hop', 'big', 'top'],
  },
  {
    id: 's16_cop_mop',
    stage: 3,
    en: 'A cop has a mop and a pop.',
    zh: '小警察拿着拖把和砰砰爆米花。',
    targetWordIds: ['cop', 'mop', 'pop'],
  },

  // Stage 4: Short U
  {
    id: 's17_bug_rug',
    stage: 4,
    en: 'A bug is on a rug in the sun.',
    zh: '七星瓢虫晒着太阳趴在地毯上。',
    targetWordIds: ['bug', 'rug', 'sun'],
  },
  {
    id: 's18_pup_run',
    stage: 4,
    en: 'My pup can run and hug!',
    zh: '我的小奶狗爱快跑，也爱抱一抱！',
    targetWordIds: ['pup', 'run', 'hug'],
  },
  {
    id: 's19_cub_tub',
    stage: 4,
    en: 'A cub is in a big tub.',
    zh: '小熊幼崽在泡泡浴缸里洗澡。',
    targetWordIds: ['cub', 'big', 'tub'],
  },
  {
    id: 's20_nut_hut',
    stage: 4,
    en: 'A nut is by the hut.',
    zh: '茅草小屋旁边有一颗小松果。',
    targetWordIds: ['nut', 'hut'],
  },
  {
    id: 's21_bun_mug',
    stage: 4,
    en: 'I see a bun and a mug.',
    zh: '我看见小圆面包和马克杯。',
    targetWordIds: ['bun', 'mug'],
  },

  // Stage 5: Short E
  {
    id: 's22_hen_pen',
    stage: 5,
    en: 'A red hen is by a pen.',
    zh: '一只红母鸡在一支钢笔旁边。',
    targetWordIds: ['red', 'hen', 'pen'],
  },
  {
    id: 's23_pet_vet',
    stage: 5,
    en: 'My wet pet can see a vet.',
    zh: '湿漉漉的小宠物去看宠物医生。',
    targetWordIds: ['wet', 'pet', 'vet'],
  },
  {
    id: 's24_ten_jet',
    stage: 5,
    en: 'Ten men see a big jet.',
    zh: '十位叔叔看见一架大喷气飞机。',
    targetWordIds: ['ten', 'men', 'big', 'jet'],
  },
  {
    id: 's25_bed_web',
    stage: 5,
    en: 'A bug made a web by the bed.',
    zh: '小虫子在暖暖小床边织了网。',
    targetWordIds: ['bug', 'made', 'web', 'bed'],
  },
  {
    id: 's26_net_pen',
    stage: 5,
    en: 'I see a net and a red pen.',
    zh: '我看见一个捕蝶网和一支红钢笔。',
    targetWordIds: ['net', 'red', 'pen'],
  },

  // Stage 6: Magic E a_e & i_e
  {
    id: 's27_cap_cape',
    stage: 6,
    en: 'My cap and cape are red!',
    zh: '我的鸭舌帽和魔法披风都是红色的！',
    targetWordIds: ['cap', 'cape', 'red'],
  },
  {
    id: 's28_cake_lake',
    stage: 6,
    en: 'We can cut a cake by the lake.',
    zh: '我们在小湖边切生日蛋糕。',
    targetWordIds: ['cut', 'cake', 'lake'],
  },
  {
    id: 's29_kite_tape',
    stage: 6,
    en: 'I made a kite with tape!',
    zh: '我用彩色胶带做了一只风筝！',
    targetWordIds: ['made', 'kite', 'tape'],
  },
  {
    id: 's30_bike_pine',
    stage: 6,
    en: 'I can ride a bike by a pine.',
    zh: '我在青青松树旁骑小自行车。',
    targetWordIds: ['ride', 'bike', 'pine'],
  },
  {
    id: 's31_hide_gate',
    stage: 6,
    en: 'Hide by the gate and wave!',
    zh: '躲在花园木门旁挥挥手吧！',
    targetWordIds: ['hide', 'gate', 'wave'],
  },
  {
    id: 's32_hive_fine',
    stage: 6,
    en: 'A hive is on the fine pine.',
    zh: '晴朗的松树上有一个小蜂巢。',
    targetWordIds: ['hive', 'fine', 'pine'],
  },

  // Stage 7: Magic E o_e, u_e & e_e
  {
    id: 's33_hop_hope',
    stage: 7,
    en: 'Hop, hop! I hope to win!',
    zh: '单脚跳呀跳，我希望赢大奖！',
    targetWordIds: ['hop', 'hope', 'win'],
  },
  {
    id: 's34_dog_bone',
    stage: 7,
    en: 'My dog has a bone at home.',
    zh: '我的小狗在温馨小家啃骨头。',
    targetWordIds: ['dog', 'bone', 'home'],
  },
  {
    id: 's35_rose_nose',
    stage: 7,
    en: 'A red rose is by my nose.',
    zh: '一朵红玫瑰凑近我的小鼻子。',
    targetWordIds: ['red', 'rose', 'nose'],
  },
  {
    id: 's36_cub_cube',
    stage: 7,
    en: 'A cute cub has a huge cube!',
    zh: '萌萌的小熊抱着一块超大积木！',
    targetWordIds: ['cute', 'cub', 'huge', 'cube'],
  },
  {
    id: 's37_pete_pet',
    stage: 7,
    en: 'Pete has a cute pet pup.',
    zh: '皮特有一只超可爱的小宠物奶狗。',
    targetWordIds: ['pete', 'cute', 'pet', 'pup'],
  },
  {
    id: 's38_cone_rope',
    stage: 7,
    en: 'I see a cone and a rope at home.',
    zh: '家里有冰淇淋甜筒和跳绳。',
    targetWordIds: ['cone', 'rope', 'home'],
  },
] as const

export function getSentenceAudioPath(sentenceId: string): string {
  return `audio/sentences/${sentenceId}.mp3`
}

/**
 * Pick the best decodable mini-sentence matching the words just practiced in this round.
 * Maximizes exact word overlap first, then magic-E / stage / vowel affinity.
 */
export function pickDecodableSentence(practicedWords: readonly WordEntry[]): DecodableSentence {
  const practicedSet = new Set(practicedWords.map((w) => w.id))
  const stages = new Set(practicedWords.map((w) => w.stage))
  const hasMagic = practicedWords.some((w) => w.kind === 'cvce')

  let best = DECODABLE_SENTENCES[0]!
  let bestScore = -1

  for (const s of DECODABLE_SENTENCES) {
    let score = 0
    for (const id of s.targetWordIds) {
      if (practicedSet.has(id)) score += 10
    }
    if (stages.has(s.stage)) score += 3
    if (hasMagic && s.stage >= 6) score += 2
    if (score > bestScore) {
      bestScore = score
      best = s
    }
  }

  return best
}

/**
 * Split a decodable sentence into renderable tokens, tagging every WORD_BANK word
 * so kids can tap individual CVC/CVCe words inside the sentence to hear them aloud!
 */
export function tokenizeDecodableSentence(
  sentence: DecodableSentence,
  practicedWordIds: ReadonlySet<string> = new Set(),
): SentenceToken[] {
  const parts = sentence.en.split(/([A-Za-z]+)/)
  const targetSet = new Set(sentence.targetWordIds)
  return parts
    .filter((p) => p.length > 0)
    .map((text) => {
      const lower = text.toLowerCase()
      if (/^[a-z]+$/.test(lower) && (targetSet.has(lower) || lower in WORD_BY_ID)) {
        return {
          text,
          wordId: lower,
          practiced: practicedWordIds.has(lower),
        }
      }
      return { text }
    })
}
