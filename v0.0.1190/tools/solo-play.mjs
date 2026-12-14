import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:45762/Tervain/v0.0.1190/solo.html');
const seed = 17392026;
base.searchParams.set('qa', '1');
base.searchParams.set('seed', String(seed));
base.searchParams.set('mute', '1');
const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90_000 : 45_000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: [
    '--mute-audio',
    '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : []),
  ],
});

const errors = new Set();

function monitor(page) {
  page.on('pageerror', error => errors.add(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.add(message.text() + ' ' + message.location().url);
  });
  page.on('requestfailed', request => errors.add(request.failure()?.errorText + ' ' + request.url()));
  page.on('response', response => {
    if (response.status() >= 400) errors.add(response.status() + ' ' + response.url());
  });
}

// Read-only camera and picking helpers find screen coordinates for real pointer input.
async function screenPosition(page, target) {
  const handle = await page.waitForFunction(({ q, r, ground }) => {
    const qa = window.tervainSoloQA;
    if (!qa) return null;
    const lifts = ground ? [0] : [.68, .36, 1.05, .08, 1.55, 0];
    const offsets = [[0, 0], [-5, 0], [5, 0], [0, -6], [0, 6], [9, -6], [-9, -6]];
    for (const lift of lifts) {
      const [cx, cy] = qa.project(q, r, lift);
      for (const [dx, dy] of offsets) {
        const x = Math.round(cx + dx), y = Math.round(cy + dy);
        if (document.elementFromPoint(x, y)?.id !== 'solo-world') continue;
        const hit = qa.pick(x, y);
        if (hit?.q === q && hit?.r === r) return [x, y];
      }
    }
    return null;
  }, target, { timeout });
  try {
    return await handle.jsonValue();
  } finally {
    await handle.dispose();
  }
}

async function enter(page, name) {
  await page.getByRole('button', { name, exact: true }).click({ timeout });
  await page.locator('#solo-hud').waitFor({ state: 'visible', timeout });
  await page.waitForFunction(() => !!window.tervainSoloQA?.state?.player, null, { timeout });
  const mute = page.getByRole('button', { name: 'Mute sound', exact: true });
  if (await mute.isVisible()) await mute.click();
  await page.getByRole('button', { name: 'Unmute sound', exact: true }).waitFor({ timeout });
}

async function waitForPack(page, item, count) {
  await page.waitForFunction(({ item, count }) => (
    window.tervainSoloQA.state.pack.find(stack => stack.item === item)?.count ?? 0
  ) >= count, { item, count }, { timeout });
}

async function gather(page, node, count, shortcut = false) {
  const selected = page.getByRole('region', { name: 'Selected object' });
  const [x, y] = await screenPosition(page, node);
  if (shortcut) await page.mouse.move(x, y);
  else await page.mouse.click(x, y);
  await selected.getByRole('heading', { name: node.heading, exact: true }).waitFor({ timeout });
  if (shortcut) await page.keyboard.press('f');
  else await selected.getByRole('button', { name: node.action, exact: true }).click();
  await waitForPack(page, node.item, count);
  const stop = page.getByRole('button', { name: 'Stop work', exact: true });
  if (await stop.isVisible()) await stop.click();
  await page.waitForFunction(() => !window.tervainSoloQA.state.work, null, { timeout });
}

function rowControl(page, name, label) {
  return page.locator('#solo-drawer .solo-row')
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByRole('button', { name: label, exact: true });
}

const state = page => page.evaluate(() => window.tervainSoloQA.state);

let page;
try {
  const session = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  page = await session.newPage();
  monitor(page);
  page.setDefaultTimeout(timeout);
  const opened = await page.goto(base.href, { waitUntil: 'domcontentloaded' });
  assert.ok(opened?.ok(), 'The settlement page loads successfully');
  await enter(page, 'Enter settlement');
  const initial = await state(page);
  assert.equal(initial.seed, seed);
  assert.deepEqual(initial.pack, []);
  assert.deepEqual(initial.placements, []);
  await page.getByRole('region', { name: 'Next step' })
    .getByRole('heading', { name: 'Make your first tool', exact: true }).waitFor();
  console.log('PASS fresh settlement and contextual starter objective');

  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 840);
  await gather(page, { q: -5, r: 1, item: 1, heading: 'Standing timber', action: 'Gather timber' }, 4, true);
  await gather(page, { q: 3, r: 3, item: 2, heading: 'Fieldstone outcrop', action: 'Gather fieldstone' }, 3);
  await gather(page, { q: 8, r: 3, item: 3, heading: 'River reeds', action: 'Gather reeds' }, 2);
  assert.notDeepEqual((await state(page)).player, initial.player);
  console.log('PASS scene hover + F and selected-object controls walk to and gather real resources');

  const controls = page.getByRole('navigation', { name: 'Game controls' });
  await controls.getByRole('button', { name: 'Craft', exact: true }).click();
  await rowControl(page, 'Carve a Wooden Mallet', 'Craft').click();
  await waitForPack(page, 8, 1);
  await rowControl(page, 'Braid Binding Cord', 'Craft').click();
  await waitForPack(page, 7, 2);
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  console.log('PASS handcrafting a mallet and binding cord with gathered inputs');

  const claim = { q: 4, r: 2, ground: true };
  const parcel = await page.evaluate(({ q, r }) => window.tervainSoloQA.tile(q, r), claim);
  assert.equal(parcel.resource, 0);
  assert.ok(parcel.biome >= 2 && parcel.biome <= 6, 'The claim parcel is dry');
  await controls.getByRole('button', { name: 'Build', exact: true }).click();
  await rowControl(page, 'Claim Stake', 'Place plan').click();
  await page.mouse.click(...await screenPosition(page, claim));
  await page.waitForFunction(({ q, r }) => window.tervainSoloQA.state.placements.some(
    site => site.kind === 'claim' && site.stage === 'project' && site.q === q && site.r === r
  ), claim, { timeout });
  const target = page.getByRole('region', { name: 'Selected object' });
  await target.getByRole('button', { name: 'Deliver supplies', exact: true }).click();
  await page.waitForFunction(() => window.tervainSoloQA.state.placements[0]?.funded === 4, null, { timeout });
  await target.getByRole('button', { name: 'Work project', exact: true }).click();
  await page.waitForFunction(() => window.tervainSoloQA.state.placements[0]?.stage === 'complete', null, { timeout });
  const built = await state(page);
  assert.deepEqual(built.placements[0].delivered, [2, 2, 1]);
  console.log('PASS staking, delivering real materials, and working the claim to completion');

  await controls.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Save now', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Settlement saved.' }).waitFor();
  await page.waitForLoadState('networkidle', { timeout });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enter(page, 'Continue settlement');
  const resumed = await state(page);
  assert.deepEqual(resumed.placements, built.placements);
  assert.deepEqual(resumed.pack, built.pack);
  assert.equal(resumed.player.q, built.player.q);
  assert.equal(resumed.player.r, built.player.r);
  await page.getByRole('region', { name: 'Next step' })
    .getByRole('heading', { name: 'Set up the homestead', exact: true }).waitFor();
  console.log('PASS saved browser reload restores the claim, material balances, and next objective');

  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 800);
  await gather(page, { q: -3, r: -2, item: 6, heading: 'Wild berries', action: 'Gather berries' }, 4);
  await gather(page, { q: -5, r: 1, item: 1, heading: 'Standing timber', action: 'Gather timber' }, 3);
  const market = (await state(page)).sites.find(site => site.id === 'commons-market');
  assert.ok(market, 'Mara has a real site in the commons');
  await page.mouse.click(...await screenPosition(page, market));
  await target.getByRole('button', { name: 'Trade', exact: true }).click();
  await page.locator('#solo-drawer-title').getByText('Mara Fen', { exact: true }).waitFor();
  const beforeSale = await state(page);
  const berries = beforeSale.market.lines.find(line => line.item === 6);
  await rowControl(page, 'Berries', 'Sell').click({ modifiers: ['Shift'] });
  const sold = await state(page);
  const soldBerries = sold.market.lines.find(line => line.item === 6);
  assert.equal(sold.crowns, berries.sellLimit * berries.sellPrice);
  assert.equal(soldBerries.stock, berries.stock + berries.sellLimit);
  await rowControl(page, 'Fieldstone', 'Buy').click();
  const bought = await state(page);
  const stone = sold.market.lines.find(line => line.item === 2);
  assert.equal(bought.crowns, sold.crowns - stone.buyPrice);
  assert.equal(bought.market.lines.find(line => line.item === 2).stock, stone.stock - 1);
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  console.log('PASS live market charges crowns, takes goods into stock, and records both directions');

  const bench = (await state(page)).sites.find(site => site.id === 'settlement-bench');
  await page.mouse.click(...await screenPosition(page, bench));
  await target.getByRole('button', { name: 'Use bench', exact: true }).click();
  await page.locator('#solo-drawer-title').getByText('Common workbench', { exact: true }).waitFor();
  const beforeQueue = (await state(page)).pack.find(entry => entry.item === 1).count;
  await rowControl(page, 'Cut Planks', 'Queue').click();
  const reserved = await state(page);
  assert.equal(reserved.pack.find(entry => entry.item === 1)?.count ?? 0, beforeQueue - 3);
  assert.equal(reserved.workshop.jobs[0].status, 'processing');
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await controls.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Save now', exact: true }).click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enter(page, 'Continue settlement');
  assert.equal((await state(page)).crowns, bought.crowns);
  await page.mouse.click(...await screenPosition(page, bench));
  await target.getByRole('button', { name: 'Use bench', exact: true }).click();
  await page.getByRole('button', { name: 'Collect', exact: true }).click({ timeout });
  const finished = await state(page);
  assert.equal(finished.pack.find(entry => entry.item === 11)?.count, 3);
  assert.equal(finished.workshop.jobs.length, 0);
  console.log('PASS queued planks reserve supplies, mature across reload, and can be collected exactly once');

  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 700);
  await gather(page, { q: -5, r: 1, item: 1, heading: 'Standing timber', action: 'Gather timber' }, 2);
  await gather(page, { q: 3, r: 3, item: 2, heading: 'Fieldstone outcrop', action: 'Gather fieldstone' }, 2);
  await page.mouse.click(...await screenPosition(page, bench));
  await target.getByRole('button', { name: 'Use bench', exact: true }).click();
  await rowControl(page, 'Carve a Wooden Spade', 'Craft').click();
  await waitForPack(page, 22, 1);
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  const grade = await page.evaluate(() => {
    const game = window.tervainSoloQA;
    const { q, r } = game.state.player;
    for (let ring = 2; ring <= 6; ring++) {
      for (let dr = -ring; dr <= ring; dr++) for (let dq = -ring; dq <= ring; dq++) {
        if (Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)) !== ring) continue;
        const tile = game.tile(q + dq, r + dr);
        if (!game.preview('grade', tile.q, tile.r, 'lower')) return { ...tile, ground: true };
      }
    }
    return null;
  });
  assert.ok(grade, 'The nearby claim contains a workable dry grade');
  await controls.getByRole('button', { name: 'Build', exact: true }).click();
  await rowControl(page, 'Remove soil', 'Select').click();
  await page.mouse.click(...await screenPosition(page, grade));
  await waitForPack(page, 21, 1);
  const cut = await page.evaluate(({ q, r }) => window.tervainSoloQA.tile(q, r).y, grade);
  assert.ok(Math.abs(grade.y - cut - .16) < .0001, 'A spade stroke changes the terrain by one soil layer');
  await rowControl(page, 'Gravel Path', 'Place plan').click();
  await page.mouse.click(...await screenPosition(page, grade));
  await page.waitForFunction(({ q, r }) => window.tervainSoloQA.state.placements.some(
    site => site.kind === 'trail' && site.stage === 'project' && site.q === q && site.r === r
  ), grade, { timeout });
  await target.getByRole('button', { name: 'Deliver supplies', exact: true }).click();
  await target.getByRole('button', { name: 'Work project', exact: true }).click();
  await page.waitForFunction(({ q, r }) => window.tervainSoloQA.state.placements.some(
    site => site.kind === 'trail' && site.stage === 'complete' && site.q === q && site.r === r
  ), grade, { timeout });
  await controls.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Save now', exact: true }).click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enter(page, 'Continue settlement');
  const road = (await state(page)).placements.find(site => site.kind === 'trail');
  assert.deepEqual([road.q, road.r, road.stage], [grade.q, grade.r, 'complete']);
  assert.equal(await page.evaluate(({ q, r }) => window.tervainSoloQA.tile(q, r).y, grade), cut);
  await page.waitForLoadState('networkidle', { timeout });
  assert.deepEqual([...errors], [], 'The browser reports no script or network errors');
  console.log('PASS spade lowers actual terrain, soil enters the pack, and the graded gravel path survives reload');
} catch (error) {
  if (page) {
    const detail = await page.evaluate(() => {
      const state = window.tervainSoloQA?.state;
      return {
        player: state?.player,
        pack: state?.pack,
        projects: state?.placements,
        work: state?.work,
        notice: document.querySelector('#solo-notice')?.textContent,
        boot: document.querySelector('#solo-load-text')?.textContent,
      };
    }).catch(() => null);
    console.error(JSON.stringify({ detail, browserErrors: [...errors] }, null, 2));
  }
  throw error;
} finally {
  await browser.close();
}
