export type RestLimitMinutes = 0 | 10 | 15 | 20

export interface RestClock {
  accumulatedSec: number
  lastTickAt: number
}

export const REST_CLOCK_KEY = 'nbCvc.restClock'
export const REST_BREAK_SECONDS = 20
export const AWAY_RESET_MS = 5 * 60 * 1000

export function loadRestClock(now: number = Date.now()): RestClock {
  try {
    const raw = window.localStorage.getItem(REST_CLOCK_KEY)
    if (!raw) return { accumulatedSec: 0, lastTickAt: now }
    const parsed = JSON.parse(raw) as Partial<RestClock>
    const lastTickAt = typeof parsed.lastTickAt === 'number' ? parsed.lastTickAt : now
    const accumulatedSec = typeof parsed.accumulatedSec === 'number' ? Math.max(0, parsed.accumulatedSec) : 0
    if (now - lastTickAt >= AWAY_RESET_MS) {
      return { accumulatedSec: 0, lastTickAt: now }
    }
    return { accumulatedSec, lastTickAt }
  } catch {
    return { accumulatedSec: 0, lastTickAt: now }
  }
}

export function saveRestClock(clock: RestClock): void {
  try {
    window.localStorage.setItem(REST_CLOCK_KEY, JSON.stringify(clock))
  } catch {
    /* ignore quota errors */
  }
}

export function tickRestClock(
  clock: RestClock,
  now: number,
  active: boolean,
  limitMinutes: RestLimitMinutes,
): { next: RestClock; shouldRest: boolean } {
  if (limitMinutes <= 0) {
    return { next: { accumulatedSec: 0, lastTickAt: now }, shouldRest: false }
  }
  const elapsedMs = Math.max(0, now - clock.lastTickAt)
  if (elapsedMs >= AWAY_RESET_MS) {
    return { next: { accumulatedSec: 0, lastTickAt: now }, shouldRest: false }
  }
  if (!active) {
    return { next: { accumulatedSec: clock.accumulatedSec, lastTickAt: now }, shouldRest: false }
  }
  const deltaSec = Math.min(10, elapsedMs / 1000)
  const nextSec = clock.accumulatedSec + deltaSec
  const limitSec = limitMinutes * 60
  return {
    next: { accumulatedSec: nextSec, lastTickAt: now },
    shouldRest: nextSec >= limitSec,
  }
}
