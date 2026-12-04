import {test,expect,settle} from './fixtures.js'

// Card 42007 publicTime 1796374800 = 2026-12-04 09:00 UTC (12:00 Riyadh).
for(const width of [390,1440]){
  test(`Kouretsu CW6 stays gated and renders after its data date at ${width}`,async({page,path,locale})=>{
    await page.setViewportSize({width,height:844})
    await page.clock.setFixedTime(new Date(1796374740000))
    await page.goto(path('/archive/cw6-scene-cards'))
    await settle(page)
    await expect(page.locator('[data-detail-id="42007"]')).toHaveCount(0)
    await page.goto(path('/archive/characters/kouretsu'))
    await settle(page)
    await expect(page.locator('.detail-skills .t-star')).toHaveCount(0)
    await page.clock.setFixedTime(new Date(1796374800000))
    await page.goto(path('/archive/cw6-scene-cards?card=42007'))
    await settle(page)
    await expect(page.locator('.detail-panel')).toBeVisible()
    await expect(page.locator('.detail-panel')).toContainText(locale==='ja'?'出し惜しみ無し':'Holding Nothing Back')
    const art=page.locator('.detail-portrait')
    await expect.poll(()=>art.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true)
    if(locale!=='en') await expect(page.locator('.detail-skills')).not.toContainText(/Self and ally Renpa Army|HP Recovery Rate Up 30%/)
    if(locale==='en') await expect(page.locator('.detail-skills')).toContainText('HP Recovery Rate Up 30%')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  })
}
