import { getWordArtPath, getWordAudioPath, type WordEntry } from '../data/wordBank'
import { resolvePublicUrl } from './speechEngine'

const warmedImages = new Set<string>()
const warmedAudio = new Set<string>()

/**
 * Quietly pre-warm the illustration and word MP3 for upcoming cards so clicking "下一题"
 * renders art and plays pronunciation with zero perceptible delay.
 */
export function preloadWordAssets(words: readonly (WordEntry | null | undefined)[]): void {
  if (typeof window === 'undefined') return
  for (const w of words) {
    if (!w) continue
    const artUrl = resolvePublicUrl(getWordArtPath(w.id))
    if (!warmedImages.has(artUrl) && typeof Image !== 'undefined') {
      warmedImages.add(artUrl)
      try {
        const img = new Image()
        img.decoding = 'async'
        img.src = artUrl
      } catch {
        /* ignore */
      }
    }

    const audUrl = resolvePublicUrl(getWordAudioPath(w.id))
    if (!warmedAudio.has(audUrl) && typeof fetch === 'function') {
      warmedAudio.add(audUrl)
      fetch(audUrl, { cache: 'force-cache' }).catch(() => {
        warmedAudio.delete(audUrl)
      })
    }
  }
}

export function resetPreloadCacheForTest(): void {
  warmedImages.clear()
  warmedAudio.clear()
}
