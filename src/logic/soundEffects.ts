/**
 * Warm marimba / storybook chime Web Audio synthesizer.
 * Zero network assets required; respects global mute state and degrades cleanly in tests.
 */

let ctx: AudioContext | null = null
let muted = false

export function setEffectsMuted(value: boolean): void {
  muted = value
}

export function isEffectsMuted(): boolean {
  return muted
}

function getAudioContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) {
    try {
      ctx = new Ctor()
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

export function warmSoundEffects(): void {
  getAudioContext()
}

function playTone(
  freq: number,
  duration: number,
  options: { type?: OscillatorType; gain?: number; delay?: number; slideTo?: number } = {},
): void {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime + (options.delay ?? 0)
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = options.type ?? 'triangle'
  osc.frequency.setValueAtTime(freq, now)
  if (options.slideTo) {
    osc.frequency.exponentialRampToValueAtTime(options.slideTo, now + duration)
  }
  const peak = options.gain ?? 0.16
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peak, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

const PENTATONIC = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99]

/** Crisp wooden marimba tap climbing pentatonic scale by tile index */
export function playTileTap(step = 0): void {
  const freq = PENTATONIC[Math.abs(step) % PENTATONIC.length] ?? 523.25
  playTone(freq, 0.14, { type: 'triangle', gain: 0.15 })
}

/** Playful soft train puff / click when sliding across blend rail */
export function playRailTick(step = 0): void {
  const freq = PENTATONIC[Math.abs(step) % PENTATONIC.length] ?? 440
  playTone(freq, 0.11, { type: 'sine', gain: 0.14 })
}

/** Sparkling upward fairy-dust arpeggio when Magic E zaps a vowel! */
export function playMagicZap(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
  notes.forEach((n, idx) => {
    playTone(n, 0.22, { type: 'sine', gain: 0.12, delay: idx * 0.055 })
  })
}

/** Cheerful storybook correct chime */
export function playCorrectChime(): void {
  playTone(523.25, 0.16, { type: 'triangle', gain: 0.16, delay: 0 })
  playTone(659.25, 0.18, { type: 'triangle', gain: 0.16, delay: 0.09 })
  playTone(783.99, 0.28, { type: 'triangle', gain: 0.18, delay: 0.18 })
}

/** Gentle, non-punishing soft wooden nudge when a tile is wrong */
export function playSoftNudge(): void {
  playTone(260, 0.13, { type: 'sine', gain: 0.12, slideTo: 215 })
}

/** Joyful round-complete xylophone fanfare */
export function playRoundFanfare(): void {
  const notes = [523.25, 587.33, 659.25, 783.99, 1046.5]
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.42 : 0.18, {
      type: 'triangle',
      gain: 0.16,
      delay: idx * 0.095,
    })
  })
}
