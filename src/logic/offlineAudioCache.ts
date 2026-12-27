import {
  DECODABLE_SENTENCES,
  getSentenceAudioPath,
} from '../data/decodableSentences'
import { ALL_PHONEME_KEYS } from '../data/phonemes'
import {
  STAGES,
  WORD_BANK,
  getPhonemeAudioPath,
  getWordArtPath,
  getWordAudioPath,
} from '../data/wordBank'
import { resolvePublicUrl } from './speechEngine'

const MEDIA_CACHE = 'nbCvc-media-v3'

export interface PrecacheProgress {
  done: number
  total: number
}

export function getAllOfflineMediaUrls(): string[] {
  const urls: string[] = []
  for (const key of ALL_PHONEME_KEYS) {
    urls.push(resolvePublicUrl(getPhonemeAudioPath(key)))
  }
  for (const w of WORD_BANK) {
    urls.push(resolvePublicUrl(getWordAudioPath(w.id)))
    urls.push(resolvePublicUrl(getWordArtPath(w.id)))
  }
  for (const s of DECODABLE_SENTENCES) {
    urls.push(resolvePublicUrl(getSentenceAudioPath(s.id)))
  }
  for (const s of STAGES) {
    urls.push(resolvePublicUrl(s.badgeArt))
  }
  urls.push(resolvePublicUrl('art/badges/master.webp'))
  return urls
}

export async function precacheOfflineMedia(
  onProgress?: (p: PrecacheProgress) => void,
): Promise<{ cached: number; total: number }> {
  const urls = getAllOfflineMediaUrls()
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { cached: 0, total: urls.length }
  }
  const cache = await caches.open(MEDIA_CACHE)
  let done = 0
  let cached = 0
  const batchSize = 8
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize)
    await Promise.all(
      batch.map(async (url) => {
        try {
          const hit = await cache.match(url)
          if (hit) {
            cached += 1
          } else {
            const res = await fetch(url)
            if (res.ok) {
              await cache.put(url, res)
              cached += 1
            }
          }
        } catch {
          /* ignore single-item offline failure */
        } finally {
          done += 1
          onProgress?.({ done, total: urls.length })
        }
      }),
    )
  }
  return { cached, total: urls.length }
}
