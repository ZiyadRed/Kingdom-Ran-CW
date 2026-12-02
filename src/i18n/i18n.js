/**
 * Synchronous i18next runtime for RanHQ.
 *
 * The URL selects the locale before React mounts. Catalogs are semantic rather
 * than English-sentence keys, so Japanese and Arabic remain reviewable and
 * unknown keys can safely fall back to English.
 */
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { DEFAULT_LOCALE, LOCALES } from './locales.js'

const en = {
  appName: 'RanHQ', localeLabel: 'Language', breadcrumbs: 'Breadcrumbs', loading: 'Loading', unknown: 'Unknown', translationPending: 'Translation pending', originalJapanese: 'Original Japanese', sourceVerified: 'Verified game source', sourceUnavailable: 'Source unavailable', close: 'Close', openOriginal: 'Open original in new tab', viewArt: 'View full-resolution art', share: 'Share', image: 'Image', making: 'Making…', shared: 'Shared', copied: 'Copied', copyFailed: 'Copy failed', previewReady: 'Preview ready', imageFailed: 'Image failed', copyImage: 'Copy image', downloadPng: 'Download PNG', pasteImageHint: 'Paste into Discord after copying, or download the PNG.', imagePreview: 'image preview', shareTeam: 'Share team', skillEffectQualifiers: 'Skill effect qualifiers', search: 'Search', results: 'Results', generals: 'generals', owned: 'Owned', all: 'All', missing: 'Missing', savedBrowser: 'Saved on this browser', saveFailedBrowser: 'Not saved — browser storage is unavailable', export: 'Export', import: 'Import', clear: 'Clear', own: 'Own', markedOwned: 'Marked owned', markOwned: 'Mark as owned', setAttacker: 'Set as Attacker', setDefender: 'Set as Defender', attack: 'Attack', defend: 'Defend', remove: 'Remove', enabled: 'enabled', disabled: 'disabled', starSkill: '6★ skill', sceneCardRank: 'Scene card rank', toolsSummary: 'Track progress and calculate Castle War values.', closeTools: 'Close tools', selectedGenerals: '{{count}} selected generals', ownedCount: '{{owned}}/{{total}} owned', resultCount: 'Results ({{count}})', generalCount: '{{count}} generals',
  nav: { primary: 'Primary navigation', home: 'RanHQ home', archive: 'Archive', characters: 'Characters', sceneCards: 'CW6★ Scene Cards', teams: 'Teams', partyBuilder: 'Party Builder', metawatch: 'Metawatch', battleOrder: 'Battle Order', guide: 'Guide', tools: 'Tools', buffTracker: 'Buff Tracker', statsCalculator: 'Stats Calculator', teamCost: 'Team Cost', castlePoints: 'Castle Points', charactersNote: 'Skills, stats, and factions', sceneCardsNote: 'Owners and translated skills', partyBuilderNote: 'Build attacking and defending teams', metawatchNote: 'Current recommended formations', battleOrderNote: 'Review turns and team buffs', buffTrackerNote: 'Mark owned sources and totals', statsCalculatorNote: 'Calculate Castle War power', teamCostNote: 'Plan red crystal costs', castlePointsNote: 'Project alliance ranking' },
  home: { heroDescription: 'Your Castle War companion for team building, buffs, matchups, and everything related to CW.', openArchive: 'Open Archive', buildTeam: 'Build a Team', findInformation: 'Find game information', findDescription: 'Translated character skills and Castle War references in one searchable archive.', buildCompare: 'Build and compare teams', buildDescription: 'Start with current formations, adjust unlocked skills, and inspect the battle order.', trackCalculate: 'Track and calculate', trackDescription: 'Keep your owned buffs organized and plan the resources and power behind each team.', learnCastleWar: 'Learn Castle War', guideDescription: 'Use the field guide when you need mechanics, targeting rules, status effects, terrain, or matchup references.', openGuide: 'Open the complete guide', guideBasics: 'Castle War basics', guideRoles: 'General roles', guideStats: 'CW stats screen' },
  archive: {
    hubIntro: "Choose the general database or the CW6★ scene-card collection.",
    browseNote: "The gallery shows generals with card artwork. Search names or skills to find every general in the database.",
    hubCharacters: "Search names or skill effects, filter by faction, and inspect each general’s skills.",
    hubCards: "Find card owners and skill effects, view the original artwork, and track cards you own on this browser.",
 sections: 'Archive sections', title: 'Archive', sceneSubtitle: '6★ scene-card skills and owners', ownershipFilter: 'CW6 ownership filter', searchGenerals: 'Search generals', roster: '{{faction}} Roster', allRoster: 'All Generals', skills: 'Skills', skillsAndStats: 'Skills, stats, and factions', sceneCards: 'CW6★ Scene Cards', cardArt: 'Scene card art', owners: 'Owners' },
  builder: { title: 'Party Builder', subtitle: 'Click slots to add generals. Generals act in formation order.', formationSide: 'Formation side', attacking: 'Attacking', defending: 'Defending', clickAdd: 'Click to add', viewBattleOrder: 'View Battle Order', teamBuffs: 'Team buffs', calculated: 'Calculated from this formation', hide: 'Hide', review: 'Review', knownTeam: 'Start from a known team', emptyHint: 'New here? Load a recommended team below.', knownTeamDescription: 'Load a current formation, then adjust it in the editor above.', sharedPlanInvalid: 'This shared formation could not be loaded. Start a new formation or ask the sender for a new link.' },
  sim: { title: 'Battle Order', description: 'Selected Leader and Strategist role skills use fixed turn-1 priority before each side’s first general. Normal general actions remain in formation order, with combat skills using the highest skill slot first.', editTeams: 'Edit teams', chooseTeams: 'Choose both attacking and defending teams first.', emptyDescription: 'Battle Order turns your completed attacking and defending teams into a clear skill activation sequence.', emptyReason: 'There is nothing to display yet because one or both teams are incomplete.', goBuilder: 'Go to Party Builder', strategySkills: 'Start-of-battle Strategy skills — reference', activation: 'Tracked Battle Order', openingRule: 'Turn 1 role priority is fixed: Leader first, then Strategist, then the side’s first general — regardless of formation position.', roleConditional: 'Activation priority only: a role skill fires only when it is unlocked, its holder is assigned that role, and enough morale is available.', timelineLimit: 'Strategy effects are listed as reference below; mass-army and weapon actions are not tracked in this timeline.', specialRoleAction: 'Special role skill — if activated', attackingSide: 'Attacking side', defendingSide: 'Defending side', turn: 'Turn {{turn}}' },
  guide: {
    hubIntro: "Start with the basics, or use this contents page to jump to the Castle War topic you need.",
    hubBeginner: "Learn the battle flow, read the stats screen, and plan your generals’ development.",
    hubAdvanced: "Look up leader and strategist skills, resistances, status effects, terrain, interactions, and targeting.",
 title: 'Castle War Guide', intro: 'Mechanics, targeting rules, status effects, terrain, and matchup references for Castle War.', section: 'Guide section', contents: 'Guide contents', beginner: 'Beginner', advanced: 'Advanced', basics: 'Basics', roles: 'General roles', stats: 'CW stats', glossary: 'Glossary', sections: { basics: 'Basics', 'stats-screen': 'CW Stats Screen', roles: 'Roles', bandits: 'Bandit Hunt', matchups: 'Unit Matchups', types: 'Skill Types', crystals: 'Crystal Types', stats: 'How To Raise CW Stats', leaders: 'Leader & Strategist', debuffs: 'Debuff Resist', effects: 'Status Effects', terrain: 'Terrain Effects', interactions: 'Effect Interactions', targeting: 'Targeting Rules' } },
  noChange: 'No change', vsCurrent: 'vs current', minimumAttack: 'Minimum Attack', maximumAttack: 'Maximum Attack', defense: 'Defense', added: 'Added', full: 'Full', costLabel: 'Cost', redCrystalAlt: 'Red Crystal', efficiencyTooltip: 'Efficiency: {{value}} red crystals per 1% buff. Lower is better. ({{cost}} cost / {{buff}}% buff)', redCrystalCostTooltip: 'Red Crystal unlock cost: {{cost}}',
  stats: { title: 'Stats Calculator', description: 'Enter the CW screen values, including active buffs. Add percentage buffs or Scene Card base buffs to preview the updated power.', saved: 'Saved automatically', saveFailed: 'Not saved — browser storage is unavailable', reset: 'Reset calculator', confirmClear: 'Clear all saved calculator teams and character values on this device?', addTeam: 'Add another team', maxTeams: 'Maximum of 5 teams reached', addCharacter: 'Add character', searchHint: 'Start typing to add a character to the next empty slot.', fullHint: 'All four slots are filled. Use Change character on a card to replace someone.', noCharacterMatches: 'No characters match “{{query}}”.', team: 'Team {{number}}', removeTeam: 'Remove team', powerAfterBuffs: 'CW power after buffs', screenValues: 'CW screen values', fromScreen: 'From the CW screen', sharedAcrossTeams: 'Shared across teams for this character', currentTeamOnly: 'This team only', activeBuffs: 'Already active buffs', buffsToAdd: 'Buffs to add', sceneCardBuffs: 'Scene Card base buffs', changeCharacter: 'Change character', editHint: 'Select a character above to edit their stats.', chooseCharacter: 'Choose a character', hp: 'HP', attack: 'Attack', defense: 'Defense' },
  noBoard: 'No board', buffType: 'Buff Type', unitType: 'Unit Type', state: 'State', meta: { title: 'CW METAWATCH', subtitle: 'Commonly Seen Armies · Last updated: 3 Nov 2026', by: 'Tier List by', apex: 'The apex — strongest team in the game', kings: '★ UNDISPUTED META KINGS ★', source: 'Source: Gold fights, X, YouTube and Community insights · Benchmark: Army Synergy, Unique Skills, Unit Stats and Training Cost', tier: 'Tier {{tier}}' }, teamCost: { title: 'Team Cost', description: 'Calculate the Red Crystals needed to finish up to four generals.', needed: 'Red Crystals needed', chooseSlot: 'Choose a slot to begin', clearAll: 'Clear all', team: 'Team', selected: '{{count}} / 4 selected', skills: 'Skill costs', byRarity: 'By rarity', rarity: 'Rarity', skill: 'Skill {{number}}', total: 'Total', selectGeneral: 'Select General', slot: 'Slot {{number}}', search: 'Search…', clickAdd: 'Click to add general', maxed: 'Maxed', change: 'Change', buffs: { title: 'Buff Tracker', description: 'Mark the passive buffs you own and keep a live total across unit types, states, special units, terrain, and scene cards.', find: 'Find a category or general', search: 'Search buffs…', redCrystal: 'Red Crystal upgrade', shard: 'Shard upgrade (+5%)', unitTypes: 'Unit Types', states: 'States', specialUnits: 'Special Units', terrain: 'Terrain', sceneCards: 'Scene Cards', sceneDescription: 'Passive effects apply to all allies or all enemies, as indicated. Values shown use the maximum card level for each star rank.', enemyDefenseReduction: 'Enemy Defense Reduction', enemyHpReduction: 'Enemy Max HP Reduction', ownedTotals: 'Owned Buff Totals', sourcesOwned: '{{owned}}/{{total}} sources marked owned.', showTotals: 'Show totals by category', byCategory: 'by category - click to expand', noCards: 'No cards in this filter.', tapCategory: 'Tap any category above to see its CW buffs', buffsOwned: '{{owned}}/{{total}} scene-card buffs owned', ownershipFilter: 'Scene-card buff ownership filter' }, castlePoints: { tool: 'Castle War Tool', title: 'Castle Points', mode: 'Castle War mode', pointSummary: 'Point values and current summary', large: 'Large', medium: 'Mid', small: 'Small', largeShort: 'L', mediumShort: 'M', smallShort: 'S', castle: 'castle', alliance: 'alliance', today: 'Today', currentTotal: 'Current Total', projected: 'Projected', board: 'Alliance Board', reset: 'Reset', addAlliance: 'Add Alliance', add: 'Add', ranking: 'Projected Ranking', pointsToday: '{{count}} points today', mine: 'Mine', remove: 'Remove', allianceName: 'Alliance name', currentPoints: 'Current cumulative points', bottomTwo: 'Bottom two', tieNote: 'Equal projected totals share a rank; row order does not break ties.', projectedFirst: 'Projected 1st', projectedTiedFirst: 'Projected tied for 1st', leading: 'Your alliance is leading this board.', tiedLeading: 'Your alliance shares the lead on this board.', behindFirst: '{{count}} pts behind 1st', roughly: 'Roughly {{count}}.', allianceCount: '{{count}} alliances', allianceCount_one: '{{count}} alliance', castleCount: '{{count}} castles', castleCount_one: '{{count}} castle', largeCastleCount: '{{count}} large castles', largeCastleCount_one: '{{count}} large castle', mediumCastleCount: '{{count}} medium castles', mediumCastleCount_one: '{{count}} medium castle', smallCastleCount: '{{count}} small castles', smallCastleCount_one: '{{count}} small castle', zeroPoints: '0 points', versionOne: 'Normal war (1.0)', versionTwo: 'Selection war (2.0)', rankLabel: '#{{rank}}' },
  },
  shareOutput: { sceneCardSkill: 'CW6 Card Skill', sideSkills: '{{side}} Skills', duration: 'Duration', enemyDebuffOn: 'Enemy debuff on', skillCard: 'RanHQ Skill Card', generatedFor: 'Generated for Discord sharing', partyBuilder: 'RanHQ Party Builder', builderNote: 'Skill toggles reflected from the current builder team', teamSheet: 'Team skill sheet for Discord sharing', teamSkills: 'RanHQ Team Skills', noEffects: 'No translated effects yet.', noSkillsSelected: 'No skills selected', effect: 'Effect', skill: 'Skill', star6: '6-star', star6Compact: 'CW6', unnamedSkill: 'Unnamed skill', noGenerals: 'No generals selected', teamBuffSummary: 'RanHQ Team Buff Summary', withCombat: 'Strategy + combat skill effects included.', strategyOnly: 'Strategy skills only.', truncated: '...truncated for Discord.', fullDetails: 'Full details', slotNotSelected: 'Not selected', slotNoSceneCardSkill: 'No CW6 card skill', slotNoRoleSkill: 'No Leader / Strategist skill' },
  footer: { madeBy: 'Made by', specialThanks: 'Special thanks', joinDiscord: 'Join the Discord', unofficial: 'Unofficial fan site — not for commercial purposes.' },
}
en.buffs = en.teamCost.buffs
en.castlePoints = en.teamCost.castlePoints
en.generalCount_one = '{{count}} general'
en.selectedGenerals_one = '{{count}} selected general'
en.stats.hp = 'HP'
en.stats.attack = 'Attack'
en.stats.defense = 'Defense'
en.stats.noCharacterMatches = 'No characters match “{{query}}”.'
en.progressCopied = 'Progress backup copied.'
en.noRelevantBuffs = 'No relevant buffs'
en.buffs.guardNote = "Doesn't stack — only the highest is active"
en.buffs.totalStackable = 'Total stackable buff from {{count}} generals'
en.buffs.totalStackable_one = 'Total stackable buff from {{count}} general'
en.buffs.noBuffFor = 'No {{stat}} buff for {{key}}'
en.buffs.woggTitle = 'Way of the Great General'
en.buffs.woggDescription = 'These buffs unlock from the second page of WoGG.'
en.buffs.siegeWeapons = 'Siege Weapons'
en.copyShareText = 'Copy this RanHQ share text:'
en.copyProgress = 'Copy your RanHQ progress backup:'
en.pasteProgress = 'Paste your RanHQ progress backup:'
en.progressImported = 'Progress imported.'
en.progressImportFailed = 'That progress backup could not be read.'
en.clearProgressConfirm = 'Clear your owned CW6★ cards and Buff Tracker progress on this browser? Saved Party Builder teams are not affected.'
en.buffs.teamSummary = 'Team Buff Summary'
en.buffs.includeCombat = 'Include combat skills'
en.buffs.includeCombatTitle = 'Also count buff/debuff effects from combat skills (Strategy plus selected Leader/Strategist skills are already included)'
en.buffs.attackingFormation = 'Attacking Formation'
en.buffs.defendingFormation = 'Defending Formation'

const ja = {
  appName: 'RanHQ', localeLabel: '言語', breadcrumbs: 'パンくずリスト', loading: '読み込み中', unknown: '不明', translationPending: '翻訳準備中', originalJapanese: '原文（日本語）', sourceVerified: 'ゲーム原文を確認済み', sourceUnavailable: '原文未確認', close: '閉じる', openOriginal: '原寸画像を新しいタブで開く', viewArt: '原寸画像を見る', share: '共有', image: '画像', making: '作成中…', shared: '共有しました', copied: 'コピーしました', copyFailed: 'コピーに失敗しました', previewReady: 'プレビュー準備完了', imageFailed: '画像の作成に失敗しました', copyImage: '画像をコピー', downloadPng: 'PNGをダウンロード', pasteImageHint: 'コピーしてDiscordに貼り付けるか、PNGをダウンロードしてください。', imagePreview: '画像プレビュー', shareTeam: '編成を共有', skillEffectQualifiers: 'スキル効果の条件', search: '検索', results: '検索結果', generals: '武将', owned: '所持', all: 'すべて', missing: '未所持', savedBrowser: 'このブラウザに保存', saveFailedBrowser: '保存できませんでした — ブラウザのストレージを確認してください', export: '書き出し', import: '読み込み', clear: 'クリア', own: '所持', markedOwned: '所持済み', markOwned: '所持として記録', setAttacker: '侵攻側に設定', setDefender: '駐屯側に設定', attack: '侵攻', defend: '駐屯', remove: '削除', enabled: '有効', disabled: '無効', starSkill: '☆6スキル', sceneCardRank: '追想カードのランク', toolsSummary: '進行状況を記録し、同盟争覇戦の数値を計算します。', closeTools: 'ツールを閉じる', selectedGenerals: '{{count}}人選択中', ownedCount: '{{owned}}/{{total}} 所持', resultCount: '検索結果（{{count}}）', generalCount: '武将{{count}}人',
  nav: { primary: 'メインナビゲーション', home: 'RanHQ ホーム', archive: 'データベース', characters: '武将', sceneCards: '争覇★6追想カード', teams: '編成', partyBuilder: '編成作成', metawatch: '環境編成', battleOrder: '発動順', guide: '攻略', tools: 'ツール', buffTracker: 'バフ管理', statsCalculator: 'ステータス計算', teamCost: '編成コスト', castlePoints: '城獲得ポイント', charactersNote: 'スキル・ステータス・勢力', sceneCardsNote: '対象武将と争覇スキル', partyBuilderNote: '侵攻・駐屯編成を作成', metawatchNote: '現在のおすすめ編成', battleOrderNote: '発動順と編成バフを確認', buffTrackerNote: '所持状況と合計を記録', statsCalculatorNote: '同盟争覇戦の戦力を計算', teamCostNote: '必要な争覇解放石を計算', castlePointsNote: '同盟順位を予測' },
  home: { heroDescription: '編成、バフ、相性、同盟争覇戦の情報をまとめた攻略サイトです。', openArchive: 'データベースを開く', buildTeam: '編成を作る', findInformation: 'ゲーム情報を探す', findDescription: '武将スキルと同盟争覇戦の資料を検索できるデータベースです。', buildCompare: '編成を作成・比較', buildDescription: 'おすすめ編成を読み込み、解放済みのスキルに合わせて調整し、発動順を確認できます。', trackCalculate: '記録・計算する', trackDescription: '所持バフを記録し、編成に必要な争覇解放石や争覇戦力を確認できます。', learnCastleWar: '同盟争覇戦を学ぶ', guideDescription: '戦闘ルール、スキルの対象選択、状態異常、地形効果、兵種相性を攻略ガイドで確認できます。', openGuide: '攻略ガイドを開く', guideBasics: '同盟争覇戦の基本', guideRoles: '武将の役割', guideStats: '争覇ステータス画面' },
  archive: {
    hubIntro: "武将データベース、または争覇★6追想カードのスキル一覧を選んでください。",
    browseNote: "カード画像のある武将を一覧表示しています。武将名・スキル検索では、画像のない武将も含めてすべての登録武将を探せます。",
    hubCharacters: "武将名やスキル効果で検索し、勢力で絞り込んで、各武将のスキルを確認できます。",
    hubCards: "カードの対象武将やスキル効果、イラストを確認し、このブラウザに所持状況を記録できます。",
 sections: 'データベースのセクション', title: 'データベース', sceneSubtitle: '争覇★6追想カードのスキルと対象武将', ownershipFilter: '争覇★6追想カードの所持状況で絞り込み', searchGenerals: '武将を検索', roster: '{{faction}}の武将', allRoster: '全武将', skills: 'スキル', skillsAndStats: 'スキル・ステータス・勢力', sceneCards: '争覇★6追想カード', cardArt: '追想カード画像', owners: '対象武将' },
  builder: { title: '編成作成', subtitle: '枠を選択して武将を追加します。武将は編成順に行動します。', formationSide: '編成する側', attacking: '侵攻側', defending: '駐屯側', clickAdd: '武将を追加', viewBattleOrder: '発動順を見る', teamBuffs: '編成バフ', calculated: 'この編成から計算', hide: '閉じる', review: '確認', knownTeam: 'おすすめ編成から作成', emptyHint: '迷ったら、下のおすすめ編成から読み込めます。', knownTeamDescription: 'おすすめ編成を読み込み、上の編集欄で調整できます。', sharedPlanInvalid: '共有された編成を読み込めませんでした。新しい編成を作成するか、送信者に新しいリンクを依頼してください。' },
  sim: { title: '発動順', description: '選択した争覇総大将スキル・争覇軍師スキルは、1ターン目に各陣営の1人目の武将より先に発動します。その後は編成順に行動し、戦技は番号の大きいスキル（スキル3→2→1）から優先して発動します。', editTeams: '編成を編集', chooseTeams: '先に侵攻側と駐屯側の両方の編成を作成してください。', emptyDescription: '発動順では、作成した侵攻側・駐屯側編成をスキルの発動順に整理して確認できます。', emptyReason: '侵攻側または駐屯側の編成が未完成のため、まだ表示できる発動順がありません。', goBuilder: '編成作成へ', strategySkills: '戦闘開始時の軍略（参考）', activation: 'スキル発動順', openingRule: '1ターン目は編成位置にかかわらず、各陣営で争覇総大将、争覇軍師、1人目の武将の順に行動します。', roleConditional: 'この表示は発動の優先順です。総大将・軍師のスキルは、スキルを解放済みの武将を対応する役割に設定し、必要な士気を満たす場合にのみ発動します。', timelineLimit: '軍略の効果は下に参考として表示します。大軍効果と争覇兵器の行動は、この発動順に含まれません。', specialRoleAction: '総大将・軍師スキル（発動条件を満たす場合）', attackingSide: '侵攻側', defendingSide: '駐屯側', turn: '{{turn}}ターン目' },
  guide: {
    hubIntro: "まず基本を読むか、目次から確認したい同盟争覇戦の項目を選んでください。",
    hubBeginner: "戦闘の流れとステータス画面の見方を確認し、武将の育成計画に役立てましょう。",
    hubAdvanced: "争覇総大将・争覇軍師スキル、耐性、状態異常、地形、効果の相互作用、対象選択を確認できます。",
 title: '同盟争覇戦攻略', intro: '同盟争覇戦の戦闘ルール、スキルの対象選択、状態異常、地形効果、兵種相性をまとめています。', section: '攻略セクション', contents: '攻略目次', beginner: '初級', advanced: '上級', basics: '基本', roles: '武将の役割', stats: '争覇ステータス', glossary: '用語集', sections: { basics: '基本', 'stats-screen': '争覇ステータス画面', roles: '役割', bandits: '野盗討伐', matchups: '兵種相性', types: 'スキルタイプ', crystals: '解放アイテムの種類', stats: '争覇ステータスの上げ方', leaders: '争覇総大将・争覇軍師', debuffs: 'デバフ耐性', effects: '状態異常', terrain: '地形効果', interactions: '効果の相互作用', targeting: '対象選択ルール' } },
  noChange: '変化なし', vsCurrent: '現在との差', minimumAttack: '最小攻撃力', maximumAttack: '最大攻撃力', defense: '防御力', added: '追加済み', full: '空き枠なし', costLabel: 'コスト', redCrystalAlt: '争覇解放石', efficiencyTooltip: 'バフ1%あたり争覇解放石{{value}}個。少ないほど効率的です（争覇解放石{{cost}}個／バフ{{buff}}%）', redCrystalCostTooltip: '争覇スキルの解放に必要な争覇解放石：{{cost}}個',
  stats: { title: 'ステータス計算', description: '争覇ステータス画面の数値と、現在反映されている割合バフを入力してください。追加する割合バフや追想カードの基礎ステータス上昇分を入力すると、追加後の争覇戦力を確認できます。', saved: '自動保存', saveFailed: '保存できませんでした — ブラウザのストレージを確認してください', reset: '計算をリセット', confirmClear: 'このブラウザに保存した計算用の編成と武将の数値をすべて削除しますか？', addTeam: '編成を追加', maxTeams: '編成は最大5つです', addCharacter: '武将を追加', searchHint: '武将名を検索し、検索結果から選択して空いている枠に追加してください。', fullHint: '4枠すべて使用中です。入れ替える武将を選択し、「武将を変更」から変更できます。', noCharacterMatches: '「{{query}}」に一致する武将はいません。', team: '編成 {{number}}', removeTeam: '編成を削除', powerAfterBuffs: 'バフ適用後の争覇戦力', screenValues: '争覇ステータス画面の数値', fromScreen: 'ゲーム内の表示値を入力', sharedAcrossTeams: 'この武将の値は全編成で共通', currentTeamOnly: 'この編成のみ', activeBuffs: '適用中のバフ', buffsToAdd: '追加するバフ', sceneCardBuffs: '追想カードの基礎ステータス上昇分', changeCharacter: '武将を変更', editHint: '上の武将を選択して数値を編集します。', chooseCharacter: '武将を選択', hp: '体力', attack: '攻撃力', defense: '防御力' },
  noBoard: 'ボードなし', buffType: 'バフ種別', unitType: '兵種', state: '勢力', meta: { title: '環境編成ランキング', subtitle: 'よく見られる編成 · 最終更新：2026年11月3日', by: 'ランキング作成：', apex: '最高評価の編成', kings: '★ 環境トップの編成 ★', source: '出典：対戦記録、X、YouTube、コミュニティ情報 · 基準：編成相性・固有スキル・兵種ステータス・育成コスト', tier: '{{tier}}ランク' }, teamCost: { title: '編成コスト', description: '最大4人の武将について、争覇スキルの解放に必要な争覇解放石を計算します。', needed: '必要な争覇解放石', chooseSlot: '枠を選択して開始', clearAll: 'すべてクリア', team: '編成', selected: '{{count}} / 4 選択中', skills: 'スキルコスト', byRarity: 'レアリティ別', rarity: 'レアリティ', skill: 'スキル{{number}}', total: '合計', selectGeneral: '武将を選択', slot: '枠{{number}}', search: '検索…', clickAdd: '武将を追加', maxed: '解放済み', change: '変更', buffs: { title: 'バフ管理', description: '所持している常時バフを記録し、兵種・勢力・特殊部隊・地形・追想カードの合計を確認します。', find: 'カテゴリまたは武将を検索', search: 'バフを検索…', redCrystal: '争覇解放石で解放', shard: '武運によるスキル強化（+5%）', unitTypes: '兵種', states: '勢力', specialUnits: '特殊部隊', terrain: '地形', sceneCards: '追想カード', sceneDescription: 'ここに掲載している効果は、追想カードを所持しているだけで有効になります。効果の対象は味方全部隊または敵全部隊です。各ランクの最大レベル時の効果値を表示しています。', enemyDefenseReduction: '敵軍防御力低下', enemyHpReduction: '敵軍体力低下', ownedTotals: '所持バフ合計', sourcesOwned: '{{owned}}/{{total}}件を所持として記録', showTotals: 'カテゴリ別の合計を表示', byCategory: 'カテゴリ別（選択して展開）', noCards: '条件に一致する追想カードはありません。', tapCategory: '上のカテゴリを選択すると争覇バフを確認できます', buffsOwned: '追想カードバフ {{owned}}/{{total}}件を所持', ownershipFilter: '追想カードバフ所持フィルター' }, castlePoints: { tool: '同盟争覇戦ツール', title: '城獲得ポイント', mode: '同盟争覇戦モード', pointSummary: '城ごとの獲得ポイントと予測累計', large: '大城', medium: '中城', small: '小城', largeShort: '大', mediumShort: '中', smallShort: '小', castle: '城', alliance: '同盟', today: '本日', currentTotal: '現在の累計', projected: '予測累計', board: '同盟ボード', reset: 'リセット', addAlliance: '同盟を追加', add: '追加', ranking: '予測順位', pointsToday: '本日 {{count}}ポイント', mine: '自同盟', remove: '削除', allianceName: '同盟名', currentPoints: '現在の累計城獲得ポイント', bottomTwo: '下位2同盟', tieNote: '予測累計城獲得ポイントが同じ同盟は同率です。表示順では順位を決めません。', projectedFirst: '予測1位', projectedTiedFirst: '予測同率1位', leading: 'このボードでは自同盟が首位です。', tiedLeading: 'このボードでは自同盟が同率首位です。', behindFirst: '1位との差：{{count}}ポイント', roughly: 'およそ{{count}}。', allianceCount: '{{count}}同盟', allianceCount_one: '{{count}}同盟', castleCount: '{{count}}城', castleCount_one: '{{count}}城', largeCastleCount: '大城{{count}}城分', largeCastleCount_one: '大城{{count}}城分', mediumCastleCount: '中城{{count}}城分', mediumCastleCount_one: '中城{{count}}城分', smallCastleCount: '小城{{count}}城分', smallCastleCount_one: '小城{{count}}城分', zeroPoints: '0ポイント', versionOne: '通常戦（1.0倍）', versionTwo: '選抜戦（2.0倍）', rankLabel: '{{rank}}位' },
  },
  footer: { madeBy: '制作者', specialThanks: 'スペシャルサンクス', joinDiscord: 'Discordに参加', unofficial: '非公式のファンサイトです（非営利）。' },
}
ja.buffs = ja.teamCost.buffs
ja.castlePoints = ja.teamCost.castlePoints
ja.stats.hp = '体力'
ja.stats.attack = '攻撃力'
ja.stats.defense = '防御力'
ja.stats.noCharacterMatches = '「{{query}}」に一致する武将はいません。'
ja.progressCopied = '進行状況のバックアップをコピーしました。'
ja.noRelevantBuffs = '該当するバフはありません'
ja.buffs.guardNote = '重複不可（最も高い効果のみ適用）'
ja.buffs.totalStackable = '武将{{count}}人分の重複可能なバフ合計'
ja.buffs.noBuffFor = '{{key}}の{{stat}}バフはありません'
ja.buffs.woggTitle = '大将軍への道'
ja.buffs.woggDescription = '大将軍への道の2ページ目で解放されるバフです。'
ja.buffs.siegeWeapons = '争覇兵器'
ja.copyShareText = 'RanHQ共有テキストをコピー：'
ja.copyProgress = 'RanHQ進行状況のバックアップをコピー：'
ja.pasteProgress = 'RanHQ進行状況のバックアップを貼り付け：'
ja.progressImported = '進行状況を読み込みました。'
ja.progressImportFailed = '進行状況のバックアップを読み込めませんでした。'
ja.clearProgressConfirm = 'このブラウザに保存した争覇★6追想カードとバフ管理の所持記録をすべて削除しますか？編成作成の編成は削除されません。'
ja.buffs.teamSummary = '編成バフ概要'
ja.buffs.includeCombat = '戦技も含める'
ja.buffs.includeCombatTitle = '戦技のバフ・デバフも集計（軍略と選択した争覇総大将・争覇軍師スキルは常に含まれます）'
ja.buffs.attackingFormation = '侵攻編成'
ja.buffs.defendingFormation = '駐屯編成'

const ar = {
  ...en,
  appName: 'RanHQ', localeLabel: 'اللغة', breadcrumbs: 'مسار التنقل', loading: 'جارٍ التحميل', unknown: 'غير معروف', translationPending: 'الترجمة قيد الإعداد', originalJapanese: 'النص الياباني الأصلي', sourceVerified: 'مصدر اللعبة موثّق', sourceUnavailable: 'المصدر غير متاح', close: 'إغلاق', openOriginal: 'فتح الصورة الأصلية في تبويب جديد', viewArt: 'عرض الصورة بالحجم الكامل', share: 'مشاركة', image: 'صورة', making: 'جارٍ الإنشاء…', shared: 'تمت المشاركة', copied: 'تم النسخ', copyFailed: 'فشل النسخ', previewReady: 'المعاينة جاهزة', imageFailed: 'فشل إنشاء الصورة', copyImage: 'نسخ الصورة', downloadPng: 'تنزيل PNG', pasteImageHint: 'الصقها في Discord بعد النسخ، أو نزّل ملف PNG.', imagePreview: 'معاينة الصورة', shareTeam: 'مشاركة الفريق', skillEffectQualifiers: 'شروط تأثير المهارة', search: 'بحث', results: 'النتائج', generals: 'جنرالات', owned: 'مملوك', all: 'الكل', missing: 'غير مملوك', savedBrowser: 'محفوظ في هذا المتصفح', export: 'تصدير', import: 'استيراد', clear: 'مسح', own: 'مملوك', markedOwned: 'تم تحديده كمملوك', markOwned: 'تحديد كمملوك', setAttacker: 'تعيين كمهاجم', setDefender: 'تعيين كمدافع', attack: 'هجوم', defend: 'دفاع', remove: 'إزالة', enabled: 'مفعّل', disabled: 'معطّل', starSkill: 'مهارة 6★', sceneCardRank: 'رتبة بطاقة المشهد', toolsSummary: 'تتبّع التقدم واحسب قيم حرب القلاع.', closeTools: 'إغلاق الأدوات', selectedGenerals: '{{count}} جنرالات محددة', ownedCount: '{{owned}}/{{total}} مملوك', resultCount: 'النتائج ({{count}})', generalCount: '{{count}} جنرالات',
  nav: { primary: 'التنقل الرئيسي', home: 'الصفحة الرئيسية لـRanHQ', archive: 'الأرشيف', characters: 'الجنرالات', sceneCards: 'بطاقات CW6★', teams: 'التشكيلات', partyBuilder: 'منشئ الفرق', metawatch: 'مراقبة الميتا', battleOrder: 'ترتيب الجولات', guide: 'الدليل', tools: 'الأدوات', buffTracker: 'متتبّع التعزيزات', statsCalculator: 'حاسبة الخصائص', teamCost: 'تكلفة الفريق', castlePoints: 'نقاط القلاع', charactersNote: 'مهارات وخصائص وفصائل', sceneCardsNote: 'المالكون والمهارات المترجمة', partyBuilderNote: 'ابنِ فرق الهجوم والدفاع', metawatchNote: 'التشكيلات الموصى بها حاليًا', battleOrderNote: 'راجع الجولات وتعزيزات الفريق', buffTrackerNote: 'سجّل المصادر والمجاميع المملوكة', statsCalculatorNote: 'احسب قوة حرب القلاع', teamCostNote: 'خطّط لتكلفة الكرستالات الحمراء', castlePointsNote: 'توقّع ترتيب التحالف' },
  home: { heroDescription: 'رفيقك في حرب القلاع لبناء الفرق والتعزيزات والمواجهات وكل ما يتعلق بـCW.', openArchive: 'فتح الأرشيف', buildTeam: 'بناء فريق', findInformation: 'العثور على معلومات اللعبة', findDescription: 'أرشيف قابل للبحث يضم مهارات الجنرالات ومراجع حرب القلاع.', buildCompare: 'ابنِ وقارن الفرق', buildDescription: 'ابدأ بتشكيلة حالية، وعدّل المهارات، وراجع ترتيب الجولات.', trackCalculate: 'تتبّع واحسب', trackDescription: 'نظّم التعزيزات المملوكة وخطّط لموارد وقوة كل فريق.', learnCastleWar: 'تعلّم حرب القلاع', guideDescription: 'استخدم الدليل لقواعد الاستهداف والحالات والتضاريس والمواجهات.', openGuide: 'فتح الدليل الكامل', guideBasics: 'أساسيات حرب القلاع', guideRoles: 'أدوار الجنرالات', guideStats: 'شاشة خصائص CW' },
  archive: {
    hubIntro: "اختر قاعدة بيانات الجنرالات أو مجموعة بطاقات CW6★.",
    browseNote: "يعرض المعرض الجنرالات الذين تتوفر لهم صور بطاقات. ابحث بالاسم أو المهارة للعثور على جميع الجنرالات في قاعدة البيانات.",
    hubCharacters: "ابحث بالأسماء أو تأثيرات المهارات، وصفِّ النتائج حسب الفصيل، ثم افتح مهارات أي جنرال.",
    hubCards: "تعرّف على مالكي البطاقات وتأثيرات مهاراتها، واعرض الرسوم الأصلية، وسجّل البطاقات التي تملكها في هذا المتصفح.",
 sections: 'أقسام الأرشيف', title: 'الأرشيف', sceneSubtitle: 'مهارات بطاقات المشهد 6★ ومالكوها', ownershipFilter: 'مرشح ملكية CW6', searchGenerals: 'ابحث عن الجنرالات', roster: 'قائمة {{faction}}', allRoster: 'جميع الجنرالات', skills: 'المهارات', skillsAndStats: 'المهارات والخصائص والفصائل', sceneCards: 'بطاقات CW6★', cardArt: 'صورة بطاقة المشهد', owners: 'المالكون' },
  builder: { title: 'منشئ الفرق', subtitle: 'انقر على الخانات لإضافة الجنرالات. يتحرك الجنرالات حسب ترتيب التشكيلة.', formationSide: 'جانب التشكيلة', attacking: 'الهجوم', defending: 'الدفاع', clickAdd: 'انقر للإضافة', viewBattleOrder: 'عرض ترتيب الجولات', teamBuffs: 'تعزيزات الفريق', calculated: 'محسوبة من هذه التشكيلة', hide: 'إخفاء', review: 'مراجعة', knownTeam: 'ابدأ من فريق معروف', emptyHint: 'جديد هنا؟ حمّل فريقًا مقترحًا من الأسفل.', knownTeamDescription: 'حمّل تشكيلة حالية ثم عدّلها في المحرر أعلاه.', sharedPlanInvalid: 'تعذّر تحميل التشكيلة المشتركة. أنشئ تشكيلة جديدة أو اطلب رابطًا جديدًا من المرسل.' },
  sim: { title: 'ترتيب الجولات', description: 'تُدرج مهارات الدور المختارة للقائد والاستراتيجي بأولوية ثابتة في الجولة الأولى قبل أول جنرال من كل جانب. وتبقى تحركات الجنرالات العادية حسب ترتيب التشكيلة، مع إطلاق المهارات القتالية بدءًا من الخانة ذات الرقم الأعلى.', editTeams: 'تعديل الفرق', chooseTeams: 'اختر فريق الهجوم والدفاع أولًا.', emptyDescription: 'يحوّل ترتيب الجولات فريقي الهجوم والدفاع المكتملين إلى تسلسل واضح لإطلاق المهارات.', emptyReason: 'لا يوجد ما يُعرض بعد لأن فريق الهجوم أو الدفاع غير مكتمل.', goBuilder: 'الانتقال إلى منشئ الفرق', strategySkills: 'مهارات الاستراتيجية عند بدء المعركة — مرجع', activation: 'ترتيب المعركة المتتبّع', openingRule: 'أولوية الأدوار في الجولة الأولى ثابتة مهما كان ترتيب التشكيلة: القائد أولًا، ثم الاستراتيجي، ثم أول جنرال من الجانب.', roleConditional: 'هذه أولوية تفعيل فقط؛ لا تُطلق مهارة الدور إلا إذا كانت مفتوحة، وعُيّن حاملها في ذلك الدور، وتوفرت المعنويات الكافية.', timelineLimit: 'تُعرض تأثيرات الاستراتيجية أدناه كمرجع؛ أما تأثيرات الجيش الكبير وهجمات الأسلحة فلا يتتبعهما هذا التسلسل.', specialRoleAction: 'مهارة دور خاصة — إذا تحققت شروط التفعيل', attackingSide: 'جهة الهجوم', defendingSide: 'جهة الدفاع', turn: 'الجولة {{turn}}' },
  guide: {
    hubIntro: "ابدأ بالأساسيات، أو انتقل مباشرةً من الفهرس إلى موضوع حرب القلاع الذي تحتاجه.",
    hubBeginner: "تعلّم سير المعركة وقراءة شاشة الخصائص، وخطّط لتطوير جنرالاتك.",
    hubAdvanced: "راجع مهارات القائد والاستراتيجي، والمقاومات، والحالات، والتضاريس، وتداخلات التأثيرات، وقواعد الاستهداف.",
 title: 'دليل حرب القلاع', intro: 'قواعد حرب القلاع والاستهداف والحالات والتضاريس ومراجع المواجهات.', section: 'قسم الدليل', contents: 'محتويات الدليل', beginner: 'مبتدئ', advanced: 'متقدم', basics: 'الأساسيات', roles: 'أدوار الجنرالات', stats: 'خصائص CW', glossary: 'مسرد المصطلحات', sections: { basics: 'الأساسيات', 'stats-screen': 'شاشة خصائص CW', roles: 'الأدوار', bandits: 'مطاردة قطاع الطرق', matchups: 'مواجهات الوحدات', types: 'أنواع المهارات', crystals: 'أنواع الكرستالات', stats: 'كيفية رفع خصائص CW', leaders: 'القائد والاستراتيجي', debuffs: 'مقاومة الإضعاف', effects: 'الحالات', terrain: 'تأثيرات التضاريس', interactions: 'تداخلات التأثيرات', targeting: 'قواعد الاستهداف' } },
  noChange: 'لا تغيير', vsCurrent: 'مقابل الحالي', minimumAttack: 'الحد الأدنى للهجوم', maximumAttack: 'الحد الأقصى للهجوم', defense: 'الدفاع', added: 'مضاف', full: 'ممتلئ', costLabel: 'التكلفة', redCrystalAlt: 'الكرستالة الحمراء', efficiencyTooltip: 'الكفاءة: {{value}} من الكرستالات الحمراء لكل 1% تعزيز. الأقل أفضل (التكلفة {{cost}} / التعزيز {{buff}}%)', redCrystalCostTooltip: 'تكلفة فتح المهارة بالكرستالات الحمراء: {{cost}}',
  stats: { title: 'حاسبة الخصائص', description: 'أدخل قيم شاشة CW، بما فيها التعزيزات الفعالة. أضف التعزيزات النسبية أو تعزيزات بطاقات المشهد الأساسية لمعاينة القوة.', saved: 'محفوظ تلقائيًا', reset: 'إعادة ضبط الحاسبة', confirmClear: 'هل تريد مسح فرق الحاسبة والقيم المحفوظة على هذا الجهاز؟', addTeam: 'إضافة فريق آخر', maxTeams: 'تم بلوغ الحد الأقصى: 5 فرق', addCharacter: 'إضافة جنرال', searchHint: 'ابدأ بالكتابة لإضافة جنرال إلى الخانة التالية.', fullHint: 'الخانات الأربع ممتلئة. استخدم تغيير الجنرال في البطاقة للاستبدال.', noCharacterMatches: 'لا توجد جنرالات تطابق «{{query}}».', team: 'الفريق {{number}}', removeTeam: 'إزالة الفريق', powerAfterBuffs: 'قوة CW بعد التعزيزات', screenValues: 'قيم شاشة CW', fromScreen: 'من شاشة CW', sharedAcrossTeams: 'مشتركة بين الفرق لهذا الجنرال', currentTeamOnly: 'لهذا الفريق فقط', activeBuffs: 'التعزيزات الفعالة', buffsToAdd: 'تعزيزات للإضافة', sceneCardBuffs: 'تعزيزات بطاقة المشهد الأساسية', changeCharacter: 'تغيير الجنرال', editHint: 'اختر جنرالًا أعلاه لتحرير خصائصه.', chooseCharacter: 'اختر جنرالًا', hp: 'الصحة', attack: 'الهجوم', defense: 'الدفاع' },
  footer: { madeBy: 'أنشأه', specialThanks: 'شكر خاص', joinDiscord: 'انضم إلى Discord', unofficial: 'موقع معجبين غير رسمي — ليس لأغراض تجارية.' },
}
ar.noBoard = 'لا توجد لوحة'
ar.buffType = 'نوع التعزيز'
ar.unitType = 'نوع الوحدة'
ar.state = 'الدولة'
ar.meta = { ...en.meta, title: 'مراقبة الميتا', subtitle: 'التشكيلات الشائعة · آخر تحديث: 3 نوفمبر 2026', by: 'قائمة الرتب من إعداد', apex: 'القمة — أقوى فريق في اللعبة', kings: '★ ملوك الميتا بلا منازع ★', source: 'المصدر: معارك الذهب وX وYouTube وآراء المجتمع · المعيار: تناغم الفريق والمهارات الفريدة وخصائص الوحدات وتكلفة التدريب', tier: 'رتبة {{tier}}' }
ar.teamCost = {
  ...en.teamCost,
  title: 'تكلفة الفريق', description: 'احسب الكرستالات الحمراء اللازمة لتطوير ما يصل إلى أربعة جنرالات.', needed: 'الكرستالات الحمراء اللازمة', chooseSlot: 'اختر خانة للبدء', clearAll: 'مسح الكل', team: 'الفريق', selected: '{{count}}/4 محدد', skills: 'تكاليف المهارات', byRarity: 'حسب الندرة', rarity: 'الندرة', skill: 'المهارة {{number}}', total: 'الإجمالي', selectGeneral: 'اختر جنرالًا', slot: 'الخانة {{number}}', search: 'بحث…', clickAdd: 'انقر لإضافة جنرال', maxed: 'الحد الأقصى', change: 'تغيير',
  buffs: { ...en.teamCost.buffs, title: 'متتبّع التعزيزات', description: 'سجّل التعزيزات الدائمة التي تملكها وتابع مجموعها عبر أنواع الوحدات والدول والوحدات الخاصة والتضاريس وبطاقات المشهد.', find: 'ابحث عن فئة أو جنرال', search: 'بحث في التعزيزات…', redCrystal: 'ترقية الكرستالة الحمراء', shard: 'ترقية الشظية (+5%)', unitTypes: 'أنواع الوحدات', states: 'الدول', specialUnits: 'الوحدات الخاصة', terrain: 'التضاريس', sceneCards: 'بطاقات المشهد', sceneDescription: 'تؤثر بطاقات المشهد التي تملكها على جميع الحلفاء أو جميع الأعداء بحسب التأثير. القيم المعروضة تخص أقصى مستوى لكل رتبة نجوم.', enemyDefenseReduction: 'خفض دفاع العدو', enemyHpReduction: 'خفض الحد الأقصى لصحة العدو', ownedTotals: 'مجاميع التعزيزات المملوكة', sourcesOwned: '{{owned}}/{{total}} من المصادر محددة كمملوكة.', showTotals: 'إظهار المجاميع حسب الفئة', byCategory: 'حسب الفئة — انقر للتوسيع', noCards: 'لا توجد بطاقات لهذا المرشح.', tapCategory: 'اضغط على أي فئة أعلاه لرؤية تعزيزات CW', buffsOwned: '{{owned}}/{{total}} من تعزيزات بطاقات المشهد مملوكة', ownershipFilter: 'مرشح ملكية تعزيزات بطاقات المشهد' },
  castlePoints: { ...en.teamCost.castlePoints, tool: 'أداة حرب القلاع', title: 'نقاط القلاع', mode: 'وضع حرب القلاع', pointSummary: 'قيم النقاط والملخص الحالي', large: 'قلعة كبيرة', medium: 'قلعة متوسطة', small: 'قلعة صغيرة', largeShort: 'ك', mediumShort: 'م', smallShort: 'ص', castle: 'قلعة', alliance: 'تحالف', today: 'اليوم', currentTotal: 'الإجمالي الحالي', projected: 'المتوقع', board: 'لوحة التحالف', reset: 'إعادة ضبط', addAlliance: 'إضافة تحالف', add: 'إضافة', ranking: 'الترتيب المتوقع', pointsToday: '{{count}} نقطة اليوم', mine: 'تحالفك', remove: 'إزالة', allianceName: 'اسم التحالف', currentPoints: 'النقاط التراكمية الحالية', bottomTwo: 'آخر تحالفين', tieNote: 'التحالفات ذات الإجمالي المتوقع نفسه متعادلة؛ ترتيب الصفوف لا يحسم التعادل.', projectedFirst: 'المركز الأول المتوقع', projectedTiedFirst: 'تعادل متوقع في المركز الأول', leading: 'تحالفك في صدارة هذه اللوحة.', tiedLeading: 'تحالفك يتقاسم صدارة هذه اللوحة.', behindFirst: '{{count}} نقطة خلف المركز الأول', roughly: 'حوالي {{count}}.', allianceCount: '{{count}} تحالفات', allianceCount_one: '{{count}} تحالف', castleCount: '{{count}} قلاع', castleCount_one: '{{count}} قلعة', largeCastleCount: '{{count}} قلاع كبيرة', largeCastleCount_one: '{{count}} قلعة كبيرة', mediumCastleCount: '{{count}} قلاع متوسطة', mediumCastleCount_one: '{{count}} قلعة متوسطة', smallCastleCount: '{{count}} قلاع صغيرة', smallCastleCount_one: '{{count}} قلعة صغيرة', zeroPoints: '0 نقطة', versionOne: 'الحرب العادية (1.0)', versionTwo: 'حرب النخبة (2.0)', rankLabel: '#{{rank}}' },
}
ar.buffs = ar.teamCost.buffs
ar.castlePoints = ar.teamCost.castlePoints
ar.stats.hp = 'الصحة'
ar.stats.attack = 'الهجوم'
ar.stats.defense = 'الدفاع'
ar.stats.noCharacterMatches = 'لا توجد جنرالات تطابق «{{query}}».'
ar.progressCopied = 'تم نسخ نسخة احتياطية للتقدم.'
ar.noRelevantBuffs = 'لا توجد تعزيزات ذات صلة'
ar.buffs.guardNote = 'لا يتراكم — القيمة الأعلى فقط فعالة'
ar.buffs.totalStackable = 'إجمالي التعزيز القابل للتراكم من {{count}} جنرالات'
ar.buffs.totalStackable_zero = 'لا يوجد تعزيز قابل للتراكم'
ar.buffs.noBuffFor = 'لا يوجد تعزيز {{stat}} لـ {{key}}'
ar.buffs.woggTitle = 'طريق الجنرال العظيم'
ar.buffs.woggDescription = 'تُفتح هذه التعزيزات من الصفحة الثانية من طريق الجنرال العظيم.'
ar.buffs.siegeWeapons = 'أسلحة الحصار'
ar.copyShareText = 'انسخ نص مشاركة RanHQ هذا:'
ar.copyProgress = 'انسخ نسخة RanHQ الاحتياطية للتقدم:'
ar.pasteProgress = 'الصق نسخة RanHQ الاحتياطية للتقدم:'
ar.progressImported = 'تم استيراد التقدم.'
ar.progressImportFailed = 'تعذر قراءة نسخة التقدم الاحتياطية.'
ar.clearProgressConfirm = 'هل تريد مسح بطاقات CW6★ المملوكة وتقدم متتبّع التعزيزات في هذا المتصفح؟ لن تتأثر الفرق المحفوظة في منشئ الفرق.'
ar.buffs.teamSummary = 'ملخص تعزيزات الفريق'
ar.buffs.includeCombat = 'تضمين المهارات القتالية'
ar.buffs.includeCombatTitle = 'احتسب أيضًا تأثيرات التعزيز والإضعاف من المهارات القتالية (مهارات الاستراتيجية ومهارات القائد/الاستراتيجي المحددة مشمولة أصلًا)'
ar.buffs.attackingFormation = 'تشكيلة الهجوم'
ar.buffs.defendingFormation = 'تشكيلة الدفاع'

ja.shareOutput = { sceneCardSkill: '争覇★6追想カードスキル', sideSkills: '{{side}}スキル', duration: '持続・回数', enemyDebuffOn: '敵へのデバフ', skillCard: 'RanHQ スキルカード', generatedFor: 'Discord共有用に作成', partyBuilder: 'RanHQ 編成作成', builderNote: '現在の編成のスキル設定を反映', teamSheet: 'Discord共有用の編成スキル表', teamSkills: 'RanHQ 編成スキル', noEffects: '表示できるスキル効果がありません。', noSkillsSelected: 'スキル未選択', effect: '効果', skill: 'スキル', star6: '☆6', star6Compact: '☆6', unnamedSkill: '名称未設定', noGenerals: '武将未選択', teamBuffSummary: 'RanHQ 編成バフ概要', withCombat: '軍略と戦技の効果を含みます。', strategyOnly: '軍略の効果のみ。', truncated: '…Discord向けに省略しました。', fullDetails: '詳細', slotNotSelected: '未選択', slotNoSceneCardSkill: '争覇★6追想カードスキルなし', slotNoRoleSkill: '争覇総大将・争覇軍師スキルなし' }
ar.shareOutput = { sceneCardSkill: 'مهارة بطاقة CW6', sideSkills: 'مهارات {{side}}', duration: 'المدة', enemyDebuffOn: 'إضعاف العدو على', skillCard: 'بطاقة مهارات RanHQ', generatedFor: 'أُنشئت للمشاركة على Discord', partyBuilder: 'منشئ فرق RanHQ', builderNote: 'تعكس إعدادات المهارات في الفريق الحالي', teamSheet: 'ورقة مهارات الفريق للمشاركة على Discord', teamSkills: 'مهارات فريق RanHQ', noEffects: 'لا توجد تأثيرات مترجمة بعد.', noSkillsSelected: 'لم تُحدد أي مهارات', effect: 'تأثير', skill: 'مهارة', star6: '6★', star6Compact: 'CW6', unnamedSkill: 'مهارة بلا اسم', noGenerals: 'لم يُحدد أي جنرال', teamBuffSummary: 'ملخص تعزيزات فريق RanHQ', withCombat: 'تشمل تأثيرات مهارات الاستراتيجية والمهارات القتالية.', strategyOnly: 'مهارات الاستراتيجية فقط.', truncated: '…تم اختصار المحتوى ليناسب Discord.', fullDetails: 'التفاصيل الكاملة', slotNotSelected: 'غير محددة', slotNoSceneCardSkill: 'لا توجد مهارة بطاقة CW6', slotNoRoleSkill: 'لا توجد مهارة قائد أو استراتيجي' }

// Battle-simulator result panel. It renders only after a simulation runs, so
// it stayed English long after the rest of /sim was localized.
en.battle = { attackWins: 'Attacking Team Wins', defendWins: 'Defending Team Wins', byPoints: '(Points)', turn: 'Turn {{count}}', attackingSide: 'Attacking', defendingSide: 'Defending', totalDamage: 'Total dmg dealt', killLog: 'Kill Log', resimulate: 'Re-Simulate', varyNote: 'Results may vary each run', ko: 'KO' }
ja.battle = { attackWins: '侵攻側の勝利', defendWins: '駐屯側の勝利', byPoints: '（ポイント判定）', turn: '{{count}}ターン目', attackingSide: '侵攻側', defendingSide: '駐屯側', totalDamage: '総与ダメージ', killLog: '撃破ログ', resimulate: '再計算', varyNote: '実行ごとに結果は変動します', ko: '撃破' }
ar.battle = { attackWins: 'فوز فريق الهجوم', defendWins: 'فوز فريق الدفاع', byPoints: '(بالنقاط)', turn: 'الجولة {{count}}', attackingSide: 'الهجوم', defendingSide: 'الدفاع', totalDamage: 'إجمالي الضرر', killLog: 'سجل الإسقاطات', resimulate: 'إعادة المحاكاة', varyNote: 'قد تختلف النتائج في كل تشغيل', ko: 'أُسقط' }
// The attack/defence separator. Japanese uses VS as-is; Arabic does not.
en.versus = 'VS'
ja.versus = 'VS'
ar.versus = 'ضد'
// Image alt text — read aloud by screen readers, so it is localized too.
en.altStar6Skill = '6★ skill'
ja.altStar6Skill = '☆6スキル'
ar.altStar6Skill = 'مهارة 6★'
en.altSceneCardArt = 'Scene card art'
ja.altSceneCardArt = '追想カードイラスト'
ar.altSceneCardArt = 'رسم بطاقة المشهد'
// Screen-reader labels that were composed from a hardcoded English word.
en.count = 'Count'
ja.count = '数'
ar.count = 'العدد'
en.stats.teamRoster = '{{team}} generals'
ja.stats.teamRoster = '{{team}}の武将'
ar.stats.teamRoster = 'جنرالات {{team}}'
// Country group for preset comps built around a unit type rather than a state.
en.builder.mixedCountry = 'Mixed'
ja.builder.mixedCountry = '混成'
ar.builder.mixedCountry = 'مختلطة'

// ── Arabic plural forms ─────────────────────────────────────────────────────
// Arabic has six CLDR plural categories, not two. Supplying only the base form
// and `_one` meant i18next silently fell back to the plural for every other
// count, so the UI showed "1 جنرالات", "2 قلاع" and "11 قلاع".
// The base key carries the `many`/`other` form (11+ takes the singular
// accusative), `_few` covers 3-10, and `_two` is the dual.
// Arabic has a distinct CLDR "zero" plural category. Without an explicit
// _zero the count fell through to the 11+ accusative and read "0 جنرالًا".
ar.generalCount = '{{count}} جنرالًا'
ar.generalCount_zero = 'لا جنرالات'
ar.generalCount_one = 'جنرال واحد'
ar.generalCount_two = 'جنرالان'
ar.generalCount_few = '{{count}} جنرالات'
ar.selectedGenerals = '{{count}} جنرالًا محددًا'
ar.selectedGenerals_zero = 'لم يُحدد أي جنرال'
ar.selectedGenerals_one = 'جنرال واحد محدد'
ar.selectedGenerals_two = 'جنرالان محددان'
ar.selectedGenerals_few = '{{count}} جنرالات محددة'
ar.buffs.totalStackable = 'إجمالي التعزيز القابل للتراكم من {{count}} جنرالًا'
ar.buffs.totalStackable_zero = 'لا يوجد تعزيز قابل للتراكم'
ar.buffs.totalStackable_one = 'إجمالي التعزيز القابل للتراكم من جنرال واحد'
ar.buffs.totalStackable_two = 'إجمالي التعزيز القابل للتراكم من جنرالين'
ar.buffs.totalStackable_few = 'إجمالي التعزيز القابل للتراكم من {{count}} جنرالات'
ar.castlePoints.allianceCount = '{{count}} تحالفًا'
ar.castlePoints.allianceCount_zero = 'لا تحالفات'
ar.castlePoints.allianceCount_one = 'تحالف واحد'
ar.castlePoints.allianceCount_two = 'تحالفان'
ar.castlePoints.allianceCount_few = '{{count}} تحالفات'
ar.castlePoints.castleCount = '{{count}} قلعة'
ar.castlePoints.castleCount_zero = 'لا قلاع'
ar.castlePoints.castleCount_one = 'قلعة واحدة'
ar.castlePoints.castleCount_two = 'قلعتان'
ar.castlePoints.castleCount_few = '{{count}} قلاع'
ar.castlePoints.largeCastleCount = '{{count}} قلعة كبيرة'
ar.castlePoints.largeCastleCount_zero = 'لا قلاع كبيرة'
ar.castlePoints.largeCastleCount_one = 'قلعة كبيرة واحدة'
ar.castlePoints.largeCastleCount_two = 'قلعتان كبيرتان'
ar.castlePoints.largeCastleCount_few = '{{count}} قلاع كبيرة'
ar.castlePoints.mediumCastleCount = '{{count}} قلعة متوسطة'
ar.castlePoints.mediumCastleCount_zero = 'لا قلاع متوسطة'
ar.castlePoints.mediumCastleCount_one = 'قلعة متوسطة واحدة'
ar.castlePoints.mediumCastleCount_two = 'قلعتان متوسطتان'
ar.castlePoints.mediumCastleCount_few = '{{count}} قلاع متوسطة'
ar.castlePoints.smallCastleCount = '{{count}} قلعة صغيرة'
ar.castlePoints.smallCastleCount_zero = 'لا قلاع صغيرة'
ar.castlePoints.smallCastleCount_one = 'قلعة صغيرة واحدة'
ar.castlePoints.smallCastleCount_two = 'قلعتان صغيرتان'
ar.castlePoints.smallCastleCount_few = '{{count}} قلاع صغيرة'
ar.castlePoints.pointsToday = '{{count}} نقطة اليوم'
ar.castlePoints.pointsToday_zero = 'لا نقاط اليوم'
ar.castlePoints.pointsToday_one = 'نقطة واحدة اليوم'
ar.castlePoints.pointsToday_two = 'نقطتان اليوم'
ar.castlePoints.pointsToday_few = '{{count}} نقاط اليوم'
ar.castlePoints.behindFirst = '{{count}} نقطة خلف المركز الأول'
ar.castlePoints.behindFirst_zero = 'لا فارق عن المركز الأول'
ar.castlePoints.behindFirst_one = 'نقطة واحدة خلف المركز الأول'
ar.castlePoints.behindFirst_two = 'نقطتان خلف المركز الأول'
ar.castlePoints.behindFirst_few = '{{count}} نقاط خلف المركز الأول'

// ── French ──────────────────────────────────────────────────────────────────
// Terminology follows the French Kingdom Ran community (touranko.vercel.app):
// the mode 同盟争覇戦 is "Conquête d'Alliance" — the label TouranKo itself uses
// for its own link to RanHQ — and unit types, states and statuses reuse the
// words its skill translations already put in front of French players.
const fr = {
  appName: 'RanHQ', localeLabel: 'Langue', breadcrumbs: 'Fil d’Ariane', loading: 'Chargement', unknown: 'Inconnu', translationPending: 'Traduction à venir', originalJapanese: 'Texte original (japonais)', sourceVerified: 'Source du jeu vérifiée', sourceUnavailable: 'Source indisponible', close: 'Fermer', openOriginal: 'Ouvrir l’original dans un nouvel onglet', viewArt: 'Voir l’illustration en pleine résolution', share: 'Partager', image: 'Image', making: 'Création…', shared: 'Partagé', copied: 'Copié', copyFailed: 'Échec de la copie', previewReady: 'Aperçu prêt', imageFailed: 'Échec de la création de l’image', copyImage: 'Copier l’image', downloadPng: 'Télécharger le PNG', pasteImageHint: 'Collez l’image dans Discord après l’avoir copiée, ou téléchargez le PNG.', imagePreview: 'aperçu de l’image', shareTeam: 'Partager l’équipe', skillEffectQualifiers: 'Conditions de l’effet', search: 'Rechercher', results: 'Résultats', generals: 'généraux', owned: 'Possédé', all: 'Tous', missing: 'À obtenir', savedBrowser: 'Enregistré sur ce navigateur', export: 'Exporter', import: 'Importer', clear: 'Effacer', own: 'Je l’ai', markedOwned: 'Marqué comme possédé', markOwned: 'Marquer comme possédé', setAttacker: 'Mettre en attaque', setDefender: 'Mettre en défense', attack: 'Attaque', defend: 'Défense', remove: 'Retirer', enabled: 'activée', disabled: 'désactivée', starSkill: 'Compétence 6★', sceneCardRank: 'Rang de la carte scène', toolsSummary: 'Suivez votre progression et calculez vos valeurs de Conquête d’Alliance.', closeTools: 'Fermer les outils', selectedGenerals: '{{count}} généraux sélectionnés', ownedCount: '{{owned}}/{{total}} en votre possession', resultCount: 'Résultats ({{count}})', generalCount: '{{count}} généraux',
  nav: {
    primary: 'Navigation principale', home: 'Accueil RanHQ', archive: 'Archive', characters: 'Personnages', sceneCards: 'Cartes scène CW6★', teams: 'Équipes', partyBuilder: 'Créateur d’équipe', metawatch: 'Metawatch', battleOrder: 'Ordre d’activation', guide: 'Guide', tools: 'Outils', buffTracker: 'Suivi des buffs', statsCalculator: 'Calcul des stats', teamCost: 'Coût d’équipe', castlePoints: 'Points de château',
    charactersNote: 'Compétences, stats et factions', sceneCardsNote: 'Détenteurs et compétences traduites', partyBuilderNote: 'Composez vos formations d’attaque et de défense', metawatchNote: 'Formations recommandées du moment', battleOrderNote: 'Vérifiez les tours et les buffs d’équipe', buffTrackerNote: 'Cochez vos sources et suivez les totaux', statsCalculatorNote: 'Calculez votre puissance en Conquête', teamCostNote: 'Anticipez vos cristaux rouges', castlePointsNote: 'Estimez le classement de l’alliance',
  },
  home: {
    heroDescription: 'RanHQ vous accompagne dans la Conquête d’Alliance : compositions d’équipe, buffs, affinités et toutes les informations utiles.',
    openArchive: 'Ouvrir l’archive', buildTeam: 'Composer une équipe',
    findInformation: 'Trouver des informations', findDescription: 'Retrouvez les compétences traduites et les références de Conquête d’Alliance dans une archive facile à consulter.',
    buildCompare: 'Composer et comparer', buildDescription: 'Partez d’une formation existante, ajustez les compétences débloquées et vérifiez l’ordre d’activation.',
    trackCalculate: 'Suivre et calculer', trackDescription: 'Gardez vos buffs à jour et planifiez les ressources et la puissance de chaque équipe.',
    learnCastleWar: 'Découvrir la Conquête d’Alliance', guideDescription: 'Consultez le guide de terrain pour comprendre les mécaniques, le ciblage, les effets d’état, les terrains et les affinités.',
    openGuide: 'Ouvrir le guide complet', guideBasics: 'Bases de la Conquête', guideRoles: 'Rôles des généraux', guideStats: 'Écran des stats CW',
  },
  archive: {
    hubIntro: "Choisissez la base des généraux ou la collection de cartes scène CW6★.",
    browseNote: "La galerie présente les généraux disposant d’une illustration de carte. La recherche par nom ou compétence couvre tous les généraux de la base.",
    hubCharacters: "Recherchez un nom ou un effet de compétence, filtrez par faction et consultez les compétences de chaque général.",
    hubCards: "Retrouvez les détenteurs et les effets des cartes, affichez les illustrations d’origine et suivez les cartes en votre possession dans ce navigateur.",

    sections: 'Sections de l’archive', title: 'Archive', sceneSubtitle: 'Compétences des cartes scène 6★ et leurs détenteurs', ownershipFilter: 'Filtre de possession CW6', searchGenerals: 'Rechercher un général', roster: 'Généraux · {{faction}}', allRoster: 'Tous les généraux', skills: 'Compétences', skillsAndStats: 'Compétences, stats et factions', sceneCards: 'Cartes scène CW6★', cardArt: 'Illustration de la carte scène', owners: 'Détenteurs',
  },
  builder: {
    title: 'Créateur d’équipe', subtitle: 'Cliquez sur un emplacement pour ajouter un général. Les généraux agissent dans l’ordre de la formation.', formationSide: 'Type de formation', attacking: 'Attaque', defending: 'Défense', clickAdd: 'Cliquez pour ajouter', viewBattleOrder: 'Voir l’ordre d’activation', teamBuffs: 'Buffs d’équipe', calculated: 'Calculés à partir de cette formation', hide: 'Masquer', review: 'Voir', knownTeam: 'Partir d’une composition connue', emptyHint: 'Nouveau ? Chargez une composition recommandée ci-dessous.', knownTeamDescription: 'Chargez une formation du moment, puis ajustez-la dans l’éditeur ci-dessus.', mixedCountry: 'Mixte', sharedPlanInvalid: 'Impossible de charger l’équipe partagée. Créez une nouvelle équipe ou demandez un nouveau lien à l’expéditeur.',
  },
  sim: {
    title: 'Ordre d’activation', description: 'Les compétences de rôle sélectionnées du Leader et du Stratège suivent une priorité fixe au tour 1, avant le premier général de chaque camp. Les actions normales restent dans l’ordre de la formation, et les compétences de combat partent de l’emplacement au numéro le plus élevé.', editTeams: 'Modifier les équipes', chooseTeams: 'Choisissez d’abord une équipe d’attaque et une équipe de défense.', emptyDescription: 'L’ordre d’activation présente les compétences de vos équipes d’attaque et de défense dans leur ordre de déclenchement.', emptyReason: 'Rien à afficher pour l’instant : au moins une des deux équipes est incomplète.', goBuilder: 'Aller au créateur d’équipe', strategySkills: 'Compétences de stratégie au début du combat — référence', activation: 'Ordre de combat suivi', openingRule: 'Au tour 1, la priorité des rôles est fixe : Leader, puis Stratège, puis premier général du camp, quel que soit leur emplacement dans la formation.', roleConditional: 'Il s’agit uniquement de la priorité : la compétence de rôle ne se déclenche que si elle est débloquée, si son détenteur occupe ce rôle et si le moral est suffisant.', timelineLimit: 'Les effets de stratégie sont présentés ci-dessous à titre de référence ; les effets de grande armée et les attaques d’armes ne sont pas suivis ici.', specialRoleAction: 'Compétence de rôle spéciale — si elle se déclenche', attackingSide: 'Camp attaquant', defendingSide: 'Camp défenseur', turn: 'Tour {{turn}}',
  },
  guide: {
    hubIntro: "Commencez par les bases ou accédez directement au sujet qui vous intéresse grâce à ce sommaire.",
    hubBeginner: "Comprenez le déroulement des combats, apprenez à lire l’écran des stats et planifiez la progression de vos généraux.",
    hubAdvanced: "Consultez les compétences de Leader et de Stratège, les résistances, les effets d’état, les terrains, les interactions et les règles de ciblage.",

    title: 'Guide de la Conquête d’Alliance', intro: 'Découvrez les mécaniques, les règles de ciblage, les effets d’état, les terrains et les affinités de la Conquête d’Alliance.', section: 'Section du guide', contents: 'Sommaire du guide', beginner: 'Débutant', advanced: 'Avancé', basics: 'Bases', roles: 'Rôles des généraux', stats: 'Stats CW', glossary: 'Glossaire',
    sections: {
      basics: 'Bases', 'stats-screen': 'Écran des stats CW', roles: 'Rôles', bandits: 'Chasse aux bandits', matchups: 'Affinités des unités', types: 'Types de compétences', crystals: 'Types de cristaux', stats: 'Augmenter ses stats CW', leaders: 'Leader et Stratège', debuffs: 'Résistance aux débuffs', effects: 'Effets d’état', terrain: 'Effets de terrain', interactions: 'Interactions d’effets', targeting: 'Règles de ciblage',
    },
  },
  noChange: 'Aucun changement', vsCurrent: 'par rapport à la valeur actuelle', minimumAttack: 'Attaque minimale', maximumAttack: 'Attaque maximale', defense: 'Défense', added: 'Ajouté', full: 'Complet', costLabel: 'Coût', redCrystalAlt: 'Cristal rouge',
  efficiencyTooltip: 'Efficacité : {{value}} cristaux rouges pour 1 % de buff. Plus la valeur est basse, mieux c’est. (coût : {{cost}} / buff : {{buff}} %)',
  redCrystalCostTooltip: 'Coût de déblocage en cristaux rouges : {{cost}}',
  stats: {
    title: 'Calcul des stats', description: 'Saisissez les valeurs de l’écran CW, buffs actifs compris. Ajoutez des buffs en pourcentage ou les buffs de base des cartes scène pour afficher la puissance obtenue.', saved: 'Enregistré automatiquement', reset: 'Réinitialiser le calculateur', confirmClear: 'Effacer toutes les équipes et valeurs enregistrées sur cet appareil ?', addTeam: 'Ajouter une équipe', maxTeams: 'Maximum de 5 équipes atteint', addCharacter: 'Ajouter un personnage', searchHint: 'Commencez à saisir un nom pour ajouter un personnage au prochain emplacement libre.', fullHint: 'Les quatre emplacements sont occupés. Utilisez « Changer de personnage » sur une carte pour remplacer quelqu’un.', noCharacterMatches: 'Aucun personnage ne correspond à « {{query}} ».', team: 'Équipe {{number}}', removeTeam: 'Retirer l’équipe', powerAfterBuffs: 'Puissance CW après buffs', screenValues: 'Valeurs de l’écran CW', fromScreen: 'Depuis l’écran CW', sharedAcrossTeams: 'Partagées entre les équipes pour ce général', currentTeamOnly: 'Cette équipe uniquement', activeBuffs: 'Buffs déjà actifs', buffsToAdd: 'Buffs à ajouter', sceneCardBuffs: 'Buffs de base des cartes scène', changeCharacter: 'Changer de personnage', editHint: 'Sélectionnez un personnage ci-dessus pour modifier ses stats.', chooseCharacter: 'Choisir un personnage', hp: 'PV', attack: 'Attaque', defense: 'Défense', teamRoster: 'Généraux · {{team}}',
  },
  noBoard: 'Aucun tableau', buffType: 'Type de buff', unitType: 'Type d’unité', state: 'Faction',
  meta: {
    title: 'METAWATCH CONQUÊTE', subtitle: 'Armées les plus vues · Dernière mise à jour : 3 novembre 2026', by: 'Tier list par', apex: 'Le sommet — la meilleure équipe du jeu', kings: '★ ROIS INCONTESTÉS DE LA MÉTA ★', source: 'Sources : combats de rang Or, X, YouTube et retours de la communauté · Critères : synergie d’armée, compétences uniques, stats des unités et coût de développement', tier: 'Tier {{tier}}',
  },
  teamCost: {
    title: 'Coût d’équipe', description: 'Calculez les cristaux rouges nécessaires pour débloquer entièrement les compétences de quatre généraux maximum.', needed: 'Cristaux rouges nécessaires', chooseSlot: 'Choisissez un emplacement pour commencer', clearAll: 'Tout effacer', team: 'Équipe', selected: '{{count}} / 4 sélectionnés', skills: 'Coût des compétences', byRarity: 'Par rareté', rarity: 'Rareté', skill: 'Compétence {{number}}', total: 'Total', selectGeneral: 'Choisir un général', slot: 'Emplacement {{number}}', search: 'Rechercher…', clickAdd: 'Cliquez pour ajouter un général', maxed: 'Au maximum', change: 'Changer',
    buffs: {
      title: 'Suivi des buffs', description: 'Cochez les buffs passifs que vous possédez et suivez leur total par type d’unité, faction, unité spéciale, terrain et carte scène.', find: 'Trouver une catégorie ou un général', search: 'Rechercher un buff…', redCrystal: 'Amélioration par cristal rouge', shard: 'Amélioration par éclat (+5 %)', unitTypes: 'Types d’unité', states: 'Factions', specialUnits: 'Unités spéciales', terrain: 'Terrain', sceneCards: 'Cartes scène', sceneDescription: 'Les effets passifs concernent tous les alliés ou tous les ennemis, selon la carte. Les valeurs affichées correspondent au niveau maximal de chaque rang.', enemyDefenseReduction: 'Réduction de la défense ennemie', enemyHpReduction: 'Réduction des PV max de l’ennemi', ownedTotals: 'Total des buffs possédés', sourcesOwned: '{{owned}}/{{total}} sources cochées.', showTotals: 'Afficher les totaux par catégorie', byCategory: 'Par catégorie — cliquez pour développer', noCards: 'Aucune carte ne correspond à ce filtre.', tapCategory: 'Sélectionnez une catégorie ci-dessus pour afficher ses buffs CW', buffsOwned: '{{owned}}/{{total}} buffs de cartes scène possédés', ownershipFilter: 'Filtre de possession des buffs de cartes scène', guardNote: 'Ne se cumule pas — seule la valeur la plus élevée s’applique', totalStackable: 'Total des buffs cumulables pour {{count}} généraux', noBuffFor: 'Aucun buff « {{stat}} » pour {{key}}', woggTitle: 'Voie du Grand Général', woggDescription: 'Ces buffs se débloquent à partir de la page 2 de la Voie du Grand Général.', siegeWeapons: 'Engins de siège', teamSummary: 'Récapitulatif des buffs d’équipe', includeCombat: 'Inclure les compétences de combat', includeCombatTitle: 'Compter également les buffs et débuffs des compétences de combat (les compétences de stratégie ainsi que les compétences de Leader ou de Stratège sélectionnées sont déjà incluses)', attackingFormation: 'Formation d’attaque', defendingFormation: 'Formation de défense',
    },
    castlePoints: {
      tool: 'Outil de Conquête d’Alliance', title: 'Points de château', mode: 'Mode de Conquête d’Alliance', pointSummary: 'Barème et récapitulatif actuel', large: 'Grand château', medium: 'Château moyen', small: 'Petit château', largeShort: 'G', mediumShort: 'M', smallShort: 'P', castle: 'château', alliance: 'Alliance', today: 'Aujourd’hui', currentTotal: 'Total actuel', projected: 'Projection', board: 'Tableau des alliances', reset: 'Réinitialiser', addAlliance: 'Ajouter une alliance', add: 'Ajouter', ranking: 'Classement prévu', pointsToday: '{{count}} points aujourd’hui', mine: 'Mon alliance', remove: 'Retirer', allianceName: 'Nom de l’alliance', currentPoints: 'Points cumulés actuels', bottomTwo: 'Deux derniers', tieNote: 'Les alliances au même total prévu sont ex æquo ; l’ordre des lignes ne les départage pas.', projectedFirst: '1re place prévue', projectedTiedFirst: '1re place ex æquo prévue', leading: 'Votre alliance est en tête de ce tableau.', tiedLeading: 'Votre alliance partage la tête de ce tableau.', behindFirst: '{{count}} pts de retard sur la 1re place', roughly: 'Environ {{count}}.', allianceCount: '{{count}} alliances', castleCount: '{{count}} châteaux', largeCastleCount: '{{count}} grands châteaux', mediumCastleCount: '{{count}} châteaux moyens', smallCastleCount: '{{count}} petits châteaux', zeroPoints: '0 point', versionOne: 'Guerre normale (1.0)', versionTwo: 'Guerre de sélection (2.0)', rankLabel: '#{{rank}}',
    },
  },
  shareOutput: {
    sceneCardSkill: 'Compétence de carte CW6', sideSkills: 'Compétences — {{side}}', duration: 'Durée', enemyDebuffOn: 'Débuff ennemi sur', skillCard: 'Fiche de compétences RanHQ', generatedFor: 'Pour le partage sur Discord', partyBuilder: 'Créateur d’équipe RanHQ', builderNote: 'Compétences activées reprises de l’équipe en cours', teamSheet: 'Fiche de compétences d’équipe pour Discord', teamSkills: 'Compétences d’équipe RanHQ', noEffects: 'Aucun effet traduit pour le moment.', noSkillsSelected: 'Aucune compétence sélectionnée', effect: 'Effet', skill: 'Compétence', star6: '6 étoiles', star6Compact: 'CW6', unnamedSkill: 'Compétence sans nom', noGenerals: 'Aucun général sélectionné', teamBuffSummary: 'Récapitulatif des buffs d’équipe RanHQ', withCombat: 'Effets des compétences de stratégie et de combat inclus.', strategyOnly: 'Compétences de stratégie uniquement.', truncated: '… Contenu abrégé pour Discord.', fullDetails: 'Détails complets', slotNotSelected: 'Non sélectionnée', slotNoSceneCardSkill: 'Pas de compétence de carte CW6', slotNoRoleSkill: 'Pas de compétence de Leader ou de Stratège',
  },
  footer: { madeBy: 'Réalisé par', specialThanks: 'Remerciements', joinDiscord: 'Rejoindre le Discord', unofficial: 'Site de fans non officiel — sans but commercial.' },
  battle: { attackWins: 'Victoire de l’équipe d’attaque', defendWins: 'Victoire de l’équipe de défense', byPoints: '(aux points)', turn: 'Tour {{count}}', attackingSide: 'Attaque', defendingSide: 'Défense', totalDamage: 'Dégâts totaux infligés', killLog: 'Journal des éliminations', resimulate: 'Relancer la simulation', varyNote: 'Les résultats peuvent varier à chaque lancement', ko: 'K.O.' },
  versus: 'VS', altStar6Skill: 'Compétence 6★', altSceneCardArt: 'Illustration de carte scène', count: 'Nombre',
  progressCopied: 'Sauvegarde de progression copiée.',
  noRelevantBuffs: 'Aucun buff pertinent',
  copyShareText: 'Copiez ce texte de partage RanHQ :',
  copyProgress: 'Copiez votre sauvegarde de progression RanHQ :',
  pasteProgress: 'Collez votre sauvegarde de progression RanHQ :',
  progressImported: 'Progression importée.',
  progressImportFailed: 'Cette sauvegarde de progression n’a pas pu être lue.',
  clearProgressConfirm: 'Effacer les cartes CW6★ possédées et la progression du suivi des buffs sur ce navigateur ? Les équipes du créateur d’équipe ne sont pas touchées.',
}
fr.buffs = fr.teamCost.buffs
fr.castlePoints = fr.teamCost.castlePoints
// French CLDR puts 0 and 1 in the `one` category, so "0 général" and
// "1 général" both take the singular while everything above takes the plural.
fr.generalCount_one = '{{count}} général'
fr.selectedGenerals_one = '{{count}} général sélectionné'
fr.buffs.totalStackable_one = 'Total des buffs cumulables pour {{count}} général'
fr.castlePoints.allianceCount_one = '{{count}} alliance'
fr.castlePoints.castleCount_one = '{{count}} château'
fr.castlePoints.largeCastleCount_one = '{{count}} grand château'
fr.castlePoints.mediumCastleCount_one = '{{count}} château moyen'
fr.castlePoints.smallCastleCount_one = '{{count}} petit château'
fr.castlePoints.pointsToday_one = '{{count}} point aujourd’hui'
fr.castlePoints.behindFirst_one = '{{count}} pt de retard sur la 1re place'


// Terrain-buff detail panel on /buffs. The category chips were already
// localized; the panel header still read its name, description and type
// label straight out of the English TERRAIN_BUFFS table.
en.buffs.terrainDamageDealt = 'Increases resistance to damage dealt reduction from {{terrain}} terrain.'
en.buffs.terrainDamageTaken = 'Increases resistance to damage taken increase from {{terrain}} terrain.'
en.buffs.terrainStartingHp = 'Reduces the unit damage effect from {{terrain}} terrain.'
ja.buffs.terrainDamageDealt = '「{{terrain}}」で与ダメージが減少する効果への耐性を上げます。'
ja.buffs.terrainDamageTaken = '「{{terrain}}」で被ダメージが増加する効果への耐性を上げます。'
ja.buffs.terrainStartingHp = '「{{terrain}}」地形による戦闘開始時の体力減少を軽減します。'
ar.buffs.terrainDamageDealt = 'تزيد المقاومة لتقليل الضرر المُلحق الناتج عن تضاريس {{terrain}}.'
ar.buffs.terrainDamageTaken = 'تزيد المقاومة لارتفاع الضرر المتلقى الناتج عن تضاريس {{terrain}}.'
ar.buffs.terrainStartingHp = 'تقلل فقدان الصحة عند البدء الناتج عن تضاريس {{terrain}}.'
fr.buffs.terrainDamageDealt = 'Augmente la résistance à la réduction des dégâts infligés sur le terrain {{terrain}}.'
fr.buffs.terrainDamageTaken = 'Augmente la résistance à l’augmentation des dégâts subis sur le terrain {{terrain}}.'
fr.buffs.terrainStartingHp = 'Réduit la perte de PV subie au départ sur le terrain {{terrain}}.'

Object.assign(en, {
  routeErrorTitle: 'This page could not load',
  routeErrorOffline: 'You appear to be offline',
  routeErrorNetwork: 'A required page file could not be downloaded. Check your connection, then reload to try again.',
  routeErrorRender: 'An unexpected error interrupted this page. You can reload or return home.',
  routeErrorSaved: 'Your saved teams and progress are still in this browser.',
  routeErrorReload: 'Reload page',
  routeErrorHome: 'Return home',
  progressImportFailed: 'Unsupported progress backup. Use a RanHQ version 1 export with all four progress groups. Your saved progress has not changed.',
  progressStorageFailed: 'Progress could not be saved. Your current progress has not changed. Check browser storage and try again.',
  progressImportSummary: 'Replaced progress with {{cw6}} CW6 cards, {{scene}} buff cards and {{buffs}} buff sources. The previous progress can be restored.',
  restoreProgress: 'Restore previous progress',
  restoreProgressConfirm: 'Replace current progress with the snapshot saved before the last import? Your current progress will be kept as the next snapshot.',
})
Object.assign(ja, {
  routeErrorTitle: 'ページを読み込めませんでした',
  routeErrorOffline: 'インターネットに接続されていないようです',
  routeErrorNetwork: 'ページに必要なファイルをダウンロードできませんでした。接続を確認してから、再読み込みしてください。',
  routeErrorRender: '予期しないエラーでページの表示が中断されました。再読み込みするか、ホームに戻ってください。',
  routeErrorSaved: '保存済みの編成と進行状況は、このブラウザに残っています。',
  routeErrorReload: '再読み込み',
  routeErrorHome: 'ホームへ戻る',
  progressImportFailed: 'バックアップを読み込めませんでした。RanHQの「書き出し」で保存したファイルを選び直してください。',
  progressStorageFailed: '進行状況を保存できませんでした。現在の進行状況は変更されていません。ブラウザの保存設定を確認して、もう一度お試しください。',
  progressImportSummary: 'バックアップの内容で所持状況を置き換えました（争覇★6追想カード{{cw6}}枚、バフ付き追想カード{{scene}}枚、バフ獲得元{{buffs}}件）。以前の進行状況に戻すこともできます。',
  restoreProgress: '以前の進行状況に戻す',
  restoreProgressConfirm: '前回の読み込み前に保存した進行状況に戻しますか？現在の進行状況は次の復元用データとして保存されます。',
})
Object.assign(ar, {
  routeErrorTitle: 'تعذر تحميل هذه الصفحة',
  routeErrorOffline: 'يبدو أنك غير متصل بالإنترنت',
  routeErrorNetwork: 'تعذر تنزيل ملف تحتاجه الصفحة. تحقق من اتصالك، ثم أعد تحميل الصفحة للمحاولة مجددًا.',
  routeErrorRender: 'حدث خطأ غير متوقع أثناء عرض الصفحة. يمكنك إعادة تحميلها أو العودة إلى الرئيسية.',
  routeErrorSaved: 'لا تزال فرقك وتقدمك المحفوظان موجودين في هذا المتصفح.',
  routeErrorReload: 'إعادة تحميل الصفحة',
  routeErrorHome: 'العودة إلى الرئيسية',
  progressImportFailed: 'صيغة النسخة الاحتياطية غير مدعومة. استخدم نسخة مصدّرة من RanHQ بالإصدار 1 تتضمن مجموعات التقدم الأربع. لم يتغير تقدمك المحفوظ.',
  progressStorageFailed: 'تعذر حفظ التقدم. لم يتغير تقدمك الحالي. تحقق من إعدادات التخزين في المتصفح وحاول مرة أخرى.',
  progressImportSummary: 'استُبدل التقدم بـ {{cw6}} من بطاقات CW6 و{{scene}} من بطاقات التعزيز و{{buffs}} من مصادر التعزيز. يمكنك استعادة التقدم السابق.',
  restoreProgress: 'استعادة التقدم السابق',
  restoreProgressConfirm: 'هل تريد استعادة التقدم المحفوظ قبل آخر استيراد؟ سيُحفظ تقدمك الحالي كنسخة الاستعادة التالية.',
})
Object.assign(fr, {
  routeErrorTitle: 'Impossible de charger cette page',
  routeErrorOffline: 'Vous semblez être hors ligne',
  routeErrorNetwork: 'Un fichier nécessaire à la page n’a pas pu être téléchargé. Vérifiez votre connexion, puis rechargez la page.',
  routeErrorRender: 'Une erreur inattendue a interrompu l’affichage de cette page. Vous pouvez la recharger ou revenir à l’accueil.',
  routeErrorSaved: 'Vos équipes et votre progression enregistrées sont toujours présentes dans ce navigateur.',
  routeErrorReload: 'Recharger la page',
  routeErrorHome: 'Retour à l’accueil',
  progressImportFailed: 'Format de sauvegarde non pris en charge. Utilisez une sauvegarde RanHQ de version 1 contenant les quatre groupes de progression. Votre progression enregistrée n’a pas changé.',
  progressStorageFailed: 'Impossible d’enregistrer la progression. Votre progression actuelle n’a pas changé. Vérifiez le stockage du navigateur et réessayez.',
  progressImportSummary: 'Progression remplacée par {{cw6}} cartes CW6, {{scene}} cartes de bonus et {{buffs}} sources de bonus. Vous pouvez restaurer la progression précédente.',
  restoreProgress: 'Restaurer la progression précédente',
  restoreProgressConfirm: 'Remplacer la progression actuelle par celle enregistrée avant le dernier import ? Votre progression actuelle sera conservée pour la prochaine restauration.',
})

Object.assign(en.teamCost, {
  skillCompleted: '{{name}}: Skill {{number}} completed',
  removeGeneral: 'Remove {{name}}',
  changeGeneral: 'Change {{name}}',
})
Object.assign(ja.teamCost, {
  skillCompleted: '{{name}}：スキル{{number}}の解放状況',
  removeGeneral: '{{name}}を外す',
  changeGeneral: '{{name}}を変更',
})
Object.assign(ar.teamCost, {
  skillCompleted: '{{name}}: اكتملت المهارة {{number}}',
  removeGeneral: 'إزالة {{name}}',
  changeGeneral: 'تغيير {{name}}',
})
Object.assign(fr.teamCost, {
  skillCompleted: '{{name}} : compétence {{number}} débloquée',
  removeGeneral: 'Retirer {{name}}',
  changeGeneral: 'Changer {{name}}',
})

en.skipToContent = 'Skip to main content'
ja.skipToContent = '本文へ移動'
ar.skipToContent = 'انتقل إلى المحتوى الرئيسي'
fr.skipToContent = 'Aller au contenu principal'

en.buffs.summaryConditions = 'Calculated from selected formations and skills. Survival-dependent effects assume the required generals remain alive; battle-state effects are listed separately.'
en.buffs.potential = 'Potential'
en.buffs.unsupported = 'Unsupported'
en.buffs.conditionalOmitted = 'conditional effects omitted from totals'
en.buffs.unsupportedOmitted = 'unsupported effects omitted from totals'
en.buffs.conditionalOmittedCount = 'Conditional effects omitted from totals because their value depends on battle state: {{count}}'
en.buffs.unsupportedOmittedCount = 'Effects omitted because RanHQ cannot safely interpret their condition: {{count}}'
ja.buffs.summaryConditions = '選択した編成とスキルから計算します。生存が条件となる効果は、必要な武将が生存し続ける前提です。戦闘中の状況によって変わる効果は別に表示します。'
ja.buffs.potential = '条件付き'
ja.buffs.unsupported = '未対応'
ja.buffs.conditionalOmitted = '戦闘条件により合計から除外した効果'
ja.buffs.unsupportedOmitted = '未対応のため合計から除外した効果'
ja.buffs.conditionalOmittedCount = '戦闘中の状態で値が変わるため合計から除外：{{count}}件'
ja.buffs.unsupportedOmittedCount = '発動条件を判定できないため合計から除外：{{count}}件'
ar.buffs.summaryConditions = 'تُحسب القيم من التشكيلتين والمهارات المختارة. تفترض تأثيرات البقاء استمرار حياة الجنرالات المطلوبة؛ وتُعرض شروط المعركة منفصلة.'
ar.buffs.potential = 'محتمل'
ar.buffs.unsupported = 'غير مدعوم'
ar.buffs.conditionalOmitted = 'تأثيرات مشروطة مستبعدة من المجاميع'
ar.buffs.unsupportedOmitted = 'تأثيرات غير مدعومة مستبعدة من المجاميع'
ar.buffs.conditionalOmittedCount = 'تأثيرات مستبعدة لأن قيمتها تعتمد على حالة المعركة: {{count}}'
ar.buffs.unsupportedOmittedCount = 'تأثيرات مستبعدة لأن RanHQ لا يستطيع تفسير شرطها بأمان: {{count}}'
fr.buffs.summaryConditions = 'Calculé à partir des formations et compétences choisies. Les effets liés à la survie supposent que les généraux requis restent en vie ; les conditions de combat sont affichées séparément.'
fr.buffs.potential = 'Potentiel'
fr.buffs.unsupported = 'Non pris en charge'
fr.buffs.conditionalOmitted = 'effets conditionnels omis des totaux'
fr.buffs.unsupportedOmitted = 'effets non pris en charge omis des totaux'
fr.buffs.conditionalOmittedCount = 'Effets omis car leur valeur dépend de l’état du combat : {{count}}'
fr.buffs.unsupportedOmittedCount = 'Effets omis car RanHQ ne peut pas interpréter leur condition avec certitude : {{count}}'

Object.assign(en.buffs,{
  summaryConditions:'Calculated from selected formations and skills. Survival-dependent effects assume the required generals remain alive; battle-state effects are listed separately.',summaryCalculatedOnly:'Shows only buffs calculated from the selected formations and skills.',
  calculatedFromFormation:'Calculated from this formation',conditionalEffects:'Conditional effects',notCalculated:'Not calculated',
  selectOpponent:'Select an opposing formation to evaluate this effect.',opponentNotSelected:'Opponent not selected — some matchup effects will be included after you select an opposing formation.',formationMatched:'Formation requirement matched.',
  survivalCaveat:'Assumes the required generals remain alive.',upperBoundMeaning:'Maximum, not a fixed bonus.',
  chanceMeaning:'Chance or application rate; not an additive stat bonus.',perCounterMeaning:'Scales with a battle counter; actual value is unknown.',
  upToValue:'Up to {{value}}%',perCounterValue:'+{{value}}% per event (cap {{cap}}%)',chanceValue:'{{value}}% chance',
  conditionalOmitted:'conditional effects listed separately',unsupportedOmitted:'effects not calculated',
})
Object.assign(ja.buffs,{
  summaryConditions:'選択した編成とスキルから計算します。生存が条件となる効果は、必要な武将が生存し続ける前提です。戦闘中の状況によって変わる効果は別に表示します。',summaryCalculatedOnly:'選択中の編成とスキルから計算できる強化効果のみを表示します。',
  calculatedFromFormation:'この編成から計算',conditionalEffects:'戦闘中の条件付き効果',notCalculated:'計算対象外',
  selectOpponent:'効果を計算するには相手の編成を選択してください。',opponentNotSelected:'相手の編成が未選択です。相手の編成を選ぶと、相手によって変わる一部の効果が計算に反映されます。',formationMatched:'編成条件を満たしています。',
  survivalCaveat:'必要な武将が生存し続ける前提です。',upperBoundMeaning:'効果の上限値です。常にこの値が加算されるわけではありません。',
  chanceMeaning:'発動確率や付与率を示します。ステータスに加算される値ではありません。',perCounterMeaning:'戦闘中の行動などの回数で変わるため、実際の効果量は確定していません。',
  upToValue:'最大{{value}}%',perCounterValue:'1回につき+{{value}}%（上限{{cap}}%）',chanceValue:'発動率{{value}}%',
  conditionalOmitted:'条件付き効果は別に記載',unsupportedOmitted:'計算対象外の効果',
})
Object.assign(ar.buffs,{
  summaryConditions:'تُحسب القيم من التشكيلتين والمهارات المختارة. تفترض تأثيرات البقاء استمرار حياة الجنرالات المطلوبة؛ وتُعرض شروط المعركة منفصلة.',summaryCalculatedOnly:'يعرض فقط التعزيزات المحسوبة من التشكيلات والمهارات المحددة.',
  calculatedFromFormation:'المحسوب من هذا التشكيل',conditionalEffects:'تأثيرات مشروطة',notCalculated:'غير محسوب',
  selectOpponent:'اختر تشكيلة الخصم لتقييم هذا التأثير.',opponentNotSelected:'لم تُحدّد تشكيلة الخصم — ستُضاف بعض تأثيرات المواجهة بعد اختيارها.',formationMatched:'شرط التشكيلة متحقق.',
  survivalCaveat:'يفترض بقاء الجنرالات المطلوبين أحياء.',upperBoundMeaning:'هذه قيمة قصوى وليست زيادة ثابتة.',
  chanceMeaning:'احتمال تطبيق، وليس زيادة خصائص قابلة للجمع.',perCounterMeaning:'يتغير بعدد أحداث المعركة؛ القيمة الفعلية غير معروفة.',
  upToValue:'حتى {{value}}%',perCounterValue:'+{{value}}% لكل حدث (الحد {{cap}}%)',chanceValue:'احتمال {{value}}%',
  conditionalOmitted:'التأثيرات المشروطة مذكورة منفصلة',unsupportedOmitted:'تأثيرات غير محسوبة',
})
Object.assign(fr.buffs,{
  summaryConditions:'Calculé à partir des formations et compétences choisies. Les effets liés à la survie supposent que les généraux requis restent en vie ; les conditions de combat sont affichées séparément.',summaryCalculatedOnly:'Affiche uniquement les bonus calculés à partir des formations et compétences sélectionnées.',
  calculatedFromFormation:'Calculé pour cette formation',conditionalEffects:'Effets conditionnels',notCalculated:'Non calculé',
  selectOpponent:'Choisissez une formation adverse pour évaluer cet effet.',opponentNotSelected:'Aucune formation adverse sélectionnée — certains effets de confrontation seront pris en compte après votre sélection.',formationMatched:'Condition de formation remplie.',
  survivalCaveat:'Suppose que les généraux requis restent en vie.',upperBoundMeaning:'Valeur maximale, pas un bonus fixe.',
  chanceMeaning:'Probabilité d’application, pas un bonus de statistique cumulable.',perCounterMeaning:'Varie selon un compteur de combat ; valeur réelle inconnue.',
  upToValue:"Jusqu’à {{value}} %",perCounterValue:'+{{value}} % par événement (plafond {{cap}} %)',chanceValue:'{{value}} % de chance',
  conditionalOmitted:'effets conditionnels détaillés séparément',unsupportedOmitted:'effets non calculés',
})
Object.assign(en.buffs,{dynamicMeaning:'Scales with battle state; the shown maximum is not a fixed bonus.',dynamicValue:'Up to {{value}}%, scales with battle state'})
Object.assign(ja.buffs,{dynamicMeaning:'戦闘中の状況によって変わります。表示された最大値が常に適用されるわけではありません。',dynamicValue:'最大{{value}}%（戦闘中の状況で変動）'})
Object.assign(ar.buffs,{dynamicMeaning:'يتغير مع حالة المعركة؛ الحد الأقصى المعروض ليس زيادة ثابتة.',dynamicValue:'حتى {{value}}% حسب حالة المعركة'})
Object.assign(fr.buffs,{dynamicMeaning:'Varie selon l’état du combat ; le maximum affiché n’est pas un bonus fixe.',dynamicValue:'Jusqu’à {{value}} %, selon l’état du combat'})
for(const locale of [en,ja,ar,fr]) locale.buffs.calculatedFromFormation=locale.builder.calculated
Object.assign(en.buffs,{allSkillEffects:'All selected skill effects',effectReferenceHelp:'Review damage, healing, status applications and conditional effects here. Only the calculated bonuses above contribute to the totals.'})
Object.assign(ja.buffs,{allSkillEffects:'選択中のスキル効果一覧',effectReferenceHelp:'ダメージ、体力回復、状態付与、条件付き効果を確認できます。上の合計値には、編成から計算できる強化・弱体化効果のみを含みます。'})
Object.assign(ar.buffs,{allSkillEffects:'كل تأثيرات المهارات المختارة',effectReferenceHelp:'راجع هنا الضرر والشفاء وتطبيق الحالات والتأثيرات المشروطة. لا تدخل في الإجماليات سوى التعزيزات والتخفيضات المحسوبة أعلاه.'})
Object.assign(fr.buffs,{allSkillEffects:'Tous les effets des compétences sélectionnées',effectReferenceHelp:'Consultez ici les dégâts, soins, applications d’états et effets conditionnels. Seuls les bonus et malus calculés ci-dessus entrent dans les totaux.'})
en.builder.roleLimit='One Leader and one Strategist per formation. Selecting another general switches that role.'
ja.builder.roleLimit='総大将・軍師は各編成に1名ずつ設定できます。同じ役割の別の武将を選ぶと切り替わります。'
ar.builder.roleLimit='لكل تشكيلة قائد واحد واستراتيجي واحد. اختيار جنرال آخر للدور نفسه ينقل الدور إليه.'
fr.builder.roleLimit='Un seul Leader et un seul Stratège par formation. Choisir un autre général pour le même rôle le remplace.'
en.buffs.inflictionBonusHelp='Status application rates show the increase from selected skills, not the final chance against an opponent.'
ja.buffs.inflictionBonusHelp='状態付与確率の数値は、選択中のスキルによる上昇分です。相手への最終的な付与確率を示すものではありません。'
ar.buffs.inflictionBonusHelp='نسب تطبيق الحالات المعروضة هي الزيادة من المهارات المختارة، وليست الاحتمال النهائي ضد الخصم.'
fr.buffs.inflictionBonusHelp='Les taux d’application d’états indiquent l’augmentation apportée par les compétences choisies, et non la probabilité finale contre un adversaire.'

en.browserStorage = 'Browser storage'
en.stats.autoSave = 'Saves automatically'
ja.browserStorage = 'ブラウザに自動保存'
ja.stats.autoSave = '自動保存'
ar.saveFailedBrowser = 'لم يتم الحفظ — مساحة تخزين المتصفح غير متاحة'
ar.stats.saveFailed = 'لم يتم الحفظ — مساحة تخزين المتصفح غير متاحة'
ar.browserStorage = 'تخزين المتصفح'
ar.stats.autoSave = 'حفظ تلقائي'
fr.saveFailedBrowser = 'Non enregistré — le stockage du navigateur est indisponible'
fr.stats.saveFailed = 'Non enregistré — le stockage du navigateur est indisponible'
fr.browserStorage = 'Stockage du navigateur'
fr.stats.autoSave = 'Enregistrement automatique'

Object.assign(en.archive, {
  pageTitle: 'Kingdom Ran Generals and Castle War Skills',
  directoryTitle: 'All generals by faction',
  directoryDescription: 'Open any general profile, including records without banner art.',
})
Object.assign(ja.archive, {
  pageTitle: 'キングダム乱（キンラン）武将・争覇スキル一覧',
  directoryTitle: '勢力別・全武将一覧',
  directoryDescription: '勢力別に武将を探せます。画像未掲載の武将もここから確認できます。',
})
Object.assign(ar.archive, {
  pageTitle: 'جنرالات Kingdom Ran ومهارات حرب القلاع',
  directoryTitle: 'جميع الجنرالات حسب الفصيل',
  directoryDescription: 'افتح ملف أي جنرال، بما في ذلك السجلات التي لا تعرض صورة بعد.',
})
Object.assign(fr.archive, {
  pageTitle: 'Généraux et compétences de Kingdom Ran',
  directoryTitle: 'Tous les généraux par faction',
  directoryDescription: 'Ouvrez chaque fiche, y compris celles sans illustration de bannière.',
})
ja.home.heroDescription = 'キングダム乱（キンラン）の同盟争覇戦に役立つ武将・争覇スキルの検索、編成作成、バフ確認、ステータス計算ができます。'

en.buffs.normalSkill = 'Normal skill'
en.buffs.uraSkill = 'Ura skill'
ja.buffs.normalSkill = '表スキル'
ja.buffs.uraSkill = '裏スキル'
ar.buffs.normalSkill = 'مهارة أساسية'
ar.buffs.uraSkill = 'مهارة خلفية'
fr.buffs.normalSkill = 'Compétence normale'
fr.buffs.uraSkill = 'Compétence Ura'

// Archive profile navigation, CW6 card search and Builder side swap.
Object.assign(en.archive, { addToBuilder: 'Add to Party Builder', previousGeneral: 'Previous general', nextGeneral: 'Next general', searchCards: 'Search cards or owners' })
Object.assign(ja.archive, { addToBuilder: '編成作成に追加', previousGeneral: '前の武将', nextGeneral: '次の武将', searchCards: 'カード名・武将名で検索' })
Object.assign(ar.archive, { addToBuilder: 'إضافة إلى منشئ الفرق', previousGeneral: 'الجنرال السابق', nextGeneral: 'الجنرال التالي', searchCards: 'ابحث عن بطاقة أو مالكها' })
Object.assign(fr.archive, { addToBuilder: 'Ajouter au créateur d’équipe', previousGeneral: 'Général précédent', nextGeneral: 'Général suivant', searchCards: 'Rechercher une carte ou un détenteur' })
en.builder.swapSides = 'Swap Attacking and Defending'
ja.builder.swapSides = '侵攻側と駐屯側を入れ替え'
ar.builder.swapSides = 'تبديل الهجوم والدفاع'
fr.builder.swapSides = 'Inverser attaque et défense'

// UX improvement plan (2026-11-14): compact Battle Order, buff comparison
// grid, archive fact strip and filters, loading polish and small items.
en.ux = {
  sim: { expandAll: 'Expand all', collapseAll: 'Collapse all', jumpToTurn: 'Jump to turn' },
  filters: { noMatches: 'No generals match these filters.' },
  example: { load: 'Load example' },
  archive: { facts: 'General overview', passiveBuffs: 'Passive buffs this general gives', usedIn: 'Used in' },
}
ja.ux = {
  sim: { expandAll: 'すべて開く', collapseAll: 'すべて閉じる', jumpToTurn: 'ターンへ移動' },
  filters: { noMatches: '条件に一致する武将はいません。' },
  example: { load: '例を読み込む' },
  archive: { facts: '武将情報', passiveBuffs: 'この武将の常時バフ', usedIn: '採用編成' },
}
ar.ux = {
  sim: { expandAll: 'توسيع الكل', collapseAll: 'طي الكل', jumpToTurn: 'الانتقال إلى الجولة' },
  filters: { noMatches: 'لا توجد جنرالات تطابق هذه المرشحات.' },
  example: { load: 'تحميل مثال' },
  archive: { facts: 'معلومات الجنرال', passiveBuffs: 'التعزيزات الدائمة التي يمنحها هذا الجنرال', usedIn: 'ضمن التشكيلات' },
}
fr.ux = {
  sim: { expandAll: 'Tout déplier', collapseAll: 'Tout replier', jumpToTurn: 'Aller au tour' },
  filters: { noMatches: 'Aucun général ne correspond à ces filtres.' },
  example: { load: 'Charger un exemple' },
  archive: { facts: 'Fiche du général', passiveBuffs: 'Buffs passifs de ce général', usedIn: 'Utilisé dans' },
}

// Party Builder buff summary: phone list, strategy-only switch and Save image.
// Combat skills are counted by default; the switch narrows the totals.
Object.assign(en.buffs, {
  strategySkillsOnly: 'Strategy skills only',
  strategySkillsOnlyTitle: 'Leave out combat skills and count only Strategy plus selected Leader/Strategist skills',
  shareText: 'Share text',
  saveImage: 'Save image',
  saveAsImage: 'Save as image',
  saveImageChoose: 'Choose what goes in the picture.',
  saveImageHint: 'Opens your phone’s share menu, where you can save it to your photos.',
  attackingTeam: 'Attacking team',
  defendingTeam: 'Defending team',
  bothTeams: 'Both teams',
  bothTeamsNote: 'Attacking and defending, side by side',
  attackVsDefense: 'Attacking vs defending',
  allCount: 'All {{count}}',
  onEnemy: 'On the enemy',
  back: 'Back',
})
Object.assign(ja.buffs, {
  strategySkillsOnly: '軍略のみ',
  strategySkillsOnlyTitle: '戦技を除き、軍略と選択した争覇総大将・争覇軍師スキルのみを集計します',
  shareText: 'テキストで共有',
  saveImage: '画像を保存',
  saveAsImage: '画像として保存',
  saveImageChoose: '画像に入れる編成を選んでください。',
  saveImageHint: '共有メニューが開き、写真に保存できます。',
  attackingTeam: '侵攻編成',
  defendingTeam: '駐屯編成',
  bothTeams: '両方の編成',
  bothTeamsNote: '侵攻と駐屯を横並びで',
  attackVsDefense: '侵攻と駐屯',
  allCount: '{{count}}人全員',
  onEnemy: '敵への効果',
  back: '戻る',
})
Object.assign(ar.buffs, {
  strategySkillsOnly: 'مهارات الاستراتيجية فقط',
  strategySkillsOnlyTitle: 'استبعد المهارات القتالية واحتسب مهارات الاستراتيجية ومهارات القائد/الاستراتيجي المحددة فقط',
  shareText: 'مشاركة كنص',
  saveImage: 'حفظ كصورة',
  saveAsImage: 'حفظ الجدول كصورة',
  saveImageChoose: 'اختر ما تريد إظهاره في الصورة.',
  saveImageHint: 'تُفتح قائمة المشاركة في هاتفك، ومنها يمكنك حفظ الصورة في معرض الصور.',
  attackingTeam: 'فريق الهجوم',
  defendingTeam: 'فريق الدفاع',
  bothTeams: 'الفريقان معًا',
  bothTeamsNote: 'الهجوم والدفاع جنبًا إلى جنب',
  attackVsDefense: 'الهجوم ضد الدفاع',
  allCount: 'الكل ({{count}})',
  onEnemy: 'على العدو',
  back: 'رجوع',
})
Object.assign(fr.buffs, {
  strategySkillsOnly: 'Compétences de stratégie uniquement',
  strategySkillsOnlyTitle: 'Exclure les compétences de combat et ne compter que les compétences de stratégie et les compétences de Leader ou de Stratège sélectionnées',
  shareText: 'Partager le texte',
  saveImage: 'Enregistrer l’image',
  saveAsImage: 'Enregistrer en image',
  saveImageChoose: 'Choisissez ce qui apparaît sur l’image.',
  saveImageHint: 'Ouvre le menu de partage de votre téléphone pour l’enregistrer dans vos photos.',
  attackingTeam: 'Équipe d’attaque',
  defendingTeam: 'Équipe de défense',
  bothTeams: 'Les deux équipes',
  bothTeamsNote: 'Attaque et défense côte à côte',
  attackVsDefense: 'Attaque contre défense',
  allCount: 'Les {{count}}',
  onEnemy: 'Sur l’ennemi',
  back: 'Retour',
})

// Archive role and effect filters (2026-11-23). Effect labels use the same
// game vocabulary as each locale's skill renderer, so a chip reads exactly like
// the effect it finds. Japanese follows the in-game skill text (必中, 見切り,
// 回避率, 防御力貫通…); the role names are the formation roles 総大将/軍師.
Object.assign(en.archive, {
  roleFilter: 'Leader & Strategist',
  role: { Leader: 'Leader', Strategist: 'Strategist' },
  effectFilter: {
    button: 'Filter by effect',
    hint: 'Shows generals whose skills have every selected effect.',
    ally: 'On allies',
    enemy: 'On enemies',
    remove: 'Remove filter: {{name}}',
    showResults: 'Show results ({{count}})',
  },
  effects: {
    'sure-hit': 'Sure Hit', guard: 'Guard', nullify: 'Attack Nullification', reflect: 'Reflect', evasion: 'Evasion (Dodge Chance)',
    'less-targeted': 'Less Likely to be Targeted', provoke: 'Provoke', 'status-immunity': 'Status Effect Immunity',
    'status-resistance': 'Status Effect Resistance', 'hp-recovery': 'HP Recovery', 'morale-recovery': 'Morale Recovery',
    'def-penetration': 'DEF Penetration', critical: 'Critical', 'hit-rate': 'Hit Rate',
    poison: 'Poison', burn: 'Burn', paralysis: 'Paralysis', confusion: 'Confusion', betrayal: 'Betrayal',
    fear: 'Fear', illusion: 'Illusion', seal: 'Attack Seal', 'hp-seal': 'HP Seal',
    'atk-down': 'ATK Down', 'def-down': 'DEF Down', 'morale-down': 'Morale Down',
  },
})
Object.assign(ja.archive, {
  roleFilter: '総大将・軍師',
  role: { Leader: '総大将', Strategist: '軍師' },
  effectFilter: {
    button: '効果で絞り込み',
    hint: '選択した効果をすべて持つ武将を表示します。',
    ally: '味方への効果',
    enemy: '敵への効果',
    remove: '「{{name}}」の絞り込みを解除',
    showResults: '結果を表示（{{count}}）',
  },
  effects: {
    'sure-hit': '必中', guard: 'ガード効果', nullify: '攻撃無効', reflect: '反射効果', evasion: '見切り・回避率',
    'less-targeted': '狙われにくい', provoke: '挑発', 'status-immunity': '状態異常無効',
    'status-resistance': '状態異常耐性', 'hp-recovery': '体力回復', 'morale-recovery': '士気回復',
    'def-penetration': '防御力貫通', critical: 'クリティカル', 'hit-rate': '命中率',
    poison: '毒', burn: '火傷', paralysis: '麻痺', confusion: '錯乱', betrayal: '裏切り',
    fear: '恐怖', illusion: '幻影', seal: '封印', 'hp-seal': '体力回復無効',
    'atk-down': '攻撃力低下', 'def-down': '防御力低下', 'morale-down': '士気低下',
  },
})
Object.assign(ar.archive, {
  roleFilter: 'القائد والاستراتيجي',
  role: { Leader: 'القائد', Strategist: 'الاستراتيجي' },
  effectFilter: {
    button: 'التصفية حسب التأثير',
    hint: 'يعرض الجنرالات الذين تملك مهاراتهم كل التأثيرات المحددة.',
    ally: 'على الحلفاء',
    enemy: 'على العدو',
    remove: 'إزالة عامل التصفية: {{name}}',
    showResults: 'عرض النتائج ({{count}})',
  },
  effects: {
    'sure-hit': 'إصابة مؤكدة', guard: 'الصد', nullify: 'إبطال الهجوم', reflect: 'عكس الهجوم', evasion: 'التفادي',
    'less-targeted': 'أقل عرضة للاستهداف', provoke: 'الاستفزاز', 'status-immunity': 'مناعة ضد الحالات',
    'status-resistance': 'مقاومة الحالات', 'hp-recovery': 'استعادة الصحة', 'morale-recovery': 'استعادة المعنويات',
    'def-penetration': 'اختراق الدفاع', critical: 'الضربات الحرجة', 'hit-rate': 'معدل الإصابة',
    poison: 'السم', burn: 'الحرق', paralysis: 'الشلل', confusion: 'الارتباك', betrayal: 'الخيانة',
    fear: 'الخوف', illusion: 'الوهم', seal: 'ختم الهجوم', 'hp-seal': 'ختم استعادة الصحة',
    'atk-down': 'خفض الهجوم', 'def-down': 'خفض الدفاع', 'morale-down': 'خفض المعنويات',
  },
})
Object.assign(fr.archive, {
  roleFilter: 'Leader et Stratège',
  role: { Leader: 'Leader', Strategist: 'Stratège' },
  effectFilter: {
    button: 'Filtrer par effet',
    hint: 'Affiche les généraux dont les compétences ont tous les effets choisis.',
    ally: 'Sur les alliés',
    enemy: 'Sur l’ennemi',
    remove: 'Retirer le filtre : {{name}}',
    showResults: 'Voir les résultats ({{count}})',
  },
  effects: {
    'sure-hit': 'Coup assuré', guard: 'Garde', nullify: 'Annulation d’attaque', reflect: 'Renvoi d’attaque', evasion: 'Esquive',
    'less-targeted': 'Ciblage réduit', provoke: 'Provocation', 'status-immunity': 'Immunité aux altérations d’état',
    'status-resistance': 'Résistance aux altérations d’état', 'hp-recovery': 'Soin des PV', 'morale-recovery': 'Regain de moral',
    'def-penetration': 'Pénétration de défense', critical: 'Coups critiques', 'hit-rate': 'Précision',
    poison: 'Poison', burn: 'Brûlure', paralysis: 'Paralysie', confusion: 'Confusion', betrayal: 'Trahison',
    fear: 'Peur', illusion: 'Illusion', seal: 'Sceau d’attaque', 'hp-seal': 'Sceau de soin',
    'atk-down': 'Baisse d’attaque', 'def-down': 'Baisse de défense', 'morale-down': 'Baisse de moral',
  },
})

export const CATALOGS = { en, ja, ar, fr }
const resources = { en: { common: en }, ja: { common: ja }, ar: { common: ar }, fr: { common: fr } }
const supportedLngs = LOCALES.map((locale) => locale.code)
let initialized = false

export function initI18n(locale) {
  const code = locale?.code || DEFAULT_LOCALE.code
  if (initialized) {
    if (i18n.language !== code) i18n.changeLanguage(code)
    return i18n
  }
  initialized = true
  i18n.use(initReactI18next).init({ resources, lng: code, fallbackLng: DEFAULT_LOCALE.code, supportedLngs, defaultNS: 'common', ns: ['common'], load: 'currentOnly', initImmediate: false, interpolation: { escapeValue: false }, react: { useSuspense: false } })
  return i18n
}

export default i18n
export { i18n }
