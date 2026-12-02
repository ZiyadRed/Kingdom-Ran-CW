import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale, formatNumber as formatLocaleNumber, pluralSuffix } from './i18n/index.js'
import { useStoredDraft } from './use-stored-draft.js'
import { CASTLE_DRAFT_KEY, createCastleDraft, normalizeCastleDraft, defaultBoard, makeAlliance, defaultAllianceName, allianceDisplayName } from './castle-draft.js'

export const CASTLE_POINT_VALUES = {
  large: 2700,
  medium: 1600,
  small: 1000,
}

// Normal and Selection battles keep separate boards; the label is the
// battle's name, never a bare version number.
const MODES = [
  { id: 'normal', labelKey: 'castlePoints.versionOne' },
  { id: 'selection', labelKey: 'castlePoints.versionTwo' },
]

const CASTLE_TYPES = [
  { id: 'large', label: 'Large', short: 'L', icon: '/icons/castle-points/controls/castle-large.webp' },
  { id: 'medium', label: 'Mid', short: 'M', icon: '/icons/castle-points/controls/castle-medium.webp' },
  { id: 'small', label: 'Small', short: 'S', icon: '/icons/castle-points/controls/castle-small.webp' },
]

function clampNumber(value){
  const parsed = Number.parseInt(value, 10)
  if(!Number.isFinite(parsed) || parsed < 0) return 0
  return parsed
}

export function calculateTodayPoints(alliance, values = CASTLE_POINT_VALUES){
  return CASTLE_TYPES.reduce((sum, type) => sum + (clampNumber(alliance[type.id]) * values[type.id]), 0)
}

export function rankCastlePointBoard(board, values = CASTLE_POINT_VALUES){
  const normalized = board
    .map((alliance, index) => {
      const today = calculateTodayPoints(alliance, values)
      const carried = clampNumber(alliance.carried)
      return {
        ...alliance,
        index,
        displayName: String(alliance.name || '').trim() || `Alliance ${index + 1}`,
        today,
        carried,
        projected: carried + today,
      }
    })
    .sort((a, b) => {
      if(b.projected !== a.projected) return b.projected - a.projected
      // Official Castle War standings keep equal cumulative castle-acquisition
      // points tied. RanHQ does not collect the alliance-power field that the
      // game can use to order tied rows, so use stable identity for rendering
      // only; never fabricate a placement from today's points or source order.
      const aId = String(a.id || '')
      const bId = String(b.id || '')
      if(aId < bId) return -1
      if(aId > bId) return 1
      return a.index - b.index
    })

  const tieCounts = normalized.reduce((counts, alliance) => (
    counts.set(alliance.projected, (counts.get(alliance.projected) || 0) + 1)
  ), new Map())
  let rank = 0
  let previousProjected = null
  return normalized.map((alliance, index) => {
    if(index === 0 || alliance.projected !== previousProjected) rank = index + 1
    previousProjected = alliance.projected
    const tieCount = tieCounts.get(alliance.projected)
    return { ...alliance, rank, tieCount, isTied: tieCount > 1 }
  })
}

export function summarizeCastlePointStanding(ranked, allianceId = 'mine'){
  const alliance = ranked.find(row => row.id === allianceId || (allianceId === 'mine' && row.isMine)) || ranked[0]
  const leader = ranked[0]
  if(!alliance || !leader) return null
  const gapToFirst = Math.max(0, leader.projected - alliance.projected)
  const status = alliance.rank === 1
    ? (alliance.isTied ? 'tied-first' : 'first')
    : 'behind'
  return { alliance, leader, gapToFirst, status }
}

function formatNumber(value, locale){
  return formatLocaleNumber(clampNumber(value), locale)
}

/**
 * A counted label whose number is grouped by the locale formatter.
 *
 * The formatted value is a string, which would defeat i18next's own plural
 * selection, so the plural category is derived from the real number and the
 * key is chosen here. Arabic needs up to six categories; English resolves to
 * `_one`/`_other` and falls back to the base key.
 */
function countLabel(value, key, t, locale){
  const count = clampNumber(value)
  const formatted = formatNumber(count, locale)
  const base = `castlePoints.${key}`
  return t(`${base}${pluralSuffix(count, locale)}`, {
    count: formatted,
    defaultValue: t(base, { count: formatted }),
  })
}

/** As countLabel, for keys used directly rather than through a castle type. */
function pointsLabel(value, key, t, locale){
  const count = clampNumber(value)
  const formatted = formatNumber(count, locale)
  const base = `castlePoints.${key}`
  return t(`${base}${pluralSuffix(count, locale)}`, {
    count: formatted,
    defaultValue: t(base, { count: formatted }),
  })
}

/**
 * "1,234 projected" in English, but Arabic puts the label before the value:
 * "المتوقع 1,234". Lower-casing is an English-only convention.
 */
function projectedSummary(value, t, locale){
  const label = t('castlePoints.projected')
  const number = formatNumber(value, locale)
  // Arabic and Japanese both name the quantity before the value — 「予測 1,234」,
  // not 「1,234 予測」, which reads as a stray noun after the number.
  if(locale.direction === 'rtl' || locale.code === 'ja') return `${label} ${number}`
  // A labelled value is clearer in French than the fragment "1 234 projection".
  if(locale.code === 'fr') return `${label} : ${number}`
  return `${number} ${locale.code === 'en' ? label.toLowerCase() : label}`
}

function castleTypeLabel(typeId, t, language){
  const typeLabel = t(`castlePoints.${typeId}`, { defaultValue: typeId })
  const noun = t('castlePoints.castle')
  // Only English names the size and the noun separately ("Large" + "castle").
  // 大城, قلعة كبيرة and "Grand château" are already whole nouns, so appending
  // would give 「大城 城」. The comparison is case-insensitive because French
  // capitalises the label ("Château moyen") but not the bare noun.
  if(language === 'ar' || (noun && typeLabel.toLowerCase().includes(noun.toLowerCase()))) return typeLabel
  return `${typeLabel} ${noun}`
}

function castleEquivalent(points, t, locale){
  if(points <= 0) return t('castlePoints.zeroPoints')
  if(points >= CASTLE_POINT_VALUES.large) return countLabel(Math.ceil(points / CASTLE_POINT_VALUES.large), 'largeCastleCount', t, locale)
  if(points >= CASTLE_POINT_VALUES.medium) return countLabel(Math.ceil(points / CASTLE_POINT_VALUES.medium), 'mediumCastleCount', t, locale)
  return countLabel(Math.ceil(points / CASTLE_POINT_VALUES.small), 'smallCastleCount', t, locale)
}

function CastleStepper({ alliance, type, onChange }){
  const { t } = useTranslation('common')
  const locale = useLocale()
  const value = clampNumber(alliance[type.id])
  const typeLabel = castleTypeLabel(type.id, t, locale.code)
  const allianceLabel = allianceDisplayName(alliance, t)
  return (
    <div className="cp-stepper" aria-label={`${typeLabel} · ${allianceLabel}`}>
      <button type="button" aria-label={`${t('castlePoints.remove')} ${typeLabel}`} onClick={() => onChange(type.id, -1)} disabled={value === 0}>-</button>
      <input
        type="number"
        min="0"
        inputMode="numeric"
        aria-label={`${t('count')}: ${typeLabel}`}
        value={value}
        onChange={event => onChange(type.id, event.target.value, true)}
      />
      <button type="button" aria-label={`${t('castlePoints.add', { defaultValue: 'Add' })} ${typeLabel}`} onClick={() => onChange(type.id, 1)}>+</button>
    </div>
  )
}

export default function CastlePointsPage(){
  const { t, i18n } = useTranslation('common')
  const locale = useLocale()
  const [draft, setDraft] = useStoredDraft(CASTLE_DRAFT_KEY, createCastleDraft, normalizeCastleDraft)
  const { mode, boards } = draft
  const setMode = mode => setDraft(current => ({ ...current, mode }))

  const board = boards[mode]
  const ranked = useMemo(() => rankCastlePointBoard(board), [board])
  const rankedById = useMemo(() => new Map(ranked.map(alliance => [alliance.id, alliance])), [ranked])
  const standing = useMemo(() => summarizeCastlePointStanding(ranked), [ranked])
  const me = standing?.alliance
  const gapToFirst = standing?.gapToFirst || 0
  const hasTies = ranked.some(alliance => alliance.isTied)
  const hasCertainBottomTwoBoundary = board.length === 7 && ranked[4]?.projected > ranked[5]?.projected
  const totalToday = ranked.reduce((sum, alliance) => sum + alliance.today, 0)
  const totalCastles = board.reduce((sum, alliance) => (
    sum + clampNumber(alliance.large) + clampNumber(alliance.medium) + clampNumber(alliance.small)
  ), 0)
  const localizedAllianceName = alliance => allianceDisplayName(alliance, t)

  const updateBoard = updater => {
    setDraft(prev => ({
      ...prev,
      boards: { ...prev.boards, [prev.mode]: updater(prev.boards[prev.mode]) },
    }))
  }

  const updateAlliance = (id, patcher) => {
    updateBoard(current => current.map(alliance => (
      alliance.id === id ? { ...alliance, ...patcher(alliance) } : alliance
    )))
  }

  const changeCastle = (id, type, value, absolute = false) => {
    updateAlliance(id, alliance => {
      const next = absolute ? clampNumber(value) : Math.max(0, clampNumber(alliance[type]) + value)
      return { [type]: next }
    })
  }

  const addAlliance = () => {
    updateBoard(current => {
      if (current.length >= 7) return current
      let nextNumber = 2
      while (current.some(alliance => alliance.id === `alliance-${nextNumber}` || alliance.defaultNumber === nextNumber)) nextNumber += 1
      return [...current, makeAlliance(nextNumber - 1)]
    })
  }

  const removeAlliance = id => {
    updateBoard(current => current.filter(alliance => alliance.isMine || alliance.id !== id))
  }

  const resetBoard = () => {
    updateBoard(() => defaultBoard())
  }

  // "Load example" is offered only while this board is untouched, and the
  // updater re-checks so it can never overwrite entered data.
  const isEmptyBoard = current => current.length === 1 && current[0].isMine && current[0].name === null
    && ['large', 'medium', 'small', 'carried'].every(key => !clampNumber(current[0][key]))
  const loadExample = () => {
    updateBoard(current => {
      if (!isEmptyBoard(current)) return current
      return [
        { ...makeAlliance(0, true), large: 1, medium: 2, small: 3, carried: 1800 },
        { ...makeAlliance(1), large: 2, medium: 1, small: 2, carried: 2100 },
        { ...makeAlliance(2), large: 0, medium: 3, small: 4, carried: 1500 },
      ]
    })
  }

  const maxProjected = Math.max(0, ...ranked.map(alliance => alliance.projected))
  const barWidth = value => (maxProjected > 0 ? `${(value / maxProjected) * 100}%` : '0%')
  const standingTitle = standing?.status === 'tied-first'
    ? t('castlePoints.projectedTiedFirst')
    : standing?.status === 'first'
      ? t('castlePoints.projectedFirst')
      : pointsLabel(gapToFirst, 'behindFirst', t, locale)
  const standingDetail = standing?.status === 'tied-first'
    ? t('castlePoints.tiedLeading')
    : standing?.status === 'first'
      ? t('castlePoints.leading')
      : t('castlePoints.roughly', { count: castleEquivalent(gapToFirst, t, locale) })

  return (
    <div className="castle-points-page">
      <header className="cp-head">
        <div className="cp-head-title">
          <h1>{t('castlePoints.title')}</h1>
          <div className="cp-mode-tabs" role="tablist" aria-label={t('castlePoints.mode')}>
            {MODES.map(item => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={mode === item.id}
                className={mode === item.id ? 'is-active' : ''}
                onClick={() => setMode(item.id)}
              >
                {t(item.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {/* Your alliance's projected place: the one answer this page exists for. */}
        <div
          className={`cp-score-mine${standing?.status !== 'behind' ? ' is-leading' : ''}`}
          data-rank={me?.rank}
          data-tied={me?.isTied ? 'true' : 'false'}
        >
          <div className="cp-standing-rank">
            <b>{me ? t('castlePoints.rankLabel', { rank: formatNumber(me.rank, locale) }) : '-'}</b>
            <span>{me ? projectedSummary(me.projected, t, locale) : t('noBoard', { defaultValue: 'No board' })}</span>
          </div>
          <div className={`cp-gap-box${standing?.status !== 'behind' ? ' is-leading' : ''}`} data-standing={standing?.status}>
            <b>{standingTitle}</b>
            <span>{standingDetail}</span>
          </div>
        </div>
      </header>

      <div className="cp-layout">
        <section className="cp-panel cp-board-panel">
          <div className="cp-panel-head">
            <div>
              <h2>{t('castlePoints.board')}</h2>
              <span>{countLabel(board.length, 'allianceCount', t, locale)} · {countLabel(totalCastles, 'castleCount', t, locale)}</span>
            </div>
            <div className="cp-head-actions">
              {isEmptyBoard(board) && <button type="button" className="cp-soft-btn ux-example-btn" onClick={loadExample}>{t('ux.example.load')}</button>}
              <button type="button" className="cp-soft-btn" onClick={resetBoard}>{t('castlePoints.reset')}</button>
            </div>
          </div>

          <div className="cp-table-shell">
            <table className="cp-table">
              <thead>
                <tr>
                  <th>{t('castlePoints.alliance')}</th>
                  {CASTLE_TYPES.map(type => (
                    <th key={type.id}>
                      <span className="cp-castle-head" title={castleTypeLabel(type.id, t, i18n.language)}>
                        <img src={type.icon} alt="" aria-hidden="true" />
                        <span className="cp-castle-head-text">
                          <span>{t(`castlePoints.${type.id}Short`, { defaultValue: type.short })}</span>
                          <small>{formatNumber(CASTLE_POINT_VALUES[type.id], locale)}</small>
                        </span>
                      </span>
                    </th>
                  ))}
                  <th>{t('castlePoints.today')}</th>
                  <th>{t('castlePoints.currentTotal')}</th>
                  <th>{t('castlePoints.projected')}</th>
                </tr>
              </thead>
              <tbody>
                {board.map(alliance => {
                  const result = rankedById.get(alliance.id)
                  const today = result?.today || 0
                  const projected = result?.projected || 0
                  return (
                    <tr key={alliance.id} className={alliance.isMine ? 'is-mine' : undefined}>
                      <td>
                        <div className="cp-name-cell">
                          <input
                            value={alliance.name ?? defaultAllianceName(alliance, t)}
                            placeholder={defaultAllianceName(alliance, t)}
                            aria-label={t('castlePoints.allianceName')}
                            onChange={event => updateAlliance(alliance.id, () => ({ name: event.target.value }))}
                          />
                          {alliance.isMine ? <span>{t('castlePoints.mine')}</span> : (
                            <button type="button" onClick={() => removeAlliance(alliance.id)}>{t('castlePoints.remove')}</button>
                          )}
                        </div>
                      </td>
                      {CASTLE_TYPES.map(type => (
                        <td key={type.id} className="cp-castle-cell" data-label={castleTypeLabel(type.id, t, i18n.language)}>
                          <span className="cp-mobile-cell-label">
                            <img src={type.icon} alt="" aria-hidden="true" />
                            {castleTypeLabel(type.id, t, i18n.language)}
                            <small>{formatNumber(CASTLE_POINT_VALUES[type.id], locale)}</small>
                          </span>
                          <CastleStepper
                            alliance={alliance}
                            type={type}
                            onChange={(field, value, absolute) => changeCastle(alliance.id, field, value, absolute)}
                          />
                        </td>
                      ))}
                      <td className="cp-num" data-label={t('castlePoints.today')}>{formatNumber(today, locale)}</td>
                      <td data-label={t('castlePoints.currentTotal')}>
                        <input
                          className="cp-total-input"
                          type="number"
                          min="0"
                          inputMode="numeric"
                          aria-label={t('castlePoints.currentPoints')}
                          value={alliance.carried || ''}
                          placeholder="0"
                          onChange={event => updateAlliance(alliance.id, () => ({ carried: clampNumber(event.target.value) }))}
                        />
                      </td>
                      <td className="cp-num cp-projected" data-label={t('castlePoints.projected')}>{formatNumber(projected, locale)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <button type="button" className="cp-add-btn" onClick={addAlliance} disabled={board.length >= 7}>
            {t('castlePoints.addAlliance')}
          </button>
        </section>

        <aside className="cp-panel cp-rank-panel">
          <div className="cp-panel-head">
            <div>
              <h2>{t('castlePoints.ranking')}</h2>
              <span>{pointsLabel(totalToday, 'pointsToday', t, locale)}</span>
            </div>
          </div>

          <div className="cp-rank-list">
            {hasTies && <p className="cp-tie-note">{t('castlePoints.tieNote')}</p>}
            {ranked.map((alliance, index) => (
              <div
                key={alliance.id}
                className={`cp-rank-row is-rank-${Math.min(alliance.rank, 4)}${alliance.isMine ? ' is-mine' : ''}`}
                data-alliance-id={alliance.id}
                data-rank={alliance.rank}
                data-tied={alliance.isTied ? 'true' : 'false'}
              >
                {hasCertainBottomTwoBoundary && index === 5 && (
                  <div className="cp-drop-line"><span>{t('castlePoints.bottomTwo')}</span></div>
                )}
                <div className="cp-rank-main">
                  <span className="cp-rank-badge">{formatNumber(alliance.rank, locale)}</span>
                  <div className="cp-rank-name">
                    <b>{localizedAllianceName(alliance)}</b>
                    {alliance.isMine && <span>{t('castlePoints.mine')}</span>}
                  </div>
                  <div className="cp-rank-points">
                    <b>{formatNumber(alliance.projected, locale)}</b>
                    <span>{`+${formatNumber(alliance.today || 0, locale)}`}</span>
                  </div>
                  {/* Carried points in stone, today's castles in gold. */}
                  <div className="cp-rank-bar" aria-hidden="true">
                    <span className="cp-bar-carried" style={{ width: barWidth(alliance.carried) }} />
                    <span className="cp-bar-today" style={{ width: barWidth(alliance.today) }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
