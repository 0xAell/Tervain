import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const seed = 7243;
const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');
url.searchParams.set('seed', String(seed));
const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 120000 : 60000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const shot = (page, name) => shots && page.screenshot({ path: shots + '/' + name + '.png' });
const read = page => page.evaluate(() => tervainWildernessQA.state);
const line = page => page.locator('#road-line');
const market = (page, name) => page.getByRole('dialog', { name, exact: true });
const choice = (page, id) => page.locator('[data-choice="' + id + '"]');
const namedButton = (page, name) => page.getByRole('button', { name, exact: true });
const errors = [];

async function clickAtlas(page, q, r) {
  await namedButton(page, 'Map').click();
  const atlas = await page.locator('#atlas').boundingBox();
  assert.ok(atlas);
  const state = await read(page);
  const scale = atlas.height / 97;
  const x = atlas.x + atlas.width / 2 + (q - state.q + (r - state.r) / 2) * (.56 * .8660254 * 2) * scale;
  const y = atlas.y + atlas.height / 2 + (r - state.r) * .84 * scale;
  assert.ok(x > atlas.x && x < atlas.x + atlas.width && y > atlas.y && y < atlas.y + atlas.height,
    'The destination marker fits inside the expanded chart');
  await page.mouse.click(x, y);
}

async function clickWorld(page, target) {
  const point = await page.waitForFunction(target => {
    const game = tervainWildernessQA;
    const aim = target.fixture ? [0, 2.78] : [target.q, target.r];
    for (const lift of [.55, .27, .92, 1.26, .08]) {
      const [x, y] = game.project(...aim, lift);
      for (const [dx, dy] of [[0, 0], [-8, 0], [8, 0], [0, -8], [0, 8]]) {
        const screen = [x + dx, y + dy];
        if (document.elementFromPoint(...screen)?.id !== 'world') continue;
        const hit = game.pick(...screen);
        if (target.fixture ? hit?.fixture === target.fixture : hit?.stop === target.stop) return screen;
      }
    }
    return null;
  }, target, { timeout });
  await page.mouse.click(...await point.jsonValue());
  await point.dispose();
}

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url); });
  page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
  // The commission and hiring have their own complete playthroughs. Load their
  // outcomes here and use the ordinary world controls for everything thereafter.
  await page.addInitScript(seed => {
    const save = {
      version: 1, seed, x: 0, z: 0, cartX: .97, cartZ: 0, mode: 'parked',
      pack: [1, 2, 3], cargo: [4, 1, 2], toolLevel: 1,
      town: { charter: true, plans: true, animals: 3, delivered: [1, 1, 1, 1], labor: 12 },
      crew: { people: [{ id: 'leda', heard: true, hired: true }], discovered: [], rumors: ['nine-steps'] },
    };
    for (const key of ['tervain:wilderness:2', 'tervain:wilderness:preview:2']) {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, String(seed));
        localStorage.setItem(key + ':' + seed, JSON.stringify(save));
      }
    }
  }, seed);
  await page.goto(url.href);
  await namedButton(page, 'Continue journey').click({ timeout });
  const initial = await read(page);
  const alderreach = initial.trade.stops.find(stop => stop.id === 'alderreach');
  const larkspur = initial.trade.stops.find(stop => stop.id === 'larkspur');
  assert.ok(alderreach && larkspur && alderreach.waterQ != null && alderreach.waterR != null);
  assert.equal(initial.voyage.pilot, 'Leda Marr');
  assert.equal(initial.voyage.animals, 2);

  await namedButton(page, 'Find home').click();
  await page.waitForFunction(() => tervainWildernessQA.state.interior != null, null, { timeout });
  await namedButton(page, 'Walk to chart').click();
  await namedButton(page, 'Plot course').click({ timeout });
  await page.waitForFunction(() => {
    const { q, r, voyage } = tervainWildernessQA.state;
    return !voyage.moving && q === voyage.launchQ && r === voyage.launchR;
  }, null, { timeout });
  await page.getByRole('region', { name: 'Next step' }).getByRole('button', { name: 'Rig for the river', exact: true }).click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.form === 'ship', null, { timeout });

  await clickAtlas(page, alderreach.waterQ, alderreach.waterR);
  await page.waitForFunction(({ waterQ, waterR }) => {
    const { moving, destinationQ, destinationR } = tervainWildernessQA.state.voyage;
    return moving && destinationQ === waterQ && destinationR === waterR;
  }, alderreach, { timeout });
  await page.waitForFunction(({ waterQ, waterR }) => {
    const { q, r, voyage } = tervainWildernessQA.state;
    return q === waterQ && r === waterR && !voyage.moving;
  }, alderreach, { timeout });
  assert.equal(await page.locator('#guide-title').textContent(), 'Bring supplies to the landing');
  await namedButton(page, 'Speak to the clerk').click({ timeout });
  await market(page, 'Nessa Pell').waitFor({ timeout });
  await page.locator('#road-market').filter({ hasText: /river fish in stock/ }).waitFor({ timeout });

  const docked = await read(page);
  const demand = docked.trade.dialogue.stock.find(row => row.id === 'wood');
  await choice(page, 'trade-sell-wood').click();
  await line(page).filter({ hasText: 'Delivered timber at Alderreach Quay. Received 3 crowns.' }).waitFor({ timeout });
  const sold = await read(page);
  assert.equal(sold.pack[0], docked.pack[0], 'The ship’s cargo supplied the order ahead of the pack');
  assert.equal(sold.cargo[0], docked.cargo[0] - 1);
  assert.equal(sold.town.coins, docked.town.coins + 3);
  assert.equal(sold.trade.dialogue.stock.find(row => row.id === 'wood').receivable, demand.receivable - 1);
  assert.ok(sold.trade.supplied.includes('alderreach'));

  const fish = sold.trade.dialogue.stock.find(row => row.id === 'fish');
  assert.ok(fish.stock > 0);
  await choice(page, 'trade-buy-fish').click();
  await line(page).filter({ hasText: "Bought river fish for 2 crowns. It's in your provision locker." }).waitFor({ timeout });
  const bought = await read(page);
  assert.equal(bought.voyage.fish, sold.voyage.fish + 1);
  assert.equal(bought.town.coins, sold.town.coins - 2);
  assert.equal(bought.trade.dialogue.stock.find(row => row.id === 'fish').stock, fish.stock - 1);
  await shot(page, 'trade-alderreach-receipt');

  await namedButton(page, 'Leave conversation').click();
  await page.locator('#menu-toggle').click();
  await page.reload();
  await namedButton(page, 'Continue journey').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.running, null, { timeout });
  const restored = await read(page);
  assert.deepEqual([restored.q, restored.r], [alderreach.waterQ, alderreach.waterR]);
  assert.equal(restored.voyage.form, 'ship');
  assert.equal(restored.voyage.fish, bought.voyage.fish);
  assert.equal(restored.town.coins, bought.town.coins);
  assert.deepEqual(restored.cargo, bought.cargo);
  assert.deepEqual(restored.trade.receipts.filter(row => row.direction !== 'freight'),
    bought.trade.receipts.filter(row => row.direction !== 'freight'));
  const memories = await page.evaluate(seed => ['tervain:wilderness:2', 'tervain:wilderness:preview:2'].some(key => {
    const stored = JSON.parse(localStorage.getItem(key + ':' + seed) ?? 'null');
    return stored?.crew?.sharedMemories?.includes('order:alderreach') && stored.crew.sharedMemories.includes('sailed');
  }), seed);
  assert.ok(memories, 'The log retains both the voyage and the shared delivery');
  await namedButton(page, 'Journal').click();
  await page.locator('#journal').getByRole('heading', { name: 'Trading record' }).waitFor();
  await page.locator('#journal').getByText('Delivered timber at Alderreach Quay. Received 3 crowns.').waitFor();
  await page.locator('#journal').getByText("Bought river fish for 2 crowns. It's in your provision locker.").waitFor();
  await shot(page, 'trade-restored-journal');
  await namedButton(page, 'Close journal').click();

  await clickWorld(page, { fixture: 'door' });
  await page.waitForFunction(() => !tervainWildernessQA.state.interior, null, { timeout });
  await namedButton(page, 'Journal').click();
  const larkspurEntry = page.locator('#journal article').filter({ hasText: 'Larkspur Exchange' });
  await larkspurEntry.getByRole('button', { name: 'Visit market', exact: true }).click();
  await market(page, 'Rina Ashby').waitFor({ timeout });
  await namedButton(page, 'Leave conversation').click();
  await clickWorld(page, { q: larkspur.q, r: larkspur.r, stop: larkspur.id });
  await page.locator('#target-name').filter({ hasText: 'Larkspur Exchange' }).waitFor({ timeout });
  await page.keyboard.press('f');
  await market(page, 'Rina Ashby').waitFor({ timeout });
  const land = await read(page);
  await choice(page, 'trade-sell-wood').click();
  await line(page).filter({ hasText: 'Delivered timber at Larkspur Exchange. Received 2 crowns.' }).waitFor({ timeout });
  const final = await read(page);
  assert.equal(final.pack[0], land.pack[0] - 1);
  assert.deepEqual(final.cargo, land.cargo);
  assert.equal(final.town.coins, land.town.coins + 2);
  assert.ok(final.trade.supplied.includes('larkspur'));
  await shot(page, 'trade-larkspur-on-foot');
  await namedButton(page, 'Leave conversation').click();
  await page.locator('#menu-toggle').click();
  await page.reload();
  await namedButton(page, 'Continue journey').click({ timeout });
  await page.waitForFunction(() => tervainWildernessQA.running, null, { timeout });
  const ashore = await read(page);
  assert.equal(ashore.interior, null, 'Reload keeps the player ashore while the ship is moored elsewhere');
  assert.deepEqual([ashore.q, ashore.r], [final.q, final.r]);
  assert.deepEqual([ashore.caravan.x, ashore.caravan.z], [final.caravan.x, final.caravan.z]);
  assert.ok(ashore.trade.supplied.includes('alderreach') && ashore.trade.supplied.includes('larkspur'));
  assert.deepEqual(errors, []);
  console.log('Trade passed charting and mooring at Alderreach, selling cargo, buying fish, restoring the journal and crew record, supplying Larkspur on foot, and reloading ashore while the ship stayed moored.');
} catch (error) {
  if (errors.length) console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
