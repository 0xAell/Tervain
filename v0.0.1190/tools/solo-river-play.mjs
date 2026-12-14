import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const fixture = JSON.parse(await readFile(new URL('../tests/fixtures/solo-river-start.json', import.meta.url), 'utf8'));
const seed = fixture.seed;
const url = new URL(process.argv[2] ?? 'http://127.0.0.1:45762/Tervain/v0.0.1190/solo.html');
for (const [key, value] of [['qa', '1'], ['mute', '1'], ['seed', String(seed)]]) url.searchParams.set(key, value);

const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90_000 : 45_000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(timeout);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(data => {
    const key = 'tervain:solo:1:' + data.seed;
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
  }, fixture);
  const state = () => page.evaluate(() => window.tervainSoloQA.state);
  const target = page.getByRole('region', { name: 'Selected object' });

  async function clickTile(tile, hull = false) {
    const coordinates = await page.waitForFunction(({ tile, hull }) => {
      const game = window.tervainSoloQA;
      const aims = hull ? [game.projectBoat(), game.project(tile.q, tile.r, .24)] :
        [game.project(tile.q, tile.r, 0), game.project(tile.q, tile.r, .12)];
      for (const aim of aims.filter(Boolean)) {
        for (const [dx, dy] of [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6], [11, -6], [-11, -6]]) {
          const x = Math.round(aim[0] + dx), y = Math.round(aim[1] + dy);
          if (document.elementFromPoint(x, y)?.id !== 'solo-world') continue;
          const hit = game.pick(x, y);
          if (hit?.q === tile.q && hit?.r === tile.r && (hit.kind === 'boat') === hull) return [x, y];
        }
      }
      return null;
    }, { tile, hull }, { timeout });
    await page.mouse.click(...await coordinates.jsonValue());
    await coordinates.dispose();
  }

  async function awaitArrival(tile, aboard) {
    await page.waitForFunction(({ tile, aboard }) => {
      const { player, boat } = window.tervainSoloQA.state;
      return !!boat?.aboard === aboard && player.q === tile.q && player.r === tile.r && player.speed < .06;
    }, { tile, aboard }, { timeout });
  }

  await page.goto(url.href);
  await page.getByRole('button', { name: 'Continue settlement', exact: true }).click({ timeout });
  const bank = (await state()).player;
  const destinations = await page.evaluate(bank => {
    const game = window.tervainSoloQA;
    const steps = [[1, -1], [0, 1], [-1, 1], [1, 0], [0, -1], [-1, 0]];
    const neighbors = ({ q, r }) => steps.map(([x, z]) => game.tile(q + x, r + z));
    for (const launch of neighbors(bank).filter(tile => !game.preview('launch', tile.q, tile.r, 'punt'))) {
      const visited = new Set([launch.q + '/' + launch.r]);
      const water = [{ tile: launch, hops: 0 }];
      for (let i = 0; i < water.length; i++) {
        const { tile, hops } = water[i];
        if (hops >= 3 && tile.y <= -.24) return { launch, fishing: tile };
        if (hops === 6) continue;
        for (const next of neighbors(tile)) {
          const key = next.q + '/' + next.r;
          if (visited.has(key) || next.biome >= 2 || next.y >= -.06) continue;
          visited.add(key);
          water.push({ tile: next, hops: hops + 1 });
        }
      }
    }
    return null;
  }, bank);
  assert.ok(destinations, 'The saved bank has a real connected route into the river');
  const { launch, fishing } = destinations;

  await page.getByRole('button', { name: 'Pack', exact: true }).click();
  await page.getByRole('button', { name: 'Launch', exact: true }).click();
  await clickTile(launch);
  await page.waitForFunction(() => !!window.tervainSoloQA.state.boat, null, { timeout });
  const parked = await state();
  assert.equal(parked.pack.some(stack => stack.item === 23), false);
  assert.deepEqual([parked.boat.q, parked.boat.r, parked.boat.aboard], [launch.q, launch.r, false]);

  await clickTile(launch, true);
  if (!(await state()).boat?.aboard) await target.getByRole('button', { name: 'Board', exact: true }).click();
  await awaitArrival(launch, true);
  await clickTile(fishing);
  await awaitArrival(fishing, true);
  const fishingState = await state();
  const reeds = fishingState.pack.find(stack => stack.item === 3)?.count;
  assert.ok(reeds > 0);
  const guide = page.getByRole('region', { name: 'Next step' });
  if (fishingState.boat.canLand) {
    await clickTile(fishing, true);
    await target.getByRole('button', { name: 'Fish', exact: true }).click();
  } else {
    await guide.getByRole('button', { name: 'Fish', exact: true }).click();
  }
  await page.waitForFunction(() => window.tervainSoloQA.state.pack.some(stack => stack.item === 24 && stack.count === 1), null, { timeout });
  assert.equal((await state()).pack.find(stack => stack.item === 3)?.count ?? 0, reeds - 1);
  console.log('PASS loaded a real punt onto the river, boarded the hull, sailed and caught fish using reeds');

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Save now', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue settlement', exact: true }).click({ timeout });
  await awaitArrival(fishing, true);
  assert.equal((await state()).pack.find(stack => stack.item === 24)?.count, 1);
  await clickTile(launch);
  await awaitArrival(launch, true);
  await guide.getByRole('button', { name: 'Step ashore', exact: true }).click();
  await page.waitForFunction(() => !window.tervainSoloQA.state.boat?.aboard, null, { timeout });
  await clickTile(launch, true);
  await target.getByRole('button', { name: 'Pack punt', exact: true }).click();
  await page.waitForFunction(() => !window.tervainSoloQA.state.boat, null, { timeout });
  assert.equal((await state()).pack.find(stack => stack.item === 23)?.count, 1);
  if (url.pathname.startsWith('/tervain-preview/')) {
    const storage = await page.evaluate(s => ({
      original: localStorage.getItem('tervain:solo:1:' + s),
      preview: JSON.parse(localStorage.getItem('tervain:solo:preview:1:' + s)),
    }), seed);
    assert.equal(storage.original, JSON.stringify(fixture), 'The preview keeps the original save intact');
    assert.ok(storage.preview.pack.some(stack => stack.item === 24), 'The caught fish is saved in the preview namespace');
  }
  assert.deepEqual(errors, [], 'No browser scripts or assets failed');
  console.log('PASS restored the boat and catch while aboard, returned to shore, and recovered exactly one packed punt');
} finally {
  await browser.close();
}
