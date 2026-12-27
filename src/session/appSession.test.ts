import { beforeEach, describe, expect, it } from 'vitest'
import { createAppSession, MAX_FOCUS_WORDS, STORAGE_KEY } from './appSession'

describe('appSession state management & persistence', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('switches stage presets, enforces focus cap, and exports/imports backup', () => {
    const session = createAppSession()
    session.applyStagePreset('magic')
    expect(session.state.activeStages).toEqual([6, 7])

    session.toggleMastered('hop')
    expect(session.masteredSet.value.has('hop')).toBe(true)

    for (let i = 0; i < MAX_FOCUS_WORDS + 2; i += 1) {
      session.toggleFocus(
        ['cat', 'hat', 'bat', 'mat', 'rat', 'cap', 'tap', 'map', 'nap', 'zap', 'can', 'man', 'pan', 'fan'][i]!,
      )
    }
    expect(session.state.focusIds.length).toBe(MAX_FOCUS_WORDS)

    const code = session.exportBackupCode()
    session.resetAllProgress()
    expect(session.state.masteredIds).toEqual([])

    expect(session.importBackupCode(code)).toBe(true)
    expect(session.state.activeStages).toEqual([6, 7])
    expect(session.state.masteredIds).toContain('hop')
  })

  it('unlocks stage badge after practicing threshold words and records outcomes', () => {
    const session = createAppSession()
    const stage1Ids = ['cat', 'hat', 'bat', 'mat', 'rat']
    for (const id of stage1Ids) {
      session.recordOutcome(id, true, 'blend')
    }
    expect(session.stageBadges.value[0]?.unlocked).toBe(true)
    expect(session.state.totalSolved).toBe(5)
    expect(STORAGE_KEY).toBe('nbCvc.v1')
  })
})
