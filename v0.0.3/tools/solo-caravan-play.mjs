import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:45764/solo.html');
for (const [key, value] of [['qa', '1'], ['mute', '1'], ['seed', '17392026']]) base.searchParams.set(key, value);
const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90_000 : 45_000;
const routeTimeout = software ? 600_000 : 180_000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});
const fixturePath = process.env.SOLO_CARAVAN_FIXTURE
  ? pathToFileURL(process.env.SOLO_CARAVAN_FIXTURE)
  : new URL('../tests/fixtures/solo-caravan-start.json', import.meta.url);
const errors = new Set();
const state = page => page.evaluate(() => window.tervainSoloQA.state);
const count = (stacks, id) => stacks?.find(entry => entry.item === id)?.count ?? 0;
const selected = page => page.getByRole('region', { name: 'Selected object' });
const drawer = page => page.locator('#solo-drawer');
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const panelButton = (page, name) => drawer(page).getByRole('button', { name, exact: typeof name === 'string' });
const targetButton = (page, name) => selected(page).getByRole('button', { name, exact: typeof name === 'string' });
const row = (page, title, control) => drawer(page).locator('.solo-row')
  .filter({ has: page.getByText(title, { exact: true }) }).getByRole('button', { name: control, exact: true });

function monitor(page) {
  page.on('pageerror', error => errors.add(error.message));
  page.on('console', entry => {
    if (entry.type() === 'error') errors.add(entry.text() + ' ' + entry.location().url);
  });
  page.on('requestfailed', request => errors.add(request.failure()?.errorText + ' ' + request.url()));
  page.on('response', response => {
    if (response.status() >= 400) errors.add(response.status() + ' ' + response.url());
  });
}

async function newPage(fixture = null) {
  // SwiftShader rasterizes on the CPU. Keep the same layout and input coordinates
  // while drawing an 800 x 500 buffer, so slow frames do not starve simulation ticks.
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce',
    deviceScaleFactor: software ? 0.625 : 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(timeout);
  monitor(page);
  if (fixture) {
    await page.addInitScript(save => {
      const prefix = location.pathname.startsWith('/tervain-preview/') ? 'tervain:solo:preview:1' : 'tervain:solo:1';
      const key = prefix + ':' + save.seed;
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    }, fixture);
  }
  const url = new URL(base);
  if (fixture?.seed != null) url.searchParams.set('seed', String(fixture.seed));
  const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.ok(response?.ok(), 'The settlement browser client loads');
  await enter(page, fixture ? 'Continue settlement' : 'Enter settlement');
  return page;
}

async function enter(page, label) {
  await button(page, label).click();
  await page.locator('#solo-hud').waitFor({ state: 'visible' });
  const mute = button(page, 'Mute sound');
  if (await mute.isVisible()) await mute.click();
  await button(page, 'Unmute sound').waitFor();
}

async function wait(page, condition, arg = null, limit = timeout) {
  const handle = await page.waitForFunction(condition, arg, { timeout: limit });
  await handle.dispose();
}

async function focusHex(page, target) {
  await page.evaluate(async ({ q, r }) => {
    const qa = window.tervainSoloQA;
    let previous = qa.project(q, r, .62), stable = 0;
    const deadline = performance.now() + 2600;
    while (stable < 4 && performance.now() < deadline) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const next = qa.project(q, r, .62);
      stable = Math.hypot(next[0] - previous[0], next[1] - previous[1]) < .075 ? stable + 1 : 0;
      previous = next;
    }
  }, target);
  const handle = await page.waitForFunction(({ q, r, ground }) => {
    const qa = window.tervainSoloQA;
    const lifts = ground ? [0, .05] : [.62, .32, 1.12, .1, 1.56, 0];
    const offsets = [[0, 0], [-6, 0], [6, 0], [0, -7], [0, 7], [10, -6], [-10, -6]];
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
  const pointer = await handle.jsonValue();
  await handle.dispose();
  await page.mouse.click(...pointer);
}

async function gather(page, target, action, item, quantity) {
  await focusHex(page, target);
  await targetButton(page, action).click();
  await wait(page, ({ item, quantity }) => (window.tervainSoloQA.state.pack.find(stack => stack.item === item)?.count ?? 0) >= quantity,
    { item, quantity });
  const stop = button(page, 'Stop work');
  if (await stop.isVisible()) await stop.click();
  await wait(page, () => !window.tervainSoloQA.state.work);
}

async function closeDrawer(page) {
  const close = button(page, 'Close panel');
  if (await close.isVisible()) await close.click();
}

async function visit(page, id, action) {
  await closeDrawer(page);
  const site = (await state(page)).sites.find(candidate => candidate.id === id);
  assert.ok(site, 'Expected a physical site for ' + id);
  for (let attempt = 0; attempt < 3; attempt++) {
    await wait(page, () => window.tervainSoloQA.state.player.speed < .06 && window.tervainSoloQA.state.route.length === 0);
    await focusHex(page, site);
    try {
      await selected(page).getByRole('heading', { name: site.name, exact: true }).waitFor({ timeout: 2500 });
      await targetButton(page, action).click();
      return;
    } catch (error) {
      if (error.name !== 'TimeoutError' || attempt === 2) throw error;
    }
  }
}

async function widen(page) {
  await page.mouse.move(640, 390);
  await page.mouse.wheel(0, 840);
}

async function starter() {
  const page = await newPage();
  try {
    const initial = await state(page);
    assert.deepEqual(initial.pack, []);
    assert.ok(!initial.caravan?.exists, 'A new traveler starts without a caravan');
    await widen(page);
    await gather(page, { q: -5, r: 1 }, 'Gather timber', 1, 6);
    await gather(page, { q: 8, r: 3 }, 'Gather reeds', 3, 4);
    await visit(page, 'settlement-bench', 'Use bench');
    const timber = count((await state(page)).pack, 1);
    await row(page, 'Cut Planks', 'Craft').click();
    await wait(page, () => window.tervainSoloQA.state.pack.some(item => item.item === 11 && item.count === 3));
    assert.equal(count((await state(page)).pack, 1), timber - 3);
    await closeDrawer(page);
    await button(page, 'Craft').click();
    await row(page, 'Braid Binding Cord', 'Craft').click();
    await wait(page, () => window.tervainSoloQA.state.pack.some(item => item.item === 7 && item.count === 2));
    await visit(page, 'settlement-bench', 'Use bench');
    await row(page, 'Make a Wheelset', 'Craft').click();
    await wait(page, () => window.tervainSoloQA.state.pack.some(item => item.item === 27 && item.count === 1));
    assert.equal(count((await state(page)).pack, 11), 1);
    assert.equal(count((await state(page)).pack, 7), 1);
    console.log('PASS fresh gathering, handcrafting and a real wheelset made at the common bench');

    await visit(page, 'steward', /Speak|Talk/);
    await panelButton(page, 'Ask about the caravan').click();
    await wait(page, () => window.tervainSoloQA.state.crew?.briefed);
    await drawer(page).getByRole('heading', { name: 'Commissions', exact: true }).waitFor();
    const before = await state(page);
    assert.equal(before.contracts.offers[0].key, 'commons-supplies');
    await panelButton(page, 'Fulfill commission').click();
    const delivered = await state(page);
    assert.equal(delivered.contracts.completed, 1);
    assert.equal(delivered.crowns, before.crowns + 4);
    assert.equal(count(delivered.pack, 1), count(before.pack, 1) - 2);
    assert.equal(count(delivered.pack, 3), count(before.pack, 3) - 2);
    assert.equal(count(delivered.pack, 7), count(before.pack, 7) + 1);
    console.log('PASS Elin’s opening commission uses gathered supplies and pays real starting rewards');
    await page.waitForLoadState('networkidle');
  } finally {
    await page.context().close();
  }
}

async function beginRoute(page, id, name) {
  await openChart(page);
  await panelButton(page, 'Dock at ' + name).click();
  await wait(page, () => window.tervainSoloQA.state.caravan?.travelling);
  return { id, name, start: (await state(page)).caravan };
}

async function arrive(page, destination) {
  await wait(page, ({ id, name, start }) => {
    const { caravan, voyage } = window.tervainSoloQA.state;
    if (caravan?.travelling || !caravan || !voyage || caravan.q === start.q && caravan.r === start.r) return false;
    const place = voyage.landings?.find(landing => landing.id === id || landing.name === name);
    if (!place) return false;
    const q = caravan.mode === 'ship' ? place.waterQ : place.q;
    const r = caravan.mode === 'ship' ? place.waterR : place.r;
    return voyage.nearLanding === id && caravan.q === q && caravan.r === r;
  }, destination, routeTimeout).catch(async error => {
    const last = await state(page).catch(() => null);
    if (last) {
      const { q, r, mode, travelling } = last.caravan ?? {};
      console.error('Could not dock at', destination.id, { q, r, mode, travelling, near: last.voyage?.nearLanding });
    }
    throw error;
  });
}

async function clickCabin(page, wanted) {
  const handle = await page.waitForFunction(wanted => {
    const { pick, projectCaravanDeck, state } = window.tervainSoloQA;
    const { left, top, width, height } = document.querySelector('#solo-world').getBoundingClientRect();
    const matches = (x, y) => {
      if (document.elementFromPoint(x, y)?.id !== 'solo-world') return false;
      const hit = pick(x, y);
      return wanted.fixture ? hit?.kind === 'caravan-fixture' && hit.fixture === wanted.fixture :
        hit?.kind === 'deck' && hit.deckX === wanted.x && hit.deckZ === wanted.z;
    };
    const tile = wanted.fixture ? state.caravan.rooms.find(room => room.kind === wanted.fixture) : wanted;
    if (tile && projectCaravanDeck) {
      for (const lift of wanted.fixture ? [.32, .16, .51, 0, .75] : [.01, .08, 0]) {
        const point = projectCaravanDeck(tile.x, tile.z, lift);
        if (!point) continue;
        for (const [dx, dy] of [[0, 0], [-5, 0], [5, 0], [0, -5], [0, 5], [9, -6], [-9, 6]]) {
          const x = Math.round(point[0] + dx), y = Math.round(point[1] + dy);
          if (matches(x, y)) return [x, y];
        }
      }
    }
    for (let dy = -.33; dy <= .33; dy += .028) {
      for (let dx = -.38; dx <= .38; dx += .022) {
        const x = Math.round(left + width * (.5 + dx)), y = Math.round(top + height * (.5 + dy));
        if (matches(x, y)) return [x, y];
      }
    }
    return null;
  }, wanted, { timeout });
  const pointer = await handle.jsonValue();
  await handle.dispose();
  await page.mouse.click(...pointer);
}

async function openChart(page) {
  const chart = button(page, 'Open chart').first();
  if (!(await state(page)).voyage.nearLanding) await chart.click({ timeout: 8000 });
  else if (await chart.isVisible()) await chart.click();
  else {
    await closeDrawer(page);
    await clickCabin(page, { fixture: 'chart' });
  }
  await drawer(page).getByRole('heading', { name: 'Chart table', exact: true }).waitFor();
}

async function moveOnDeck(page) {
  const before = (await state(page)).voyage;
  assert.ok(Number.isFinite(before.deckX) && Number.isFinite(before.deckZ), 'The cabin exposes a physical walking position');
  await closeDrawer(page);
  await clickCabin(page, { x: 0, z: before.deckZ < 0 ? 1 : -1 });
  await wait(page, ({ x, z }) => {
    const { caravan, voyage } = window.tervainSoloQA.state;
    return caravan?.travelling && Math.hypot(voyage.deckX - x, voyage.deckZ - z) > .19;
  }, { x: before.deckX, z: before.deckZ });
}

async function cargoPanel(page) {
  await clickCabin(page, { fixture: 'storage' });
  await drawer(page).getByRole('heading', { name: 'Cargo chests', exact: true }).waitFor();
}

async function saveAndReload(page) {
  await closeDrawer(page);
  await button(page, 'Settings').click();
  await panelButton(page, 'Save now').click();
  await page.waitForLoadState('networkidle');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await enter(page, 'Continue settlement');
  return state(page);
}

async function caravan(fixture) {
  const page = await newPage(fixture);
  try {
    await widen(page);
    const opening = await state(page);
    assert.equal(opening.crew.hasDriver, false, 'The phase save starts before the player hires a driver');
    assert.ok(!opening.caravan?.exists, 'The phase save starts before assembly');
    await visit(page, 'ida', /Speak|Talk/);
    await wait(page, () => window.tervainSoloQA.state.crew.dialogue?.id === 'ida');
    await panelButton(page, 'Ask about the work').click();
    await panelButton(page, 'Set up a brake test').click();
    const purse = (await state(page)).crowns;
    await panelButton(page, 'Offer the driver berth').click();
    await wait(page, () => window.tervainSoloQA.state.crew?.hasDriver);
    assert.equal((await state(page)).crowns, purse - 12);
    console.log('PASS Ida signs on after a relationship choice and a twelve-crown first-leg payment');

    const animals = (await state(page)).caravan.animals;
    if (!animals.includes('yak-birch') || !animals.includes('yak-moss')) {
      await visit(page, 'stable', 'Open stockyard');
      const beforeTeam = (await state(page)).crowns;
      let purchased = 0;
      for (const [id, name] of [['yak-birch', 'Birch'], ['yak-moss', 'Moss']]) {
        if (animals.includes(id)) continue;
        await panelButton(page, 'Buy ' + name).click();
        await wait(page, id => window.tervainSoloQA.state.caravan.animals.includes(id), id);
        purchased++;
      }
      assert.equal((await state(page)).crowns, beforeTeam - 12 * purchased);
    }

    await visit(page, 'caravan-yard', 'Open wagon yard');
    await button(page, 'Lay out frame').click();
    for (const [stage, work] of [['frame', 'Work on frame'], ['wheels', 'Fit wheelsets'], ['cabin', 'Raise cabin']]) {
      await wait(page, stage => window.tervainSoloQA.state.caravan?.stage === stage, stage);
      const before = await state(page);
      await button(page, 'Deliver materials').click();
      const supplied = await state(page);
      for (const material of before.caravan.needed) {
        const delivered = count(supplied.caravan.delivered, material.item) - count(before.caravan.delivered, material.item);
        assert.equal(delivered, material.count - count(before.caravan.delivered, material.item));
        assert.equal(count(supplied.pack, material.item), count(before.pack, material.item) - delivered);
      }
      await button(page, work).click();
    }
    await wait(page, () => window.tervainSoloQA.state.caravan?.stage === 'ready');
    await button(page, 'Hitch Birch and Moss').click();
    await wait(page, () => window.tervainSoloQA.state.caravan?.firstHitch && window.tervainSoloQA.state.caravan?.secondHitch);
    assert.equal((await state(page)).caravan.mode, 'land');
    console.log('PASS the yard builds the frame, running gear and cabin, then hitches the draft pair');

    await button(page, 'Board caravan').click();
    await wait(page, () => window.tervainSoloQA.state.caravan?.aboard && window.tervainSoloQA.state.voyage?.hasPilot);
    const west = await beginRoute(page, 'greywake-slip', 'Greywake Slip');
    await moveOnDeck(page);
    await cargoPanel(page);
    const before = await state(page);
    assert.ok(before.caravan.travelling, 'The pilot is moving while the player uses the cabin');
    assert.ok(count(before.pack, 2) >= 1, 'The phase save supplies a physical cargo stack');
    await row(page, 'Fieldstone', 'Stow').click();
    const stowed = await state(page);
    assert.equal(count(stowed.pack, 2), count(before.pack, 2) - 1);
    assert.equal(count(stowed.caravan.storage, 2), count(before.caravan.storage, 2) + 1);
    assert.ok(stowed.caravan.travelling, 'The cargo transfer leaves the pilot moving');
    await row(page, 'Fieldstone', 'Take').click();
    assert.equal(count((await state(page)).pack, 2), count(before.pack, 2));
    await row(page, 'Fieldstone', 'Stow').click();
    await closeDrawer(page);
    await arrive(page, west);
    console.log('PASS Ida navigates while the player walks inside and transfers physical cargo');

    await button(page, 'Refit as ship').click();
    await wait(page, () => window.tervainSoloQA.state.caravan?.mode === 'ship');
    assert.equal(count((await state(page)).caravan.storage, 2), count(before.caravan.storage, 2) + 1);
    const east = await beginRoute(page, 'reedbridge-landing', 'Reedbridge Landing');
    await arrive(page, east);
    const moored = await state(page);
    const resumed = await saveAndReload(page);
    assert.equal(resumed.caravan.mode, 'ship');
    assert.equal(resumed.caravan.aboard, true);
    assert.deepEqual([resumed.caravan.q, resumed.caravan.r], [moored.caravan.q, moored.caravan.r]);
    assert.deepEqual(resumed.caravan.storage, moored.caravan.storage);
    assert.ok(resumed.crew.hasDriver);
    console.log('PASS refitting retained cargo and crew, the ship followed the river, and reload restored it aboard');
    await openChart(page);
    await panelButton(page, 'Refit as wagon').click();
    await wait(page, () => window.tervainSoloQA.state.caravan?.mode === 'land');
    assert.deepEqual((await state(page)).caravan.storage, moored.caravan.storage);
    await panelButton(page, 'Step off').click();
    await wait(page, () => !window.tervainSoloQA.state.caravan?.aboard);
    console.log('PASS refitting at Reedbridge restores the wagon and keeps the loaded hold');
    await page.waitForLoadState('networkidle');
  } catch (error) {
    const detail = await state(page).catch(() => null);
    if (detail) console.error(JSON.stringify({
      player: detail.player, caravan: detail.caravan, voyage: detail.voyage, dialogue: detail.crew?.dialogue,
    }, null, 2));
    throw error;
  } finally {
    await page.context().close();
  }
}

try {
  await starter();
  const fixture = JSON.parse(await readFile(fixturePath, 'utf8'));
  await caravan(fixture);
  assert.deepEqual([...errors], [], 'No browser render, script, or network errors');
} catch (error) {
  if (errors.size) console.error([...errors]);
  throw error;
} finally {
  await browser.close();
}
