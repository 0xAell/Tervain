import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setup } from './browser.mjs'

const url = new URL('../dist/Tervain-The-Tidebound.html', import.meta.url)
const { browser, page, errors, shot: capture } = await setup(url.href)
// Inspect the composited frame. A late canvas resize can leave the controls
// responsive and the WebGL surface blank for an entire frame.
async function shot(name) {
  const frame = await page.locator('[data-reel=frame]').boundingBox()
  const png = await page.screenshot({ clip: frame })
  const colors = await page.evaluate(async (data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 44
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 64, 44)
    const pixels = ctx.getImageData(0, 14, 64, 28).data
    return new Set(new Uint32Array(pixels.buffer)).size
  }, png.toString('base64'))
  assert(colors > 120, name + ' has only ' + colors + ' colors below its controls')
  await capture(name)
}
const reel = (id) => page.locator('[data-reel="' + id + '"]')
const flag = async (name) => page.locator('#director[data-leg="' + name + '"]').waitFor()
const caption = () => reel('spoken').innerText()
const saved = () => page.evaluate(() => JSON.stringify({ ...localStorage }))
const exportData = async (id) => {
  const file = page.waitForEvent('download')
  await reel(id).click()
  return JSON.parse(await readFile(await (await file).path(), 'utf8'))
}
const load = async (story) =>
  reel('file').setInputFiles({
    name: 'route.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(story)),
  })
try {
  await page.context().setOffline(true)
  page.setDefaultTimeout(18000)
  await page.goto(url.href)
  await page.getByRole('link', { name: 'Scene studio' }).click()
  await reel('actor').waitFor()
  const before = await saved()
  const sample = await reel('cup').getAttribute('href')
  assert.equal(await reel('cup').getAttribute('target'), '_blank')
  await reel('plan').click()
  await reel('entrances').getByRole('button').nth(2).click()
  await page.waitForFunction(() => document.querySelectorAll('[data-reel=marks] button').length === 3)
  await shot('trail-atlas')
  await reel('track').getByRole('button').nth(1).click()
  assert.equal(await reel('entrances').isVisible(), false)
  const choices = reel('choices')
  assert.equal(await choices.locator('input').count(), 2)
  await choices.locator('input').first().fill('Ask the miller')
  const script = await exportData('saveTrail')
  assert.equal(script.format, 'tidebound.trail/1')
  assert.equal(script.steps[0].approach, 2)
  assert.equal(script.steps[1].choices[0].label, 'Ask the miller')
  const take = await exportData('save')
  assert.deepEqual(take, script.take)
  await choices.locator('select').first().selectOption('5')
  assert(await reel('saveTrail').isDisabled())
  assert(await reel('begin').isDisabled())
  await load(script)
  await reel('plan').click()
  await reel('track').getByRole('button').nth(1).click()
  await shot('trail-choice')
  const next = reel('jumps')
  assert.match(await next.innerText(), /Ask the miller/)
  await next.getByRole('button', { name: /Ask the miller/ }).click()
  assert.equal(await reel('entrances').isVisible(), true)
  assert.match(await reel('voice').innerText(), /HANNE/i)
  await next.getByRole('button', { name: /From 02/ }).click()
  assert.equal(await reel('entrances').isVisible(), false)
  await reel('begin').click()
  await flag('walk')
  await shot('trail-walk')
  await page.keyboard.down('w')
  await flag('ready')
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await flag('line')
  assert.equal(await caption(), take.cues[0].line)
  await page.keyboard.press('1')
  await page.getByRole('button', { name: /Ask the miller/ }).waitFor()
  await shot('trail-replies')
  await page.keyboard.press('1')
  await flag('walk')
  await reel('resetLeg').click()
  await reel('actions').getByRole('button').first().click()
  await flag('ready')
  await reel('actions').getByRole('button').first().click()
  assert.equal(await caption(), take.cues[2].line)
  await page.keyboard.press('1')
  assert.equal(await caption(), take.cues[3].line)
  await page.keyboard.press('1')
  await flag('done')
  assert.match(await caption(), /01.*02.*03.*04/)
  await shot('trail-ledger')
  await page.keyboard.press('Escape')
  await reel('plan').waitFor()
  assert.equal(await choices.locator('input').first().inputValue(), 'Ask the miller')
  assert.equal(before, await saved())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await reel('track').getByRole('button').first().click()
  await reel('marks').getByRole('button').nth(1).click()
  await shot('trail-phone-map')
  await reel('begin').click()
  for (const i of [0, 4]) {
    await flag('walk')
    if (!i) await shot('trail-phone-walk')
    await reel('actions').getByRole('button').first().click()
    await flag('ready')
    await reel('actions').getByRole('button').first().click()
    assert.equal(await caption(), take.cues[i].line)
    await reel('actions').getByRole('button').first().click()
    if (!i) {
      await shot('trail-phone-replies')
      await reel('actions').getByRole('button').nth(1).click()
    }
  }
  await flag('done')
  assert.match(await caption(), /01.*02.*05/)
  assert.equal(await page.evaluate(() => document.querySelector('#director').scrollWidth), 390)
  await reel('exitRoute').click()
  assert.equal(before, await saved())
  await load({ ...script, steps: [] })
  await page.getByText(/Each shot needs exactly one stop/).waitFor()
  assert.equal(await reel('track').getByRole('button').count(), 5)
  const cup = JSON.parse(await readFile(new URL('../src/data/seventh-cup.json', import.meta.url), 'utf8'))
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(new URL(sample, url).href)
  const run = async (path) => {
    for (const [i, number] of path.entries()) {
      const c = cup.take.cues[number - 1]
      const prev = cup.take.cues[path[i - 1] - 1]
      const button = reel('actions').getByRole('button')
      if (c.actor !== prev?.actor) {
        await flag('walk')
        await shot('cup-look-' + number)
        await button.first().click()
        await flag('ready')
        await button.first().click()
      }
      await flag('line')
      assert.equal(await caption(), c.line)
      await page.evaluate(async () => {
        for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
      })
      await shot('cup-voice-' + number)
      let reply = 0
      const choices = cup.steps[number - 1].choices
      if (choices.length) {
        reply = choices.findIndex((o) => o.to === (path[i + 1] ?? 0))
        assert(reply !== -1)
      }
      await page.keyboard.press(String(reply + 1))
    }
    await flag('done')
    const actual = (await caption()).match(/\d+/g).map(Number)
    assert.deepEqual(actual, path)
  }
  await run([1, 2, 3, 4, 6, 9])
  await reel('actions').getByRole('button').first().click()
  await run([1, 3, 4, 5, 7, 9])
  await reel('actions').getByRole('button').first().click()
  await run([1, 2, 5, 8])
  await reel('exitRoute').click()
  assert.deepEqual(await exportData('saveTrail'), cup)
  assert.equal(await reel('count').innerText(), '8 paths · 2 endings')
  assert.equal(before, await saved())
  assert.deepEqual(errors, [])
  console.log(
    'Walked both endings and all nine sample shots, edited the route, serialized both formats and restored the studio offline.',
  )
} finally {
  await browser.close()
}
