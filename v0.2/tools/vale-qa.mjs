// The first journey uses only player controls. Isolated save fixtures then start at the
// ford, a household and the waystation so these routes run without a long overland walk.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/')
base.searchParams.set('save', 'vale-world-qa')
base.searchParams.set('mute', '1')
const key = 'tervain:0.2:save:vale-world-qa'
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio'],
})
try {
  await mkdir('shots', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname)
  })
  await page.addInitScript(
    ({ key }) => {
      const fixture = sessionStorage.getItem('vale-world-qa-fixture')
      if (fixture) {
        localStorage.setItem(key, fixture)
        sessionStorage.removeItem('vale-world-qa-fixture')
      }
    },
    { key },
  )
  await page.goto(base.href)
  await page.locator('#btn-new').click()
  const playing = () => page.waitForFunction(() => window.__hm?.mode === 'play' && window.__hmR.debugWorld().heroDrawn)
  await playing()
  await page.waitForFunction(() => window.__hmR.debugWorld().hasWater)
  const initial = await page.evaluate(
    (key) => ({
      save: JSON.parse(localStorage.getItem(key)),
      pos: { x: window.__hm.sim.px, z: window.__hm.sim.pz },
      door: window.__hm.journey.valley.targets().find((t) => t.door?.site.id === 'house_a').door.outside,
      merchant: (({ x, z, name }) => ({ x, z, name }))(
        window.__hm.journey.valley.actors.find((a) => a.npc === 'caravan_master'),
      ),
      water: window.__hmR.debugWorld().waterBackend,
    }),
    key,
  )
  assert.equal(initial.save.classId, 'reaver', 'New Journey starts and saves the default combat kit')
  await page.screenshot({ path: 'shots/vale-grey-strand.png' })
  await page.keyboard.down('KeyW')
  try {
    await page.waitForFunction((p) => Math.hypot(window.__hm.sim.px - p.x, window.__hm.sim.pz - p.z) > 0.4, initial.pos)
  } finally {
    await page.keyboard.up('KeyW')
  }
  await page.keyboard.press('KeyJ')
  await page.locator('#vale-chart').waitFor()
  const chartColors = await page
    .locator('#vale-chart')
    .evaluate(
      (c) => new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size,
    )
  assert.ok(chartColors > 10, 'the map draws the actual terrain')
  await page.getByRole('button', { name: 'Journal', exact: true }).click()
  assert.ok((await page.locator('.field-text').innerText()).length > 20)
  await page.locator('#btn-resume').click()
  await page.keyboard.press('KeyI')
  assert.match(await page.locator('.field-text').innerText(), /coin/i)
  await page.locator('#btn-resume').click()

  async function continueSlot() {
    await page.reload()
    await page.locator('#btn-continue').click()
    await playing()
  }
  async function loadAt(at) {
    const slot = structuredClone(initial.save)
    slot.returnToCheckpoint = false
    slot.cleared = ['p1', 'p2', 'p3']
    slot.bossDown = true
    Object.assign(slot.vale.player, { x: at.x, z: at.z })
    delete slot.vale.player.interior
    await page.evaluate((s) => sessionStorage.setItem('vale-world-qa-fixture', JSON.stringify(s)), slot)
    await continueSlot()
    const arrived = await page.evaluate(() => ({ x: window.__hm.sim.px, z: window.__hm.sim.pz }))
    assert.ok(Math.hypot(arrived.x - at.x, arrived.z - at.z) < 0.2, 'save restores the authored exterior')
  }
  async function use(label) {
    const before = await page.evaluate(() => ({
      room: window.__hm.journey.valley.roomKey,
      time: window.__hm.journey.valley.time,
    }))
    await page.keyboard.press('KeyE')
    await page.waitForFunction(
      (b) =>
        window.__hm.mode === 'world' ||
        window.__hm.journey.valley.roomKey !== b.room ||
        window.__hm.journey.valley.time > b.time + 0.05,
      before,
    )
    const option = page.getByRole('button', { name: label, exact: true })
    if (await option.isVisible()) await option.click()
  }
  await loadAt({ x: 36.6, z: 1.2 })
  await page.waitForFunction(() => window.__hmR.debugWorld().hasWater)
  await page.screenshot({ path: 'shots/vale-ford.png' })
  await loadAt(initial.door)
  await use('Enter Weaver’s House')
  await page.waitForFunction(() => window.__hmR.debugWorld().room === 'house_a/ground')
  await page.locator('.room-curtain').waitFor({ state: 'detached' })
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#zonebanner')).opacity) < 0.02)
  await page.screenshot({ path: 'shots/vale-household.png' })
  await continueSlot()
  await page.waitForFunction(() => window.__hmR.debugWorld().room === 'house_a/ground')
  const exitLabel = await page.evaluate(
    () => window.__hm.journey.valley.targets().find((t) => t.passage?.kind === 'outside').label,
  )
  await use(exitLabel)
  await page.waitForFunction(() => !window.__hm.journey.indoors && !window.__hmR.debugWorld().room)
  await loadAt(initial.merchant)
  const resident = 'Speak with ' + initial.merchant.name
  await use(resident)
  await page.waitForFunction((n) => document.querySelector('#world-title')?.textContent === n, initial.merchant.name)
  assert.ok((await page.locator('.field-text').innerText()).length > 15)
  await page.locator('.field-choices button:enabled').first().click()
  await page.screenshot({ path: 'shots/vale-waystation.png' })
  assert.ok(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).vale.npcs.caravan_master.met, key))
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify({
      water: initial.water,
      chartColors,
      house: 'Weaver’s House',
      resident: initial.merchant.name,
      errors,
    }),
  )
} finally {
  await browser.close()
}
