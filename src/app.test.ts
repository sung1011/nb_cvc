import { createApp, nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './app.vue'

describe('App mount, 4-step progressive navigation, and URL deep-linking tests', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState(null, '', '/nb_cvc/')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [{ id: 'v0.4.0', version: '0.4.0', date: '2026-12-27', summary: '4 steps' }],
      }),
    )
  })

  it('mounts cleanly with 4 progressive tabs, syncs ?mode= URL on switch, and opens Phonics Atlas', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    expect(root.querySelectorAll('.mode-tab').length).toBe(4)
    expect(root.querySelector('.mode-tab--active')?.getAttribute('aria-current')).toBe('step')
    expect(window.location.search).toBe('?mode=blend')
    expect(root.textContent).toContain('一起拼')
    expect(root.textContent).toContain('慢速拆读')

    // Step 2: Magic E -> URL becomes ?mode=magic
    const magicBtn = root.querySelector('button[aria-label="② 魔法 E"]') as HTMLButtonElement | null
    expect(magicBtn).not.toBeNull()
    magicBtn!.click()
    await nextTick()
    expect(magicBtn!.getAttribute('aria-current')).toBe('step')
    expect(window.location.search).toBe('?mode=magic')
    expect(root.textContent).toContain('施放魔法 e')

    // Cast Magic E on first problem!
    const castBtn = root.querySelector('.magic-wand-cta') as HTMLButtonElement | null
    expect(castBtn).not.toBeNull()
    castBtn!.click()
    await nextTick()
    expect(root.textContent).toContain('Next →')

    // Step 3: Listen & Spell -> URL becomes ?mode=spell (starts with Vowel warm-up!)
    const spellBtn = root.querySelector('button[aria-label="③ 听音拼词"]') as HTMLButtonElement | null
    expect(spellBtn).not.toBeNull()
    spellBtn!.click()
    await nextTick()
    expect(window.location.search).toBe('?mode=spell')
    expect(root.textContent).toContain('只听中间元音')

    // Step 4: Read & Echo -> URL becomes ?mode=read
    const readBtn = root.querySelector('button[aria-label="④ 开口自读"]') as HTMLButtonElement | null
    expect(readBtn).not.toBeNull()
    readBtn!.click()
    await nextTick()
    expect(window.location.search).toBe('?mode=read')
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

  it('lands directly on ?mode=magic and supports legacy ?mode=vowel redirect to ?mode=spell', async () => {
    window.localStorage.setItem('nbCvc.v1', JSON.stringify({ activeMode: 'blend' }))
    window.history.replaceState(null, '', '/nb_cvc/?mode=magic')

    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    expect(window.location.search).toBe('?mode=magic')
    expect(root.textContent).toContain('施放魔法 e')

    // Browser popstate to legacy ?mode=vowel normalizes seamlessly to ?mode=spell
    window.history.replaceState(null, '', '/nb_cvc/?mode=vowel')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await nextTick()
    expect(window.location.search).toBe('?mode=spell')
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

    expect(root.querySelector('.quest-popover')).toBeNull()
    const trigger = root.querySelector('.quest-trigger') as HTMLButtonElement | null
    expect(trigger).not.toBeNull()
    trigger!.click()
    await nextTick()
    expect(root.querySelector('.quest-popover')).not.toBeNull()

    expect(root.querySelector('.word-pic--veiled')).not.toBeNull()
    const pic = root.querySelector('.word-pic') as HTMLElement | null
    pic!.click()
    await nextTick()
    expect(root.querySelector('.word-pic--veiled')).toBeNull()

    const magicBtn = root.querySelector('button[aria-label="② 魔法 E"]') as HTMLButtonElement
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

  it('supports Enter keyboard shortcut to reveal/advance and shows a Decodable Mini-Sentence on RoundComplete', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    // Complete 5-card Blend round via Enter (reveal -> next) x 5
    for (let i = 0; i < 5; i += 1) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await nextTick()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await nextTick()
    }

    expect(root.querySelector('.sentence-card')).not.toBeNull()
    expect(root.querySelectorAll('.sent-word').length).toBeGreaterThanOrEqual(2)
    expect(root.textContent).toContain('拼读小短句')
    expect(root.textContent).toContain('下一步')

    app.unmount()
    root.remove()
  })

  it('resumes seamlessly at question 3 after a simulated page reload and clears checkpoint on round completion', async () => {
    const root1 = document.createElement('div')
    document.body.appendChild(root1)
    const app1 = createApp(App)
    app1.mount(root1)
    await nextTick()

    // Advance from Q1 -> Q2 -> Q3 using Enter (reveal + next x2)
    for (let i = 0; i < 2; i += 1) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await nextTick()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await nextTick()
    }

    const q3WordOnFirstMount = Array.from(root1.querySelectorAll('.tile__letter'))
      .map((el) => el.textContent?.trim() ?? '')
      .join('')
    expect(q3WordOnFirstMount.length).toBeGreaterThanOrEqual(3)

    app1.unmount()
    root1.remove()

    // Simulate full browser reload with a brand-new App instance
    const root2 = document.createElement('div')
    document.body.appendChild(root2)
    const app2 = createApp(App)
    app2.mount(root2)
    await nextTick()

    const q3WordAfterReload = Array.from(root2.querySelectorAll('.tile__letter'))
      .map((el) => el.textContent?.trim() ?? '')
      .join('')
    expect(q3WordAfterReload).toBe(q3WordOnFirstMount)
    expect(root2.textContent).toContain('已恢复上次进度（第 3/5 题）')

    // Finish remaining 3 questions (Q3, Q4, Q5) -> checkpoint clears on completion
    for (let i = 0; i < 3; i += 1) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await nextTick()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await nextTick()
    }
    expect(root2.querySelector('.sentence-card')).not.toBeNull()
    const persisted = JSON.parse(window.localStorage.getItem('nbCvc.v1') ?? '{}')
    expect(persisted.modeCheckpoints?.blend).toBeUndefined()

    app2.unmount()
    root2.remove()
  })
})
