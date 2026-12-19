import { chromium } from '../../v0.0.1198/node_modules/playwright/index.mjs';
import { mkdir, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [from = 'outputs', label = from + '-check', mode = 'all'] = process.argv.slice(2);
const dir = resolve(from, 'Tervain-Field-Edition-0.0.1198');
const file = (k) => pathToFileURL(resolve(dir, k)).href;
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--mute-audio'],
});
try {
  await mkdir(label, { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.setDefaultTimeout(40000);
  page.on('request', (r) => {
    if (/^http/.test(r.url())) errors.push('request ' + r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 220));
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => {
    if (!r.url().endsWith('.mp4')) errors.push([r.url().slice(0, 220), r.failure()?.errorText]);
  });
  const shot = async (name) => await page.screenshot({ path: label + '/' + name + '.jpg', quality: 90 });
  const fits = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    const d = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (d > 1) errors.push(name + ' overflow ' + d + 'px');
  };
  await page.goto(file('Start.html'));
  await fits('intro');
  await shot('intro');
  assert.equal(await page.locator('.plate').count(), 50);
  assert.equal(await page.locator('.plate a.study[href^="book/"]').count(), 7);
  assert.equal(await page.locator('#field-book').getAttribute('href'), 'book/Contents.html');
  assert.equal(await page.locator('#offline').getAttribute('href'), 'book/Field-study.html');
  assert.equal(await page.locator('[href="Tervain-The-Tidebound.html"]').count(), 4);
  await page.locator('[data-view="arch"]').click();
  await page.waitForFunction(() => document.querySelector('#new-shore').src.endsWith('1198-arch.jpg'));
  await page.locator('.pair').scrollIntoViewIfNeeded();
  await shot('compare');
  for (const film of ['tidebound', 'six-journeys', 'mill']) {
    await page.locator('[data-film="' + film + '"]').click();
    await page.locator('#cinema[open]').waitFor();
    assert.ok((await page.locator('#notes').getAttribute('href')).startsWith('book/'));
    const state = await page.evaluate(async () => {
      const v = document.querySelector('video');
      v.textTracks[0].mode = 'showing';
      v.muted = true;
      await v.play();
      v.playbackRate = 4;
      if (v.duration > 0) v.currentTime = 2.5;
      return [v.currentSrc, v.duration];
    });
    await page.waitForFunction(() => document.querySelector('video').currentTime > 3);
    const cues = await page.evaluate(() => [
      document.querySelector('track').readyState,
      document.querySelector('video').textTracks[0].cues?.length,
    ]);
    console.log('Film', film, state[1], cues);
    if (!(cues[1] > 3)) errors.push('captions ' + film);
    await shot(film);
    if (mode === 'all') await page.waitForFunction(() => document.querySelector('video').ended);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog[open]') && !location.hash);
  }
  await page.goto(file('History.html') + '#view=playable');
  await page.locator('#results li').first().waitFor();
  await fits('history');
  assert.equal(await page.locator('.play').count(), 7);
  assert.ok(
    (await page.locator('.play').first().getAttribute('href')).endsWith('Tervain-The-Tidebound.html')
  );
  await shot('history');
  await page.fill('#search', '0.0.1198');
  await page.waitForFunction(() => location.hash.includes('0.0.1198'));
  await page.goto(file('History.html') + '#q=0.0.1199');
  await page.locator('a[href*="#release-1199"]').first().click();
  await page.locator('#viewer[open] .details a.study').click();
  await page.waitForURL(/book\/Milestone\.html/);
  // The milestone cover is lazy. Leaving as soon as the URL changes can
  // cancel its first file read before the browser paints the article.
  const cover = page.locator('img[src$="/tidebound/hero.jpg"]');
  await cover.scrollIntoViewIfNeeded();
  await cover.evaluate((img) => img.decode());
  assert.ok(await cover.evaluate((img) => img.naturalWidth > 0));
  await page.goto(file('History.html') + '#q=0.0.12');
  await page.reload();
  await page.locator('a[href*="#release-12"]').first().click();
  await page.locator('#viewer[open]').waitFor();
  await shot('jetty');
  await page.locator('#viewer .details a[href^="book/Notes-"]').first().click();
  await page.waitForURL(/book\/Notes-0.0.4\.html/);
  await fits('record');
  await shot('record');
  const pages = (await readdir(dir + '/book')).filter((s) => s.endsWith('.html'));
  const picks = new Set([
    'Contents',
    'Milestone',
    'Guide',
    'Field-study',
    'Editions',
    'The-Tidebound-film',
    'The-Mill-film',
  ]);
  assert.equal(pages.length, 61);
  let count = 0;
  for (const width of [1366, 360]) {
    await page.setViewportSize({ width, height: 800 });
    for (const name of pages) {
      const id = name.slice(0, -5);
      if (mode !== 'all' && !picks.has(id)) continue;
      await page.goto(file('book/' + name));
      await fits(name + ' ' + width);
      const fails = await page.evaluate(async () => {
        const broken = [];
        for (const img of document.images) {
          img.loading = 'eager';
          try {
            await img.decode();
          } catch {
            broken.push(img.src);
          }
        }
        for (const a of document.querySelectorAll('a[href^="#"]'))
          if (!document.getElementById(a.hash.slice(1))) broken.push(a.hash);
        return broken;
      });
      if (fails.length) errors.push([name, fails]);
      if (picks.has(id)) await shot(id + '-' + width);
      count++;
    }
  }
  console.log('Read', count, 'pages in offline Chrome');
  console.log('errors', JSON.stringify(errors).slice(0, 2000));
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
