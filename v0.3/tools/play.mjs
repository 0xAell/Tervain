import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/');
base.searchParams.set('qa', '1');
base.searchParams.set('mute', '1');
const software = process.env.SOFTWARE_GL === '1';
const routeTimeout = software ? 90000 : 35000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: [
    '--mute-audio',
    '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : []),
  ],
});
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const errors = [];
function monitor(page) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
}
const snap = (page, name) =>
  shots ? page.screenshot({ path: shots + '/' + name + '.png' }) : Promise.resolve();
try {
  const ctx = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const page = await ctx.newPage();
  monitor(page);
  await page.goto(base.href);
  await page.getByRole('button', { name: 'New Journey', exact: true }).waitFor({ timeout: 60000 });
  await snap(page, 'title');
  await page.locator('#start').click();
  await page.waitForFunction(() => window.tervainQA?.playing && window.tervainQA.draws > 0);
  assert.equal(await page.evaluate(() => tervainQA.version), '0.3.3');
  assert.deepEqual(await page.evaluate(() => tervainQA.cast.map((a) => [a.slot, a.clip])), [
    ['traveler', 'Idle'],
    ['ferryman', 'Idle'],
    ['reeve', 'Idle'],
    ['guard', 'Idle'],
  ]);
  const firstFish = await page.evaluate(() => tervainQA.river.fish);
  await page.waitForFunction((previous) => {
    const { fish, wake } = tervainQA.river;
    return (
      Math.hypot(fish[0] - previous[0], fish[2] - previous[2]) > 0.1 &&
      Math.hypot(fish[0] - wake[0], fish[2] - wake[1]) < 0.001
    );
  }, firstFish);
  await page.mouse.move(560, 360);
  await page.mouse.down();
  await page.mouse.move(560, 230, { steps: 6 });
  await page.mouse.up();
  await page.waitForFunction(() => tervainQA.cameraTilt < 0.43);
  await page.mouse.down();
  await page.mouse.move(560, 350, { steps: 6 });
  await page.mouse.up();
  await page.waitForFunction(() => tervainQA.cameraTilt > 0.69);
  assert.deepEqual(await page.evaluate(() => tervainQA.failedModels), []);
  const slots = await page.evaluate(() => tervainQA.assets);
  const catalog = await (await page.request.get(new URL('models.json', base).href)).json();
  const supplied = Object.keys(catalog)
    .filter((key) => catalog[key].url)
    .sort();
  assert.deepEqual(slots.sort(), supplied);
  console.log('Loaded the 3D world and its ' + supplied.length + ' supplied models.');
  await page.locator('#sound').click();
  await page.waitForFunction(() => {
    const a = tervainQA.audio;
    return !a.muted && a.streams.length === 2 && a.streams.every((m) => m.ready >= 2 && !m.paused);
  });
  await page.locator('#sound').click();
  assert.equal(await page.evaluate(() => tervainQA.audio.muted), true);
  const beforeDodge = await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]);
  await page.locator('#roll').click();
  await page.waitForFunction(
    (p) =>
      Math.hypot(tervainQA.state.x - p[0], tervainQA.state.z - p[1]) > 1.5 &&
      tervainQA.state.roll === 0,
    beforeDodge,
  );
  const first = await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]);
  await page.keyboard.down('d');
  await page.waitForFunction(
    (p) => Math.hypot(tervainQA.state.x - p[0], tervainQA.state.z - p[1]) > 0.25,
    first,
  );
  await page.keyboard.up('d');
  await page.keyboard.press('Escape');
  await page.locator('#resume').click();
  await snap(page, 'strand');
  console.log('Both recordings, dodge displacement, keyboard movement and pause passed.');
  const clickSite = async (i) => {
    const [x, y] = await page.evaluate((i) => tervainQA.project(i), i);
    await page.mouse.click(x, y);
  };
  await clickSite(6);
  await page.waitForFunction(
    () =>
      document.querySelector('#status').textContent.includes('Mara Venn') &&
      tervainQA.cast.find((person) => person.slot === 'reeve').clip === 'Point',
    null,
    { timeout: routeTimeout },
  );
  await snap(page, 'reeve');
  await clickSite(5);
  await page.waitForFunction(
    () =>
      document.querySelector('#status').textContent.includes('Torren') &&
      tervainQA.cast[1].clip === 'Point',
    null,
    { timeout: routeTimeout },
  );
  await snap(page, 'ferryman');
  await page.locator('#pause').click();
  await page.locator('#water-level').fill('0');
  assert.equal(await page.evaluate(() => tervainQA.audio.waterLevel), 0);
  await page.locator('#water-level').fill('32');
  await page.locator('#resume').click();
  await clickSite(0);
  await page.waitForFunction(() => tervainQA.state.timber === 1, null, { timeout: routeTimeout });
  const stage = async (test) => {
    await page.locator('#objective').click();
    await page.waitForFunction(test, null, { timeout: routeTimeout });
  };
  await stage(() => tervainQA.state.rush === 1);
  await page.locator('#pause').click();
  await page.locator('#to-title').click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  assert.equal(await page.evaluate(() => tervainQA.state.timber + tervainQA.state.rush), 2);
  assert.equal(await page.evaluate(() => tervainQA.audio.waterLevel), 0.32);
  await stage(() => tervainQA.state.rope === 1);
  await stage(() => tervainQA.state.built === 1);
  console.log('Restored inventory, crafted rope and repaired the bridge.');
  await snap(page, 'bridge');
  const heard = await page.evaluate(() => tervainQA.audio.splashCount);
  await page.locator('#sound').click();
  await page.waitForFunction((count) => tervainQA.audio.splashCount > count, heard, {
    timeout: routeTimeout,
  });
  await page.locator('#sound').click();
  await page.locator('#objective').click();
  await page.waitForFunction(
    () => {
      const s = tervainQA.state;
      return Math.hypot(s.x - s.guardX, s.z - s.guardZ) < 2.4;
    },
    null,
    { timeout: routeTimeout },
  );
  for (let i = 0; i < 3; i++) {
    const hp = await page.evaluate(() => tervainQA.state.guardHealth);
    await page.locator('#strike').click();
    await page.waitForFunction((h) => tervainQA.state.guardHealth < h, hp);
    await page.waitForFunction(() => tervainQA.state.strike === 0);
  }
  await stage(() => tervainQA.state.bell === 1);
  await snap(page, 'bell');
  await page.locator('#pause').click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  assert.equal(await page.evaluate(() => tervainQA.state.bell), 1);
  console.log('Defeated the guard, rang the bell and restored the completed journey.');
  // Release the desktop WebGL context before a small software-rendering runner starts the phone.
  await ctx.close();
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const phone = await mobile.newPage();
  monitor(phone);
  await phone.goto(base.href);
  await phone.waitForFunction(() => window.tervainQA?.draws > 0, null, { timeout: routeTimeout });
  await phone
    .getByRole('button', { name: 'New Journey', exact: true })
    .tap({ timeout: routeTimeout });
  await phone.locator('#objective').tap();
  await phone.waitForFunction(() => tervainQA.state.timber === 1, null, { timeout: routeTimeout });
  await phone.locator('#pause').tap();
  await phone.locator('#resume').tap();
  await snap(phone, 'mobile');
  await mobile.close();
  assert.deepEqual(errors, []);
  const fallback = await browser.newPage({ viewport: { width: 640, height: 480 } });
  const missing = supplied.includes('guard') ? 'guard' : supplied[0];
  if (missing)
    await fallback.route('**/models/' + missing + '.glb', (route) => route.abort('failed'));
  await fallback.goto(base.href);
  await fallback
    .getByRole('button', { name: 'New Journey', exact: true })
    .click({ timeout: 60000 });
  assert.deepEqual(await fallback.evaluate(() => tervainQA.failedModels), missing ? [missing] : []);
  assert.ok(
    await fallback.evaluate(
      (key) => tervainQA.playing && !tervainQA.assets.includes(key),
      missing ?? '',
    ),
  );
  console.log(
    'PASS: ' +
      supplied.length +
      ' catalogued GLBs, placeholder fallback, pointer travel, WASD, touch, both recordings, dodge, crafting, bridge repair, combat, bell and saved journey.',
  );
} catch (error) {
  for (const context of browser.contexts())
    for (const page of context.pages()) {
      console.error(
        'Last journey state:',
        await page.evaluate(() => window.tervainQA?.state).catch(() => null),
      );
    }
  console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
