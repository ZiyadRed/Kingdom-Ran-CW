import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import build from '../docs/character-integrity/banner-build.json'
import { ALL, CHAR_BY_ID } from './core.jsx'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
// Canvas size and alpha flag from the extended WebP header.
const header = bytes => ({
  type: bytes.toString('ascii', 0, 4) + bytes.toString('ascii', 8, 16),
  width: bytes.readUIntLE(24, 3) + 1,
  height: bytes.readUIntLE(27, 3) + 1,
  alpha: Boolean(bytes[20] & 0x10),
})
const files = character => {
  const path = character.image.split('?')[0]
  return [readFileSync(`public${path}`), readFileSync(`public${path.replace('/persos/', '/persos/thumbs/')}`)]
}
const withBanner = ALL.filter(character => character.image)

describe('general banners', () => {
  it('are full size, transparent around the frame and light enough for the gallery', () => {
    for (const character of withBanner) {
      const [full, thumb] = files(character)
      expect(header(full), character.id).toEqual({ type: 'RIFFWEBPVP8X', width: 626, height: 880, alpha: true })
      expect(header(thumb), character.id).toEqual({ type: 'RIFFWEBPVP8X', width: 320, height: 450, alpha: true })
      // Sharper art must not make the archive slower to load.
      expect(full.length, `${character.id} full card bytes`).toBeLessThanOrEqual(build.budget.fullBytes)
      expect(thumb.length, `${character.id} thumbnail bytes`).toBeLessThanOrEqual(build.budget.thumbnailBytes)
    }
  })

  it('match the build record, with a form that belongs to the general', () => {
    for (const [id, record] of Object.entries(build.banners)) {
      const character = CHAR_BY_ID[id]
      const [full, thumb] = files(character)
      expect(character.source.generalIds, id).toContain(record.generalId)
      expect(sha256(full), id).toBe(record.sha256)
      expect(sha256(thumb), id).toBe(record.thumbnailSha256)
      expect(existsSync(`public/og/characters/${id}.jpg`), id).toBe(true)
    }
  })
})
