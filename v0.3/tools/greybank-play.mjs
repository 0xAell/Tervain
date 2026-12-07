import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
const seed = 7243;
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');
url.searchParams.set('seed', String(seed));
url.searchParams.delete('sandbox');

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
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url);
});
page.on('response', response => {
  if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
});

const state = () => page.evaluate(() => tervainWildernessQA.state);
const choice = id => page.locator(`#road-choices button[data-choice="${id}"]`);
const target = name => page.locator('#target-actions').getByRole('button', { name, exact: true });
const snap = file => shots ? page.screenshot({ path: join(shots, file + '.png') }) : Promise.resolve();
const input = (name) => page.getByRole('button', { name, exact: true }).click({ timeout: 60000 });
const settle = () => page.waitForFunction(() => {
  const { route, speed, work } = tervainWildernessQA.state;
  return route.length === 0 && speed < .05 && !work;
}, null, { timeout });

async function clickHex(q, r, pointer = 'left') {
  const point = await page.waitForFunction(({ q, r }) => {
    const game = tervainWildernessQA;
    for (const lift of [.2, .5, .85, 1.1, 0, 1.5]) {
      const [x, y] = game.project(q, r, lift);
      for (const [dx, dy] of [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6], [-12, 0], [12, 0]]) {
        if (document.elementFromPoint(x + dx, y + dy)?.id !== 'world') continue;
        const hit = game.pick(x + dx, y + dy);
        if (hit?.q === q && hit?.r === r) return [x + dx, y + dy];
      }
    }
    return false;
  }, { q, r }, { timeout });
  try {
    const [x, y] = await point.jsonValue();
    await page.mouse.click(x, y, { button: pointer });
  } finally {
    await point.dispose();
  }
}

async function closeDialogue() {
  if (await page.locator('#road-dialogue-close').isVisible()) await page.locator('#road-dialogue-close').click();
}

async function openSite(id) {
  await closeDialogue();
  const site = (await state()).town.sites.find(entry => entry.id === id);
  assert.ok(site, `Unknown Greybank site ${id}`);
  await clickHex(site.q, site.r, 'right');
  await page.locator('#road-speaker').filter({ hasText: site.name }).waitFor({ timeout });
}

async function gather(q, r, name, slot, minimum) {
  await closeDialogue();
  await clickHex(q, r);
  await page.locator('#target-name').filter({ hasText: name }).waitFor({ timeout });
  await target('Gather').click({ timeout });
  await page.waitForFunction(({ slot, minimum }) => tervainWildernessQA.state.pack[slot] >= minimum,
    { slot, minimum }, { timeout });
  await settle();
}

async function craft(site, command, result, quantity = 1) {
  await openSite(site);
  await choice(command).click({ timeout });
  await page.waitForFunction(({ result, quantity }) => {
    const entry = tervainWildernessQA.state.town.items.find(item => item.id === result);
    return entry?.count >= quantity;
  }, { result, quantity }, { timeout });
  await settle();
}

async function reload() {
  await closeDialogue();
  await page.locator('#menu-toggle').click();
  await page.reload();
  await input('Continue journey');
  await page.waitForFunction(() => tervainWildernessQA.running, null, { timeout });
}

try {
  await page.goto(url.href);
  await page.locator('#start:enabled').waitFor({ timeout: 60000 });
  assert.equal(await page.locator('#seed').inputValue(), String(seed));
  await input('Start a journey');
  const initial = await state();
  assert.equal(initial.seed, seed);
  assert.equal(initial.town.name, 'Greybank');
  assert.equal(initial.town.target, 'joren');
  assert.equal(initial.caravan.mode, 'unbuilt');
  assert.ok(!initial.accessCargo);
  await snap('greybank-arrival');

  await openSite('joren');
  await choice('town-charter').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.town.charter, null, { timeout });
  assert.equal((await state()).town.coins, 2);
  await snap('greybank-charter');
  await closeDialogue();
  await page.mouse.move(760, 455);
  await page.mouse.wheel(0, 1000);

  await openSite('hesta');
  await choice('town-plan').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.town.plans, null, { timeout });
  await gather(-3, 1, 'Standing timber', 0, 5);
  await gather(2, -3, 'Standing timber', 0, 10);

  await openSite('sawmill');
  await choice('craft-boards').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.town.recipes.find(recipe => recipe.id === 'craft-boards')?.progress === 1,
    null, { timeout });
  await page.locator('#work-cancel').click({ timeout });
  assert.equal((await state()).pack[0], 7);
  await reload();
  assert.equal((await state()).town.recipes.find(recipe => recipe.id === 'craft-boards').progress, 1);
  await page.mouse.move(760, 455);
  await page.mouse.wheel(0, 1000);
  await openSite('sawmill');
  assert.match(await choice('craft-boards').textContent(), /Resume/);
  await choice('craft-boards').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.town.items.some(item => item.id === 'boards' && item.count === 3),
    null, { timeout });
  assert.equal((await state()).pack[0], 7);
  await craft('sawmill', 'craft-boards', 'boards', 6);
  await craft('sawmill', 'craft-boards', 'boards', 9);
  await craft('forge', 'craft-rivets', 'rivets', 2);
  await craft('sawmill', 'craft-frame', 'frame');
  console.log('Greybank charter, gathering, paid bench work, and reserved-batch reload passed.');

  await openSite('yard');
  await choice('town-supply-build').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.town.project.labor === 3, null, { timeout });
  const partial = (await state()).town.project;
  assert.equal(partial.funded, 3);
  assert.equal(partial.required, 12);
  await snap('greybank-framing');

  await gather(0, 3, 'River reeds', 2, 6);
  await gather(-1, -3, 'Stone outcrop', 1, 4);
  await craft('loom', 'craft-canvas', 'canvas');
  await craft('forge', 'craft-wheels', 'wheels');
  await craft('hesta', 'craft-fittings', 'fittings');
  assert.equal((await state()).town.coins, 8);
  await openSite('yard');
  await choice('town-supply-build').click({ timeout });
  await page.waitForFunction(() => {
    const { town, work } = tervainWildernessQA.state;
    return town.project.labor === 11 && !work;
  }, null, { timeout });
  assert.equal((await state()).caravan.mode, 'unbuilt');

  await openSite('asha');
  await choice('town-buy-juniper').click({ timeout });
  await choice('town-buy-flint').click({ timeout });
  const team = (await state()).town;
  assert.deepEqual(team.animals, ['Juniper', 'Flint']);
  assert.equal(team.coins, 2);
  assert.equal(await choice('town-buy-juniper').isDisabled(), true);
  await snap('greybank-stockyard');
  await openSite('yard');
  await choice('town-build').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.town.caravanReady, null, { timeout });
  const commissioned = await state();
  assert.equal(commissioned.town.project.labor, 12);
  assert.equal(commissioned.caravan.mode, 'parked');
  assert.ok(commissioned.town.project.materials.every(entry => entry.count === entry.needed));
  await snap('greybank-commissioned');
  await reload();
  const restored = await state();
  assert.deepEqual(restored.town.animals, commissioned.town.animals);
  assert.deepEqual(restored.town.project, commissioned.town.project);
  assert.equal(restored.caravan.mode, 'parked');
  assert.equal(restored.caravan.x, commissioned.caravan.x);
  assert.equal(restored.caravan.z, commissioned.caravan.z);
  assert.deepEqual(errors, [], 'The browser reports no script or asset errors');
  console.log('Greybank partial and completed project funding, two purchased yaks, and the commissioned caravan reload passed.');
} catch (error) {
  await snap('greybank-failure').catch(() => {});
  console.error('Greybank status:', await state().then(({ q, r, town, work, notice, route }) =>
    ({ q, r, stage: town?.objective, dialogue: town?.dialogue, work, notice, route })).catch(() => null));
  if (errors.length) console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
