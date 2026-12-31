// Run against the single-file build, including its first pier on a new save.
import assert from 'node:assert/strict'
import { setup } from './browser.mjs'

const { browser, page, errors, shot, review } = await setup(
  new URL('../dist/Tervain-The-Tidebound.html', import.meta.url).href,
)
const key = (k) => page.keyboard.press(k)
const now = () =>
  page.evaluate(() => {
    const a = window.__accord
    return {
      ...a.kite,
      children: a.stage.scene.children.filter((child) => child.name === 'signal-kite').length,
      cam: [...a.stage.camera.position.toArray(), a.stage.camera.fov],
      x0: a.game.p.x,
      z0: a.game.p.z,
      t: a.game.s.t,
      way: a.game.s.waypoint,
      board: a.game.s.onboard,
    }
  })
const wait = (fn) => page.waitForFunction(fn, null, { timeout: 24000 })
try {
  page.setDefaultTimeout(24000)
  page.on('pageerror', (e) => console.error(e.message))
  await page.context().setOffline(true)
  await page.goto(review.href)
  await wait(() => window.__accord?.ready)
  await page.click('#title [data-act=new]')
  await wait(() => window.__accord.state().running)
  await page.evaluate(() => {
    window.__accord.skipCine()
    window.__accord.setHour(9)
  })
  await wait(() => !document.querySelector('#kite-hint').hidden)
  await shot('kite-quay')
  const start = await now()
  await key('k')
  await wait(() => window.__accord.kite?.tick > 30)
  const lift = await now()
  assert.equal(lift.port, 'wellcross')
  assert.equal(lift.children, start.children + 1)
  await shot('kite-follow')
  await page.keyboard.down('ArrowLeft')
  await wait(() => window.__accord.kite?.x < -0.35)
  assert.ok((await now()).bank > 0)
  await page.keyboard.up('ArrowLeft')
  await key('b')
  await wait(() => window.__accord.kite?.wide)
  await shot('kite-wide')
  await key('h')
  assert.ok(await page.locator('#windwatch.bare').count())
  await key('h')
  await key('r')
  await wait(() => window.__accord.kite?.tick < 24)
  const mark = page.locator('#windwatch .signal')
  const box = await mark.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await wait(() => window.__accord.kite?.index === 1)
  await page.mouse.up()
  await page.keyboard.down('Space')
  await wait(() => window.__accord.kite?.index === 3)
  await page.keyboard.up('Space')
  const end = await now()
  assert.equal(end.x0, start.x0)
  assert.equal(end.z0, start.z0)
  assert.ok(end.t > start.t)
  assert.deepEqual(end.way, start.way)
  assert.equal(end.board, null)
  const routes = page.locator('#windwatch .passages button')
  assert.equal(await routes.count(), 3)
  assert.ok(await routes.nth(1).isDisabled())
  await key('2')
  assert.equal((await now()).index, 3)
  await shot('kite-routes')
  const label = await routes.first().locator('b').innerText()
  await key('1')
  await wait(() => !window.__accord.kite)
  const back = await now()
  assert.equal(back.way.name, label)
  assert.equal(back.board, null)
  assert.equal(back.children, start.children)
  assert.equal(back.cam[3], start.cam[3])
  const harbours = await page.evaluate(() =>
    Object.values(window.__accord.world.plans).flatMap((p) => p.surfaces.filter((s) => s.kind === 'pier')),
  )
  assert.equal(harbours.length, 7)
  for (const [i, pier] of harbours.entries()) {
    await page.setViewportSize(
      i === 1
        ? { width: 390, height: 840 }
        : i === 2
          ? { width: 667, height: 375 }
          : { width: 1200, height: 760 },
    )
    await page.emulateMedia({ reducedMotion: i === 1 ? 'reduce' : 'no-preference' })
    await page.evaluate((p) => {
      const a = window.__accord
      a.approach(p.x, p.z, p.y, 0)
      a.setHour(p.owner === 'ashquay' ? 23 : 16)
    }, pier)
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              window.__accord.skipCine()
              done()
            }),
          ),
        ),
    )
    await wait(() => !document.querySelector('#kite-hint').hidden)
    const begin = await now()
    if (i === 1) {
      const clashes = await page.evaluate(() => {
        const parts = [
          '.where',
          '.clock',
          '.tracker',
          '.way-leg',
          '.roadpin',
          '#kite-hint',
          '.bars',
          '.satchel',
        ]
        const boxes = parts.map((selector) => [
          selector,
          document.querySelector('#hud ' + selector).getBoundingClientRect(),
        ])
        const found = []
        for (const [i, [a, left]] of boxes.entries()) {
          if (!left.width || left.left < 0 || left.right > innerWidth || left.bottom > innerHeight)
            found.push([a, 'outside'])
          for (const [b, right] of boxes.slice(i + 1)) {
            if (
              left.right > right.left &&
              left.left < right.right &&
              left.top < right.bottom &&
              left.bottom > right.top
            )
              found.push([a, b])
          }
        }
        return found
      })
      await shot('kite-phone-quay')
      assert.deepEqual(clashes, [])
      await page.click('#kite-hint')
    } else await key('k')
    await wait(() => window.__accord.kite?.tick > 36)
    const f = await now()
    console.log(f.port, f.wide ? 'steady' : 'follow')
    assert.equal(f.port, pier.owner)
    assert.ok(f.cam.every(Number.isFinite))
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll('#windwatch section:not([hidden]), #windwatch button')].every((el) => {
          const b = el.getBoundingClientRect()
          return b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1
        }),
      ),
    )
    await shot('kite-' + pier.owner)
    if (i === 1) {
      assert.ok(f.wide)
      await key('b')
      const button = await page.locator('[data-trim]').boundingBox()
      await page.mouse.move(button.x + 10, button.y + 10)
      await page.mouse.down()
      await wait(() => window.__accord.kite?.index === 3)
      await page.mouse.up()
      assert.deepEqual((await now()).cam, f.cam)
      await shot('kite-phone-passages')
    }
    await key('Escape')
    await wait(() => !window.__accord.kite)
    const after = await now()
    assert.equal(after.children, begin.children)
    assert.equal(after.way.name, label)
    assert.equal(await page.locator('#windwatch').count(), 0)
  }
  await page.evaluate(() => window.__accord.place('wellcross', 'plaza'))
  await wait(() => document.querySelector('#kite-hint').hidden)
  await key('k')
  assert.equal(await page.evaluate(() => window.__accord.kite), null)
  assert.deepEqual(errors, [])
  console.log('Seven harbours, live gates, steering, still view, compass pin and landing passed.')
} finally {
  await browser.close()
}
