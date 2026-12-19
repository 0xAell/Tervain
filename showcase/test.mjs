// Test the staged archive as a visitor. Use the installed Tidebound runner
// and a Chrome build with H.264 and AAC. No test routes in the public site.
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(new URL('../v0.0.1198/package.json', import.meta.url))('playwright');
const base = new URL(process.argv[2]);
const out = process.env.CAPTURES;
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url() + ': ' + r.status());
});
page.setDefaultTimeout(15000);
const shot = async (name) => {
  if (out) await page.screenshot({ path: out + '/' + name + '.jpg', quality: 90 });
};
const goto = async (hash) => {
  await page.goto(base.href + hash);
  await page.evaluate(() => document.fonts.ready);
};
const checkWidth = async (where) => {
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open]')].map(
      (e) => e.scrollWidth - e.clientWidth,
    ),
  );
  assert.ok(
    overflow.every((size) => size <= 1),
    where + ' overflow ' + overflow,
  );
};
const reset = async () => {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]') && !location.hash);
};
try {
  await goto('');
  await shot('desk');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#offline')]);
  assert.equal(file.suggestedFilename(), 'Tervain-The-Tidebound.html');
  assert.equal(await file.failure(), null);
  const data = await readFile(await file.path(), 'utf8');
  assert.ok(
    data.includes('Tervain · The Tidebound') &&
      data.includes('data:font/woff2;base64,') &&
      data.includes('offline-credits'),
  );
  await file.delete();
  console.log('PASS download The Tidebound as a complete offline file');
  await page.evaluate(() => window.scrollTo(0, 0));
  assert.equal(await page.locator('#editions h3 a, #editions a.game').count(), 7);
  assert.equal(await page.locator('.plate').count(), 50);
  assert.equal(await page.locator('.plate .explanation nav a[href*="/production/releases/"]').count(), 46);
  assert.equal(await page.locator('.plate[data-chapter="4"] .explanation a.study').count(), 7);
  await page.evaluate(async () =>
    Promise.all(
      [...document.images].map((img) => {
        img.loading = 'eager';
        return img.decode();
      }),
    ),
  );
  await page.evaluate(() => document.getElementById('editions').scrollIntoView());
  await shot('library');
  await page.evaluate(() => document.getElementById('gallery').scrollIntoView());
  await shot('prints');
  await page.evaluate(() => document.getElementById('compare').scrollIntoView());
  await shot('compare');
  for (const key of ['quay', 'market', 'arch', 'lantern']) {
    await page.locator('[data-view="' + key + '"]').click();
    await page.waitForFunction(
      (k) =>
        document.getElementById('new-shore').src.endsWith('1198-' + k + '.jpg') &&
        document.getElementById('old-shore').src.endsWith('1191-' + k + '.jpg'),
      key,
    );
  }
  const handle = page.locator('#compare-amount');
  await handle.focus();
  await page.keyboard.press('Home');
  assert.equal(await handle.inputValue(), '0');
  await page.keyboard.press('End');
  assert.equal(await handle.inputValue(), '100');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await handle.inputValue(), '99');
  console.log('PASS four registered viewpoints controlled with keyboard and mouse');
  const query = page.locator('#filter input');
  await query.fill('no-hits-xyz');
  assert.equal(await page.locator('.plate:visible').count(), 0);
  await page.locator('#filter button').click();
  await page.locator('.plate').first().waitFor({ state: 'visible' });
  const chapter = page.locator('select[name="chapter"]');
  await chapter.selectOption('4');
  assert.equal(await page.locator('.plate:visible').count(), 7);
  assert.ok(
    (await page.locator('[data-build="1199"] a.study').getAttribute('href')).endsWith(
      '/milestones/0.0.1199.md',
    ),
  );
  await chapter.selectOption('0');
  const matches = await page.locator('.plate:visible').count();
  assert.ok(matches > 1 && matches < 50);
  const first = page.locator('.plate:visible a.expand').first();
  await first.click();
  await page.locator('#viewer[open] img').waitFor();
  const original = page.url();
  await shot('detail');
  await page.keyboard.press('ArrowRight');
  assert.notEqual(page.url(), original);
  await page.keyboard.press('ArrowLeft');
  assert.equal(page.url(), original);
  await reset();
  assert.equal(await page.locator('.plate:visible').count(), matches);
  assert.ok(await first.evaluate((a) => document.activeElement === a));
  await chapter.selectOption('');
  console.log(
    'PASS 50 plates, 46 historical records, seven games, all images, filtering, history and keyboard focus',
  );
  for (const [name, sec] of [
    ['tidebound', 50],
    ['six-journeys', 28],
    ['mill', 96],
  ]) {
    await page.locator('a[data-film="' + name + '"]').click();
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0.2);
    const duration = await page.locator('video').evaluate((v) => {
      v.textTracks[0].mode = 'showing';
      return v.duration;
    });
    assert.ok(Math.abs(duration - sec) < 0.1, name + ' duration ' + duration);
    await page.waitForFunction(() => document.querySelector('video').textTracks[0].cues?.length > 5);
    await page.locator('video').evaluate((v, seconds) => {
      v.currentTime = seconds - 1;
    }, sec);
    await page.waitForFunction(() => document.querySelector('video').ended);
    await reset();
    console.log('PASS', name, 'plays with captions and reaches the end');
  }
  for (const w of [1440, 1040, 820, 720, 428, 375, 320]) {
    await page.setViewportSize({ width: w, height: w >= 700 ? 870 : 812 });
    await goto('');
    await page.evaluate(() => scrollTo(0, 0));
    await checkWidth('home ' + w);
    if (w === 375 || w === 820 || w === 320) await shot('home-' + w);
    await goto('#release-12');
    await page.locator('#viewer[open]').waitFor();
    await checkWidth('plate ' + w);
    if (w === 375) await shot('frame-' + w);
    await goto('#tidebound');
    await page.locator('#cinema[open]').waitFor();
    await checkWidth('film ' + w);
    if (w === 375) await shot('film-' + w);
    await reset();
  }
  console.log('PASS 320–1440 px, film and release deep links');

  await page.goto(new URL('../history/?view=playable', base).href);
  await page.locator('#results .play').first().waitFor();
  assert.equal(await page.locator('#results .play').count(), 7);
  for (const width of [1280, 768, 375, 360, 320]) {
    await page.setViewportSize({ width, height: 830 });
    await checkWidth('version archive ' + width);
    assert.ok(await page.locator('nav.wrap').evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
  }
  await page.goto(new URL('../history/?q=0.0.12', base).href);
  await page.locator('a[href$="#release-12"]').first().click();
  await page.locator('#viewer[open]').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS the version archive fits and opens the right exhibit from search');
} catch (e) {
  await shot('failure');
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
