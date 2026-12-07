import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

// An ordinary journey save made by loading the coastal checkpoint, mooring, handing
// over the physical freight, and waiting for Beaconfall's light. It has no island progress.
const fixture = await readFile(new URL('../tests/fixtures/wilderness-offshore-start.json', import.meta.url), 'utf8');
const seed = JSON.parse(fixture).seed;
const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');
url.searchParams.delete('sandbox');

const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90000 : 50000;
const captures = process.env.SHOTS;
if (captures) await mkdir(captures, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});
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
  if (sessionStorage.getItem('tervain-offshore-fixture')) return;
  for (const prefix of ['tervain:wilderness:2', 'tervain:wilderness:preview:2']) {
    localStorage.setItem(prefix, String(seed));
    localStorage.setItem(prefix + ':' + seed, fixture);
  }
  sessionStorage.setItem('tervain-offshore-fixture', '1');
}, { fixture, seed });

const state = () => page.evaluate(() => tervainWildernessQA.state);
const snap = name => captures ? page.screenshot({ path: join(captures, name + '.png') }) : Promise.resolve();
const guide = label => page.locator('#guide-go').filter({ hasText: label }).click({ timeout });
const choice = id => page.locator(`#road-choices [data-choice="${id}"]`);
const target = name => page.locator('#target-actions').getByRole('button', { name, exact: true });
const dialogue = page.locator('#road-dialogue');
const stage = name => page.waitForFunction(name => tervainWildernessQA.state.offshore.stage === name, name, { timeout });
const continuedJourney = () => page.getByRole('button', { name: 'Continue journey', exact: true }).click({ timeout: 60000 });

async function closeDialogue() {
  if (await dialogue.isVisible()) await page.getByRole('button', { name: 'Leave conversation', exact: true }).click();
}

async function sail(dest) {
  await guide('Chart to ' + dest.name);
  await page.waitForFunction(() => tervainWildernessQA.state.voyage.moving, null, { timeout });
  await page.locator('#guide-title').filter({ hasText: dest.name }).waitFor({ timeout });
  await page.waitForFunction(({ waterQ, waterR }) => {
    const { state } = tervainWildernessQA;
    return !state.voyage.moving && state.q === waterQ && state.r === waterR;
  }, dest, { timeout });
}

async function land(island) {
  await guide('Go ashore');
  await page.waitForFunction(({ berthQ, berthR }) => {
    const { state } = tervainWildernessQA;
    return !state.interior && state.q === berthQ && state.r === berthR;
  }, island, { timeout });
}

async function reboard() {
  await closeDialogue();
  if (!(await state()).accessCargo) {
    await guide('Find home');
    await target('Walk to caravan').click({ timeout });
    await page.waitForFunction(() => tervainWildernessQA.state.accessCargo, null, { timeout });
  }
  await guide('Board ship');
  await page.waitForFunction(() => !!tervainWildernessQA.state.interior, null, { timeout });
}

async function clickFixture(id) {
  const point = await page.waitForFunction(id => {
    const game = tervainWildernessQA;
    const site = game.state.offshore.sites.find(entry => entry.id === id);
    for (const lift of [0, .35, .7, 1.1, 1.5]) {
      const [x, y] = game.project(site.q, site.r, lift);
      for (const [dx, dy] of [[0, 0], [-8, 0], [8, 0], [0, -8], [0, 8], [-15, 0], [15, 0]]) {
        if (document.elementFromPoint(x + dx, y + dy)?.id !== 'world') continue;
        const hit = game.pick(x + dx, y + dy);
        if (hit?.q === site.q && hit?.r === site.r) return [x + dx, y + dy];
      }
    }
    return null;
  }, id, { timeout });
  try {
    const [x, y] = await point.jsonValue();
    await page.mouse.click(x, y);
  } finally {
    await point.dispose();
  }
  const site = (await state()).offshore.sites.find(entry => entry.id === id);
  await page.locator('#target-name').filter({ hasText: site.name }).waitFor({ timeout });
  await target('Examine').click({ timeout });
  await page.waitForFunction(id => tervainWildernessQA.state.offshore.dialogue?.id === id, id, { timeout });
}

async function roll(id, skill, modifier, dc) {
  const button = choice(id);
  assert.match(await button.textContent(), new RegExp(`${skill} \\+${modifier}`));
  await button.click({ timeout });
  const breakdown = page.locator('#road-roll');
  await breakdown.waitFor({ timeout });
  const parsed = (await state()).offshore.dialogue.roll;
  assert.ok(parsed.roll >= 1 && parsed.roll <= 20);
  assert.equal(parsed.skill, skill);
  assert.equal(parsed.modifier, modifier);
  assert.equal(parsed.total, parsed.roll + modifier);
  assert.equal(parsed.dc, dc);
  assert.equal(parsed.success, parsed.total >= dc);
  assert.match(await breakdown.textContent(), new RegExp(`${skill}.*d20 ${parsed.roll}.*DC ${dc}`));
  return parsed;
}

async function visitGuide(id) {
  await closeDialogue();
  await guide('Investigate');
  await page.waitForFunction(id => tervainWildernessQA.state.offshore.dialogue?.id === id, id, { timeout });
}

try {
  await page.goto(url.href);
  await continuedJourney();
  const starting = await state();
  assert.equal(starting.seed, seed);
  assert.equal(starting.voyage.form, 'ship');
  assert.equal(starting.voyage.pilot, 'Leda Marr');
  assert.equal(starting.trade.contract.beaconLit, true);
  assert.equal(starting.offshore.stage, 'available');
  assert.ok(starting.offshore.islands.every(island => !island.known));
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');

  const beacon = starting.trade.stops.find(stop => stop.id === 'beaconfall');
  await guide('Visit sea market');
  await choice('offshore-lead').click({ timeout });
  await stage('gullrest');
  assert.match(await page.locator('#road-line').textContent(), /two lights/);
  const ports = (await state()).offshore.islands;
  assert.ok(ports.every(port => port.known));
  const gullrest = ports.find(port => port.id === 'gullrest');
  const tidevault = ports.find(port => port.id === 'tidevault');
  await closeDialogue();

  await sail(gullrest);
  await land(gullrest);
  await snap('gullrest-landing');
  await clickFixture('gullrest-signal');
  const first = await roll('offshore-investigate', 'Investigation', 2, 13);
  if (!first.success) {
    await visitGuide('gullrest-tide-stave');
    await choice('offshore-study').click({ timeout });
  }
  await stage('tidevault');
  await reboard();

  // The opportunity rolls and physical route directions survive an ordinary journey reload.
  await page.locator('#menu-toggle').click();
  await page.reload();
  await continuedJourney();
  await stage('tidevault');
  assert.ok((await state()).offshore.clues.some(clue => clue.id === 'half-ebb'));
  await sail(tidevault);
  await land(tidevault);
  await visitGuide('tidevault-archive');
  const history = await roll('offshore-history', 'History', 1, 14);
  if (!history.success) {
    await visitGuide('tidevault-counterplate');
    await choice('offshore-study').click({ timeout });
    await visitGuide('tidevault-archive');
  }
  const insight = await roll('offshore-insight', 'Insight', 2, 13);
  await snap('tidevault-keeper-check');
  if (!insight.success) {
    await visitGuide('tidevault-counterplate');
    if (await choice('offshore-study').isVisible()) await choice('offshore-study').click({ timeout });
    await choice('offshore-proof').click({ timeout });
  }

  await stage('return');
  await reboard();
  await sail(beacon);
  await guide('Speak to Nera');
  await choice('offshore-report').click({ timeout });
  await stage('complete');
  const completed = (await state()).offshore;
  assert.equal(completed.publicRecord, true);
  assert.equal(completed.soundingLead, true);
  assert.ok(completed.islands.every(port => port.discovered));
  await snap('beaconfall-report');
  await closeDialogue();

  await page.locator('#menu-toggle').click();
  await page.reload();
  await continuedJourney();
  await stage('complete');
  assert.deepEqual((await state()).offshore.clues, completed.clues);
  await page.locator('#journal-toggle').click();
  assert.match(await page.locator('#journal-content').textContent(), /The False Lantern.*Keeper’s sounding lead/s);
  await snap('saved-offshore-journal');
  assert.deepEqual(errors, [], 'The browser reports no page, script or asset errors');
  console.log('The False Lantern passed in the browser: live keeper lead, charted sail, two physical landings, genuine checks, final signed report, and saved sounding lead.');
} catch (error) {
  await snap('offshore-playthrough-failure').catch(() => {});
  console.error('Offshore status:', await state().then(({ offshore, voyage, q, r, interior, notice }) =>
    ({ stage: offshore?.stage, target: offshore?.target, dialogue: offshore?.dialogue?.id, moving: voyage?.moving, q, r, interior, notice })).catch(() => null));
  if (errors.length) console.error('Browser errors:', errors);
  throw error;
} finally {
  await browser.close();
}
