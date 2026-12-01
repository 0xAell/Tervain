// Tervain verifies the shared Vale renderer, world save and fork-specific combat namespace.
import { mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

let ownedServer = null
let base = process.env.HOLLOWMERE_URL
if (!base) {
  const port = Number(process.env.RELIC_QA_PORT ?? 4181)
  base = `http://127.0.0.1:${port}`
  let serverLog = ''
  ownedServer = spawn(process.execPath, [
    resolve('node_modules/vite/bin/vite.js'),
    'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort',
  ], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] })
  ownedServer.stdout.on('data', (chunk) => { serverLog += String(chunk) })
  ownedServer.stderr.on('data', (chunk) => { serverLog += String(chunk) })
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if (ownedServer.exitCode !== null) throw new Error(`preview exited early (${ownedServer.exitCode})\n${serverLog}`)
    try {
      const response = await fetch(base)
      if (response.ok) break
    } catch {
      // Server is still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100))
  }
  try {
    const response = await fetch(base)
    if (!response.ok) throw new Error(`preview health returned ${response.status}`)
  } catch (error) {
    ownedServer.kill()
    throw new Error(`preview server timeout: ${error}\n${serverLog}`)
  }
}

let browser = null
const consoleErrors = []
const watchErrors = (target, label) => {
  target.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`[${label}] ${message.text()}`)
  })
  target.on('pageerror', (error) => consoleErrors.push(`[${label}] ${error.message}`))
}

try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME || undefined,
    args: ['--mute-audio'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  watchErrors(page, 'inventory')

  await page.goto(`${base}/?fixture=inventory&class=reaver&save=relic-qa&fresh=1&mute=1&nofps=1`, {
    waitUntil: 'networkidle',
  })
  await page.waitForFunction(() => window.__hm?.mode === 'inventory')

  const relicCount = await page.locator('.reliccard').count()
  if (relicCount !== 4) {
    throw new Error(`expected 4 relic cards including the Barrow Crown boss reward, saw ${relicCount}`)
  }
  const startingHp = await page.evaluate(() => window.__hm.sim.maxHp)

  await page.waitForFunction(() => document.activeElement?.dataset?.equip === 'barrow-heart')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__hm.sim.inventory.equipped.relic === 'barrow-heart')
  const equippedHp = await page.evaluate(() => window.__hm.sim.maxHp)
  if (equippedHp !== startingHp + 20) {
    throw new Error(`Barrow Heart should add 20 max HP (${startingHp} -> ${equippedHp})`)
  }

  const heartStored = await page.evaluate(() => JSON.parse(localStorage.getItem('tervain:0.2:save:relic-qa')))
  if (heartStored?.v !== 3 || heartStored?.equipped?.relic !== 'barrow-heart') {
    throw new Error(`v3 equipped save missing: ${JSON.stringify(heartStored)}`)
  }

  mkdirSync('shots', { recursive: true })
  await page.screenshot({ path: 'shots/relic-inventory.png', fullPage: true })

  await page.locator('[data-equip="barrow-crown"]').click()
  await page.waitForFunction(() => window.__hm.sim.inventory.equipped.relic === 'barrow-crown')
  const crownHp = await page.evaluate(() => window.__hm.sim.maxHp)
  if (crownHp !== startingHp + 8) {
    throw new Error(`Barrow Crown should add 8 max HP (${startingHp} -> ${crownHp})`)
  }
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tervain:0.2:save:relic-qa')))
  if (stored?.v !== 3 || stored?.equipped?.relic !== 'barrow-crown') {
    throw new Error(`Barrow Crown save missing: ${JSON.stringify(stored)}`)
  }

  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.__hm?.mode === 'play')
  await page.waitForFunction(() => {
    const view = window.__hmR?.debugWorld()
    return view?.relicKey === 'relic-barrow-crown' && view.heroDrawn && view.draws > 0
  })
  const crownVisual = await page.evaluate(() => window.__hmR.debugWorld())
  await page.screenshot({ path: 'shots/relic-barrow-crown.png', fullPage: true })
  await page.locator('#relic').waitFor()
  const visibleRelic = (await page.locator('#relic').textContent())?.trim()
  if (visibleRelic !== 'RELIC · BARROW CROWN') {
    throw new Error(`equipped relic feedback missing from HUD: ${JSON.stringify(visibleRelic)}`)
  }
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => window.__hm?.mode === 'inventory')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.__hm?.mode === 'play')

  await page.goto(`${base}/?save=relic-qa&mute=1&nofps=1`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__hm?.mode === 'title')
  await page.locator('#btn-continue').click()
  await page.waitForFunction(() =>
    window.__hm?.mode === 'play'
    && window.__hm.sim?.inventory.equipped.relic === 'barrow-crown'
    && window.__hm.sim?.maxHp === 118
    && window.__hmR?.debugWorld().relicKey === 'relic-barrow-crown'
  )
  const continuedRelic = await page.evaluate(() => window.__hm.sim.inventory.equipped.relic)

  // Reuse one page so that sequential fixtures release their terrain and water resources.
  const newJourneyPage = page
  await newJourneyPage.goto(`${base}/?save=new-journey-reset&fresh=1&mute=1&nofps=1`, {
    waitUntil: 'load',
  })
  await newJourneyPage.evaluate(() => {
    const oldJourney = JSON.stringify({
      v: 2,
      classId: 'vessel',
      souls: 777,
      level: 2,
      cleared: ['p1'],
      checkpoint: 'barrow-door',
      victory: false,
      inventory: ['mourning-edge'],
      equipped: { relic: 'mourning-edge' },
    })
    localStorage.setItem('tervain:0.2:save:new-journey-reset', oldJourney)
    localStorage.setItem('hollowmere:save:new-journey-reset', oldJourney)
  })
  await newJourneyPage.goto(`${base}/?save=new-journey-reset&mute=1&nofps=1`, {
    waitUntil: 'load',
  })
  await newJourneyPage.waitForFunction(() => window.__hm?.mode === 'title')
  await newJourneyPage.locator('#btn-continue').click()
  await newJourneyPage.waitForFunction(() => {
    const sim = window.__hm?.sim
    return window.__hm?.mode === 'play' && sim?.cls.id === 'vessel' && sim.souls === 777
      && sim.inventory.equipped.relic === 'mourning-edge'
      && sim.pockets.some((pocket) => pocket.id === 'p1' && pocket.state === 'cleared')
  })
  await newJourneyPage.keyboard.press('Tab')
  await newJourneyPage.locator('[data-weapon-kit="reaver"]').click()
  await newJourneyPage.waitForFunction(() => window.__hm.sim?.cls.id === 'reaver')
  await newJourneyPage.reload()
  await newJourneyPage.locator('#btn-continue').click()
  await newJourneyPage.waitForFunction(() => {
    const sim = window.__hm?.sim
    return window.__hm?.mode === 'play' && sim?.cls.id === 'reaver' && sim.souls === 777
      && sim.checkpoint === 'barrow-door' && sim.inventory.equipped.relic === 'mourning-edge'
  })
  await newJourneyPage.keyboard.press('Tab')
  await newJourneyPage.locator('[data-weapon-kit="vessel"]').click()
  await newJourneyPage.waitForFunction(() => window.__hm.sim?.cls.id === 'vessel')
  if (await newJourneyPage.evaluate(() => window.__hm.mode === 'inventory')) {
    await newJourneyPage.keyboard.press('Escape')
  }
  await newJourneyPage.keyboard.press('Escape')
  await newJourneyPage.locator('#btn-title').click()
  await newJourneyPage.locator('#btn-new').click()
  await newJourneyPage.waitForFunction(() => window.__hm?.mode === 'play' && window.__hm.sim?.cls.id === 'reaver')
  const resetSave = await newJourneyPage.evaluate(() =>
    JSON.parse(localStorage.getItem('tervain:0.2:save:new-journey-reset'))
  )
  const originalSouls = await newJourneyPage.evaluate(() =>
    JSON.parse(localStorage.getItem('hollowmere:save:new-journey-reset')).souls
  )
  if (originalSouls !== 777) throw new Error('New Journey overwrote the Hollowmere slot')
  if (
    resetSave?.v !== 3 || !resetSave.vale
    || resetSave?.classId !== 'reaver'
    || resetSave?.souls !== 0
    || resetSave?.level !== 0
    || resetSave?.cleared?.length !== 0
    || resetSave?.inventory?.length !== 0
    || resetSave?.equipped?.relic !== null
  ) {
    throw new Error(`new journey did not replace the previous save atomically: ${JSON.stringify(resetSave)}`)
  }
  await newJourneyPage.keyboard.press('Escape')
  await newJourneyPage.waitForFunction(() => window.__hm?.mode === 'pause')
  await newJourneyPage.locator('#btn-title').click()
  await newJourneyPage.waitForFunction(() => window.__hm?.mode === 'title')
  await newJourneyPage.locator('#btn-continue').click()
  await newJourneyPage.waitForFunction(() =>
    window.__hm?.mode === 'play'
    && window.__hm.sim?.cls.id === 'reaver'
    && window.__hm.sim?.souls === 0
    && window.__hm.sim?.inventory.owned.length === 0
  )
  const newJourneyReset = await newJourneyPage.evaluate(() => ({
    classId: window.__hm.sim.cls.id,
    souls: window.__hm.sim.souls,
    level: window.__hm.sim.level,
    inventory: [...window.__hm.sim.inventory.owned],
  }))

  const keyboardPage = page
  await keyboardPage.goto(`${base}/?save=keyboard-journey&fresh=1&mute=1&nofps=1`, {
    waitUntil: 'load',
  })
  await keyboardPage.waitForFunction(() => window.__hm?.mode === 'title')
  await keyboardPage.keyboard.press('Tab')
  await keyboardPage.waitForFunction(() => document.activeElement?.id === 'btn-new')
  await keyboardPage.keyboard.press('Enter')
  await keyboardPage.waitForFunction(() =>
    window.__hm?.mode === 'play' && window.__hm.sim?.cls.id === 'reaver' && window.__hmR.debugWorld().heroDrawn
  )
  await keyboardPage.screenshot({ path: 'shots/keyboard-journey-start.png', fullPage: true })
  const keyboardJourney = await keyboardPage.evaluate(() => window.__hm.sim.cls.id)
  await keyboardPage.keyboard.press('KeyF')
  const blockMotionHandle = await keyboardPage.waitForFunction(() => {
    const view = window.__hmR?.debugWorld()
    return window.__hm.sim?.parryCd > 0 && view?.heroDrawn && view.heroKey.endsWith('--sword-guard') ? view : null
  })
  const blockMotion = await blockMotionHandle.jsonValue()
  const keyboardParry = await keyboardPage.evaluate(() => ({
    key: document.querySelector('#skillF .key')?.textContent?.trim(),
    label: document.querySelector('#skillF span')?.textContent?.trim(),
    cooldown: window.__hm.sim.parryCd,
  }))
  keyboardParry.clip = blockMotion.heroKey
  if (keyboardParry.key !== 'F' || keyboardParry.label !== 'PARRY' || !keyboardParry.clip.endsWith('--sword-guard')) {
    throw new Error(`F parry HUD/input contract missing: ${JSON.stringify(keyboardParry)}`)
  }
  await keyboardPage.screenshot({ path: 'shots/parry-ready.png', fullPage: true })
  const movementStart = await keyboardPage.evaluate(() => ({
    x: window.__hm.sim.px,
    z: window.__hm.sim.pz,
  }))
  await keyboardPage.keyboard.down('KeyW')
  await keyboardPage.waitForFunction((start) => {
    const sim = window.__hm?.sim
    return sim && Math.hypot(sim.px - start.x, sim.pz - start.z) > 0.2
  }, movementStart)
  await keyboardPage.evaluate(() => window.dispatchEvent(new Event('blur')))
  await keyboardPage.waitForFunction(() =>
    window.__hm?.mode === 'pause'
    && document.querySelector('.panel[role="dialog"][aria-modal="true"]')
    && document.activeElement?.id === 'btn-resume'
  )
  const pausedAt = await keyboardPage.evaluate(() => ({
    x: window.__hm.sim.px,
    z: window.__hm.sim.pz,
    tick: window.__hm.sim.tick,
    music: window.__hmA.debugState().bed,
  }))
  await keyboardPage.screenshot({ path: 'shots/keyboard-focus-pause.png', fullPage: true })
  await keyboardPage.keyboard.press('Enter')
  await keyboardPage.waitForFunction(
    (paused) => window.__hm?.mode === 'play' && window.__hm.sim?.tick >= paused.tick + 10,
    pausedAt,
  )
  const resumedAt = await keyboardPage.evaluate(() => ({
    x: window.__hm.sim.px,
    z: window.__hm.sim.pz,
  }))
  await keyboardPage.keyboard.up('KeyW')
  const heldInputCleared = Math.hypot(resumedAt.x - pausedAt.x, resumedAt.z - pausedAt.z) < 0.02
  if (!heldInputCleared) {
    throw new Error(`held movement survived focus loss: ${JSON.stringify({ pausedAt, resumedAt })}`)
  }
  if (pausedAt.music !== 'off') {
    throw new Error(`focus pause should silence music, saw ${JSON.stringify(pausedAt.music)}`)
  }
  const focusPauseJourney = {
    heldInputCleared,
    pausedMusic: pausedAt.music,
    resumedWith: 'Enter',
    screenshot: 'shots/keyboard-focus-pause.png',
  }

  const fixtures = [
    ['title', '/?nofps=1&mute=1', 'title'],
    ['start', '/?class=reaver&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['p1', '/?class=reaver&fixture=p1&bot=1&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['p2', '/?class=vessel&fixture=p2&bot=1&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['boss', '/?class=reaver&fixture=boss&bot=1&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['bossrush', '/?class=reaver&fixture=bossrush&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['bossp2', '/?class=vessel&fixture=bossp2&bot=1&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['z2', '/?class=reaver&fixture=z2&mute=1&save=relic-fixture&fresh=1', 'play'],
    ['victory', '/?class=reaver&fixture=victory&mute=1&save=relic-fixture&fresh=1', 'victory'],
    ['death', '/?class=reaver&fixture=death&mute=1&save=relic-fixture&fresh=1', 'dead'],
  ]
  const fixtureModes = {}
  const fixtureFacts = {}
  const terminalKeyboardJourney = {}
  let perfectParry = null
  const fixturePage = page
  for (const [label, url, expectedMode] of fixtures) {
    console.log(`fixture: ${label}`)
    await fixturePage.goto(base + url, { waitUntil: 'load' })
    await fixturePage.waitForFunction((mode) => window.__hm?.mode === mode, expectedMode)
    await fixturePage.waitForFunction((fixture) => {
      const hm = window.__hm
      const sim = hm?.sim
      if (fixture === 'title') return hm?.mode === 'title' && sim === null
      if (!sim) return false
      if (fixture === 'start') {
        return sim.inventory.owned.length === 0
          && sim.pockets.every((pocket) => pocket.state === 'idle')
      }
      if (fixture === 'p1') {
        return sim.pockets.find((pocket) => pocket.id === 'p1')?.state === 'active'
          && sim.enemies.some((enemy) => enemy.pocket === 'p1')
      }
      if (fixture === 'p2') {
        return sim.pockets.find((pocket) => pocket.id === 'p1')?.state === 'cleared'
          && sim.inventory.owned.includes('mourning-edge')
          && sim.pockets.find((pocket) => pocket.id === 'p2')?.state === 'active'
          && sim.enemies.some((enemy) => enemy.pocket === 'p2')
      }
      if (fixture === 'boss' || fixture === 'bossrush') {
        return sim.bossState === 'active'
          && sim.inventory.owned.length === 2
          && sim.enemies.some((enemy) => enemy.kind === 'barrow')
          && (fixture !== 'bossrush' || sim.enemies.some((enemy) => enemy.kind === 'barrow' && enemy.attack === 'rush'))
      }
      if (fixture === 'bossp2') {
        return sim.bossState === 'active'
          && sim.phase2
          && sim.inventory.owned.length === 2
          && sim.enemies.some((enemy) => enemy.kind === 'barrow' && enemy.hp <= enemy.maxHp * 0.5)
      }
      if (fixture === 'z2') {
        return sim.bossState === 'dead'
          && sim.checkpoint === 'ossuary-gate'
          && sim.inventory.owned.includes('barrow-crown')
          && !sim.inventory.owned.includes('drowned-idol')
      }
      if (fixture === 'victory') {
        return sim.victory
          && sim.inventory.owned.length === 4
          && sim.inventory.owned.includes('barrow-crown')
      }
      if (fixture === 'death') return sim.dead
      return false
    }, label)
    fixtureModes[label] = await fixturePage.evaluate(() => window.__hm.mode)
    fixtureFacts[label] = await fixturePage.evaluate(() => {
      const sim = window.__hm.sim
      return sim ? {
        owned: [...sim.inventory.owned],
        pockets: sim.pockets.map((pocket) => `${pocket.id}:${pocket.state}`),
        enemies: sim.enemies.map((enemy) => `${enemy.kind}:${enemy.pocket ?? 'boss'}`),
        bossState: sim.bossState,
        bossAttack: sim.enemies.find((enemy) => enemy.kind === 'barrow')?.attack ?? null,
        phase2: sim.phase2,
        victory: sim.victory,
        dead: sim.dead,
      } : { title: true }
    })
    if (label === 'bossrush') {
      const parryHp = await fixturePage.evaluate(() => {
        const sim = window.__hm.sim
        const boss = sim.enemies.find((enemy) => enemy.kind === 'barrow')
        // Arrange contact within the east-bank arena from the fixture's current position.
        boss.x = sim.px; boss.z = sim.pz + 1
        sim.invulnT = 0; sim.parryT = -1; sim.parryCd = 0
        boss.state = 'windup'; boss.attack = 'rush'; boss.t = 0.58
        boss.lockX = 0; boss.lockZ = -1; boss.contactDone = false
        return sim.hp
      })
      await fixturePage.keyboard.press('KeyF')
      const successMotionHandle = await fixturePage.waitForFunction((hp) => {
        const sim = window.__hm?.sim
        const boss = sim?.enemies.find((enemy) => enemy.kind === 'barrow')
        const view = window.__hmR?.debugWorld()
        return sim?.hp === hp
          && boss?.state === 'recover'
          && view?.heroDrawn && view.perfectParry && view.effects > 0 && view.heroKey.endsWith('--sword-counter')
          && document.getElementById('zonebanner')?.textContent === 'PERFECT PARRY'
          ? {
              hp: sim.hp,
              bossState: boss.state,
              banner: document.getElementById('zonebanner')?.textContent,
              clip: view.heroKey, effects: view.effects,
            }
          : null
      }, parryHp)
      perfectParry = await successMotionHandle.jsonValue()
      await fixturePage.screenshot({ path: 'shots/parry-success.png', fullPage: true })
    }
    if (label === 'victory') {
      await fixturePage.waitForFunction(() =>
        document.querySelector('.panel[role="dialog"][aria-modal="true"]')
        && document.activeElement?.id === 'btn-explore'
      )
      await fixturePage.keyboard.press('Enter')
      await fixturePage.waitForFunction(() => window.__hm?.mode === 'play' && window.__hm.sim?.victory)
      await fixturePage.keyboard.press('Escape')
      await fixturePage.locator('#btn-title').click()
      await fixturePage.waitForFunction(() => window.__hm?.mode === 'title' && window.__hm.sim === null)
      terminalKeyboardJourney.victory = 'explore and return to title'
    }
    if (label === 'death') {
      await fixturePage.waitForFunction(() =>
        document.querySelector('.panel[role="dialog"][aria-modal="true"]')
        && document.activeElement?.id === 'btn-respawn'
      )
      await fixturePage.keyboard.press('Enter')
      await fixturePage.waitForFunction(() => window.__hm?.mode === 'play' && !window.__hm.sim?.dead)
      terminalKeyboardJourney.death = 'play'
    }
  }
  await fixturePage.close()

  if (consoleErrors.length) throw new Error(`browser console errors:\n${consoleErrors.join('\n')}`)
  console.log(JSON.stringify({
    relicCount,
    startingHp,
    equippedHp,
    crownHp,
    savedVersion: stored.v,
    equipped: stored.equipped.relic,
    visibleRelic,
    continuedRelic,
    crownVisual,
    crownScreenshot: 'shots/relic-barrow-crown.png',
    newJourneyReset,
    keyboardJourney,
    keyboardParry,
    keyboardParryScreenshot: 'shots/parry-ready.png',
    keyboardScreenshot: 'shots/keyboard-journey-start.png',
    focusPauseJourney,
    perfectParry,
    parryScreenshot: 'shots/parry-success.png',
    terminalKeyboardJourney,
    screenshot: 'shots/relic-inventory.png',
    fixtureModes,
    fixtureFacts,
    consoleErrors: 0,
  }, null, 2))
} finally {
  if (browser) await browser.close()
  ownedServer?.kill()
}
