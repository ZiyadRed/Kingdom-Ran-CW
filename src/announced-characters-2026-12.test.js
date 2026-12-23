import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import announcement from '../data/source/announced_characters_2026-12-21.json'
import sourceMap from '../data/source/cw_skills.map.json'
import characterMap from '../data/source/characters.map.json'
import rawSkillNames from '../data/source/ja/skill_name.raw.json'
import rawSkillDescs from '../data/source/ja/skill_desc.raw.json'
import units from '../data/cw_buffs.json'
import teams from '../data/cw_team_buffs.json'
import legacy from '../data/buff_ownership_legacy.json'
import { CHAR_BY_ID, normalizeProgress } from './core.jsx'
import { localizedCharacter } from './i18n/data.js'
import { AR_CHARACTER_NAMES, matchesCharacterName } from './i18n/ar-character-names.js'

const rowsFor = record => record.kind === 'unit'
  ? units[record.category][record.stat]
  : (record.kind === 'army' ? teams.armies : teams.states)[record.category][record.stat]
const buffRecords = [...announcement.verifiedBuffs, ...announcement.announcedBuffs]

describe('December 21 announcement: Choukihaku', () => {
  it('adds Choukihaku as a UR (LG-capable) Zhao shield general with a stable identity', () => {
    for (const source of announcement.characters) {
      const character = CHAR_BY_ID[source.id]
      expect(character.source).toEqual({ characterId: source.characterId, generalIds: source.generalIds })
      expect(characterMap.characters[source.id]).toMatchObject({ characterId: source.characterId, generalIds: source.generalIds, rarityIds: [4, 5], status: 'exact' })
      expect(character).toMatchObject({ country: 'zhao', rarity: source.initialRarity, unit_type: 'Shield', groups: [] })
      for (const query of [character.name_en, character.name_jp, AR_CHARACTER_NAMES[character.name_en], source.rubyJp]) {
        expect(matchesCharacterName(character, query), `${character.id}: ${query}`).toBe(true)
      }
    }
  })

  it('maps the announced CW kit to the Ver8.10.0 master IDs, whose text matches the announcement verbatim', () => {
    const exactIds = { choukihaku: [[906, 905], [907, 906], [389, 389]] }
    for (const source of announcement.characters) {
      const character = CHAR_BY_ID[source.id]
      expect(character.skills.map(skill => skill.name_jp)).toEqual(source.cwSkills.map(skill => skill.nameJp))
      for (const [index, skill] of source.cwSkills.entries()) {
        const [skillId, textId] = exactIds[source.id][index]
        expect(sourceMap.skills[`${source.id}#${index}`]).toMatchObject({
          status: 'exact', characterId: source.characterId, skillId, textId, sourceSlot: index + 1, sourceNameJp: skill.nameJp,
        })
        expect(rawSkillNames.values[textId]).toBe(skill.nameJp)
        expect(rawSkillDescs.values[textId]).toBe(skill.descriptionJp)
      }
    }
    // The shared shield-HP passive is word-for-word canonical skill 389, already carried by Ouken and Keibin.
    const passive = announcement.characters[0].cwSkills[2]
    expect(rawSkillNames.values[389]).toBe(passive.nameJp)
    expect(rawSkillDescs.values[389]).toBe(passive.descriptionJp)
    expect(CHAR_BY_ID.choukihaku.skills[2].effects).toEqual(CHAR_BY_ID.ouken.skills.find(skill => skill.name_jp === passive.nameJp).effects)
  })

  it('renders every CW effect row in Japanese, Arabic and French without English leftovers', () => {
    for (const code of ['ja', 'ar', 'fr']) {
      const character = localizedCharacter(CHAR_BY_ID.choukihaku, code)
      for (const skill of character.skills) {
        for (const row of skill.displayEffects) {
          const text = [row.condition, row.target, row.effect, row.duration].filter(Boolean).join(' ')
          expect(text, `${code}: ${skill.name_jp}`).not.toMatch(/\[|Ally|Surviving|Poison|Recovery|Immunity|Provoke|Max HP|CW battle|\btime\b/)
        }
      }
    }
  })

  it('adds the Zhao DEF and Shield HP Buff Tracker sources as new independent ownership IDs', () => {
    const old = new Set(Object.values(legacy.legacyKeys).flat())
    const saved = normalizeProgress({ buffSources: Object.fromEntries([...old].map(id => [id, true])) })
    for (const record of announcement.verifiedBuffs) expect(record.fieldRow.effectLvB / 10000).toBe(record.value)
    for (const record of buffRecords) {
      const entry = rowsFor(record).find(row => row.ownership_id === record.ownership_id)
      expect(entry).toMatchObject({ character_id: record.character_id, name_jp: '趙季伯', faction: 'zhao', type: 'UR', value: record.value })
      expect(old.has(entry.ownership_id)).toBe(false)
      expect(saved.buffSources[entry.ownership_id]).toBeUndefined()
      const selected = normalizeProgress({ ...saved, buffSources: { ...saved.buffSources, [entry.ownership_id]: true } })
      for (const other of buffRecords) expect(!!selected.buffSources[other.ownership_id]).toBe(other.ownership_id === entry.ownership_id)
    }
    expect(rowsFor(announcement.verifiedBuffs[0]).find(row => row.ownership_id === announcement.verifiedBuffs[0].ownership_id).source_id).toBe('normal:267:1356')
  })

  it('serves the upscaled LG card at the standard banner size with a 320px thumbnail and an OG card', () => {
    for (const { id, artwork } of announcement.characters) {
      expect(CHAR_BY_ID[id].image).toContain(`/persos/${id}.webp`)
      const full = readFileSync(artwork.output)
      const thumb = readFileSync(artwork.thumbnail)
      expect(createHash('sha256').update(full).digest('hex')).toBe(artwork.outputSha256)
      expect(createHash('sha256').update(thumb).digest('hex')).toBe(artwork.thumbnailSha256)
      // VP8X canvas size: 24-bit little-endian (width - 1, height - 1) at bytes 24 and 27.
      const size = buffer => [buffer.readUIntLE(24, 3) + 1, buffer.readUIntLE(27, 3) + 1]
      expect(size(full)).toEqual([artwork.outputWidth, artwork.outputHeight])
      expect(size(thumb)).toEqual([320, 450])
      expect(existsSync(`public/og/characters/${id}.jpg`)).toBe(true)
    }
  })

  it('serves the native LG game icon', () => {
    for (const { id, artwork } of announcement.characters) {
      expect(CHAR_BY_ID[id].icon).toContain('/icons/Choukihaku.webp')
      expect(createHash('sha256').update(readFileSync(artwork.icon.output)).digest('hex')).toBe(artwork.icon.outputSha256)
    }
  })
})
