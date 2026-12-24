import { ArtLightbox, ViewArtButton } from './art-preview.jsx'
import './buff-summary.css'
import { useMobileDetailFocus } from './use-mobile-detail-focus.js'
import { useArchiveUrlState } from './use-archive-url-state.js'
import { ARCHIVE_EFFECT_LIMIT, ARCHIVE_QUERY_LIMIT } from './archive-url-state.js'
import { ARCHIVE_EFFECT_FILTERS, ARCHIVE_EFFECT_GROUPS, ARCHIVE_ROLE_FILTERS, characterRole, effectFilterCounts, filterCharactersByRoleAndEffects } from './archive-effect-filters.js'
import { EffectTermDescriptions, EffectText } from './effect-term.jsx'
import { versionPublicAsset } from './asset-url.js'
import { effectTermSegments } from './effect-glossary.js'
import { secondaryName } from './display-names.js'
import { startTransition, useState, useEffect, useMemo, useCallback, useDeferredValue, useRef, useId } from 'react'
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import {
  useProgressTracker, progressFilterItems, ProgressTools, OwnedToggle, ALL, useReleaseData, persosThumb, RED_CRYSTAL_TOTAL_COST, RED_CRYSTAL_SKILL_COSTS, FACTIONS, MIXED_COUNTRY, metaTeamsByCountry, CC, CharIcon, TYPE_COLOR, TIER_TEAMS, simulate, calcCharBuffs, calcTeamEnemyDebuffs, teamEffectReferences, Picker, characterInitialRarity, INVERSE_STATS, SPECIAL_STATS, statSortKey, DEFAULT_SK, hasStar6, hasRoleSkill, roleBadgeType, updateSkillMasks, applyMask, matchCharacterSearch, searchCharacters, BUFF_APPLICABILITY, META_TEAMS, buffEntryRarity, RARITY_COLOR, PickerFilters, FilterChipGroup, filterCharactersByStateAndUnit, unitTypeFilterOptions
} from './core.jsx'
import { characterFacts, characterMetaTeams, characterPassiveBuffs } from './archive-facts.js'
import { characterSeo, routeSeo, setSeo } from './seo.js'
import { classifyConditionParts } from './skillConditions.js'
import { ArchiveImage, useArchiveGalleryVisible } from './archive-images.jsx'
import Dialog from './Dialog.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { useStoredDraft } from './use-stored-draft.js'
import { TEAM_COST_DRAFT_KEY, createTeamCostDraft, normalizeTeamCostDraft } from './team-cost-draft.js'
import { useLocale, formatNumber as formatLocaleNumber } from './i18n/index.js'
import { localizedTeamName } from './i18n/team-names.js'
import { localizedCharacterName } from './i18n/ar-character-names.js'
import { localizedCharacter, localizedDuration, localizedSkill, localizedTarget, localizedText } from './i18n/data.js'
import { compareCharacters, normalizeContentSearch } from './i18n/character-search.js'
import { matchesCharacterName } from './i18n/ar-character-names.js'
import { builderShareUrl, characterShareUrl, createBuffTableImage, createCharacterSkillsImage, createTeamSkillsImage, downloadBlob, formatCharacterSkillsShare, formatSceneCardShare, formatTeamBuffShare, sceneCardShareUrl, shareImageBlob, shareText } from './share.js'
import { classifyBuffRows, enemyDebuffRows, enemyDebuffText, formatBuffNumber, groupCellsBySources, sortedGuardInstances } from './buff-table-rows.js'
import { BUILDER_SCHEMA_VERSION } from './builder-storage.js'

export function ArchiveTabs({active}){
  const location=useLocation()
  const[hydrated,setHydrated]=useState(false)
  useEffect(()=>{startTransition(()=>setHydrated(true))},[])
  const {PUBLIC_CW6_CARDS,ALL}=useReleaseData()
  const{t}=useTranslation('common')
  const tabs=[
    {id:'characters',label:t('nav.characters'),count:String(ALL.length),route:'/archive/characters'},
    {id:'cw6',label:t('nav.sceneCards'),count:String(PUBLIC_CW6_CARDS.length),route:'/archive/cw6-scene-cards'},
  ]
  return(
    <nav className="archive-tabs" aria-label={t('archive.sections')}>
      {tabs.map(tab=>{
        const on=active===tab.id
        return(
          <Link key={tab.id} to={tab.route+(hydrated&&on&&active==='characters'?location.search:'')} className={`archive-tab${on?' archive-tab-active':''}`} aria-current={on?'page':undefined}>
            {tab.label}
            <span>{tab.count}</span>
          </Link>
        )
      })}
    </nav>
  )
}

// <img> that fades in once decoded, avoiding the hard pop-in as scene-card art
// streams in. Handles cached images (already `complete` on mount) so they never
// get stuck transparent.
function FadeImg({className='',...props}){
  const onMount=el=>{ if(el&&el.complete&&el.naturalWidth>0) el.classList.add('is-loaded') }
  return <img ref={onMount} className={`fade-img ${className}`.trim()} onLoad={e=>e.currentTarget.classList.add('is-loaded')} {...props}/>
}

const characterSkillsWithRole=character=>[
  ...(character?.skills||[]),
  ...(character?.roleSkill?[character.roleSkill]:[]),
]
const factionDisplay=(f,locale)=>{
  if(!f) return ''
  if(locale?.code==='ja') return f.jp||f.label
  // Arabic and French resolve faction names through their own lexicon so a
  // filter chip and an effect sentence never spell a faction two ways.
  return localizedText(f.label,locale)
}

/**
 * The archive's faction rail is a five-column grid on phones, so its label has
 * room for two short lines. "Peuple des Montagnes" needs three and the third
 * was being clipped. TouranKo shortens the same filter chip to "Montagne", so
 * French does too here; every other surface keeps the full faction name.
 */
const FACTION_RAIL_SHORT={fr:{'Mountain Folk':'Montagne'}}
const factionRailLabel=(f,locale)=>FACTION_RAIL_SHORT[locale?.code]?.[f?.label]||factionDisplay(f,locale)

const ROLE_SKILL_ICON={
  Leader:versionPublicAsset('/icons/royal_helmet_hex_badge.webp'),
  Strategist:versionPublicAsset('/icons/feather_fan_hex_badge.webp'),
}

const SKILL_LEVEL_ICON={
  1:'/icons/number_1_hex_badge.webp',
  2:'/icons/number_2_hex_badge.webp',
  3:'/icons/number_3_hex_badge.webp',
}

const CW6_SKILL_ICON='/icons/neon_cw6_hexagon_badge.webp'
const CW6_CARD_QUERY='card'

// CW6 cards already have stable source IDs. Keep the selected card in the
// query string so a detail view is bookmarkable without coupling the URL to
// the current gallery order. The helper also preserves unrelated query state
// if another caller adds it to the collection route later.
const cw6CardSearch=(search,cardId)=>{
  const params=new URLSearchParams(search||'')
  if(cardId==null) params.delete(CW6_CARD_QUERY)
  else params.set(CW6_CARD_QUERY,String(cardId))
  const value=params.toString()
  return value?`?${value}`:''
}
const cw6ShareUrl=(localeCode='en',cardId)=>{
  const base=sceneCardShareUrl(localeCode)
  return cardId==null?base:`${base}?${new URLSearchParams({[CW6_CARD_QUERY]:String(cardId)})}`
}

export function CW6SceneCardsPage(){
  const {PUBLIC_CW6_CARDS,findCharById}=useReleaseData()
  const shareLabels=useShareLabels()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const location=useLocation()
  const navigate=useNavigate()
  const[artSrc,setArtSrc]=useState(null)
  const[progressFilter,setProgressFilter]=useState('all')
  const[cardSearch,setCardSearch]=useState('')
  const[hydrated,setHydrated]=useState(false)
  const tracker=useProgressTracker()
  const cards=PUBLIC_CW6_CARDS
  useEffect(()=>{startTransition(()=>setHydrated(true))},[])
  const selectedId=hydrated?new URLSearchParams(location.search).get(CW6_CARD_QUERY):null
  const selected=cards.find(card=>String(card.id)===selectedId)||null
  const galleryVisible=useArchiveGalleryVisible(!!selected)
  const detailLayoutRef=useMobileDetailFocus(selected?.id)
  useEffect(()=>{
    // Unknown IDs should degrade to the ordinary collection URL. Keep any
    // unrelated query state intact and replace the bad bookmark in place.
    if(selectedId!==null&&!selected){
      navigate({pathname:location.pathname,search:cw6CardSearch(location.search),hash:location.hash},{replace:true})
    }
  },[selectedId,selected,location.pathname,location.search,location.hash,navigate])
  // Release order is kept; search only narrows it. Owners match by Romaji,
  // Japanese or Arabic name, and skill titles by any displayed language.
  const cardQuery=normalizeContentSearch(cardSearch)
  const cardMatchesSearch=card=>{
    if(!cardQuery) return true
    const owner=findCharById(card.owner_id)
    if(owner&&matchesCharacterName(owner,cardSearch)) return true
    return [card.skill_en,card.skill_jp,card.ownerName,card.ownerNameJp]
      .some(value=>value&&normalizeContentSearch(value).includes(cardQuery))
  }
  const visibleCards=cards.filter(card=>{
    const owned=tracker.isOwned('cw6Cards',card.id)
    return (progressFilter==='all'||(progressFilter==='owned'?owned:!owned))&&cardMatchesSearch(card)
  })
  const ownedCount=tracker.countOwned('cw6Cards',cards.map(c=>c.id))
  const GalleryHeading=selected?'h2':'h1'
  const selectedSkill=selected?.skill
    ?localizedSkill({...selected.skill,cwId:selected.cwIds?.[5]},selected.owner_id,5,locale)
    :null
  const selectedOwnerName=selected?.ownerName
    ?localizedCharacterName(locale.code==='ja'?(selected.ownerNameJp||selected.ownerName):selected.ownerName,locale)
    :''
  const selectedShareCard=selected?{
    ...selected,
    ownerName:selectedOwnerName,
    skill:selectedSkill,
    skill_en:selectedSkill?.displayName||selected.skill_en,
  }:null
  const selectedShareUrl=selected?cw6ShareUrl(locale.code,selected.id):sceneCardShareUrl(locale.code)
  const pickCard=card=>navigate({pathname:location.pathname,search:cw6CardSearch(location.search,selected?.id===card.id?null:card.id),hash:location.hash})
  const clearSelection=()=>navigate({pathname:location.pathname,search:cw6CardSearch(location.search),hash:location.hash})
  const sceneCardFileName=card=>card.name_en||`${card.ownerName||'Scene'} CW6 star`
  const sceneCardAccessibleName=card=>{
    const owner=localizedCharacterName(locale.code==='ja'?(card.ownerNameJp||card.ownerName):card.ownerName,locale)
    const skill=locale.code==='ja'?(card.skill_jp||card.skill_en):card.skill_en
    return [owner,t('archive.sceneCards'),skill].filter(Boolean).join(' — ')
  }
  return(
    <>
    <ArchiveTabs active="cw6"/>
    <div ref={detailLayoutRef} className={'archive-layout cw6-scene-page' + (selected?' has-selection':'')}>
      <div className="gallery-wrap">
        <div className="gallery-header" style={{alignItems:'flex-start',gap:'12px',flexWrap:'wrap'}}>
          <div>
            <GalleryHeading className="gallery-title">{t('nav.sceneCards')}</GalleryHeading>
            <div style={{fontSize:'.72rem',color:'var(--txt3)',marginTop:'3px'}}>{t('archive.sceneSubtitle')}</div>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:'9px',flexWrap:'wrap',marginInlineStart:'auto'}}>
            <span className="gallery-count">{t('ownedCount',{owned:ownedCount,total:cards.length})}</span>
            <div className="progress-filter-group" aria-label={t('archive.ownershipFilter')}>
              {progressFilterItems.map(item=>(
                <button key={item.id} type="button" className={progressFilter===item.id?'active':''} onClick={()=>setProgressFilter(item.id)}>{t(item.id,{defaultValue:item.label})}</button>
              ))}
            </div>
            <ProgressTools tracker={tracker}/>
          </div>
          <div className="cw6-search">
            <input className="cw6-search-input" type="search" maxLength={ARCHIVE_QUERY_LIMIT} aria-label={t('archive.searchCards')} placeholder={`${t('archive.searchCards')}…`} value={cardSearch} onChange={event=>setCardSearch(event.target.value)}/>
          </div>
        </div>
        <div className="cw6-scene-grid">
          {!visibleCards.length&&<p className="search-empty" role="status">{t('buffs.noCards')}</p>}
          {visibleCards.map((card,i)=>(
            <div
              key={card.id}
              className={`cw6-card${selected?.id===card.id?' is-selected':''}`}>
              <button
                type="button"
                className="cw6-card-detail"
                data-detail-id={card.id}
                aria-label={sceneCardAccessibleName(card)}
                aria-pressed={selected?.id===card.id}
                onClick={()=>pickCard(card)}
              />
              <div className="cw6-card-art">
                <ArchiveImage src={card.thumb||card.image} alt={sceneCardAccessibleName(card)} title={sceneCardAccessibleName(card)} enabled={galleryVisible} eager={!selected&&i<8} priority={!selected&&i<4} fade className="" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain'}}/>
                {card.image&&<ViewArtButton onClick={()=>setArtSrc(card.image)} style={{left:7,right:'auto'}}/>}
                <OwnedToggle
                  owned={tracker.isOwned('cw6Cards',card.id)}
                  className="owned-toggle-overlay"
                  onToggle={()=>tracker.toggleOwned('cw6Cards',card.id)}
                />
              </div>
              <div className="cw6-card-body">
                <div>
                  <strong className="cw6-card-skill">{locale.code==='ja'?(card.skill_jp||card.skill_en):card.skill_en}</strong>
                  {secondaryName(locale.code==='ja'?(card.skill_jp||card.skill_en):card.skill_en,card.skill_jp)&&(
                    <span className="cw6-card-jp">{card.skill_jp}</span>
                  )}
                </div>
                {card.ownerName&&(
                  <div className="cw6-card-owner">
                    {card.ownerIcon&&<ArchiveImage className="cw6-card-owner-ico" src={card.ownerIcon} alt="" enabled={galleryVisible}/>}
                    <span className="cw6-card-owner-name">{localizedCharacterName(locale.code==='ja'?(card.ownerNameJp||card.ownerName):card.ownerName, locale)}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      {selected&&(
        <article className="detail-panel">
          <div className="detail-header">
            <FadeImg src={selected.image} alt={sceneCardAccessibleName(selected)} className="detail-portrait" loading="eager" decoding="async" style={{objectFit:'contain',background:'rgba(255,255,255,.08)',objectPosition:'center'}}/>
            <div className="detail-info">
              <h1 tabIndex={-1} className="detail-name">{locale.code==='ja'?(selected.skill_jp||selected.skill_en):selected.skill_en}</h1>
              {secondaryName(locale.code==='ja'?(selected.skill_jp||selected.skill_en):selected.skill_en,selected.skill_jp)&&(
                <div className="detail-jp">{selected.skill_jp}</div>
              )}
              {selected.ownerName&&(
                <div className="detail-faction" style={{display:'flex',alignItems:'center',gap:'6px',color:'rgba(255,255,255,.82)'}}>
                  {selected.ownerIcon&&<img src={selected.ownerIcon} alt="" loading="lazy" decoding="async" style={{width:18,height:18,borderRadius:'50%',objectFit:'cover',objectPosition:'center top',border:'1px solid rgba(255,255,255,.22)'}}/>}
                  {findCharById(selected.owner_id)
                    ?<Link className="cw6-owner-link" to={`/archive/characters/${selected.owner_id}`}>{localizedCharacterName(locale.code==='ja'?(selected.ownerNameJp||selected.ownerName):selected.ownerName, locale)}</Link>
                    :<span>{localizedCharacterName(locale.code==='ja'?(selected.ownerNameJp||selected.ownerName):selected.ownerName, locale)}</span>}
                </div>
              )}
            </div>
            <div className="detail-actions">
              <ShareButton
                title={`${selected.skill_en||sceneCardFileName(selected)} - RanHQ`}
                getText={()=>formatSceneCardShare(selectedShareCard,{url:selectedShareUrl,labels:shareLabels})}
              />
              <SkillImageButton
                character={{
                  ...selected,
                  name_en:selected.ownerName||selected.skill_en||sceneCardFileName(selected),
                  name_jp:selected.ownerNameJp||selected.skill_jp,
                  displayName:selectedOwnerName||selectedSkill?.displayName,
                  icon:selected.ownerIcon,
                  unit_type:t('archive.sceneCards'),
                  skills:selectedSkill?[selectedSkill]:[],
                }}
                url={selectedShareUrl}
                label={t('archive.sceneCards')}
              />
            </div>
            <button className="detail-close" onClick={clearSelection} aria-label={t('close')}>{'\u00d7'}</button>
          </div>
          <div className="detail-skills" tabIndex={0} role="region" aria-label={t('archive.skills')}>
            <OwnedToggle
              owned={tracker.isOwned('cw6Cards',selected.id)}
              onToggle={()=>tracker.toggleOwned('cw6Cards',selected.id)}
            />
            {selected.skill?<SkillCard skill={localizedSkill({...selected.skill,cwId:selected.cwIds?.[5]},selected.owner_id,5,locale)}/>:<p className="no-skills">{t('translationPending')}</p>}
          </div>
        </article>
      )}
    </div>
    <ArtLightbox src={artSrc} alt={t('archive.cardArt')} onClose={()=>setArtSrc(null)}/>
    </>
  )
}

export function sharedDisplayNames(characters){
  const seen=new Set(),shared=new Set()
  for(const character of characters){
    const name=character.displayName
    if(!name) continue
    if(seen.has(name)) shared.add(name)
    seen.add(name)
  }
  return shared
}

const ARCHIVE_ALL_FACTIONS='all'
const ARCHIVE_FACTION_IDS=[...FACTIONS.map(faction=>faction.id),ARCHIVE_ALL_FACTIONS]

/**
 * "Filter by effect": a disclosure button that opens the effect chips in place,
 * plus the selected effects as removable pills. Several effects can be chosen;
 * a general must have all of them. Each chip shows how many generals it would
 * leave, and a chip that would leave none is disabled.
 */
export function ArchiveEffectFilter({selected,counts,resultCount,onChange}){
  const{t}=useTranslation('common')
  const locale=useLocale()
  const[open,setOpen]=useState(false)
  const panelId=useId()
  const toggleRef=useRef(null)
  const label=id=>t(`archive.effects.${id}`)
  const toggle=id=>onChange(selected.includes(id)?selected.filter(value=>value!==id):[...selected,id])
  const full=selected.length>=ARCHIVE_EFFECT_LIMIT
  const close=()=>{setOpen(false);toggleRef.current?.focus()}
  return(
    <div className={`effect-filter${open?' is-open':''}`}>
      <div className="effect-filter-bar">
        <button ref={toggleRef} type="button" className={`effect-filter-toggle${selected.length?' is-active':''}`} aria-expanded={open} aria-controls={panelId} onClick={()=>setOpen(value=>!value)}>
          <svg className="effect-filter-funnel" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M2 3h12l-4.6 5.4V13l-2.8 1.2V8.4z" fill="currentColor"/></svg>
          <span>{t('archive.effectFilter.button')}</span>
          {selected.length>0&&<span className="effect-filter-count">{formatLocaleNumber(selected.length,locale)}</span>}
          <span className="effect-filter-caret" aria-hidden="true"/>
        </button>
        {selected.length>0&&<div className="effect-filter-pills">
          {selected.map(id=>{
            const filter=ARCHIVE_EFFECT_FILTERS.find(item=>item.id===id)
            return(
              <button key={id} type="button" className="effect-pill" aria-label={t('archive.effectFilter.remove',{name:label(id)})} onClick={()=>toggle(id)}>
                {filter?.icon&&<img src={filter.icon} alt="" aria-hidden="true" loading="lazy" className="effect-pill-icon"/>}
                <span>{label(id)}</span>
                <span className="effect-pill-x" aria-hidden="true">×</span>
              </button>
            )
          })}
          {selected.length>1&&<button type="button" className="effect-filter-clear" onClick={()=>onChange([])}>{t('clear')}</button>}
        </div>}
      </div>
      <div id={panelId} className="effect-filter-panel" hidden={!open} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();close()}}}>
        <p className="effect-filter-hint">{t('archive.effectFilter.hint')}</p>
        {ARCHIVE_EFFECT_GROUPS.map(group=>(
          <div key={group} className="effect-filter-group" role="group" aria-label={t(`archive.effectFilter.${group}`)}>
            <span className="effect-filter-heading" aria-hidden="true">{t(`archive.effectFilter.${group}`)}</span>
            <div className="effect-filter-chips">
              {ARCHIVE_EFFECT_FILTERS.filter(filter=>filter.group===group).map(filter=>{
                const on=selected.includes(filter.id)
                const count=counts[filter.id]||0
                return(
                  <button key={filter.id} type="button" className={`filter-chip effect-chip${on?' is-on':''}`} data-effect-filter={filter.id} aria-pressed={on}
                    disabled={!on&&(!count||full)} onClick={()=>toggle(filter.id)}>
                    {filter.icon&&<img src={filter.icon} alt="" aria-hidden="true" loading="lazy" className="filter-chip-icon"/>}
                    <span>{label(filter.id)}</span>
                    <span className="effect-chip-n">{formatLocaleNumber(count,locale)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <div className="effect-filter-actions">
          <button type="button" className="effect-filter-done" onClick={close}>{t('archive.effectFilter.showResults',{count:formatLocaleNumber(resultCount,locale)})}</button>
        </div>
      </div>
    </div>
  )
}

export function ArchivePage({onAddToBuilder,onLoadTeam}){
  const {ALL,ARCHIVE_BROWSE_CHARACTERS,findCharById}=useReleaseData()
  const shareLabels=useShareLabels()
  const{charId}=useParams()
  const navigate=useNavigate()
  const location=useLocation()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const selected=useMemo(()=>findCharById(charId),[charId,findCharById])
  const detailLayoutRef=useMobileDetailFocus(selected?.id)
  const{faction:activeFac,query:search,unit:unitFilter=null,role:roleFilter=null,effects:urlEffects,setQuery:setSearch,setFaction:handleFacClick,setUnit,setRole,setEffects,returnSearch}=useArchiveUrlState(ARCHIVE_FACTION_IDS,selected)
  // The URL state is re-read on every render; key the selection by value.
  const effectKey=(urlEffects||[]).join(' ')
  const effectFilters=useMemo(()=>effectKey?effectKey.split(' '):[],[effectKey])
  // Refine route metadata with source-backed character names/readings.
  useEffect(()=>{
    if(selected){
      const factionRecord=FACTIONS.find(f=>f.id===selected.country)
      const localized=localizedCharacter(selected,locale)
      setSeo(characterSeo(selected,{
        locale,
        displayName:localized.displayName,
        reading:localized.sourceReading,
        factionName:factionDisplay(factionRecord,locale),
      }))
    }else{
      const seo=routeSeo(location.pathname,locale)
      setSeo(charId?{...seo,robots:'noindex,follow'}:seo)
    }
  },[selected,charId,location.pathname,locale])
  const clearSelection=()=>navigate('/archive/characters'+returnSearch)
  // Defer + memoize the full-roster search scan so typing
  // stays responsive on slower phones.
  const deferredSearch=useDeferredValue(search)
  const deferredQuery=deferredSearch.trim()
  const hasSearch=Boolean(search.trim())
  // Role and effect filters look through skills, so like a text search they
  // cover every general, including those without banner art.
  const hasSkillFilter=Boolean(roleFilter)||effectFilters.length>0
  // Faction (or search), unit type and role applied to a source list: every
  // filter except the effects, which the chips count against.
  const scopeOf=useCallback(source=>{
    const alphabetical=source.slice().sort((a,b)=>compareCharacters(a,b,locale))
    // Chips narrow both the faction roster and a search.
    const chipFiltered=filterCharactersByRoleAndEffects(alphabetical.filter(c=>!unitFilter||c.unit_type===unitFilter),{role:roleFilter})
    if(deferredQuery) return searchCharacters(chipFiltered,deferredQuery,locale)
    return activeFac===ARCHIVE_ALL_FACTIONS?chipFiltered:chipFiltered.filter(c=>c.country===activeFac)
  },[deferredQuery,activeFac,locale,unitFilter,roleFilter])
  const fullScope=useMemo(()=>scopeOf(ALL),[scopeOf,ALL])
  const scoped=useMemo(()=>deferredQuery||hasSkillFilter?fullScope:scopeOf(ARCHIVE_BROWSE_CHARACTERS),[deferredQuery,hasSkillFilter,fullScope,scopeOf,ARCHIVE_BROWSE_CHARACTERS])
  const filtered=useMemo(()=>filterCharactersByRoleAndEffects(scoped,{effects:effectFilters}),[scoped,effectFilters])
  // A chip's number is what the gallery shows after pressing it, and pressing
  // one widens the gallery to every general, so count against the full scope.
  const effectCounts=useMemo(()=>effectFilterCounts(fullScope,effectFilters),[fullScope,effectFilters])
  const roleOptions=useMemo(()=>ARCHIVE_ROLE_FILTERS.map(role=>({value:role,label:t(`archive.role.${role}`),icon:ROLE_SKILL_ICON[role]})),[t])
  const localizedSelected=useMemo(()=>selected?localizedCharacter(selected,locale):null,[selected,locale])
  const localizedFiltered=useMemo(()=>filtered.map(character=>localizedCharacter(character,locale)),[filtered,locale])
  // Prev/next step through whatever list is on screen, so a faction roster or
  // a search result can be read profile by profile.
  const selectedIndex=selected?filtered.findIndex(character=>character.id===selected.id):-1
  const previousCharacter=selectedIndex>0?localizedFiltered[selectedIndex-1]:null
  const nextCharacter=selectedIndex>=0&&selectedIndex<localizedFiltered.length-1?localizedFiltered[selectedIndex+1]:null
  const directory=useMemo(()=>FACTIONS.map(faction=>({
    faction,
    characters:ALL.filter(character=>character.country===faction.id)
      .map(character=>localizedCharacter(character,locale))
      .sort((a,b)=>compareCharacters(a,b,locale)),
  })).filter(group=>group.characters.length),[ALL,locale])
  // Two different generals can share a romanized name (e.g. Kou 向 / Kou 昂).
  // Show their original name next to it so the two links can be told apart.
  const sharedNames=useMemo(()=>sharedDisplayNames(ALL.map(character=>localizedCharacter(character,locale))),[ALL,locale])
  const nameWithDisambiguation=character=>sharedNames.has(character.displayName)
    ?`${character.displayName} ${character.displaySecondaryName||character.name_jp||''}`.trim()
    :character.displayName
  const galleryVisible=useArchiveGalleryVisible(!!selected)

  const GalleryHeading='h2'
  if(charId&&!selected) return <NotFoundPage/>
  return(
    <div ref={detailLayoutRef} className={`archive-layout${selected?' has-selection':''}`}>
      {/* Sidebar */}
      <aside className="fac-sidebar">
        <div className="fac-search-wrap">
          <input className="fac-search" type="search" maxLength={ARCHIVE_QUERY_LIMIT} aria-label={t('archive.searchGenerals')} placeholder={`${t('archive.searchGenerals')}…`} value={search} onChange={e=>setSearch(e.target.value)}/>
          {search&&<button className="search-clear" type="button" onClick={()=>setSearch('')}>{t('clear')}</button>}
        </div>
        <div className="fac-nav">
          <button className={`fac-item fac-item-all${activeFac===ARCHIVE_ALL_FACTIONS&&!hasSearch?' fac-active':''}`}
            style={activeFac===ARCHIVE_ALL_FACTIONS&&!hasSearch?{'--fc':'var(--terra)'}:{}} onClick={()=>handleFacClick(ARCHIVE_ALL_FACTIONS)}>
            <span className="fac-stripe" style={{background:'var(--terra)'}}/>
            <span className="fac-name">{t('all')}</span>
            <span className="fac-n">{ARCHIVE_BROWSE_CHARACTERS.length}</span>
          </button>
          {FACTIONS.map(f=>{
            const n=ARCHIVE_BROWSE_CHARACTERS.filter(c=>c.country===f.id).length
            if(!n) return null
            return(
              <button key={f.id} className={`fac-item${activeFac===f.id&&!hasSearch?' fac-active':''}`}
                style={activeFac===f.id&&!hasSearch?{'--fc':f.color}:{}} onClick={()=>handleFacClick(f.id)}>
                <span className="fac-stripe" style={{background:f.color}}/>
                <span className="fac-name">{factionRailLabel(f,locale)}</span>
                {secondaryName(factionRailLabel(f,locale),f.jp)&&<span className="fac-jp">{f.jp}</span>}
                <span className="fac-n">{n}</span>
              </button>
            )
          })}
        </div>
      </aside>

      {/* Gallery */}
      <div className="gallery-wrap">
        {!selected&&<h1 className="archive-page-title">{t('archive.pageTitle')}</h1>}
        {/* Mobile-only search bar — visible on small screens */}
        <div className="mobile-search-bar">
          <span className="mobile-search-icon">⌕</span>
          <input
            className="mobile-search-input"
            type="search"
            maxLength={ARCHIVE_QUERY_LIMIT}
            aria-label={t('archive.searchGenerals')}
            placeholder={`${t('archive.searchGenerals')}…`}
            value={search}
            onChange={e=>setSearch(e.target.value)}/>
          {search&&<button className="mobile-search-clear" type="button" aria-label={t('clear')} onClick={()=>setSearch('')}>✕</button>}
        </div>
        <div className="gallery-header">
          <GalleryHeading className="gallery-title">{hasSearch?t('resultCount',{count:filtered.length}):(activeFac===ARCHIVE_ALL_FACTIONS?t('archive.allRoster'):t('archive.roster',{faction:factionDisplay(FACTIONS.find(f=>f.id===activeFac),locale)}))}</GalleryHeading>
          <span className="gallery-count">{t('generalCount',{count:filtered.length})}</span>
        </div>
        <div className="archive-filters">
          <FilterChipGroup label={t('unitType')} options={unitTypeFilterOptions(locale)} value={unitFilter} onChange={setUnit}/>
          <FilterChipGroup label={t('archive.roleFilter')} options={roleOptions} value={roleFilter} onChange={setRole} className="archive-role-filter"/>
          <ArchiveEffectFilter selected={effectFilters} counts={effectCounts} resultCount={filtered.length} onChange={setEffects}/>
        </div>
        {/* Only needed while some general has no card art and is therefore missing from the gallery. */}
        {!hasSearch&&!hasSkillFilter&&ARCHIVE_BROWSE_CHARACTERS.length<ALL.length&&<p className="archive-browse-note">{t('archive.browseNote')}</p>}
        <div className="gallery-grid">
          {!filtered.length&&<p className="search-empty" role="status">{search.trim()?t('stats.noCharacterMatches',{query:search}):t('ux.filters.noMatches')}</p>}
          {localizedFiltered.map((c,index)=>{
            const skillTag=deferredQuery?matchCharacterSearch(c,deferredQuery,locale)?.hint:null
            const role=characterRole(c)
            return(
            <Link key={c.id}
              data-detail-id={c.id}
              to={`/archive/characters/${c.id}${returnSearch}`}
              className={`banner-card${selected?.id===c.id?' banner-selected':''}`}
              onClick={e=>{if(selected?.id===c.id){e.preventDefault();clearSelection()}}}
              style={selected?.id===c.id?{outline:`3px solid ${CC[c.country]||'#999'}`}:{}}>
              <div className="banner-faction-tag" style={{background:CC[c.country]||'#666'}}>
                {FACTIONS.find(f=>f.id===c.country)?.jp||c.country}
              </div>
              {role&&<span className="banner-role-badge" data-role-badge={role} title={t(`archive.role.${role}`)} aria-hidden="true">
                <img src={ROLE_SKILL_ICON[role]} alt="" width="22" height="22" loading="lazy" decoding="async" draggable="false"/>
              </span>}
              {c.image?<ArchiveImage
                src={persosThumb(c.image)}
                srcSet={`${persosThumb(c.image)} 320w, ${c.image} 626w`}
                sizes="(max-width: 480px) 23vw, (max-width: 768px) 31vw, 180px"
                alt="" enabled={galleryVisible} eager={!selected&&index<8} priority={!selected&&index<4}/>
                :<div className="banner-ph" style={{'--faction-color':CC[c.country]||'var(--navy)'}}>
                  <ArchiveImage src={c.icon} alt="" className="banner-img banner-icon" enabled={galleryVisible} eager={!selected&&index<8} priority={!selected&&index<4}/>
                </div>}
              <div className="banner-footer">
                <span className="banner-name">{nameWithDisambiguation(c)}</span>
                {skillTag&&<span className="banner-skill-tag" title={skillTag}>{skillTag.length>22?skillTag.slice(0,21)+'…':skillTag}</span>}
              </div>
            </Link>
            )
          })}
        </div>
        {/* Keep the crawlable directory on the main collection landing, not below each short faction roster. */}
        {!selected&&!hasSearch&&activeFac===ARCHIVE_ALL_FACTIONS&&<section className="archive-directory" aria-labelledby="archive-directory-title">
          <h2 id="archive-directory-title">{t('archive.directoryTitle')}</h2>
          <p>{t('archive.directoryDescription')}</p>
          {directory.map(group=><div className="archive-directory-group" key={group.faction.id}>
            <h3>{factionDisplay(group.faction,locale)}</h3>
            <div className="archive-directory-links">
              {group.characters.map(character=><Link key={character.id} data-directory-id={character.id} to={`/archive/characters/${character.id}`}>{nameWithDisambiguation(character)}</Link>)}
            </div>
          </div>)}
        </section>}
      </div>

      {/* Skills panel — desktop: right column, mobile: complete detail page */}
      {selected&&(
        <article className="detail-panel">
          <nav className="seo-breadcrumbs" aria-label={t('breadcrumbs')}>
            <Link to="/">{t('nav.home')}</Link>
            <span aria-hidden="true">›</span>
            <Link to="/archive">{t('nav.archive')}</Link>
            <span aria-hidden="true">›</span>
            <Link to={'/archive/characters'+returnSearch}>{t('nav.characters')}</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{localizedSelected?.displayName||selected.name_en}</span>
          </nav>
          <div className="detail-header">
            <CharIcon c={selected} size={64} round={false} className="detail-portrait" eager/>
            <div className="detail-info">
              <h1 tabIndex={-1} className="detail-name">{localizedSelected?.displayName||selected.name_en}</h1>
              {secondaryName(localizedSelected?.displayName||selected.name_en,localizedSelected?.displaySecondaryName||selected.name_jp)&&(
                <div className="detail-jp">{localizedSelected?.displaySecondaryName||selected.name_jp}</div>
              )}
              <div className="detail-faction" style={{color:'var(--salmon)'}}>
                {factionDisplay(FACTIONS.find(f=>f.id===selected.country),locale)}
              </div>
              {characterSkillsWithRole(selected).some(skill=>skill.star6)&&(
                <Link className="detail-related-link" to="/archive/cw6-scene-cards">{t('nav.sceneCards')}</Link>
              )}
            </div>
            <div className="detail-actions">
              <ShareButton
                title={`${locale.code==='ar'?`${t('archive.skills')} ${localizedSelected?.displayName||selected.name_en}`:locale.code==='fr'?`${t('archive.skills')} — ${localizedSelected?.displayName||selected.name_en}`:`${localizedSelected?.displayName||selected.name_en} ${t('archive.skills')}`} - RanHQ`}
                getText={()=>formatCharacterSkillsShare(localizedSelected||selected,{url:characterShareUrl(localizedSelected||selected,locale.code),labels:shareLabels})}
              />
              <SkillImageButton character={localizedSelected||selected}/>
            </div>
            <button className="detail-close" onClick={clearSelection} aria-label={t('close')}>✕</button>
          </div>
          <ArchiveFactStrip character={selected}/>
          {(previousCharacter||nextCharacter||onAddToBuilder)&&<div className="detail-stepper">
            {previousCharacter
              ?<Link className="detail-step" to={`/archive/characters/${previousCharacter.id}${returnSearch}`} aria-label={`${t('archive.previousGeneral')}: ${previousCharacter.displayName}`}><span aria-hidden="true">‹</span> {previousCharacter.displayName}</Link>
              :<span className="detail-step-spacer"/>}
            {onAddToBuilder&&<button type="button" className="detail-add-builder" onClick={()=>onAddToBuilder(selected,findCharById)}>+ {t('archive.addToBuilder')}</button>}
            {nextCharacter
              ?<Link className="detail-step detail-step-next" to={`/archive/characters/${nextCharacter.id}${returnSearch}`} aria-label={`${t('archive.nextGeneral')}: ${nextCharacter.displayName}`}>{nextCharacter.displayName} <span aria-hidden="true">›</span></Link>
              :<span className="detail-step-spacer"/>}
          </div>}
          <div className="detail-skills" tabIndex={0} role="region" aria-label={t('archive.skills')}>
            {characterSkillsWithRole(localizedSelected||selected).length===0
              ?<p className="no-skills">{t('translationPending')}</p>
              :characterSkillsWithRole(localizedSelected||selected).map((sk,i)=>(
                <SkillCard key={i} skill={sk}/>
              ))
            }
          </div>
          <ArchivePassiveBuffs character={selected}/>
          <ArchiveUsedIn character={selected} onLoadTeam={onLoadTeam}/>
        </article>
      )}
    </div>
  )
}

// ── ARCHIVE FACT STRIP + CROSS-LINKS ─────────────────────────────────────────
// Labels for Buff Tracker categories. Japanese uses the same short unit-type,
// state and terrain chips as the Buff Tracker (state chips come from FACTIONS).
const BUFF_CATEGORY_JA={Infantry:'歩兵',Cavalry:'騎兵',Archer:'弓兵',Shield:'盾兵',Slope:'坂路',Forest:'森林',River:'水路',Swamp:'泥濘',Ambush:'伏兵',Checkpoint:'関所'}
const buffCategoryLabel=(value,locale)=>{
  if(locale.code==='ja'){
    const state=FACTIONS.find(f=>f.label===value)
    if(state) return state.jp
    if(BUFF_CATEGORY_JA[value]) return BUFF_CATEGORY_JA[value]
  }
  return localizedText(value,locale)
}

export function ArchiveFactStrip({character}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const facts=characterFacts(character,{buffEntryRarity,redCrystalTotals:RED_CRYSTAL_TOTAL_COST})
  if(!facts) return null
  const items=[
    facts.rarity&&{key:'rarity',label:t('teamCost.rarity'),value:<span className="fact-rarity" style={{'--rc':RARITY_COLOR[facts.rarity]||'var(--navy)'}}>{facts.rarity}</span>},
    facts.unitType&&{key:'unit',label:t('unitType'),value:localizedText(facts.unitType,locale)},
    facts.groups.length>0&&{key:'groups',label:t('buffs.specialUnits'),value:facts.groups.map(group=>localizedText(group,locale)).join(locale.code==='ja'?'・':locale.code==='ar'?'، ':', ')},
    facts.redCrystalCost!=null&&{key:'cost',label:t('teamCost.needed'),value:<><img src="/icons/controls/red_crystal.webp" alt="" width="14" height="14" className="fact-crystal"/>{formatLocaleNumber(facts.redCrystalCost,locale)}</>},
  ].filter(Boolean)
  if(!items.length) return null
  return(
    <dl className="detail-facts" aria-label={t('ux.archive.facts')}>
      {items.map(item=>(
        <div key={item.key} className={`detail-fact detail-fact-${item.key}`}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ArchivePassiveBuffs({character}){
  const {ALL,CHAR_BY_ID,findCharByName}=useReleaseData()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const rows=useMemo(()=>characterPassiveBuffs(character,{ALL,CHAR_BY_ID,findCharByName}),[character,ALL,CHAR_BY_ID,findCharByName])
  if(!rows.length) return null
  return(
    <section className="detail-section detail-passive" aria-labelledby={`passive-${character.id}`}>
      <div className="detail-section-head">
        <h2 id={`passive-${character.id}`}>{t('ux.archive.passiveBuffs')}</h2>
        <Link to="/buffs" className="detail-section-link">{t('nav.buffTracker')} <span aria-hidden="true">›</span></Link>
      </div>
      <ul className="detail-passive-list">
        {rows.map(row=>(
          <li key={row.id} data-buff-source={row.id}>
            <span className="detail-passive-cat">{buffCategoryLabel(row.key,locale)}<span className="detail-passive-sep" aria-hidden="true"> · </span>{localizedText(row.stat,locale)}</span>
            <span className="buff-up">+{formatLocaleNumber(row.value,locale,{maximumFractionDigits:1})}%</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ArchiveUsedIn({character,onLoadTeam}){
  const {findCharByName}=useReleaseData()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const teams=useMemo(()=>characterMetaTeams(character,{META_TEAMS,findCharByName}),[character,findCharByName])
  if(!teams.length) return null
  return(
    <section className="detail-section detail-used-in" aria-labelledby={`used-in-${character.id}`}>
      <div className="detail-section-head">
        <h2 id={`used-in-${character.id}`}>{t('ux.archive.usedIn')}</h2>
      </div>
      <ul className="detail-team-list">
        {teams.map(team=>{
          const members=team.members.map(findCharByName).filter(Boolean)
          const name=localizedTeamName(team.name,locale.code)
          return(
            <li key={team.name} className="detail-team" data-team-preset={team.name}>
              <div className="detail-team-head">
                <b>{name}</b>
                {team.tier&&<span className="detail-team-tier" style={{'--tc':TIER_DEFS[team.tier]?.accent||'var(--navy)'}}>{t('meta.tier',{tier:team.tier})}</span>}
              </div>
              <div className="detail-team-members" dir="ltr">
                {/* Teammates only: the panel header already shows this general, and a
                    second portrait of them would re-request the same art. */}
                {members.filter(member=>member.id!==character.id).map(member=><span key={member.id} dir={locale.direction} title={localizedCharacter(member,locale).displayName}><CharIcon c={member} size={28} round/></span>)}
              </div>
              {onLoadTeam&&<div className="detail-team-actions">
                <button type="button" className="meta-btn meta-atk" aria-label={`${t('setAttacker')}: ${name}`} onClick={()=>onLoadTeam(members,'attack')}>{t('attack')}</button>
                <button type="button" className="meta-btn meta-def" aria-label={`${t('setDefender')}: ${name}`} onClick={()=>onLoadTeam(members,'defense')}>{t('defend')}</button>
              </div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function SkillCard({skill}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const col=TYPE_COLOR[skill.type]||'#888'
  const displayName=skill.displayName||(locale.code==='ja'?skill.name_jp:skill.name_en)||t('unknown')
  const displayEffects=skill.displayEffects||skill.effects||[]
  // Status keywords in each effect, explained on hover/tap. The English source
  // row decides which mechanic a translated word belongs to.
  const effectSegments=displayEffects.map(e=>effectTermSegments(e.effect,e.sourceEffect??e.effect,locale))
  const effectTerms=[...new Set(effectSegments.flat().filter(segment=>typeof segment!=='string').map(segment=>segment.term))]
  const effectIdBase=useId()
  const describedBy=term=>`${effectIdBase}-effect-${effectTerms.indexOf(term)}`
  return(
    <div className="sk" data-type={skill.type}>
      <div className="sk-head" style={{borderLeftColor:col,borderRightColor:col}}>
        <div>
          <span className="sk-name">{displayName}</span>
          {secondaryName(displayName,skill.name_jp)&&<span className="sk-jp">{skill.name_jp}</span>}
        </div>
        <div className="sk-tags">
          {skill.star6&&<span className="tag t-star" dir="ltr">☆6</span>}
          <span className="tag sk-type" style={{background:col+'22',border:`1px solid ${col}55`}}>
            {ROLE_SKILL_ICON[skill.type]&&<img className="sk-type-icon" src={ROLE_SKILL_ICON[skill.type]} alt="" aria-hidden="true" width="14" height="14" decoding="async"/>}
            {localizedText(skill.type,locale)}
          </span>
          {skill.type==='Internal Affairs'&&<span className="tag t-map">{localizedText('Map',locale)}</span>}
        </div>
      </div>
      <div className="sk-effects">
        {locale.code==='ja'&&skill.sourceStatus==='UNKNOWN'&&<p className="sk-source-unavailable">{t('sourceUnavailable')}</p>}
        {locale.code==='ja'&&skill.descriptionJp&&(
          <div className="sk-source-desc" lang="ja">
            <span className="sk-source-label">{t('originalJapanese')}</span>
            <span>{skill.descriptionJp}</span>
          </div>
        )}
        {displayEffects.map((e,i)=>(
          <div key={i} className="eff">
            <SkillConditionChips condition={e.condition}/>
            <div className="eff-body">
              <span className="eff-tgt">{e.target}</span>
              <span className="eff-sep">→</span>
              <span className="eff-val"><EffectText segments={effectSegments[i]} describedBy={describedBy}/></span>
              {e.duration&&<span className="eff-dur">{e.duration}</span>}
            </div>
          </div>
        ))}
        <EffectTermDescriptions terms={effectTerms} describedBy={describedBy}/>
      </div>
    </div>
  )
}

export function ShareButton({title,getText,label='Share',className=''}) {
  const{t}=useTranslation('common')
  const[status,setStatus]=useState('idle')
  const onShare=async()=>{
    try{
      const result=await shareText({title,text:getText(),promptLabel:t('copyShareText')})
      if(result==='cancelled') return
      setStatus(result==='shared'?'shared':'copied')
      window.setTimeout(()=>setStatus('idle'),1800)
    }catch{
      setStatus('failed')
      window.setTimeout(()=>setStatus('idle'),2200)
    }
  }
  const text=status==='shared'?t('shared'):status==='copied'?t('copied'):status==='failed'?t('copyFailed'):label==='Share'?t('share'):label
  return(
    <button type="button" className={`share-btn ${className}`.trim()} onClick={onShare}>
      {text}
    </button>
  )
}

export function SkillImageButton({character,url,label='skills'}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const shareLabels=useShareLabels()
  const[status,setStatus]=useState('idle')
  const[preview,setPreview]=useState(null)
  const triggerRef=useRef(null)
  const closeRef=useRef(null)
  const shareUrl=url||characterShareUrl(character,locale.code)
  const imageName=character.displayName||localizedCharacterName(locale.code==='ja'?(character.name_jp||character.name_en):character.name_en,locale)
  const imageTitle=label==='skills'
    ?(locale.code==='ar'?`${t('archive.skills')} ${imageName}`:locale.code==='fr'?`${t('archive.skills')} — ${imageName}`:`${imageName} ${t('archive.skills')}`)
    :(locale.code==='ar'?`${label} ${imageName}`:locale.code==='fr'?`${label} — ${imageName}`:`${imageName} ${label}`)
  useEffect(()=>()=>{if(preview?.url) URL.revokeObjectURL(preview.url)},[preview?.url])
  const clearPreview=()=>{
    setStatus('idle')
    setPreview(prev=>{
      if(prev?.url) URL.revokeObjectURL(prev.url)
      return null
    })
  }
  const showRendered=rendered=>{
    const url=URL.createObjectURL(rendered.blob)
    setPreview(prev=>{
      if(prev?.url) URL.revokeObjectURL(prev.url)
      return {...rendered,url}
    })
  }
  const setTimedStatus=next=>{
    setStatus(next)
    window.setTimeout(()=>setStatus('idle'),next==='failed'?2200:1800)
  }
  const makeImage=async()=>{
    try{
      setStatus('making')
      const rendered=await createCharacterSkillsImage(character,{url:shareUrl,labels:shareLabels})
      showRendered(rendered)
      const result=await shareImageBlob(rendered.blob,rendered.fileName,`${imageTitle} - RanHQ`)
      if(result==='cancelled'){setStatus('idle');return}
      setTimedStatus(result==='shared'?'shared':result==='copied'?'image-copied':'preview')
    }catch{
      setTimedStatus('failed')
    }
  }
  const copyPreview=async()=>{
    if(!preview) return
    try{
      const result=await shareImageBlob(preview.blob,preview.fileName,`${imageTitle} - RanHQ`)
      if(result==='cancelled') return
      setTimedStatus(result==='shared'?'shared':result==='copied'?'image-copied':'preview')
    }catch{
      setTimedStatus('failed')
    }
  }
  const text={
    idle:t('image'),
    making:t('making'),
    shared:t('shared'),
    'image-copied':`${t('copied')} ${t('image')}`,
    preview:t('previewReady'),
    failed:t('imageFailed'),
  }[status]||t('image')
  return(
    <>
      <button ref={triggerRef} type="button" className="share-btn share-image-btn" onClick={makeImage} disabled={status==='making'}>
        {text}
      </button>
      {preview&&(
        <Dialog className="share-preview-backdrop" aria-label={`${imageTitle} ${t('imagePreview')}`} onClose={clearPreview} initialFocus={()=>closeRef.current} returnFocus={()=>triggerRef.current}>
          <div className="share-preview" onClick={e=>e.stopPropagation()}>
            <div className="share-preview-head">
              <div>
                <strong>{imageTitle} {t('image')}</strong>
                <span>{t('pasteImageHint')}</span>
              </div>
              <button ref={closeRef} type="button" className="share-preview-close" onClick={clearPreview}>{t('close')}</button>
            </div>
            <div className="share-preview-img-wrap">
                <img src={preview.url} alt={`${imageTitle} ${t('imagePreview')}`}/>
            </div>
            <div className="share-preview-actions">
              <button type="button" className="share-btn" onClick={copyPreview}>{t('copyImage')}</button>
              <button type="button" className="share-btn" onClick={()=>downloadBlob(preview.blob,preview.fileName)}>{t('downloadPng')}</button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

export function TeamImageButton({team,side='team',builderState}){
  const shareLabels=useShareLabels()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const[status,setStatus]=useState('idle')
  const[preview,setPreview]=useState(null)
  const triggerRef=useRef(null)
  const closeRef=useRef(null)
  const sideName=side==='attack'?t('builder.attacking'):side==='defense'?t('builder.defending'):t('builder.formationSide')
  // Word order differs per language: English appends the noun, Arabic needs a
  // genitive construct (مهارات الهجوم, never الهجوم المهارات). Interpolating a
  // per-locale template keeps the image title grammatical everywhere.
  const title=t('shareOutput.sideSkills',{side:sideName})
  useEffect(()=>()=>{if(preview?.url) URL.revokeObjectURL(preview.url)},[preview?.url])
  const clearPreview=()=>{
    setStatus('idle')
    setPreview(prev=>{
      if(prev?.url) URL.revokeObjectURL(prev.url)
      return null
    })
  }
  if(!team?.length) return null
  const showRendered=rendered=>{
    const url=URL.createObjectURL(rendered.blob)
    setPreview(prev=>{
      if(prev?.url) URL.revokeObjectURL(prev.url)
      return {...rendered,url}
    })
  }
  const setTimedStatus=next=>{
    setStatus(next)
    window.setTimeout(()=>setStatus('idle'),next==='failed'?2200:1800)
  }
  const makeImage=async()=>{
    try{
      setStatus('making')
      const rendered=await createTeamSkillsImage({
        team,
        title,
        side,
        url:builderShareUrl(locale.code,builderState),
        labels:shareLabels,
      })
      showRendered(rendered)
      const result=await shareImageBlob(rendered.blob,rendered.fileName,`${title} - RanHQ`)
      if(result==='cancelled'){setStatus('idle');return}
      setTimedStatus(result==='shared'?'shared':result==='copied'?'image-copied':'preview')
    }catch{
      setTimedStatus('failed')
    }
  }
  const copyPreview=async()=>{
    if(!preview) return
    try{
      const result=await shareImageBlob(preview.blob,preview.fileName,`${title} - RanHQ`)
      if(result==='cancelled') return
      setTimedStatus(result==='shared'?'shared':result==='copied'?'image-copied':'preview')
    }catch{
      setTimedStatus('failed')
    }
  }
  const text={
    idle:t('shareTeam'),
    making:t('making'),
    shared:t('shared'),
    'image-copied':`${t('copied')} ${t('image')}`,
    preview:t('previewReady'),
    failed:t('imageFailed'),
  }[status]||t('shareTeam')
  return(
    <>
      <button ref={triggerRef} type="button" className="share-btn team-share-btn" onClick={makeImage} disabled={status==='making'}>
        {text}
      </button>
      {preview&&(
        <Dialog className="share-preview-backdrop" aria-label={`${title} ${t('imagePreview')}`} onClose={clearPreview} initialFocus={()=>closeRef.current} returnFocus={()=>triggerRef.current}>
          <div className="share-preview share-preview-wide" onClick={e=>e.stopPropagation()}>
            <div className="share-preview-head">
              <div>
                <strong>{title} {t('image')}</strong>
                <span>{t('pasteImageHint')}</span>
              </div>
              <button ref={closeRef} type="button" className="share-preview-close" onClick={clearPreview}>{t('close')}</button>
            </div>
            <div className="share-preview-img-wrap">
                <img src={preview.url} alt={`${title} ${t('imagePreview')}`}/>
            </div>
            <div className="share-preview-actions">
              <button type="button" className="share-btn" onClick={copyPreview}>{t('copyImage')}</button>
              <button type="button" className="share-btn" onClick={()=>downloadBlob(preview.blob,preview.fileName)}>{t('downloadPng')}</button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}

// Skill condition chips
/**
 * Chip labels for skill-effect qualifiers, shared with the share renderer so a
 * generated image uses the same wording as the page.
 *
 * `State` here means an alive/surviving status, not a Warring-States country,
 * so الحالة is the correct Arabic in this context.
 */
/**
 * The Japanese reading shown beneath a primary name — omitted when the primary
 * name is already that same string.
 *
 * On /ja the primary name IS the Japanese one, so every card was printing it
 * twice (名将一閃【橙象】 名将一閃【橙象】, 廉頗 廉頗, 秦 秦). Returning null lets
 * the caller skip the element entirely rather than render an empty node.
 */
/**
 * A country-group heading. Countries reuse the site's canonical faction names
 * — English from FACTIONS.label, Japanese from FACTIONS.jp, Arabic from the
 * lexicon that already renders the same states in effect text — so the
 * accordion never introduces a second name for a country.
 */
export function countryGroupLabel(country, locale, t) {
  if (country === MIXED_COUNTRY) return t('builder.mixedCountry')
  const faction = FACTIONS.find((f) => f.id === country)
  if (!faction) return country
  if (locale?.code === 'ja') return faction.jp
  return localizedText(faction.label, locale)
}


export const CONDITION_CHIP_LABELS={
  ja:{Requires:'条件',Route:'経路',Mode:'モード',When:'発動時',Scales:'変動条件',After:'発生後',Source:'ダメージ元',Vs:'対',Target:'対象',State:'状態',Scope:'範囲'},
  ar:{Requires:'الشرط',Route:'المسار',Mode:'الوضع',When:'عند',Scales:'يتدرج',After:'بعد',Source:'المصدر',Vs:'ضد',Target:'الهدف',State:'الحالة',Scope:'النطاق'},
  fr:{Requires:'Condition',Route:'Route',Mode:'Mode',When:'Quand',Scales:'Progressif',After:'Après',Source:'Source',Vs:'Contre',Target:'Cible',State:'État',Scope:'Portée'},
}

/**
 * Share-output labels for the active locale.
 *
 * A share image goes straight into Discord, so its chrome is as user-visible
 * as the page itself. Existing catalog keys are reused where they already say
 * the same thing (formations, the buff summary heading, translation pending).
 */
export function useShareLabels(){
  const locale=useLocale()
  const{t}=useTranslation('common')
  return useMemo(()=>({
    skillCard:t('shareOutput.skillCard'),
    generatedFor:t('shareOutput.generatedFor'),
    partyBuilder:t('shareOutput.partyBuilder'),
    builderNote:t('shareOutput.builderNote'),
    teamSheet:t('shareOutput.teamSheet'),
    teamSkills:t('shareOutput.teamSkills'),
    noEffects:t('shareOutput.noEffects'),
    noSkillsSelected:t('shareOutput.noSkillsSelected'),
    translationPending:t('translationPending'),
    attackingFormation:t('buffs.attackingFormation'),
    defendingFormation:t('buffs.defendingFormation'),
    duration:t('shareOutput.duration'),
    sceneCardSkill:t('shareOutput.sceneCardSkill'),
    enemyDebuffOn:t('shareOutput.enemyDebuffOn'),
    effect:t('shareOutput.effect'),
    skill:t('shareOutput.skill'),
    star6:t('shareOutput.star6'),
    star6Compact:t('shareOutput.star6Compact'),
    unnamedSkill:t('shareOutput.unnamedSkill'),
    noGenerals:t('shareOutput.noGenerals'),
    team:t('teamCost.team'),
    teamBuffSummary:t('shareOutput.teamBuffSummary'),
    withCombat:t('shareOutput.withCombat'),
    strategyOnly:t('shareOutput.strategyOnly'),
    summaryConditions:t('buffs.summaryConditions'),
    calculatedFromFormation:t('buffs.calculatedFromFormation'),
    conditionalEffects:t('buffs.conditionalEffects'),
    inflictionBonusHelp:t('buffs.inflictionBonusHelp'),
    notCalculated:t('buffs.notCalculated'),
    selectOpponent:t('buffs.selectOpponent'),
    upToValue:value=>t('buffs.upToValue',{value}),
    perCounterValue:(value,cap)=>t('buffs.perCounterValue',{value,cap:cap??'—'}),
    chanceValue:value=>t('buffs.chanceValue',{value}),
    dynamicValue:value=>t('buffs.dynamicValue',{value}),
    conditionalOmitted:t('buffs.conditionalOmitted'),
    unsupportedOmitted:t('buffs.unsupportedOmitted'),
    noRelevantBuffs:t('noRelevantBuffs'),
    unknown:t('unknown'),
    truncated:t('shareOutput.truncated'),
    fullDetails:t('shareOutput.fullDetails'),
    slotNotSelected:t('shareOutput.slotNotSelected'),
    slotNoSceneCardSkill:t('shareOutput.slotNoSceneCardSkill'),
    slotNoRoleSkill:t('shareOutput.slotNoRoleSkill'),
    direction:locale.direction,
    conditions:CONDITION_CHIP_LABELS[locale.code]||{},
    localizeTerm:value=>localizedText(value,locale),
    localizeCharacterName:character=>localizedCharacter(character,locale).displayName,
    localizeBuffSource:source=>{
      const skillIndex=source.owner?.skills?.indexOf(source.skill)??-1
      const skill=source.skill&&localizedSkill(source.skill,source.owner?.id,skillIndex,locale)
      const effectIndex=source.skill?.effects?.indexOf(source.effect)??-1
      return{skillName:skill?.displayName||source.skill?.name_en,condition:skill?.displayEffects?.[effectIndex]?.condition||source.effect?.condition}
    },
    // Faction, unit-type and skill-type words drawn inside the image.
    terms:Object.fromEntries(
      ['Qin','Zhao','Wei','Chu','Yan','Han','Qi','Ai','Mountain Folk','Other',
       'General','Infantry','Cavalry','Archer','Shield','Siege Weapon',
       'Combat','Strategy','Internal Affairs','Leader','Strategist']
        .map(term=>[term,localizedText(term,locale)]),
    ),
  }),[t,locale])
}


export function SkillConditionChips({condition}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const chips=classifyConditionParts(condition)
  if(chips.length===0) return null
  const labels=CONDITION_CHIP_LABELS[locale.code]||{}
  return(
    <div className="eff-conds" aria-label={t('skillEffectQualifiers')}>
      {chips.map((chip,i)=>(
        <span key={`${chip.kind}-${chip.text}-${i}`} className={`eff-cond eff-cond-${chip.kind}`}>
          <span className="eff-cond-lbl">{labels[chip.label]||chip.label}</span>
          <span className="eff-cond-text">{localizedText(chip.text,locale)}</span>
        </span>
      ))}
    </div>
  )
}

// Meta team card
export function MetaTeamCard({team,onLoad}){
  const {findCharByName}=useReleaseData()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const chars=team.members.map(findCharByName).filter(Boolean)
  const accent=team.color||CC[chars[0]?.country]||'var(--terra)'
  return(
    <div className="meta-card" data-team-preset={team.name} style={{borderTopColor:accent}}>
      <div className="meta-card-head">
        <span className="meta-name">{localizedTeamName(team.name,locale.code)}</span>
      </div>
      <div className="meta-members" dir="ltr">
        {chars.map((c,i)=>(
          <div key={i} className="meta-member" dir={locale.direction} data-team-member={c.id}>
            <CharIcon c={c} size={60} round={true} className="meta-member-img"/>
            <span className="meta-member-name">{localizedCharacter(c,locale).displayName}</span>
          </div>
        ))}
      </div>
      <div className="meta-btns">
        <button className="meta-btn meta-atk" aria-label={t('setAttacker')} onClick={()=>onLoad(team,'attack')}><span className="meta-btn-full">{t('setAttacker')}</span><span className="meta-btn-short">{t('attack')}</span></button>
        <button className="meta-btn meta-def" aria-label={t('setDefender')} onClick={()=>onLoad(team,'defense')}><span className="meta-btn-full">{t('setDefender')}</span><span className="meta-btn-short">{t('defend')}</span></button>
      </div>
    </div>
  )
}

// ── PARTY BUILDER ─────────────────────────────────────────────────────────────
export function BuilderPage({atk:atkIds,def:defIds,atkSk,defSk,setAtkSk,setDefSk,setSlot,rm,goSim,loadMetaTeam,swapSides,clearSide,sharedIncludeCombat=true,shareStatus='absent'}){
  const {findCharById,findCharByName}=useReleaseData()
  const{t}=useTranslation('common')
  const locale=useLocale()
  const[picker,setPicker]=useState(null)
  const[activeSide,setActiveSide]=useState('attack')
  const[buffsOpen,setBuffsOpen]=useState(true)
  const atk=atkIds.map(findCharById)
  const def=defIds.map(findCharById)
  const atkF=atk.filter(Boolean),defF=def.filter(Boolean)
  const atkM=atk.map((c,i)=>applyMask(c,atkSk[i])).filter(Boolean)
  const defM=def.map((c,i)=>applyMask(c,defSk[i])).filter(Boolean)
  const builderShareState=useMemo(()=>({
    version:BUILDER_SCHEMA_VERSION,
    attack:atkIds,
    defense:defIds,
    attackSkills:atkSk,
    defenseSkills:defSk,
  }),[atkIds,defIds,atkSk,defSk])
  // Only exclude chars already on the SAME side — opposing-team chars must remain searchable
  const excl=picker ? (picker.side==='attack'?atkF:defF).map(c=>c.id) : []
  const updateSk=(side,idx,mask)=>{
    const party=side==='attack'?atk:def
    const setMasks=side==='attack'?setAtkSk:setDefSk
    setMasks(prev=>updateSkillMasks(prev,party,idx,mask))
  }
  const scrollToKnownTeams=()=>document.getElementById('known-teams')?.scrollIntoView({behavior:'smooth',block:'start'})
  useEffect(()=>{
    const media=window.matchMedia('(max-width: 768px)')
    const sync=event=>setBuffsOpen(!event.matches)
    sync(media)
    media.addEventListener('change',sync)
    return()=>media.removeEventListener('change',sync)
  },[])
  return(
    <div className="main-page builder-page">
      {picker&&<Picker onSelect={c=>setSlot(c,picker.side,picker.idx,findCharById)} onClose={()=>setPicker(null)} excl={excl} returnFocus={()=>document.querySelector(`[data-builder-slot="${picker.side}-${picker.idx}"] button, button[data-builder-slot="${picker.side}-${picker.idx}"]`)}/>}
      <h1 className="pg-title">{t('builder.title')}</h1>
      <p className="pg-sub">{t('builder.subtitle')}</p>
      {atkF.length+defF.length===0&&<p className="builder-empty-hint"><button type="button" onClick={scrollToKnownTeams}>{t('builder.emptyHint')}</button></p>}
      {atkF.length+defF.length>0&&<div className="builder-toolbar">
        <button type="button" className="builder-tool" onClick={scrollToKnownTeams}><span aria-hidden="true">↓</span> {t('builder.knownTeam')}</button>
        {swapSides&&<button type="button" className="builder-tool" onClick={swapSides}><span aria-hidden="true">⇄</span> {t('builder.swapSides')}</button>}
      </div>}
      {shareStatus==='invalid'&&<p className="builder-share-error" role="alert">{t('builder.sharedPlanInvalid')}</p>}
      <div className="builder-side-switch" role="group" aria-label={t('builder.formationSide')}>
        <button type="button" className={activeSide==='attack'?'active':''} aria-pressed={activeSide==='attack'} onClick={()=>setActiveSide('attack')}>{t('builder.attacking')} <span>{atkF.length}/4</span></button>
        <button type="button" className={activeSide==='defense'?'active':''} aria-pressed={activeSide==='defense'} onClick={()=>setActiveSide('defense')}>{t('builder.defending')} <span>{defF.length}/4</span></button>
      </div>
      <div className={`two-sides builder-two-sides builder-show-${activeSide}`}>
        <SideSlots side="attack"  label={t('builder.attacking')} party={atk} skMask={atkSk}
                   onSlot={i=>setPicker({side:'attack',idx:i})}  onRm={c=>rm(c,'attack')}
                   onSkChange={(i,mk)=>updateSk('attack',i,mk)} builderState={builderShareState}
                   onClear={clearSide&&(()=>clearSide('attack'))}/>
        <div className="vs-sep">{t('versus')}</div>
        <SideSlots side="defense" label={t('builder.defending')} party={def} skMask={defSk}
                   onSlot={i=>setPicker({side:'defense',idx:i})} onRm={c=>rm(c,'defense')}
                   onSkChange={(i,mk)=>updateSk('defense',i,mk)} builderState={builderShareState}
                   onClear={clearSide&&(()=>clearSide('defense'))}/>
      </div>
      {(atkF.length&&defF.length)>0&&<div className="cta-row"><button className="cta-btn" onClick={goSim}>{t('builder.viewBattleOrder')}</button></div>}
      {(atkM.length||defM.length)>0&&(
        <section className="builder-buff-disclosure">
          <button type="button" className="builder-buff-toggle" aria-expanded={buffsOpen} onClick={()=>setBuffsOpen(open=>!open)}>
            <span><strong>{t('builder.teamBuffs')}</strong><small>{t('builder.calculated')}</small></span>
            <span>{buffsOpen?t('builder.hide'):t('builder.review')}</span>
          </button>
          {buffsOpen&&<BuffTable atk={atkM} def={defM} builderState={builderShareState} initialIncludeCombat={sharedIncludeCombat} activeSide={activeSide} onSideChange={setActiveSide} sideCounts={{attack:atkF.length,defense:defF.length}}/>}
        </section>
      )}

      {/* Meta Teams */}
      <div className="meta-section" id="known-teams">
        <h2 className="meta-section-title">{t('builder.knownTeam')}</h2>
        <p className="meta-section-sub">{t('builder.knownTeamDescription')}</p>
        {metaTeamsByCountry().map(group=>(
          <details key={group.country} className="meta-country">
            <summary className="meta-country-head">
              <span className="meta-country-name">{countryGroupLabel(group.country,locale,t)}</span>
              <span className="meta-country-count">{group.teams.length}</span>
            </summary>
            <div className="meta-grid">
              {group.teams.map(team=>(
                <MetaTeamCard key={team.name} team={team} onLoad={(x,side)=>loadMetaTeam(x.members.map(findCharByName),side)}/>
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  )
}

export function SideSlots({side,label,party,skMask,onSlot,onRm,onSkChange,builderState,onClear}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const ac=side==='attack'?'var(--red)':'var(--blue)'
  // The generated team image renders this data directly, so it has to be
  // localized here — otherwise an Arabic page produces an English image.
  const maskedTeam=party.map((c,i)=>applyMask(c,skMask?.[i])).filter(Boolean)
    .map(c=>localizedCharacter(c,locale))
  return(
    <div className={`side side-${side}`}>
      <div className="side-lbl side-lbl-with-action" style={{color:ac,borderBottomColor:ac}}>
        <span>{label}</span>
        {onClear&&party.some(Boolean)&&<button type="button" className="side-clear" onClick={onClear} aria-label={`${t('clear')} — ${label}`}>{t('clear')}</button>}
        <TeamImageButton team={maskedTeam} side={side} builderState={builderState}/>
      </div>
      {party.some(hasRoleSkill)&&<p className="builder-role-note">{t('builder.roleLimit')}</p>}
      {Array.from({length:4}).map((_,i)=>{
        const m=party[i]
        const display=m?localizedCharacter(m,locale):null
        return m?(
          <div key={i} data-builder-slot={`${side}-${i}`} data-builder-character={m.id} className="slot-filled" style={{borderInlineStartColor:CC[m.country]||'#999'}}>
            <span className="sn" style={{color:ac}}>{i+1}</span>
            <CharIcon c={m} size={36} round={true} eager/>
            <div className="slot-info"><span className="slot-en">{display.displayName}</span>{secondaryName(display.displayName,display.displaySecondaryName)&&<span className="slot-jp">{display.displaySecondaryName}</span>}</div>
            <SkillToggles char={m} mask={skMask?.[i]||DEFAULT_SK} onChange={nm=>onSkChange(i,nm)}/>
            <button className="slot-rm" onClick={()=>onRm(m)} aria-label={t('remove')}>✕</button>
          </div>
        ):(
          <button key={i} data-builder-slot={`${side}-${i}`} className="slot-empty" style={{borderColor:`color-mix(in srgb, ${ac} 35%, transparent)`}} onClick={()=>onSlot(i)}>
            <span aria-hidden="true" style={{color:ac,fontSize:'1.3rem'}}>+</span>
            <span style={{color:'var(--txt2)',fontSize:'.78rem'}}>{i+1} — {t('builder.clickAdd')}</span>
          </button>
        )
      })}
    </div>
  )
}

export function SkillToggles({char,mask,onChange}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const s6Exists=hasStar6(char)
  const roleExists=hasRoleSkill(char)
  const n=mask?.n??3
  const s6on=mask?.s6!==false
  const roleOn=mask?.role===true
  const localizedRoleSkill=roleExists?localizedSkill(char.roleSkill,char.id,-1,locale):null
  const clickNum=k=>{
    // Cascade: clicking k while n>=k => dim down to k-1; else unlock up to k.
    const nextN=n>=k?k-1:k
    onChange({...mask, n:nextN, s6:s6on, role:roleOn})
  }
  const toggleS6=()=>onChange({...mask, n, s6:!s6on, role:roleOn})
  const toggleRole=()=>onChange({...mask, n, s6:s6on, role:!roleOn})
  return(
    <div className="skill-toggles" onClick={e=>e.stopPropagation()}>
      {[1,2,3].map(k=>(
        <button key={k}
                className={`stog${n>=k?' stog-on':''}`}
                onClick={e=>{e.stopPropagation();clickNum(k)}}
                title={`${t('shareOutput.skill')} ${k}`}
                aria-label={`${t('shareOutput.skill')} ${k} ${n>=k?t('enabled'):t('disabled')}`}
                aria-pressed={n>=k}>
          <img className="skill-toggle-art" src={SKILL_LEVEL_ICON[k]} alt="" aria-hidden="true" draggable="false" decoding="async"/>
        </button>
      ))}
      {s6Exists && (
        <button className={`stog-s6-btn${s6on?' stog-s6-on':''}`}
                onClick={e=>{e.stopPropagation();toggleS6()}}
                title={t('starSkill')}
                aria-label={`${t('starSkill')} ${s6on?t('enabled'):t('disabled')}`}
                aria-pressed={s6on}>
          <img className="skill-toggle-art" src={CW6_SKILL_ICON} alt="" aria-hidden="true" draggable="false" decoding="async"/>
        </button>
      )}
      {roleExists&&(
        <button
          className={`stog-role stog-role-${char.roleSkill.type.toLowerCase()}${roleOn?' stog-role-on':''}`}
          onClick={e=>{e.stopPropagation();toggleRole()}}
          aria-label={`${localizedText(char.roleSkill.type,locale)} ${t('shareOutput.skill')} ${localizedRoleSkill.displayName} ${roleOn?t('enabled'):t('disabled')}`}
          aria-pressed={roleOn}
          title={`${localizedText(char.roleSkill.type,locale)}: ${localizedRoleSkill.displayName}`}
        >
          <img className="skill-toggle-art" src={ROLE_SKILL_ICON[char.roleSkill.type]} alt="" aria-hidden="true" draggable="false" decoding="async"/>
        </button>
      )}
    </div>
  )
}

// ── ACTIVATION ORDER ──────────────────────────────────────────────────────────
export function SimPage({atk:atkIds,def:defIds,atkSk,defSk,goBuilder}){
  const {findCharById}=useReleaseData()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const atk=atkIds.map(findCharById)
  const def=defIds.map(findCharById)
  const atkF=atk.map((c,i)=>applyMask(c,atkSk?.[i])).filter(Boolean).map(c=>localizedCharacter(c,locale))
  const defF=def.map((c,i)=>applyMask(c,defSk?.[i])).filter(Boolean).map(c=>localizedCharacter(c,locale))
  if(!atkF.length||!defF.length) return(
    <div className="main-page sim-empty">
      <section className="sim-empty-card" aria-labelledby="sim-empty-title">
        <h1 id="sim-empty-title">{t('sim.title')}</h1>
        <p className="sim-empty-description">{t('sim.emptyDescription')}</p>
        <p className="sim-empty-reason">{t('sim.emptyReason')}</p>
        <button className="cta-btn" onClick={goBuilder}>{t('sim.goBuilder')}</button>
      </section>
    </div>
  )
  return <SimTimeline atkF={atkF} defF={defF} goBuilder={goBuilder}/>
}

// One-line action summary for the compact Battle Order row. It reuses the
// skill's already-localized structured effect rows verbatim (target + effect)
// and never rewords game text. When no effect row is available the row shows
// only the skill name.
export function skillTimelineSummary(skill){
  const effects=(skill?.displayEffects||skill?.effects||[]).filter(e=>e&&(e.target||e.effect))
  if(!effects.length) return null
  const first=effects[0]
  return {target:first.target||'',effect:first.effect||'',more:effects.length-1}
}

const normalAttackLabel=locale=>locale.code==='ja'?'通常攻撃':locale.code==='ar'?'هجوم عادي':locale.code==='fr'?'Attaque normale':'Normal Attack'

function TimelineRow({entry,order,rowId,open,onToggle}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const{kind,general,skill,side,role}=entry
  const name=general.displayName||general.name_en
  const skillName=skill?(skill.displayName||(locale.code==='ja'?skill.name_jp:skill.name_en)||t('unknown')):null
  const summary=skill?skillTimelineSummary(skill):null
  const col=skill?(TYPE_COLOR[skill.type]||'#888'):null
  const panelId=`${rowId}-detail`
  const sideLabel=t(side==='attack'?'sim.attackingSide':'sim.defendingSide')
  const head=(
    <>
      <span className="te-order" aria-hidden="true">{formatLocaleNumber(order,locale)}</span>
      <CharIcon c={general} size={30} round={true}/>
      <span className="te-who">
        <b className="te-name">{name}</b>
        <span className={`te-tag te-side-tag te-side-${side}`}>{sideLabel}</span>
      </span>
      <span className="te-what">
        <span className="te-skill-line">
          <span className="te-skill-name">{skillName||normalAttackLabel(locale)}</span>
          {skill&&<span className="te-type-chip" style={{'--chip':col}}>{skill.star6&&<><bdi dir="ltr">☆6</bdi> </>}{localizedText(skill.type,locale)}</span>}
          {kind==='role'&&<span className="te-role-chip">{t('sim.specialRoleAction')}</span>}
        </span>
        {summary&&(
          <span className="te-summary">
            <span>{summary.target}</span>
            {summary.target&&summary.effect&&<span className="eff-sep" aria-hidden="true"> → </span>}
            <span>{summary.effect}</span>
            {summary.more>0&&<span className="te-more">{` +${formatLocaleNumber(summary.more,locale)}`}</span>}
          </span>
        )}
      </span>
      {skill&&<span className="te-chevron" aria-hidden="true"/>}
    </>
  )
  return(
    <div className={`te te-${side}${kind==='role'?' te-role':''}${open?' te-open':''}`} data-event-kind={kind} data-role={role||undefined} data-order={order}>
      <div className="te-stripe" style={{background:side==='attack'?'var(--red)':'var(--blue)'}}/>
      <div className="te-body">
        {skill
          ?<button type="button" className="te-row" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>{head}</button>
          :<div className="te-row te-row-static">{head}</div>}
        {skill&&open&&<div id={panelId} className="te-detail"><SkillCard skill={skill}/></div>}
      </div>
    </div>
  )
}

function SimTimeline({atkF,defF,goBuilder}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const baseId=useId()
  const[openRows,setOpenRows]=useState(()=>new Set())
  const{st,turns}=simulate(atkF,defF)
  const rowKey=(turn,i)=>`${turn}:${i}`
  const expandableKeys=turns.flatMap(({turn,entries})=>entries.map((e,i)=>e.skill?rowKey(turn,i):null).filter(Boolean))
  const allOpen=expandableKeys.length>0&&expandableKeys.every(k=>openRows.has(k))
  const toggle=key=>setOpenRows(prev=>{const next=new Set(prev);if(next.has(key))next.delete(key);else next.add(key);return next})
  const toggleAll=()=>setOpenRows(allOpen?new Set():new Set(expandableKeys))
  const turnAnchor=turn=>`${baseId.replace(/:/g,'')}-turn-${turn}`
  const jumpTo=turn=>{
    const el=document.getElementById(turnAnchor(turn))
    if(!el) return
    const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'})
    el.querySelector('.turn-lbl')?.focus({preventScroll:true})
  }
  return(
    <div className="main-page sim-timeline-page">
      {/* ── Battle Result (hidden for now) ──────────────── */}
      {/* <BattleResult battle={battle} atkTeam={atkF} defTeam={defF} rerun={()=>setTick(t=>t+1)}/> */}

      <header className="sim-page-head">
        <div>
          <h1>{t('sim.title')}</h1>
          <p>{t('sim.description')}</p>
        </div>
        <button type="button" onClick={goBuilder}>{t('sim.editTeams')}</button>
      </header>

      {/* ── Formation bars ─────────────────────────────────── */}
      <div className="form-bars">
        <FormBar generals={atkF} side="attack" label={t('builder.attacking')}/>
        <div className="form-vs">{t('versus')}</div>
        <FormBar generals={defF} side="defense" label={t('builder.defending')}/>
      </div>
      <nav className="turn-jump" aria-label={t('ux.sim.jumpToTurn')}>
        <span className="turn-jump-label" aria-hidden="true">{t('ux.sim.jumpToTurn')}</span>
        {turns.map(({turn})=>(
          <button key={turn} type="button" className="turn-jump-btn" onClick={()=>jumpTo(turn)} aria-label={t('sim.turn',{turn})}>{formatLocaleNumber(turn,locale)}</button>
        ))}
      </nav>
      <div className="sim-sec sim-timeline">
        <div className="sec-hd sec-combat sim-timeline-hd">
          <span>{t('sim.activation')}</span>
          {expandableKeys.length>0&&<button type="button" className="sim-expand-all" aria-pressed={allOpen} onClick={toggleAll}>{t(allOpen?'ux.sim.collapseAll':'ux.sim.expandAll')}</button>}
        </div>
        <div className="turn-guidance">
          <strong>{t('sim.openingRule')}</strong>
          <span>{t('sim.roleConditional')}</span>
          <span>{t('sim.timelineLimit')}</span>
        </div>
        {turns.map(({turn,entries})=>(
          <section key={turn} id={turnAnchor(turn)} className="turn" aria-label={t('sim.turn',{turn})}>
            <h2 className="turn-lbl" tabIndex={-1}>{t('sim.turn',{turn})}</h2>
            <div className="turn-entries">
              {entries.map((entry,i)=>(
                <TimelineRow key={`${entry.kind}-${entry.side}-${entry.general.id}-${entry.role||i}`} entry={entry} order={i+1} rowId={`${turnAnchor(turn)}-${i}`} open={openRows.has(rowKey(turn,i))} onToggle={()=>toggle(rowKey(turn,i))}/>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="sim-sec">
        <div className="sec-hd sec-strat">{t('sim.strategySkills')}</div>
        <div className="strat-cols">
          <StratCol label={t('builder.attacking')} entries={st.attack} side="attack"/>
          <StratCol label={t('builder.defending')} entries={st.defense} side="defense"/>
        </div>
      </div>
    </div>
  )
}

export function BattleResult({battle,rerun}){
  const{aS,dS,winner,finalTurn,log}=battle
  const locale=useLocale()
  const{t}=useTranslation('common')
  const isAtkWin=winner==='attack'||winner==='atk_pts'
  const isPoints=winner==='atk_pts'||winner==='def_pts'
  const winColor=isAtkWin?'var(--red)':'var(--blue)'
  const kills=log.flatMap(({turn,events})=>events.filter(e=>e.died).map(e=>({...e,turn})))
  const fmtK=(n)=>n>=1000?`${formatLocaleNumber(Number((n/1000).toFixed(1)),locale)}k`:formatLocaleNumber(n,locale)
  const generalName=(g)=>localizedCharacter(g,locale).displayName||g?.name_en||''
  const HpBar=({state,side})=>{
    const pct=Math.round(state.curHp/state.hp*100)
    const col=side==='attack'?'var(--red)':'var(--blue)'
    const died=!state.alive
    return(
      <div className="br-gen-row">
        <CharIcon c={state.g} size={32} round={true}/>
        <div className="br-gen-info">
          <div className="br-gen-name">{generalName(state.g)}{died&&<span className="br-dead">☠</span>}</div>
          <div className="br-hp-bar">
            <div className="br-hp-fill" style={{width:`${pct}%`,background:died?'#555':col}}/>
          </div>
          <div className="br-hp-nums">
            <span style={{color:died?'var(--txt3)':col}}>{fmtK(state.curHp)}</span>
            <span style={{color:'var(--txt3)'}}> / {fmtK(state.hp)}</span>
            <span style={{color:'var(--txt3)',marginInlineStart:'auto',fontSize:'.65rem'}}>{died?`☠ ${t('battle.ko')}`:`${formatLocaleNumber(pct,locale)}%`}</span>
          </div>
        </div>
      </div>
    )
  }
  return(
    <div className="sim-sec">
      <div className="sec-hd" style={{background:winColor+'22',borderColor:winColor+'66',color:winColor}}>
        {isAtkWin?'⚔':'🛡'} {t(isAtkWin?'battle.attackWins':'battle.defendWins')}
        {isPoints?` ${t('battle.byPoints')}`:''} — {t('battle.turn',{count:finalTurn})}
      </div>
      <div className="br-body">
        <div className="br-cols">
          {/* Attacking team HP */}
          <div className="br-side">
            <div className="br-side-lbl" style={{color:'var(--red)'}}>⚔ {t('battle.attackingSide')}</div>
            {aS.map((s,i)=><HpBar key={i} state={s} side="attack"/>)}
            <div className="br-dmg-total">
              {t('battle.totalDamage')}: <strong>{fmtK(aS.reduce((t,s)=>t+s.totalDmgDone,0))}</strong>
            </div>
          </div>
          {/* Kill log */}
          {kills.length>0&&(
            <div className="br-kills">
              <div className="br-kills-lbl">{t('battle.killLog')}</div>
              {kills.map((k,i)=>(
                <div key={i} className="br-kill-row">
                  <span className="br-kill-t">T{k.turn}</span>
                  <CharIcon c={k.actor.g} size={16} round/>
                  <span className="br-kill-arrow" style={{color:k.side==='attack'?'var(--red)':'var(--blue)'}}>→☠</span>
                  <CharIcon c={k.target.g} size={16} round/>
                  <span className="br-kill-name">{generalName(k.target.g)}</span>
                </div>
              ))}
            </div>
          )}
          {/* Defending team HP */}
          <div className="br-side">
            <div className="br-side-lbl" style={{color:'var(--blue)'}}>🛡 {t('battle.defendingSide')}</div>
            {dS.map((s,i)=><HpBar key={i} state={s} side="defense"/>)}
            <div className="br-dmg-total">
              {t('battle.totalDamage')}: <strong>{fmtK(dS.reduce((t,s)=>t+s.totalDmgDone,0))}</strong>
            </div>
          </div>
        </div>
        <div className="br-note">
          <button className="resim-btn" onClick={rerun}>🎲 {t('battle.resimulate')}</button>
          <span className="br-note-txt">{t('battle.varyNote')}</span>
        </div>
      </div>
    </div>
  )
}
export function FormBar({generals,side,label}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const ac=side==='attack'?'var(--red)':'var(--blue)'
  return(
    <div className="form-side">
      <div className="form-lbl" style={{color:ac}}>{label}</div>
      <div className="form-chips">
        {generals.map(g=>(
          <div key={g.id} className="f-chip" style={{borderTopColor:CC[g.country]||'#999'}}>
            <CharIcon c={g} size={36} round={true}/>
            <span className="f-chip-name">{g.displayName||localizedCharacter(g,locale).displayName}</span>
          </div>
        ))}
        {!generals.length&&<span className="form-none">{t('unknown')}</span>}
      </div>
    </div>
  )
}
export function StratCol({label,entries,side}){
  const locale=useLocale()
  const ac=side==='attack'?'var(--red)':'var(--blue)'
  return(
    <div className={`scol ${side==='attack'?'atk':'def'}`}>
      <div className="scol-lbl" style={{color:ac,borderBottomColor:`color-mix(in srgb, ${ac} 27%, transparent)`}}>{label}</div>
      {!entries.length?<p className="scol-none">{locale.code==='ja'?'なし':locale.code==='ar'?'لا يوجد':locale.code==='fr'?'Aucun':'None'}</p>:entries.map(({general:g,skills:gs})=>(
        <div key={g.id} className="scol-gen">
          <div className="scol-gen-hdr" style={{color:ac}}>
            <CharIcon c={g} size={32} round={true}/>
            <b>{g.displayName||localizedCharacter(g,locale).displayName}</b>{secondaryName(g.displayName||localizedCharacter(g,locale).displayName,g.name_jp)&&<span className="scol-jp">{g.name_jp}</span>}
          </div>
          {gs.map((sk,i)=><SkillCard key={i} skill={sk}/>)}
        </div>
      ))}
    </div>
  )
}

// ── BUFF TABLE ────────────────────────────────────────────────────────────────
function hasMissingOpponentInput(entries,enemyDebuffs){
  const sources=[
    ...entries.flatMap(({buffs})=>buffs.meta?.missingInputs||[]),
    ...(enemyDebuffs.meta?.missingInputs||[]),
  ]
  return sources.some(source=>source.missingInputs?.some(input=>input.kind==='opposingFormation'))
}
// Phones get the one-line-per-buff list instead of the stats x generals grid.
// Starts false so server/prerender output and the first client render match.
function useIsPhone(query='(max-width: 480px)'){
  const[isPhone,setIsPhone]=useState(false)
  useEffect(()=>{
    if(typeof window==='undefined'||!window.matchMedia) return undefined
    const media=window.matchMedia(query)
    const sync=()=>setIsPhone(media.matches)
    sync()
    media.addEventListener('change',sync)
    return()=>media.removeEventListener('change',sync)
  },[query])
  return isPhone
}
const BUFF_ROW_OPTIONS={inverseStats:INVERSE_STATS,specialStats:SPECIAL_STATS}
const activeBuffStats=entries=>entries.map(({buffs})=>new Map(Object.entries(buffs).filter(([,value])=>value.up>0||value.down>0)))
const sortedBuffStatRows=activeStats=>[...new Set(activeStats.flatMap(map=>[...map.keys()]))].sort((a,b)=>statSortKey(a)-statSortKey(b))

/** Plain-data model for createBuffTableImage: localized text only, no React. */
function buffImageSide({key,chip,entries,enemyDebuffs,locale}){
  const activeStats=activeBuffStats(entries)
  const rows=classifyBuffRows(activeStats,sortedBuffStatRows(activeStats),BUFF_ROW_OPTIONS).map(row=>{
    const stat=localizedText(row.stat,locale)
    const valueOf=cell=>cell&&{text:cell.parts.map(part=>part.text).join(' '),tone:cell.parts[0]?.tone||'good'}
    const durations=[...new Set(row.cells.filter(Boolean).map(cell=>cell.duration||''))]
    const commonDuration=durations.length===1&&durations[0]?localizedDuration(durations[0],locale):''
    // The image does not draw Guard's non-stacking alternatives (+N), so equal
    // visible values merge there even when the alternatives differ.
    const values=row.cells.map(valueOf)
    const looksShared=row.kind==='shared'||(row.cells.length>1&&row.present.length===row.cells.length&&
      values.every(value=>value.text===values[0].text&&value.tone===values[0].tone)&&durations.length===1)
    if(looksShared) return {kind:'shared',stat,qual:commonDuration,value:values[0]}
    return {kind:row.kind,stat,qual:commonDuration,values:row.cells.map(cell=>cell&&{
      ...valueOf(cell),
      sub:!commonDuration&&cell.duration?localizedDuration(cell.duration,locale):'',
    })}
  })
  return {
    key,chip,
    members:entries.map(({general})=>({entity:general,name:localizedCharacter(general,locale).displayName,unit:general.unit_type?localizedText(general.unit_type,locale):''})),
    rows,
    enemy:enemyDebuffRows(enemyDebuffs).map(row=>({stat:localizedText(row.stat,locale),value:enemyDebuffText(row,SPECIAL_STATS),target:localizedTarget(row.target,locale)})),
  }
}

const DOWNLOAD_ICON=<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/></svg>

// "Save image": pick attacking team, defending team or both, then hand the PNG
// to the phone's share sheet (Save Image) or show it with Copy/Download.
export function BuffImageButton({teams,buildModel,defaultChoice,isPhone}){
  const{t}=useTranslation('common')
  const titleId=useId()
  const[open,setOpen]=useState(false)
  const[choice,setChoice]=useState(defaultChoice)
  const[status,setStatus]=useState('idle')
  const[preview,setPreview]=useState(null)
  const triggerRef=useRef(null)
  const optionRef=useRef(null)
  useEffect(()=>()=>{if(preview?.url) URL.revokeObjectURL(preview.url)},[preview?.url])
  const available={attack:teams.attack.length>0,defense:teams.defense.length>0,both:teams.attack.length>0&&teams.defense.length>0}
  const options=[
    {key:'attack',title:t('buffs.attackingTeam'),note:teams.attack.map(general=>general.name).join(' · ')||t('shareOutput.noGenerals'),faces:[teams.attack]},
    {key:'defense',title:t('buffs.defendingTeam'),note:teams.defense.map(general=>general.name).join(' · ')||t('shareOutput.noGenerals'),faces:[teams.defense]},
    {key:'both',title:t('buffs.bothTeams'),note:t('buffs.bothTeamsNote'),faces:[teams.attack,teams.defense]},
  ]
  const clearPreview=()=>setPreview(prev=>{
    if(prev?.url) URL.revokeObjectURL(prev.url)
    return null
  })
  const openPicker=()=>{
    setChoice(available[defaultChoice]?defaultChoice:(['both','attack','defense'].find(key=>available[key])||'attack'))
    setStatus('idle')
    clearPreview()
    setOpen(true)
  }
  const close=()=>{
    setOpen(false)
    clearPreview()
    setStatus(current=>current==='shared'?current:'idle')
  }
  const flash=next=>{
    setStatus(next)
    window.setTimeout(()=>setStatus('idle'),next==='failed'?2200:1800)
  }
  const make=async()=>{
    if(!available[choice]) return
    try{
      setStatus('making')
      const rendered=await createBuffTableImage(buildModel(choice))
      // Phones: straight to the share sheet, which offers "Save Image".
      if(isPhone){
        const result=await shareImageBlob(rendered.blob,rendered.fileName,`${t('builder.teamBuffs')} - RanHQ`)
        if(result==='shared'){ setOpen(false); flash('shared'); return }
        if(result==='cancelled'){ setStatus('idle'); return }
      }
      setPreview({...rendered,url:URL.createObjectURL(rendered.blob),wide:choice==='both'})
      setStatus('idle')
    }catch{
      flash('failed')
    }
  }
  const copyPreview=async()=>{
    if(!preview) return
    try{
      const result=await shareImageBlob(preview.blob,preview.fileName,`${t('builder.teamBuffs')} - RanHQ`)
      if(result==='cancelled') return
      flash(result==='shared'?'shared':result==='copied'?'copied':'idle')
    }catch{
      flash('failed')
    }
  }
  const goLabel=status==='making'?t('making'):status==='failed'?t('imageFailed'):t('buffs.saveImage')
  return(
    <>
      <button ref={triggerRef} type="button" className="buff-save-btn" onClick={openPicker} aria-haspopup="dialog">
        {DOWNLOAD_ICON}<span>{status==='shared'&&!open?t('shared'):t('buffs.saveImage')}</span>
      </button>
      {open&&(
        <Dialog className="share-preview-backdrop" aria-labelledby={titleId} onClose={close} initialFocus={()=>optionRef.current} returnFocus={()=>triggerRef.current}>
          <div className={`share-preview buff-save${preview?.wide?' share-preview-wide':''}`} onClick={event=>event.stopPropagation()}>
            <div className="share-preview-head">
              <div>
                <strong id={titleId}>{t('buffs.saveAsImage')}</strong>
                <span>{preview?t('pasteImageHint'):t('buffs.saveImageChoose')}</span>
              </div>
              <button type="button" className="share-preview-close" onClick={close}>{t('close')}</button>
            </div>
            {!preview?(
              <>
                <fieldset className="buff-save-options">
                  <legend className="sr-only">{t('buffs.saveAsImage')}</legend>
                  {options.map(option=>(
                    <label key={option.key} className={`buff-save-option${choice===option.key?' is-on':''}${available[option.key]?'':' is-off'}`} data-save-choice={option.key}>
                      <input ref={choice===option.key?optionRef:undefined} type="radio" name={`${titleId}-choice`} value={option.key}
                        checked={choice===option.key} disabled={!available[option.key]} onChange={()=>setChoice(option.key)}/>
                      <span className="buff-save-text"><b>{option.title}</b><span>{option.note}</span></span>
                      <span className="buff-save-faces" aria-hidden="true">
                        {option.faces.map((group,groupIndex)=>(
                          <span key={groupIndex}>{group.map(general=><CharIcon key={general.entity.id} c={general.entity} size={24} round/>)}</span>
                        ))}
                      </span>
                    </label>
                  ))}
                </fieldset>
                <div className="share-preview-actions buff-save-actions">
                  <button type="button" className="buff-save-go" onClick={make} disabled={status==='making'||!available[choice]}>{DOWNLOAD_ICON}<span>{goLabel}</span></button>
                </div>
                {isPhone&&<p className="buff-save-hint">{t('buffs.saveImageHint')}</p>}
              </>
            ):(
              <>
                <div className="share-preview-img-wrap">
                  <img src={preview.url} alt={`${t('builder.teamBuffs')} ${t('imagePreview')}`}/>
                </div>
                <div className="share-preview-actions">
                  <button type="button" className="share-btn" onClick={()=>{clearPreview();setStatus('idle')}}>{t('buffs.back')}</button>
                  <button type="button" className="share-btn" onClick={copyPreview}>{status==='copied'?t('copied'):status==='shared'?t('shared'):t('copyImage')}</button>
                  <button type="button" className="share-btn buff-save-download" onClick={()=>downloadBlob(preview.blob,preview.fileName)}>{t('downloadPng')}</button>
                </div>
              </>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}

export function BuffTable({atk,def,builderState,initialIncludeCombat=true,activeSide=null,onSideChange=null,sideCounts=null}){
  const shareLabels=useShareLabels()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const[includeCombat,setIncludeCombat]=useState(Boolean(initialIncludeCombat))
  const isPhone=useIsPhone()
  if(!atk.length&&!def.length) return null
  // Formation totals use the selected sides. Runtime and missing-input effects
  // are disclosed individually, never added to a public hypothetical total.
  const atkBuffs=atk.map(g=>({general:g,buffs:calcCharBuffs(g,atk,def,false,false,includeCombat)}))
  const defBuffs=def.map(g=>({general:g,buffs:calcCharBuffs(g,def,atk,true,false,includeCombat)}))
  const atkEnemyDebuffs=calcTeamEnemyDebuffs(atk,def,includeCombat,false)
  const defEnemyDebuffs=calcTeamEnemyDebuffs(def,atk,includeCombat,true)
  const atkReferences=teamEffectReferences(atk,atkBuffs,atkEnemyDebuffs,includeCombat)
  const defReferences=teamEffectReferences(def,defBuffs,defEnemyDebuffs,includeCombat)
  const hasInflictionBonus=[...atkBuffs,...defBuffs].some(({buffs})=>Object.entries(buffs).some(([stat,bucket])=>/Infliction Rate$/.test(stat)&&(bucket.up||bucket.down)))
  const opponentMissing=hasMissingOpponentInput(atkBuffs,atkEnemyDebuffs)||hasMissingOpponentInput(defBuffs,defEnemyDebuffs)
  const hasAny=arr=>arr.some(({buffs})=>Object.keys(buffs).length>0||buffs.meta?.conditionalEffects.length||buffs.meta?.missingInputs.length||buffs.meta?.unsupported.length)
  const hasEnemyOutput=debuffs=>Object.keys(debuffs).length>0||debuffs.meta?.conditionalEffects.length||debuffs.meta?.missingInputs.length||debuffs.meta?.unsupported.length
  if(!hasAny(atkBuffs)&&!hasAny(defBuffs)&&!hasEnemyOutput(atkEnemyDebuffs)&&!hasEnemyOutput(defEnemyDebuffs)&&!atkReferences.length&&!defReferences.length) return null
  const memberChips=entries=>entries.map(({general})=>({entity:general,name:localizedCharacter(general,locale).displayName}))
  const buildImageModel=choice=>{
    const attack=()=>buffImageSide({key:'attack',chip:t('builder.attacking'),entries:atkBuffs,enemyDebuffs:atkEnemyDebuffs,locale})
    const defense=()=>buffImageSide({key:'defense',chip:t('builder.defending'),entries:defBuffs,enemyDebuffs:defEnemyDebuffs,locale})
    return {
      sides:choice==='both'?[attack(),defense()]:choice==='defense'?[defense()]:[attack()],
      fileName:`ranhq-team-buffs-${choice}.png`,
      labels:{
        title:t('builder.teamBuffs'),
        eyebrow:choice==='both'?t('buffs.attackVsDefense'):choice==='defense'?t('buffs.defendingTeam'):t('buffs.attackingTeam'),
        brand:'RanHQ',
        brandSub:t('nav.partyBuilder'),
        onEnemy:t('buffs.onEnemy'),
        footer:includeCombat?t('shareOutput.withCombat'):t('shareOutput.strategyOnly'),
        site:'ranhq.vercel.app',
        noBuffs:t('noRelevantBuffs'),
        allCount:count=>t('buffs.allCount',{count}),
        direction:locale.direction,
      },
    }
  }
  const defaultImageChoice=isPhone&&activeSide?activeSide:(atk.length&&def.length?'both':atk.length?'attack':'defense')
  return(
    <div className="sim-sec buff-summary">
      <div className="sec-hd sec-buff buff-summary-head">
         <span>⚡ {t('buffs.teamSummary')}</span>
        <div className="sec-actions">
          <BuffImageButton teams={{attack:memberChips(atkBuffs),defense:memberChips(defBuffs)}} buildModel={buildImageModel} defaultChoice={defaultImageChoice} isPhone={isPhone}/>
          <ShareButton
            label={t('buffs.shareText')}
            title={t('shareOutput.teamBuffSummary')}
            getText={()=>formatTeamBuffShare({
              atk,
              def,
              atkBuffs,
              defBuffs,
              atkEnemyDebuffs,
              defEnemyDebuffs,
              includeCombat,
               specialStats:SPECIAL_STATS,
               statSortKey,
               url:builderShareUrl(locale.code,builderState,{includeCombat}),
               labels:shareLabels,
             })}
          />
          <label className="buff-mode" title={t('buffs.strategySkillsOnlyTitle')}>
            <input type="checkbox" role="switch" checked={!includeCombat} onChange={e=>setIncludeCombat(!e.target.checked)}/>
            <span>{t('buffs.strategySkillsOnly')}</span>
          </label>
        </div>
      </div>
      <p className="buff-summary-note">{t('buffs.summaryCalculatedOnly')}</p>
      {hasInflictionBonus&&<p className="buff-summary-note" data-infliction-bonus-note>{t('buffs.inflictionBonusHelp')}</p>}
      {opponentMissing&&<p className="buff-opponent-notice" data-buff-opponent-notice>{t('buffs.opponentNotSelected')}</p>}
      {onSideChange&&activeSide&&(
        <div className="buff-side-switch" role="group" aria-label={t('builder.formationSide')}>
          {['attack','defense'].map(side=>(
            <button key={side} type="button" className={activeSide===side?'active':''} aria-pressed={activeSide===side} onClick={()=>onSideChange(side)}>
              {t(side==='attack'?'builder.attacking':'builder.defending')}
              {sideCounts&&<span>{formatLocaleNumber(sideCounts[side],locale)}/{formatLocaleNumber(4,locale)}</span>}
            </button>
          ))}
        </div>
      )}
      <div className={`strat-cols buff-cols${onSideChange&&activeSide?` buff-show-${activeSide}`:''}`}>
        <BuffSideTable label={`⚔ ${t('buffs.attackingFormation')}`} entries={atkBuffs} side="attack" enemyDebuffs={atkEnemyDebuffs} references={atkReferences} layout={isPhone?'list':'grid'}/>
        <BuffSideTable label={`🛡 ${t('buffs.defendingFormation')}`} entries={defBuffs} side="defense" enemyDebuffs={defEnemyDebuffs} references={defReferences} layout={isPhone?'list':'grid'}/>
      </div>
    </div>
  )
}
export function BuffSourceEvidence({source}){
  const {findCharById}=useReleaseData()
  const locale=useLocale()
  const{t}=useTranslation('common')
  if(!source.skill||!source.effect) return null
  const skillIndex=findCharById(source.owner.id)?.skills.indexOf(source.skill)
  const skill=localizedSkill(source.skill,source.owner.id,skillIndex,locale)
  const effect=skill.displayEffects[source.skill.effects.indexOf(source.effect)]
  return <div className="buff-source-evidence">
    <span className="buff-source-skill">{skill.displayName}{source.applicability===BUFF_APPLICABILITY.UNSUPPORTED&&<span className="buff-source-state"> · {t('buffs.unsupported')}</span>}</span>
    {effect?.condition&&<span className="buff-source-condition">{effect.condition}</span>}
    <span>{effect?.target} → {effect?.effect}{effect?.duration?` · ${effect.duration}`:''}</span>
    {source.formationSatisfied&&source.formationRequirements?.length>0&&<span className="buff-source-condition">{t('buffs.formationMatched')}</span>}
    {source.survivalCaveats?.length>0&&<span className="buff-source-condition">{t('buffs.survivalCaveat')}</span>}
    {source.valueMeaning?.kind==='upperBound'&&<span className="buff-source-condition">{t('buffs.upperBoundMeaning')}</span>}
    {source.valueMeaning?.kind==='chance'&&<span className="buff-source-condition">{t('buffs.chanceMeaning')}</span>}
    {source.valueMeaning?.kind==='perCounter'&&<span className="buff-source-condition">{t('buffs.perCounterMeaning')}</span>}
    {source.valueMeaning?.kind==='dynamicMultiplier'&&<span className="buff-source-condition">{t('buffs.dynamicMeaning')}</span>}
  </div>
}
export function TeamEffectReference({sources}){
  const[open,setOpen]=useState(false)
  const locale=useLocale()
  const{t}=useTranslation('common')
  if(!sources.length) return null
  return <details className="buff-effect-reference" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{t('buffs.allSkillEffects')} <span>({formatLocaleNumber(sources.length,locale)})</span></summary>
    {open&&<>
      <p>{t('buffs.effectReferenceHelp')}</p>
      {sources.map((source,index)=><div className="buff-effect-reference-row" data-effect-owner={source.owner.id} key={index}>
        <div className="buff-source-row"><CharIcon c={source.owner} size={20} round/><b>{localizedCharacter(source.owner,locale).displayName}</b></div>
        <BuffSourceEvidence source={source}/>
      </div>)}
    </>}
  </details>
}
// One comparison grid per side: stats as rows (STAT_ORDER via statSortKey),
// the side's generals as columns. Each value cell is the same disclosure button
// the per-general rows used to be, so the computed entries, the source evidence
// and the Guard "highest only" rule are unchanged; only the layout differs. The
// wrappers use `display: contents` so every cell and evidence panel is placed
// on one CSS grid while `[data-buff-general] [data-buff-stat]` still scopes a
// cell to its general.
//
// layout="list" (phones) shows the same entries one line per buff: values every
// general shares collapse to "All N", a buff only one general has shows that
// general, and only real differences get one value per general. Single and
// per-general cells keep the `[data-buff-general] [data-buff-stat]` scoping.

/** Contributions behind one general's value (shared by grid and list). */
function BuffCellSources({stat,buff,title}){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const inv=INVERSE_STATS.has(stat)
  const isFlag=SPECIAL_STATS.has(stat)
  const fmt=formatBuffNumber
  if(stat==='Guard'&&buff?.instances?.length){
    return <>
      {title}
      {sortedGuardInstances(buff).map((inst,idx)=>(
        <div key={idx} className="buff-source-contribution">
        <div className="buff-source-row">
          <CharIcon c={inst.owner} size={16} round={true}/>
          <span className="buff-source-name">{localizedCharacter(inst.owner,locale).displayName}</span>
          <span className="buff-up">+{fmt(inst.val)}%{inst.duration?` · ${localizedDuration(inst.duration,locale)}`:''}</span>
        </div>
        <BuffSourceEvidence source={inst}/>
        </div>
      ))}
      <div className="buff-guard-note">{t('buffs.guardNote')}</div>
    </>
  }
  return <>
    {title}
    {(buff?.sources||[]).map((s,i)=>(
      <div key={i} className="buff-source-contribution">
      <div className="buff-source-row">
        <CharIcon c={s.owner} size={16} round={true}/>
        <span className="buff-source-name">{localizedCharacter(s.owner,locale).displayName}</span>
        <span className={s.dir==='up'?(inv?'buff-down':'buff-up'):(inv?'buff-up':'buff-down')}>
          {isFlag?`${s.contribution}×`:`${s.dir==='up'?'+':'−'}${fmt(s.contribution)}%`}
        </span>
      </div>
      <BuffSourceEvidence source={s}/>
      </div>
    ))}
  </>
}
const buffValueParts=parts=>parts.map((part,index)=>(
  <span key={index} className={part.tone==='bad'?'buff-down':'buff-up'}>{part.text}</span>
))

export function BuffSideTable({label,entries,side,enemyDebuffs={},references=[],layout='grid'}){
  const disclosureId=useId()
  const{t}=useTranslation('common')
  const locale=useLocale()
  const[expanded,setExpanded]=useState(null)
  const ac=side==='attack'?'var(--red)':'var(--blue)'
  const hasAny=entries.some(({buffs})=>Object.values(buffs).some(value=>value.up>0||value.down>0))
  const hasEnemyDebuffs=Object.values(enemyDebuffs).some(value=>Object.values(value.up||{}).some(Boolean)||Object.values(value.down||{}).some(Boolean))
  const fmt=formatBuffNumber
  const activeStats=activeBuffStats(entries)
  const statRows=sortedBuffStatRows(activeStats)
  const names=entries.map(({general})=>localizedCharacter(general,locale).displayName)
  const isList=layout==='list'
  const renderCell=(g,gi,stat,buff,row)=>{
    const{up,down,instances}=buff
    const inv=INVERSE_STATS.has(stat)
    const isFlag=SPECIAL_STATS.has(stat)
    const key=`${g.id}|${stat}`
    const isOpen=expanded===key
    const panelId=`${disclosureId}-${encodeURIComponent(key)}`
    const cellStyle={gridRow:row,gridColumn:gi+2}
    const panelStyle={gridRow:row+1,gridColumn:'1 / -1'}
    const statName=localizedText(stat,locale)
    const a11y=<><span className="buff-stat-name sr-only">{statName}</span><span className="sr-only"> · {names[gi]}: </span></>
    const panelTitle=<div className="bg-panel-title"><span>{statName}</span> · <span>{names[gi]}</span></div>
    // Guard doesn't stack — show the active (highest) instance, with the
    // alternatives revealed on expand.
    if(stat==='Guard'&&instances?.length){
      const sorted=[...(instances||[])].sort((a,b)=>b.val-a.val)
      const top=sorted[0]
      const extra=sorted.length-1
      return(
        <div data-buff-stat={stat} className="bg-contents">
          <button type="button" aria-expanded={isOpen} aria-controls={panelId} className={`buff-row buff-row-click bg-cell${isOpen?' buff-row-open':''}`} style={cellStyle}
               onClick={()=>setExpanded(isOpen?null:key)}>
            {a11y}
            <span className="buff-vals">
              {top&&<span className="buff-up">+{fmt(top.val)}%</span>}
              {top?.duration&&<span className="buff-dur">{localizedDuration(top.duration,locale)}</span>}
              {extra>0&&<span className="buff-more">+{extra}</span>}
            </span>
          </button>
          <div id={panelId} hidden={!isOpen} className="buff-sources bg-panel" style={panelStyle}>
            <BuffCellSources stat={stat} buff={buff} title={panelTitle}/>
          </div>
        </div>
      )
    }
    return(
      <div data-buff-stat={stat} className="bg-contents">
        <button type="button" aria-expanded={isOpen} aria-controls={panelId} className={`buff-row buff-row-click bg-cell${isOpen?' buff-row-open':''}`} style={cellStyle}
             onClick={()=>setExpanded(isOpen?null:key)}>
          {a11y}
          <span className="buff-vals">
            {isFlag
              ?<span className="buff-up" style={{fontSize:'.75rem',letterSpacing:'.02em'}}>● {up}×</span>
              :<>{up>0&&<span className={inv?'buff-down':'buff-up'}>+{fmt(up)}%</span>}
                 {down>0&&<span className={inv?'buff-up':'buff-down'}>−{fmt(down)}%</span>}</>
            }
          </span>
        </button>
        <div id={panelId} hidden={!isOpen} className="buff-sources bg-panel" style={panelStyle}>
          <BuffCellSources stat={stat} buff={buff} title={panelTitle}/>
        </div>
      </div>
    )
  }
  const toggle=key=>setExpanded(current=>current===key?null:key)
  const panelIdFor=key=>`${disclosureId}-${encodeURIComponent(key)}`
  const renderList=()=>{
    const rows=classifyBuffRows(activeStats,statRows,BUFF_ROW_OPTIONS)
    const count=entries.length
    const enemyRows=enemyDebuffRows(enemyDebuffs)
    return(
      <div className="buff-list" style={{'--buff-cols':count}}>
        <div className="bl-faces" aria-hidden="true">
          {entries.map(({general:g},gi)=>(
            <div key={g.id} className="bl-face"><CharIcon c={g} size={42} round={true}/><span>{names[gi]}</span></div>
          ))}
        </div>
        {rows.map(row=>{
          const statName=localizedText(row.stat,locale)
          const durations=[...new Set(row.cells.filter(Boolean).map(cell=>cell.duration||''))]
          const commonDuration=durations.length===1&&durations[0]?localizedDuration(durations[0],locale):''
          const statLabel=<span className="bl-stat"><span className="buff-stat-name">{statName}</span>{commonDuration&&<small>{commonDuration}</small>}</span>
          if(row.kind==='shared'){
            const key=`all|${row.stat}`
            const isOpen=expanded===key
            const cell=row.cells[0]
            const groups=groupCellsBySources(row.stat,row.cells)
            const allLabel=t('buffs.allCount',{count})
            return(
              <div key={row.stat} className="bl-row" data-buff-row={row.stat} data-buff-row-kind="shared">
                <button type="button" aria-expanded={isOpen} aria-controls={panelIdFor(key)} className={`buff-row buff-row-click bl-line${isOpen?' buff-row-open':''}`} onClick={()=>toggle(key)}>
                  {statLabel}
                  <span className="bl-all">{allLabel}</span>
                  <span className="bl-val">{buffValueParts(cell.parts)}{cell.more>0&&<span className="buff-more">+{cell.more}</span>}</span>
                </button>
                <div id={panelIdFor(key)} hidden={!isOpen} className="buff-sources bl-panel">
                  {groups.map(group=>(
                    <div key={group.signature} className="bl-group">
                      <BuffCellSources stat={row.stat} buff={group.buff} title={<div className="bg-panel-title"><span>{statName}</span> · <span>{group.indexes.length===count?allLabel:group.indexes.map(index=>names[index]).join(', ')}</span></div>}/>
                    </div>
                  ))}
                </div>
              </div>
            )
          }
          if(row.kind==='single'){
            const gi=row.present[0]
            const g=entries[gi].general
            const cell=row.cells[gi]
            const key=`${g.id}|${row.stat}`
            const isOpen=expanded===key
            return(
              <div key={row.stat} className="bl-row" data-buff-row={row.stat} data-buff-row-kind="single">
                <div data-buff-general={g.id}><div data-buff-stat={row.stat}>
                  <button type="button" aria-expanded={isOpen} aria-controls={panelIdFor(key)} className={`buff-row buff-row-click bl-line${isOpen?' buff-row-open':''}`} onClick={()=>toggle(key)}>
                    {statLabel}
                    {count>1&&<span className="bl-who"><CharIcon c={g} size={26} round={true}/>{names[gi]}</span>}
                    <span className="bl-val">{buffValueParts(cell.parts)}{cell.more>0&&<span className="buff-more">+{cell.more}</span>}</span>
                  </button>
                  <div id={panelIdFor(key)} hidden={!isOpen} className="buff-sources bl-panel">
                    <BuffCellSources stat={row.stat} buff={cell.buff} title={<div className="bg-panel-title"><span>{statName}</span> · <span>{names[gi]}</span></div>}/>
                  </div>
                </div></div>
              </div>
            )
          }
          return(
            <div key={row.stat} className="bl-row bl-varies" data-buff-row={row.stat} data-buff-row-kind="varies">
              {statLabel}
              <div className="bl-vals">
                {row.cells.map((cell,gi)=>{
                  const g=entries[gi].general
                  if(!cell) return <span key={g.id} className="bl-none" style={{gridColumn:gi+1}} aria-hidden="true">—</span>
                  const key=`${g.id}|${row.stat}`
                  const isOpen=expanded===key
                  return(
                    <div key={g.id} className="bl-contents" data-buff-general={g.id}><div className="bl-contents" data-buff-stat={row.stat}>
                      <button type="button" aria-expanded={isOpen} aria-controls={panelIdFor(key)} className={`buff-row buff-row-click bl-cell${isOpen?' buff-row-open':''}`} style={{gridColumn:gi+1}} onClick={()=>toggle(key)}>
                        <span className="sr-only">{statName} · {names[gi]}: </span>
                        <span className="bl-cell-val">{buffValueParts(cell.parts)}</span>
                        {!commonDuration&&cell.duration&&<small>{localizedDuration(cell.duration,locale)}</small>}
                        {cell.more>0&&<span className="buff-more">+{cell.more}</span>}
                      </button>
                      <div id={panelIdFor(key)} hidden={!isOpen} className="buff-sources bl-panel">
                        <BuffCellSources stat={row.stat} buff={cell.buff} title={<div className="bg-panel-title"><span>{statName}</span> · <span>{names[gi]}</span></div>}/>
                      </div>
                    </div></div>
                  )
                })}
              </div>
            </div>
          )
        })}
        {enemyRows.length>0&&(
          <div className="bl-enemy">
            <div className="bl-enemy-h">{t('buffs.onEnemy')}</div>
            {enemyRows.map(item=>{
              const key=`deb|${item.target}|${item.dir}|${item.stat}`
              const isOpen=expanded===key
              return(
                <div key={key} className="bl-row" data-buff-enemy-row={item.stat}>
                  <button type="button" aria-expanded={isOpen} aria-controls={panelIdFor(key)} className={`buff-row buff-row-click bl-line${isOpen?' buff-row-open':''}`} onClick={()=>toggle(key)}>
                    <span className="bl-stat"><span className="buff-stat-name">{localizedText(item.stat,locale)}</span><small>{localizedTarget(item.target,locale)}</small></span>
                    <span className="bl-val"><span className="buff-down">{enemyDebuffText(item,SPECIAL_STATS)}</span></span>
                  </button>
                  <div id={panelIdFor(key)} hidden={!isOpen} className="buff-sources bl-panel">
                    {item.sources.map((x,i)=>(
                      <div key={i} className="buff-source-contribution">
                      <div className="buff-source-row">
                        <CharIcon c={x.owner} size={16} round={true}/>
                        <span className="buff-source-name">{localizedCharacter(x.owner,locale).displayName}</span>
                        <span className="buff-down">{enemyDebuffText({stat:item.stat,dir:x.dir,value:x.contribution},SPECIAL_STATS)}</span>
                      </div>
                      <BuffSourceEvidence source={x}/>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }
  if(isList){
    return(
      <div className={`scol ${side==='attack'?'atk':'def'} buff-list-side`} data-buff-side={side}>
        {!hasAny&&!hasEnemyDebuffs?<p className="scol-none">{t('noRelevantBuffs')}</p>:renderList()}
        <TeamEffectReference sources={references}/>
      </div>
    )
  }
  return(
    <div className={`scol ${side==='attack'?'atk':'def'}`} data-buff-side={side}>
      <div className="scol-lbl" style={{color:ac,borderBottomColor:`color-mix(in srgb, ${ac} 27%, transparent)`}}>{label}</div>
      <div className="buff-summary-note">{t('buffs.calculatedFromFormation')}</div>
      {!hasAny&&!hasEnemyDebuffs?<p className="scol-none">{t('noRelevantBuffs')}</p>:statRows.length>0&&(
        <div className="buff-grid-scroll">
          <div className="buff-grid" style={{'--buff-cols':entries.length}}>
            <div className="bg-corner" style={{gridRow:1,gridColumn:1}}/>
            {entries.map(({general:g},gi)=>(
              <div key={g.id} className="bg-colhead" data-buff-general={g.id} style={{gridRow:1,gridColumn:gi+2}}>
                <div className="scol-gen-hdr" style={{color:ac}}>
                  <CharIcon c={g} size={30} round={true}/>
                  <b>{names[gi]}</b>
                  {g.unit_type&&<span className="scol-unit-badge" style={{background:`color-mix(in srgb, ${ac} 13%, transparent)`,color:ac,border:`1px solid color-mix(in srgb, ${ac} 27%, transparent)`}}>{localizedText(g.unit_type,locale)}</span>}
                </div>
              </div>
            ))}
            {statRows.map((stat,si)=>{
              const row=2+si*2
              return[
                <div key={`stat-${stat}`} className="bg-stat" style={{gridRow:row,gridColumn:1}} aria-hidden="true">{localizedText(stat,locale)}</div>,
                ...entries.map(({general:g},gi)=>{
                  const buff=activeStats[gi].get(stat)
                  if(!buff) return <div key={`${stat}-${g.id}`} className="bg-empty" style={{gridRow:row,gridColumn:gi+2}}/>
                  return(
                    <div key={`${stat}-${g.id}`} className="bg-contents" data-buff-general={g.id}>
                      {renderCell(g,gi,stat,buff,row)}
                    </div>
                  )
                }),
              ]
            })}
          </div>
        </div>
      )}
      {hasEnemyDebuffs&&Object.entries(enemyDebuffs).map(([target,{up,down,sources={}}])=>{
        const allStats=[
          ...Object.keys(down).map(s=>({s,v:down[s]||0,d:'down'})),
          ...Object.keys(up).map(s=>({s,v:up[s]||0,d:'up'})),
        ].filter(x=>x.v>0)
        if(!allStats.length) return null
        return(
          <div key={target} className="scol-gen" style={{marginTop:'.5rem',borderColor:'rgba(176,80,0,.35)'}}>
            <div className="scol-gen-hdr" style={{color:'#b05000',fontSize:'.78rem',fontWeight:800,letterSpacing:'.02em'}}>
              <span style={{fontSize:'.85rem'}}>↓</span> {localizedTarget(target,locale)}
            </div>
            <div className="buff-stats">
              {allStats.map(({s,v,d})=>{
                const skey=`${d}|${s}`
                const srcs=sources[skey]||[]
                const rowKey=`deb|${target}|${skey}`
                const isOpen=expanded===rowKey
                return(
                  <div key={s}>
                    <button type="button" aria-expanded={isOpen} aria-controls={`${disclosureId}-${encodeURIComponent(rowKey)}`} className={`buff-row buff-row-click${isOpen?' buff-row-open':''}`}
                         style={{background:'rgba(176,80,0,.07)',borderColor:'rgba(176,80,0,.22)'}}
                         onClick={()=>setExpanded(isOpen?null:rowKey)}>
                      <span className="buff-stat-name" style={{color:'#b05000',fontWeight:700,fontSize:'.75rem'}}>{localizedText(s,locale)}</span>
                      <span className="buff-vals">
                        {v>0&&<span className="buff-down">{enemyDebuffText({stat:s,dir:d,value:v},SPECIAL_STATS)}</span>}
                        <span className="buff-chevron" aria-hidden="true">{isOpen?'▴':'▾'}</span>
                      </span>
                    </button>
                    {(
                      <div id={`${disclosureId}-${encodeURIComponent(rowKey)}`} hidden={!isOpen} className="buff-sources">
                        {srcs.map((x,i)=>(
                          <div key={i} className="buff-source-contribution">
                          <div className="buff-source-row">
                            <CharIcon c={x.owner} size={16} round={true}/>
                            <span className="buff-source-name">{localizedCharacter(x.owner,locale).displayName}</span>
                            <span className="buff-down">{enemyDebuffText({stat:s,dir:x.dir,value:x.contribution},SPECIAL_STATS)}</span>
                          </div>
                          <BuffSourceEvidence source={x}/>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
      <TeamEffectReference sources={references}/>
    </div>
  )
}

// ── TIER LIST (CW Metawatch) ──────────────────────────────────────────────────
// Per-tier visual config. `badge`=header chip gradient, `label`=tier label text
// colour, `accent`=team-card left bar, `ring`=avatar border on light cards.
export const TIER_DEFS={
  SS:{label:'#f5d77e', accent:'#f0c14b', ring:'#b9912e',           badge:'linear-gradient(180deg,#f9de86,#d4a32c)', badgeText:'#4a3408'},
  S :{label:'#c23b30', accent:'#c23b30', ring:'rgba(194,59,48,.4)',  badge:'linear-gradient(180deg,#e2564a,#c23b30)', badgeText:'#fff'},
  A :{label:'#c75f1a', accent:'#d76a1f', ring:'rgba(215,106,31,.4)', badge:'linear-gradient(180deg,#f0903f,#d76a1f)', badgeText:'#fff'},
  B :{label:'#b07d18', accent:'#d39a25', ring:'rgba(211,154,37,.45)',badge:'linear-gradient(180deg,#edc24f,#d39a25)', badgeText:'#4a3408'},
  C :{label:'#2f66bd', accent:'#2f66bd', ring:'rgba(47,102,189,.4)', badge:'linear-gradient(180deg,#5b8fd6,#2f66bd)', badgeText:'#fff'},
}

// Star of David / shield star used in the SS header (lucide "star" path).
const SS_STAR='M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z'

function TierTeamCard({team,def,ss=false,onLoadTeam}){
  const {findCharByName}=useReleaseData()
  const locale = useLocale()
  const{t}=useTranslation('common')
  const chars=team.members.map(findCharByName).filter(Boolean)
  const teamName=localizedTeamName(team.name,locale.code)
  // Clicking a team card loads it into the Party Builder (attacking side).
  const load=onLoadTeam?()=>onLoadTeam(chars,'attack'):null
  const Card=load?Link:'div'
  const interactive=load?{
    to:'/builder',
    role:'button',
    'aria-label':`${t('setAttacker')}: ${teamName}`,
    onClick:event=>{
      event.preventDefault()
      load()
    },
    onKeyDown:event=>{
      if(event.key!==' ')return
      event.preventDefault()
      load()
    },
  }:{}
  const style={'--mw-accent':def.accent,'--mw-ring':ss?'#b9912e':def.ring,'--mw-faction':CC[team.country]||'#8a7a62'}
  return(
    <Card className={'mw-team'+(ss?' mw-team--ss':'')+(load?' mw-team--load':'')} data-team-preset={team.name} style={style} {...interactive}>
      <div className="mw-team-head">
        <div className="mw-team-name">{teamName}</div>
        <span className="mw-team-faction">{countryGroupLabel(team.country,locale,t)}</span>
      </div>
      <div className="mw-team-members" dir="ltr">
        {chars.map((c,ci)=>{
          const star6=(c.skills||[]).some(s=>s.star6)
          const roleType=roleBadgeType(c)
          const roleLabel=roleType?localizedText(roleType,locale):null
          return(
            <div key={ci} className="mw-member" dir={locale.direction}>
              <div className="mw-avatar">
                <CharIcon c={c} size={48} round={true} className="mw-avatar-img"/>
              </div>
              {(roleType||star6)&&<div className="mw-badges">
                {roleType&&<span className={`mw-role-badge mw-role-badge-${roleType.toLowerCase()}`} data-role-badge={roleType} role="img" aria-label={roleLabel} title={roleLabel}>
                  <img src={ROLE_SKILL_ICON[roleType]} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable="false"/>
                </span>}
                {star6&&<span className="mw-badge" data-cw6-badge="true" dir="ltr">☆6</span>}
              </div>}
              <span className="mw-mem-name">{localizedCharacter(c, locale).displayName}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

const TIER_ORDER=['S','A','B','C']

export function TierPage({onLoadTeam}){
  const { t } = useTranslation('common')
  // The SS showcase is drawn only while a team actually holds that tier.
  const ssTeams=TIER_TEAMS.filter(team=>team.tier==='SS')
  const tiers=TIER_ORDER.map(tier=>({tier,def:TIER_DEFS[tier],teams:TIER_TEAMS.filter(team=>team.tier===tier)})).filter(row=>row.teams.length)
  const jumpTo=tier=>{
    const target=document.getElementById(`mw-tier-${tier}`)
    if(!target) return
    const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'})
  }
  return(
    <div className="mw-wrap">
      <div className="mw-inner">

        {/* Hero header + tier jump bar */}
        <header className="mw-hero">
          <h1 className="mw-hero-title">{t('meta.title')}</h1>
          <p className="mw-hero-sub">{t('meta.subtitle')}</p>
          <div className="mw-jump">
            {tiers.map(({tier,def})=>(
              <button key={tier} type="button" className="mw-jump-btn" style={{background:def.badge,color:def.badgeText}} onClick={()=>jumpTo(tier)} aria-label={t('meta.tier',{tier})}>{tier}</button>
            ))}
          </div>
          <div className="mw-hero-accent"/>
        </header>

        {/* SS — apex showcase (single, centered team) */}
        {ssTeams.length>0&&<section className="mw-ss">
          <div className="mw-ss-head">
            <svg className="mw-ss-watermark" width="180" height="180" viewBox="0 0 24 24" fill="#f5d77e" aria-hidden="true"><path d={SS_STAR}/><path d="M5 21h14"/></svg>
            <div className="mw-ss-badge">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="#4a3408" stroke="#4a3408" strokeWidth="1" strokeLinejoin="round" aria-hidden="true"><path d={SS_STAR}/><path d="M5 21h14"/></svg>
            </div>
            <div className="mw-ss-titles">
              <div className="mw-ss-title">{t('meta.tier', { tier: 'SS' })}</div>
              <div className="mw-ss-sub">{t('meta.apex')}</div>
            </div>
            <div className="mw-ss-sheen"/>
          </div>
          <div className="mw-ss-body">
            <div className="mw-ss-teams">
              {ssTeams.map(team=><TierTeamCard key={team.name} team={team} def={TIER_DEFS.SS} ss onLoadTeam={onLoadTeam}/>)}
            </div>
            <div className="mw-ss-tagline">{t('meta.kings')}</div>
          </div>
        </section>}

        {/* S / A / B / C — a coloured rail per tier, teams flow beside it */}
        {tiers.map(({tier,def,teams})=>(
          <section key={tier} id={`mw-tier-${tier}`} className="mw-section" style={{'--mw-accent':def.accent}} aria-labelledby={`mw-tier-${tier}-label`}>
            <div className="mw-tier-head">
              <div className="mw-tier-badge" style={{background:def.badge,color:def.badgeText}} aria-hidden="true">{tier}</div>
              <h2 id={`mw-tier-${tier}-label`} className="mw-tier-label" style={{color:def.label}}>{t('meta.tier', { tier })}</h2>
            </div>
            <div className="mw-teams">
              {teams.map(team=><TierTeamCard key={team.name} team={team} def={def} onLoadTeam={onLoadTeam}/>)}
            </div>
          </section>
        ))}

        <p className="mw-source">{t('meta.source')}</p>
      </div>
    </div>
  )
}

// ── TEAM COST PAGE ────────────────────────────────────────────────────────────
const COST_CHARACTERS=ALL.map(c=>({ ...c, rarity:characterInitialRarity(c) }))
const COST_CHARACTER_BY_ID=new Map(COST_CHARACTERS.map(c=>[c.id,c]))
const normalizeCostDraft=value=>normalizeTeamCostDraft(value,COST_CHARACTER_BY_ID)

export function TeamCostPage(){
  const {ALL,findCharByName}=useReleaseData()
  const allChars=useMemo(()=>ALL.map(c=>({...c,rarity:characterInitialRarity(c)})),[ALL])
  const { t } = useTranslation('common')
  const locale = useLocale()
  const[draft,setDraft]=useStoredDraft(TEAM_COST_DRAFT_KEY,createTeamCostDraft,normalizeCostDraft)
  const slots=draft.slots.map(id=>COST_CHARACTER_BY_ID.get(id)||null)
  const skillsDone=draft.skillsDone
  const[picker,setPicker]=useState(null)
  const[search,setSearch]=useState('')
  const[pickerState,setPickerState]=useState(null)
  const[pickerUnit,setPickerUnit]=useState(null)
  const closePicker=()=>{setPicker(null);setSearch('')}
  const pickerInputRef=useRef(null)

  const COST=RED_CRYSTAL_TOTAL_COST
  const SKILL_COSTS=RED_CRYSTAL_SKILL_COSTS
  const RCOL={N:'#68704a',R:'#3d9970',SR:'#3d6eb5',UR:'#c0392b'}

  const remainingCost=(rarity,done)=>SKILL_COSTS[rarity||'SR'].slice(done).reduce((s,v)=>s+v,0)


  const filtered=searchCharacters(filterCharactersByStateAndUnit(allChars,{state:pickerState,unit:pickerUnit}).slice().sort((a,b)=>compareCharacters(a,b,locale.code)),search,locale)

  const setSlot=(idx,char)=>{
    setDraft(p=>({ ...p, slots:p.slots.map((id,i)=>i===idx?char.id:id), skillsDone:p.skillsDone.map((done,i)=>i===idx?0:done) }))
    setPicker(null);setSearch('')
  }
  const clearSlot=(idx)=>{
    setDraft(p=>({ ...p, slots:p.slots.map((id,i)=>i===idx?null:id), skillsDone:p.skillsDone.map((done,i)=>i===idx?0:done) }))
  }
  const clearAll=()=>setDraft(createTeamCostDraft())
  // Example = the first Metawatch team, offered only while every slot is empty
  // (the updater re-checks, so saved slots are never overwritten).
  const loadExample=()=>setDraft(p=>{
    if(p.slots.some(Boolean)) return p
    const ids=(TIER_TEAMS[0]?.members||[]).map(name=>findCharByName(name)?.id).filter(id=>COST_CHARACTER_BY_ID.has(id)).slice(0,4)
    if(!ids.length) return p
    const base=createTeamCostDraft()
    return {...base,slots:base.slots.map((id,i)=>ids[i]||null)}
  })
  const toggleSkill=(idx,n)=>setDraft(p=>({ ...p, skillsDone:p.skillsDone.map((done,i)=>i===idx?(done>=n?n-1:n):done) }))

  const filled=slots.filter(Boolean)
  const total=slots.reduce((s,c,idx)=>{if(!c)return s;const r=characterInitialRarity(c);return s+remainingCost(r,skillsDone[idx])},0)
  const urCount=filled.filter(c=>characterInitialRarity(c)==='UR').length
  const srCount=filled.filter(c=>characterInitialRarity(c)==='SR').length
  const rCount=filled.filter(c=>characterInitialRarity(c)==='R').length
  const nCount=filled.filter(c=>characterInitialRarity(c)==='N').length

  return(
    <div className="team-cost-page">

      {/* Header */}
      <header className="tc-head">
        <h1>{t('teamCost.title')}</h1>
        <p>{t('teamCost.description')}</p>
      </header>

      {/* Crystal total */}
      <section className="tc-summary" aria-live="polite">
        <div className="tc-summary-main">
          <img src="/icons/controls/red_crystal.webp" alt="" aria-hidden="true"/>
          <div>
          <span>{t('teamCost.needed')}</span>
            <strong>{formatLocaleNumber(total,locale)}</strong>
          </div>
        </div>
        <div className="tc-summary-meta">
          {urCount>0&&<span style={{'--rarity-color':RCOL.UR}}><b>{urCount}</b> UR</span>}
          {srCount>0&&<span style={{'--rarity-color':RCOL.SR}}><b>{srCount}</b> SR</span>}
          {rCount>0&&<span style={{'--rarity-color':RCOL.R}}><b>{rCount}</b> R</span>}
          {nCount>0&&<span style={{'--rarity-color':RCOL.N}}><b>{nCount}</b> N</span>}
          {filled.length===0&&<span className="tc-summary-empty">{t('teamCost.chooseSlot')}</span>}
          {filled.length===0&&<button type="button" className="tc-clear-all ux-example-btn" onClick={loadExample}>{t('ux.example.load')}</button>}
          {filled.length>0&&<button type="button" className="tc-clear-all" onClick={clearAll}>{t('teamCost.clearAll')}</button>}
        </div>
      </section>

      {/* 4 Slots */}
      <div className="tc-section-head">
        <h2>{t('teamCost.team')}</h2>
        <span>{t('teamCost.selected', { count: filled.length })}</span>
      </div>
      <section className="tc-slots" aria-label={t('teamCost.team')}>
        {slots.map((char,idx)=>{
          const rarity=char?characterInitialRarity(char):null
          const displayName=char?localizedCharacter(char, locale).displayName:''
          const fc=char?(CC[char.country]||'#888'):null
          const rc=rarity?RCOL[rarity]:'#888'
          const done=skillsDone[idx]
          const remaining=char?remainingCost(rarity,done):null
          const isMaxed=char&&remaining===0
          return char?(
            <div key={idx} data-cost-slot={idx} className="tc-slot-card tc-slot-filled" style={{
              borderRadius:'16px',overflow:'hidden',
              border:`2px solid ${rc}55`,
              background:`linear-gradient(160deg,${rc}0d,var(--sur))`,
              boxShadow:`0 3px 16px ${rc}18`,
              display:'flex',flexDirection:'column',
              transition:'transform .15s',
            }}
              onMouseEnter={e=>e.currentTarget.style.transform='translateY(-2px)'}
              onMouseLeave={e=>e.currentTarget.style.transform=''}>
              {/* Portrait */}
              <div style={{position:'relative',aspectRatio:'1 / 1',background:fc+'15',overflow:'hidden'}}>
                {char.icon?<img src={char.icon} className="tc-character-icon" loading="lazy" decoding="async" style={{width:'100%',height:'100%',objectFit:'contain',objectPosition:'center'}} alt={displayName}/>
                :char.image?<img src={persosThumb(char.image)} loading="lazy" decoding="async" style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'top center'}} alt={displayName}/>
                :<div style={{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'2rem',fontWeight:800,color:fc+'66'}}>{displayName[0]}</div>}
                <div style={{position:'absolute',top:'6px',left:'6px',padding:'1px 7px',borderRadius:'5px',background:rc,color:'white',fontSize:'.6rem',fontWeight:800}}>{rarity}</div>
                <button type="button" className="tc-remove" aria-label={t('teamCost.removeGeneral',{name:displayName})} onClick={()=>clearSlot(idx)}>✕</button>
              </div>
              {/* Info */}
              <div style={{padding:'8px 10px',display:'flex',flexDirection:'column',gap:'7px',flex:1}}>
                <div>
                  <div style={{fontWeight:800,fontSize:'.82rem',color:'var(--txt)',lineHeight:1.2,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{displayName}</div>
                  <div style={{fontSize:'.6rem',color:'var(--txt3)',marginTop:'1px',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{localizedText(FACTIONS.find(f=>f.id===char.country)?.label||char.country, locale)}</div>
                </div>
                {/* Skill toggles */}
                <div style={{display:'flex',gap:'4px'}}>
                  {[1,2,3].map(n=>{
                    const active=done>=n
                    return(
                      <button key={n} type="button" className="tc-skill-toggle" aria-label={t('teamCost.skillCompleted',{name:displayName,number:n})} aria-pressed={active}
                        onClick={e=>{e.stopPropagation();toggleSkill(idx,n)}}>{n}</button>
                    )
                  })}
                </div>
                {/* Cost row */}
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:'auto'}}>
                  {isMaxed?(
                    <span style={{fontSize:'.72rem',fontWeight:800,color:'#3d9970'}}>✓ {t('teamCost.maxed')}</span>
                  ):(
                    <div style={{display:'flex',alignItems:'center',gap:'3px'}}>
                      <img src="/icons/controls/red_crystal.webp" alt={t('redCrystalAlt')} style={{width:14,height:14,objectFit:'contain'}}/>
                      <span style={{fontWeight:900,fontSize:'.88rem',color:rc}}>{remaining === null ? '' : formatLocaleNumber(remaining,locale)}</span>
                    </div>
                  )}
                  <button type="button" className="tc-change" aria-label={t('teamCost.changeGeneral',{name:displayName})} onClick={()=>{setPicker(idx);setSearch('')}}>{t('teamCost.change')}</button>
                </div>
              </div>
            </div>
          ):(
            <button key={idx} data-cost-slot={idx} className="tc-slot-card tc-slot-empty" onClick={()=>{setPicker(idx);setSearch('')}} style={{
              borderRadius:'18px',border:'2px dashed var(--bdr)',
              background:'var(--sur)',minHeight:'120px',
              display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'8px',
              cursor:'pointer',transition:'all .15s',color:'var(--txt3)',
            }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor='#6a30c8';e.currentTarget.style.background='#6a30c808'}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--bdr)';e.currentTarget.style.background='var(--sur)'}}>
              <div style={{fontSize:'2rem',opacity:.3}}>＋</div>
              <div style={{fontSize:'.8rem',fontWeight:700}}>{t('teamCost.slot', { number: idx + 1 })}</div>
              <div style={{fontSize:'.68rem',opacity:.6}}>{t('teamCost.clickAdd')}</div>
            </button>
          )
        })}
      </section>

      {/* Rarity reference */}
      <div className="tc-reference-head">
        <h2>{t('teamCost.skills')}</h2>
        <span>{t('teamCost.byRarity')}</span>
      </div>
      <div className="tc-cost-table-wrap">
        <table className="tc-cost-table" aria-label={`${t('teamCost.needed')} · ${t('teamCost.byRarity')}`}>
          <thead>
            <tr>
              <th>{t('teamCost.rarity')}</th>
              <th>{t('teamCost.skill', { number: 1 })}</th>
              <th>{t('teamCost.skill', { number: 2 })}</th>
              <th>{t('teamCost.skill', { number: 3 })}</th>
              <th>{t('teamCost.total')}</th>
            </tr>
          </thead>
          <tbody>
            {(['N','R','SR','UR']).map(r=>(
              <tr key={r} style={{'--rarity-color':RCOL[r]}}>
                <th scope="row">{r}</th>
                 {SKILL_COSTS[r].map((value,index)=><td key={index}>{formatLocaleNumber(value,locale)}</td>)}
                <td className="tc-cost-total">
                  <img src="/icons/controls/red_crystal.webp" alt="" aria-hidden="true"/>
                  {formatLocaleNumber(COST[r],locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Picker modal */}
      {picker!==null&&(
        <Dialog className="overlay" onClose={closePicker} aria-label={`${t('teamCost.selectGeneral')} · ${t('teamCost.slot', { number: picker + 1 })}`}
          initialFocus={()=>pickerInputRef.current} returnFocus={()=>document.querySelector(`[data-cost-slot="${picker}"] .tc-change, button[data-cost-slot="${picker}"]`)}>
          <div className="picker" onClick={e=>e.stopPropagation()} style={{maxWidth:'560px',maxHeight:'80vh'}}>
            <div className="picker-head">
              <span>{t('teamCost.selectGeneral')} — {t('teamCost.slot', { number: picker + 1 })}</span>
              <button className="x-btn" aria-label={t('close')} onClick={closePicker}>✕</button>
            </div>
            <div className="picker-filters">
              <input ref={pickerInputRef} type="search" className="picker-search" aria-label={t('teamCost.search')} placeholder={t('teamCost.search')} value={search} onChange={e=>setSearch(e.target.value)}/>
              {search&&<button type="button" className="search-clear" onClick={()=>{setSearch('');pickerInputRef.current?.focus()}}>{t('clear')}</button>}
            </div>
            <PickerFilters characters={allChars} state={pickerState} unit={pickerUnit} onState={setPickerState} onUnit={setPickerUnit}/>
            <div className="tc-picker-body" style={{overflowY:'auto',maxHeight:'55vh',padding:'8px'}}>
              {!filtered.length&&<p className="search-empty" role="status">{search.trim()?t('stats.noCharacterMatches',{query:search}):t('ux.filters.noMatches')}</p>}
              <div className="tc-picker-grid" style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(110px,1fr))',gap:'8px'}}>
                {filtered.map(c=>{
                  const rarity=characterInitialRarity(c)
                  const rc=RCOL[rarity]
                  const isSelected=slots.some(s=>s?.id===c.id)
                  const displayName=localizedCharacter(c, locale).displayName
                  return(
                    <button key={c.id} className="tc-picker-card" disabled={isSelected} onClick={()=>setSlot(picker,c)} style={{
                      borderRadius:'12px',border:`1.5px solid ${isSelected?'var(--bdr)':rc+'55'}`,
                      background:isSelected?'var(--bg2)':rc+'0a',
                      padding:'8px',display:'flex',flexDirection:'column',alignItems:'center',gap:'5px',
                      cursor:isSelected?'not-allowed':'pointer',opacity:isSelected?.5:1,
                      transition:'all .12s',
                    }}
                      onMouseEnter={e=>{if(!isSelected)e.currentTarget.style.background=rc+'18'}}
                      onMouseLeave={e=>{if(!isSelected)e.currentTarget.style.background=rc+'0a'}}>
                      <div className="tc-picker-avatar" style={{width:52,height:52,borderRadius:'50%',overflow:'hidden',border:`2px solid ${rc}55`,background:rc+'18',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                        {c.icon?<img src={c.icon} loading="lazy" decoding="async" style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'top center'}} alt={displayName}/>
                        :c.image?<img src={persosThumb(c.image)} loading="lazy" decoding="async" style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'top center'}} alt={displayName}/>
                        :<span style={{fontWeight:700,color:rc,fontSize:'1.1rem'}}>{displayName[0]}</span>}
                      </div>
                      <div style={{fontWeight:700,fontSize:'.68rem',color:'var(--txt)',textAlign:'center',lineHeight:1.2}}>{displayName}</div>
                      <div style={{padding:'1px 7px',borderRadius:'5px',background:rc,color:'white',fontSize:'.6rem',fontWeight:800}}>{rarity}</div>
                      <div style={{fontSize:'.62rem',color:rc,fontWeight:700}}><img src="/icons/controls/red_crystal.webp" alt={t('redCrystalAlt')} style={{width:14,height:14,objectFit:"contain",verticalAlign:"middle",marginInlineEnd:2}}/>{formatLocaleNumber(COST[rarity],locale)}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}

// ── CW GUIDE ──────────────────────────────────────────────────────────────────
