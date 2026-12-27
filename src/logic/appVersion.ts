export interface VersionEntry {
  id: string
  version: string
  date: string
  summary: string
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0)
  const pb = b.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0)
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

export async function fetchVersions(): Promise<VersionEntry[]> {
  try {
    const base = import.meta.env.BASE_URL || '/nb_cvc/'
    const url = `${base.endsWith('/') ? base : `${base}/`}versions.json?t=${Date.now()}`
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const data = (await res.json()) as unknown
    return Array.isArray(data) ? (data as VersionEntry[]) : []
  } catch {
    return []
  }
}

/**
 * Same-origin safe cache & SW purge strictly scoped to /nb_cvc/ and nbCvc-* caches.
 * Preserves localStorage progress and NEVER affects sibling apps on sung1011.github.io.
 */
export async function clearNbCvcCacheAndReload(): Promise<void> {
  try {
    if ('caches' in window) {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.toLowerCase().includes('nbcvc'))
          .map((name) => caches.delete(name)),
      )
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(
        regs
          .filter((reg) => reg.scope.includes('/nb_cvc'))
          .map((reg) => reg.unregister()),
      )
    }
  } catch {
    /* ignore */
  }
  const base = import.meta.env.BASE_URL || '/nb_cvc/'
  const currentParams = new URLSearchParams(window.location.search)
  const mode = currentParams.get('mode')
  const nextParams = new URLSearchParams()
  if (mode) nextParams.set('mode', mode)
  nextParams.set('v', String(Date.now()))
  window.location.replace(`${base}?${nextParams.toString()}`)
}
