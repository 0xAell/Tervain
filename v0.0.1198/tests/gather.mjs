import assert from 'node:assert/strict'
import { setup } from './browser.mjs'
const { browser, page, errors, shot, until, review } = await setup(
  new URL('../dist/Tervain-The-Tidebound.html', import.meta.url).href,
)
try {
  await page.context().setOffline(true)
  await page.goto(review.href)
  await until(() => window.__accord?.ready)
  await page.click('#title [data-act=new]')
  await until(() => window.__accord.state().running)
  for (const [i, reducedMotion] of ['no-preference', 'reduce'].entries()) {
    await page.emulateMedia({ reducedMotion })
    const visible = i === 0
    await until((v) => window.__accord.rig.reduced !== v, visible)
    const target = await page.evaluate((i) => {
      const a = window.__accord
      a.skipCine()
      const o = a.world.nodes.filter((n) => n.kind === 'ore' && n.item === 'iron_ore')[i]
      a.approach(o.x - 1, o.z + 1.6, o.y, 0)
      a.rig.pitch = 0.37
      a.rig.want = a.rig.dist = 3.4
      a.setHour(14)
      return { id: o.id, item: o.item, before: a.game.count(o.item) }
    }, i)
    await page.waitForFunction(() => window.__accord.state().tiles > 2)
    if (visible) await shot('ore-before')
    const result = await page.evaluate((t) => {
      const a = window.__accord
      a.interact()
      const effects = a.effects
      a.interact()
      return { effects, delta: a.game.count(t.item) - t.before, picked: a.game.s.picked[t.id] != null }
    }, target)
    assert.equal(result.effects.burst, visible)
    assert.equal(result.delta, 1)
    assert.ok(result.picked)
    if (visible) {
      await page.waitForTimeout(410)
      await shot('ore-after')
      await until(() => !window.__accord.effects.burst)
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    const a = window.__accord
    const { x, z } = a.world.spawnPoint('wellcross', 'pier')
    for (let r = 50; r < 750; r += 15)
      for (let i = 0; i < 8; i++) {
        const nx = x + Math.sin((i * Math.PI) / 4) * r,
          nz = z + Math.cos((i * Math.PI) / 4) * r
        if (a.world.terrain.height(nx, nz) > -4 || a.world.surfaceAt(nx, nz)) continue
        a.approach(nx, nz, -1.25, Math.atan2(nx - x, nz - z))
        a.game.p.y = -1.25
        a.rig.pitch = 0.35
        return
      }
    throw Error('No water outside Wellcross pier')
  })
  await page.keyboard.down('w')
  await page.waitForFunction(() => window.__accord.effects.contacts >= 3, null, { timeout: 12000 })
  await shot('tide-wake')
  await page.keyboard.up('w')
  await page.evaluate(() => window.__accord.teleport('millrest'))
  await page.waitForFunction(() => window.__accord.effects.contacts === 0, null, { timeout: 5000 })
  assert.deepEqual(errors, [])
  console.log('PASS Swimming produces water rings and travel clears them')
  console.log('PASS Gather, split, settle, repeated interact and reduced motion in the offline game')
} finally {
  await browser.close()
}
