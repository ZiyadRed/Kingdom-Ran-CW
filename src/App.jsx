import { useState, useEffect, useRef, lazy, Suspense, startTransition } from 'react'
import { Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { canonicalPath, characterRouteId, routeSeo, setSeo } from './seo.js'
import { enabledLocales, localePrefixedPath, stripLocalePrefix, useLocale, writeLocalePreference } from './i18n/index.js'
import { builderStateHasSetup, createDefaultBuilderState, DEFAULT_BUILDER_SKILL_MASK, defaultRoleMasks, defaultRoleSelection, reconcileBuilderState, usePersistedBuilderState } from './builder-storage.js'
import { decodeBuilderShareSearch } from './builder-share.js'
import RouteErrorBoundary from './RouteErrorBoundary.jsx'
import Dialog from './Dialog.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { ROUTE_MODULES } from './route-modules.js'

// Inlined here (no data import) so the shell — and the Home route — never pull
// in the character data / engine chunk. Pages resolve their own data lazily.
const DEFAULT_SK = DEFAULT_BUILDER_SKILL_MASK
const defaultSks = () => Array.from({length:4}, () => ({...DEFAULT_SK}))

// Route pages are code-split: the page bundle (and the data/engine it pulls)
// loads on first navigation instead of blocking the initial Home render.
const ArchiveTabs = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.ArchiveTabs })))
const ArchiveHubPage = lazy(ROUTE_MODULES.archive.load)
const CW6SceneCardsPage = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.CW6SceneCardsPage })))
const ArchivePage = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.ArchivePage })))
const BuilderPage = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.BuilderPage })))
const SimPage = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.SimPage })))
const BuffsPage = lazy(() => ROUTE_MODULES.buffs.load().then(m => ({ default: m.BuffsPage })))
const TierPage = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.TierPage })))
const TeamCostPage = lazy(() => ROUTE_MODULES.pages.load().then(m => ({ default: m.TeamCostPage })))
const CWStatsPage = lazy(() => ROUTE_MODULES.stats.load().then(m => ({ default: m.CWStatsPage })))
const CWGuidePage = lazy(() => ROUTE_MODULES.guide.load().then(m => ({ default: m.CWGuidePage })))
const GuideHubPage = lazy(() => ROUTE_MODULES.guide.load().then(m => ({ default: m.GuideHubPage })))
const CastlePointsPage = lazy(() => ROUTE_MODULES.castle.load())

const PAGES=['Home','Archive','Guide','Party Builder','Battle Order','Castle Points','Buffs','Tier List','Team Cost','Stats Calculator']
const PAGE_TO_ROUTE={
  'Home':'/',
  'Archive':'/archive',
  'Guide':'/guide',
  'Party Builder':'/builder',
  'Battle Order':'/sim',
  'Castle Points':'/castle-points',
  'Buffs':'/buffs',
  'Tier List':'/tiers',
  'Team Cost':'/cost',
  'Stats Calculator':'/cw-stats',
}
const NAV_GROUPS=[
  {
    label:'Archive',
    route:'/archive',
    pages:['Archive'],
    items:[
      {label:'Characters',route:'/archive/characters',note:'Skills, stats, and factions'},
      {label:'CW6★ Scene Cards',route:'/archive/cw6-scene-cards',note:'Owners and translated skills'},
    ],
  },
  {
    label:'Teams',
    route:'/builder',
    pages:['Tier List','Party Builder','Battle Order'],
    items:[
      {label:'Party Builder',route:'/builder',note:'Build attacking and defending teams'},
      {label:'Metawatch',route:'/tiers',note:'Current recommended formations'},
      {label:'Battle Order',route:'/sim',note:'Review turns and team buffs'},
    ],
  },
  {label:'Guide',route:'/guide',pages:['Guide']},
  {
    label:'Tools',
    route:'/buffs',
    pages:['Buffs','Stats Calculator','Team Cost','Castle Points'],
    items:[
      {label:'Buff Tracker',route:'/buffs',note:'Mark owned sources and totals'},
      {label:'Stats Calculator',route:'/cw-stats',note:'Calculate Castle War power'},
      {label:'Team Cost',route:'/cost',note:'Plan red crystal costs'},
      {label:'Castle Points',route:'/castle-points',note:'Project alliance ranking'},
    ],
  },
]
const MOBILE_TABS=[
  {label:'Archive',page:'Archive',route:'/archive',icon:'archive'},
  {label:'Builder',page:'Party Builder',route:'/builder',icon:'teams'},
  {label:'Metawatch',page:'Tier List',route:'/tiers',icon:'rank'},
  {label:'Guide',page:'Guide',route:'/guide',icon:'book'},
]
const TOOL_PAGES=['Buffs','Stats Calculator','Team Cost','Castle Points']
const TOOL_LINKS=NAV_GROUPS.find(group=>group.label==='Tools').items
const NAV_LABEL_KEYS={Archive:'archive',Characters:'characters','CW6★ Scene Cards':'sceneCards',Teams:'teams',Builder:'partyBuilder','Party Builder':'partyBuilder',Metawatch:'metawatch','Battle Order':'battleOrder',Guide:'guide',Tools:'tools','Buff Tracker':'buffTracker','Stats Calculator':'statsCalculator','Team Cost':'teamCost','Castle Points':'castlePoints'}
const NAV_NOTE_KEYS={'Skills, stats, and factions':'charactersNote','Owners and translated skills':'sceneCardsNote','Build attacking and defending teams':'partyBuilderNote','Current recommended formations':'metawatchNote','Review turns and team buffs':'battleOrderNote','Mark owned sources and totals':'buffTrackerNote','Calculate Castle War power':'statsCalculatorNote','Plan red crystal costs':'teamCostNote','Project alliance ranking':'castlePointsNote'}
const navText=(t,value)=>t(`nav.${NAV_LABEL_KEYS[value]||value}`,{defaultValue:value})
const navNote=(t,value)=>t(`nav.${NAV_NOTE_KEYS[value]||value}`,{defaultValue:value})
function routeMatches(pathname,page){
  const r=PAGE_TO_ROUTE[page]
  if(pathname===r||pathname===r+'/') return true
  if(pathname.startsWith(r+'/')) return true
  return false
}
function currentPage(pathname){
  return PAGES.find(p=>routeMatches(pathname,p))||'Home'
}
function UiIcon({name,size=20}){
  const common={width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.9,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true}
  if(name==='archive') return <svg {...common}><circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3.7 2.3-5.5 5.5-5.5s5 1.8 5.5 5.5"/><path d="M16 5h5M16 9h5M17 13h4M17 17h4"/></svg>
  if(name==='rank') return <svg {...common}><path d="M6 20v-6M12 20V9M18 20V4"/><path d="m4 10 5-4 4 2 6-6"/></svg>
  if(name==='teams') return <svg {...common}><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2.5 20c.4-4 2.2-6 5.5-6s5.1 2 5.5 6M14 15c3.7-.5 6.2 1.2 6.8 5"/></svg>
  if(name==='book') return <svg {...common}><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H11v17H7.5A3.5 3.5 0 0 0 4 22z"/><path d="M20 5.5A3.5 3.5 0 0 0 16.5 2H13v17h3.5A3.5 3.5 0 0 1 20 22z"/></svg>
  if(name==='tools') return <svg {...common}><path d="m14.7 6.3 3-3a4.2 4.2 0 0 1-5.3 5.3l-7 7a2.1 2.1 0 1 0 3 3l7-7a4.2 4.2 0 0 0 5.3-5.3l-3 3z"/></svg>
  if(name==='chevron') return <svg {...common}><path d="m8 10 4 4 4-4"/></svg>
  if(name==='arrow') return <svg {...common} className="ui-icon-arrow"><path d="M5 12h14M14 7l5 5-5 5"/></svg>
  return null
}
function LocaleSwitcher(){
  const locale=useLocale()
  const{t}=useTranslation('common')
  const options=enabledLocales()
  const change=e=>{
    const next=options.find(item=>item.code===e.target.value)
    if(!next||next.code===locale.code) return
    writeLocalePreference(next.code)
    const rawPath=window.location.pathname||'/'
    // canonicalPath maps the legacy /archive/:id form onto /archive/characters/:id.
    // Without it, switching locale from an old bookmark targets /ja|ar/archive/:id,
    // which is not prerendered and now 404s (the SPA rewrite is gone).
    const current=canonicalPath(stripLocalePrefix(rawPath,locale))
    window.location.assign(`${localePrefixedPath(current,next)}${window.location.search}${window.location.hash}`)
  }
  return(
    <label className="locale-switcher">
      <span className="sr-only">{t('localeLabel')}</span>
      <select aria-label={t('localeLabel')} value={locale.code} onChange={change}>
        {options.map(option=><option key={option.code} value={option.code}>{option.nativeLabel}</option>)}
      </select>
    </label>
  )
}
// Shown while a lazy route chunk loads: a top progress bar (immediate "something
// is happening" feedback) plus a content skeleton in place of bare "Loading…".
function RouteFallback(){
  const{t}=useTranslation('common')
  return(
    <>
      <div className="route-progress" aria-hidden="true"><span/></div>
      <div className="route-skeleton" role="status" aria-busy="true" aria-label={t('loading')}>
        <div className="sk sk-title"/>
        <div className="sk sk-sub"/>
        <div className="sk-grid">
          {Array.from({length:8}).map((_,i)=><div key={i} className="sk sk-card"/>)}
        </div>
      </div>
    </>
  )
}
export default function App(){
  const location=useLocation()
  const navigate=useNavigate()
  const locale=useLocale()
  const{t}=useTranslation('common')
  const page=currentPage(location.pathname)
  const initialBuilderShare=decodeBuilderShareSearch(location.search)
  const initialBuilderState=initialBuilderShare.status==='valid'
    ?initialBuilderShare.state
    :initialBuilderShare.status==='invalid'?createDefaultBuilderState():undefined
  const[builderState,setBuilderState,reconcileBuilder]=usePersistedBuilderState(initialBuilderState)
  const[builderShareStatus,setBuilderShareStatus]=useState(initialBuilderShare.status)
  const atk=builderState.attack
  const def=builderState.defense
  const atkSk=builderState.attackSkills
  const defSk=builderState.defenseSkills
  const updateBuilderField=(field,update)=>setBuilderState(previous=>({
    ...previous,
    [field]:typeof update==='function'?update(previous[field]):update,
  }))
  const setAtk=update=>updateBuilderField('attack',update)
  const setDef=update=>updateBuilderField('defense',update)
  const setAtkSk=update=>updateBuilderField('attackSkills',update)
  const setDefSk=update=>updateBuilderField('defenseSkills',update)
  const[moreOpen,setMoreOpen]=useState(false)
  const[openNav,setOpenNav]=useState(null)
  const escapeClosedNav=useRef(null)
  // Storage-derived UI must not render on the hydration pass; see nav-count below.
  const[mounted,setMounted]=useState(false)
  useEffect(()=>{startTransition(()=>setMounted(true))},[])
  const rm=(char,side)=>{
    const isAtk=side==='attack'
    const team=isAtk?atk:def
    const idx=team.findIndex(id=>id===char.id)
    const setTeam=isAtk?setAtk:setDef
    const setSk=isAtk?setAtkSk:setDefSk
    setTeam(p=>p.map(id=>id===char.id?null:id))
    if(idx>=0) setSk(p=>p.map((m,i)=>i===idx?{...DEFAULT_SK}:m))
  }
  // `lookup` (id -> character) lets a newly placed Leader/Strategist start
  // with its role on without taking it from a general already holding it.
  const setSlot=(char,side,idx,lookup)=>{
    const teamKey=side==='attack'?'attack':'defense'
    const skKey=side==='attack'?'attackSkills':'defenseSkills'
    setBuilderState(previous=>{
      const team=[...previous[teamKey]]
      const existing=team.findIndex(id=>id===char.id)
      if(existing!==-1) team[existing]=null
      team[idx]=char.id
      const masks=[...previous[skKey]]
      masks[idx]={...DEFAULT_SK,role:defaultRoleSelection(team,masks,idx,char,lookup)}
      return {...previous,[teamKey]:team,[skKey]:masks}
    })
  }
  // Archive profiles drop a general into the first open Attacking slot (then
  // Defending). A general already on a team, or a full builder, just opens it.
  const addToBuilder=(char,lookup)=>{
    if(char&&!atk.includes(char.id)&&!def.includes(char.id)){
      const atkIdx=atk.findIndex(id=>!id)
      const defIdx=def.findIndex(id=>!id)
      if(atkIdx!==-1) setSlot(char,'attack',atkIdx,lookup)
      else if(defIdx!==-1) setSlot(char,'defense',defIdx,lookup)
    }
    navigate('/builder')
  }
  const swapSides=()=>setBuilderState(previous=>({
    ...previous,
    attack:previous.defense,
    defense:previous.attack,
    attackSkills:previous.defenseSkills,
    defenseSkills:previous.attackSkills,
  }))
  const clearSide=side=>{
    if(side==='attack'){ setAtk(Array(4).fill(null)); setAtkSk(defaultSks()) }
    else { setDef(Array(4).fill(null)); setDefSk(defaultSks()) }
  }
  // Receives already-resolved character objects (BuilderPage resolves names via
  // findCharByName) so the shell doesn't depend on the data module.
  const loadMetaTeam=(chars,side)=>{
    const picked=(chars||[]).filter(Boolean).slice(0,4)
    const slots=[...picked.map(char=>char.id),...Array(Math.max(0,4-picked.length)).fill(null)]
    const masks=defaultRoleMasks(picked)
    if(side==='attack'){ setAtk(slots); setAtkSk(masks) }
    else { setDef(slots); setDefSk(masks) }
    navigate('/builder')
  }
  // Preserve the shell's Home code split. Saved IDs are reconciled against the
  // registry when Builder or Battle Order actually needs them, rather than
  // pulling the large game-data chunk onto Home for returning users.
  const hasBuilderSetup=builderStateHasSetup(builderState)
  const needsBuilderRegistry=page==='Party Builder'||page==='Battle Order'
  useEffect(()=>{
    if(!hasBuilderSetup||!needsBuilderRegistry) return
    let active=true
    import('./core.jsx').then(({ALL})=>{
      if(!active) return
      const shared=decodeBuilderShareSearch(location.search)
      if(shared.status==='valid'){
        const reconciled=reconcileBuilderState(shared.state,ALL)
        if(JSON.stringify(reconciled)!==JSON.stringify(shared.state)) setBuilderShareStatus('invalid')
      }
      reconcileBuilder(ALL)
    })
      .catch(error=>console.error('RanHQ could not load the Builder registry:',error))
    return()=>{active=false}
  },[hasBuilderSetup,needsBuilderRegistry,reconcileBuilder,location.search])
  // Scroll to top when switching top-level tab (not on character deep-link changes within Archive)
  useEffect(()=>{window.scrollTo(0,0)},[page])
  // Close the mobile Tools dialog when navigation or a desktop layout hides its trigger.
  useEffect(()=>{setMoreOpen(false)},[location.pathname])
  useEffect(()=>{
    if(!moreOpen) return
    const desktop=window.matchMedia('(min-width: 769px)')
    const closeOnDesktop=()=>{if(desktop.matches)setMoreOpen(false)}
    closeOnDesktop()
    desktop.addEventListener('change',closeOnDesktop)
    return()=>desktop.removeEventListener('change',closeOnDesktop)
  },[moreOpen])
  useEffect(()=>{
    if(!openNav) return
    const closeOnEscape=event=>{
      if(event.key!=='Escape'||event.isComposing||document.querySelector('dialog[open]')) return
      event.preventDefault()
      event.stopPropagation()
      escapeClosedNav.current=openNav
      setOpenNav(null)
      const nav=document.querySelector('.nav')
      if(nav?.contains(document.activeElement)) nav.querySelector(`[data-nav-group="${openNav}"] .nav-link`)?.focus()
    }
    document.addEventListener('keydown',closeOnEscape)
    return()=>document.removeEventListener('keydown',closeOnEscape)
  },[openNav])
  // Keep route-level SEO tags in sync for crawlers that render the SPA.
  useEffect(()=>{
    // The character route resolves exact IDs and owns its detailed or 404 SEO.
    if(characterRouteId(location.pathname)) return
    setSeo(routeSeo(location.pathname,locale))
  },[location.pathname,locale])
  const selectedCount=atk.filter(Boolean).length+def.filter(Boolean).length
  return(
    <div className="app" data-locale={locale.code}>
      <a className="skip-link" href="#main-content">{t('skipToContent')}</a>
      <header className="hdr">
        <div className="hdr-in">
          <Link className="logo" to="/" aria-label={t('nav.home')}>
            <img src="/ranhq-icon.webp" alt="RanHQ" className="logo-icon"/>
            <div>
              <div className="logo-ja">キングダム乱</div>
              <div className="logo-en">RanHQ</div>
            </div>
          </Link>
          <nav className="nav" aria-label={t('nav.primary')}>
            {NAV_GROUPS.map(group=>{
              const active=group.pages.includes(page)
              return(
                <div key={group.label} data-nav-group={group.label} className={`nav-group${active?' nav-group-active':''}${openNav===group.label?' is-open':''}`}
                  onMouseEnter={()=>{if(group.items&&escapeClosedNav.current!==group.label)setOpenNav(group.label)}}
                  onMouseLeave={()=>{setOpenNav(current=>current===group.label?null:current);if(escapeClosedNav.current===group.label)escapeClosedNav.current=null}}
                  onFocus={()=>{if(group.items&&escapeClosedNav.current!==group.label)setOpenNav(group.label)}}
                  onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)){setOpenNav(current=>current===group.label?null:current);if(escapeClosedNav.current===group.label)escapeClosedNav.current=null}}}>
                  <Link className="nav-link" to={group.route} aria-expanded={group.items?openNav===group.label:undefined}>
                    <span>{navText(t,group.label)}</span>
                    {group.label==='Teams'&&mounted&&selectedCount>0&&<span className="nav-count" title={t('selectedGenerals',{count:selectedCount})}><span aria-hidden="true">{selectedCount}</span><span className="sr-only">{t('selectedGenerals',{count:selectedCount})}</span></span>}
                    {group.items&&<UiIcon name="chevron" size={15}/>}
                  </Link>
                  {group.items&&(
                    <div className="nav-menu">
                      <div className="nav-menu-title">{navText(t,group.label)}</div>
                      {group.items.map(item=>(
                        <Link key={item.route} to={item.route} className={location.pathname.startsWith(item.route)?'is-current':''}>
                          <span>{navText(t,item.label)}</span>
                          <small>{navNote(t,item.note)}</small>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
          <LocaleSwitcher/>
        </div>
      </header>
      <main id="main-content" className="app-body" tabIndex={-1}>
        <RouteErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<RouteFallback/>}>
          <Routes>
          <Route path="/" element={<HomePage/>}/>
          <Route path="/archive" element={<ArchiveHubPage/>}/>
          <Route path="/archive/characters" element={<><ArchiveTabs active="characters"/><ArchivePage onAddToBuilder={addToBuilder} onLoadTeam={loadMetaTeam}/></>}/>
          <Route path="/archive/characters/:charId" element={<><ArchiveTabs active="characters"/><ArchivePage onAddToBuilder={addToBuilder} onLoadTeam={loadMetaTeam}/></>}/>
          <Route path="/archive/cw6-scene-cards" element={<CW6SceneCardsPage/>}/>
          <Route path="/archive/:charId" element={<><ArchiveTabs active="characters"/><ArchivePage onAddToBuilder={addToBuilder} onLoadTeam={loadMetaTeam}/></>}/>
          <Route path="/builder" element={<BuilderPage atk={atk} def={def} atkSk={atkSk} defSk={defSk} setAtkSk={setAtkSk} setDefSk={setDefSk} setSlot={setSlot} rm={rm} goSim={()=>navigate('/sim')} loadMetaTeam={loadMetaTeam} swapSides={swapSides} clearSide={clearSide} sharedIncludeCombat={initialBuilderShare.status==='valid'?initialBuilderShare.includeCombat:true} shareStatus={mounted?builderShareStatus:'absent'}/>}/>
          <Route path="/sim" element={<SimPage atk={atk} def={def} atkSk={atkSk} defSk={defSk} goBuilder={()=>navigate('/builder')}/>}/>
          <Route path="/castle-points" element={<CastlePointsPage/>}/>
          <Route path="/buffs" element={<BuffsPage/>}/>
          <Route path="/tiers" element={<TierPage onLoadTeam={loadMetaTeam}/>}/>
          <Route path="/cost" element={<TeamCostPage/>}/>
          <Route path="/cw-stats" element={<CWStatsPage/>}/>
          <Route path="/guide" element={<GuideHubPage/>}/>
          <Route path="/guide/:section" element={<CWGuidePage/>}/>
          <Route path="*" element={<NotFoundPage/>}/>
        </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </main>
      <footer className="foot">
        <div className="foot-inner">
          <div className="foot-primary">
            <span>{t('footer.madeBy')} <bdi><strong>@ZiyadRed</strong></bdi> · NEXTpandilla · Room 769</span>
            <span>{t('footer.specialThanks')} <bdi><strong>@WiperLuffy</strong></bdi> · <a href="https://touranko.vercel.app" target="_blank" rel="noopener noreferrer">touranko.vercel.app</a></span>
            <a className="foot-discord" href="https://discord.gg/XeeuWs9G2K" target="_blank" rel="noopener noreferrer">{t('footer.joinDiscord')}</a>
          </div>
          <div className="foot-legal">
            <span>{t('footer.unofficial')}</span>
            {locale.code!=='ja'&&<span>© Yasuhisa Hara / Shueisha・Kingdom Production Committee ©でらゲー</span>}
            {/* The Japanese rights notice is shown in every locale. On /ja the
                disclaimer sentence is already rendered above, so it is not repeated. */}
            <span lang="ja">{locale.code==='ja' ? '© 原泰久／集英社・キングダム製作委員会 ©でらゲー' : '非公式ファンサイト・営利目的ではありません。 © 原泰久／集英社・キングダム製作委員会 ©でらゲー'}</span>
          </div>
        </div>
      </footer>
      <nav className="bottom-nav">
        {MOBILE_TABS.map(tab=>{
          const active=page===tab.page||(tab.page==='Party Builder'&&page==='Battle Order')
          return(
            <Link key={tab.label} className={`bntab${active?' bntab-on':''}`} to={tab.route}>
              <span className="bntab-icon"><UiIcon name={tab.icon}/></span>
          {navText(t,tab.label)}
            </Link>
          )
        })}
        <button type="button" className={`bntab${TOOL_PAGES.includes(page)?' bntab-on':''}`} aria-haspopup="dialog" aria-expanded={moreOpen} onClick={()=>setMoreOpen(true)}>
          <span className="bntab-icon"><UiIcon name="tools"/></span>
          {navText(t,'Tools')}
        </button>
      </nav>
      {moreOpen&&(
        <Dialog className="bn-sheet-overlay" onClose={()=>setMoreOpen(false)} aria-label={`${t('appName')} ${navText(t,'Tools')}`}
          returnFocus={()=>{const trigger=document.querySelector('.bottom-nav button[aria-haspopup="dialog"]');return trigger?.getClientRects().length?trigger:document.querySelector('.locale-switcher select')}}>
          <div className="bn-sheet" onClick={e=>e.stopPropagation()}>
            <div className="bn-sheet-grip"/>
            <div className="bn-sheet-head">
              <div><strong>{navText(t,'Tools')}</strong><span>{t('toolsSummary')}</span></div>
              <button type="button" onClick={()=>setMoreOpen(false)} aria-label={t('closeTools')}>×</button>
            </div>
            {TOOL_LINKS.map(item=>(
              <Link key={item.route} className={`bn-sheet-item${location.pathname.startsWith(item.route)?' bn-sheet-item-on':''}`} to={item.route} onClick={()=>setMoreOpen(false)}>
                <span className="bn-sheet-item-icon"><UiIcon name="tools" size={18}/></span>
                <span><strong>{navText(t,item.label)}</strong><small>{navNote(t,item.note)}</small></span>
                <UiIcon name="arrow" size={17}/>
              </Link>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  )
}

// ── ARCHIVE ───────────────────────────────────────────────────────────────────
function HomePage(){
  const{t}=useTranslation('common')
  const locale=useLocale()
  const lanes=[
    {
      icon:'archive',
      title:t('home.findInformation'),
      description:t('home.findDescription'),
      links:[
        {label:t('nav.characters'),route:'/archive/characters'},
        {label:t('nav.sceneCards'),route:'/archive/cw6-scene-cards'},
      ],
    },
    {
      icon:'teams',
      title:t('home.buildCompare'),
      description:t('home.buildDescription'),
      links:[
        {label:t('nav.partyBuilder'),route:'/builder'},
        {label:t('nav.metawatch'),route:'/tiers'},
        {label:t('nav.battleOrder'),route:'/sim'},
      ],
    },
    {
      icon:'tools',
      title:t('home.trackCalculate'),
      description:t('home.trackDescription'),
      links:[
        {label:t('nav.buffTracker'),route:'/buffs'},
        {label:t('nav.statsCalculator'),route:'/cw-stats'},
        {label:t('nav.teamCost'),route:'/cost'},
        {label:t('nav.castlePoints'),route:'/castle-points'},
      ],
    },
  ]
  const guideLinks=[
    {label:t('home.guideBasics'),route:'/guide/basics',image:'/guide/previews/basics-map-en.webp'},
    {label:t('home.guideRoles'),route:'/guide/roles',image:'/guide/previews/roles-selection.webp'},
    {label:t('home.guideStats'),route:'/guide/stats-screen',image:'/guide/previews/cw-stats-screen.webp'},
  ]
  return(
    <div className="home-page">
      <section className="home-hero">
        <img
          src="/ranhq-home-banner-1200.webp"
          srcSet="/ranhq-home-banner-640.webp 640w, /ranhq-home-banner-1200.webp 1200w, /ranhq-home-banner.webp 1881w"
          sizes="(max-width: 1560px) 100vw, 1560px"
          alt="" className="home-hero-img" width="1881" height="836" decoding="async"/>
        <div className="home-hero-shade"/>
        <div className="home-hero-content">
          <h1>{locale.code==='ja' ? <><span className="home-ja-title-line">キングダム乱<span className="home-ja-reading">（キンラン）</span></span><span className="home-ja-title-line">同盟争覇戦攻略</span><span className="home-ja-brand"> RanHQ</span></> : locale.code==='ar' ? 'RanHQ — دليل حرب القلاع في Kingdom Ran' : locale.code==='fr' ? 'RanHQ — Guide de la Conquête d’Alliance de Kingdom Ran' : 'RanHQ — Kingdom Ran Castle War Guide'}</h1>
          <p>{t('home.heroDescription')}</p>
          <div className="home-actions">
            <Link className="home-primary" to="/archive">{t('home.openArchive')}</Link>
            <Link className="home-secondary" to="/builder">{t('home.buildTeam')}</Link>
          </div>
        </div>
      </section>

      <section className="home-tools">
        <div className="home-task-lanes">
          {lanes.map((lane)=>(
            <article key={lane.title} className="home-task-lane">
              <div className="home-task-head">
                <span className="home-task-icon"><UiIcon name={lane.icon} size={24}/></span>
                <div><h2>{lane.title}</h2><p>{lane.description}</p></div>
              </div>
              <div className="home-task-links">
                {lane.links.map(link=>(
                  <Link key={link.route} to={link.route}><span>{link.label}</span><UiIcon name="arrow" size={17}/></Link>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-guide-preview">
        <div className="home-guide-copy">
          <h2>{t('home.learnCastleWar')}</h2>
          <p>{t('home.guideDescription')}</p>
          <Link to="/guide">{t('home.openGuide')} <UiIcon name="arrow" size={17}/></Link>
        </div>
        <div className="home-guide-list">
          {guideLinks.map(item=>(
            <Link key={item.route} to={item.route}>
              {locale.code==='ja'&&item.route==='/guide/basics'
                ? <div className="home-guide-map-ja"><img src="/guide/basics-map-ja.png" alt="" loading="lazy" decoding="async"/></div>
                : <img src={item.image} alt="" loading="lazy" decoding="async"/>}
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
