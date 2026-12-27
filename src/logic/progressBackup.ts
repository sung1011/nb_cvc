import type { StageId } from '../data/wordBank'
import type { RestLimitMinutes } from './restReminder'
import type { SrsDeck } from './spacedReview'

export const BACKUP_PREFIX = 'YQP1:'

export interface BackupPayload {
  v: 1
  stages: StageId[]
  includeExtraWords?: boolean
  roundSize: 5 | 10
  showColorCode: boolean
  showIpa: boolean
  showZh: boolean
  showPictures: boolean
  slowDefault: boolean
  restLimit: RestLimitMinutes
  mastered: string[]
  focus: string[]
  srs: SrsDeck
  stampDays: string[]
  totalSolved: number
  roundsDone: number
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

export function encodeBackup(payload: BackupPayload): string {
  return `${BACKUP_PREFIX}${toBase64Url(JSON.stringify(payload))}`
}

export function decodeBackup(raw: string): BackupPayload | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith(BACKUP_PREFIX)) return null
  try {
    const json = fromBase64Url(trimmed.slice(BACKUP_PREFIX.length))
    const parsed = JSON.parse(json) as Partial<BackupPayload>
    if (parsed.v !== 1 || !Array.isArray(parsed.stages) || !Array.isArray(parsed.mastered)) {
      return null
    }
    const validStages = parsed.stages.filter(
      (s): s is StageId => typeof s === 'number' && s >= 1 && s <= 7,
    )
    return {
      v: 1,
      stages: validStages.length > 0 ? validStages : [1, 2, 3, 4, 5, 6, 7],
      includeExtraWords: parsed.includeExtraWords === true,
      roundSize: parsed.roundSize === 10 ? 10 : 5,
      showColorCode: parsed.showColorCode !== false,
      showIpa: parsed.showIpa !== false,
      showZh: parsed.showZh !== false,
      showPictures: parsed.showPictures !== false,
      slowDefault: parsed.slowDefault === true,
      restLimit:
        parsed.restLimit === 0 ||
        parsed.restLimit === 10 ||
        parsed.restLimit === 15 ||
        parsed.restLimit === 20
          ? parsed.restLimit
          : 15,
      mastered: parsed.mastered.filter((x): x is string => typeof x === 'string'),
      focus: Array.isArray(parsed.focus)
        ? parsed.focus.filter((x): x is string => typeof x === 'string').slice(0, 12)
        : [],
      srs: parsed.srs && typeof parsed.srs === 'object' ? parsed.srs : {},
      stampDays: Array.isArray(parsed.stampDays)
        ? parsed.stampDays.filter((x): x is string => typeof x === 'string')
        : [],
      totalSolved: typeof parsed.totalSolved === 'number' ? Math.max(0, parsed.totalSolved) : 0,
      roundsDone: typeof parsed.roundsDone === 'number' ? Math.max(0, parsed.roundsDone) : 0,
    }
  } catch {
    return null
  }
}
