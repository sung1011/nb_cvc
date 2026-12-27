import { onActivated, onDeactivated, onMounted, onUnmounted } from 'vue'

export interface PlayShortcutHandlers {
  /** Space bar: replay current word / sound prompt */
  onReplay: () => void
  /** Enter / ArrowRight: advance to next card or primary reveal action */
  onPrimary: () => void
  /** Optional guard (e.g. skip shortcuts when round is finished or modal is open) */
  isEnabled?: () => boolean
}

function isEditableOrControl(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true
  }
  return false
}

function isInteractiveButton(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false
  return Boolean(target.closest('button, a, [role="button"]'))
}

/**
 * Keyboard shortcuts for desktop / iPad keyboard learners:
 * - Space: replay pronunciation (preventing accidental scroll)
 * - Enter / ArrowRight: trigger primary action (reveal / next card)
 * Respects KeepAlive activation so hidden views never intercept keys!
 */
export function usePlayShortcuts(handlers: PlayShortcutHandlers): void {
  let active = true

  function onKeyDown(ev: KeyboardEvent) {
    if (!active) return
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    if (handlers.isEnabled && !handlers.isEnabled()) return
    if (isEditableOrControl(ev.target)) return
    // Do not hijack keys while a modal dialog is open
    if (document.querySelector('[role="dialog"]')) return

    if (ev.code === 'Space' || ev.key === ' ') {
      if (isInteractiveButton(ev.target)) return
      ev.preventDefault()
      handlers.onReplay()
      return
    }

    if (ev.key === 'Enter') {
      if (isInteractiveButton(ev.target)) return
      ev.preventDefault()
      handlers.onPrimary()
      return
    }

    if (ev.key === 'ArrowRight') {
      ev.preventDefault()
      handlers.onPrimary()
    }
  }

  onMounted(() => {
    active = true
    window.addEventListener('keydown', onKeyDown)
  })
  onActivated(() => {
    active = true
  })
  onDeactivated(() => {
    active = false
  })
  onUnmounted(() => {
    active = false
    window.removeEventListener('keydown', onKeyDown)
  })
}
