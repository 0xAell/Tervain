import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4173/wilderness.html');
const software = process.env.SOFTWARE_GL === '1';
const timeout = software ? 90000 : 35000;
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader',
    ...(software ? ['--use-gl=angle', '--use-angle=swiftshader'] : [])],
});

const errors = [];
const snapshot = (page, name) => shots ? page.screenshot({ path: join(shots, name + '.png') }) : Promise.resolve();
const choice = (page, id) => page.locator(`#road-choices [data-choice="${id}"]`);
const line = page => page.locator('#road-line');
const speaker = page => page.locator('#road-speaker');
const journalArticle = (page, title) => page.locator('#journal-content article').filter({ hasText: title });
const state = page => page.evaluate(() => tervainWildernessQA.state);

function monitor(page) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url);
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
}

async function start(page, seed, label = 'Start a journey') {
  const entry = new URL(url);
  entry.searchParams.set('seed', String(seed));
  await page.goto(entry.href);
  await page.getByRole('button', { name: label, exact: true }).click({ timeout: 60000 });
  await page.waitForFunction(() => tervainWildernessQA.running && tervainWildernessQA.state.town?.name === 'Greybank');
  assert.equal((await state(page)).seed, seed);
}

async function namedSpeaker(page, name) {
  await speaker(page).filter({ hasText: name }).waitFor({ timeout });
}

async function selectPersonOnGround(page, id) {
  const found = await page.waitForFunction(id => {
    const game = window.tervainWildernessQA;
    const person = game.state.crew.people.find(person => person.id === id);
    for (const lift of [.84, 1.2, .65, .36, 0]) {
      const [x, y] = game.project(person.q, person.r, lift);
      for (const [dx, dy] of [[0, 0], [-5, 0], [5, 0], [0, -7], [0, 7]]) {
        if (document.elementFromPoint(x + dx, y + dy)?.id !== 'world') continue;
        const hit = game.pick(x + dx, y + dy);
        if (hit?.person === id) return [x + dx, y + dy];
      }
    }
    return false;
  }, id, { timeout });
  try {
    await page.mouse.click(...await found.jsonValue());
  } finally { await found.dispose(); }
}

async function speakFromMap(page, id, touch = false) {
  const { crew, q, r } = await state(page);
  const person = crew.people.find(person => person.id === id);
  const toggle = page.locator('#map-toggle');
  if (touch) await toggle.tap();
  else await toggle.click();
  const atlas = await page.locator('#atlas').boundingBox();
  assert.ok(atlas);
  const scale = atlas.height / 97;
  const x = atlas.x + atlas.width / 2 + (person.q - q + (person.r - r) / 2) * (.56 * .8660254 * 2) * scale;
  const y = atlas.y + atlas.height / 2 + (person.r - r) * .84 * scale;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await namedSpeaker(page, person.name);
}

async function walkToMarker(page, title, words) {
  await page.getByRole('button', { name: 'Leave conversation' }).click();
  await page.locator('#journal-toggle').click();
  const entry = journalArticle(page, title);
  await entry.waitFor();
  const walk = entry.getByRole('button', { name: 'Walk to marker', exact: true });
  await walk.click();
  await page.locator('#journal').waitFor({ state: 'hidden' });
  await page.getByRole('status').filter({ hasText: 'Journal updated · ' + title }).waitFor({ timeout });
  await page.locator('#journal-toggle').click();
  await entry.getByText(words).waitFor();
  assert.equal(await walk.count(), 0, 'journal records the actual site instead of repeating its lead');
  await page.locator('#journal-close').click();
}

async function checkProofRecruitment() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    monitor(page);
    await start(page, 7243);
    assert.equal((await state(page)).voyage, null, 'new journeys earn their travel home');
    await selectPersonOnGround(page, 'leda');
    await page.locator('#target-name').filter({ hasText: 'Leda Marr' }).waitFor();
    await page.keyboard.press('f');
    await namedSpeaker(page, 'Leda Marr');
    assert.equal(await page.locator('#road-role').textContent(), 'River pilot');
    await page.keyboard.press('Enter');
    await line(page).filter({ hasText: 'shore lights went out' }).waitFor();
    await choice(page, 'crew-insight').filter({ hasText: 'Insight +2' }).click();
    const roll = page.locator('#road-roll');
    assert.match(await roll.textContent(), /Insight.*d20 7 \+ 2 = 9.*DC 13.*Failure/);
    await choice(page, 'crew-persuade').filter({ hasText: 'Persuasion +2' }).click();
    assert.match(await roll.textContent(), /Persuasion.*d20 1 \+ 2 = 3.*DC 14.*Failure/);
    await line(page).filter({ hasText: 'read the old ferry marks' }).waitFor();
    assert.equal(await choice(page, 'crew-hire').count(), 0);
    await snapshot(page, 'crew-refused-persuasion');

    await walkToMarker(page, 'The Nine Ferry Steps', /A ninth was cut by hand/);
    await snapshot(page, 'crew-ferry-marker');
    await page.locator('#menu-toggle').click();
    await page.reload();
    await page.getByRole('button', { name: 'Continue journey', exact: true }).click({ timeout: 60000 });
    await page.waitForFunction(() => tervainWildernessQA.running);
    await speakFromMap(page, 'leda');
    assert.equal(await choice(page, 'crew-persuade').count(), 0, 'refused offers cannot be rerolled on reload');
    await choice(page, 'crew-proof').filter({ hasText: 'second tally' }).click();
    await line(page).filter({ hasText: 'My brother set the last one' }).waitFor();
    await choice(page, 'crew-hire').click();
    await line(page).filter({ hasText: 'take first watch' }).waitFor();
    await page.getByRole('button', { name: 'Leave conversation' }).click();
    await page.locator('#journal-toggle').click();
    await journalArticle(page, 'Leda Marr').getByText('River pilot · Aboard', { exact: true }).waitFor();
    await page.locator('#journal-close').click();
    assert.equal((await state(page)).crew.activePilot, 'leda');
    assert.equal((await state(page)).crew.people.find(person => person.id === 'leda').hired, true);
    await snapshot(page, 'crew-hired');

    await speakFromMap(page, 'ori');
    await choice(page, 'crew-listen').click();
    await line(page).filter({ hasText: 'My mother left red nails' }).waitFor();
    await walkToMarker(page, 'The Red Nail Cairn', /A newer one points down the wash/);
    await snapshot(page, 'crew-red-nail');
    assert.equal((await state(page)).crew.people.find(person => person.id === 'leda').present, false);
    console.log('Crew proof route passed failed checks, physical ferry survey, persisted refusal, recruitment, and meeting a second companion beyond Greybank.');
  } finally { await context.close(); }
}

async function checkAdvantageRecruitment() {
  const context = await browser.newContext({ viewport: { width: 412, height: 820 }, hasTouch: true, isMobile: true,
    deviceScaleFactor: 1, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    monitor(page);
    await start(page, 2);
    await speakFromMap(page, 'leda', true);
    await choice(page, 'crew-listen').tap();
    await choice(page, 'crew-insight').tap();
    assert.match(await page.locator('#road-roll').textContent(), /Insight.*d20 20 \+ 2 = 22.*Success/);
    await line(page).filter({ hasText: 'stop when someone calls for help' }).waitFor();
    await choice(page, 'crew-persuade').filter({ hasText: 'Advantage' }).tap();
    assert.match(await page.locator('#road-roll').textContent(), /Persuasion.*d20 16 \+ 2 = 18.*Advantage \(rolled 2 and 16\).*Success/);
    await choice(page, 'crew-hire').tap();
    await line(page).filter({ hasText: 'take first watch' }).waitFor();
    assert.equal((await state(page)).crew.activePilot, 'leda');
    await snapshot(page, 'crew-touch-recruitment');
    console.log('Crew touch route passed true Advantage rolls and hiring without material proof.');
  } finally { await context.close(); }
}

try {
  await checkProofRecruitment();
  await checkAdvantageRecruitment();
  assert.deepEqual(errors, [], 'Recruitment reports no script or asset errors');
} catch (error) {
  if (errors.length) console.error('Browser errors:', errors);
  throw error;
} finally { await browser.close(); }
