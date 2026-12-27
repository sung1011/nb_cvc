import { getPlayModeMeta, PLAY_MODES, type PlayKind } from './playKind'

export type UrlTarget =
  | { screen: 'play'; mode: PlayKind }
  | { screen: 'atlas' }

const VALID_MODES = new Set<string>(PLAY_MODES.map((m) => m.id))

const MODE_ALIASES: Record<string, PlayKind | 'atlas'> = {
  // Step 1: Blend & Rhymes (also keeps legacy ?mode=family links working!)
  blend: 'blend',
  rail: 'blend',
  family: 'blend',
  families: 'blend',
  wheel: 'blend',
  // Step 2: Magic E
  magic: 'magic',
  'magic-e': 'magic',
  magice: 'magic',
  silente: 'magic',
  'silent-e': 'magic',
  // Step 3: Listen & Spell (also keeps legacy ?mode=vowel and ?mode=build links working!)
  spell: 'spell',
  listen: 'spell',
  vowel: 'spell',
  vowels: 'spell',
  build: 'spell',
  builder: 'spell',
  tiles: 'spell',
  // Step 4: Read & Echo
  read: 'read',
  echo: 'read',
  // Atlas
  atlas: 'atlas',
  words: 'atlas',
  badges: 'atlas',
}

function normalizeToken(raw: string | null | undefined): UrlTarget | null {
  if (!raw) return null
  const key = raw.trim().toLowerCase().replace(/^#\/?/, '')
  const mapped = MODE_ALIASES[key] ?? (VALID_MODES.has(key) ? (key as PlayKind) : undefined)
  if (!mapped) return null
  if (mapped === 'atlas') return { screen: 'atlas' }
  return { screen: 'play', mode: mapped }
}

/**
 * Parse a direct play-mode or atlas target from URL query (?mode=magic) or hash (#magic).
 */
export function parseUrlTarget(search: string, hash = ''): UrlTarget | null {
  try {
    const params = new URLSearchParams(search)
    const fromParam = normalizeToken(params.get('mode') ?? params.get('play'))
    if (fromParam) return fromParam
  } catch {
    /* ignore malformed search */
  }
  return normalizeToken(hash)
}

export function targetToParamValue(target: UrlTarget): string {
  return target.screen === 'atlas' ? 'atlas' : target.mode
}

export function targetToDocumentTitle(target: UrlTarget): string {
  if (target.screen === 'atlas') return '词墙与勋章 · 一起拼'
  const meta = getPlayModeMeta(target.mode)
  return `${meta.titleZh} · 一起拼`
}

export function buildTargetUrl(currentHref: string, target: UrlTarget): string {
  const url = new URL(currentHref)
  url.searchParams.set('mode', targetToParamValue(target))
  url.searchParams.delete('play')
  url.searchParams.delete('v')
  if (normalizeToken(url.hash)) {
    url.hash = ''
  }
  return `${url.pathname}${url.search}${url.hash}`
}

export function syncBrowserUrl(target: UrlTarget, method: 'push' | 'replace' = 'replace'): void {
  if (typeof window === 'undefined') return
  try {
    const nextRelative = buildTargetUrl(window.location.href, target)
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (nextRelative !== currentRelative) {
      if (method === 'push') {
        window.history.pushState(null, '', nextRelative)
      } else {
        window.history.replaceState(null, '', nextRelative)
      }
    }
    document.title = targetToDocumentTitle(target)
  } catch {
    /* ignore restricted history environments */
  }
}
