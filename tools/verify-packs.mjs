/** Run both single-file editions over file: with network access disabled. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { chromium, webkit } = createRequire(new URL('../v0.0.1198/package.json', import.meta.url))('playwright');
const flags = process.argv.slice(2);
const [vale = 'dist/Play Tervain.html', studio = 'editor/dist/Character Studio.html'] = flags.filter(
  (s) => s !== '--all-models'
);

async function walk(page) {
  await page.addInitScript(() => {
    window.returnedTiles = 0;
    window.Worker = class extends window.Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', ({ data }) => {
          if (data?.tile && Number.isFinite(data.x) && Number.isFinite(data.y)) window.returnedTiles++;
        });
      }
    };
  });
  await page.goto(pathToFileURL(vale).href);
  await page.waitForFunction(() => window.tervain?.mode === 'title');
  await page.locator('.menu-choices button').filter({ hasText: /new/i }).first().click();
  await page.waitForFunction(() => window.tervain?.mode === 'play' && window.tervain.scene.renderedFrames > 4);
  const observe = () =>
    page.evaluate(() => {
      const app = window.tervain;
      return { x: app.valley.player.x, frames: app.scene.renderedFrames, tiles: window.returnedTiles };
    });
  const before = await observe();
  await page.keyboard.down('KeyD');
  try {
    await page.waitForFunction((x) => Math.abs(window.tervain.valley.player.x - x) > 0.5, before.x);
  } finally {
    await page.keyboard.up('KeyD');
  }
  await page.waitForFunction(() => window.returnedTiles > 0);
  const after = await observe();
  assert.ok(after.frames > before.frames && after.x !== before.x);
  return after;
}

async function audition(page) {
  await page.goto(pathToFileURL(studio).href + '?asset=studio-bell-keeper&env=studio&human=0&hex=0');
  await page.waitForFunction(
    () => window.__tervainEditor?.ready && window.__tervainEditor.state().renderedFrames > 0
  );
  assert.equal(await page.evaluate(() => window.__tervainEditor.state().activeAssetId), 'studio-bell-keeper');
  const results = await page.evaluate(async (all) => {
    const app = window.__tervainEditor;
    const list = app.catalog.assets;
    const picks = new Set(
      [...new Set(list.map((a) => a.category))].map((category) => list.find((a) => a.category === category))
    );
    picks.add(list.find((a) => a.rigPath));
    if (all) for (const entry of list) picks.add(entry);
    let loaded = 0;
    for (const entry of picks) {
      await app.selectAsset(entry.id);
      app.stage.step(1 / 60);
      const state = app.state();
      if (state.activeAssetId !== entry.id || !state.triangles) throw Error('Model failed ' + entry.id);
      loaded++;
    }
    return { catalog: list.length, sampled: loaded };
  }, flags.includes('--all-models'));
  await page.waitForFunction(() => {
    const id = window.__tervainEditor.state().activeAssetId;
    return id !== 'studio-bell-keeper' && new URL(location.href).searchParams.get('asset') === id;
  });
  await page.locator('#btn-bell-keeper').click();
  await page.locator('#face-check select').selectOption('0');
  assert.deepEqual(await page.evaluate(() => window.__tervainEditor.stage.face.available), [
    'brows',
    'eyes',
    'jaw',
  ]);
  const cursor = page.getByLabel('Line frame');
  await cursor.focus();
  await cursor.press('ArrowRight');
  assert.equal(await cursor.inputValue(), '1');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save face keys' }).click();
  const saved = await download;
  const keys = JSON.parse(await readFile(await saved.path(), 'utf8'));
  assert.equal(keys.format, 'tervain.face/1');
  assert.equal(keys.fps, 24);
  assert.ok(keys.frames.length > 1 && keys.frames.some((row) => row[2] > 0));
  return { ...results, frames: keys.frames.length };
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium
      ? {
          chromiumSandbox: true,
          args: [
            '--mute-audio',
            '--enable-gpu',
            ...(process.platform === 'darwin' ? ['--use-gl=angle', '--use-angle=metal'] : []),
          ],
        }
      : {}
  );
  try {
    for (const check of [walk, audition]) {
      const page = await browser.newPage({
        viewport: { width: 1380, height: 860 },
        serviceWorkers: 'block',
        offline: true,
      });
      const errors = [];
      page.setDefaultTimeout(45000);
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 150)));
      page.on('requestfailed', (r) => errors.push(r.url().slice(0, 110)));
      await page.route('**/*', (route) => {
        const url = route.request().url();
        if (/^(file|data|blob):/.test(url)) return route.continue();
        errors.push('external request ' + url.slice(0, 100));
        return route.abort();
      });
      try {
        const report = await check(page);
        assert.deepEqual(errors, []);
        console.log(engine.name(), check.name, report);
      } catch (err) {
        console.error(engine.name(), check.name, errors);
        throw err;
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
