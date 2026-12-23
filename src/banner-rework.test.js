import { describe, expect, it } from 'vitest'
import crypto from 'node:crypto'
import fs from 'node:fs'
import audit from '../docs/character-integrity/banner-rework.json'
import { ALL, ARCHIVE_BROWSE_CHARACTERS, ARCHIVE_CHAR_COUNT, searchCharacters } from './core.jsx'
import { versionPublicAsset } from './asset-url.js'

const expectedIds = [
  'yugi', 'kesshi', 'amon', 'jiou', 'douken', 'shishi', 'gii',
  'hyou', 'kei', 'hakukisei', 'roen', 'kou2', 'gotan', 'shuki',
  'maki', 'saizatsu', 'domon', 'miyamoto', 'saji', 'jokan', 'chouko',
]

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

// Canvas size and alpha flag from the extended header of a lossy WebP.
function readExtendedWebp(bytes) {
  expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
  expect(bytes.toString('ascii', 8, 16)).toBe('WEBPVP8X')
  return {
    width: bytes.readUIntLE(24, 3) + 1,
    height: bytes.readUIntLE(27, 3) + 1,
    alpha: Boolean(bytes[20] & 0x10),
  }
}

function readLosslessWebp(bytes) {
  expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
  expect(bytes.toString('ascii', 8, 12)).toBe('WEBP')
  let offset = 12
  while (offset + 8 <= bytes.length) {
    const type = bytes.toString('ascii', offset, offset + 4)
    const size = bytes.readUInt32LE(offset + 4)
    const payload = offset + 8
    if (type === 'VP8L') {
      expect(bytes[payload]).toBe(0x2f)
      const bits = bytes.readUInt32LE(payload + 1)
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >>> 14) & 0x3fff) + 1,
        alpha: Boolean((bits >>> 28) & 1),
      }
    }
    offset = payload + size + (size % 2)
  }
  throw new Error('Lossless WebP payload not found')
}

describe('strict replacement-banner acceptance', () => {
  it('records a decision for all 21 rejected attempts and leaves none on fallback', () => {
    expect(audit.characters.map(entry => entry.id)).toEqual(expectedIds)
    expect(audit.counts).toEqual({
      attempted: 21,
      accepted_new_banner: 3,
      built_from_game_layout: 18,
      accepted_improved_crop: 0,
      keep_fallback_unresolved: 0,
    })
    for (const entry of audit.characters) {
      expect(entry.rejected_attempt.decision, entry.id).toBe('REJECTED')
      expect(entry.rejected_attempt.mode, entry.id).toBe('RGB')
      expect(entry.rejected_attempt.black_edges, entry.id).toBe(true)
      expect(entry.rejected_attempt.outer4_dark_fraction, entry.id).toBeGreaterThan(0.82)
      expect(entry.same_source_crop.salvageable, entry.id).toBe(false)
    }
  })

  it('maps the official transparent banners', () => {
    const accepted = audit.characters.filter(entry => entry.outcome === 'ACCEPTED NEW BANNER')
    // Roen's official LG card arrived with the November 23, 2026 announcement.
    expect(accepted.map(entry => entry.id)).toEqual(['yugi', 'roen', 'domon'])
    for (const entry of accepted) {
      const character = ALL.find(candidate => candidate.id === entry.id)
      const banner = entry.accepted_banner
      expect(character.image, entry.id).toBe(versionPublicAsset(`/persos/${entry.id}.webp`))
      expect(new URL(banner.source_page).hostname).toBe('www.kingdomran.jp')
      // kingdomran.jp serves its uploads from these two official asset hosts.
      expect(['dxqkr1fuhva1u.cloudfront.net', 's3.ap-northeast-1.amazonaws.com']).toContain(new URL(banner.source_url).hostname)
      for (const path of [banner.final_path, banner.thumbnail_path]) {
        const bytes = fs.readFileSync(path)
        expect(bytes.length, path).toBe(banner.bytes)
        expect(sha256(bytes), path).toBe(banner.webp_sha256)
        expect(readLosslessWebp(bytes), path).toEqual({ width: 313, height: 440, alpha: true })
      }
    }
  })

  it('maps the banners built from the game card layout, never the rejected files', () => {
    const built = audit.characters.filter(entry => entry.outcome === 'BUILT FROM GAME CARD LAYOUT')
    expect(built).toHaveLength(18)
    for (const entry of built) {
      const character = ALL.find(candidate => candidate.id === entry.id)
      const banner = entry.built_banner
      expect(character.image, entry.id).toBe(versionPublicAsset(`/persos/${entry.id}.webp`))
      // The card must belong to this general, in a form recorded for them.
      expect(entry.authentic_identity, entry.id).toContainEqual(expect.objectContaining({ generalId: banner.generalId, assetId: banner.assetId }))
      expect(character.source.generalIds, entry.id).toContain(banner.generalId)
      expect(banner.layout, entry.id).toBe(`general_card_rare_${banner.rarity.toLowerCase()}.csb`)
      const full = fs.readFileSync(banner.final_path)
      const thumb = fs.readFileSync(banner.thumbnail_path)
      expect(sha256(full), entry.id).toBe(banner.webp_sha256)
      expect(sha256(thumb), entry.id).toBe(banner.thumbnail_sha256)
      expect(readExtendedWebp(full), entry.id).toEqual({ width: 626, height: 880, alpha: true })
      expect(readExtendedWebp(thumb), entry.id).toEqual({ width: 320, height: 450, alpha: true })
    }
  })

  it('leaves a general without a banner only when the audit says so', () => {
    const unresolved = audit.characters.filter(entry => entry.outcome === 'KEEP FALLBACK / UNRESOLVED').map(entry => entry.id)
    expect(ALL.filter(character => !character.image).map(character => character.id).sort()).toEqual(unresolved.sort())
  })

  it('browses every general with a banner and finds the audited ones through search', () => {
    const browseIds = new Set(ARCHIVE_BROWSE_CHARACTERS.map(character => character.id))
    expect(ARCHIVE_CHAR_COUNT).toBe(ARCHIVE_BROWSE_CHARACTERS.length)
    expect(ARCHIVE_BROWSE_CHARACTERS.every(character => Boolean(character.image))).toBe(true)
    for (const entry of audit.characters) {
      const character = ALL.find(candidate => candidate.id === entry.id)
      expect(browseIds.has(entry.id), entry.id).toBe(Boolean(character.image))
      for (const locale of ['en', 'ja', 'ar', 'fr']) {
        expect(searchCharacters(ALL, character.name_en, locale).map(candidate => candidate.id), `${entry.id} in ${locale}`).toContain(entry.id)
      }
    }
  })
})
