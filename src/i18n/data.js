import jaSkillsDocument from '../../data/generated/ja/skills.json'
import sourceIndexDocument from '../../data/generated/source_index.json'
import characterReadingsDocument from '../../data/generated/ja/character_readings.json'
import localizationTermsDocument from '../../data/glossary/localization_terms.json'
import jaRawSkillText from '../generated/ja-raw-skill-text.js'
import roleSkillsDocument from '../../data/souha_role_skills.json'
import { AR_CHARACTER_NAMES } from './ar-character-names.js'
import {
  renderArabicCondition,
  renderArabicDuration,
  renderArabicEffect,
  renderArabicTarget,
  renderArabicText,
} from './ar-render.js'
import { GROUPS, PHRASES, STATUSES, TAGS } from './ar-lexicon.js'
import {
  renderFrenchCondition,
  renderFrenchDuration,
  renderFrenchEffect,
  renderFrenchTarget,
  renderFrenchText,
} from './fr-render.js'
import { resolveJapaneseEntities } from './ja-source.js'
import {
  renderJapaneseCondition,
  renderJapaneseDuration,
  renderJapaneseEffect,
  renderJapaneseTarget,
  renderJapaneseText,
} from './ja-render.js'

const JA_SKILLS = jaSkillsDocument.skills || {}
const SOURCE_INDEX = sourceIndexDocument.skills || {}
const JA_READINGS = characterReadingsDocument.characters || {}
// Exact raw STBL rows for every textId the runtime datasets reference; see
// scripts/generate_ja_raw_skill_text.mjs.
const JA_RAW_SKILL_NAMES = Object.fromEntries(Object.entries(jaRawSkillText).map(([id, [name]]) => [id, name]))
const JA_RAW_SKILL_DESCRIPTIONS = Object.fromEntries(Object.entries(jaRawSkillText).map(([id, [, desc]]) => [id, desc]))
const ROLE_SKILL_TEXT_IDS = Object.fromEntries(
  (roleSkillsDocument.skills || [])
    .map((row) => [row?.skill?.cwId, row?.skill?.textId])
    .filter(([cwId, textId]) => Number.isInteger(cwId) && Number.isInteger(textId)),
)
/**
 * Character names on Arabic pages.
 *
 * POLICY: every character keeps its canonical Latin name.
 *
 * The previous implementation carried Arabic spellings for 20 of 208
 * characters, which made rosters, the Party Builder and the tier list
 * alternate unpredictably between Arabic and Latin within a single row, while
 * still sorting by the English name. A partial set is worse than either
 * consistent option, and inventing 188 unverified transliterations would risk
 * misidentifying generals. Latin names are also what the effect and condition
 * text references, so one form is now used everywhere.
 *
 * If a fully reviewed Arabic name set is ever produced, reintroduce it here as
 * a complete map rather than a partial one.
 */
// Owner policy 2026-08-30: a complete Arabic name set now exists.
// See src/i18n/ar-character-names.js.

/**
 * Canonical shared terminology, exposed for tooling and tests.
 *
 * The maintained glossary stays authoritative; the lexicon supplies the game
 * terms the renderer uses. This map is a read-only view over both — it is NOT
 * a substitution table, and nothing at runtime rewrites text word by word.
 */
const CANONICAL_AR_TERMS = Object.fromEntries(
  (localizationTermsDocument.terms || [])
    .filter((term) => term.english && term.arabic)
    .map((term) => [term.english, term.arabic]),
)

const LEXICON_TERMS = { ...TAGS, ...STATUSES, ...GROUPS, ...PHRASES }
const ARABIC_TERMS = { ...LEXICON_TERMS, ...CANONICAL_AR_TERMS }
// Display names can follow Romaji without changing persisted category keys.
const ENGLISH_TERMS = new Map((localizationTermsDocument.terms || [])
  .filter(term => term.runtimeKey && term.english)
  .map(term => [term.runtimeKey, term.english]))

export function japaneseSkillSource(characterId, skillIndex) {
  const key = `${characterId}#${skillIndex}`
  const row = SOURCE_INDEX[key]
  if (!row || row.skillId === null || row.skillId === undefined) return null
  const source = JA_SKILLS[String(row.skillId)]
  if (!source) return null
  return {
    ...source,
    skillId: row.skillId,
    status: row.status,
    key,
  }
}

function japaneseSkillSourceById(skillId, textId) {
  if (skillId === null || skillId === undefined) return null
  const source = JA_SKILLS[String(skillId)]
  if (source) return { ...source, skillId, status: 'exact', key: null }
  // Leader/Strategist role skills are stored in the role catalogue with a
  // stable textId, but are not ordinary four-slot rows in cw_skills.map.json.
  // Read those IDs directly from the committed raw STBL artifacts.
  const roleTextId = Number.isInteger(textId) ? textId : ROLE_SKILL_TEXT_IDS[skillId]
  if (Number.isInteger(roleTextId) && JA_RAW_SKILL_NAMES[roleTextId]) {
    return {
      skillId,
      textId: roleTextId,
      name: JA_RAW_SKILL_NAMES[roleTextId],
      desc: JA_RAW_SKILL_DESCRIPTIONS[roleTextId] || '',
      status: 'role_raw',
      key: null,
    }
  }
  return null
}

// Presentation corrections for legacy decompositions. Bare unit qualifiers
// retain their recipient scope; source-specific corrections use verified
// mstUnionConquestSkills.id. Original Japanese descriptions stay untouched.
// Exact row guards prevent applying the correction to another effect/skill.
function sourceEffectRow(skillId, row) {
  const scoped=/^\[(Infantry|Cavalry|Archer|Shield)\]\s+((?:ATK|DEF)\s+(?:Up|Down)\s+\d+(?:\.\d+)?[%％])$/.exec(row?.effect||'')
  if(row?.target==='Other ally'&&scoped) row={...row,target:`Other ally [${scoped[1]}]`,effect:scoped[2]}
  if (skillId === 147) {
    // 不屈の精神: both the immunity and the兵器 attack require 駐屯時.
    if (row?.target === 'Self' && row?.effect === 'Attack Immunity x3' && row?.condition == null) {
      return { ...row, condition: 'When Garrisoning' }
    }
    if (row?.condition === 'When Garrisoning' && row?.target === 'Enemy [General] with highest ATK' && row?.effect === '150% Damage to equipment') {
      return { ...row, target: '1 enemy [Siege Weapon] with highest ATK' }
    }
  }
  // 兵器開発の才: 自身以外 applies to both 歩兵 and 弓兵.
  if (skillId === 148 && row?.condition === 'Per ally [Infantry] / per other ally [Archer] [General]' && row?.effect === 'ATK Up 10%') {
    return { ...row, condition: 'Per other ally [Infantry] / per other ally [Archer] [General]' }
  }
  return row
}

// 味方山の民武将 -> 生存している味方山の民武将; 自身／味方… keeps 自身 unqualified,
// as in the source (自身と生存している味方秦の六大将軍武将).
function japaneseSurvivingTarget(text) {
  const value = String(text || '')
  if (!value || value.includes('生存している')) return value
  if (value.includes('味方')) return value.replace(/味方/g, '生存している味方')
  if (value === '自身') return value
  return `生存している味方${value}${value.endsWith('武将') ? '' : '武将'}`
}

export function localizedSkill(skill, characterId, skillIndex, localeOrCode = 'en') {
  const code = typeof localeOrCode === 'string' ? localeOrCode : localeOrCode?.code || 'en'
  const source = japaneseSkillSource(characterId, skillIndex) || japaneseSkillSourceById(skill?.cwId, skill?.textId)
  const next = { ...skill }
  if (source) {
    next.sourceStatus = 'VERIFIED_ORIGINAL'
    next.sourceSkillId = source.skillId
    if (source.url) next.sourceUrl = source.url
    // Original Japanese is presented with its general references resolved:
    // 味方「{-1:261}」… reads 味方「蒼仁」…. The raw artifact keeps the token.
    next.sourceNameJp = resolveJapaneseEntities(source.name)
    next.descriptionJp = resolveJapaneseEntities(source.desc)
  } else {
    next.sourceStatus = 'UNKNOWN'
  }
  next.displayName = code === 'ja'
    ? (source?.name || skill?.name_jp || skill?.name_en || '名称未設定')
    : code === 'ar'
      ? (skill?.name_en || source?.name || 'مهارة بلا اسم')
      : code === 'fr'
        ? (skill?.name_en || skill?.name || 'Compétence sans nom')
        : (skill?.name_en || skill?.name || 'Unnamed skill')
  // Each field gets its own renderer: a target, a condition and an effect have
  // different grammar even when they share vocabulary. Skill names and
  // descriptions are never rendered here — those stay source-verbatim.
  const RENDERERS = {
    ar: [renderArabicCondition, renderArabicTarget, renderArabicEffect, renderArabicDuration],
    ja: [renderJapaneseCondition, renderJapaneseTarget, renderJapaneseEffect, renderJapaneseDuration],
    fr: [renderFrenchCondition, renderFrenchTarget, renderFrenchEffect, renderFrenchDuration],
  }
  const renderers = RENDERERS[code]
  if (renderers) {
    const [condition, target, effect, duration] = renderers
    next.displayEffects = (skill?.effects || []).map((row) => {
      const displayRow = sourceEffectRow(source?.skillId, row)
      // A bare "Alive"/"Surviving" condition is the source's target filter
      // 生存している味方…, not a "while alive" trigger. Japanese folds it back
      // into the target the way the game writes it.
      const survivingTarget = code === 'ja' && /^(?:while\s+)?(?:alive|surviving)$/i.test(String(displayRow?.condition || '').trim())
      return {
        ...row,
        condition: survivingTarget ? null : condition(displayRow?.condition),
        ...(survivingTarget ? { conditionFoldedIntoTarget: true } : {}),
        target: survivingTarget ? japaneseSurvivingTarget(target(displayRow?.target)) : target(displayRow?.target),
        effect: effect(displayRow?.effect),
        duration: duration(displayRow?.duration),
        // The canonical English effect stays available so the skill card can
        // tell which mechanic a translated word belongs to (see effect-glossary.js).
        sourceEffect: displayRow?.effect ?? null,
      }
    })
  } else {
    next.displayEffects = (skill?.effects || []).map(row=>sourceEffectRow(source?.skillId,row))
  }
  return next
}

export function localizedCharacter(character, localeOrCode = 'en') {
  const code = typeof localeOrCode === 'string' ? localeOrCode : localeOrCode?.code || 'en'
  const skills = (character?.skills || []).map((skill, index) =>
    localizedSkill(skill, character?.id, index, code),
  )
  const roleSkill = character?.roleSkill
    ? localizedSkill(character.roleSkill, character?.id, -1, code)
    : character?.roleSkill
  // French, like English, shows the canonical Latin name — the same spelling
  // TouranKo uses — so a general is searchable and recognisable in both.
  const displayName = code === 'ja'
    ? (character?.name_jp || character?.name_en || '名称未設定')
    : code === 'ar'
      ? (AR_CHARACTER_NAMES[character?.name_en] || character?.name_en || 'جنرال غير معروف')
      : code === 'fr'
        ? (character?.name_en || character?.name_jp || 'Inconnu')
        : (character?.name_en || character?.name_jp || 'Unknown')
  return {
    ...character,
    skills,
    roleSkill,
    displayName,
    displaySecondaryName: character?.name_jp || '',
    sourceReading: JA_READINGS[character?.id] || null,
  }
}

/**
 * Localize a game-data string whose field type is unknown at the call site
 * (filter chips, buff stat labels, condition chips). English uses the glossary's
 * display aliases while preserving the underlying game-data keys.
 */
export function localizedText(value, localeOrCode = 'en') {
  const code = typeof localeOrCode === 'string' ? localeOrCode : localeOrCode?.code || 'en'
  if (code === 'ar') return renderArabicText(value)
  if (code === 'ja') return renderJapaneseText(value)
  if (code === 'fr') return renderFrenchText(value)
  return ENGLISH_TERMS.get(value) ?? value
}

/** Localize a field with known grammar instead of relying on generic inference. */
export function localizedTarget(value, localeOrCode = 'en') {
  const code = typeof localeOrCode === 'string' ? localeOrCode : localeOrCode?.code || 'en'
  if (code === 'ar') return renderArabicTarget(value)
  if (code === 'ja') return renderJapaneseTarget(value)
  if (code === 'fr') return renderFrenchTarget(value)
  return value
}

/** Localize a turn/time/attack count shown outside a skill card. */
export function localizedDuration(value, localeOrCode = 'en') {
  const code = typeof localeOrCode === 'string' ? localeOrCode : localeOrCode?.code || 'en'
  if (code === 'ar') return renderArabicDuration(value)
  if (code === 'ja') return renderJapaneseDuration(value)
  if (code === 'fr') return renderFrenchDuration(value)
  return value
}

export const ARABIC_CHARACTER_NAMES = AR_CHARACTER_NAMES
export { CANONICAL_AR_TERMS }
export { ARABIC_TERMS }
