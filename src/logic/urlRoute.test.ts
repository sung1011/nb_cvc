import { describe, expect, it } from 'vitest'
import { buildTargetUrl, parseUrlTarget, targetToDocumentTitle } from './urlRoute'

describe('urlRoute direct play-mode deep linking', () => {
  it('parses all 6 play modes and atlas from ?mode= query and aliases', () => {
    expect(parseUrlTarget('?mode=blend')).toEqual({ screen: 'play', mode: 'blend' })
    expect(parseUrlTarget('?mode=magic')).toEqual({ screen: 'play', mode: 'magic' })
    expect(parseUrlTarget('?mode=vowel')).toEqual({ screen: 'play', mode: 'vowel' })
    expect(parseUrlTarget('?mode=build')).toEqual({ screen: 'play', mode: 'build' })
    expect(parseUrlTarget('?mode=family')).toEqual({ screen: 'play', mode: 'family' })
    expect(parseUrlTarget('?mode=read')).toEqual({ screen: 'play', mode: 'read' })
    expect(parseUrlTarget('?mode=atlas')).toEqual({ screen: 'atlas' })

    // Friendly aliases & hash fallback
    expect(parseUrlTarget('?mode=silent-e')).toEqual({ screen: 'play', mode: 'magic' })
    expect(parseUrlTarget('', '#vowel')).toEqual({ screen: 'play', mode: 'vowel' })
    expect(parseUrlTarget('?mode=unknown')).toBeNull()
    expect(parseUrlTarget('')).toBeNull()
  })

  it('builds clean relative GitHub Pages URLs preserving unrelated params and cleaning hash aliases', () => {
    expect(
      buildTargetUrl('https://sung1011.github.io/nb_cvc/?v=123#magic', {
        screen: 'play',
        mode: 'magic',
      }),
    ).toBe('/nb_cvc/?mode=magic')

    expect(
      buildTargetUrl('https://sung1011.github.io/nb_cvc/?mode=blend&utm=share', {
        screen: 'atlas',
      }),
    ).toBe('/nb_cvc/?mode=atlas&utm=share')
  })

  it('produces readable Chinese document titles per mode', () => {
    expect(targetToDocumentTitle({ screen: 'play', mode: 'magic' })).toBe('魔法 E 工坊 · 一起拼')
    expect(targetToDocumentTitle({ screen: 'atlas' })).toBe('词墙与勋章 · 一起拼')
  })
})
