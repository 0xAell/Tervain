import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { fieldSfx } from '../src/sfx-manifest.js';
import { checkRally } from './rally-play.mjs';
import release from '../package.json' with { type: 'json' };

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/');
base.searchParams.set('qa', '1');
base.searchParams.set('mute', '1');
const audible = new URL(base);
audible.searchParams.delete('mute');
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
  page.on('request', (request) => {
    if (new URL(request.url()).hostname === 'api.elevenlabs.io') errors.push('The game contacted the audio generation API');
  });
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
async function actionCues(page, expected) {
  await page.waitForFunction((list) => list.every(([selector, tone, glyph]) => {
    const control = document.querySelector(selector);
    const icon = control?.querySelector('img');
    return control?.dataset.actionTone === tone && icon?.complete && icon.naturalWidth > 0 &&
      new URL(icon.src).pathname.endsWith(`/icons/${glyph}.png`) && icon.getAttribute('aria-hidden') === 'true';
  }), expected, { timeout: routeTimeout });
  const colors = await page.evaluate((list) => list.map(([selector, tone]) => {
    const style = getComputedStyle(document.querySelector(selector));
    return [tone, style.getPropertyValue('--action-color').trim(), style.backgroundColor];
  }), expected);
  const distinctTones = new Set(colors.map(([tone]) => tone)).size;
  assert.ok(colors.every(([, accent, background]) => accent && background !== 'rgba(0, 0, 0, 0)'));
  assert.ok(new Set(colors.map(([, accent]) => accent)).size >= distinctTones);
  assert.ok(new Set(colors.map(([, , background]) => background)).size >= distinctTones);
}
function findTarget(page, { site, node, placement }) {
  return page.evaluate(({ site, node, placement }) => {
    for (const lift of [0.5, 0.8, 0.28, 1.2, 1.7, 0.05]) {
      const [cx, cy] = site !== undefined
        ? tervainQA.project(site, lift)
        : tervainQA.projectWorld((node ?? placement).x, (node ?? placement).z, lift);
      for (const [dx, dy] of [[0, 0], [-8, 0], [8, 0], [0, -12], [0, 12], [15, 0], [-15, 0]]) {
        const x = Math.round(cx + dx), y = Math.round(cy + dy);
        if (document.elementFromPoint(x, y)?.id !== 'world') continue;
        const hit = tervainQA.pick(x, y);
        if (hit && (site !== undefined ? hit.site === site
          : node ? hit.nodeId === node.id : hit.placementId === placement.id)) return [x, y];
      }
    }
    return null;
  }, { site, node, placement });
}
async function checkWorldSteering() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.goto(base.href);
    await page.getByRole('button', { name: 'New Journey', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
    const board = await findTarget(page, { site: 7 });
    assert.ok(board, 'The opening board is available for targeting');
    await page.mouse.move(...board);
    await page.keyboard.press('q');
    assert.equal(await page.evaluate(() => tervainQA.selected), 'site:7');
    await page.keyboard.down('d');
    try {
      await page.mouse.click(...board, { button: 'right' });
      await page.waitForFunction(() => tervainQA.state.speed > .45);
      assert.equal(await page.evaluate(() => tervainQA.selected), 'site:7');
      assert.equal(await page.evaluate(() => tervainQA.state.work), -1);
    } finally {
      await page.keyboard.up('d');
    }

    const start = await page.evaluate(() => {
      const { x, z } = tervainQA.state;
      for (const [dx, dz] of [[1.8, 0], [0, 1.8], [-1.8, 0], [0, -1.8]]) {
        const screen = tervainQA.projectWorld(x + dx, z + dz, 0);
        if (document.elementFromPoint(...screen)?.id === 'world' &&
            tervainQA.pick(...screen)?.kind === 'ground') return { screen, x, z };
      }
      return null;
    });
    assert.ok(start, 'An unobstructed ground point is available for pointer steering');
    await page.mouse.move(...start.screen);
    await page.mouse.down();
    await page.waitForFunction(({ x, z }) => {
      const s = tervainQA.state;
      return Math.hypot(s.x - x, s.z - z) > .35 && s.planned === 0;
    }, start, { timeout: routeTimeout });
    await page.mouse.up();
    await page.waitForFunction(() => tervainQA.state.speed === 0 && tervainQA.state.planned === 0);
    const stopped = await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]);
    const tilt = await page.evaluate(() => tervainQA.cameraTilt);
    await page.mouse.move(560, 360);
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(560, 290, { steps: 6 });
    await page.mouse.up({ button: 'middle' });
    await page.waitForFunction((before) => tervainQA.cameraTilt < before - .1, tilt);
    assert.deepEqual(await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]), stopped);
    await page.mouse.wheel(0, 1000);
    await page.waitForFunction(() => tervainQA.zoom === 2.5);
    await page.keyboard.press('Equal');
    assert.ok(await page.evaluate(() => tervainQA.zoom < 2.5 && tervainQA.zoom > 1.55));
    await page.keyboard.press('Minus');
    await page.keyboard.press('Digit0');
    assert.equal(await page.evaluate(() => tervainQA.zoom), 1);
    assert.deepEqual(await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]), stopped);
    const routePoint = await page.evaluate(() => {
      for (const [x, z] of [[-8, 5], [-7.6, .55], [-18.2, .55]]) {
        const p = tervainQA.projectWorld(x, z, 0);
        const hit = tervainQA.pick(...p);
        if (document.elementFromPoint(...p)?.id === 'world' && hit?.kind === 'ground' && !hit.water)
          return p;
      }
      return null;
    });
    assert.ok(routePoint, 'There is an open destination for the travel line');
    await page.mouse.click(...routePoint);
    await page.waitForFunction(() => tervainQA.state.planned > 0);
    await page.getByRole('img', { name: /Walking route and destination marked/ }).waitFor();
    await snap(page, 'minimap-walking-route');
    await page.keyboard.down('d');
    try {
      await page.waitForFunction(() => tervainQA.state.planned === 0);
    } finally {
      await page.keyboard.up('d');
    }
    await page.getByRole('img', { name: /Walking route and destination marked/ }).waitFor({ state: 'hidden' });
    console.log('Verified targeting, hold-to-steer, camera orbit, zoom and the live minimap route.');
  } finally {
    await context.close();
  }
}

async function checkWorkbenchApproach() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({ Version: 9, X: -8, Z: -1, Hp: 12 }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
    const bench = await findTarget(page, { site: 2 });
    assert.ok(bench, 'The ferryman’s bench can be selected from the road');
    await page.mouse.click(...bench);
    const recipes = page.getByRole('button', { name: 'Open recipes', exact: true });
    await recipes.click();
    await page.waitForFunction(() => tervainQA.state.planned > 0 && document.querySelector('#field-pack').hidden);
    await page.locator('#field-pack').waitFor({ timeout: routeTimeout });
    assert.equal(await page.evaluate(() => tervainQA.state.planned), 0);
    assert.ok(await page.evaluate(() => Math.hypot(tervainQA.state.x + 8, tervainQA.state.z + 5) <= 2.13));
    assert.equal(await page.locator('#supplies-toggle').getAttribute('aria-pressed'), 'true');
    const rope = page.locator('[data-recipe="rope"]');
    assert.equal(await rope.isDisabled(), true);
    assert.match(await rope.textContent(), /0\/1 Rushes/);
    console.log('A selected workbench opens recipes after the traveler reaches it.');
  } finally {
    await context.close();
  }
}

async function checkOffRouteOpening() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: -8.65, Z: 5, Hp: 12, Town: {},
        World: { Inventory: [{ Id: 'stone', Count: 1 }] },
      }));
    });
    const resume = async () => {
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
    };
    await page.goto(base.href);
    await resume();
    await page.locator('#pause').click();
    await page.locator('#town-jobs summary').click();
    await page.getByRole('button', { name: 'Track Watermarked dispatch', exact: true }).click();
    assert.match(await page.locator('#journal').textContent(), /Tracking · Watermarked dispatch/);
    await page.locator('#journal-main-lead').getByText('Read the Westbank notice', { exact: true }).waitFor();
    await page.locator('#resume').click();
    await page.locator('#objective').click();
    await page.waitForFunction(() => tervainQA.guide?.site === 7, null, { timeout: routeTimeout });
    await page.reload();
    await resume();
    assert.equal(await page.evaluate(() => tervainQA.guide?.id), 'lost-dispatch');
    await page.locator('#objective').click();
    await page.waitForFunction(() => tervainQA.state.objective === 0 && tervainQA.guide?.site === 0, null, { timeout: routeTimeout });
    await page.locator('#pause').click();
    assert.equal(await page.locator('#journal').textContent(), 'Gather stormfall timber');
    assert.equal(await page.evaluate(() => localStorage.getItem('tervain:0.3:reed-crossing:1:tracked-job')), null);
    await page.locator('#town-jobs summary').click();
    await page.locator('#town-job-list [data-status="complete"]').filter({ hasText: 'Watermarked dispatch' })
      .getByText('Complete', { exact: true }).waitFor();
    await page.locator('#resume').click();
    await page.locator('#objective').click();
    await page.waitForFunction(() => tervainQA.guide?.site === 11, null, { timeout: routeTimeout });
    await page.locator('#objective').click();
    await page.waitForFunction(() => tervainQA.guide?.site === 3, null, { timeout: routeTimeout });
    console.log('The tracked dispatch persists across reload and leads through the wagon to bridge repair.');
  } finally {
    await context.close();
  }
}

async function checkShelterRest(hostile = false) {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript((hostile) => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: -12.02, Z: -4.29, Hp: 3, SharedSpellSlots: 0,
        Residents: { RandomState: 1, Entries: hostile ? [{ Site: 5, Assaulted: true }] : [] },
        Town: { Briefed: true },
      }));
    }, hostile);
    const resume = async () => {
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
    };
    const short = page.getByRole('button', { name: 'Take a short rest', exact: true });
    const long = page.getByRole('button', { name: 'Take a long rest', exact: true });
    await page.goto(base.href);
    await resume();
    await page.locator('#pause').click();
    assert.equal(await short.count(), 0);
    await page.locator('#resume').click();
    await page.locator('#nearby-action').filter({ hasText: 'cottage' }).waitFor({ timeout: routeTimeout });
    if (hostile) {
      for (let i = 0; i < 6; i++) await page.keyboard.press('Minus');
      await page.waitForFunction(() => tervainQA.zoom === 2.5 && tervainQA.cameraTilt > 1.53);
    }
    await page.keyboard.press('f');
    await page.waitForFunction(() => tervainQA.state.room === 0 && tervainQA.worldAudio.sheltered &&
      tervainQA.worldAudio.shoreLevel < .1, null, { timeout: routeTimeout });

    await page.locator('#pause').click();
    if (hostile) {
      assert.equal(await short.isDisabled(), true);
      assert.equal(await long.isDisabled(), true);
      assert.match(await page.locator('#long-rest-detail').textContent(), /Torren will not offer/);
      await page.locator('#resume').click();
      await page.evaluate(() => {
        window.firstOutdoorFrame = new Promise(resolve => {
          function sample() {
            const { state, zoom, cameraTilt } = tervainQA;
            if (state.room >= 0) requestAnimationFrame(sample);
            else resolve({ zoom, cameraTilt });
          }
          requestAnimationFrame(sample);
        });
      });
      await page.keyboard.press('f');
      await page.waitForFunction(() => tervainQA.state.room === -1 && !tervainQA.worldAudio.sheltered && tervainQA.state.health === 3,
        null, { timeout: routeTimeout });
      const first = await page.evaluate(() => window.firstOutdoorFrame);
      assert.equal(first.zoom, 2.5);
      assert.ok(first.cameraTilt > 1.53, `The first outdoor frame restores the survey angle (got ${first.cameraTilt})`);
      console.log('Torren refuses lodging after an assault and the camera restores survey framing on the first outdoor frame.');
      return;
    }
    assert.match(await page.locator('#short-rest-detail').textContent(), /1 hour · Spend a Hit Die · Recover 5–9 HP/);
    assert.match(await page.locator('#long-rest-detail').textContent(), /8 hours · Wake at 12 HP/);
    await short.click();
    await page.waitForFunction(() => tervainQA.rest.hitDice === 0 && tervainQA.state.health > 3);
    await page.locator('#pause').click();
    assert.equal(await short.isDisabled(), true);
    assert.match(await page.locator('#short-rest-detail').textContent(), /No Hit Dice left/);
    await long.click();
    await page.waitForFunction(() => tervainQA.state.health === 12 && tervainQA.rest.hitDice === 1);
    await page.reload();
    await resume();
    await page.locator('#pause').click();
    assert.equal(await page.evaluate(() => tervainQA.state.room), 0);
    assert.equal(await long.isDisabled(), true);
    assert.match(await page.locator('#long-rest-detail').textContent(), /begin another long rest in 16 h/);
    assert.match(await page.locator('#short-rest-detail').textContent(), /no health to recover/);
    console.log('Entered a cottage, used both rests, and kept health, shelter and the rest timer after reload.');
  } finally {
    await context.close();
  }
}

async function checkMarketRestitution() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: -14.25, Z: 2.75, Hp: 8, Town: { Briefed: true },
        ResidentClock: { Hours: 7.85, LastLongRest: -100, Locations: [] },
        World: { Inventory: [{ Id: 'wood', Count: 9 }, { Id: 'stone', Count: 2 }] },
        Residents: { Reports: [{ Victim: 6, Reporter: 6, Crime: 'assault', ReportAt: 7, Filed: true }] },
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
    const follow = async (job) => {
      await page.locator('#pause').click();
      const jobs = page.locator('#town-jobs');
      if (!await jobs.evaluate(details => details.open)) await jobs.locator('summary').click();
      await jobs.getByRole('button', { name: 'Track ' + job, exact: true }).click();
      await page.locator('#resume').click();
      await page.locator('#objective').click();
    };
    const stall = page.getByRole('dialog', { name: 'Westbank market' });
    const bread = stall.getByRole('button', { name: /Trade for Oat loaves/ });
    await page.waitForFunction(() => tervainQA.living?.tradeRestriction);
    const market = await findTarget(page, { site: 34 });
    assert.ok(market);
    await page.mouse.click(...market);
    await page.locator('#target-detail').filter({ hasText: /violence complaint.*Westbank notice board/ }).waitFor();
    await page.locator('#target-action').click();
    await stall.waitFor({ timeout: routeTimeout });
    assert.equal(await bread.isDisabled(), true);
    const restriction = stall.locator('#market-restriction');
    assert.equal(await restriction.isVisible(), true);
    assert.match(await restriction.textContent(), /violence complaint/);
    await page.setViewportSize({ width: 340, height: 480 });
    const layout = await stall.evaluate(panel => {
      const content = panel.querySelector('.market-content');
      const summary = panel.querySelector('.market-summary');
      const footer = panel.querySelector('.market-controls');
      const before = [summary.getBoundingClientRect().top, footer.getBoundingClientRect().top];
      content.scrollTop = content.scrollHeight;
      const frame = panel.getBoundingClientRect();
      return {
        scroll: content.scrollTop,
        fixed: before[0] === summary.getBoundingClientRect().top && before[1] === footer.getBoundingClientRect().top,
        fits: frame.left >= 0 && frame.top >= 0 && frame.right <= innerWidth && frame.bottom <= innerHeight,
      };
    });
    assert.ok(layout.scroll > 0 && layout.fixed && layout.fits, 'Market stock scrolls inside a compact panel with a fixed summary and footer');
    await page.setViewportSize({ width: 1120, height: 700 });
    await stall.getByRole('button', { name: 'Track Westbank record' }).click();
    await stall.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => tervainQA.guide?.site === 7);
    await page.locator('#objective').click();
    await page.waitForFunction(() => tervainQA.state.planned > 0);
    await page.waitForFunction(() => tervainQA.state.planned === 0);
    const notice = await findTarget(page, { site: 7 });
    assert.ok(notice, 'The public record is selectable after following its guidance');
    await page.mouse.click(...notice, { button: 'right' });
    await page.locator('#status').filter({ hasText: 'Compensate Mara’s household with two stone' }).waitFor();
    assert.equal(await page.evaluate(() => tervainQA.world.inventory.find(row => row.id === 'stone')?.count), 2);
    await page.locator('#target-action').filter({ hasText: 'Make restitution' }).click();
    await page.waitForFunction(() => tervainQA.town.jobs.find(job => job.id === 'westbank-justice')?.status === 'complete',
      null, { timeout: routeTimeout });
    await page.locator('#target-detail').filter({ hasText: 'Mara’s assault complaint was settled for two stone.' }).waitFor();
    await follow('Westbank market');
    await stall.waitFor({ timeout: routeTimeout });
    assert.equal(await restriction.isHidden(), true);
    await bread.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => tervainQA.state.timber === 8 && tervainQA.world.inventory.some(row => row.id === 'bread'));
    const receipt = stall.locator('#market-receipt');
    assert.equal(await receipt.getAttribute('data-outcome'), 'trade');
    assert.match(await receipt.textContent(), /oat loaf.*1 timber/i);
    assert.ok(await bread.evaluate(button => button === document.activeElement));
    const stock = await page.evaluate(() => tervainQA.living.goods.find(good => good.id === 'bread').stock);
    for (let remaining = stock; remaining > 0; remaining--) {
      await page.keyboard.press('Enter');
      await page.waitForFunction(expected => tervainQA.living.goods.find(good => good.id === 'bread').stock === expected,
        remaining - 1, { timeout: 5000 });
    }
    assert.equal(await bread.isDisabled(), true);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.barter), 'herbs');
    console.log('Nella resumes trading after public restitution and confirms the price in the market receipt.');
  } finally {
    await context.close();
  }
}

async function checkTouchReactionPreview() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 9, X: 9.21451, Z: -0.84, Hp: 8, Built: true, CombatSeed: 1574, SharedSpellSlots: 0,
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).tap({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.encounter?.canAttack, null, { timeout: routeTimeout });
    const exposed = await page.evaluate(() => {
      for (const cell of tervainQA.encounter.cells.filter(cell => cell.provokes)) {
        const screen = tervainQA.projectWorld(cell.x, cell.z, 0);
        const hit = tervainQA.pick(...screen);
        if (document.elementFromPoint(...screen)?.id === 'world' && hit?.q === cell.q && hit?.r === cell.r &&
            hit.site === undefined && hit.nodeId === undefined && hit.placementId === undefined) return screen;
      }
      return null;
    });
    assert.ok(exposed, 'Touch users have a reachable exposed hex to preview');
    const start = await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]);
    await page.mouse.move(...exposed);
    await page.touchscreen.tap(...exposed);
    const confirmation = page.locator('#combat-context').filter({ hasText: 'Tap this hex again to move' });
    await confirmation.waitFor();
    assert.match(await confirmation.textContent(), /Sacred Flame from there: (Dexterity save, no cover bonus|Line of sight blocked|Out of range)/);
    // A mouse hover left behind on a hybrid device must not replace the touch warning.
    await page.waitForTimeout(200);
    assert.equal(await confirmation.isVisible(), true);
    assert.deepEqual(await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]), start);
    assert.ok(await page.evaluate(() => tervainQA.previewedCombatRoute >= 2));
    await page.touchscreen.tap(...exposed);
    await page.waitForFunction(() => tervainQA.encounter.effects.some(effect => effect.kind === 'opportunity'),
      null, { timeout: routeTimeout });
    assert.equal(await page.evaluate(() => tervainQA.previewedCombatRoute), 0);
    console.log('Touch previews a risky route before the second tap commits the move.');
  } finally {
    await context.close();
  }
}

async function checkPartialCombatLoot() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const x = -18 * .56 * .8660254, z = 3.36;
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: x, Z: z, Hp: 12, Town: { Briefed: true },
        World: { Inventory: [{ Id: 'wood', Count: 998 }, { Id: 'rope', Count: 999 }] },
        Combat: { PlayerX: x, PlayerZ: z, GuardX: -17 * .56 * .8660254, GuardZ: 4.2, ResidentSite: 5,
          Battle: { RandomState: 1, Turn: 0, Round: 1, PlayerInitiative: 20, SentinelInitiative: 1,
            PlayerHp: 12, SentinelHp: 1, Movement: 30, ActionAvailable: true, Events: [] } },
      }));
    });
    const resume = () => page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.goto(base.href);
    await resume();
    await page.waitForFunction(() => tervainQA.encounter?.canAttack);
    await page.locator('[data-combat-action="attack"]').click();
    await page.locator('#combat-context').filter({ hasText: '1 of 3 fit in your pack.' }).waitFor();
    assert.deepEqual(await page.evaluate(() => tervainQA.lootProps), [5]);
    await page.locator('[data-combat-action="loot"]').click();
    await page.waitForFunction(() => tervainQA.state.timber === 999 && !tervainQA.encounter);
    await page.reload();
    await resume();
    await page.waitForFunction(() => tervainQA.playing && tervainQA.loot.some(body => body.id === 5 && body.takeable === 0));
    const belongings = await page.evaluate(() => {
      const body = tervainQA.loot.find(body => body.id === 5);
      for (const lift of [.3, .15, .5, .05]) {
        const at = tervainQA.projectWorld(body.x, body.z, lift);
        if (document.elementFromPoint(...at)?.id === 'world' && tervainQA.pick(...at)?.lootId === 5) return at;
      }
      return null;
    });
    assert.ok(belongings, 'The leftover possessions are still selectable after reload');
    await page.mouse.click(...belongings);
    await page.locator('#target-detail').filter({ hasText: 'Pack full' }).waitFor();
    assert.deepEqual(await page.evaluate(() => tervainQA.lootProps), [5]);
    await page.waitForFunction(() => {
      const pose = tervainQA.residentPose(5);
      return pose.settled && Math.abs(pose.tilt + Math.PI / 2) < .015;
    });
    const facing = await page.evaluate(() => tervainQA.residentPose(5).facing);
    await snap(page, 'westbank-combat-loot');
    await page.keyboard.down('a');
    try {
      await page.waitForFunction(() => tervainQA.state.speed > .2);
    } finally {
      await page.keyboard.up('a');
    }
    assert.equal(await page.evaluate(() => tervainQA.residentPose(5).facing), facing);
    console.log('Combat loot previews partial capacity and preserves the leftover supplies on reload.');
  } finally {
    await context.close();
  }
}

async function checkShrineVigil() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: -13.55, Z: 5.9, Hp: 12, Town: { Briefed: true },
        ResidentClock: { Hours: 36, LastLongRest: -100, Locations: [] },
        Residents: { Entries: [{ Site: 5, Dead: true }],
          Reports: [{ Victim: 5, Reporter: 6, Crime: 'killing', ReportAt: 17, Filed: true }] },
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.vigilLit && tervainQA.livingPositions.some(actor => actor.id === 'priest'));
    const mira = await page.evaluate(() => {
      const person = tervainQA.livingPositions.find(actor => actor.id === 'priest');
      for (const height of [.85, .53, 1.05, .25]) {
        const at = tervainQA.projectWorld(person.x, person.z, height);
        if (document.elementFromPoint(...at)?.id === 'world' && tervainQA.pick(...at)?.livingId === 'priest') return at;
      }
      return null;
    });
    assert.ok(mira, 'Mira is selectable beside the candle');
    await page.mouse.click(...mira, { button: 'right' });
    await page.locator('#status').filter({ hasText: 'I read the name on the board this morning.' }).waitFor();
    assert.equal(await page.evaluate(() => tervainQA.living.events.filter(event => event.kind === 'vigil').length), 1);
    await snap(page, 'westbank-shrine-vigil');
    console.log('Mira is present at the lit shrine and speaks about the public death notice.');
  } finally {
    await context.close();
  }
}

async function checkOutdoorLightCycle() {
  const backdrop = async (hour, label) => {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 }, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript((hour) => {
        localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
          Version: 9, X: -12.25, Z: 2.5, Hp: 12, Town: { Briefed: true },
          ResidentClock: { Hours: hour, LastLongRest: -100, Locations: [] },
        }));
      }, hour);
      await page.goto(base.href);
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.lighting.water.length &&
        tervainQA.lighting.fixtures.some(item => item.kind === 'lantern' && item.active > .1));
      await snap(page, label);
      const light = await page.evaluate(() => {
        const { water, glow } = tervainQA.lighting;
        return {
          reflection: Math.max(...water.map(lamp => lamp.strength)),
          windows: Math.max(0, ...glow.filter(pane => pane.kind === 'window').map(pane => pane.intensity)),
          lanterns: Math.max(0, ...glow.filter(pane => pane.kind === 'lantern').map(pane => pane.intensity)),
        };
      });
      if (hour === 22) {
        await page.locator('#nearby-action').filter({ hasText: 'Check opening hours' }).waitFor({ timeout: routeTimeout });
        await page.keyboard.press('f');
        const market = page.getByRole('dialog', { name: 'Westbank market' });
        await market.locator('#market-clock').filter({ hasText: 'Opens tomorrow 07:25' }).waitFor();
        await market.getByRole('button', { name: 'Wait until 07:25' }).click();
        await market.locator('#market-clock').filter({ hasText: 'Day 2 · 07:25 · Closes at 17:25' }).waitFor();
        await market.getByRole('button', { name: 'Close market' }).click();
      }
      return light;
    } finally {
      await context.close();
    }
  };
  const noon = await backdrop(12, 'westbank-high-sun');
  const night = await backdrop(22, 'westbank-lit-at-night');
  assert.ok(night.reflection > noon.reflection * 5, 'River reflections strengthen with the solar cycle');
  assert.ok(noon.windows > 0 && night.windows > noon.windows * 8, 'The panes themselves glow after dark');
  assert.ok(noon.lanterns > 0 && night.lanterns > noon.lanterns * 5, 'Lantern glass follows the same change as the light it casts');
  console.log('Outdoor practical light and river reflections adapt from noon to night.');
}

async function checkInteriorLayouts() {
  for (const site of [{ id: 1, x: 9.02, z: -6.66, name: 'Reedhouse' },
    { id: 2, x: 15.62, z: 3.94, name: 'Rillford waystation' }]) {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript(({ x, z }) => {
        localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
          Version: 9, X: x, Z: z, Hp: 3, Built: true, GuardDown: true, Bell: true, Town: { Briefed: true },
        }));
      }, site);
      await page.goto(audible.href);
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.locator('#nearby-action').filter({ hasText: site.name }).waitFor();
      await page.keyboard.press('f');
      await page.waitForFunction(id => tervainQA.state.room === id &&
        tervainQA.audio.effects.last === 'door-enter', site.id);
      const footsteps = await page.evaluate(() => tervainQA.audio.effects.footsteps);
      await page.keyboard.down('w');
      try {
        await page.waitForFunction(({ footsteps, material }) => {
          const effects = tervainQA.audio.effects;
          return effects.footsteps > footsteps && effects.last === 'step-' + material;
        }, { footsteps, material: site.id === 2 ? 'stone' : 'wood' }, { timeout: 5000 });
      } finally {
        await page.keyboard.up('w');
      }
      await snap(page, site.id === 1 ? 'reedhouse-layout' : 'waystation-layout');
      const screen = await page.waitForFunction((id) => {
        const aim = id === 1 ? [1.9, -1.65, .45] : [0, -.14, .65];
        const at = tervainQA.projectWorld(...aim);
        const prior = window.interiorTestPoint;
        window.interiorTestPoint = at;
        if (!prior || Math.hypot(at[0] - prior[0], at[1] - prior[1]) > .05) return false;
        if (document.elementFromPoint(...at)?.id !== 'world') return false;
        const hit = tervainQA.pick(...at);
        if (hit?.roomAction === (id === 1 ? 'short-rest' : 'ledger'))
          return at;
        return false;
      }, site.id, { timeout: routeTimeout });
      await page.mouse.click(...await screen.jsonValue());
      if (site.id === 1) {
        await page.waitForFunction(() => tervainQA.state.health > 3 && tervainQA.state.x > 1, null, { timeout: routeTimeout });
      } else {
        await page.waitForFunction(() => tervainQA.state.room === 2 && tervainQA.state.objective === 14,
          null, { timeout: routeTimeout });
        await page.locator('#story-caption').filter({ hasText: 'The bridge is in the road ledger.' }).waitFor({ timeout: routeTimeout });

      }
    } finally {
      await context.close();
    }
  }
  console.log('The Reedhouse bench works and the waystation ledger files the crossing report indoors.');
}

async function checkCouncilTrade() {
  async function chooseAndVisitMarket(choice, explanation, buysStone) {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript(() => {
        localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
          Version: 9, X: 17.65, Z: 5.55, Hp: 12, Built: true, GuardDown: true, Bell: true,
          World: { Inventory: [{ Id: "wood", Count: 8 }], Harvest: [], Placements: [] },
          Town: { Briefed: true, WaystationReached: true },
          Campaign: { Evidence: 7, SluiceRoll: 13 },
          ResidentClock: { Hours: 20, LastLongRest: -100, Locations: [] },
          LivingVale: { ThroughMinute: 1200, Grain: 0, Fuel: 3, Stock: [0, 0, 0, 0],
            Purses: [28, 5, 10, 12, 5, 2, 5, 0, 5, 10, 8, 3, 0, 2, 0, 0], Events: [], CrossingDay: 0 },
        }));
      });
      await page.goto(base.href);
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.state.objective === 17);
      await page.locator('#objective').click();
      const council = page.locator('#campaign-dialog');
      const voiced = choice === 'Give the quarry first draw';
      if (voiced) await page.keyboard.press('m');
      await council.getByRole('button', { name: choice, exact: true }).click({ timeout: routeTimeout });
      if (voiced) {
        const caption = page.locator('#story-caption');
        await page.waitForFunction(() => tervainQA.audio.voice.clip === 'council-quarry-choice');
        assert.match(await caption.textContent(), /Traveler.*Give the quarry first draw/s);
        assert.doesNotMatch(await caption.textContent(), /Darin Kest/);
        await page.waitForFunction(() => tervainQA.audio.voice.clip === 'council-quarry');
        assert.match(await caption.textContent(), /Darin Kest.*My crew can take the first draw/s);
        assert.doesNotMatch(await caption.textContent(), /Traveler/);
        await page.keyboard.press('m');
      }
      await page.locator('#pause').click();
      await page.locator('#town-jobs summary').click();
      await page.getByRole('button', { name: 'Track Westbank market', exact: true }).click();
      await page.locator('#resume').click();
      await page.locator('#objective').click();
      const stall = page.getByRole('dialog', { name: 'Westbank market' });
      await stall.getByRole('button', { name: 'Wait until 07:25' }).click({ timeout: routeTimeout });
      await stall.getByRole('button', { name: 'Wait one hour' }).click({ timeout: routeTimeout });
      await stall.getByText('Today’s trade', { exact: true }).click();
      await stall.locator('#market-oven').filter({ hasText: explanation }).waitFor();
      const stock = await page.evaluate(() => Object.fromEntries(tervainQA.living.goods.map(good => [good.id, good.stock])));
      const stone = stall.getByRole('button', { name: /Trade for Quarry stone/ });
      if (buysStone) {
        assert.ok(stock.stone > 0);
        await stone.click({ timeout: 10000 });
        await page.waitForFunction(before => tervainQA.living.goods.find(good => good.id === 'stone').stock === before - 1, stock.stone);
      } else {
        assert.equal(stock.stone, 0);
        assert.ok(await stone.isDisabled());
      }
      return stock;
    } finally {
      await context.close();
    }
  }
  const quarry = await chooseAndVisitMarket('Give the quarry first draw', /quarry has first draw/, true);
  const mill = await chooseAndVisitMarket('Give the mill first draw', /mill has first draw/, false);
  const rotation = await chooseAndVisitMarket('Sign a witnessed day-and-night rotation', /shared draw/, true);
  assert.equal(quarry.bread, 0);
  assert.ok(mill.bread > rotation.bread && rotation.bread > quarry.bread);
  assert.ok(quarry.stone > rotation.stone && rotation.stone > mill.stone);
  console.log('The voted water allocation changes the next morning’s bread and stone trades in the playable market.');
}

async function checkExpeditionGuidance() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: 17.65, Z: 5.55, Hp: 12, Built: true, GuardDown: true, Bell: true,
        Town: { Briefed: true, WaystationReached: true },
        Campaign: { Evidence: 7, Allocation: 'rotation', RoadOpen: true,
          Expeditions: [{}, { CompletedStops: 2 }, {}] },
        World: { Inventory: [{ Id: "wood", Count: 1 }], Harvest: [], Placements: [] },
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.guide.site === 26);
    await page.locator('#pause').click();
    assert.equal(await page.locator('#menu').evaluate(menu => menu.scrollTop), 0);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'journal-heading');
    const routes = page.locator('#journal-expeditions');
    await routes.getByText('Alder Basin', { exact: true }).waitFor();
    await routes.getByText('Rimeward Heights', { exact: true }).waitFor();
    await routes.getByText('Stone in pack: 0 of 1 needed', { exact: true }).waitFor();
    await routes.getByText('Timber in pack: 1 of 2 needed', { exact: true }).waitFor();
    await routes.getByRole('button', { name: 'Track Saltward Expanse' }).click();
    assert.equal(await page.evaluate(() => tervainQA.guide.site), 28);
    assert.equal(await page.locator('#town-jobs').getByText('Saltward Expanse', { exact: true }).count(), 0);
    await page.reload();
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.guide.site === 28);
    await page.locator('#pause').click();
    await routes.getByRole('button', { name: 'Untrack Saltward Expanse' }).waitFor();
    await page.getByRole('button', { name: 'Track main story', exact: true }).click();
    assert.ok(await page.locator('#journal-main-lead').isHidden());
    assert.equal(await page.evaluate(() => document.activeElement.id), 'journal-heading');
    assert.equal(await page.evaluate(() => tervainQA.guide.site), 26);
    console.log('The journal separates expedition routes, follows the underway road, and restores a manual route pin.');
  } finally {
    await context.close();
  }
}

async function checkAssemblyCoda() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: 16.55, Z: -2.65, Hp: 12, Built: true, GuardDown: true, Bell: true,
        Town: { Briefed: true, WaystationReached: true },
        Campaign: { Evidence: 7, Allocation: 'rotation', RoadOpen: true,
          Expeditions: Array.from({ length: 3 }, () => ({ CompletedStops: 4, Decision: 'witness' })) },
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.guide.site === 32);
    await page.locator('#objective').click();
    const assembly = page.getByRole('dialog', { name: 'The Gathering of Witnesses' });
    await assembly.getByRole('button', { name: 'The Still Water', exact: true }).click({ timeout: routeTimeout });
    await page.waitForFunction(() => tervainQA.town.campaign.ending === 'still-water' && tervainQA.guide.site === 4);
    await page.locator('#pause').click();
    const routes = page.locator('#expedition-route-list');
    await routes.getByRole('button', { name: 'Track A kettle at the Spire' }).waitFor();
    await routes.getByRole('button', { name: 'Track Bell Night' }).click();
    await page.locator('#resume').click();
    await page.locator('#objective').click();
    const coda = page.getByRole('dialog', { name: 'Bell Night' });
    await coda.getByText(/two strokes beside the quarry/).waitFor({ timeout: routeTimeout });
    await page.waitForFunction(() => tervainQA.nightBlend > .8 && tervainQA.living.hour >= 20.5 && !tervainQA.living.marketOpen);
    await page.waitForFunction(() => ['trader', 'baker', 'child'].every(id =>
      tervainQA.living.actors.some(actor => actor.id === id && actor.visible && !actor.moving && actor.activity.includes('Bell Night')) &&
      tervainQA.livingPositions.some(actor => actor.id === id && Math.hypot(actor.x - 12, actor.z + 3.8) < 4)));
    await snap(page, 'bell-night-coda');
    await coda.getByRole('button', { name: 'Close' }).click();
    assert.ok(await page.evaluate(() => tervainQA.nightBlend > .8));
    await page.locator('#pause').click();
    await page.reload();
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.town.campaign.ending === 'still-water' &&
      tervainQA.town.life.coda === 'bell-night' && tervainQA.living.hour >= 20.5 && tervainQA.nightBlend > .8);
    await page.locator('#pause').click();
    await page.locator('#journal-writings summary').click();
    await page.locator('#journal-writing-list').getByRole('button', { name: 'The last page of the ledger', exact: true }).click();
    const ledger = page.getByRole('dialog', { name: 'The last page of the ledger' });
    await ledger.getByText(/returned the seals to the spring/).waitFor();
    await ledger.getByRole('button', { name: 'Close' }).click();
    await page.locator('#journal-writing-list').getByRole('button', { name: 'Bell Night', exact: true }).click();
    await coda.getByText(/two strokes beside the quarry/).waitFor();
    await coda.getByRole('button', { name: 'Close' }).click({ timeout: 5000 });
    await page.getByRole('dialog', { name: 'Camp journal' }).waitFor();
    console.log('The witnessed Assembly ending leads to Bell Night and preserves the epilogue in the journal after reload.');
  } finally {
    await context.close();
  }
}

async function checkAssemblyFreight() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: 16.55, Z: -2.65, Hp: 12, Built: true, GuardDown: true, Bell: true,
        Town: { Briefed: true, WaystationReached: true },
        Campaign: { Evidence: 7, Allocation: 'rotation', RoadOpen: true,
          Expeditions: Array.from({ length: 3 }, () => ({ CompletedStops: 4, Decision: 'witness' })) },
        ResidentClock: { Hours: 20, LastLongRest: -100, Locations: [] },
        LivingVale: { ThroughMinute: 1200, Grain: 0, Fuel: 3, Stock: [0, 0, 0, 0],
          Purses: [28, 5, 10, 12, 5, 2, 5, 0, 5, 10, 8, 3, 0, 2, 0, 0], Events: [], CrossingDay: 0 },
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.guide.site === 32);
    await page.locator('#objective').click();
    await page.getByRole('dialog', { name: 'The Gathering of Witnesses' })
      .getByRole('button', { name: 'The Iron Charter', exact: true }).click({ timeout: routeTimeout });
    await page.waitForFunction(() => tervainQA.town.campaign.ending === 'iron-charter');
    assert.equal(await page.evaluate(() => tervainQA.living.events.some(event => event.kind === 'assembly-freight')), false);
    await page.locator('#pause').click();
    await page.locator('#town-jobs summary').click();
    await page.getByRole('button', { name: 'Track Westbank market', exact: true }).click();
    await page.locator('#resume').click();
    await page.locator('#objective').click();
    const stall = page.getByRole('dialog', { name: 'Westbank market' });
    await stall.getByRole('button', { name: 'Wait until 07:25' }).click({ timeout: routeTimeout });
    await stall.getByText('Today’s trade', { exact: true }).click();
    await stall.getByText(/receives 2 extra grain from the Marcher freight charter/).waitFor();
    await snap(page, 'assembly-freight-receipt');
    await stall.getByRole('button', { name: 'Wait one hour' }).click({ timeout: routeTimeout });
    await stall.getByText(/8 on the stall/).waitFor();
    await snap(page, 'assembly-freight-market');
    console.log('The Iron Charter vote sends two extra grain on the following morning and stocks eight loaves.');
  } finally {
    await context.close();
  }
}

async function checkFreightCart() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => {
      localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 9, X: -2.5, Z: 2.25, Hp: 12, Built: true, GuardDown: true, Bell: true,
        Town: { Briefed: true, WaystationReached: true },
        Campaign: { Evidence: 7, Allocation: 'rotation', RoadOpen: true, Ending: 'iron-charter', FreightFromDay: 1,
          Expeditions: Array.from({ length: 3 }, () => ({ CompletedStops: 4, Decision: 'witness' })) },
        ResidentClock: { Hours: 24 + 6.86, LastLongRest: -100, Locations: [] },
      }));
    });
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => {
      const freight = tervainQA.freightCart;
      const axle = freight?.axle;
      const carter = tervainQA.livingPositions.find(actor => actor.id === 'freighter');
      return tervainQA.playing && freight?.sacks === 2 && freight.solid && axle && carter &&
        Math.abs(freight.wheelTurn) > 1 && Math.hypot(axle.x - carter.x, axle.z - carter.z) > .8 &&
        Math.abs(axle.z - carter.z) < .15 && Math.abs(axle.crossSlope) < .05;
    }, null, { timeout: routeTimeout });
    await snap(page, 'assembly-freight-handcart');
    await page.waitForFunction(() => {
      const carter = tervainQA.livingPositions.find(actor => actor.id === 'freighter');
      const axle = tervainQA.freightCart?.axle;
      return carter && axle && carter.x < -1.7 && axle.x - carter.x > .65 && Math.abs(axle.z - carter.z) < .2;
    }, null, { timeout: routeTimeout });
    console.log('Two sacks ride on the Assembly handcart as it rolls behind Brin across the bridge.');
  } finally {
    await context.close();
  }
}

async function checkSocialRollReadout() {
  const cases = [
    [259, 'deceive', /vs Mara Venn’s d20 15 \+ 3 = 18 · Tie · Defender holds/, 'failure'],
    [1, 'charm', /Mara Venn’s Wisdom save · d20 9 \+ 2 = 11 · DC 12 · Charmed/, 'success'],
    [10, 'charm', /Mara Venn’s Wisdom save · d20 10 \+ 2 = 12 · DC 12 · Resisted/, 'failure'],
  ];
  for (const [seed, action, expected, outcome] of cases) {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript(seed => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 9, X: -9.13, Z: 1.41, Hp: 12, Residents: { RandomState: seed }, SharedSpellSlots: 2,
      })), seed);
      await page.goto(base.href);
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      const mara = await findTarget(page, { site: 6 });
      assert.ok(mara);
      await page.mouse.click(...mara, { button: 'right' });
      await page.locator('#dialogue-speaker').filter({ hasText: 'Mara Venn' }).waitFor();
      const choice = (id) => page.locator(`[data-dialogue-choice="${id}"]`);
      await page.locator('[data-dialogue-topic="approach"]').click();
      await choice(action).click();
      const row = page.locator('#dialogue-check');
      await row.filter({ hasText: expected }).waitFor();
      assert.equal(await row.getAttribute('data-outcome'), outcome);
      if (seed === 1) {
        await choice('back-topic').click();
        await page.locator('[data-dialogue-topic="story"]').click();
        await choice('persuade').click();
        await row.filter({ hasText: 'Advantage (rolled' }).waitFor();
        const rolls = /d20 (\d+) \+ (\d+) = (\d+) · Advantage \(rolled (\d+) and (\d+)\)/.exec(await row.textContent());
        assert.ok(rolls);
        const [kept, modifier, total, first, second] = rolls.slice(1).map(Number);
        assert.equal(kept, Math.max(first, second));
        assert.equal(total, kept + modifier);
        await snap(page, 'dialogue-advantage');
      }
    } finally {
      await context.close();
    }
  }
  console.log('Dialogue explains contested ties, who saved against Charm Person, and the kept advantage die.');
}

async function checkBridgeGroundPick() {
  for (const touch of [false, true]) {
    const context = await browser.newContext(touch
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1120, height: 700 } });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 9, X: -2, Z: 0, Hp: 12, Built: true, GuardDown: true, Bell: true, Town: { Briefed: true },
      })));
      await page.goto(base.href);
      const start = page.getByRole('button', { name: 'Continue', exact: true });
      if (touch) await start.tap({ timeout: routeTimeout });
      else await start.click({ timeout: routeTimeout });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
      const deck = await page.waitForFunction(() => {
        for (const x of [1.5, 1.1, 1.9]) {
          for (const lift of [.9, 1.15, 1.4, 1.65, 1.9]) {
            const screen = tervainQA.projectWorld(x, 0, lift);
            if (document.elementFromPoint(...screen)?.id !== 'world') continue;
            const hit = tervainQA.pick(...screen);
            if (hit?.kind === 'ground' && !hit.water && Number.isFinite(hit.q) &&
                Math.abs(hit.z) < .50 && hit.x > .6 && hit.x < 2.8)
              return { screen, x: hit.x, z: hit.z };
          }
        }
        return false;
      }, null, { timeout: routeTimeout }).then(handle => handle.jsonValue());
      if (touch) await page.touchscreen.tap(...deck.screen);
      else await page.mouse.click(...deck.screen);
      await page.waitForFunction(({ x, z }) => tervainQA.state.planned === 0 &&
        Math.hypot(tervainQA.state.x - x, tervainQA.state.z - z) < .10, deck, { timeout: routeTimeout });
      assert.equal(await page.evaluate(() => tervainQA.state.waterDepth), 0);
    } finally {
      await context.close();
    }
  }
  console.log('The repaired span is directly walkable by clicking or tapping the deck.');
}

async function checkConversationPreload() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    const requests = [];
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (path.includes('/audio/voices/')) requests.push(path.split('/').at(-1));
    });
    await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 9, X: -9.13, Z: 1.41, Hp: 12,
    })));
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    assert.deepEqual(requests, []);
    await page.keyboard.press('m');
    await page.waitForFunction(() => !tervainQA.audio.muted);
    const mara = await findTarget(page, { site: 6 });
    assert.ok(mara);
    await page.mouse.click(...mara, { button: 'right' });
    await page.locator('#dialogue-speaker').filter({ hasText: 'Mara Venn' }).waitFor();
    await page.locator('[data-dialogue-topic="story"]').click();
    await page.locator('[data-dialogue-choice="backstory"]').click();
    await page.waitForFunction(() => tervainQA.audio.voice.clip === 'traveler-mara-backstory', null, { timeout: routeTimeout });
    assert.ok(requests.includes('mara-backstory.m4a'), 'The reply request starts before the current voice finishes');
    await page.waitForFunction(() => tervainQA.audio.voice.clip === 'mara-backstory', null, { timeout: routeTimeout });
    assert.equal(requests.filter(file => file === 'mara-backstory.m4a').length, 1);
    console.log('Muted startup skips dialogue downloads and Mara’s reply is fetched once ahead of playback.');
  } finally {
    await context.close();
  }
}

async function checkCrossingRepairSupplies() {
  for (const rope of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript(rope => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 9, X: -4.55, Z: .42, Hp: 12, Town: { Briefed: true },
        World: { Inventory: [{ Id: 'wood', Count: 1 }, ...(rope ? [{ Id: 'rope', Count: 1 }] : [])] },
      })), rope);
      await page.goto(base.href);
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
      const bridge = await findTarget(page, { site: 3 });
      assert.ok(bridge, 'The damaged crossing is still a selectable object');
      await page.mouse.click(...bridge);
      const repair = page.locator('#target-action');
      await repair.waitFor();
      if (rope) {
        assert.equal(await page.locator('#target-detail').textContent(), 'Uses 1 timber and 1 braided rope.');
        assert.equal(await repair.isEnabled(), true);
        await repair.click();
        await page.waitForFunction(() => tervainQA.state.built, null, { timeout: routeTimeout });
        assert.deepEqual(await page.evaluate(() => [tervainQA.state.timber, tervainQA.state.rope]), [0, 0]);
      } else {
        assert.equal(await page.locator('#target-detail').textContent(), 'Bring 1 braided rope.');
        assert.equal(await repair.isDisabled(), true);
        await page.locator('#nearby-action').waitFor({ state: 'hidden' });
        await page.keyboard.press('f');
        await page.locator('#status').filter({ hasText: 'Bring 1 braided rope.' }).waitFor();
        assert.equal(await page.evaluate(() => tervainQA.state.planned), 0);
      }
    } finally {
      await context.close();
    }
  }
  console.log('The crossing panel names the missing rope and repairs directly once supplies are in the Pack.');
}

async function checkPaidCraftResume() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 9, X: -8, Z: -4.9, Hp: 12, Town: { Briefed: true },
      CraftJobs: [{ Recipe: 'rope', Count: 2, Progress: 1 }],
      World: { Inventory: [{ Id: 'wood', Count: 1 }] },
    })));
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.locator('#pause').click();
    await page.locator('#journal').filter({ hasText: 'Resume rope work at the bench' }).waitFor();
    assert.match(await page.locator('#journal-crossing-supplies').textContent(), /Timber 1\/1 · Braided rope 0\/1/);
    await page.locator('#resume').click();
    await page.locator('#pack-toggle').click();
    await page.locator('#supplies-toggle').click();
    const rope = page.locator('[data-recipe="rope"]');
    await rope.filter({ hasText: 'Resume making rope' }).waitFor();
    assert.match(await rope.textContent(), /1 \/ 2 work steps · 2 paid for/);
    await rope.click();
    await rope.filter({ hasText: 'Making rope' }).waitFor();
    await page.waitForFunction(() => tervainQA.world.inventory.some(item => item.id === 'rope' && item.count === 2));
  } finally {
    await context.close();
  }
  console.log('Paid crafting reloads at its saved step and resumes without charging materials again.');
}

async function checkPackProvisionPreview() {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 9, X: -8, Z: -4.9, Hp: 11,
      World: { Inventory: [
        { Id: 'bread', Count: 2 }, { Id: 'stone', Count: 1 },
        { Id: 'hatchet', Count: 1 }, { Id: 'pickaxe', Count: 1 }, { Id: 'sickle', Count: 1 },
      ] },
    })));
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.locator('#pack-toggle').click();
    assert.equal(await page.locator('#items-toggle').getAttribute('aria-pressed'), 'true');
    await page.locator('#field-recipes').waitFor({ state: 'hidden' });
    await page.locator('[data-pack-category="gear"]').click();
    const items = page.locator('#field-inventory .pack-item-label');
    await items.filter({ hasText: 'Stone pickaxe' }).waitFor();
    assert.deepEqual(await items.allTextContents(), [
      'Stone hatchetGathers two timber per cut',
      'Stone pickaxeGathers more stone and mines copper',
      'Copper sickleGathers two bundles of rushes or herbs',
    ]);
    await page.locator('[data-pack-category="materials"]').click();
    assert.deepEqual(await items.allTextContents(), ['StoneCut schist · Footings & hearths']);
    const filter = page.getByRole('button', { name: 'Provisions', exact: true });
    await filter.focus();
    await page.keyboard.press('Enter');
    assert.equal(await filter.getAttribute('aria-pressed'), 'true');
    assert.ok(await filter.evaluate(button => button === document.activeElement));
    const loaf = page.locator('[data-provision="bread"]');
    await loaf.filter({ hasText: '+1 HP' }).waitFor();
    await loaf.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => tervainQA.state.health === 12 &&
      tervainQA.world.inventory.some(item => item.id === 'bread' && item.count === 1));
    assert.equal(await loaf.isDisabled(), true);
    assert.doesNotMatch(await loaf.textContent(), /HP/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pack-close');
  } finally {
    await context.close();
  }
  console.log('Pack filtering retains keyboard focus and food previews and restores only the missing health.');
}

async function checkCampfireRestPreview() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 9, X: -5.35, Z: 3.5, Hp: 3, Residents: { RandomState: 1 },
      World: { Placements: [{ Id: 1, Recipe: 'campfire', Q: -7, R: 4, Rotation: 0 }] },
    })));
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
    assert.equal(await page.evaluate(() => tervainQA.rest.short), false, 'The traveler starts out of reach');
    const fire = await page.evaluate(() => tervainQA.world.placements.find(({ id }) => id === 1));
    const target = await findTarget(page, { placement: fire });
    assert.ok(target);
    await page.mouse.click(...target);
    const rest = page.locator('#target-action');
    await rest.waitFor();
    assert.match(await page.locator('#target-detail').textContent(), /Recover 5–9 HP/);
    assert.equal(await rest.isEnabled(), true);
    await rest.click();
    await page.waitForFunction(() => tervainQA.rest.hitDice === 0 && tervainQA.state.health > 3);
    await page.locator('#target-detail').filter({ hasText: 'No Hit Dice left' }).waitFor();
    assert.equal(await rest.isDisabled(), true);
    await page.keyboard.press('f');
    assert.equal(await page.evaluate(() => tervainQA.state.planned), 0);
    assert.equal(await page.evaluate(() => tervainQA.state.work), -1);
  } finally {
    await context.close();
  }
  console.log('A distant campfire previews recovery, the traveler rests once, and the spent die blocks another rest.');
}

async function checkOffscreenCrowd() {
  const context = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  try {
    const page = await context.newPage();
    monitor(page);
    await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 9, X: 6.3, Z: 2, Hp: 12, Bell: true, GuardDown: true, Built: true, Town: { Briefed: true },
      ResidentClock: { Hours: 7 + 55 / 60 },
    })));
    await page.goto(base.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => {
      const npc = tervainQA.livingTraffic('hunter');
      return npc && !npc.visible && !npc.dormant && npc.walking;
    }, null, { timeout: routeTimeout });
    const before = await page.evaluate(() => tervainQA.livingTraffic('hunter'));
    await page.waitForFunction(old => {
      const npc = tervainQA.livingTraffic('hunter');
      return !npc.visible && !npc.dormant && Math.hypot(npc.x - old.x, npc.z - old.z) >= .45;
    }, before, { timeout: routeTimeout });
    const outside = await page.evaluate(() => tervainQA.livingTraffic('hunter'));
    await page.mouse.move(550, 330);
    await page.mouse.wheel(0, 1400);
    await page.waitForFunction(() => tervainQA.livingTraffic('hunter')?.visible, null, { timeout: routeTimeout });
    const seen = await page.evaluate(() => tervainQA.livingTraffic('hunter'));
    assert.ok(Math.hypot(seen.x - outside.x, seen.z - outside.z) < 1.35,
      'Zooming out reveals Sorel on the same walking route');
  } finally {
    await context.close();
  }
  console.log('Sorel walks beyond draw range and stays on the same route when the camera zooms out.');
}

async function checkDryFootContacts() {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 }, reducedMotion });
    try {
      const page = await context.newPage();
      monitor(page);
      await page.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 9, X: -9.3, Z: .42, Hp: 12, Town: { Briefed: true },
      })));
      await page.goto(base.href);
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
      const startX = await page.evaluate(() => tervainQA.state.x);
      const target = await page.evaluate(() => {
        for (const [x, z] of [[-5.2, .42], [-6, .5], [-12.3, .4]]) {
          const p = tervainQA.projectWorld(x, z, 0);
          const hit = tervainQA.pick(...p);
          if (document.elementFromPoint(...p)?.id === 'world' && hit?.kind === 'ground' && !hit.water) return p;
        }
        return null;
      });
      assert.ok(target);
      await page.mouse.click(...target);
      await page.waitForFunction((x) => tervainQA.state.planned === 0 && Math.abs(tervainQA.state.x - x) > 2,
        startX, { timeout: routeTimeout });
      const steps = await page.evaluate(() => tervainQA.dustSteps);
      if (reducedMotion === 'reduce') assert.equal(steps, 0);
      else assert.ok(steps > 0);
    } finally {
      await context.close();
    }
  }
  console.log('Running on the dry road marks boot contacts, and reduced motion skips the dust.');
}

try {
  await checkFreightCart();
  await checkOffscreenCrowd();
  await checkDryFootContacts();
  await checkPackProvisionPreview();
  await checkCrossingRepairSupplies();
  await checkConversationPreload();
  await checkBridgeGroundPick();
  await checkSocialRollReadout();
  await checkAssemblyFreight();
  await checkAssemblyCoda();
  await checkExpeditionGuidance();
  await checkCouncilTrade();
  await checkInteriorLayouts();
  await checkOutdoorLightCycle();
  await checkShrineVigil();
  await checkPartialCombatLoot();
  await checkTouchReactionPreview();
  await checkMarketRestitution();
  await checkShelterRest();
  await checkCampfireRestPreview();
  await checkShelterRest(true);
  await checkOffRouteOpening();
  await checkWorldSteering();
  await checkWorkbenchApproach();
  await checkPaidCraftResume();
  await checkRally(browser, base, monitor, routeTimeout);
  const ctx = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const page = await ctx.newPage();
  monitor(page);
  await page.goto(base.href);
  await page.getByRole('button', { name: 'New Journey', exact: true }).waitFor({ timeout: 60000 });
  const decoded = await page.evaluate(async () => {
    const root = new URL('audio/', document.baseURI);
    const ledger = await (await fetch(new URL('reed-crossing-provenance.json', root))).json();
    const ctx = new OfflineAudioContext(1, 1, 22050);
    const outcomes = [];
    for (let i = 0; i < ledger.recordings.length; i += 4) {
      outcomes.push(...await Promise.all(ledger.recordings.slice(i, i + 4).map(async ({ file, durationSeconds }) => {
        const response = await fetch(new URL(file, root));
        const clip = await ctx.decodeAudioData(await response.arrayBuffer());
        let peak = 0;
        for (const sample of clip.getChannelData(0)) peak = Math.max(peak, Math.abs(sample));
        return { file, valid: response.ok && clip.numberOfChannels === 1 &&
          Math.abs(clip.duration - durationSeconds) < 0.1 && peak > 0.015 && peak < 0.99 };
      })));
    }
    return outcomes;
  });
  assert.ok(decoded.length > 80);
  assert.deepEqual(decoded.filter(({ valid }) => !valid), [], 'All credited recordings decode with headroom');
  await snap(page, 'title');
  await page.locator('#start').click();
  await page.waitForFunction(() => window.tervainQA?.playing && window.tervainQA.draws > 0);
  assert.equal(await page.evaluate(() => tervainQA.version), release.version);
  await actionCues(page, [
    ['#objective', 'movement', 'objective'],
    ['#pack-toggle', 'storage', 'inventory'],
    ['#pause', 'record', 'camp'],
  ]);
  const openingMap = page.locator('#vale-map-sheet [role="img"]');
  await openingMap.waitFor();
  await page.waitForFunction(() => document.querySelector('#vale-map-sheet [role="img"]')
    ?.getAttribute('aria-label')?.includes('Read the Westbank notice'));
  await page.getByRole('button', { name: 'Hide minimap' }).click();
  await openingMap.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Show minimap' }).click();
  await openingMap.waitFor();
  await page.locator('#nearby-action').filter({ hasText: 'Westbank notice board' }).waitFor({ timeout: routeTimeout });
  assert.equal(await page.evaluate(() => tervainQA.nearby), 'site:7');
  assert.ok(await findTarget(page, { site: 7 }), 'The notice board has a selectable world model');
  await page.keyboard.press('f');
  await page.waitForFunction(() => tervainQA.state.objective === 0);
  await page.locator('#pause').click();
  await page.locator('#town-jobs summary').click();
  await page.getByRole('button', { name: 'Track Watermarked dispatch', exact: true }).click();
  assert.equal(await page.evaluate(() => tervainQA.guide.site), 8);
  await page.getByRole('button', { name: 'Untrack Watermarked dispatch', exact: true }).click();
  assert.equal(await page.evaluate(() => tervainQA.guide.site), 0);
  await page.locator('#resume').click();
  console.log('Opened Westbank with F, tested the minimap, and tracked an optional town job.');
  const castAtArrival = await page.evaluate(() => tervainQA.cast.map((a) => [a.slot, a.clip]));
  assert.deepEqual(castAtArrival.filter(([slot]) => slot !== 'reeve'), [
    ['traveler', 'Idle'],
    ['ferryman', 'Idle'],
    ['guard', 'Idle'],
  ]);
  assert.ok(castAtArrival.some(([slot, clip]) => slot === 'reeve' && ['Idle', 'Work'].includes(clip)));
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
  const slots = await page.evaluate(() => tervainQA.loadedAssets);
  const catalog = await (await page.request.get(new URL('models.json', base).href)).json();
  const supplied = Object.keys(catalog)
    .filter((key) => catalog[key].url)
    .sort();
  assert.deepEqual(slots.sort(), supplied);
  console.log('Loaded the 3D world and its ' + supplied.length + ' supplied models.');
  const lighting = await page.evaluate(() => tervainQA.lighting);
  const lanterns = lighting.fixtures.filter(({ kind }) => kind === 'lantern');
  const windows = lighting.fixtures.filter(({ kind }) => kind === 'window');
  assert.ok(lanterns.length >= 3 && windows.length >= 2, 'The river lamps and inhabited windows emit light');
  for (const fixture of lighting.fixtures) {
    assert.ok(fixture.position.every(Number.isFinite));
    assert.ok(Number.isFinite(fixture.range) && fixture.range > 0);
    assert.ok(Number.isFinite(fixture.active) && fixture.active >= 0);
  }
  assert.ok(
    windows.every(({ direction }) => direction?.every(Number.isFinite) &&
      direction[1] < 0 && Math.hypot(direction[0], direction[2]) > 0.25),
    'Window light points down and outward',
  );
  assert.ok(lanterns.filter(({ active }) => active > 0).length <= lighting.budget.points);
  assert.ok(windows.filter(({ active }) => active > 0).length <= lighting.budget.windows);
  for (const [x, z] of [[-3.35, -1.6], [6.34, 1.56], [1.6, 5.6]]) {
    assert.ok(
      lighting.water.some(({ position, strength }) =>
        strength > 0 && Math.hypot(position[0] - x, position[2] - z) < 1.25),
      `A lamp at ${x}, ${z} lights the water beneath it`,
    );
  }
  await page.locator('#pause').click();
  assert.equal(await page.locator('#menu').getByRole('slider').count(), 0);
  await page.locator('#journal-settings summary').click();
  await page.locator('#sound').click();
  await page.locator('#resume').click();
  await page.waitForFunction(() => {
    const a = tervainQA.audio;
    return !a.muted && a.effects.loaded >= 5 && a.river.ready && a.river.playing;
  });
  await page.keyboard.down('d');
  try {
    await page.waitForFunction(() => {
      const { effects } = tervainQA.audio;
      return effects.footsteps > 0 && effects.recorded > 0 && effects.last?.startsWith('step-');
    }, null, { timeout: routeTimeout });
  } finally {
    await page.keyboard.up('d');
  }
  await page.keyboard.press('m');
  await page.waitForFunction(() => tervainQA.audio.muted && !tervainQA.audio.river.playing);
  const mutedEffects = await page.evaluate(() => tervainQA.audio.effects);
  const beforeDodge = await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]);
  await page.keyboard.press('Space');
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
  const whileMuted = await page.evaluate(() => tervainQA.audio.effects);
  assert.equal(whileMuted.recorded, mutedEffects.recorded);
  assert.equal(whileMuted.synthesized, mutedEffects.synthesized);
  await page.keyboard.press('Escape');
  await page.locator('#resume').click();
  await snap(page, 'strand');
  console.log('Both recordings, dodge displacement, keyboard movement and pause passed.');
  await page.keyboard.press('m');
  await page.waitForFunction(() => !tervainQA.audio.muted);
  const waitForRecording = (page, speaker, starts, slot, clip) => Promise.all([
    page.waitForFunction(
      ({ speaker, starts, clip }) => {
        const voice = tervainQA.audio.voice;
        const panel = document.querySelector('#dialogue-panel');
        const caption = document.querySelector('#dialogue-line').textContent;
        return voice.active && tervainQA.worldAudio.focus === 'speech' && voice.starts === starts && voice.speaker === speaker &&
          voice.clip === clip && voice.text && panel.open &&
          document.querySelector('#dialogue-speaker').textContent === speaker && caption.includes(voice.text);
      },
      { speaker, starts, clip },
      { timeout: routeTimeout },
    ),
    page.waitForFunction(
      (slot) => tervainQA.cast.find((person) => person.slot === slot).clip === 'Point',
      slot,
      { timeout: routeTimeout },
    ),
  ]);
  const waitForGuidance = (page, starts, guidance) => page.waitForFunction(
    ({ starts, guidance }) => {
      const voice = tervainQA.audio.voice;
      return !voice.active && tervainQA.worldAudio.focus === 'exploration' && voice.starts === starts &&
        document.querySelector('#dialogue-panel').open &&
        document.querySelector('#dialogue-line').textContent.includes(guidance);
    },
    { starts, guidance },
    { timeout: routeTimeout },
  );
  const chooseDialogue = (page, choice) => page.locator(`[data-dialogue-choice="${choice}"]`);
  const dialogueTopic = (page, topic) => page.locator(`[data-dialogue-topic="${topic}"]`);
  const leaveDialogue = async (page, touch = false) => {
    const leave = chooseDialogue(page, 'leave');
    if (touch) await leave.tap();
    else await leave.click();
    await page.locator('#dialogue-panel').waitFor({ state: 'hidden' });
  };
  const findResident = async (page, site) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const target = await findTarget(page, { site });
      if (target) return target;
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    return null;
  };
  assert.equal(await page.evaluate(() => tervainQA.audio.voice.starts), 0);
  const mara = await findTarget(page, { site: 6 });
  assert.ok(mara, 'Mara can be hovered and selected');
  await page.mouse.move(...mara);
  await page.locator('#target-hover').filter({ hasText: 'Mara Venn' }).waitFor();
  assert.equal(await page.evaluate(() => tervainQA.selected), null);
  await page.mouse.click(...mara);
  assert.equal(await page.evaluate(() => tervainQA.selected), 'site:6');
  assert.equal(await page.evaluate(() => tervainQA.state.planned), 0);
  assert.equal(await page.evaluate(() => tervainQA.audio.voice.starts), 0, 'Hover and selection stay silent');
  await actionCues(page, [['#target-action', 'conversation', 'talk']]);
  await page.getByRole('button', { name: 'Talk', exact: true }).click();
  await waitForRecording(page, 'Mara Venn', 1, 'reeve', 'mara-intro');
  await page.keyboard.press('m');
  await page.waitForFunction(() => tervainQA.audio.muted && !tervainQA.audio.voice.active);
  await waitForGuidance(page, 1, 'Three grain carts on my ledger.');
  assert.ok(await page.locator('#dialogue-panel button:visible').count() <= 5, 'The opening conversation is brief');
  assert.ok(await chooseDialogue(page, 'flirt').isHidden() && await chooseDialogue(page, 'fight').isHidden());
  await dialogueTopic(page, 'story').click();
  await actionCues(page, [
    ['[data-dialogue-choice="check"]', 'insight', 'insight'],
    ['[data-dialogue-choice="persuade"]', 'influence', 'persuasion'],
  ]);
  await snap(page, 'dialogue-actions');
  await chooseDialogue(page, 'check').click();
  const insightCheck = page.locator('#dialogue-check[data-outcome]');
  await insightCheck.waitFor();
  const firstCheck = await insightCheck.textContent();
  const breakdown = /^d20 (\d+) \+ 2 = (\d+) · DC 12 · (Success|Failure)$/.exec(firstCheck);
  assert.ok(breakdown, 'Insight displays the d20, modifier, DC and outcome');
  const [, die, total, outcome] = breakdown;
  assert.ok(Number(die) >= 1 && Number(die) <= 20 && Number(total) === Number(die) + 2);
  assert.equal(outcome, Number(total) >= 12 ? 'Success' : 'Failure');
  await snap(page, 'reeve');
  await page.keyboard.press('Escape');
  await chooseDialogue(page, 'advice').waitFor();
  const beforeWalking = await page.evaluate(() => [tervainQA.state.x, tervainQA.state.z]);
  await page.keyboard.down('KeyD');
  await page.waitForFunction(([x, z]) => Math.hypot(tervainQA.state.x - x, tervainQA.state.z - z) > .13,
    beforeWalking, { timeout: routeTimeout });
  await page.keyboard.up('KeyD');
  await page.locator('#dialogue-panel').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => tervainQA.encounter), null, 'Walking out of a conversation stays in exploration');
  await page.getByRole('button', { name: 'Talk', exact: true }).click();
  await waitForGuidance(page, 1, 'Three grain carts on my ledger.');
  await dialogueTopic(page, 'story').click();
  await chooseDialogue(page, 'check').click();
  await insightCheck.waitFor();
  assert.equal(await insightCheck.textContent(), firstCheck, 'Reopening dialogue keeps the same Insight result');
  await leaveDialogue(page);
  await page.keyboard.press('m');
  await page.waitForFunction(() => !tervainQA.audio.muted);
  const torren = await findResident(page, 5);
  assert.ok(torren, 'Torren has a world target');
  await page.mouse.click(...torren, { button: 'right' });
  await waitForRecording(page, 'Torren', 2, 'ferryman', 'torren-intro');
  await dialogueTopic(page, 'story').click();
  await chooseDialogue(page, 'history').click();
  await page.waitForFunction(() => tervainQA.audio.voice.clip === 'traveler-torren-history' &&
    tervainQA.audio.voice.active && tervainQA.audio.voice.starts === 3, null, { timeout: routeTimeout });
  await waitForRecording(page, 'Torren', 4, 'ferryman', 'torren-history');
  await page.keyboard.press('m');
  await page.waitForFunction(() => tervainQA.audio.muted && !tervainQA.audio.voice.active);
  await waitForGuidance(page, 4, 'After the bridge went up, the boat stayed.');
  await chooseDialogue(page, 'back-topic').click();
  await chooseDialogue(page, 'advice').click();
  await waitForGuidance(page, 4, 'sound timber on the track behind my house.');
  await snap(page, 'ferryman');
  await leaveDialogue(page);
  console.log('Dialogue presents voices and choices, shows d20 checks and keeps their result across reopening.');
  const timber = await findTarget(page, { site: 0 });
  assert.ok(timber, 'Site zero can be selected');
  await page.mouse.click(...timber);
  await page.locator('#target-action').filter({ hasText: 'Gather timber' }).waitFor();
  await actionCues(page, [['#target-action', 'gather', 'timber']]);
  await page.keyboard.press('f');
  await page.getByRole('progressbar', { name: 'Gathering timber' }).waitFor({ timeout: routeTimeout });
  await page.locator('#target-action').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => tervainQA.state.timber === 1, null, { timeout: routeTimeout });
  await page.locator('#status').filter({ hasText: '+1 Timber' }).waitFor();
  const stage = async (test) => {
    await page.locator('#objective').click();
    await page.waitForFunction(test, null, { timeout: routeTimeout });
  };
  await stage(() => tervainQA.state.rush === 1);
  await page.locator('#pause').click();
  await page.locator('#to-title').click();
  await page.addInitScript(() => {
    const key = 'tervain:0.3:reed-crossing:1';
    const entry = localStorage.getItem(key);
    if (!entry || sessionStorage.getItem('crossing-history-seeded')) return;
    sessionStorage.setItem('crossing-history-seeded', '1');
    const save = JSON.parse(entry);
    // An exact DC 14 watchword success is replayable across the browser route.
    localStorage.setItem(key, JSON.stringify({ ...save, Residents: { ...save.Residents, RandomState: 8 } }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  assert.equal(await page.evaluate(() => tervainQA.state.timber + tervainQA.state.rush), 2);
  assert.equal(await page.evaluate(() => tervainQA.audio.muted), true);
  await stage(() => tervainQA.state.rope === 1);
  await stage(() => tervainQA.state.built === 1);
  console.log('Restored inventory, crafted rope and repaired the bridge.');
  await page.waitForFunction(
    () => tervainQA.lighting.fixtures.some(({ kind, active, position }) =>
      kind === 'lantern' && active > 0 &&
      Math.hypot(position[0] - tervainQA.state.x, position[2] - tervainQA.state.z) < 6),
    null, { timeout: routeTimeout },
  );
  await snap(page, 'bridge');
  const heard = await page.evaluate(() => tervainQA.audio.splashCount);
  await page.keyboard.press('m');
  await page.waitForFunction((count) => tervainQA.audio.splashCount > count, heard, {
    timeout: routeTimeout,
  });
  await page.keyboard.press('m');
  await stage(() => tervainQA.guide?.site === 13 && tervainQA.town.life.writings.includes('aldric-flood-post'));
  await stage(() => tervainQA.town.campaign.sentinelReleased && tervainQA.encounter === null);
  assert.equal(await page.evaluate(() => tervainQA.state.guardHealth), 18);
  await page.locator('#pause').click();
  await page.locator('#journal-fate summary').click();
  await page.locator('#fate-gods').filter({ hasText: 'A spell waits in the basin.' }).waitFor();
  assert.equal(await page.locator('#fate-gods li').count(), 3);
  await page.locator('#resume').click();
  await page.keyboard.press('m');
  const recordedCount = Object.keys(fieldSfx).length;
  await page.waitForFunction((count) => !tervainQA.audio.muted && tervainQA.audio.effects.loaded === count, recordedCount);
  await stage(() => tervainQA.state.bell === 1);
  await page.waitForFunction(() => tervainQA.audio.effects.last === 'bell' && tervainQA.audio.effects.recorded > 0);
  await page.keyboard.press('m');
  await snap(page, 'bell');
  await page.locator('#pause').click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  assert.equal(await page.evaluate(() => tervainQA.state.bell), 1);
  assert.equal(await page.evaluate(() => tervainQA.state.objective), 10);
  console.log('Read Aldric’s oath, verified Nera’s response and rang the bell without fighting.');
  const resources = page.locator('#field-resources summary');
  const gather = async (name, item, minimum, material) => {
    if (await page.evaluate(() => tervainQA.audio.muted)) await page.keyboard.press('m');
    while (!(await page.evaluate(([item, minimum]) =>
      (tervainQA.world.inventory.find((row) => row.id === item)?.count ?? 0) >= minimum,
      [item, minimum]))) {
      const [before, contacts] = await page.evaluate((item) => [
        tervainQA.world.inventory.find((row) => row.id === item)?.count ?? 0,
        tervainQA.audio.effects.gatherContacts,
      ], item);
      await page.locator('#pack-toggle').click();
      await page.locator('#supplies-toggle').click();
      if (!(await resources.evaluate((tag) => tag.parentElement.open))) await resources.click();
      await page.locator('#resource-list button').filter({ hasText: name }).click();
      await page.waitForFunction((contacts) => {
        const { state, cast, audio } = tervainQA;
        return audio.effects.gatherContacts > contacts && state.work < 0 &&
          cast.find(actor => actor.slot === 'traveler')?.pose === 'work';
      }, contacts, { timeout: routeTimeout });
      await page.waitForFunction(([item, before, contacts, material]) =>
        tervainQA.state.planned === 0 && tervainQA.state.work < 0 &&
        (tervainQA.world.inventory.find((row) => row.id === item)?.count ?? 0) > before &&
        tervainQA.audio.effects.gatherContacts > contacts && tervainQA.audio.effects.gatherMaterial === material,
        [item, before, contacts, material], { timeout: routeTimeout });
    }
  };
  await page.locator('#pack-toggle').click();
  await page.locator('#build-toggle').click();
  await page.locator('[data-recipe="crate"]').click();
  const cell = await page.evaluate(() => {
    const { x, z } = tervainQA.state;
    const tried = new Set();
    for (const radius of [1.4, 2, 2.8, 3.5]) {
      for (let i = 0; i < 16; i++) {
        const angle = Math.PI * i / 8;
        const cell = tervainQA.tilePlacement('crate', x + radius * Math.cos(angle), z + radius * Math.sin(angle), 1);
        const key = cell.q + ',' + cell.r;
        if (!cell.ok || tried.has(key)) continue;
        tried.add(key);
        const screen = tervainQA.projectWorld(cell.x, cell.z, 0);
        if (document.elementFromPoint(...screen)?.id !== 'world') continue;
        const picked = tervainQA.pick(...screen);
        if (picked?.q === cell.q && picked?.r === cell.r && picked.site === undefined &&
            picked.nodeId === undefined && picked.placementId === undefined) return screen;
      }
    }
    return null;
  });
  assert.ok(cell, 'A free visible hex is available for a supply crate');
  await page.locator('#placement-rotate').click();
  await page.mouse.move(...cell);
  await snap(page, 'placement');
  await page.mouse.click(...cell);
  await page.waitForFunction(() => tervainQA.world.placements.some((p) =>
    p.slot === 'crate' && p.project && p.rotation === 1 && p.delivered.length === 0));
  const plan = await page.evaluate(() => tervainQA.world.placements.find(({ slot }) => slot === 'crate'));
  await snap(page, 'project');
  const openCrate = async () => {
    await page.locator('#pack-toggle').click();
    await page.locator('#build-toggle').click();
    const structures = page.locator('#field-structures');
    if (!(await structures.evaluate((section) => section.open))) await structures.locator('summary').click();
    await page.locator('#structure-list button').filter({ hasText: 'Supply crate' }).click();
  };
  await gather('Windfall fir', 'wood', 3, 'pine');
  const stump = await page.evaluate(() => tervainQA.world.nodes.find((node) => node.stage === 'stump'));
  assert.ok(stump, 'Chopping a fir ends with its stump still in the ground');
  const stumpTarget = await findTarget(page, { node: stump });
  assert.ok(stumpTarget, 'The stump is a selectable world object');
  await page.mouse.move(...stumpTarget);
  await page.locator('#target-hover').filter({ hasText: 'Fir stump' }).waitFor();
  await page.mouse.click(...stumpTarget);
  await actionCues(page, [['#target-action', 'gather', 'timber']]);
  await snap(page, 'fir-stump');
  const timberBefore = await page.evaluate(() => tervainQA.world.inventory.find(({ id }) => id === 'wood').count);
  await page.getByRole('button', { name: 'Uproot stump', exact: true }).click();
  await page.waitForFunction((id) => tervainQA.world.nodes.find((node) => node.id === id).stage === 'cleared', stump.id);
  assert.equal(await page.evaluate(() => tervainQA.world.inventory.find(({ id }) => id === 'wood').count), timberBefore + 1);
  assert.equal(await findTarget(page, { node: stump }), null, 'The uprooted stump leaves no selectable object');
  await page.locator('#target').waitFor({ state: 'hidden' });
  await openCrate();
  await page.getByRole('button', { name: 'Add materials', exact: true }).click();
  await page.waitForFunction((id) => {
    const p = tervainQA.world.placements.find((entry) => entry.id === id);
    return p?.project && p.workFunded > 0 && p.workFunded < p.workRequired;
  }, plan.id, { timeout: routeTimeout });
  await openCrate();
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await page.waitForFunction((id) => {
    const p = tervainQA.world.placements.find((entry) => entry.id === id);
    return p?.project && p.workDone > 0 && p.workDone === p.workFunded && tervainQA.state.work < 0;
  }, plan.id, { timeout: routeTimeout });
  const partialWork = await page.evaluate((id) => tervainQA.world.placements.find((p) => p.id === id).workDone, plan.id);
  await gather('River rushes', 'reeds', 3, 'rush');
  assert.ok(await page.evaluate(() => tervainQA.world.skills.find((s) =>
    s.id === 'woodcutting' && (s.level > 1 || s.xp > 0))));
  await page.locator('#pack-toggle').click();
  await page.locator('#supplies-toggle').click();
  await page.locator('[data-recipe-batch="rope"]').click();
  await page.waitForFunction(() => tervainQA.world.recipes.some((r) => r.id === 'rope' && r.batch >= 3));
  await page.locator('#pause').click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  assert.equal(await page.evaluate((id) => tervainQA.world.nodes.find((node) => node.id === id).stage, stump.id),
    'cleared', 'The cleared fir stays cleared after a reload');
  assert.equal(await page.evaluate((id) => tervainQA.world.placements.find((p) => p.id === id).workDone, plan.id),
    partialWork, 'Partially funded labor survives reload');
  assert.ok(await page.evaluate(() => tervainQA.state.work < 0 &&
    tervainQA.world.recipes.some((r) => r.id === 'rope' && r.batch >= 3)), 'The paid batch reloads paused');
  await page.locator('#pack-toggle').click();
  await page.locator('#supplies-toggle').click();
  await page.locator('[data-recipe="rope"]').filter({ hasText: 'Resume' }).click();
  await page.waitForFunction(() => tervainQA.state.work < 0 &&
    tervainQA.world.inventory.some((row) => row.id === 'rope' && row.count >= 3));
  await page.locator('#pack-close').click();
  await gather('Loose schist', 'stone', 1, 'stone');
  await openCrate();
  await page.getByRole('button', { name: 'Add materials', exact: true }).click();
  await page.waitForFunction((id) => {
    const p = tervainQA.world.placements.find((entry) => entry.id === id);
    return p?.project && p.cost.every((cost) =>
      p.delivered.some((item) => item.id === cost.id && item.count === cost.count));
  }, plan.id, { timeout: routeTimeout });
  await page.locator('#pause').click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  const funded = await page.evaluate((id) => tervainQA.world.placements.find((entry) => entry.id === id), plan.id);
  assert.ok(funded.project && funded.delivered.length === 2, 'The staked plan and contributions survive a reload');
  const buildTarget = await findTarget(page, { placement: funded });
  assert.ok(buildTarget, 'The funded plan is selectable in the Vale');
  await page.mouse.click(...buildTarget);
  await page.getByRole('button', { name: 'Build', exact: true }).click();
  await page.waitForFunction(() => tervainQA.state.work >= 0);
  await page.waitForFunction((id) => tervainQA.world.placements.some((p) => p.id === id && !p.project), plan.id);
  const crate = await page.evaluate((id) => tervainQA.world.placements.find((entry) => entry.id === id), plan.id);
  await openCrate();
  await page.getByRole('button', { name: /Store Stone/ }).click({ timeout: routeTimeout });
  await page.waitForFunction(() => tervainQA.world.placements.some((p) => p.stored.some((item) => item.id === 'stone')));
  await page.locator('#pack-close').click();
  await page.locator('#pause').click();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  assert.deepEqual(await page.evaluate(() => {
    const crate = tervainQA.world.placements.find(({ slot }) => slot === 'crate');
    return [crate.q, crate.r, crate.rotation, crate.stored[0].id];
  }), [crate.q, crate.r, 1, 'stone']);
  console.log('Felled a fir and uprooted its stump, restored crafting and project labor, then built the crate and saved its contents.');
  await stage(() => tervainQA.state.objective === 14 &&
    tervainQA.town.jobs.find(({ id }) => id === 'grain-road')?.status === 'complete');
  assert.match(await page.locator('#objective').textContent(), /Sister Edda/);
  const margin = page.locator('#nearby-action').filter({ hasText: 'Read Mara’s ledger margin' });
  await margin.click({ timeout: routeTimeout });
  const writings = page.getByRole('dialog', { name: 'Mara’s ledger margin' });
  await writings.filter({ hasText: 'a hand’s breadth' }).waitFor();
  await page.keyboard.press('Escape');
  await writings.waitFor({ state: 'hidden' });
  await page.locator('#pause').click();
  await page.locator('#journal-writings summary').click();
  const ledgerPage = page.locator('[data-read-writing="mara-ledger-margin"]');
  await ledgerPage.click();
  await writings.waitFor();
  await page.keyboard.press('Escape');
  await writings.waitFor({ state: 'hidden' });
  assert.equal(await ledgerPage.evaluate((entry) => document.activeElement === entry), true);
  await page.locator('#resume').click();
  await stage(() => tervainQA.state.objective === 15);
  await page.locator('#story-caption').filter({ hasText: 'Sister Edda Sorn' }).waitFor({ timeout: routeTimeout });
  await page.locator('#pause').click();
  const waterEvidence = page.locator('#journal-campaign details');
  await waterEvidence.getByText('Water dispute evidence · 1/3', { exact: true }).click();
  await waterEvidence.getByText(/flood silt and admitted she missed the inspection/).waitFor();
  await page.locator('#resume').click();
  console.log('Reported at the waystation and followed Sister Edda’s voiced lead into The Dry Bell.');
  // Release the desktop WebGL context before a small software-rendering runner starts the phone.
  await ctx.close();
  const residentContext = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const residentPage = await residentContext.newPage();
  monitor(residentPage);
  await residentPage.addInitScript(() => {
    const key = 'tervain:0.3:reed-crossing:1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      Version: 7, X: -9.13, Z: 1.41, Hp: 12, Residents: { RandomState: 2 },
    }));
  });
  const continueResidents = () => residentPage.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  const talkToMara = async () => {
    const target = await findResident(residentPage, 6);
    assert.ok(target, 'Mara can be picked at her live position');
    await residentPage.mouse.click(...target, { button: 'right' });
    await residentPage.locator('#dialogue-speaker').filter({ hasText: 'Mara Venn' }).waitFor({ timeout: routeTimeout });
  };
  const residentChoice = (choice) => chooseDialogue(residentPage, choice);
  const riskActions = async () => {
    await dialogueTopic(residentPage, 'approach').click();
    await dialogueTopic(residentPage, 'risk').click();
  };
  const residentLine = (line) => residentPage.locator('#dialogue-line').filter({ hasText: line }).waitFor({ timeout: routeTimeout });
  await residentPage.goto(base.href);
  await continueResidents();
  await talkToMara();
  await dialogueTopic(residentPage, 'story').click();
  await residentChoice('backstory').click();
  await residentLine('Someone always did.');
  await residentChoice('back-topic').click();
  await riskActions();
  await residentChoice('steal').click();
  await residentLine('You lift the brass clasp');
  assert.match(await residentPage.locator('#dialogue-check').textContent(), /Sleight of Hand.*DC 13.*Success/);
  await residentPage.waitForFunction(() => tervainQA.world.inventory.some(({ id, bound }) => id === 'brass-ledger-clasp' && bound));
  assert.equal(await residentPage.evaluate(() => tervainQA.encounter), null, 'Successful theft does not open a turn');
  await residentPage.reload();
  await continueResidents();
  await talkToMara();
  assert.ok(await residentChoice('return-property').isVisible(), 'A stolen item can be returned from the opening conversation');
  await residentChoice('return-property').click();
  await residentLine('Thank you.');
  await residentPage.waitForFunction(() => !tervainQA.world.inventory.some(({ id }) => id === 'brass-ledger-clasp'));
  await riskActions();
  assert.ok(await residentChoice('steal').isHidden(), 'Reload keeps the successful theft resolved');
  await residentChoice('fight').click();
  await residentLine('The fight can turn lethal');
  await actionCues(residentPage, [
    ['[data-dialogue-choice="confirm-action"]', 'offense', 'attack'],
    ['[data-dialogue-choice="back"]', 'neutral', 'back'],
  ]);
  await residentChoice('back').click();
  assert.equal(await residentPage.evaluate(() => tervainQA.encounter), null);
  await residentChoice('fight').click();
  await residentChoice('confirm-action').click();
  await residentPage.locator('#dialogue-panel').waitFor({ state: 'hidden' });
  await residentPage.waitForFunction(() => tervainQA.encounter?.residentSite === 6);
  assert.equal(await residentPage.evaluate(() => tervainQA.encounter.enemy.name), 'Mara Venn');
  assert.equal(await residentPage.evaluate(() => Boolean(tervainQA.state.built)), false);
  await residentPage.reload();
  await continueResidents();
  await residentPage.waitForFunction(() => tervainQA.encounter?.residentSite === 6);
  console.log('Read Mara’s backstory, stole and returned her clasp, then started and reloaded her own tactical encounter.');
  await residentPage.addInitScript(() => {
    if (sessionStorage.getItem('legacy-witness-fixture')) return;
    sessionStorage.setItem('legacy-witness-fixture', '1');
    localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 8, X: -9.13, Z: 1.41, Hp: 12,
      Residents: { Entries: [
        { Site: 5, Assaulted: true, Dead: true },
        { Site: 6, WitnessedAssault: true, Trust: 0, Apologized: true },
      ] },
    }));
  });
  await residentPage.reload();
  await continueResidents();
  assert.equal(await residentPage.evaluate(() => tervainQA.residentSocial(6).violenceMemory), 'killing-suspected',
    'The game migrates a witness even if the old save recorded an accepted apology');
  await talkToMara();
  await residentLine('Torren');
  assert.ok(await residentChoice('apologize').isHidden() && await residentChoice('advice').isHidden());
  assert.deepEqual(await residentPage.locator('#dialogue-panel button:visible').allTextContents(), ['Leave']);
  assert.equal(await residentPage.evaluate(() => tervainQA.encounter), null);
  await leaveDialogue(residentPage);
  console.log('A witness in an older save remembers the assault and refuses casual conversation after the death.');
  await residentContext.close();
  const spellContext = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const spellPage = await spellContext.newPage();
  monitor(spellPage);
  await spellPage.addInitScript(() => {
    const key = 'tervain:0.3:reed-crossing:1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      Version: 9, X: 9.21451, Z: -0.84, Hp: 8, Built: true, CombatSeed: 1574,
    }));
  });
  await spellPage.goto(audible.href);
  const continueSpells = () => spellPage.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  await continueSpells();
  await spellPage.locator('#combat-latest').filter({ hasText: 'No cart crosses until the flood bell.' })
    .waitFor({ timeout: routeTimeout });
  await spellPage.locator('#combat-latest').filter({ hasText: 'Initiative · You act first.' }).waitFor();
  const initiatives = await spellPage.evaluate(() => [...document.querySelectorAll('.combat-actor-initiative')]
    .map(node => node.title));
  assert.ok(initiatives.every(label => /^Initiative · d20 \d+ [−+] \d+ = \d+$/.test(label)));
  // The warning is the only speech when this saved traveler enters initiative.
  // Check the durable play count separately from the short-lived caption.
  await spellPage.waitForFunction(() => tervainQA.audio.voice.starts === 1, null, { timeout: routeTimeout });
  await spellPage.waitForFunction(() => tervainQA.encounter?.canAttack && tervainQA.encounter.spellSlots === 2);
  assert.deepEqual(await spellPage.evaluate(() => {
    const { player, enemy, strikeChance } = tervainQA.encounter;
    return [player.ac, player.athletics, enemy.ac, enemy.hp, enemy.athletics, strikeChance];
  }), [12, 0, 16, 18, 5, 25], 'A new traveler is at a severe disadvantage against trained Aldric');
  await spellPage.locator('#combat-context').filter({ hasText: '25% chance to hit' }).waitFor();
  const exposed = await spellPage.evaluate(() => {
    for (const cell of tervainQA.encounter.cells.filter(cell => cell.provokes)) {
      const screen = tervainQA.projectWorld(cell.x, cell.z, 0);
      const hit = tervainQA.pick(...screen);
      if (document.elementFromPoint(...screen)?.id === 'world' && hit?.q === cell.q && hit?.r === cell.r &&
          hit.site === undefined && hit.nodeId === undefined && hit.placementId === undefined) return screen;
    }
    return null;
  });
  assert.ok(exposed, 'An exposed step can be previewed in the live encounter');
  await spellPage.mouse.move(...exposed);
  const routeHint = spellPage.locator('#combat-context').filter({ hasText: 'Provokes a reaction attack' });
  await routeHint.filter({ hasText: /Guiding Bolt from there: (Clear shot|Line of sight blocked|Out of range|Target has \+\d AC from cover)/ }).waitFor();
  await spellPage.mouse.move(1, 1);
  assert.equal(await spellPage.evaluate(() => tervainQA.encounter.attackBlock), '');
  await actionCues(spellPage, [
    ['[data-combat-action="attack"]', 'offense', 'attack'],
    ['#combat-spells summary', 'magic', 'spellbook'],
    ['#combat-tactics summary', 'movement', 'options'],
    ['[data-combat-action="end"]', 'turn', 'end-turn'],
  ]);
  await spellPage.locator('#combat-tactics summary').click();
  assert.ok(await spellPage.locator('[data-combat-action="withdraw"]').isDisabled());
  await spellPage.keyboard.press('Escape');
  await spellPage.waitForFunction((count) => tervainQA.audio.effects.loaded === count, recordedCount);
  const openSpells = () => spellPage.locator('#combat-spells summary').click();
  const spell = (kind) => spellPage.locator(`[data-combat-action="${kind}"]`);
  const cast = async (kind, slots) => {
    const started = await spellPage.evaluate(() => tervainQA.combatEffects.started);
    await openSpells();
    await actionCues(spellPage, [
      ['[data-combat-action="sacred-flame"]', 'magic', 'sacred-flame'],
      ['[data-combat-action="cure-wounds"]', 'recovery', 'cure-wounds'],
    ]);
    await spell(kind).click();
    await spellPage.waitForFunction(({ kind, slots, started }) => {
      const { encounter, combatEffects } = tervainQA;
      return encounter.spellSlots === slots && encounter.effects.at(-1)?.kind === kind &&
        combatEffects.started === started + 1 && combatEffects.last?.kind === kind;
    }, { kind, slots, started }, { timeout: routeTimeout });
  };
  const nextSpellTurn = async (round) => {
    await spell('end').click();
    await spellPage.waitForFunction((round) => {
      const fight = tervainQA.encounter;
      return fight?.round > round && fight.turn === 'player' && fight.player.action && !fight.moving;
    }, round, { timeout: routeTimeout });
  };
  const beforeCure = await spellPage.evaluate(() => tervainQA.audio.effects.recorded);
  await cast('cure-wounds', 1);
  assert.equal(await spell('attack').getAttribute('title'), 'Your action is already spent.');
  await spellPage.locator('#combat-context').filter({ hasText: 'Action spent.' }).waitFor();

  await spellPage.waitForFunction((before) => {
    const { effects } = tervainQA.audio;
    return effects.recorded > before && effects.last === 'cure-wounds';
  }, beforeCure);
  assert.equal(await spellPage.evaluate(() => tervainQA.state.health), 12);
  await spellPage.locator('#pause').click();
  await spellPage.reload();
  await continueSpells();
  await spellPage.waitForFunction(() => tervainQA.encounter?.spellSlots === 1);
  assert.equal(await spellPage.evaluate(() => tervainQA.audio.voice.starts), 0, 'A restored encounter does not replay the warning');
  assert.ok(await spellPage.locator('#combat-latest').isHidden(), 'Resume does not announce initiative again');
  assert.equal(await spellPage.evaluate(() => tervainQA.combatEffects.started), 0, 'Reload restores the spent slot without replaying its effect');
  assert.equal(await spellPage.evaluate(() => tervainQA.encounter.player.action), false);
  await spellPage.locator('#world').focus();
  await spellPage.keyboard.press('f');
  await spellPage.locator('#combat-latest').filter({ hasText: 'Your action is already spent.' }).waitFor();
  assert.equal(await spellPage.evaluate(() => tervainQA.combatEffects.started), 0);
  await nextSpellTurn(1);
  await cast('sacred-flame', 1);
  await nextSpellTurn(2);
  await cast('guiding-bolt', 0);
  console.log('Cast all three spells, matched their live effects, and restored the spent slot without replay.');
  await spellContext.close();
  const afterBellContext = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const afterBell = await afterBellContext.newPage();
  monitor(afterBell);
  await afterBell.addInitScript(() => {
    localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 4, X: -10, Z: 3, Hp: 3, Built: true, GuardDown: true, Bell: true,
    }));
  });
  await afterBell.goto(base.href);
  await afterBell.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  await afterBell.waitForFunction(() => tervainQA.playing && tervainQA.state.bell === 1);
  await afterBell.keyboard.press('m');
  const maraAfter = await findTarget(afterBell, { site: 6 });
  assert.ok(maraAfter, 'Mara can be approached after reopening the crossing');
  await afterBell.mouse.click(...maraAfter, { button: 'right' });
  await waitForRecording(afterBell, 'Mara Venn', 1, 'reeve', 'mara-after');
  await waitForGuidance(afterBell, 1, 'That’s the bell.');
  await leaveDialogue(afterBell);
  const torrenAfter = await findResident(afterBell, 5);
  assert.ok(torrenAfter, 'Torren can be approached after reopening the crossing');
  await afterBell.mouse.click(...torrenAfter, { button: 'right' });
  await waitForRecording(afterBell, 'Torren', 2, 'ferryman', 'torren-after');
  await afterBell.keyboard.press('m');
  await afterBell.waitForFunction(() => tervainQA.audio.muted && !tervainQA.audio.voice.active);
  await chooseDialogue(afterBell, 'advice').click();
  await waitForGuidance(afterBell, 2, 'grain carts can cross before sundown.');
  await leaveDialogue(afterBell);
  console.log('Both residents give different recorded lines after the crossing reopens, followed by quest guidance.');
  await afterBellContext.close();
  const riverContext = await browser.newContext({ viewport: { width: 1120, height: 700 } });
  const riverPage = await riverContext.newPage();
  monitor(riverPage);
  await riverPage.addInitScript(() => {
    localStorage.setItem('tervain:0.3:water', '0');
    if (!localStorage.getItem('tervain:0.3:reed-crossing:1'))
      localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
        Version: 4, X: -2.1, Z: 4, Hp: 3,
        World: { Placements: [{ Id: 1, Recipe: 'campfire', Q: -7, R: 4, Rotation: 0 }] },
      }));
  });
  await riverPage.goto(base.href);
  await riverPage.getByRole('button', { name: 'Continue', exact: true }).click({ timeout: 60000 });
  await riverPage.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
  await riverPage.waitForFunction(() => {
    const fire = tervainQA.world.placements.find(({ slot }) => slot === 'campfire');
    return fire && tervainQA.lighting.fixtures.some(({ kind, position, active }) =>
      kind === 'fire' && active > 0 && Math.hypot(fire.x - position[0], fire.z - position[2]) < 0.5);
  }, null, { timeout: routeTimeout });
  console.log('Both landing lamps, the skiff, windows and the restored campfire provide local light.');
  await riverPage.keyboard.press('m');
  const shallow = await riverPage.evaluate(() => {
    for (const z of [4, 3.85, 4.35, 3.65, 4.55]) {
      for (let offset = 2.2; offset < 3.65; offset += 0.06) {
        const x = tervainQA.riverCenter(z) - offset;
        const depth = tervainQA.waterAt(x, z);
        const screen = tervainQA.projectWater(x, z);
        if (depth >= 0.32 && depth <= 0.44 && document.elementFromPoint(...screen)?.id === 'world' &&
            tervainQA.pick(...screen)?.water) return screen;
      }
    }
    return null;
  });
  assert.ok(shallow, 'There is a visible knee-deep target on the west bank');
  await riverPage.mouse.click(...shallow);
  await riverPage.waitForFunction(() =>
    tervainQA.state.waterDepth > 0.24 && tervainQA.wading.wet && tervainQA.wading.impacts > 0 &&
    tervainQA.audio.wadeCount > 0,
    null, { timeout: routeTimeout });
  await snap(riverPage, 'wading');
  const deep = await riverPage.evaluate(() => {
    const z = 4.0, x = tervainQA.riverCenter(z);
    return tervainQA.projectWater(x, z);
  });
  assert.equal(await riverPage.evaluate((screen) => tervainQA.pick(...screen)?.water, deep), true);
  await riverPage.mouse.click(...deep);
  await riverPage.waitForFunction(() => /deep|channel|current/i.test(document.querySelector('#status').textContent));
  assert.ok(await riverPage.evaluate(() => {
    const s = tervainQA.state;
    return !s.built && s.x < tervainQA.riverCenter(s.z) && s.planned === 0;
  }));
  const dry = await riverPage.evaluate(() => {
    for (const [x, z] of [[-2.1, 4], [-2.5, 3.65], [-3.8, 4]]) {
      const screen = tervainQA.projectWorld(x, z, 0);
      const hit = tervainQA.pick(...screen);
      if (hit?.kind === 'ground' && !hit.water && document.elementFromPoint(...screen)?.id === 'world')
        return screen;
    }
    return null;
  });
  assert.ok(dry);
  await riverPage.mouse.click(...dry);
  await riverPage.waitForFunction(() => tervainQA.state.waterDepth === 0 && !tervainQA.wading.wet,
    null, { timeout: routeTimeout });
  console.log('Clicked into the shallows, heard wading, rejected the deep channel and walked back onto dry land.');
  await riverContext.close();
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
  await phone.getByRole('button', { name: 'Show minimap' }).waitFor();
  await phone.locator('#vale-map-sheet').waitFor({ state: 'hidden' });
  const touchSession = await mobile.newCDPSession(phone);
  const pinch = async (start, end) => {
    const contacts = span => [{ x: 195 - span, y: 420, id: 1 }, { x: 195 + span, y: 420, id: 2 }];
    await touchSession.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: contacts(start) });
    await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(end) });
    await touchSession.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const beforePinch = await phone.evaluate(() => [tervainQA.state.x, tervainQA.state.z, tervainQA.state.planned, tervainQA.selected]);
  await pinch(110, 54);
  await phone.waitForFunction(() => tervainQA.zoom > 1.9);
  await pinch(54, 110);
  await phone.waitForFunction(() => Math.abs(tervainQA.zoom - 1) < .01);
  const contacts = span => [{ x: 195 - span, y: 420, id: 1 }, { x: 195 + span, y: 420, id: 2 }];
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: contacts(90) });
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(20) });
  await phone.waitForFunction(() => Math.abs(tervainQA.zoom - 2.5) < .01);
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(90) });
  await phone.waitForFunction(() => Math.abs(tervainQA.zoom - 1) < .01);
  const orbitReference = await phone.evaluate(() => tervainQA.project(7, .5));
  const [remainingFinger, liftedFinger] = contacts(90);
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [liftedFinger] });
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove',
    touchPoints: [{ ...remainingFinger, x: remainingFinger.x + 58 }] });
  await phone.waitForFunction(([x, y]) => {
    const [nextX, nextY] = tervainQA.project(7, .5);
    return Math.hypot(nextX - x, nextY - y) > 9;
  }, orbitReference);
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [remainingFinger] });
  await touchSession.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.deepEqual(await phone.evaluate(() => [tervainQA.state.x, tervainQA.state.z, tervainQA.state.planned, tervainQA.selected]), beforePinch);
  await touchSession.detach();
  const findMobileSite = async (site) => {
    for (let i = 0; i < 15; i++) {
      const target = await findTarget(phone, { site });
      if (target) return target;
      await phone.evaluate(() => new Promise(requestAnimationFrame));
    }
    return null;
  };
  const mobileMara = await findMobileSite(6);
  assert.ok(mobileMara, 'A tap can select Mara');
  await phone.touchscreen.tap(...mobileMara);
  await phone.getByRole('button', { name: 'Talk', exact: true }).tap();
  await waitForGuidance(phone, 0, 'Three grain carts on my ledger.');
  const mobileDialogue = await phone.locator('#dialogue-panel').boundingBox();
  assert.ok(mobileDialogue && mobileDialogue.width >= 240 && mobileDialogue.x >= 0 &&
    mobileDialogue.x + mobileDialogue.width <= 390 && mobileDialogue.y >= 0 && mobileDialogue.y + mobileDialogue.height <= 844,
    'The dialogue and choices fit the phone viewport');
  await dialogueTopic(phone, 'story').tap();
  await chooseDialogue(phone, 'history').tap();
  await waitForGuidance(phone, 0, 'Each cart belongs to a different household.');
  await leaveDialogue(phone, true);
  await phone.waitForFunction(async () => {
    const [x, y] = tervainQA.project(0, 0.5);
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const [nextX, nextY] = tervainQA.project(0, 0.5);
    return Math.hypot(nextX - x, nextY - y) < 0.35;
  }, null, { timeout: routeTimeout });
  const mobileTimber = await findMobileSite(0);
  assert.ok(mobileTimber, 'A tap can select the timber pile');
  await phone.touchscreen.tap(...mobileTimber);
  await phone.locator('#target-action').filter({ hasText: 'Gather timber' }).tap();
  await phone.waitForFunction(() => tervainQA.state.timber === 1, null, { timeout: routeTimeout });
  await phone.locator('#pause').tap();
  await phone.locator('#resume').tap();
  await snap(phone, 'mobile');
  await mobile.close();
  assert.deepEqual(errors, []);
  const marketContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const market = await marketContext.newPage();
  monitor(market);
  await market.addInitScript(() => {
    if (localStorage.getItem('tervain:0.3:reed-crossing:1')) return;
    localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
      Version: 9, X: -12.25, Z: 2.5, Hp: 8, Town: { Briefed: true },
      ResidentClock: { Hours: 7.85, LastLongRest: -100, Locations: [] },
      World: { Inventory: [{ Id: 'wood', Count: 9 }], Harvest: [], Placements: [] },
    }));
  });
  await market.goto(audible.href);
  await market.getByRole('button', { name: 'Continue', exact: true }).tap({ timeout: routeTimeout });
  await market.waitForFunction(() => tervainQA.living?.actors.some(actor => actor.id === 'hunter' && actor.carryCount === 3));
  await market.locator('#pause').tap();
  await market.locator('#town-jobs summary').tap();
  await market.getByRole('button', { name: 'Track Westbank market', exact: true }).tap();
  await market.locator('#resume').tap();
  await market.locator('#objective').tap();
  const stall = market.getByRole('dialog', { name: 'Westbank market' });
  await stall.waitFor({ timeout: routeTimeout });
  assert.match(await stall.locator('#market-wallet').textContent(), /9 timber/);
  const breadControl = await stall.getByRole('button', { name: /Trade for Oat loaves/ }).elementHandle();
  const beforeTrade = await market.evaluate(() => [tervainQA.living.fuel, tervainQA.living.goods.find(row => row.id === 'bread').stock]);
  const marketContactsBeforeTrade = await market.evaluate(() => tervainQA.worldAudio.marketContacts);
  await stall.getByRole('button', { name: /Trade for Oat loaves/ }).tap();
  await market.waitForFunction(([fuel, bread]) => tervainQA.state.health === 8 && tervainQA.living.fuel === fuel + 1 &&
    tervainQA.living.goods.find(row => row.id === 'bread').stock === bread - 1 &&
    tervainQA.world.inventory.some(row => row.id === 'bread' && row.count === 1), beforeTrade);
  await market.waitForFunction(before => tervainQA.worldAudio.marketContacts > before, marketContactsBeforeTrade, { timeout: routeTimeout });
  const footsteps = await market.evaluate(() => tervainQA.worldAudio.footsteps);
  await market.waitForFunction((count) => tervainQA.worldAudio.footsteps > count, footsteps, { timeout: routeTimeout });
  assert.match(await stall.locator('#market-wallet').textContent(), /8 timber/);
  await stall.locator('#market-receipt').filter({ hasText: /1 oat loaf.*1 timber/ }).waitFor();
  assert.equal(await stall.locator('#market-receipt').getAttribute('data-outcome'), 'trade');
  assert.equal(await breadControl.evaluate(button => button.isConnected), true);
  await stall.getByRole('button', { name: 'Wait one hour' }).tap();
  assert.equal(await stall.locator('#market-receipt').textContent(), '');
  await market.waitForFunction(() => tervainQA.living.goods.find(row => row.id === 'rabbit').stock === 3);
  // Keep the player beside the stall through the morning deliveries and the midday rush.
  for (let hour = 8; hour <= 11; hour++) {
    if (hour > 8) await stall.getByRole('button', { name: 'Wait one hour' }).tap();
    await market.waitForFunction(expected => {
      const { living, livingPositions } = tervainQA;
      if (living.hour < expected || !livingPositions.some(actor => actor.id === 'trader')) return false;
      const atStall = livingPositions.filter(actor => Math.hypot(actor.x - living.marketX, actor.z - living.marketZ) < 2.3);
      return atStall.length <= 4 && atStall.every(actor => livingPositions.every(other =>
        other.id === actor.id || Math.hypot(actor.x - other.x, actor.z - other.z) >= actor.radius + other.radius - .02));
    }, hour, { timeout: 5000 });
  }
  await stall.getByRole('button', { name: 'Close market' }).tap();
  await market.getByRole('button', { name: 'Pack', exact: true }).tap();
  await market.getByRole('button', { name: 'Eat Oat loaf', exact: true }).tap();
  await market.waitForFunction(() => tervainQA.state.health === 10 && !tervainQA.world.inventory.some(row => row.id === 'bread'));
  await market.addInitScript(() => localStorage.setItem('tervain:0.3:reed-crossing:1', JSON.stringify({
    Version: 9, X: -12.25, Z: 2.5, Hp: 12, Town: { Briefed: true },
    ResidentClock: { Hours: 9 + 18 / 60, LastLongRest: -100, Locations: [] },
  })));
  await market.reload();
  await market.getByRole('button', { name: 'Continue', exact: true }).tap({ timeout: routeTimeout });
  // Observe the physical delivery, then keep the market in view as Anwen walks back to the garden.
  await market.waitForFunction(() => {
    const { living, livingPositions } = tervainQA;
    const anwen = livingPositions.find(actor => actor.id === 'herbalist');
    return anwen && living.events.some(event => event.kind === 'delivery' && event.good === 'herbs') &&
      Math.hypot(anwen.x - living.marketX, anwen.z - living.marketZ) < 1.8;
  }, null, { timeout: routeTimeout });
  await market.waitForFunction(() => {
    const { living, livingPositions } = tervainQA;
    const anwen = livingPositions.find(actor => actor.id === 'herbalist');
    return anwen && living.actors.find(actor => actor.id === 'herbalist').moving &&
      Math.hypot(anwen.x - living.marketX, anwen.z - living.marketZ) > 2.4;
  }, null, { timeout: routeTimeout });
  await marketContext.close();
  console.log('Bartered on touch, fueled the oven, waited for a real hunter delivery and used the purchased loaf from the Pack.');
  const fallback = await browser.newPage({ viewport: { width: 640, height: 480 } });
  const missing = ['guard', 'cottage'].filter((slot) => supplied.includes(slot));
  for (const slot of missing)
    await fallback.route('**/models/' + slot + '.glb', (route) => route.abort('failed'));
  let catalogueRequests = 0;
  await fallback.route('**/models.json', route => ++catalogueRequests === 1
    ? route.fulfill({ status: 503 }) : route.continue());
  let hatchetRequests = 0;
  await fallback.route('**/models/field-hatchet.glb', route => ++hatchetRequests === 1
    ? route.fulfill({ status: 503 }) : route.continue());
  await fallback.goto(base.href);
  await fallback
    .getByRole('button', { name: 'New Journey', exact: true })
    .click({ timeout: 60000 });
  assert.deepEqual((await fallback.evaluate(() => tervainQA.failedModels)).sort(), missing.sort());
  assert.equal(catalogueRequests, 2);
  assert.equal(hatchetRequests, 2);
  assert.ok(await fallback.evaluate(() => tervainQA.loadedAssets.includes('field-hatchet')));
  assert.ok(await fallback.evaluate((slots) => tervainQA.playing &&
    slots.every((slot) => !tervainQA.assets.includes(slot)), missing));
  assert.ok(
    await fallback.evaluate(() => tervainQA.lighting.fixtures.some(({ kind, position }) =>
      kind === 'window' && Math.hypot(position[0] + 12, position[2] + 6.8) < 3.5)),
    'The procedural cottage also lights its windows',
  );
  console.log(
    'PASS: ' +
      supplied.length +
      ' catalogued GLBs, voiced interactions, destination markers, continuous work, saved construction plans, wading, touch, combat and saved journey.',
  );
} catch (error) {
  for (const context of browser.contexts())
    for (const page of context.pages()) {
      console.error(
        'Last journey state:',
        await page.evaluate(() => window.tervainQA?.state).catch(() => null),
      );
      const log = await page.evaluate(() => window.tervainQA?.encounter?.log).catch(() => null);
      if (log?.length) console.error('Last encounter events:', log);
    }
  console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
