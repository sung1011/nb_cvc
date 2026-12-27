import { createApp, nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './app.vue'

describe('App mount and mode navigation smoke tests', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [{ id: 'v0.1.0', version: '0.1.0', date: '2026-12-26', summary: 'init' }],
      }),
    )
  })

  it('mounts cleanly, switches across all 6 play modes, and opens Phonics Atlas', async () => {
    const root = document.createElement('div')
    document.body.appendChild(root)
    const app = createApp(App)
    app.mount(root)
    await nextTick()

    expect(root.textContent).toContain('一起拼')
    expect(root.textContent).toContain('慢速拆读')

    // Click Magic E tab
    const magicBtn = root.querySelector('button[aria-label="魔法 E 工坊"]') as HTMLButtonElement | null
    expect(magicBtn).not.toBeNull()
    magicBtn!.click()
    await nextTick()
    expect(root.textContent).toContain('施放魔法 e')

    // Cast Magic E on first problem!
    const castBtn = root.querySelector('.magic-wand-cta') as HTMLButtonElement | null
    expect(castBtn).not.toBeNull()
    castBtn!.click()
    await nextTick()
    expect(root.textContent).toContain('Next →')

    // Switch through remaining 4 modes
    for (const label of ['元音小耳朵', '磁贴拼拼乐', '音族摩天轮', '自己读一读']) {
      const btn = root.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null
      expect(btn, `missing tab ${label}`).not.toBeNull()
      btn!.click()
      await nextTick()
    }
    expect(root.textContent).toContain('翻牌听示范音')

    // Open Phonics Atlas
    const atlasBtn = root.querySelector('button[aria-label="词墙与勋章"]') as HTMLButtonElement | null
    expect(atlasBtn).not.toBeNull()
    atlasBtn!.click()
    await nextTick()
    expect(root.textContent).toContain('Phonics Atlas · 词墙')
    expect(root.textContent).toContain('hop')
    expect(root.textContent).toContain('hope')

    app.unmount()
    root.remove()
  })
})
