import {readFileSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {describe,expect,it} from 'vitest'
import teamBuffs from '../data/cw_team_buffs.json'
import {ALL,evaluateBuffApplicability} from './core.jsx'
import {localizedSkill} from './i18n/data.js'

const SRC=join(process.cwd(),'src')
const files=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(dir,entry.name)):[join(dir,entry.name)])
const rows=(id,index,locale)=>localizedSkill(ALL.find(character=>character.id===id).skills[index],id,index,locale).displayEffects
  ||ALL.find(character=>character.id===id).skills[index].effects

describe('site review 2026-12-24',()=>{
  it('matches the in-game wording for the corrected targets',()=>{
    expect(rows('youka',0,'en')[0].condition).toBe('Enemy [General] with highest DEF')
    expect(rows('youka',0,'ja')[0].condition).toBe('防御力が最も高い敵武将')
    expect(rows('maron',0,'en')[0].condition).toBe('Enemy [General] with lowest DEF')
    expect(rows('maron',0,'ja')[0].condition).toBe('防御力が最も低い敵武将')
    expect(rows('hoki',0,'en')[1].condition).toBe('Per ally [Infantry] [General]')
    expect(rows('hoki',0,'ja')[1].condition).toBe('味方歩兵武将1名につき')
  })

  it('lists Youka among the Qin attack buffs',()=>{
    const row=teamBuffs.states.Qin.Attack.find(entry=>entry.source_id==='ura:238:10378')
    expect(row).toMatchObject({character_id:'youka',characterId:238,value:5,skill_layer:'ura'})
  })

  it('reads a possessive in a survival condition without accepting unknown words',()=>{
    const owner=ALL.find(character=>character.id==='kaioku')
    const team=[owner,ALL.find(character=>character.country==='qin'&&character.id!=='kaioku')]
    const state=condition=>evaluateBuffApplicability({condition,target:'Ally [Qin]',effect:'ATK Up 30%'},{stat:'ATK',dir:'up',val:30},owner,team,[],false).state
    expect(state("Other ally [Qin] [General]'s HP < 90% and surviving")).not.toBe('unsupported')
    expect(state("Other ally [Qin] [General]'s starlight HP < 90% and surviving")).toBe('unsupported')
  })

  it('never appends a hex alpha to a colour that can be a CSS variable',()=>{
    const bad=files(SRC).filter(file=>/\.jsx$/.test(file)&&!/\.test\./.test(file))
      .flatMap(file=>[...readFileSync(file,'utf8').matchAll(/\bac\s*\+\s*'[0-9a-f]{2}'|\$\{ac\}[0-9a-f]{2}\b/gi)].map(match=>`${file}: ${match[0]}`))
    expect(bad).toEqual([])
  })

  it('keeps filter icons and closed sections from loading ahead of the stylesheet',()=>{
    const pages=readFileSync(join(SRC,'pages.jsx'),'utf8')
    const icons=[...pages.matchAll(/<img[^>]*className="(?:filter-chip-icon|effect-pill-icon)"[^>]*>/g)].map(match=>match[0])
    expect(icons.length).toBeGreaterThan(1)
    for(const icon of icons) expect(icon).toContain('loading="lazy"')
    expect(readFileSync(join(SRC,'features/buffs/BuffsPage.jsx'),'utf8')).not.toContain("'eager'")
  })

  it('serves the small crystal and castle icons instead of the full-size art',()=>{
    const using=files(SRC).filter(file=>/\.jsx$/.test(file)&&readFileSync(file,'utf8').includes('/icons/Red_Crystal.webp'))
    expect(using).toEqual([])
    for(const name of ['controls/red_crystal','castle-points/controls/castle-large','castle-points/controls/castle-medium','castle-points/controls/castle-small'])
      expect(statSync(join(process.cwd(),'public/icons',`${name}.webp`)).size,name).toBeLessThan(16*1024)
  })
})
