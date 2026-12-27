export interface RecorderSupportInfo {
  canRecord: boolean
  preferredMimeType: string
  isAppleWebKit: boolean
  isStandalonePwa: boolean
}

const APPLE_MIME_CANDIDATES = [
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/aac',
  'audio/webm;codecs=opus',
  'audio/webm',
] as const

const STANDARD_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
] as const

export function detectAppleWebKit(userAgent = ''): boolean {
  const ua = userAgent || (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  const isIos = /iPad|iPhone|iPod/i.test(ua)
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|Android/i.test(ua)
  return isIos || isSafari
}

export function detectStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  if (nav.standalone === true) return true
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches === true
  } catch {
    return false
  }
}

/**
 * Negotiate the best MediaRecorder MIME type for cross-platform recording + playback.
 * Prioritizes audio/mp4 (AAC) on iOS/Safari & standalone PWAs where WebM playback fails.
 */
export function pickPreferredAudioMimeType(
  isTypeSupported?: (mime: string) => boolean,
  userAgent?: string,
): string {
  const checker =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (m: string) => MediaRecorder.isTypeSupported(m)
      : null)
  if (!checker) return ''

  const list = detectAppleWebKit(userAgent) ? APPLE_MIME_CANDIDATES : STANDARD_MIME_CANDIDATES
  for (const mime of list) {
    try {
      if (checker(mime)) return mime
    } catch {
      /* ignore browser quirks */
    }
  }
  return ''
}

export function getRecorderSupportInfo(): RecorderSupportInfo {
  const hasApi =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  const isAppleWebKit = detectAppleWebKit()
  const isStandalonePwa = detectStandalonePwa()
  const preferredMimeType = hasApi ? pickPreferredAudioMimeType() : ''
  return {
    canRecord: hasApi,
    preferredMimeType,
    isAppleWebKit,
    isStandalonePwa,
  }
}

export function classifyRecorderError(
  err: unknown,
  context: { isSecureContext?: boolean; isStandaloneIos?: boolean } = {},
): string {
  if (context.isSecureContext === false) {
    return '录音需要 HTTPS 安全连接，当前可以直接开口读再翻牌核对哦'
  }
  const name =
    err && typeof err === 'object' && 'name' in err && typeof (err as { name?: unknown }).name === 'string'
      ? (err as { name: string }).name
      : ''

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return context.isStandaloneIos
      ? '请在系统设置中允许麦克风权限后再试，或直接大声读出来翻牌核对哦'
      : '未开启麦克风权限，允许后就能录下自己的声音；也可以直接开口跟读哦'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '未检测到麦克风设备，可以直接大声读出来核对哦'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麦克风正被其他应用占用，先直接开口跟读吧'
  }
  if (name === 'NotSupportedError') {
    return '当前浏览器暂不支持录音，直接大声读出来再翻牌核对吧'
  }
  return '暂时无法启动录音，可以直接大声读出来再翻牌核对哦'
}
