import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { revision: { type: 'string' }, profile: { type: 'string', default: 'desktop' }, report: { type: 'string' } },
});
const url = new URL(positionals[0] ?? 'http://127.0.0.1:4173/');
url.searchParams.set('qa', '1');
url.searchParams.set('mute', '1');
const revision = values.revision ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.match(revision, /^[0-9a-f]{40}$/, 'Use a full source revision');
const profiles = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  mac: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};
const profile = profiles[values.profile];
assert.ok(profile, 'Choose desktop or mac');

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME || undefined,
  args: ['--mute-audio', '--ignore-gpu-blocklist'],
});
const faults = [];
const phases = [];
const limits = { p95Ms: 25, hardSpikeMs: 100, slowFrames: .03 };

async function open(seed) {
  const page = await browser.newPage(profile);
  page.setDefaultTimeout(35000);
  page.on('pageerror', error => faults.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') faults.push(message.text());
  });
  if (seed) await page.addInitScript(saved => {
    const data = JSON.stringify(saved);
    for (const prefix of ['tervain:0.3:', 'tervain:preview:0.3:'])
      localStorage.setItem(prefix + 'reed-crossing:1', data);
  }, seed);
  await page.goto(url.href);
  assert.equal(await page.locator('meta[name="tervain-source-revision"]').getAttribute('content'), revision,
    'The served build must identify the requested source revision');
  await page.getByRole('button', { name: seed ? 'Continue' : 'New Journey', exact: true }).click({ timeout: 60000 });
  await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0);
  await page.waitForTimeout(3000);
  return page;
}

async function sample(page, name, exercise) {
  await page.evaluate(() => {
    const run = { frames: [], record: true };
    window.hardwareRun = run;
    const frame = time => {
      const { x, z } = tervainQA.state;
      run.frames.push({ time, x, z, draws: tervainQA.draws });
      if (run.record) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await exercise();
  const frames = await page.evaluate(() => {
    window.hardwareRun.record = false;
    return window.hardwareRun.frames;
  });
  assert.ok(frames.length >= 24, `${name} did not render enough frames`);
  const durations = frames.slice(1).map((frame, index) => frame.time - frames[index].time).sort((a, b) => a - b);
  const percentile = fraction => Number(durations[Math.floor((durations.length - 1) * fraction)].toFixed(2));
  const start = frames[0];
  const end = frames.at(-1);
  const peakStep = Math.max(...frames.slice(1).map((frame, index) =>
    Math.hypot(frame.x - frames[index].x, frame.z - frames[index].z)));
  const peakTravel = Math.max(...frames.map(frame => Math.hypot(frame.x - start.x, frame.z - start.z)));
  const result = {
    name, frames: frames.length, p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99),
    peakMs: percentile(1), slowFraction: durations.filter(ms => ms > 25).length / durations.length,
    draws: Math.max(...frames.map(frame => frame.draws)),
    peakStep, peakTravel, distance: Math.hypot(end.x - start.x, end.z - start.z),
  };
  phases.push(result);
  return result;
}

async function hold(page, keys, milliseconds) {
  for (const key of keys) await page.keyboard.down(key);
  try {
    await page.waitForTimeout(milliseconds);
  } finally {
    for (const key of keys) await page.keyboard.up(key);
  }
}

let renderer, drawingBuffer;
let step = 'Open Westbank';
try {
  const westbank = await open();
  ({ renderer, drawingBuffer } = await westbank.locator('#world').evaluate(canvas => {
    const gl = canvas.getContext('webgl2');
    const debug = gl?.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      drawingBuffer: gl && { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight },
    };
  }));
  assert.ok(renderer && !/swiftshader|llvmpipe|softpipe|software|lavapipe/i.test(renderer),
    `A hardware WebGL renderer is required. Found ${renderer ?? 'none'}.`);

  step = 'Walk Westbank';
  const walk = await sample(westbank, 'Westbank movement', async () => {
    for (const keys of [['KeyD'], ['KeyA', 'KeyW'], ['KeyS'], ['KeyD', 'KeyS']]) {
      await hold(westbank, keys, 1300);
      await westbank.waitForTimeout(250);
    }
  });
  assert.ok(walk.peakTravel > 1, 'Movement must move the player');
  step = 'Stop walking';
  await westbank.waitForFunction(() => tervainQA.state.speed < .02 && tervainQA.state.planned === 0);
  const tilt = await westbank.evaluate(() => tervainQA.cameraTilt);
  step = 'Orbit camera';
  const orbit = await sample(westbank, 'Camera orbit and survey zoom', async () => {
    const { width, height } = profile.viewport;
    const point = await westbank.evaluate(({ width, height }) => {
      for (const [x, y] of [[.5, .5], [.42, .55], [.60, .60]]) {
        const start = [width * x, height * y];
        if (document.elementFromPoint(...start)?.id === 'world') return start;
      }
      return null;
    }, { width, height });
    assert.ok(point, 'There is an uncovered part of the world to start the camera drag');
    await westbank.mouse.move(...point);
    await westbank.mouse.down({ button: 'middle' });
    try {
      await westbank.mouse.move(point[0] + 90, point[1] - 70, { steps: 12 });
    } finally {
      await westbank.mouse.up({ button: 'middle' });
    }
    await westbank.waitForFunction(before => tervainQA.cameraTilt < before - .1, tilt);
    step = 'Zoom out to survey view';
    for (let index = 0; index < 6; index++) await westbank.keyboard.press('Minus');
    await westbank.waitForFunction(() => tervainQA.zoom === 2.5);
    await westbank.waitForTimeout(900);
    await westbank.keyboard.press('Digit0');
    await westbank.waitForTimeout(900);
  });
  assert.ok(orbit.peakTravel < .02, 'Camera input must leave the player in place');
  await westbank.context().close();

  step = 'Open the river route';
  const river = await open({ Version: 4, X: -2.1, Z: 4, Hp: 12 });
  await river.keyboard.press('m');
  const shallow = await river.evaluate(() => {
    for (const z of [4, 3.85, 4.35, 3.65, 4.55]) {
      for (let offset = 2.2; offset < 3.65; offset += .06) {
        const x = tervainQA.riverCenter(z) - offset;
        const depth = tervainQA.waterAt(x, z);
        if (depth < .32 || depth > .44) continue;
        const screen = tervainQA.projectWater(x, z);
        if (document.elementFromPoint(...screen)?.id === 'world' && tervainQA.pick(...screen)?.water) return screen;
      }
    }
    return null;
  });
  assert.ok(shallow, 'The west bank exposes a reachable shallow target');
  step = 'Enter the river';
  const wade = await sample(river, 'River entry and exit', async () => {
    await river.mouse.click(...shallow);
    await river.waitForFunction(() => tervainQA.state.waterDepth > .24 && tervainQA.wading.wet && tervainQA.wading.impacts > 0);
    const dry = await river.evaluate(() => {
      for (const [x, z] of [[-2.1, 4], [-2.5, 3.65], [-3.8, 4]]) {
        const screen = tervainQA.projectWorld(x, z, 0);
        const hit = tervainQA.pick(...screen);
        if (hit?.kind === 'ground' && !hit.water && document.elementFromPoint(...screen)?.id === 'world') return screen;
      }
      return null;
    });
    assert.ok(dry, 'The dry return target remains reachable');
    step = 'Return to dry ground';
    await river.mouse.click(...dry);
    await river.waitForFunction(() => tervainQA.state.waterDepth === 0 && !tervainQA.wading.wet);
    await river.waitForTimeout(500);
  });
  assert.ok(wade.peakTravel > .35, 'Wading must enter and leave the shallows through movement');
} catch (error) {
  faults.push(`${step}: ${error.message}`);
} finally {
  await browser.close();
}
for (const phase of phases) {
  if (phase.p95Ms > limits.p95Ms || phase.peakMs > limits.hardSpikeMs || phase.slowFraction > limits.slowFrames)
    faults.push(`${phase.name} exceeded the frame-pacing budget`);
  if (phase.peakStep > .9) faults.push(`${phase.name} moved more than 0.9 world units in one frame`);
}
const report = { url: url.href, revision, profile: values.profile, ...profile, renderer, drawingBuffer, limits, phases, faults, passed: faults.length === 0 };
const json = JSON.stringify(report, null, 2) + '\n';
if (values.report) await writeFile(values.report, json);
process.stdout.write(json);
if (!report.passed) process.exitCode = 1;
