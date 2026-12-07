import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

// This is an ordinary native save. A commissioned ship accepted the actual contract,
// delivered the dispatch through Reedgate and Saltcross, and sailed ten water hexes short of Beaconfall.
const fixture = await readFile(new URL('../tests/fixtures/wilderness-coast-save.json', import.meta.url), 'utf8');
const seed = JSON.parse(fixture).seed;
const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');

const captures = process.env.SHOTS;
if (captures) await mkdir(captures, { recursive: true });
const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90000 : 35000;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url);
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });

  await page.addInitScript(({ fixture, seed }) => {
    if (!sessionStorage.getItem('tervain-coast-fixture')) {
      for (const prefix of ['tervain:wilderness:2', 'tervain:wilderness:preview:2']) {
        localStorage.setItem(prefix, String(seed));
        localStorage.setItem(prefix + ':' + seed, fixture);
      }
      sessionStorage.setItem('tervain-coast-fixture', '1');
    }
    // Record the positions of real chart captions as the game paints them. The test then
    // clicks a caption with the usual mouse event, without calling game movement or trade hooks.
    window.atlasCaptions = {};
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (label, x, y, ...rest) {
      if (this.canvas.id === 'atlas') {
        const bounds = this.canvas.getBoundingClientRect();
        const deviceScale = this.canvas.height / bounds.height;
        window.atlasCaptions[label] = {
          x: bounds.left + (x + this.measureText(label).width / 2) * bounds.width / this.canvas.width,
          y: bounds.top + (y - 7 * deviceScale) * bounds.height / this.canvas.height,
        };
      }
      return fillText.call(this, label, x, y, ...rest);
    };
  }, { fixture, seed });

  const state = () => page.evaluate(() => tervainWildernessQA.state);
  const snap = name => captures ? page.screenshot({ path: join(captures, name + '.png') }) : Promise.resolve();
  const continueJourney = () => page.getByRole('button', { name: 'Continue journey', exact: true }).click({ timeout: 60000 });
  const readStage = expected => page.waitForFunction(stage => tervainWildernessQA.state.trade.contract.stage === stage,
    expected, { timeout });

  async function chartToBeaconfall() {
    await page.locator('#map-toggle').click();
    const extent = page.locator('#map-extent');
    if (await extent.textContent() === 'Whole river') {
      await page.evaluate(() => { window.atlasCaptions = {}; });
      await extent.click();
    }
    assert.equal(await extent.textContent(), 'Local map');
    await page.waitForFunction(() => ['Alderreach Quay', 'Reedgate', 'Saltcross', 'Beaconfall']
      .every(name => Number.isFinite(window.atlasCaptions[name]?.x)), null, { timeout });
    await snap('whole-river-chart');
    const label = await page.evaluate(() => window.atlasCaptions.Beaconfall);
    assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, label), 'atlas');
    await page.mouse.click(label.x, label.y);
  }

  await page.goto(url.href);
  await continueJourney();
  const start = await state();
  assert.equal(start.seed, seed);
  assert.deepEqual([start.voyage.form, start.voyage.pilot, start.trade.contract.stage], ['ship', 'Leda Marr', 'beaconfall']);
  assert.equal(start.trade.contract.invoices.length, 3);
  assert.deepEqual(start.trade.contract.freight.map(item => [item.id, item.count]), [['beacon-oil', 1]]);
  assert.equal(start.trade.contract.cargoPocketsUsed, 1);
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
  assert.ok(await page.locator('#work').isHidden(), 'No work indicator appears while the cabin is idle');
  const harbor = start.trade.stops.find(stop => stop.id === 'beaconfall');
  assert.notDeepEqual([start.q, start.r], [harbor.waterQ, harbor.waterR]);

  await page.locator('#pack-toggle').click();
  const cargo = page.locator('#contract-cargo');
  assert.match(await cargo.textContent(), /Shore freight.*1 × Keeper’s oil and wick crate/);
  await snap('sealed-keeper-cargo');
  await page.locator('#drawer-close').click();
  await page.locator('#journal-toggle').click();
  const manifest = page.locator('#journal-content .charter-log');
  assert.match(await manifest.textContent(), /Relight Beaconfall.*Fen took one bundle.*Ivo signed for the sealed dispatch/s);
  await page.locator('#journal-close').click();

  await chartToBeaconfall();
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.moving, null, { timeout });
  assert.match(await page.locator('#guide-title').textContent(), /Beaconfall/);
  await page.waitForFunction(({ waterQ, waterR }) => {
    const { state } = tervainWildernessQA;
    return !state.voyage.moving && state.q === waterQ && state.r === waterR;
  }, { waterQ: harbor.waterQ, waterR: harbor.waterR }, { timeout });
  await page.getByRole('button', { name: 'Speak to the clerk', exact: true }).click();
  const dialogue = page.locator('#road-dialogue');
  await dialogue.waitFor({ timeout });
  assert.equal(await page.locator('#road-role').textContent(), 'Beaconfall');
  assert.equal((await state()).trade.dialogue.stock.length, 0);
  await page.locator('[data-choice="trade-contract-light"]').click();
  await readStage('lighting');
  const work = await state();
  assert.equal(work.trade.contract.beaconLit, false);
  assert.equal(work.trade.contract.cargoPocketsUsed, 0);
  assert.deepEqual(work.trade.contract.freight, []);
  assert.deepEqual(work.cargo.slice(0, 2), [0, 0]);
  assert.equal(work.trade.contract.invoices.length, 4);
  assert.equal(await page.locator('#work-name').textContent(), 'Fitting the harbor light');
  assert.ok(await page.locator('#work-cancel').isHidden(), 'Harbor work has no cabin cancel action');

  await readStage('complete');
  const complete = await state();
  assert.equal(complete.trade.contract.beaconLit, true);
  assert.equal(complete.town.coins, start.town.coins + 6);
  assert.equal(complete.trade.contract.invoices.length, 5);
  assert.ok(complete.trade.dialogue.stock.some(row => row.id === 'fish' && row.offered && row.stock > 0));
  assert.equal(await page.locator('#guide-title').textContent(), 'The outer channel is lit');
  await snap('beaconfall-market-open');

  await page.getByRole('button', { name: 'Leave conversation', exact: true }).click();
  await page.locator('#menu-toggle').click();
  await page.reload();
  await continueJourney();
  const restored = await state();
  assert.equal(restored.trade.contract.beaconLit, true);
  assert.equal(restored.trade.contract.stage, 'complete');
  assert.equal(restored.trade.contract.cargoPocketsUsed, 0);
  assert.deepEqual([restored.q, restored.r], [harbor.waterQ, harbor.waterR]);
  assert.deepEqual(restored.trade.contract.invoices, complete.trade.contract.invoices);
  assert.equal(restored.town.coins, complete.town.coins);
  await chartToBeaconfall();
  await dialogue.waitFor({ timeout });
  assert.ok((await state()).trade.dialogue.stock.some(row => row.id === 'fish' && row.offered && row.stock > 0));
  console.log('The whole-river chart plotted Beaconfall, the pilot reached the berth, sealed cargo was unloaded, and the lit beacon and open sea market survived reload.');
  assert.deepEqual(errors, [], 'No browser script or asset errors');
} finally {
  await browser.close();
}
