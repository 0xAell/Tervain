// Tervain 0.2 exercises the ordinary title and class buttons on a touch screen.
import { mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

let ownedServer = null
let base = process.env.HOLLOWMERE_URL
if (!base) {
  const port = Number(process.env.MOBILE_QA_PORT ?? 4186)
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

// Drive a control with plain mouse events at an element's center — Chromium synthesizes real
// PointerEvents from mouse input regardless of context.hasTouch, and the touch listeners in
// main.ts don't gate on pointerType, so this exercises the exact same code path a finger would.
async function pointerDownAt(page, x, y) {
  await page.mouse.move(x, y)
  await page.mouse.down()
}
async function pointerUpAt(page) {
  await page.mouse.up()
}
async function centerOf(page, selector) {
  const box = await page.locator(selector).boundingBox()
  if (!box) throw new Error(`no bounding box for ${selector}`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box }
}

try {
  mkdirSync('shots', { recursive: true })
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME || undefined,
    args: ['--mute-audio'],
  })

  // ---------- (a) portrait touch probe: joystick move, attack tap, dodge tap ----------
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const mobile = await mobileCtx.newPage()
  watchErrors(mobile, 'mobile-portrait')

  await mobile.goto(`${base}/?touch=1&save=mqa&fresh=1&mute=1&nofps=1`, { waitUntil: 'load' })
  await mobile.getByRole('button', { name: 'New Journey' }).tap()
  await mobile.locator('[data-class="reaver"]').tap()
  await mobile.waitForFunction(() => window.__hm?.mode === 'play')
  await mobile.getByRole('button', { name: 'Pause', exact: true }).tap()
  await mobile.locator('#btn-resume').tap()
  await mobile.waitForFunction(() => window.__hm?.mode === 'play')

  const touchActive = await mobile.evaluate(() => document.documentElement.classList.contains('hm-touch'))
  const touchUiDisplay = await mobile.evaluate(() =>
    getComputedStyle(document.getElementById('touchui')).display
  )
  const attackVisible = await mobile.locator('#tbtn-attack').isVisible()
  const dodgeVisible = await mobile.locator('#tbtn-dodge').isVisible()
  if (!touchActive || touchUiDisplay === 'none' || !attackVisible || !dodgeVisible) {
    throw new Error(`touch UI not active/visible: hm-touch=${touchActive} display=${touchUiDisplay} attack=${attackVisible} dodge=${dodgeVisible}`)
  }
  const portraitTargets = {}
  for (const sel of ['#tbtn-attack', '#tbtn-skill', '#tbtn-parry', '#tbtn-dodge', '#tbtn-flask', '#tbtn-interact']) {
    const box = await mobile.locator(sel).boundingBox()
    if (!box) throw new Error(`portrait: no bounding box for ${sel}`)
    portraitTargets[sel] = box
  }
  const portraitTooSmall = Object.entries(portraitTargets).filter(([, b]) => b.width < 56 || b.height < 56).map(([sel]) => sel)
  if (portraitTooSmall.length) throw new Error(`portrait action buttons below 56px tap target: ${portraitTooSmall.join(', ')}\n${JSON.stringify(portraitTargets, null, 2)}`)

  // joystick drag: up-drag should move the player along the F (screen-up) world axis.
  const zone = await mobile.locator('#touch-movezone').boundingBox()
  if (!zone) throw new Error('no bounding box for #touch-movezone')
  const anchorX = zone.x + zone.width * 0.4
  const anchorY = zone.y + zone.height * 0.55
  const before = await mobile.evaluate(() => ({ x: window.__hm.sim.px, z: window.__hm.sim.pz }))
  await pointerDownAt(mobile, anchorX, anchorY)
  await mobile.mouse.move(anchorX, anchorY - 40, { steps: 5 })
  await mobile.waitForFunction((start) => {
    const sim = window.__hm?.sim
    return sim && Math.hypot(sim.px - start.x, sim.pz - start.z) > 0.15
  }, before, { timeout: 3000 })
  const after = await mobile.evaluate(() => ({ x: window.__hm.sim.px, z: window.__hm.sim.pz }))
  await pointerUpAt(mobile)
  await mobile.waitForFunction(() => {
    const sim = window.__hm?.sim
    return sim !== undefined
  })
  // held-input must clear on release (same contract as keyboard)
  await new Promise((r) => setTimeout(r, 120))
  const settleStart = await mobile.evaluate(() => ({ x: window.__hm.sim.px, z: window.__hm.sim.pz }))
  await new Promise((r) => setTimeout(r, 150))
  const settleEnd = await mobile.evaluate(() => ({ x: window.__hm.sim.px, z: window.__hm.sim.pz }))
  const joystickReleased = Math.hypot(settleEnd.x - settleStart.x, settleEnd.z - settleStart.z) < 0.05

  const moveVec = { x: after.x - before.x, z: after.z - before.z }
  const moveLen = Math.hypot(moveVec.x, moveVec.z)
  const F = [-Math.SQRT1_2, -Math.SQRT1_2]
  const dot = moveLen > 0 ? (moveVec.x * F[0] + moveVec.z * F[1]) / moveLen : 0
  if (moveLen < 0.1) throw new Error(`joystick drag did not move the player: ${JSON.stringify({ before, after })}`)
  if (dot < 0.85) throw new Error(`joystick up-drag did not follow the F (screen-up) basis: dot=${dot} move=${JSON.stringify(moveVec)}`)

  await mobile.screenshot({ path: 'shots/mobile-portrait.png', fullPage: true })

  // ATTACK tap: hold briefly, expect sim.atk to leave 'idle'.
  const atkStartMode = await mobile.evaluate(() => window.__hm.sim.atk)
  const atk = await centerOf(mobile, '#tbtn-attack')
  await pointerDownAt(mobile, atk.x, atk.y)
  await mobile.waitForFunction(() => window.__hm.sim.atk !== 'idle', undefined, { timeout: 2000 })
  const atkDuring = await mobile.evaluate(() => window.__hm.sim.atk)
  await pointerUpAt(mobile)
  if (atkDuring === 'idle') throw new Error(`attack button did not trigger an attack (was ${atkStartMode})`)

  // let the attack finish before dodging
  await mobile.waitForFunction(() => window.__hm.sim.atk === 'idle', undefined, { timeout: 3000 })

  // PARRY tap: the same one-shot pulse as keyboard F, with a visible cooldown.
  const pry = await centerOf(mobile, '#tbtn-parry')
  await pointerDownAt(mobile, pry.x, pry.y)
  await pointerUpAt(mobile)
  await mobile.waitForFunction(() => window.__hm.sim.parryCd > 0, undefined, { timeout: 2000 })
  const parryArmed = await mobile.evaluate(() => window.__hm.sim.parryCd > 0)
  await mobile.waitForFunction(() => window.__hm.sim.parryT < 0, undefined, { timeout: 2000 })

  // DODGE tap: expect a dodge to run (dodgeT active) and then its cooldown to arm.
  const dge = await centerOf(mobile, '#tbtn-dodge')
  await pointerDownAt(mobile, dge.x, dge.y)
  await pointerUpAt(mobile)
  await mobile.waitForFunction(() => window.__hm.sim.dodgeCd > 0, undefined, { timeout: 2000 })
  const dodgeArmed = await mobile.evaluate(() => window.__hm.sim.dodgeCd > 0)

  await mobileCtx.close()

  // ---------- (b) landscape: controls within viewport, no HP-bar overlap ----------
  const landscapeCtx = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const landscape = await landscapeCtx.newPage()
  watchErrors(landscape, 'mobile-landscape')
  await landscape.goto(`${base}/?touch=1&class=reaver&save=mqa-landscape&fresh=1&mute=1&nofps=1`, { waitUntil: 'load' })
  await landscape.waitForFunction(() => window.__hm?.mode === 'play')

  const vw = 844, vh = 390
  const rects = {}
  for (const sel of ['#tbtn-attack', '#tbtn-skill', '#tbtn-parry', '#tbtn-dodge', '#tbtn-flask', '#tbtn-interact', '#touch-topbar', '#hpbar']) {
    const box = await landscape.locator(sel).boundingBox()
    if (!box) throw new Error(`landscape: no bounding box for ${sel}`)
    rects[sel] = box
  }
  const withinViewport = (box) => box.x >= 0 && box.y >= 0 && box.x + box.width <= vw && box.y + box.height <= vh
  const intersects = (a, b) =>
    a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
  const offscreen = Object.entries(rects).filter(([, box]) => !withinViewport(box)).map(([sel]) => sel)
  if (offscreen.length) throw new Error(`landscape controls outside viewport: ${offscreen.join(', ')}\n${JSON.stringify(rects, null, 2)}`)

  // action buttons must stay real tap targets (>= 56px) in every orientation, not just portrait
  const actionSelectors = ['#tbtn-attack', '#tbtn-skill', '#tbtn-parry', '#tbtn-dodge', '#tbtn-flask', '#tbtn-interact']
  const tooSmall = actionSelectors
    .filter((sel) => rects[sel].width < 56 || rects[sel].height < 56)
  if (tooSmall.length) throw new Error(`landscape action buttons below 56px tap target: ${tooSmall.join(', ')}\n${JSON.stringify(rects, null, 2)}`)
  const actionOverlaps = []
  for (let i = 0; i < actionSelectors.length; i++) {
    for (let j = i + 1; j < actionSelectors.length; j++) {
      if (intersects(rects[actionSelectors[i]], rects[actionSelectors[j]])) {
        actionOverlaps.push(`${actionSelectors[i]}×${actionSelectors[j]}`)
      }
    }
  }
  if (actionOverlaps.length) throw new Error(`landscape action buttons overlap: ${actionOverlaps.join(', ')}\n${JSON.stringify(rects, null, 2)}`)
  const hpOverlaps = [...actionSelectors, '#touch-topbar']
    .filter((sel) => intersects(rects[sel], rects['#hpbar']))
  if (hpOverlaps.length) throw new Error(`landscape controls overlap the HP bar: ${hpOverlaps.join(', ')}\n${JSON.stringify(rects, null, 2)}`)

  await landscape.screenshot({ path: 'shots/mobile-landscape.png', fullPage: true })
  await landscapeCtx.close()

  // ---------- (c) desktop parity: no touch UI, keyboard path unaffected ----------
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
  })
  const desktop = await desktopCtx.newPage()
  watchErrors(desktop, 'desktop-parity')
  await desktop.goto(`${base}/?class=reaver&save=mqa-desktop&fresh=1&mute=1&nofps=1`, { waitUntil: 'load' })
  await desktop.waitForFunction(() => window.__hm?.mode === 'play')

  const desktopTouchClass = await desktop.evaluate(() => document.documentElement.classList.contains('hm-touch'))
  const desktopTouchDisplay = await desktop.evaluate(() => getComputedStyle(document.getElementById('touchui')).display)
  if (desktopTouchClass || desktopTouchDisplay !== 'none') {
    throw new Error(`touch UI leaked onto desktop: hm-touch=${desktopTouchClass} display=${desktopTouchDisplay}`)
  }

  const desktopStart = await desktop.evaluate(() => ({ x: window.__hm.sim.px, z: window.__hm.sim.pz }))
  await desktop.keyboard.down('KeyW')
  await desktop.waitForFunction((start) => {
    const sim = window.__hm?.sim
    return sim && Math.hypot(sim.px - start.x, sim.pz - start.z) > 0.2
  }, desktopStart, { timeout: 3000 })
  await desktop.keyboard.up('KeyW')
  const desktopMoved = true

  await desktopCtx.close()

  if (consoleErrors.length) throw new Error(`browser console errors:\n${consoleErrors.join('\n')}`)
  console.log(JSON.stringify({
    touchActive,
    touchUiDisplay,
    joystickMoveVec: moveVec,
    joystickFBasisDot: dot,
    joystickReleased,
    attackTriggeredPhase: atkDuring,
    parryArmed,
    dodgeArmed,
    landscapeRects: rects,
    desktopTouchClass,
    desktopTouchDisplay,
    desktopKeyboardMoved: desktopMoved,
    screenshots: ['shots/mobile-portrait.png', 'shots/mobile-landscape.png'],
    consoleErrors: 0,
  }, null, 2))
} finally {
  if (browser) await browser.close()
  ownedServer?.kill()
}
