import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DECODABLE_SENTENCES,
  pickDecodableSentence,
  tokenizeDecodableSentence,
} from './decodableSentences'
import { ALL_PHONEME_KEYS, PHONEMES } from './phonemes'
import {
  CORE_WORD_COUNT,
  EXTRA_WORD_COUNT,
  MAGIC_PAIRS,
  STAGES,
  WORD_BANK,
  WORD_BY_ID,
  getWordsForStages,
} from './wordBank'

const ROOT = path.resolve(__dirname, '../..')

describe('wordBank & media asset integrity', () => {
  it('contains 153 unique valid CVC/CVCe words split cleanly into core and extra tiers across 7 stages', () => {
    expect(WORD_BANK.length).toBe(153)
    expect(CORE_WORD_COUNT).toBe(121)
    expect(EXTRA_WORD_COUNT).toBe(32)
    expect(CORE_WORD_COUNT + EXTRA_WORD_COUNT).toBe(WORD_BANK.length)
    const ids = new Set(WORD_BANK.map((w) => w.id))
    expect(ids.size).toBe(WORD_BANK.length)

    for (const s of STAGES) {
      const stageWords = WORD_BANK.filter((w) => w.stage === s.id)
      expect(stageWords.length).toBeGreaterThanOrEqual(16)
      const coreWords = getWordsForStages([s.id], false)
      expect(coreWords.length).toBeGreaterThanOrEqual(13)
      expect(coreWords.every((w) => w.tier === 'core')).toBe(true)
    }
  })

  it('has 32 symmetric CVC <-> CVCe Magic E pairs including hop <-> hope', () => {
    expect(MAGIC_PAIRS.length).toBe(32)
    const hopHope = MAGIC_PAIRS.find((p) => p.cvc.id === 'hop' && p.cvce.id === 'hope')
    expect(hopHope).toBeDefined()

    for (const pair of MAGIC_PAIRS) {
      expect(pair.cvc.kind).toBe('cvc')
      expect(pair.cvce.kind).toBe('cvce')
      expect(pair.cvc.magicPairId).toBe(pair.cvce.id)
      expect(pair.cvce.magicPairId).toBe(pair.cvc.id)
      expect(pair.cvce.id).toBe(`${pair.cvc.id}e`)
    }
  })

  it('maps every tile phoneme to a valid entry in PHONEMES', () => {
    for (const w of WORD_BANK) {
      expect(w.tiles.length).toBe(w.kind === 'cvc' ? 3 : 4)
      for (const tile of w.tiles) {
        if (tile.role === 'silent-e') {
          expect(tile.phoneme).toBeNull()
        } else {
          expect(tile.phoneme).not.toBeNull()
          expect(PHONEMES[tile.phoneme!]).toBeDefined()
        }
      }
    }
    // Check voiced s in nose/rose and soft g in huge
    expect(WORD_BY_ID.nose?.tiles[2]?.phoneme).toBe('z')
    expect(WORD_BY_ID.rose?.tiles[2]?.phoneme).toBe('z')
    expect(WORD_BY_ID.huge?.tiles[2]?.phoneme).toBe('g_soft')
  })

  it('has all 153 gouache WebP illustrations, 8 badges, 153 word MP3s, and 31 phoneme MP3s on disk', () => {
    for (const w of WORD_BANK) {
      const art = path.join(ROOT, 'public/art/words', `${w.id}.webp`)
      const aud = path.join(ROOT, 'public/audio/words', `${w.id}.mp3`)
      expect(fs.existsSync(art), `missing art: ${w.id}.webp`).toBe(true)
      expect(fs.statSync(art).size).toBeGreaterThan(500)
      expect(fs.existsSync(aud), `missing word audio: ${w.id}.mp3`).toBe(true)
      expect(fs.statSync(aud).size).toBeGreaterThan(500)
    }

    for (const key of ALL_PHONEME_KEYS) {
      const pFile = path.join(ROOT, 'public/audio/phonemes', `${key}.mp3`)
      expect(fs.existsSync(pFile), `missing phoneme audio: ${key}.mp3`).toBe(true)
      expect(fs.statSync(pFile).size).toBeGreaterThan(500)
    }

    for (const s of STAGES) {
      const badge = path.join(ROOT, 'public', s.badgeArt)
      expect(fs.existsSync(badge), `missing badge: ${s.badgeArt}`).toBe(true)
    }
    expect(fs.existsSync(path.join(ROOT, 'public/art/badges/master.webp'))).toBe(true)
  })

  it('keeps package.json, manifest.webmanifest, and versions.json aligned to /nb_cvc/', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
    const versions = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/versions.json'), 'utf8'))
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'),
    )
    expect(versions[0].version).toBe(pkg.version)
    expect(manifest.start_url).toBe('/nb_cvc/')
    expect(manifest.scope).toBe('/nb_cvc/')
  })

  it('has 38 decodable mini-sentences with valid targetWordIds, offline MP3s, smart picking, and word tokenization', () => {
    expect(DECODABLE_SENTENCES.length).toBe(38)
    for (const s of DECODABLE_SENTENCES) {
      expect(s.targetWordIds.length).toBeGreaterThanOrEqual(2)
      for (const tid of s.targetWordIds) {
        expect(WORD_BY_ID[tid], `unknown targetWordId ${tid} in ${s.id}`).toBeDefined()
      }
      const mp3 = path.join(ROOT, 'public/audio/sentences', `${s.id}.mp3`)
      expect(fs.existsSync(mp3), `missing sentence audio: ${s.id}.mp3`).toBe(true)
      expect(fs.statSync(mp3).size).toBeGreaterThan(1200)
    }

    const picked = pickDecodableSentence([WORD_BY_ID.hop!, WORD_BY_ID.hope!, WORD_BY_ID.win!])
    expect(picked.id).toBe('s33_hop_hope')

    const tokens = tokenizeDecodableSentence(picked, new Set(['hope']))
    const hopeTok = tokens.find((t) => t.wordId === 'hope')
    expect(hopeTok?.practiced).toBe(true)
    expect(tokens.some((t) => t.wordId === 'hop')).toBe(true)
  })
})
