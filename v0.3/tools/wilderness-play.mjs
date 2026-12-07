import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
const seed = 7243;
url.searchParams.set('qa', '1');
url.searchParams.set('sandbox', '1');
url.searchParams.set('mute', '1');
url.searchParams.set('seed', String(seed));

const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90000 : 35000;
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});
const errors = [];
const snapshot = (page, file) => shots ? page.screenshot({ path: join(shots, file + '.png') }) : Promise.resolve();
const state = page => page.evaluate(() => tervainWildernessQA.state);
const target = (page, name) => page.locator('#target-actions').getByRole('button', { name, exact: true });
const settle = page => page.waitForFunction(() => {
  const { route, speed, work } = tervainWildernessQA.state;
  return route.length === 0 && speed < .05 && !work;
}, null, { timeout });

function monitor(page) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url);
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
}

function start(page, button) {
  return page.getByRole('button', { name: button, exact: true }).click({ timeout: 60000 });
}

async function visibleHex(page, candidates, needsOpenGround = false) {
  const match = await page.waitForFunction(({ candidates, needsOpenGround }) => {
    const game = tervainWildernessQA;
    for (const [q, r] of candidates) {
      const tile = game.cell(q, r);
      if (!tile || needsOpenGround && (tile.resource || tile.biome < 2 || tile.biome === 8)) continue;
      for (const lift of [.18, .6, 1.2, 0, .4]) {
        const [x, y] = game.project(q, r, lift);
        for (const [dx, dy] of [[0, 0], [-5, 0], [5, 0], [0, 5], [0, -5]]) {
          if (document.elementFromPoint(x + dx, y + dy)?.id !== 'world') continue;
          const hit = game.pick(x + dx, y + dy);
          if (hit?.q === q && hit?.r === r) return { x: x + dx, y: y + dy, q, r };
        }
      }
    }
    return false;
  }, { candidates, needsOpenGround }, { timeout });
  try {
    return await match.jsonValue();
  } finally {
    await match.dispose();
  }
}

async function clickHex(page, candidates, needsOpenGround = false) {
  const pick = await visibleHex(page, candidates, needsOpenGround);
  await page.mouse.click(pick.x, pick.y);
  return pick;
}

async function bringUpCaravan(page) {
  const panel = page.locator('#target-name');
  if (!await panel.isVisible() || await panel.textContent() !== 'Travel caravan') {
    await page.locator('#caravan-toggle').click();
  }
  if (await target(page, 'Walk to caravan').isVisible()) {
    await target(page, 'Walk to caravan').click();
    await page.waitForFunction(() => tervainWildernessQA.state.accessCargo, null, { timeout });
    await settle(page);
  }
}

async function gather(page, coordinate, item, index, count) {
  await clickHex(page, [coordinate]);
  assert.equal(await page.locator('#target-name').textContent(), item);
  await target(page, 'Gather').click();
  await page.locator('#work-name').filter({ hasText: 'Gathering' }).waitFor({ timeout });
  await page.waitForFunction(({ index, count }) => tervainWildernessQA.state.pack[index] >= count,
    { index, count }, { timeout });
  await settle(page);
}

async function checkDesktop() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.goto(url.href);
    await page.locator('#start:enabled').waitFor({ timeout: 60000 });
    assert.equal(await page.locator('#seed').inputValue(), String(seed));
    await start(page, 'Start a journey');
    await page.waitForFunction(() => tervainWildernessQA.running, null, { timeout });
    const initial = await state(page);
    assert.equal(initial.seed, seed);
    assert.equal(initial.caravan.mode, 'parked');
    assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
    await snapshot(page, 'wilderness-start');

    await gather(page, [-3, 1], 'Standing timber', 0, 5);
    await bringUpCaravan(page);
    await page.locator('#pack-toggle').click();
    await page.getByRole('button', { name: 'Stow Timber', exact: true }).click();
    const cargo = await state(page);
    assert.equal(cargo.pack[0], 0);
    assert.equal(cargo.cargo[0], 5);
    await page.getByRole('button', { name: 'Take Timber', exact: true }).click();
    assert.equal((await state(page)).pack[0], 5);
    await page.locator('#drawer-close').click();

    await gather(page, [-1, -3], 'Stone outcrop', 1, 4);
    await page.locator('#build-toggle').click();
    await page.locator('[data-recipe="campfire"]').click();
    const fire = await clickHex(page, [[-1, 0], [-1, 1], [0, -1]], true);
    await page.waitForFunction(({ q, r }) => tervainWildernessQA.state.placements.some(
      place => place.kind === 'campfire' && place.q === q && place.r === r), fire, { timeout });
    const built = await state(page);
    assert.deepEqual(built.pack.slice(0, 2), [3, 2]);
    await snapshot(page, 'wilderness-construction');

    await bringUpCaravan(page);
    await page.locator('#pack-toggle').click();
    await page.getByRole('button', { name: 'Stow Timber', exact: true }).click();
    assert.equal((await state(page)).cargo[0], 3);
    await page.locator('#drawer-close').click();
    await target(page, 'Hitch').click();
    assert.equal((await state(page)).caravan.mode, 'hitched');

    const destination = await clickHex(page, [[8, -1], [7, 0], [7, 1], [7, -2], [8, 1], [6, 0]], true);
    try {
      await page.waitForFunction(({ q, r }) => {
        const { state } = tervainWildernessQA;
        return state.q === q && state.r === r && state.route.length === 0;
      }, destination, { timeout });
    } catch (error) {
      console.error('Caravan destination:', destination, 'Final state:', await state(page));
      await snapshot(page, 'wilderness-travel-failure');
      throw error;
    }
    const moved = await state(page);
    assert.ok(Math.hypot(moved.caravan.x - initial.caravan.x, moved.caravan.z - initial.caravan.z) > 4);
    assert.ok(moved.accessCargo);
    assert.equal(moved.cargo[0], 3);
    await bringUpCaravan(page);
    await target(page, 'Park').click();
    await target(page, 'Make camp').click();
    const camped = await state(page);
    assert.equal(camped.caravan.mode, 'camp');
    await snapshot(page, 'wilderness-caravan-camp');

    const scale = () => page.evaluate(() => {
      const game = tervainWildernessQA;
      const { q, r } = game.state;
      const a = game.project(q, r), b = game.project(q + 3, r);
      return Math.hypot(b[0] - a[0], b[1] - a[1]);
    });
    const beforeZoom = await scale();
    await page.mouse.move(670, 370);
    await page.mouse.wheel(0, 1200);
    await page.waitForFunction(before => {
      const game = tervainWildernessQA;
      const { q, r } = game.state;
      const a = game.project(q, r), b = game.project(q + 3, r);
      return Math.hypot(b[0] - a[0], b[1] - a[1]) < before * .75;
    }, beforeZoom, { timeout });
    assert.equal((await state(page)).speed, 0);
    await page.locator('#map-toggle').click();
    assert.equal(await page.locator('#map-toggle').getAttribute('aria-pressed'), 'true');
    await snapshot(page, 'wilderness-map');
    await page.locator('#map-toggle').click();

    await page.locator('#menu-toggle').click();
    await page.reload();
    await start(page, 'Continue journey');
    const continued = await state(page);
    assert.equal(continued.seed, seed);
    assert.equal(continued.caravan.mode, 'camp');
    assert.deepEqual(continued.placements, camped.placements);
    assert.deepEqual(continued.cargo, camped.cargo);
    assert.deepEqual(continued.pack, camped.pack);
    assert.ok(Math.hypot(continued.x - camped.x, continued.z - camped.z) < .02);
    assert.ok(Math.hypot(continued.caravan.x - camped.caravan.x, continued.caravan.z - camped.caravan.z) < .02);
    assert.equal(await page.evaluate(() => tervainWildernessQA.cell(-3, 1).resource), -1);
    console.log('Wilderness desktop passed seed, click selection, harvesting, cargo transfer, building, caravan travel, camp, zoom, map and reload.');
  } finally {
    await context.close();
  }
}

async function checkTouch() {
  const context = await browser.newContext({
    viewport: { width: 412, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.goto(url.href);
    await start(page, 'Start a journey');
    const pick = await visibleHex(page, [[-3, 1], [2, -3]]);
    await page.touchscreen.tap(pick.x, pick.y);
    assert.equal(await page.locator('#target-name').textContent(), 'Standing timber');
    assert.match(await page.locator('#controls').textContent(), /Tap to travel/);
    await target(page, 'Gather').tap();
    await page.waitForFunction(() => tervainWildernessQA.state.pack[0] >= 1, null, { timeout });
    await snapshot(page, 'wilderness-touch');
    console.log('Wilderness touch passed tap selection and harvesting on a phone-sized viewport.');
  } finally {
    await context.close();
  }
}

try {
  await checkDesktop();
  await checkTouch();
  assert.deepEqual(errors, [], 'The browser reports no script or asset errors');
} catch (error) {
  if (errors.length) console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
