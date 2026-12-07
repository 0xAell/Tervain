import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');
url.searchParams.set('seed', '7243');
const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90000 : 30000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});
const screenshots = process.env.SHOTS;
if (screenshots) await mkdir(screenshots, { recursive: true });
const shot = (page, name) => screenshots ? page.screenshot({ path: screenshots + '/' + name + '.png' }) : Promise.resolve();
const state = page => page.evaluate(() => tervainWildernessQA.state);
const errors = [];

async function footprint(page, fixture) {
  return page.waitForFunction(fixture => {
    const coordinates = {
      door: [0, 2.78], chart: [.85, -2.1], bunk: [.85, -.9], chest: [.85, 1],
      galley: [-.85, -.9], helm: [0, -2.65], bench: [-.85, 1],
    };
    const [x, z] = coordinates[fixture];
    const game = tervainWildernessQA;
    for (const y of [.55, .25, .92, .1]) {
      const at = game.project(x, z, y);
      const [cx, cy] = at;
      for (const [dx, dy] of [[0, 0], [-8, 0], [8, 0], [0, -8], [0, 8]]) {
        const point = [cx + dx, cy + dy];
        if (document.elementFromPoint(...point)?.id === 'world' && game.pick(...point)?.fixture === fixture) return point;
      }
    }
    return null;
  }, fixture, { timeout });
}

async function selectFixture(page, fixture, contact = true) {
  await page.mouse.click(...await (await footprint(page, fixture)).jsonValue());
  if (contact) await page.waitForFunction(fixture => tervainWildernessQA.state.interior?.contact === fixture, fixture, { timeout });
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
  // Greybank and recruitment playthroughs separately earn the commission and pilot in-world.
  // This fixture isolates the handoff from that commission into the vessel's ordinary controls.
  await page.addInitScript(() => {
    const prefix = 'tervain:wilderness';
    const save = {
      version: 1, seed: 7243, x: 0, z: 0, cartX: .97, cartZ: 0, mode: 'parked',
      pack: [2, 2, 3], cargo: [4, 1, 2], toolLevel: 1,
      town: { charter: true, plans: true, animals: 3, delivered: [1, 1, 1, 1], labor: 12 },
      crew: { people: [{ id: 'leda', heard: true, hired: true }], discovered: [], rumors: ['nine-steps'] },
    };
    for (const key of [prefix + ':2', prefix + ':preview:2']) {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, '7243');
        localStorage.setItem(key + ':7243', JSON.stringify(save));
      }
    }
  });
  await page.goto(url.href);
  await page.getByRole('button', { name: 'Continue journey', exact: true }).click({ timeout });
  await page.getByRole('button', { name: 'Find home', exact: true }).click();
  await page.waitForFunction(() => tervainWildernessQA.state.interior != null, null, { timeout });
  await shot(page, 'vessel-wagon-cabin');

  await page.getByRole('button', { name: 'Walk to chart', exact: true }).click();
  await page.waitForFunction(() => tervainWildernessQA.state.interior.contact === 'chart', null, { timeout });
  await page.getByRole('button', { name: 'Plot course', exact: true }).click();
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.moving, null, { timeout });
  const aboard = await state(page);
  assert.equal(aboard.voyage.pilot, 'Leda Marr');

  await selectFixture(page, 'chest');
  assert.equal(await page.locator('#pack-view').isVisible(), true);
  await page.getByRole('button', { name: 'Stow Timber', exact: true }).click();
  assert.equal((await state(page)).cargo[0], 6);
  assert.equal((await state(page)).voyage.moving, true);
  await page.locator('#drawer-close').click();

  await selectFixture(page, 'bunk');
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.rested, null, { timeout });
  await page.getByRole('button', { name: 'Rig for the river', exact: true }).click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.refitProgress > .05, null, { timeout });
  await page.reload();
  await page.getByRole('button', { name: 'Continue journey', exact: true }).click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.refitProgress > .05, null, { timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.form === 'ship', null, { timeout });
  const launched = await state(page);
  assert.equal(launched.voyage.animals, 2);
  assert.deepEqual(launched.cargo, [6, 1, 2]);
  assert.equal(launched.voyage.rested, true);
  await shot(page, 'vessel-ship-cabin');

  await selectFixture(page, 'chart');
  await page.locator('#target-actions').getByRole('button', { name: /^Fish/ }).click();
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.fish === 1, null, { timeout });
  await selectFixture(page, 'galley');
  await page.locator('#target-actions').getByRole('button', { name: /^Cook a fish/ }).click();
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.meals === 1, null, { timeout });
  await page.locator('#target-actions').getByRole('button', { name: /^Eat a meal/ }).click();
  assert.equal((await state(page)).voyage.meals, 0);

  await selectFixture(page, 'chart');
  await page.locator('#target-actions').getByRole('button', { name: /^Open chart/ }).click();
  const click = await page.evaluate(() => {
    const game = tervainWildernessQA;
    const { q, r } = game.state;
    const map = document.querySelector('#atlas').getBoundingClientRect();
    const scale = map.height / 97;
    const at = [];
    for (let dr = -5; dr <= 5; dr++) for (let dq = -5; dq <= 5; dq++) {
      const d = Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
      if (d >= 3 && d <= 5 && game.cell(q + dq, r + dr).biome === 0) at.push({ dq, dr, d });
    }
    const { dq, dr } = at.sort((a, b) => a.d - b.d)[0];
    return [map.left + map.width / 2 + (dq + dr / 2) * scale * .56 * .8660254 * 2,
      map.top + map.height / 2 + dr * scale * .84];
  });
  await page.mouse.click(...click);
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.moving, null, { timeout });
  await page.waitForFunction(() => !tervainWildernessQA.state.voyage.moving, null, { timeout });
  const travelled = await state(page);
  assert.ok(Math.hypot(travelled.x - launched.x, travelled.z - launched.z) > 2);
  assert.equal(travelled.voyage.form, 'ship');
  if (screenshots) await writeFile(screenshots + '/vessel-final-state.json', JSON.stringify(travelled, null, 2));
  assert.deepEqual(errors, []);
  console.log('Vessel passed boarding, pilot routing, moving interior, cargo stow, restful bunk, refit save and reload, fish, cooking, and sailing from the chart.');
} catch (error) {
  if (errors.length) console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
