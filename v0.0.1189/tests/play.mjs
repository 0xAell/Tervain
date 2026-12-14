import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { saveKey } from '../src/voyage.js'
const url = process.argv[2]
if (!url) throw new Error('Provide the production URL as the first argument')
const full = process.env.LONG_VOYAGE === '1'
const out = process.env.CAPTURES
if (out) await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const errors = []
async function voyage(touch) {
  const page = await browser.newPage(
    touch
      ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1100, height: 720 } },
  )
  page.setDefaultTimeout(52000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ': ' + r.status())
  })
  await page.addInitScript(() => {
    // Sample the actual master bus while Chrome's output stays muted.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (...args) {
      const out = connect.apply(this, args)
      if (args[0] === this.context.destination) {
        const tap = this.context.createAnalyser()
        tap.fftSize = 1024
        connect.call(this, tap)
        const data = new Float32Array(tap.fftSize)
        window.samplePeak = 0
        setInterval(() => {
          tap.getFloatTimeDomainData(data)
          for (const a of data) window.samplePeak = Math.max(window.samplePeak, Math.abs(a))
        }, 30)
      }
      return out
    }
  })
  const act = async (id) => {
    const b = page.locator('[data-act="' + id + '"]:visible').first()
    if (touch) await b.tap()
    else await b.click()
  }
  const wait = async (id, text) =>
    page
      .locator('#' + id + ':visible')
      .filter({ hasText: text })
      .first()
      .waitFor()
  const shot = async (name) => {
    if (out) {
      await page.waitForTimeout(410)
      await page.screenshot({ path: out + '/' + (touch ? 'touch-' : '') + name + '.jpg', quality: 92 })
    }
  }
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey)
  const task = async (text) => {
    await wait('track', text)
    await act('guide')
  }
  const reply = async (text) => {
    await wait('talk', text)
    await act('reply-0')
  }
  const sail = async (id, name) => {
    await act('map')
    await act('sail-' + id)
    await wait('track', name)
  }
  try {
    await page.goto(url, { waitUntil: 'networkidle' })
    await wait('start', 'Begin voyage')
    await shot('title')
    await act('start')
    await wait('talk', 'pocket')
    await shot('letter')
    await reply('pocket')
    await wait('track', 'Bellhaven')
    await page.waitForTimeout(690)
    await shot('sea')
    await act('map')
    await shot('chart')
    for (const selector of ['#panel', '#chart', '.port span', '#panel nav button']) {
      assert.ok(
        await page.locator(selector).evaluateAll((els) =>
          els.every((el) => {
            const rect = el.getBoundingClientRect()
            return (
              rect.left >= -1 && rect.right <= innerWidth + 1 && rect.top >= 0 && rect.bottom <= innerHeight
            )
          }),
        ),
        selector + ' should fit in the viewport',
      )
    }
    await act('close')
    if (touch) {
      await act('deck')
      await wait('track', 'Aboard')
      await page.waitForTimeout(1100)
      await shot('walk')
      await act('deck')
      await wait('track', 'Bellhaven')
      await act('ring')
      await wait('track', 'Low tide')
      await page.reload({ waitUntil: 'networkidle' })
      await wait('start', 'Continue')
      await act('start')
      await wait('track', 'Low tide')
      await act('pause')
      await act('audio')
      assert.equal(await page.evaluate((k) => localStorage.getItem(k + '.audio'), saveKey), 'off')
      await act('close')
      await task('Bellhaven')
      await wait('track', 'Speak to Iva')
      await shot('land')
      console.log('Touch route, deck, bell, pause, mute and save restored')
      return
    }
    await page.keyboard.down('w')
    await page.waitForTimeout(350)
    await page.keyboard.up('w')
    await task('Bellhaven')
    await wait('track', 'Speak to Iva')
    await page.waitForTimeout(1200)
    await shot('land')
    await task('Speak to Iva')
    await wait('talk', 'tongue')
    await shot('Iva')
    await act('reply-1')
    await reply('seventh')
    await wait('track', 'Ring to reveal')
    await page.keyboard.press('q')
    await wait('track', 'bronze tongue')
    await page.waitForTimeout(1100)
    await task('bronze tongue')
    await wait('track', 'Mend')
    await shot('reef')
    await task('Mend')
    await reply('kitchen')
    await wait('track', 'Cinder Quay')
    assert.equal((await state()).joined[0], true)
    const peak = await page.evaluate(() => window.samplePeak)
    assert.ok(peak > 0 && peak < 1, 'audio peak ' + peak)
    console.log('Bellhaven complete, master peak', peak)
    await act('deck')
    await wait('track', 'Aboard')
    await page.waitForTimeout(1500)
    await shot('deck')
    await page.reload({ waitUntil: 'networkidle' })
    await wait('start', 'Continue')
    await act('start')
    await wait('track', 'Aboard')
    await act('build')
    await shot('build')
    await act('crew')
    await shot('crew')
    await act('walk-0')
    await reply('button')
    await reply('Yours.')
    await act('deck')
    await wait('track', 'Cinder Quay')
    if (!full) return
    async function battle() {
      await wait('track', 'Wave')
      await page.waitForTimeout(1750)
      await shot('battle')
      for (let n = 0; n < 50; n++) {
        await page.waitForFunction(
          () => document.querySelector('#tide.ready') || !document.getElementById('talk').hidden,
        )
        if (await page.locator('#talk:visible').count()) break
        await page.keyboard.press('q')
        await page.waitForTimeout(260)
      }
      await page.waitForSelector('#talk:visible')
      console.log('Encounter result', await page.locator('#talk p').textContent())
    }
    await sail(1, 'Speak to Nilo')
    await task('Speak to Nilo')
    await reply('ferry')
    await task('Call the rays')
    await battle()
    await reply('Quiet water')
    await wait('track', 'Low tide')
    await act('build')
    await act('build-0')
    assert.ok((await state()).built[0])
    await wait('track', 'Aboard')
    await sail(2, 'Speak to Fen')
    await task('Speak to Fen')
    await reply('orchard')
    for (let n = 0; n < 3; n++) await task('cuttings · ' + n)
    await task('Plant at')
    await wait('track', 'Bring back high')
    await shot('garden')
    await act('ring')
    await reply('roots')
    await sail(3, 'Speak to Orr')
    await task('Speak to Orr')
    await reply('song')
    await task('Listen at')
    await wait('track', 'Play back')
    await shot('pattern')
    for (let n = 0; n < 4; n++) {
      const key = await page.locator('#tune .tone').nth(n).textContent()
      await act('chime-' + ['Sun', 'Moon', 'Star'].indexOf(key))
      if (n < 3)
        await page.waitForFunction(
          (count) => document.querySelectorAll('#tune .played').length === count,
          n + 1,
        )
    }
    await reply('teeth')
    await sail(4, 'Speak to Lark')
    await task('Speak to Lark')
    await reply('closer')
    await task('Ring the great')
    await battle()
    await wait('talk', 'last tide')
    await shot('choice')
    await act('reply-1')
    await reply('fleet')
    await wait('track', 'Open waters')
    assert.equal((await state()).ending, 'way')
    await page.waitForTimeout(1300)
    await shot('home')
    console.log('Completed the voyage through the Spire')
  } catch (e) {
    await shot('failure')
    console.error((await page.locator('body').innerText()).slice(0, 740), errors)
    throw e
  } finally {
    await page.close()
  }
}
try {
  await voyage(false)
  await voyage(true)
  assert.deepEqual(errors, [])
  console.log('No page, console or HTTP errors')
} finally {
  await browser.close()
}
