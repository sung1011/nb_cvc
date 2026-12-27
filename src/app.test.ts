import { createApp, nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './app.vue'

describe('App mount, mode navigation, and URL deep-linking tests', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState(null, '', '/nb_cvc/')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [{ id: 'v0.1.1', version: '0.1.1', date: '2026-12-27', summary: 'url modes' }],
      }),
    )
  })

  it('mounts cleanly, syncs ?mode= URL on tab switch, and opens Phonics Atlas', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    expect(window.location.search).toBe('?mode=blend')
    expect(root.textContent).toContain('一起拼')
    expect(root.textContent).toContain('慢速拆读')

    // Click Magic E tab -> URL becomes ?mode=magic
    const magicBtn = root.querySelector('button[aria-label="魔法 E 工坊"]') as HTMLButtonElement | null
    expect(magicBtn).not.toBeNull()
    magicBtn!.click()
    await nextTick()
    expect(window.location.search).toBe('?mode=magic')
    expect(root.textContent).toContain('施放魔法 e')

    // Cast Magic E on first problem!
    const castBtn = root.querySelector('.magic-wand-cta') as HTMLButtonElement | null
    expect(castBtn).not.toBeNull()
    castBtn!.click()
    await nextTick()
    expect(root.textContent).toContain('Next →')

    // Switch through remaining 4 modes and assert ?mode= updates for each
    const expectedModes: [string, string][] = [
      ['元音小耳朵', 'vowel'],
      ['磁贴拼拼乐', 'build'],
      ['音族摩天轮', 'family'],
      ['自己读一读', 'read'],
    ]
    for (const [label, param] of expectedModes) {
      const btn = root.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null
      expect(btn, `missing tab ${label}`).not.toBeNull()
      btn!.click()
      await nextTick()
      expect(window.location.search).toBe(`?mode=${param}`)
    }
    expect(root.textContent).toContain('翻牌听示范音')

    // Open Phonics Atlas -> URL becomes ?mode=atlas
    const atlasBtn = root.querySelector('button[aria-label="词墙与勋章"]') as HTMLButtonElement | null
    expect(atlasBtn).not.toBeNull()
    atlasBtn!.click()
    await nextTick()
    expect(window.location.search).toBe('?mode=atlas')
    expect(root.textContent).toContain('Phonics Atlas · 词墙')
    expect(root.textContent).toContain('hop')
    expect(root.textContent).toContain('hope')

    app.unmount()
    root.remove()
  })

  it('lands directly on the play mode specified in a shared URL (?mode=magic)', async () => {
    // Even if localStorage previously had 'blend', shared URL wins!
    window.localStorage.setItem('nbCvc.v1', JSON.stringify({ activeMode: 'blend' }))
    window.history.replaceState(null, '', '/nb_cvc/?mode=magic')

    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    expect(window.location.search).toBe('?mode=magic')
    expect(root.textContent).toContain('施放魔法 e')

    // Browser popstate back to ?mode=vowel switches immediately
    window.history.replaceState(null, '', '/nb_cvc/?mode=vowel')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await nextTick()
    expect(root.textContent).toContain('只听中间元音')

    app.unmount()
    root.remove()
  })

  it('lands directly on Phonics Atlas when opened with ?mode=atlas', async () => {
    window.history.replaceState(null, '', '/nb_cvc/?mode=atlas')
    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    expect(window.location.search).toBe('?mode=atlas')
    expect(root.textContent).toContain('Phonics Atlas · 词墙')

    app.unmount()
    root.remove()
  })

  it('starts DailyQuestBar collapsed, veils Blend picture until revealed, and hides Magic E listen spoilers', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    // DailyQuestBar starts collapsed as compact trigger pill and expands on click
    expect(root.querySelector('.quest-popover')).toBeNull()
    const trigger = root.querySelector('.quest-trigger') as HTMLButtonElement | null
    expect(trigger).not.toBeNull()
    trigger!.click()
    await nextTick()
    expect(root.querySelector('.quest-popover')).not.toBeNull()

    // Blend picture starts veiled with mystery curtain and unveils on click
    expect(root.querySelector('.word-pic--veiled')).not.toBeNull()
    const pic = root.querySelector('.word-pic') as HTMLElement | null
    pic!.click()
    await nextTick()
    expect(root.querySelector('.word-pic--veiled')).toBeNull()

    // Switch to Magic E, complete problem 0 (cast), advance to problem 1 (listen) -> no spoiler pics on choice cards!
    const magicBtn = root.querySelector('button[aria-label="魔法 E 工坊"]') as HTMLButtonElement
    magicBtn.click()
    await nextTick()
    ;(root.querySelector('.magic-wand-cta') as HTMLButtonElement).click()
    await nextTick()
    ;(root.querySelector('.next-btn') as HTMLButtonElement).click()
    await nextTick()

    const listenCards = root.querySelectorAll('.listen-card')
    expect(listenCards.length).toBe(2)
    expect(root.querySelectorAll('.listen-card .word-pic').length).toBe(0)

    app.unmount()
    root.remove()
  })
})
