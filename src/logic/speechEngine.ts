import { PHONEMES, type PhonemeKey } from '../data/phonemes'
import { getPhonemeAudioPath, getWordAudioPath, type WordEntry } from '../data/wordBank'

export type CueKey =
  | 'praise_1'
  | 'praise_2'
  | 'praise_3'
  | 'praise_4'
  | 'magic_cast'
  | 'try_again'
  | 'round_done'
  | 'rest_break'
  | 'daily_done'

export interface SpeechOptions {
  rate?: number
}

export interface BlendSequenceOptions {
  slow?: boolean
  onStep?: (tileIndex: number) => void
  onBlend?: () => void
  onDone?: () => void
}

const retainedUtterances = new Set<SpeechSynthesisUtterance>()

let speechMuted = false
let activeAudio: HTMLAudioElement | null = null
let activeSeqToken = 0

export function setSpeechMuted(muted: boolean): void {
  speechMuted = muted
  if (muted) cancelSpeech()
}

export function isSpeechMuted(): boolean {
  return speechMuted
}

export function resolvePublicUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/nb_cvc/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const clean = relPath.startsWith('/') ? relPath.slice(1) : relPath
  return `${normalizedBase}${clean}`
}

export function cancelSpeech(): void {
  activeSeqToken += 1
  if (activeAudio) {
    try {
      activeAudio.pause()
      activeAudio.onended = null
      activeAudio.onerror = null
    } catch {
      /* ignore */
    }
    activeAudio = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      /* ignore */
    }
  }
}

function pickEnVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  let best: SpeechSynthesisVoice | null = null
  let bestScore = -1
  for (const v of voices) {
    const lang = v.lang.toLowerCase().replace('_', '-')
    if (!lang.startsWith('en')) continue
    let score = 10
    if (v.localService) score += 40
    if (lang === 'en-us') score += 25
    else if (lang.startsWith('en-us')) score += 20
    if (/samantha|ava|allison|jenny|aria|siri|google us/i.test(v.name)) score += 10
    if (/compact|espeak/i.test(v.name)) score -= 8
    if (score > bestScore) {
      bestScore = score
      best = v
    }
  }
  return best
}

function speakFallback(text: string, lang: 'en-US' | 'zh-CN' = 'en-US', rate = 0.9): Promise<void> {
  return new Promise((resolve) => {
    if (
      speechMuted ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      resolve()
      return
    }
    try {
      window.speechSynthesis.cancel()
      const utt = new SpeechSynthesisUtterance(text)
      utt.lang = lang
      utt.rate = rate
      if (lang === 'en-US') {
        const v = pickEnVoice()
        if (v) utt.voice = v
      }
      retainedUtterances.add(utt)
      const done = () => {
        retainedUtterances.delete(utt)
        resolve()
      }
      utt.onend = done
      utt.onerror = done
      window.speechSynthesis.speak(utt)
      window.setTimeout(done, 2600)
    } catch {
      resolve()
    }
  })
}

function playAudioUrl(url: string, rate = 1): Promise<boolean> {
  return new Promise((resolve) => {
    if (speechMuted || typeof window === 'undefined' || typeof Audio === 'undefined') {
      resolve(false)
      return
    }
    try {
      if (activeAudio) {
        activeAudio.pause()
        activeAudio.onended = null
        activeAudio.onerror = null
      }
      const audio = new Audio(url)
      audio.preload = 'auto'
      audio.playbackRate = Math.max(0.6, Math.min(1.4, rate))
      activeAudio = audio
      let settled = false
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        if (activeAudio === audio) activeAudio = null
        resolve(ok)
      }
      audio.onended = () => finish(true)
      audio.onerror = () => finish(false)
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => finish(false))
      }
      window.setTimeout(() => finish(true), 4200)
    } catch {
      resolve(false)
    }
  })
}

export async function playWord(wordId: string, options: SpeechOptions = {}): Promise<void> {
  if (speechMuted) return
  const clean = wordId.toLowerCase()
  const rate = options.rate ?? 1
  const url = resolvePublicUrl(getWordAudioPath(clean))
  const ok = await playAudioUrl(url, rate)
  if (!ok) {
    await speakFallback(wordId, 'en-US', rate * 0.9)
  }
}

export async function playPhoneme(key: PhonemeKey, options: SpeechOptions = {}): Promise<void> {
  if (speechMuted) return
  const url = resolvePublicUrl(getPhonemeAudioPath(key))
  const ok = await playAudioUrl(url, options.rate ?? 1)
  if (!ok) {
    const spec = PHONEMES[key]
    await speakFallback(spec.fallbackText, 'en-US', 0.85)
  }
}

export async function playSentence(
  sentenceId: string,
  fallbackEn: string,
  options: SpeechOptions = {},
): Promise<void> {
  if (speechMuted) return
  const rate = options.rate ?? 1
  const url = resolvePublicUrl(`audio/sentences/${sentenceId}.mp3`)
  const ok = await playAudioUrl(url, rate)
  if (!ok) {
    await speakFallback(fallbackEn, 'en-US', rate * 0.9)
  }
}

const CUE_FALLBACK: Record<CueKey, { text: string; lang: 'en-US' | 'zh-CN' }> = {
  praise_1: { text: 'Great job!', lang: 'en-US' },
  praise_2: { text: 'Awesome!', lang: 'en-US' },
  praise_3: { text: 'Super reading!', lang: 'en-US' },
  praise_4: { text: 'Magic!', lang: 'en-US' },
  magic_cast: { text: 'Magic E!', lang: 'en-US' },
  try_again: { text: 'Try again!', lang: 'en-US' },
  round_done: { text: 'Round complete!', lang: 'en-US' },
  rest_break: { text: '眼睛休息一下，看看远方吧', lang: 'zh-CN' },
  daily_done: { text: '今天的小任务完成啦！', lang: 'zh-CN' },
}

export async function playCue(key: CueKey): Promise<void> {
  if (speechMuted) return
  const url = resolvePublicUrl(`audio/cues/${key}.mp3`)
  const ok = await playAudioUrl(url, 1)
  if (!ok) {
    const fb = CUE_FALLBACK[key]
    await speakFallback(fb.text, fb.lang, 0.95)
  }
}

export function playRandomPraise(): Promise<void> {
  const list: CueKey[] = ['praise_1', 'praise_2', 'praise_3']
  const picked = list[Math.floor(Math.random() * list.length)] ?? 'praise_1'
  return playCue(picked)
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/**
 * Play phoneme-by-phoneme blending sequence synchronized with UI tile highlight callbacks,
 * then blend into the complete word. Returns a cancel function.
 */
export function playBlendSequence(word: WordEntry, options: BlendSequenceOptions = {}): () => void {
  cancelSpeech()
  const token = ++activeSeqToken
  const gap = options.slow ? 220 : 90
  const rate = options.slow ? 0.84 : 1

  void (async () => {
    for (let i = 0; i < word.tiles.length; i += 1) {
      if (token !== activeSeqToken) return
      const tile = word.tiles[i]!
      options.onStep?.(i)
      if (tile.phoneme) {
        await playPhoneme(tile.phoneme, { rate })
      } else {
        await wait(options.slow ? 220 : 120)
      }
      if (token !== activeSeqToken) return
      await wait(gap)
    }
    if (token !== activeSeqToken) return
    await wait(options.slow ? 240 : 140)
    if (token !== activeSeqToken) return
    options.onBlend?.()
    await playWord(word.id, { rate: options.slow ? 0.84 : 1 })
    if (token !== activeSeqToken) return
    options.onDone?.()
  })()

  return () => {
    if (token === activeSeqToken) cancelSpeech()
  }
}
