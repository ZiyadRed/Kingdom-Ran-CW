import { describe, it, expect } from 'vitest'
import { parseBuffEffect, simulate, ALL, META_TEAMS, findCharByName, calcCwStats, isTargetedBy, normalizeEnemyTarget, calcCharBuffs, calcTeamEnemyDebuffs, SOUHA_ROLE_SKILLS, SOUHA_ROLE_PRIORITY, DEFAULT_SK, defaultSks, applyMask, updateSkillMasks, normalizeProgress, SPECIAL_STATS } from './core.jsx'

// The buff-text parser is the most intricate pure function in the engine.
// These lock its behaviour against the documented terminology + formats.
describe('parseBuffEffect', () => {
  const stat = (s) => parseBuffEffect(s).map(({ stat, dir, val }) => ({ stat, dir, val }))

  it('parses simple stat up/down with percent', () => {
    expect(stat('ATK Up 30%')).toEqual([{ stat: 'ATK', dir: 'Up', val: 30 }])
    expect(stat('DEF Down 10%')).toEqual([{ stat: 'DEF', dir: 'Down', val: 10 }])
  })

  it('handles fullwidth percent sign', () => {
    expect(stat('Max HP Up 25％')).toEqual([{ stat: 'Max HP', dir: 'Up', val: 25 }])
  })

  it('parses status-effect infliction rates', () => {
    expect(stat('Confusion Infliction 30%')).toEqual([
      { stat: 'Confusion Infliction Rate', dir: 'Up', val: 30 },
    ])
  })

  it('encodes boolean flag buffs as val=1', () => {
    expect(stat('Sure Hit')).toEqual([{ stat: 'Sure Hit', dir: 'Up', val: 1 }])
    expect(stat('Attack Nullification')).toEqual([{ stat: 'Attack Nullification', dir: 'Up', val: 1 }])
  })

  it('normalizes Evasion Rate -> Evasion', () => {
    expect(stat('Evasion 15%')).toEqual([{ stat: 'Evasion', dir: 'Up', val: 15 }])
  })

  it('splits multi-part effect strings', () => {
    expect(stat('ATK Up 20%, DEF Up 10%')).toEqual([
      { stat: 'ATK', dir: 'Up', val: 20 },
      { stat: 'DEF', dir: 'Up', val: 10 },
    ])
  })

  it('returns nothing for empty input', () => {
    expect(parseBuffEffect('')).toEqual([])
    expect(parseBuffEffect(null)).toEqual([])
  })
})

// "general" is the universal unit and is bracketed as a tag ([General]); the
// matcher must treat the bracketed and word forms identically (display-only).
describe('bracket-tolerant target matching', () => {
  const owner = { id: 'a', name_en: 'A', country: 'qin', unit_type: 'Cavalry' }
  const ally = { id: 'b', name_en: 'B', country: 'wei', unit_type: 'Shield' }
  const team = [owner, ally]

  it('treats "Ally [General]" like "Ally generals" (everyone)', () => {
    expect(isTargetedBy('Ally [General]', ally, owner, team)).toBe(true)
    expect(isTargetedBy('Ally generals', ally, owner, team)).toBe(true)
  })
  it('"Other ally [General]" excludes self', () => {
    expect(isTargetedBy('Other ally [General]', owner, owner, team)).toBe(false)
    expect(isTargetedBy('Other ally [General]', ally, owner, team)).toBe(true)
  })
  it('still resolves unit-type + country tags', () => {
    expect(isTargetedBy('Ally [Shield]', ally, owner, team)).toBe(true)
    expect(isTargetedBy('Ally [Shield]', owner, owner, team)).toBe(false)
    expect(isTargetedBy('Ally [Wei]', ally, owner, team)).toBe(true)
  })
  it('normalizeEnemyTarget understands bracketed forms', () => {
    expect(normalizeEnemyTarget('Enemy [General] vs Qin')).toBe('Enemy generals')
    expect(normalizeEnemyTarget('All enemy [General]')).toBe('All enemies')
    expect(normalizeEnemyTarget('Enemy [Cavalry]')).toBe('Enemy Cavalry')
  })
})

// The team buff summary sums Strategy plus selected Leader/Strategist skills
// by default; the "include combat skills" toggle adds Combat effects too.
describe('calcCharBuffs / buff summary', () => {
  const cav = (id, skills) => ({ id, name_en: id, country: 'qin', unit_type: 'Cavalry', skills })

  it('aggregates a bracketed ally-unit-type buff to matching members only', () => {
    const owner = cav('a', [{ type: 'Strategy', effects: [
      { condition: null, target: 'Ally [Cavalry]', effect: 'ATK Up 30%', duration: null },
    ] }])
    const cavAlly = { id: 'b', name_en: 'B', country: 'wei', unit_type: 'Cavalry', skills: [] }
    const shieldAlly = { id: 'c', name_en: 'C', country: 'wei', unit_type: 'Shield', skills: [] }
    const team = [owner, cavAlly, shieldAlly]
    expect(calcCharBuffs(cavAlly, team, [], false, true).ATK?.up).toBe(30)
    expect(calcCharBuffs(shieldAlly, team, [], false, true).ATK).toBeUndefined()
  })

  it('excludes combat-skill buffs unless includeCombat is set', () => {
    const owner = cav('a', [
      { type: 'Strategy', effects: [{ condition: null, target: 'Self', effect: 'ATK Up 20%', duration: null }] },
      { type: 'Combat', effects: [{ condition: null, target: 'Self', effect: 'DEF Up 30%', duration: '3 turns' }] },
    ])
    const team = [owner]
    const off = calcCharBuffs(owner, team, [], false, true, false)
    expect(off.ATK?.up).toBe(20)
    expect(off.DEF).toBeUndefined()
    const on = calcCharBuffs(owner, team, [], false, true, true)
    expect(on.ATK?.up).toBe(20)
    expect(on.DEF?.up).toBe(30)
  })

  it('includeCombat flows through to enemy debuffs', () => {
    const owner = cav('a', [{ type: 'Combat', effects: [
      { condition: null, target: 'All enemy [General]', effect: 'ATK Down 20%', duration: '3 turns' },
    ] }])
    expect(Object.keys(calcTeamEnemyDebuffs([owner], [])).length).toBe(0)
    const withCombat = calcTeamEnemyDebuffs([owner], [], true)
    expect(withCombat['All enemies']?.down?.ATK).toBe(20)
  })

  it('includes selected Leader and Strategist skills without the combat toggle', () => {
    const leader = cav('leader', [{ type: 'Leader', effects: [
      { condition: null, target: 'Self', effect: 'DEF Up 80%', duration: null },
      { condition: null, target: 'All enemy [General]', effect: 'Morale Down 30%', duration: null },
    ] }])
    expect(calcCharBuffs(leader, [leader], [], false, true).DEF?.up).toBe(80)
    expect(calcTeamEnemyDebuffs([leader])['All enemies']?.down?.Morale).toBe(30)
  })
})

describe('Souha Leader / Strategist staging', () => {
  it('attaches every assigned role skill to its stable owner', () => {
    expect(new Set(SOUHA_ROLE_SKILLS.map(entry=>entry.owner_id)).size).toBe(SOUHA_ROLE_SKILLS.length)
    for(const entry of SOUHA_ROLE_SKILLS){
      const char=findCharByName(entry.ownerName)
      expect(char?.id).toBe(entry.owner_id)
      expect(char?.roleSkill?.cwId).toBe(entry.skill.cwId)
      expect(char?.roleSkill?.type).toBe(entry.role)
    }
  })

  it('keeps role skills outside the normal 1-3 unlock chain', () => {
    // Any role holder whose star-6 card is already released works here; the
    // property under test is the masking, not the character.
    const holder=findCharByName('Renpa')
    const withoutRole=applyMask(holder,{...DEFAULT_SK,role:false})
    const withRole=applyMask(holder,{n:0,s6:false,role:true})
    expect(withoutRole.skills.some(skill=>skill.roleSkill)).toBe(false)
    expect(withoutRole.skills.some(skill=>skill.star6)).toBe(true)
    expect(withRole.skills.map(skill=>skill.name_en)).toEqual([holder.roleSkill.name_en])
  })

  it('enforces one holder per role while allowing one Leader and one Strategist', () => {
    const party=['Renpa','Sho','Shouheikun','Gohoumei'].map(findCharByName)
    let masks=defaultSks()
    masks=updateSkillMasks(masks,party,0,{...masks[0],role:true})
    masks=updateSkillMasks(masks,party,1,{...masks[1],role:true})
    expect(masks.map(mask=>mask.role)).toEqual([false,true,false,false])
    masks=updateSkillMasks(masks,party,2,{...masks[2],role:true})
    expect(masks.map(mask=>mask.role)).toEqual([false,true,true,false])
  })
  it('targets Kanki army buffs and keeps Sure Hit removal out of numeric totals', () => {
    const kanki = applyMask(findCharByName('Kanki'), {n:0, s6:false, role:true})
    const raido = {...findCharByName('Raido'), skills:[]}
    const shin = {...findCharByName('Shin'), skills:[]}
    const team = [kanki, raido, shin]
    for(const member of [kanki, raido]){
      const buffs = calcCharBuffs(member, team, [], false, true)
      expect(buffs.ATK?.up).toBe(20)
      expect(buffs.Evasion?.up).toBe(20)
      expect(buffs['HP Recovery']?.up).toBe(20)
    }
    expect(calcCharBuffs(shin, team, [], false, true).ATK).toBeUndefined()
    // Kanki's Leader skill strips Sure Hit from every enemy: an enemy-side marker, never a Sure Hit "down".
    expect(parseBuffEffect('Remove Sure Hit')).toMatchObject([{stat:'Remove Sure Hit',dir:'Up',val:1}])
    expect(calcTeamEnemyDebuffs(team)['All enemies']?.up?.['Remove Sure Hit']).toBe(1)
    expect(calcTeamEnemyDebuffs(team)['All enemies']?.down?.['Sure Hit']).toBeUndefined()
  })
  it('applies Kaioku cavalry DEF separately from Qin healing and enemy critical damage', () => {
    const kaioku = applyMask(findCharByName('Kaioku'), {n:0, s6:false, role:true})
    const kanki = {...findCharByName('Kanki'), skills:[], roleSkill:null}
    const futei = {...findCharByName('Futei'), skills:[], roleSkill:null}
    const en = {...findCharByName('En'), skills:[], roleSkill:null}
    const team = [kaioku,kanki,futei,en]
    expect(calcCharBuffs(kanki,team,[],false,true).DEF?.up).toBe(60)
    expect(calcCharBuffs(futei,team,[],false,true).DEF?.up).toBe(60)
    expect(calcCharBuffs(futei,team,[],false,true)['HP Recovery']).toBeUndefined()
    expect(calcCharBuffs(en,team,[],false,true).DEF).toBeUndefined()
    expect(calcCharBuffs(en,team,[],false,true)['HP Recovery']?.up).toBe(30)
    expect(calcTeamEnemyDebuffs(team)['All enemies']?.down?.['Critical Damage']).toBe(30)
  })
  it('applies Gokei Wei ATK, enemy DEF down and a cavalry Reflect marker for his Wei Fire Dragons', () => {
    const gokei = applyMask(findCharByName('Gokei'), {n:0, s6:false, role:true})
    const strip = name => ({...findCharByName(name), skills:[], roleSkill:null})
    const gohoumei = strip('Gohoumei')
    const shin = strip('Shin')
    const team = [gokei, gohoumei, shin]
    expect(gokei.roleSkill).toMatchObject({cwId:904, textId:903, type:'Leader'})
    expect(calcCharBuffs(gokei,team,[],false,true).ATK?.up).toBe(20)
    expect(calcCharBuffs(gohoumei,team,[],false,true).ATK?.up).toBe(20)
    expect(calcCharBuffs(shin,team,[],false,true).ATK).toBeUndefined()
    expect(parseBuffEffect('Reflect Cavalry Attacks')).toMatchObject([{stat:'Reflect Cavalry Attacks',dir:'Up',val:1}])
    expect(SPECIAL_STATS.has('Reflect Cavalry Attacks')).toBe(true)
    // Gokei (a Wei Fire Dragon) and Gohoumei reflect; Shin does not. The marker
    // counts reflections, read from the skill's "3 times".
    expect(calcCharBuffs(gokei,team,[],false,true)['Reflect Cavalry Attacks']?.up).toBe(3)
    expect(calcCharBuffs(gohoumei,team,[],false,true)['Reflect Cavalry Attacks']?.up).toBe(3)
    expect(calcCharBuffs(shin,team,[],false,true)['Reflect Cavalry Attacks']).toBeUndefined()
    expect(calcTeamEnemyDebuffs(team)['All enemies']?.down?.DEF).toBe(20)
  })
  it('marks self Provoke and Reckless from combat skills as battle-state rows', () => {
    expect(parseBuffEffect('Provoke')).toMatchObject([{stat:'Provoke',dir:'Up',val:1}])
    expect(parseBuffEffect('"Reckless"')).toMatchObject([{stat:'Reckless',dir:'Up',val:1}])
    // Applying Provoke to an enemy stays an infliction rate, not a self marker.
    expect(parseBuffEffect('Provoke Infliction')).toMatchObject([{stat:'Provoke Infliction Rate',val:100}])
    for(const stat of ['Provoke','Reckless','Remove Sure Hit']) expect(SPECIAL_STATS.has(stat)).toBe(true)
    const withSkills = name => ({...findCharByName(name), roleSkill:null})
    const moubu = withSkills('Moubu')
    expect(calcCharBuffs(moubu,[moubu],[],false,true,true).Reckless?.up).toBe(1)
    // Any general whose combat skill provokes on self, unconditionally.
    const provoker = ALL.find(c => (c.skills||[]).some(s => s.type==='Combat' && (s.effects||[]).some(e => e.target==='Self' && !e.condition && /^"?Provoke"?$/.test(e.effect))))
    expect(provoker).toBeTruthy()
    expect(calcCharBuffs({...provoker,roleSkill:null},[{...provoker,roleSkill:null}],[],false,true,true).Provoke?.up).toBeGreaterThanOrEqual(1)
    // Combat skills only count when the combat switch is on.
    expect(calcCharBuffs(moubu,[moubu],[],false,true,false).Reckless).toBeUndefined()
  })
  it('applies Goumasho self DEF and Kanmei Army critical damage and healing', () => {
    const goumasho = applyMask(findCharByName('Goumasho'), {n:0, s6:false, role:true})
    const strip = name => ({...findCharByName(name), skills:[], roleSkill:null})
    const kanmei = strip('Kanmei')
    const shin = strip('Shin')
    const team = [goumasho, kanmei, shin]
    expect(goumasho.roleSkill).toMatchObject({cwId:905, textId:904, type:'Strategist'})
    expect(calcCharBuffs(goumasho,team,[],false,true).DEF?.up).toBe(40)
    expect(calcCharBuffs(goumasho,team,[],false,true)['Critical Damage']?.up).toBe(30)
    expect(calcCharBuffs(kanmei,team,[],false,true).DEF).toBeUndefined()
    expect(calcCharBuffs(kanmei,team,[],false,true)['Critical Damage']?.up).toBe(30)
    expect(calcCharBuffs(kanmei,team,[],false,true)['HP Recovery']?.up).toBe(20)
    expect(calcCharBuffs(shin,team,[],false,true)['Critical Damage']).toBeUndefined()
  })
  it('applies Seikai Han DEF and DEF Penetration Resistance, provoking with every other Han general', () => {
    const seikai = applyMask(findCharByName('Seikai'), {n:0, s6:false, role:true})
    const strip = name => ({...findCharByName(name), skills:[], roleSkill:null})
    const chouin = strip('Chouin')
    const shin = strip('Shin')
    const team = [seikai, chouin, shin]
    expect(seikai.roleSkill).toMatchObject({cwId:917, textId:916, type:'Leader'})
    for(const member of [seikai, chouin]){
      const buffs = calcCharBuffs(member,team,[],false,true)
      expect(buffs.DEF?.up).toBe(80)
      expect(buffs['DEF Penetration Resistance']?.up).toBe(40)
    }
    // 自身以外の味方韓国武将: Seikai never provokes himself.
    expect(calcCharBuffs(chouin,team,[],false,true).Provoke?.up).toBe(1)
    expect(calcCharBuffs(seikai,team,[],false,true).Provoke).toBeUndefined()
    for(const stat of ['DEF','DEF Penetration Resistance','Provoke']) expect(calcCharBuffs(shin,team,[],false,true)[stat]).toBeUndefined()
  })
  it('applies Denrimi Ousen Army buffs and recovery, his own low targeting and the enemy healing block', () => {
    const denrimi = applyMask(findCharByName('Denrimi'), {n:0, s6:false, role:true})
    const strip = name => ({...findCharByName(name), skills:[], roleSkill:null})
    const ousen = strip('Ousen')
    const shin = strip('Shin')
    const team = [denrimi, ousen, shin]
    expect(denrimi.roleSkill).toMatchObject({cwId:918, textId:917, type:'Strategist'})
    for(const member of [denrimi, ousen]){
      const buffs = calcCharBuffs(member,team,[],false,true)
      expect(buffs.ATK?.up).toBe(20)
      expect(buffs.DEF?.up).toBe(20)
      expect(buffs['Continuous HP Recovery']?.up).toBe(10)
      expect(buffs['Continuous Morale Recovery']?.up).toBe(5)
    }
    expect(calcCharBuffs(denrimi,team,[],false,true)['Less Likely to be Targeted']?.up).toBe(1)
    expect(calcCharBuffs(ousen,team,[],false,true)['Less Likely to be Targeted']).toBeUndefined()
    for(const stat of ['ATK','DEF','Continuous HP Recovery','Continuous Morale Recovery']) expect(calcCharBuffs(shin,team,[],false,true)[stat]).toBeUndefined()
    // A chance to apply a status is listed as conditional, never added to enemy totals.
    const enemy = calcTeamEnemyDebuffs(team)
    expect(enemy['All enemies']).toBeUndefined()
    expect(enemy.meta.conditionalEffects).toEqual([
      expect.objectContaining({stat:'HP Recovery Nullification',valueMeaning:{kind:'chance',rate:100}}),
    ])
  })
})

// Enemy debuffs (the "↓ Enemy …" rows) must honour the same conditions the
// effect text carries: garrison/attacking timing, per-ally scaling, and
// ally/enemy presence. Regression guard for the Kyuukou "When Garrisoning,
// Enemy [Cavalry]" debuff that previously showed on every side.
describe('calcTeamEnemyDebuffs condition gating', () => {
  const mk = (id, country, unit_type, skills) => ({ id, name_en: id, country, unit_type, skills })

  it('hides "When Garrisoning" enemy debuffs on the attacking side, shows them on garrison', () => {
    const owner = mk('kyuukou', 'qin', 'Cavalry', [{ type: 'Strategy', effects: [
      { condition: 'When Garrisoning', target: 'Enemy [Cavalry]', effect: 'ATK Down 30%', duration: null },
    ] }])
    const enemy = [mk('e', 'zhao', 'Cavalry', [])]
    // attacking formation (isDefense=false): garrison condition inactive
    expect(Object.keys(calcTeamEnemyDebuffs([owner], enemy, false, false)).length).toBe(0)
    // garrison formation (isDefense=true): debuff applies
    expect(calcTeamEnemyDebuffs([owner], enemy, false, true)['Enemy Cavalry']?.down?.ATK).toBe(30)
  })

  it('drops an Enemy [Cavalry] debuff when the enemy team has no cavalry', () => {
    const owner = mk('k', 'qin', 'Cavalry', [{ type: 'Strategy', effects: [
      { condition: 'When Garrisoning', target: 'Enemy [Cavalry]', effect: 'ATK Down 30%', duration: null },
    ] }])
    const noCav = [mk('e', 'zhao', 'Shield', [])]
    expect(Object.keys(calcTeamEnemyDebuffs([owner], noCav, false, true)).length).toBe(0)
  })

  it('honours "When Attacking" enemy debuffs only on the attacking side', () => {
    const owner = mk('seikai', 'qin', 'Archer', [{ type: 'Strategy', effects: [
      { condition: 'When Attacking', target: 'Enemy [Shield]', effect: 'ATK Down 20%', duration: null },
    ] }])
    const enemy = [mk('e', 'zhao', 'Shield', [])]
    expect(calcTeamEnemyDebuffs([owner], enemy, false, false)['Enemy Shield']?.down?.ATK).toBe(20)
    expect(Object.keys(calcTeamEnemyDebuffs([owner], enemy, false, true)).length).toBe(0)
  })

  it('scales a "Per other ally X" enemy debuff by the matching ally count', () => {
    const owner = mk('robin', 'qin', 'Cavalry', [{ type: 'Strategy', effects: [
      { condition: 'Per other ally [Qin]', target: 'All enemy [General]', effect: 'DEF Down 10%', duration: null },
    ] }])
    const a2 = mk('x', 'qin', 'Shield', [])
    const a3 = mk('y', 'qin', 'Archer', [])
    expect(calcTeamEnemyDebuffs([owner, a2, a3], [], false, false)['All enemies'].down.DEF).toBe(20)
    // no other Qin allies ⇒ condition unmet ⇒ hidden
    expect(Object.keys(calcTeamEnemyDebuffs([owner], [], false, false)).length).toBe(0)
  })

  it('hides a named-ally-presence enemy debuff unless that ally is on the team', () => {
    const owner = mk('katari', 'qin', 'Cavalry', [{ type: 'Strategy', effects: [
      { condition: 'When ally Ouhon is alive', target: 'All enemy [General]', effect: 'ATK Down 30%', duration: null },
    ] }])
    expect(Object.keys(calcTeamEnemyDebuffs([owner], [], false, false)).length).toBe(0)
    const ouhon = mk('ouhon', 'qin', 'Cavalry', [])
    const withOuhon=calcTeamEnemyDebuffs([owner, ouhon], [], false, false)['All enemies']
    expect(withOuhon.down.ATK).toBe(30)
    expect(withOuhon.sources['down|ATK'][0].survivalCaveats).toHaveLength(1)
  })

  it('keeps dynamic-state conditions (e.g. "Confused enemy present") as potential', () => {
    const owner = mk('hanoki', 'qin', 'Cavalry', [{ type: 'Combat', effects: [
      { condition: 'Confused enemy [General] present', target: 'All enemy [General]', effect: 'ATK Down 15%', duration: null },
    ] }])
    // not a composition gate → disclosed separately, never added to guaranteed totals
    const result=calcTeamEnemyDebuffs([owner], [], true, false)['All enemies']
    expect(result.down.ATK).toBeUndefined()
    expect(result.potentialDown.ATK).toBe(15)
  })
})

// The official FAQ distinguishes forward formation order from reverse skill
// slots within one general. See docs/BATTLE_ORDER_EVIDENCE.md for primary evidence.
describe('simulate turn ordering', () => {
  const g = (id, skills) => ({ id, name_en: id, skills })

  it('preserves explicit formation slots across both sides and empty slots', () => {
    const combat = (name) => ({ type: 'Combat', name })
    const member = (id, formationSlot) => ({ ...g(id, [
      combat(`${id}-1`), { type: 'Strategy', name: `${id}-passive` },
      combat(`${id}-3`),
    ]), formationSlot })
    // Four physical slots per side, matching Builder. Empty slots are removed
    // by the page before simulate(), retaining the original member order.
    const attackSlots = [member('A1', 1), null, member('A3', 3), member('A4', 4)]
    const defenseSlots = [null, member('D2', 2), null, member('D4', 4)]
    const { turns } = simulate(attackSlots.filter(Boolean), defenseSlots.filter(Boolean))
    const expectedMembers = [
      ['attack', 'A1', 1], ['defense', 'D2', 2], ['attack', 'A3', 3],
      ['defense', 'D4', 4], ['attack', 'A4', 4],
    ]
    expect(turns).toHaveLength(4)
    for (const turn of turns) {
      expect(turn.entries.map(({ side, general }) => [side, general.id, general.formationSlot]))
        .toEqual(expectedMembers)
    }
    expect(turns.map(({ entries }) => entries.map(({ skill }) => skill?.name ?? 'Normal')))
      .toEqual([
        ['A1-3', 'D2-3', 'A3-3', 'D4-3', 'A4-3'],
        ['A1-1', 'D2-1', 'A3-1', 'D4-1', 'A4-1'],
        ['Normal', 'Normal', 'Normal', 'Normal', 'Normal'],
        ['Normal', 'Normal', 'Normal', 'Normal', 'Normal'],
      ])
  })

  it('keeps the audited Ousen, Moubu, Renpa, Ouki formation before Kyou interleaving', () => {
    const attackSlots = ['Ousen', 'Moubu', 'Renpa', 'Ouki'].map(findCharByName)
    const defenseSlots = [null, null, findCharByName('Kyou'), null]
    expect(attackSlots.every(Boolean)).toBe(true)
    expect(defenseSlots[2]).toBeTruthy()
    const { turns } = simulate(attackSlots, defenseSlots.filter(Boolean))
    expect(turns[0].entries.map(({ general }) => general.name_en))
      .toEqual(['Ousen', 'Kyou', 'Moubu', 'Renpa', 'Ouki'])
  })

  it('fires combat skills last-first and falls back to Normal Attack', () => {
    const a = [g('A', [
      { type: 'Combat', name: 'c1' },
      { type: 'Strategy', name: 's1' },
      { type: 'Combat', name: 'c3' },
    ])]
    const { turns } = simulate(a, [])
    const fired = turns.map((t) => t.entries[0].skill?.name ?? 'Normal')
    expect(fired).toEqual(['c3', 'c1', 'Normal', 'Normal'])
  })

  it('collects Strategy skills into the strategy section', () => {
    const a = [g('A', [{ type: 'Strategy', name: 's1' }, { type: 'Combat', name: 'c1' }])]
    const { st } = simulate(a, [])
    expect(st.attack).toHaveLength(1)
    expect(st.attack[0].skills.map((s) => s.name)).toEqual(['s1'])
  })

  const eventKeys = entries => entries.map(({ kind, side, general, role }) =>
    `${side}:${kind}:${role || general.id}`)

  it('uses the official fixed role priority before each side’s first normal action', () => {
    const attack = [
      g('A-strategist', [{ type: 'Strategist', name: 'strategist' }]),
      g('A-normal', []),
      g('A-leader', [{ type: 'Leader', name: 'leader' }]),
    ]
    const defense = [
      g('D-normal', []),
      g('D-strategist', [{ type: 'Strategist', name: 'strategist' }]),
      g('D-leader', [{ type: 'Leader', name: 'leader' }]),
    ]
    const { turns } = simulate(attack, defense)
    expect(SOUHA_ROLE_PRIORITY).toEqual(['Leader', 'Strategist'])
    expect(eventKeys(turns[0].entries)).toEqual([
      'attack:role:Leader',
      'attack:role:Strategist',
      'attack:character:A-strategist',
      'defense:role:Leader',
      'defense:role:Strategist',
      'defense:character:D-normal',
      'attack:character:A-normal',
      'defense:character:D-strategist',
      'attack:character:A-leader',
      'defense:character:D-leader',
    ])
    expect(turns.slice(1).flatMap(turn => turn.entries).some(entry => entry.kind === 'role')).toBe(false)
  })

  it.each([
    ['Leader only', [{ type: 'Leader', name: 'leader' }], ['attack:role:Leader', 'attack:character:A']],
    ['Strategist only', [{ type: 'Strategist', name: 'strategist' }], ['attack:role:Strategist', 'attack:character:A']],
    ['neither role', [], ['attack:character:A']],
  ])('keeps the %s opening distinct from normal formation order', (_label, skills, expected) => {
    expect(eventKeys(simulate([g('A', skills)], []).turns[0].entries)).toEqual(expected)
  })

  it('fails safely for malformed or duplicate role types while preserving formation order', () => {
    const attack = [
      g('A1', [{ type: 'Commander', name: 'unknown-role' }, { type: 'Leader', name: 'first-leader' }]),
      g('A2', [{ type: 'Leader', name: 'duplicate-leader' }]),
    ]
    const { turns } = simulate(attack, [])
    expect(eventKeys(turns[0].entries)).toEqual([
      'attack:role:Leader',
      'attack:character:A1',
      'attack:character:A2',
    ])
    expect(turns[0].entries[0].skill.name).toBe('first-leader')
  })

  it('keeps Strategy skills in reference data rather than the chronological role timeline', () => {
    const a = [g('A', [{ type: 'Leader', name: 'leader1' }, { type: 'Strategy', name: 's1' }])]
    const { st, turns } = simulate(a, [])
    expect(st.attack[0].skills.map((s) => s.name)).toEqual(['s1'])
    expect(turns[0].entries.filter(entry => entry.kind === 'role').map(entry => entry.skill.name)).toEqual(['leader1'])
  })
})

describe('progress migrations', () => {
  it('keeps Fuuki siege ownership after the Hoki display-name correction', () => {
    const attackLegacy='siege:Attack Siege Weapons:HP:Hoki:馮忌:12.3:'
    const defenseLegacy='siege:Defense Siege Weapons:HP:Hoki:馮忌:28.3:'
    const unrelatedLegacy='unit:Shield:Defense:Hoki:馮忌:12.3:'
    const normalized=normalizeProgress({buffSources:{
      [attackLegacy]:true,
      [defenseLegacy]:'owned',
      [unrelatedLegacy]:true,
    }})

    expect(normalized.buffSources).toMatchObject({
      'buff_44427c57a7cb40c48eaa8b68aa81a9de':true,
      'buff_a87ad564253f42fe8d2ea30588f547fa':'owned',
      [unrelatedLegacy]:true,
    })
    expect(normalized.buffSources[attackLegacy]).toBeUndefined()
    expect(normalized.buffSources[defenseLegacy]).toBeUndefined()
  })
})

// Guards against the data graph silently breaking during refactors.
describe('character data', () => {
  it('loads a non-trivial roster with no unknown-country leaks', () => {
    expect(ALL.length).toBeGreaterThan(150)
    expect(ALL.every((c) => c.country !== 'unknown')).toBe(true)
  })

  it('resolves characters by name case-insensitively', () => {
    const shin = findCharByName('Shin')
    expect(shin?.id).toBe('shin')
    expect(findCharByName('shin')).toBe(shin)
  })

  it('resolves corrected and legacy Romaji spellings to the same stable ID', () => {
    expect(findCharByName('Bitou')?.id).toBe('bikou')
    expect(findCharByName('Bikou')).toBe(findCharByName('Bitou'))
    expect(findCharByName('Fuuki')?.id).toBe('hoki')
    expect(findCharByName('Hoki')).toBe(findCharByName('Fuuki'))
    expect(findCharByName('Kyuugen')?.id).toBe('miyamoto')
    expect(findCharByName('Miyamoto')).toBe(findCharByName('Kyuugen'))
  })

  it('produces finite maxed CW stats for a known character', () => {
    const shin = findCharByName('Shin')
    const s = calcCwStats(shin)
    for (const k of ['hp', 'atk', 'def', 'maxMp']) {
      expect(Number.isFinite(s[k])).toBe(true)
      expect(s[k]).toBeGreaterThan(0)
    }
  })

  it('resolves the current custom meta teams to complete four-member rosters', () => {
    for (const name of ['Yan', 'Moubo', 'Renpa v2', 'Ai', 'Hakuki + Ousen', 'Karin Army', 'Ousen v3']) {
      const team = META_TEAMS.find((t) => t.name === name)
      expect(team?.members).toHaveLength(4)
      expect(team.members.map(findCharByName).filter(Boolean)).toHaveLength(4)
    }
  })
})
