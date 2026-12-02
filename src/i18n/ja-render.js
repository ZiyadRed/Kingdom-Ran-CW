/**
 * Semantic Japanese renderer for RanHQ's structured game data.
 *
 * SCOPE — read this before changing anything here.
 * Skill NAMES and DESCRIPTIONS are never produced by this module. Those come
 * from the game's own tables verbatim via `ja-source.js`, and paraphrasing them
 * is forbidden by the localization contract. What this module renders is
 * RanHQ's own decomposition of a skill into target / effect / condition /
 * duration triples, which has no counterpart string in the source and was
 * previously shipped to Japanese readers in English.
 *
 * The vocabulary is still the game's: every term in `ja-lexicon.js` was mined
 * from the authoritative descriptions, so a rendered row reads with the same
 * words as the 原文 block directly above it on the card.
 *
 * Structure mirrors `ar-render.js`:
 *
 *     recognise pattern -> extract operands -> build natural Japanese
 *
 * and it shares the same safety rule: an unrecognised string is returned in
 * English, unchanged. Japanese needs no number, gender or article agreement, so
 * the renderer is considerably simpler than the Arabic one.
 */
import {
  DIRECTION,
  GROUPS,
  MAX_FORMS,
  PHRASES,
  QUALIFIERS,
  STATS,
  STATUSES,
  STATUS_ADJECTIVES,
  SUPERLATIVE,
  TAGS,
} from './ja-lexicon.js'
import characterNamesDocument from '../../data/generated/ja/character_names.json'

/**
 * English character name -> Japanese name, so effect text that names an ally
 * reads 味方王賁 rather than 味方「Ouhon」. Built from data/characters, the same
 * source the archive renders from.
 */
const CHARACTER_NAMES = characterNamesDocument.names || {}

/** Resolve a character name to Japanese, or null when it is not a known one. */
function lookupCharacter(raw) {
  const text = String(raw == null ? '' : raw).trim().replace(/^"|"$/g, '')
  // Reiou's source-backed CW6 description names 呉鳳明; GHM is the existing
  // structured row's abbreviation, also resolved in the AR/FR renderers.
  return CHARACTER_NAMES[text==='GHM'?'Gohoumei':text] || null
}

const SLASH = '／'

function buildIndex(source) {
  const index = new Map()
  for (const [key, value] of Object.entries(source)) index.set(key.toLowerCase(), value)
  return index
}

const STAT_INDEX = buildIndex(STATS)
const MAX_INDEX = buildIndex(MAX_FORMS)
const STATUS_INDEX = buildIndex(STATUSES)
const TAG_INDEX = buildIndex(TAGS)
const GROUP_INDEX = buildIndex(GROUPS)
const PHRASE_INDEX = buildIndex(PHRASES)
const QUALIFIER_INDEX = buildIndex(QUALIFIERS)

const clean = (value) => String(value == null ? '' : value).trim()

// The game says 〜が生存している場合 for generals, armies and countries. Only a
// status-state selector (「毒」状態の敵…) has no such clause in the source, so it
// keeps the neutral いる場合.
const presentEnding = (who, predicate) => (
  /present/i.test(predicate) && /状態/.test(who) ? 'いる場合' : '生存している場合'
)

// Keep strict and inclusive HP thresholds distinct. The source uses both
// 50%以下 and 90%未満, and swapping them changes when a skill activates.
const thresholdEnding = (operator) => ({
  '<': '未満', '<=': '以下', '≤': '以下',
  '>': '超', '>=': '以上', '≥': '以上',
})[operator]

/** Look up a stat name, handling a leading "Max ". */
function lookupStat(raw) {
  const text = clean(raw).replace(/\s+/g, ' ')
  if (!text) return null
  const direct = STAT_INDEX.get(text.toLowerCase())
  if (direct) return direct

  const scoped = /^(?:(\d+)\s+)?\[([^\]]+)\]\s+(.+)$/.exec(text)
  if (scoped) {
    const unit = TAG_INDEX.get(scoped[2].toLowerCase())
    const stat = lookupStat(scoped[3])
    if (unit && stat) return `${unit}${scoped[1] ? `${scoped[1]}つ` : ''}の${stat}`
  }

  const infliction = /^(.+) Infliction Rate$/i.exec(text)
  if (infliction) {
    const status = STATUS_INDEX.get(infliction[1].toLowerCase())
    if (status) return `「${status}」付与確率`
  }

  // Parser and stable mechanics can emit any source-backed status resistance.
  // Use the established status vocabulary instead of maintaining a second
  // incomplete list of English resistance aliases.
  const resistance = /^(.+) Resistance$/i.exec(text)
  if (resistance) {
    const status = STATUS_INDEX.get(resistance[1].toLowerCase())
    if (status) return `「${status}」耐性`
  }

  const max = /^max(?:imum)?\s+(.+)$/i.exec(text)
  if (max) {
    // 体力 caps as 体力上限, 士気 as 最大士気 — the game is not uniform here.
    const special = MAX_INDEX.get(max[1].toLowerCase())
    if (special) return special
    const base = STAT_INDEX.get(max[1].toLowerCase())
    if (base) return `最大${base}`
  }
  return null
}

function lookupStatus(raw) {
  return STATUS_INDEX.get(clean(raw).replace(/^"|"$/g, '').toLowerCase()) || null
}

function lookupGroup(raw) {
  return GROUP_INDEX.get(clean(raw).toLowerCase()) || null
}

/** `[General]` -> `武将`. Japanese drops the brackets; they are an English cue. */
function renderTags(text) {
  return String(text).replace(/\[([^\]]+)\]/g, (whole, inner) => {
    const key = inner.trim().toLowerCase()
    const hit = TAG_INDEX.get(key) || GROUP_INDEX.get(key)
    return hit || whole
  }).replace(/\s+/g, '')
}

// A faction in a recipient selector identifies its generals, not the country
// itself. Keep this separate from short faction/filter labels and stat scopes.
const FACTION_TAGS = new Set(['qin', 'zhao', 'wei', 'chu', 'yan', 'han', 'qi', 'ai', 'mountain folk'])
const GENERAL_TAGS = new Set([...FACTION_TAGS, 'infantry', 'cavalry', 'archer', 'archers', 'shield', 'shield soldiers'])
function renderSelectorTags(text) {
  const keys = [...String(text).matchAll(/\[([^\]]+)\]/g)].map(match => match[1].trim().toLowerCase())
  if (!keys.length || keys.some(key => !TAG_INDEX.has(key) && !GROUP_INDEX.has(key))) return null
  const tags = renderTags(text)
  return keys.some(key => GENERAL_TAGS.has(key) || GROUP_INDEX.has(key)) && !keys.includes('general') ? `${tags}武将` : tags
}
const targetCounter = text => /兵器/.test(text) ? 'つ' : '名'

function renderQualifier(inner) {
  const hit = QUALIFIER_INDEX.get(clean(inner).toLowerCase())
  if (hit) return hit
  const max = /^max\s+([\d.,]+%?)$/i.exec(clean(inner))
  if (max) return `最大${max[1]}`
  return null
}

function splitQualifier(text) {
  const match = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(text)
  if (!match) return { body: text, qualifier: null }
  const rendered = renderQualifier(match[2])
  if (!rendered) return { body: text, qualifier: null }
  return { body: match[1].trim(), qualifier: rendered }
}

const VALUE = String.raw`\d[\d.,]*%?`

const DIRECTION_WORDS = {
  up: 'up', increase: 'up',
  down: 'down', decrease: 'down', reduction: 'down',
}
const directionOf = (word) => DIRECTION_WORDS[clean(word).toLowerCase()] || null

const SCOPES = 'Ally|Other ally|Enemy|All ally|All enemy'

function splitClauses(text) {
  return text.split(/(?<!\d)\s*[,/]\s*(?!\d)/).map((s) => s.trim()).filter(Boolean)
}

const trailingValue = (text) => {
  const m = new RegExp(`\\s(${VALUE})$`).exec(text)
  return m ? m[1] : null
}

// ── Effects ─────────────────────────────────────────────────────────────────

function renderEffectBody(body) {
  const phrase = PHRASE_INDEX.get(body.toLowerCase())
  if (phrase) return phrase
  const group = lookupGroup(body)
  if (group) return group

  let match

  match = new RegExp(`^(Morale Cost|Morale Consumption|Squad Damage)\\s+(?:Reduction|Down)\\s+(${VALUE})$`, 'i').exec(body)
  if (match) return `${lookupStat(match[1])}${match[2]}軽減`

  match = new RegExp(`^((?:Material|Coin|Currency|Ore) (?:Cost|Consumption))\\s+(Down|Decrease|Reduction)\\s+(${VALUE})$`, 'i').exec(body)
  if (match) return `${lookupStat(match[1])}${match[3]}減少`

  match = new RegExp(`^%\\s*of\\s+remaining\\s+HP\\s+Damage\\s+(${VALUE})$`, 'i').exec(body)
  if (match) return `残り体力の${match[1]}ダメージ`

  match = new RegExp(`^(\\d+)-Hit\\s+(${VALUE})\\s+Damage$`, 'i').exec(body)
  if (match) return `${match[2]}ダメージ×${match[1]}回`

  match = new RegExp(`^(${VALUE})\\s+Damage\\s+(\\d+)\\s+times?$`, 'i').exec(body)
  if (match) return `${match[1]}ダメージ×${match[2]}回`

  match = new RegExp(`^(${VALUE})\\s+Damage\\s+each$`, 'i').exec(body)
  if (match) return `対象ごとに${match[1]}ダメージ`

  match = new RegExp(`^(${VALUE})\\s+Damage to equipment$`, 'i').exec(body)
  if (match) return `兵器に${match[1]}ダメージ`

  match = new RegExp(`^(${VALUE})\\s+Damage$`, 'i').exec(body)
  if (match) return `${match[1]}ダメージ`

  if (body.includes('+')) {
    const parts = body.split('+').map((s) => s.trim()).filter(Boolean)
    if (parts.length > 1) {
      const rendered = parts.map((part) => renderEffectBody(part))
      if (!rendered.some((p) => p == null)) return rendered.join('＋')
    }
  }

  // "Anti-[Cavalry] ATK Up 5%" -> 騎兵に対する攻撃力5%上昇
  match = new RegExp(
    `^(?:(${SCOPES})\\s+)?(\\[[^\\]]+\\]\\s+)?Anti-(.+)\\s+(Up|Down)\\s+(${VALUE})$`, 'i',
  ).exec(body)
  if (match) {
    const dir = directionOf(match[4])
    const split = splitTrailingStat(match[3])
    if (dir && split) {
      const against = lookupGroup(split.head) || renderTags(split.head)
      const scope = match[1] ? PHRASE_INDEX.get(match[1].toLowerCase()) : ''
      const scopeTag = match[2] ? renderTags(match[2].trim()) : ''
      return `${scope}${scopeTag}${against}に対する${split.stat}${match[5]}${DIRECTION[dir]}`
    }
  }

  match = new RegExp(`^(\\[[^\\]]+\\])\\s+repair\\s+(.+?)\\s+(Up|Down)\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const stat = lookupStat(match[2])
    const dir = directionOf(match[3])
    // Source wording: 消費する…の量を減少 / 修理速度を上昇.
    // The game names the weapon 争覇兵器 (争覇兵器修理時の修理速度).
    if (stat && dir) return `${/^\[Siege Weapons?\]$/i.test(match[1]) ? '争覇' : ''}${renderTags(match[1])}修理時の${stat}${match[4]}${dir === 'down' && /消費量$/.test(stat) ? '減少' : DIRECTION[dir]}`
  }

  match = new RegExp(`^(.+?)\\s+(Up|Down)\\s+vs\\s+(.+?)(?:\\s+(${VALUE}))?$`, 'i').exec(body)
  if (match) {
    const stat = lookupStat(match[1])
    const dir = directionOf(match[2])
    if (stat && dir) {
      const against = TAG_INDEX.get(clean(match[3]).toLowerCase()) || lookupGroup(match[3]) || renderTags(match[3])
      return `${against}に対する${stat}${match[4] || ''}${DIRECTION[dir]}`
    }
  }

  match = new RegExp(`^"?(.+?)"?\\s+Infliction\\s+Rate\\s+(Up|Down)\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const status = lookupStatus(match[1])
    const dir = directionOf(match[2])
    if (status && dir) return `「${status}」付与確率${match[3]}${DIRECTION[dir]}`
  }

  match = new RegExp(`^"?(.+?)"?\\s+Infliction\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const status = lookupStatus(match[1])
    if (status) return `「${status}」付与確率${match[2]}`
  }
  match = /^"?(.+?)"?\s+Infliction$/i.exec(body)
  if (match) {
    const status = lookupStatus(match[1])
    if (status) return `「${status}」付与`
  }

  // "Attack Down Resistance Up 40%" -> 攻撃力低下耐性40%上昇
  match = new RegExp(
    `^(.+?)\\s+(Up|Down)\\s+Resistance(?:\\s+(Up|Down))?\\s+(${VALUE})$`, 'i',
  ).exec(body)
  if (match) {
    const stat = lookupStat(match[1])
    const dir = directionOf(match[2])
    const outer = directionOf(match[3] || 'up')
    if (stat && dir) return `${stat}${DIRECTION[dir]}耐性${match[4]}${DIRECTION[outer]}`
  }

  match = new RegExp(
    `^(${SCOPES})\\s+(\\[[^\\]]+\\])\\s+"?(.+?)"?\\s+Resistance\\s+(${VALUE})$`, 'i',
  ).exec(body)
  if (match) {
    const status = lookupStatus(match[3])
    const scope = PHRASE_INDEX.get(match[1].toLowerCase())
    if (status && scope) return `${scope}${renderTags(match[2])}の「${status}」耐性${match[4]}上昇`
  }

  match = new RegExp(`^"?(.+?)"?\\s+Resistance(?:\\s+(Up|Down))?\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const status = lookupStatus(match[1])
    const stat = status ? `「${status}」` : lookupStat(match[1])
    if (stat) return `${stat}耐性${match[3]}${DIRECTION[directionOf(match[2] || 'up')]}`
  }

  match = new RegExp(
    `^(${SCOPES})\\s+(\\[[^\\]]+\\])\\s+(.+?)\\s+(Up|Down)\\s+(${VALUE})$`, 'i',
  ).exec(body)
  if (match) {
    const stat = lookupStat(match[3])
    const dir = directionOf(match[4])
    const scope = PHRASE_INDEX.get(match[1].toLowerCase())
    if (stat && dir && scope) return `${scope}${renderTags(match[2])}の${stat}${match[5]}${DIRECTION[dir]}`
  }

  match = new RegExp(`^(${SCOPES})\\s+(\\[[^\\]]+\\])\\s+"?(.+?)"?\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const status = lookupStatus(match[3])
    const scope = PHRASE_INDEX.get(match[1].toLowerCase())
    if (status && scope) return `${scope}${renderTags(match[2])}に「${status}」${match[4]}`
  }

  match = new RegExp(`^(?:(\\d+)\\s+)?(\\[[^\\]]+\\])\\s+(.+?)\\s+(Up|Down)\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const stat = lookupStat(match[3])
    const dir = directionOf(match[4])
    const tags = renderSelectorTags(match[2])
    if (stat && dir && tags) return `${tags}${match[1] ? `${match[1]}${targetCounter(tags)}` : ''}の${stat}${match[5]}${DIRECTION[dir]}`
  }

  match = /^(.+?)\s+significantly\s+(Up|Down)$/i.exec(body)
  if (match) {
    const stat = lookupStat(match[1])
    const dir = directionOf(match[2])
    if (stat && dir) return `${stat}が大幅に${DIRECTION[dir]}`
  }

  match = new RegExp(`^(.+?)\\s+(Up|Down)\\s+additional\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const stat = lookupStat(match[1])
    const dir = directionOf(match[2])
    if (stat && dir) return `${stat}がさらに${match[3]}${DIRECTION[dir]}`
  }

  // The dominant family: "{STAT} Up 20%" -> 攻撃力20%上昇
  match = new RegExp(`^(.+?)\\s+(Up|Down|Increase|Decrease|Reduction)\\s+(${VALUE})$`, 'i').exec(body)
  if (match) {
    const stat = lookupStat(match[1])
    const dir = directionOf(match[2])
    if (stat && dir) return `${stat}${match[3]}${DIRECTION[dir]}`
  }

  match = /^(.+?)\s+(Up|Down|Increase|Decrease|Reduction)$/i.exec(body)
  if (match) {
    const stat = lookupStat(match[1])
    const dir = directionOf(match[2])
    if (stat && dir) return `${stat}${DIRECTION[dir]}`
  }

  match = /^(.+?)\s*[x×]\s*(\d+)$/i.exec(body)
  if (match) {
    const inner = renderEffectBody(match[1].trim())
    if (inner) return `${inner}×${match[2]}回`
  }

  // "Guard 60%" / "HP Recovery 20%" — a status or stat with a bare value.
  // Bare Dodge Chance rows are the source's 見切り state. An explicit Evasion
  // Up/Down row above changes 回避率 instead; these are distinct mechanics.
  match = new RegExp(`^(?:Dodge Chance|Evasion \\(Dodge Chance\\))\\s+(${VALUE})$`, 'i').exec(body)
  if (match) return `見切り${match[1]}`
  match = new RegExp(`^"?(.+?)"?\\s*(${VALUE})$`, 'i').exec(body)
  if (match) {
    const status = lookupStatus(match[1])
    if (status) {
      // These percentages describe whether a state is inflicted. Guard and
      // 見切り percentages describe its strength, so keep those separate.
      const inflicted = /^(?:Provoke|Poison|Severe Poison|Burn|Illusion|Paralysis|Confusion|Betrayal|Rampage|Fear|Reckless|(?:Normal |Skill )?Attack Seal|HP Seal)$/i.test(match[1].replace(/^"|"$/g, '').trim())
      return inflicted && /%$/.test(match[2]) ? `「${status}」付与確率${match[2]}` : `${status}${match[2]}`
    }
    const stat = lookupStat(match[1])
    if (stat) return `${stat}${match[2]}`
  }

  const bare = lookupStatus(body)
  if (bare) return bare
  return null
}

function splitTrailingStat(text) {
  const parts = clean(text).split(/\s+/)
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    const stat = lookupStat(parts.slice(i).join(' '))
    if (stat) return { head: parts.slice(0, i).join(' '), stat }
  }
  return null
}

function renderEffectClause(text) {
  const raw = clean(text)
  if (!raw) return null
  const { body, qualifier } = splitQualifier(raw)
  const rendered = renderEffectBody(body)
  if (!rendered) return null
  return qualifier ? `${rendered}（${qualifier}）` : rendered
}

export function renderJapaneseEffect(value) {
  const raw = clean(value)
  if (!raw) return value
  const namedStatus=/^Enemy ((?:"[^"]+"\s*,\s*)*"[^"]+") "([^"]+)" (\d+%)$/.exec(raw)
  if(namedStatus){
    const names=namedStatus[1].match(/"[^"]+"/g).map(lookupCharacter)
    const status=lookupStatus(namedStatus[2])
    if(names.every(Boolean)&&status) return `${namedStatus[3]}の確率で敵${names.map(name=>`「${name}」`).join('')}に「${status}」状態を付与`
  }

  const segments = splitClauses(raw)
  if (segments.length === 1) return renderEffectClause(raw) ?? value

  const carried = trailingValue(segments[segments.length - 1])
  const framed = new RegExp(
    `^(.+?)\\s+(Infliction Rate(?:\\s+(?:Up|Down))?|Infliction|Resistance(?:\\s+(?:Up|Down))?)\\s+(${VALUE})$`, 'i',
  ).exec(segments[segments.length - 1])
  const sharedFrame = framed ? `${framed[2]} ${framed[3]}` : null

  const rendered = segments.map((segment, index) => {
    if (trailingValue(segment) || !carried) return renderEffectClause(segment)
    // A modeled resistance already includes 耐性. Copying a shared Resistance
    // frame onto "Confusion Resistance" would produce 耐性耐性.
    const bare = index < segments.length - 1 && lookupStatus(segment)
    return renderEffectClause(sharedFrame && bare ? `${segment} ${sharedFrame}` : `${segment} ${carried}`)
  })
  if (rendered.some((part) => part == null)) return value
  return rendered.join('、')
}

// ── Targets ─────────────────────────────────────────────────────────────────

function renderTargetClause(text) {
  const raw = clean(text)
  if (!raw) return null
  if (raw === 'Ally [Leader]') return '味方争覇総大将'
  if (raw === 'Ally [Strategist]') return '味方争覇軍師'
  if (raw === 'Enemy [Leader]') return '敵争覇総大将'
  const versusConfused = /^(.+?)\s+vs\s+confused\s+enemy\s+\[General\]$/i.exec(raw)
  if (versusConfused) {
    const inner = renderTargetClause(versusConfused[1])
    if (inner) return `${inner}（対「錯乱」状態の敵武将）`
  }
  const named=lookupCharacter(raw)
  if(named) return named

  const phrase = PHRASE_INDEX.get(raw.toLowerCase())
  if (phrase) return phrase

  let match

  // "1 poisoned enemy [General]" -> 毒状態の敵武将1名
  match = /^(\d+|All)\s+(poisoned|burned|feared|confused|paralysed|paralyzed)\s+enemy\s*(.*)$/i.exec(raw)
  if (match) {
    const adj = STATUS_ADJECTIVES[match[2].toLowerCase()]
    const tags = renderTags(clean(match[3]))
    if (/^all$/i.test(match[1])) return `${adj}敵全${tags || '武将'}`
    return `${adj}敵${tags || '武将'}${match[1]}名`
  }

  // "1 enemy [General]" -> 敵武将1名 (the game's own phrasing)
  match = /^(\d+)\s+enemy\s*((?:\[[^\]]+\]\s*)*)$/i.exec(raw)
  if (match) {
    const tags = match[2] ? renderSelectorTags(match[2]) : '武将'
    if (tags) return `敵${tags}${match[1]}${targetCounter(tags)}`
  }

  match = /^(\d+)\s+(\[[^\]]+\])\s+enemy$/i.exec(raw)
  if (match) {
    const tags = renderSelectorTags(match[2])
    if (tags) return `敵${tags}${match[1]}${targetCounter(tags)}`
  }

  match = /^All\s+(enemy|ally)\s*(.*)$/i.exec(raw)
  if (match) {
    const rest = clean(match[2])
    const head = /enemy/i.test(match[1]) ? '敵全' : '味方全'
    if (rest && !/^(\[[^\]]+\]\s*)*$/.test(rest)) {
      const group = lookupGroup(rest)
      if (group) return `${/enemy/i.test(match[1]) ? '敵' : '味方'}${group}全武将`
    }
    const tags = rest ? renderSelectorTags(rest) : '武将'
    if (!tags) return null
    if (/国武将$/.test(tags)) return `${/enemy/i.test(match[1]) ? '敵' : '味方'}${tags.slice(0, -2)}全武将`
    return `${head}${tags}`
  }

  match = /^(\[[^\]]+\])\s+repair$/i.exec(raw)
  if (match) return `${renderTags(match[1])}の修理`

  match = /^Ally\s+(attack|defense)\s*(.*)$/i.exec(raw)
  if (match) {
    if (/^\[Siege Weapon\]$/i.test(clean(match[2]))) return `味方${/attack/i.test(match[1]) ? '攻撃' : '防衛'}兵器`
    return null
  }

  match = /^Surviving\s+(.+)$/i.exec(raw)
  if (match) {
    const inner = renderTargetClause(match[1])
    if (inner) return `生存している${inner}`
  }

  match = /^(\[[^\]]+\])\s+(Unit|Army|Squad)$/i.exec(raw)
  if (match) return renderTags(match[1])

  match = /^(.+?)\s+of\s+(.+)$/i.exec(raw)
  if (match) {
    const group = lookupGroup(match[1])
    const where = TAG_INDEX.get(clean(match[2]).toLowerCase())
    if (group && where) return `${where}の${group}`
  }

  // "Ally Kanki Army [General]" -> 味方桓騎軍武将
  match = /^(Other ally|Ally|Enemy)\s+(.+)$/i.exec(raw)
  if (match) {
    const head = PHRASE_INDEX.get(match[1].toLowerCase())
    let rest = clean(match[2])
    const tags = []
    while (/\s*\[[^\]]+\]$/.test(rest)) {
      rest = rest.replace(/\s*(\[[^\]]+\])$/, (whole, tag) => { tags.unshift(renderTags(tag)); return '' }).trim()
    }
    const tail = tags.join('')
    if (!rest) {
      const selected = renderSelectorTags(clean(match[2]))
      return selected ? `${head}${selected}` : null
    }

    const unbracketedTag = TAG_INDEX.get(rest.toLowerCase())
    if (unbracketedTag) return `${head}${unbracketedTag}${tail || (GENERAL_TAGS.has(rest.toLowerCase()) ? '武将' : '')}`

    const group = lookupGroup(rest.replace(/\s+members?$/i, ''))
    if (group) return `${head}${group}${tail || '武将'}`

    // "[Gyokuhou] Unit" — the source sometimes brackets the group name instead
    // of writing it plainly, so the trailing-tag loop above cannot reach it.
    const bracketedGroup = /^\[([^\]]+)\]\s+(Unit|Army|Squad)$/i.exec(rest)
    if (bracketedGroup) {
      const bracketed = lookupGroup(`${bracketedGroup[1]} ${bracketedGroup[2]}`)
      if (bracketed) return `${head}${bracketed}${tail || '武将'}`
    }

    // "Six Great Generals of Qin" -> 秦国の六大将軍
    const of = /^(.+?)\s+of\s+(.+)$/i.exec(rest)
    if (of) {
      const ofGroup = lookupGroup(of[1])
      const where = TAG_INDEX.get(clean(of[2]).toLowerCase())
      // 秦の六大将軍 already carries its state; do not render 秦国の秦の六大将軍.
      if (ofGroup && where) return ofGroup.startsWith(`${where.replace(/国$/, '')}の`) ? `${head}${ofGroup}${tail || '武将'}` : `${head}${where}の${ofGroup}${tail}`
    }
    if (/^\[[^\]]+\]$/.test(rest)) {
      const selected = renderSelectorTags(rest + (tail ? '[General]' : ''))
      if (selected) return `${head}${selected}`
    }
    // Named operands resolve through the canonical Japanese names. Unknown
    // participants leave the complete input unchanged at the public boundary.
    if (/^[A-Za-z"' .-]+$/.test(rest) && !/\b(and|or|with|than|besides|both)\b/i.test(rest)) {
      const jp = lookupCharacter(rest)
      return jp ? `${head}${jp}${tail}` : null
    }
    return null
  }

  return null
}

function renderTargetTail(text) {
  const raw = clean(text)
  if (!raw) return null
  const full = renderTargetClause(raw)
  if (full) return full
  const other = /^Other\s+(.+)$/i.exec(raw)
  if (other) {
    const inner = renderTargetTail(other[1])
    return inner ? `自身以外の${inner}` : null
  }
  const group = lookupGroup(raw)
  if (group) return group
  if (/^(\[[^\]]+\]\s*)+$/.test(raw)) return renderTags(raw)
  return null
}

function renderScopedTargetTail(text, expression) {
  const raw = clean(text)
  const scope = /^(?:Surviving\s+)?(?:Other ally|Ally|Enemy)\b/i.exec(expression)?.[0]
  if (scope && !/^(?:Surviving|Other ally|Ally|Enemy|Self|Gate|Passing)\b/i.test(raw)) {
    const inherited = /^Other\s+/i.test(raw) && /ally$/i.test(scope)
      ? `Other ally ${raw.replace(/^Other\s+/i, '')}`
      : `${scope} ${raw}`
    const rendered = renderTargetExpression(inherited)
    if (rendered) return rendered
  }
  return renderTargetExpression(raw) || renderTargetTail(raw)
}

function renderTargetExpression(raw) {
  const survivingNames=/^Surviving ally ((?:"[^"]+"\s*,\s*)+)(?:and )(.+?) \[General\]$/.exec(raw)
  if(survivingNames){
    const names=survivingNames[1].match(/"[^"]+"/g).map(lookupCharacter)
    const group=lookupGroup(survivingNames[2])
    if(names.every(Boolean)&&group) return `生存している味方${names.map(name=>`「${name}」`).join('、')}、${group}武将`
  }
  const versusList=/^(.+?)\s+vs\s+(.+?)\s*\/\s*vs\s+(.+)$/i.exec(raw)
  if(versusList){
    const parts=[`${versusList[1]} vs ${versusList[2]}`,`${versusList[1]} vs ${versusList[3]}`].map(renderTargetExpression)
    if(parts.every(Boolean)) return parts.join(SLASH)
  }
  const each=/^(\d+) each of ((?:\[[^\]]+\]\s*\/?\s*)+)enemy$/i.exec(raw)
  if(each){
    const tags=each[2].match(/\[[^\]]+\]/g)
    if(tags.every(tag=>TAG_INDEX.has(tag.slice(1,-1).toLowerCase()))) return `敵${tags.map(renderTags).join('・')}武将各${each[1]}名`
  }
  const paired=/^(\d+) (\[[^\]]+\])\s*\/\s*(\d+) (\[[^\]]+\]) enemy (\[General\])$/i.exec(raw)
  if(paired) {
    const left = renderSelectorTags(paired[2]+paired[5])
    const right = renderSelectorTags(paired[4]+paired[5])
    if (left && right) return `敵${left}${paired[1]}${targetCounter(left)}${SLASH}敵${right}${paired[3]}${targetCounter(right)}`
  }
  const groupMember=/^(\d+) enemy (.+?) member$/i.exec(raw)
  if(groupMember&&lookupGroup(groupMember[2])) return `敵${lookupGroup(groupMember[2])}武将${groupMember[1]}名`
  const excluded = /^(.*?)\s+other than self$/i.exec(raw)
  if (excluded) {
    const inner = renderTargetExpression(excluded[1])
    if (inner) return `${inner}（自身を除く）`
  }

  const versus = /^(.*?)\s+vs\s+(.+)$/i.exec(raw)
  if (versus) {
    const inner = renderTargetExpression(versus[1])
    const target = clean(versus[2])
    const against = TAG_INDEX.get(target.toLowerCase()) || lookupGroup(target) || renderTargetClause(target) ||
      (/^\[[^\]]+\]$/.test(target) ? renderTags(target) : null)
    if (inner && against) return `${inner}（対${against}）`
  }

  const direct = renderTargetClause(raw)
  if (direct) return direct

  if (/^(\[[^\]]+\][,\s]*)+$/.test(raw)) return renderTags(raw)

  if (/,/.test(raw)) {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean)
    const rendered = parts.map((part, i) => {
      const tail = /^and\s+(.+)$/i.exec(part)
      const body = tail ? tail[1] : part
      return i === 0 ? renderTargetExpression(body) : renderScopedTargetTail(body, raw)
    })
    if (!rendered.some((p) => p == null)) return rendered.join('、')
  }

  const alternative = /^(.+?)\s+or\s+(.+)$/i.exec(raw)
  if (alternative) {
    const left = renderTargetExpression(alternative[1])
    const right = renderScopedTargetTail(alternative[2], raw)
    if (left && right) return `${left}または${right}`
  }

  const conjunction = /^(.+?)\s+and\s+(.+)$/i.exec(raw)
  if (conjunction) {
    const left = renderTargetExpression(conjunction[1])
    const right = renderScopedTargetTail(conjunction[2], raw)
    if (left && right) return `${left}と${right}`
  }

  if (raw.includes('/')) {
    const parts = raw.split('/').map((s) => s.trim()).filter(Boolean)
    const rendered = parts.map((part, i) => (i === 0 ? renderTargetExpression(part) : renderScopedTargetTail(part, raw)))
    if (!rendered.some((p) => p == null)) return rendered.join(SLASH)
  }

  return renderConditionClause(raw)
}

export function renderJapaneseTarget(value) {
  const raw = clean(value)
  if (!raw) return value
  return renderTargetExpression(raw) ?? value
}

// ── Conditions ──────────────────────────────────────────────────────────────

function renderSelectorHead(text) {
  let raw = clean(text)
  if (!raw) return null
  raw = raw.replace(/\benemies\b/gi, 'enemy').replace(/\ballies\b/gi, 'ally').replace(/^The\s+/i, '')

  let match = /^((?:\[[^\]]+\][,\s]*)+)(enemy|ally)?$/i.exec(raw)
  if (match) {
    const parts = match[1].match(/\[[^\]]+\]/g)
    const tags = match[1].includes(',') ? `${parts.map(renderTags).join('・')}武将` : renderSelectorTags(match[1])
    if (!tags) return null
    if (!match[2]) return tags
    return `${/enemy/i.test(match[2]) ? '敵' : '味方'}${tags}`
  }

  match = /^(\S+)\s+(\[[^\]]+\])$/i.exec(raw)
  if (match) {
    const tag = TAG_INDEX.get(match[1].toLowerCase())
    if (tag) return `${tag}${renderTags(match[2])}`
  }

  match = /^(poisoned|burned|feared|confused|paralysed|paralyzed|surviving)\s+(.+)$/i.exec(raw)
  if (match) {
    const inner = renderTargetClause(match[2]) || renderSelectorHead(match[2])
    if (!inner) return null
    if (/surviving/i.test(match[1])) return `生存している${inner}`
    return `${STATUS_ADJECTIVES[match[1].toLowerCase()]}${inner}`
  }

  match = /^(\[[^\]]+\])\s+(enemy|ally)$/i.exec(raw)
  if (match) {
    const tags = renderSelectorTags(match[1])
    if (tags) return `${/enemy/i.test(match[2]) ? '敵' : '味方'}${tags}`
  }

  match = /^(enemy|ally|other ally)\s*(.*)$/i.exec(raw)
  if (match) {
    const head = PHRASE_INDEX.get(match[1].toLowerCase())
    const rest = clean(match[2])
    if (!head) return null
    if (!rest) return head
    if (/^(\[[^\]]+\]\s*)+$/.test(rest)) {
      const tags = renderSelectorTags(rest)
      if (tags) return `${head}${tags}`
    }
    const group = lookupGroup(rest)
    if (group) return `${head}${group}`
    if (/^[A-Za-z"' .-]+$/.test(rest)) {
      const jp = lookupCharacter(rest)
      return jp ? `${head}${jp}` : null
    }
  }
  return null
}

const selector = (text) => renderTargetClause(text) || renderSelectorHead(text)

function renderConditionBody(body) {
  const phrase = PHRASE_INDEX.get(body.toLowerCase())
  if (phrase) return phrase

  let match
  match=/^(.+?)\s+besides self$/i.exec(body)
  if(match){
    const inner=renderConditionBody(match[1])
    if(inner) return `${inner}（自身を除く）`
  }
  match=/^own HP is (\d+%) or higher$/i.exec(body)
  if(match) return `自身の体力が${match[1]}以上`
  match=/^(first|last) (.+?) in formation$/i.exec(body)
  if(match){
    const who=selector(match[2])
    if(who) return `編成順が最も${match[1].toLowerCase()==='first'?'早い':'遅い'}${who}`
  }
  match=/^(.+?) enemy with (highest|lowest) (.+)$/i.exec(body)
  if(match&&lookupGroup(match[1])&&lookupStat(match[3])) return `${lookupStat(match[3])}が${SUPERLATIVE[match[2].toLowerCase()]}敵${lookupGroup(match[1])}武将`
  match=/^Surviving (.+?) when enemies are alive$/i.exec(body)
  if(match&&selector(match[1])) return `敵が生存している場合の生存している${selector(match[1])}`
  match=/^(Other ally|Enemy) (\[[^\]]+\]) or (\[[^\]]+\]) alive$/i.exec(body)
  if(match) {
    const tags = [match[2],match[3]].map(renderSelectorTags)
    if (tags.every(Boolean)) return `${PHRASE_INDEX.get(match[1].toLowerCase())}${tags[0]}または${tags[1]}が生存している場合`
  }

  // "When X" adds the conditional ending only when the inner clause does not
  // already carry one — several rules end in 時 or 場合 by themselves.
  match = /^(?:When|While)\s+(.+)$/i.exec(body)
  if (match) {
    const inner = renderConditionBody(match[1])
    if (inner) return /(?:時|場合|ごと|から|ほど)$/.test(inner) ? inner : `${inner}の場合`
  }

  if (/^CW battle$/i.test(body)) return '同盟争覇戦'
  if (/^Garrisoning$/i.test(body)) return '駐屯時'
  if (/^Attacking$/i.test(body)) return '侵攻時'

  match = /^repairing CW\s*(.*)$/i.exec(body)
  if (match) return `争覇${renderTags(clean(match[1]))}修理時`

  match = /^passing(?:\s+through)?\s+terrain\s*(\[[^\]]+\])?$/i.exec(body)
  // No 通過 in the source; the official FAQ says 森林を通って侵攻すると.
  if (match) return `${match[1] ? `地形【${renderTags(match[1])}】` : '地形'}を通って侵攻する場合`
  match = /^passing(?:\s+through)?\s+(.+?)\s+terrain$/i.exec(body)
  if (match) {
    const terrain = TAG_INDEX.get(clean(match[1]).toLowerCase())
    if (terrain) return `地形【${terrain}】を通って侵攻する場合`
  }

  // "ally Batei and Ryuuto are both alive" — Japanese needs no dual form, but
  // and/or must stay distinct because they are different mechanics.
  match = /^ally\s+(.+?)\s+members?\s+(?:is|are)\s+alive$/i.exec(body)
  if (match) {
    const group = lookupGroup(match[1])
    if (group) return `味方${group}武将が生存している場合`
  }
  match = /^ally\s+(.+?)\s+(?:is|are)(?:\s+both)?\s+(alive|present)$/i.exec(body)
  if (match) {
    const alternative = /\bor\b/i.test(match[1])
    const names = match[1].split(/\s+(?:and|or)\s+/i).map((n) => n.trim()).filter(Boolean)
    const rendered = names.map((n) => lookupGroup(n) || lookupCharacter(n))
    if (rendered.some(name => !name)) return null
    const joined = rendered.join(alternative ? 'または' : 'と')
    return `味方${joined}が生存している場合`
  }

  match = new RegExp(`^Own\\s+(?:remaining\\s+)?HP\\s*(<=|>=|[<≤>≥])\\s*(${VALUE})$`, 'i').exec(body)
  if (match) return `自身の残り体力が${match[2]}${thresholdEnding(match[1])}`

  match = new RegExp(`^(.+?)'s?\\s+(?:(remaining)\\s+)?HP\\s*(<=|>=|[<≤>≥])\\s*(${VALUE})$`, 'i').exec(body)
  if (match) {
    const owner = selector(match[1])
    if (owner) return `${owner}の${match[2] ? '残り' : ''}体力が${match[4]}${thresholdEnding(match[3])}`
  }

  match = new RegExp(`^(.+?)\\s+(?:(remaining)\\s+)?HP\\s*(<=|>=|[<≤>≥])\\s*(${VALUE})$`, 'i').exec(body)
  if (match && !/^own\b/i.test(match[1])) {
    const owner = selector(match[1])
    if (owner) return `${owner}の${match[2] ? '残り' : ''}体力が${match[4]}${thresholdEnding(match[3])}`
  }

  match = new RegExp(`^From (?:the\\s+)?(${VALUE})\\s+Damage(?:\\s+above)?$`, 'i').exec(body)
  if (match) return `上記${match[1]}ダメージで与えた分`
  if (/^From (?:the )?% HP Damage(?:\s+above)?$/i.test(body)) return '残り体力割合ダメージで与えた分'
  if (/^% HP Damage triggered$/i.test(body)) return '残り体力割合ダメージ発生時'
  if (/^upon % Damage activation$/i.test(body)) return '割合ダメージ発生時'
  if (/^gate has HP remaining$/i.test(body)) return '城門の体力が残っている場合'
  match=/^Damage dealt by (.+)$/i.exec(body)
  if(match&&lookupCharacter(match[1])) return `${lookupCharacter(match[1])}が与えたダメージ`
  if (/^from damage$/i.test(body)) return '与えたダメージ分'

  // "Enemy [General] with highest ATK" -> 攻撃力が最も高い敵武将
  match = /^(.+?)\s+with\s+(?:the\s+)?(highest|lowest|higher|lower)\s+(.+)$/i.exec(body)
  if (match) {
    const stat = lookupStat(match[3])
    const who = selector(match[1])
    if (stat && who) return `${stat}が${SUPERLATIVE[match[2].toLowerCase()]}${who}`
  }

  match = /^(.+?)\s+(earliest|latest|first|last)\s+in\s+formation(?:\s+order)?$/i.exec(body)
  if (match) {
    const who = selector(match[1])
    if (who) return `編成順が最も${/earliest|first/i.test(match[2]) ? '早い' : '遅い'}${who}`
  }

  match = /^Per\s+(own|allied|.+?)\s+attack count$/i.exec(body)
  if (match) {
    if (/^own$/i.test(match[1])) return '自身の攻撃回数ごと'
    if (/^allied$/i.test(match[1])) return '味方の攻撃回数ごと'
    const who = selector(match[1])
    if (who) return `${who}の攻撃回数ごと`
  }

  match = /^Per\s+attack by\s+(.+)$/i.exec(body)
  if (match) {
    const who = selector(match[1])
    if (who) return `${who}の攻撃ごと`
  }

  match = /^Per\s+(?:defeated\s+)?(.+?)(?:\s+defeated)?(?:\s+while skill is active)?$/i.exec(body)
  if (match && /defeated/i.test(body)) {
    const who = selector(match[1])
    if (who) {
      if (/^Per defeated ally\b/i.test(body)) return `撃破された${who}1名につき`
      if (/while skill is active$/i.test(body)) return `効果中に自身が撃破した${who}1名につき`
      return `${who}を撃破するごと`
    }
  }

  match = /^Per\s+(.+?)(\s+members?)?$/i.exec(body)
  if (match) {
    const who = selector(match[1])
    if (who) return `${who}1${targetCounter(who)}につき`
  }

  match = /^(.+?)\s+(?:have|has)\s+(.+?)\s+status$/i.exec(body)
  if (match) {
    const who = selector(match[1])
    const status = lookupStatus(match[2])
    if (who && status) return `${who}が「${status}」状態`
  }

  // "Ally Renpa Army (other than self) alive" — a qualifier between the
  // selector and its predicate rather than at the end of the clause.
  // "The higher own remaining HP" — a scaling phrase without the (scales) tag.
  match = /^(?:The )?(higher|lower) own remaining HP$/i.exec(body)
  if (match) return /higher/i.test(match[1]) ? '自身の残り体力が高いほど' : '自身の残り体力が低いほど'

  match = /^(.+?)\s*\(([^()]*)\)\s+(present|alive)$/i.exec(body)
  if (match) {
    const who = selector(match[1])
    const qualifier = renderQualifier(match[2])
    if (who && qualifier) {
      return `${who}（${qualifier}）が${presentEnding(who, match[3])}`
    }
  }

  match = /^(.+?)\s+(?:members?\s+)?(?:are\s+|is\s+)?(present|alive)$/i.exec(body)
  if (match) {
    const head = match[1].replace(/\benemies\b/i, 'enemy').replace(/\ballies\b/i, 'ally')
    const who = selector(head)
    if (who) return `${who}が${presentEnding(who, match[2])}`
  }

  match = /^Other\s+(\[[^\]]+\].*|[A-Z].*)$/.exec(body)
  if (match) {
    const inner = renderConditionBody(match[1])
    if (inner) return `自身以外の${inner}`
  }

  match = /^vs\s+(.+)$/i.exec(body)
  if (match) {
    const target = clean(match[1])
    const against = TAG_INDEX.get(target.toLowerCase()) || selector(target) ||
      (/^(\[[^\]]+\]\s*)+$/.test(target) ? renderTags(target) : null)
    if (against) return `${against}に対して`
  }

  match = /^(.+?)\s+alive in same formation$/i.exec(body)
  if (match) {
    const who = selector(match[1])
    if (who) return `同じ編成に${who}が生存している場合`
  }

  return selector(body)
}

function renderConditionClause(text) {
  const raw = clean(text).replace(/\.$/, '')
  if (!raw) return null
  const phrase = PHRASE_INDEX.get(raw.toLowerCase())
  if (phrase) return phrase
  const { body, qualifier } = splitQualifier(raw)
  const rendered = renderConditionBody(body)
  if (!rendered) return null
  return qualifier ? `${rendered}（${qualifier}）` : rendered
}

function renderConditionExpression(raw) {
  // Kishou's gate recovery has two independent source conditions. Render them
  // as one readable clause when the named ally is verified in the roster.
  const gateWithAlly = /^When Garrisoning,\s*gate HP remaining,\s*ally\s+(.+?)\s+is\s+alive$/i.exec(raw)
  if (gateWithAlly) {
    const ally = lookupCharacter(gateWithAlly[1])
    if (ally) return `駐屯時、城門の体力が残っており、味方${ally}が生存している場合`
  }
  const sharedSelector=/^(enemy \[[^\]]+\])\s*\/\s*(enemy \[[^\]]+\]) with (highest|lowest) (.+)$/i.exec(raw)
  if(sharedSelector){
    const stat=lookupStat(sharedSelector[4])
    const subjects=[selector(sharedSelector[1]),selector(sharedSelector[2])]
    if(stat&&subjects.every(Boolean)) return subjects.map(subject=>`${stat}が${SUPERLATIVE[sharedSelector[3].toLowerCase()]}${subject}`).join(SLASH)
  }
  const direct = renderConditionClause(raw)
  if (direct) return direct
  if(raw.includes('/')&&!raw.includes(',')){
    const parts=raw.split('/').map(part=>part.trim())
    const prefix=/^(Per (?:other )?ally)\s+/i.exec(parts[0])
    const rendered=parts.map((part,index)=>renderConditionExpression(index&&prefix&&!/^per\b/i.test(part)?`${prefix[1]} ${part}`:part))
    if(rendered.every(Boolean)) return rendered.join(SLASH)
  }

  if (raw.includes(',')) {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean).map(renderConditionExpression)
    if (!parts.some((p) => p == null)) return parts.join('、')
  }

  const conjunction = /^(.+?)\s+and\s+(.+)$/i.exec(raw)
  if (conjunction) {
    const left = renderConditionExpression(conjunction[1])
    const right = renderConditionExpression(conjunction[2])
    if (left && right) return `${left}かつ${right}`
  }
  return null
}

export function renderJapaneseCondition(value) {
  const raw = clean(value)
  if (!raw) return value
  const rendered = renderConditionExpression(raw)
  if (rendered == null) return value
  // Source wording: 自身以外の味方秦国武将が残り体力90%未満で生存している場合
  return rendered.replace(/^(.+?)の体力が(\d+(?:\.\d+)?%)(未満|以下)かつ生存時$/, '$1が残り体力$2$3で生存している場合')
}

// ── Durations ───────────────────────────────────────────────────────────────

export function renderJapaneseDuration(value) {
  const raw = clean(value)
  if (!raw) return value
  let match = /^(\d+)\s+turns?$/i.exec(raw)
  if (match) return `${match[1]}ターン`
  match = /^(\d+)\s+times?$/i.exec(raw)
  if (match) return `${match[1]}回`
  match = /^(\d+)\s+attacks?$/i.exec(raw)
  if (match) return `${match[1]}回の攻撃`
  return value
}

// ── Short labels ────────────────────────────────────────────────────────────

/** Translate a standalone label (faction, unit type, stat, status, group). */
export function renderJapaneseTerm(value) {
  const raw = clean(value)
  if (!raw) return null
  return (
    PHRASE_INDEX.get(raw.toLowerCase()) ||
    TAG_INDEX.get(raw.toLowerCase()) ||
    STATUS_INDEX.get(raw.toLowerCase()) ||
    GROUP_INDEX.get(raw.toLowerCase()) ||
    lookupStat(raw)
  )
}

/** Generic entry point for call sites where the field type is unknown. */
export function renderJapaneseText(value) {
  const raw = clean(value)
  if (!raw) return value
  const term = renderJapaneseTerm(raw)
  if (term) return term
  const duration = renderJapaneseDuration(raw)
  if (duration !== raw) return duration
  const condition = renderConditionExpression(raw)
  if (condition) return condition
  const effect = renderEffectClause(raw)
  if (effect) return effect
  const target = renderJapaneseTarget(raw)
  if (target !== raw) return target
  return value
}
