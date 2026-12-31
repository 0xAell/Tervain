#!/usr/bin/env node
/**
 * End-to-end headless Chrome WebGL2 verification for the hosted Tervain Asset & Animation Studio.
 *
 *   node editor/tools/verify-editor.mjs [--url http://127.0.0.1:4173/Tervain/editor/] [--out editor-proof]
 *
 * If `--url` is omitted, starts an ephemeral local HTTP server mounting `editor/dist` at `/Tervain/editor/`
 * and the repository's allowed 3D asset folders at `/Tervain/editor/__repo__/`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { scoreLine, lineKeys } from '../../v0.0.1198/src/sim/speech.js';
import { openPage } from '../../tools/cdp.mjs';

const editorRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(editorRoot, '..');
const distRoot = path.join(editorRoot, 'dist');

const ALLOWED_PREFIXES = [
  'public/models/',
  'assets/models/vale-kit/',
  'v0.0.1190/assets/models/glb/',
  'v0.0.1190/public/',
  'v0.0.1150/public/models/',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function startLocalStudioServer() {
  if (!fs.existsSync(path.join(distRoot, 'index.html'))) {
    throw new Error('editor/dist/index.html is missing — run `npm run build:editor` first.');
  }
  const server = http.createServer((req, res) => {
    const rawPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
    const prefix = '/Tervain/editor/';
    if (rawPath === '/Tervain/editor') {
      res.writeHead(302, { Location: prefix });
      res.end();
      return;
    }
    if (!rawPath.startsWith(prefix)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const sub = rawPath.slice(prefix.length) || 'index.html';
    let targetFile;
    if (sub.startsWith('__repo__/')) {
      const repoRel = sub.slice('__repo__/'.length);
      if (
        repoRel.includes('..') ||
        !ALLOWED_PREFIXES.some((allowed) => repoRel.startsWith(allowed))
      ) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      targetFile = path.resolve(repoRoot, repoRel);
      if (!targetFile.startsWith(`${repoRoot}${path.sep}`)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
    } else {
      targetFile = path.resolve(distRoot, sub);
      if (!targetFile.startsWith(`${distRoot}${path.sep}`) && targetFile !== distRoot) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
    }

    if (!fs.existsSync(targetFile) || !fs.statSync(targetFile).isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(targetFile).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(targetFile).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}/Tervain/editor/`,
        close: () => new Promise((ok) => server.close(() => ok())),
      });
    });
  });
}

async function assertNonBlankPng(filePath) {
  const { data, info } = await sharp(filePath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let min = 255;
  let max = 0;
  for (const byte of data) {
    if (byte < min) min = byte;
    if (byte > max) max = byte;
  }
  assert.ok(max - min > 40, `Expected non-blank screenshot at ${path.basename(filePath)} (spread ${max - min})`);
  return { width: info.width, height: info.height, spread: max - min };
}

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .flatMap((arg, i, all) => (arg.startsWith('--') ? [[arg.slice(2), all[i + 1] ?? '']] : [])),
);
const outDir = path.resolve(args.out || 'editor-proof');
fs.mkdirSync(outDir, { recursive: true });

let server = null;
let page = null;
const report = {
  schema: 1,
  checks: {},
  pass: false,
};

try {
  const targetUrl = args.url || (server = await startLocalStudioServer()).url;
  page = await openPage(targetUrl, { w: 1440, h: 900, requestTimeoutMs: 120000 });

  // 1. Wait for Studio boot & default Witness Roads Warden hero
  const deadline = Date.now() + 90000;
  let initial = null;
  while (Date.now() < deadline) {
    initial = await page.eval(
      'return window.__tervainEditor?.ready ? window.__tervainEditor.state() : null;',
    );
    if (initial && initial.renderedFrames >= 3 && initial.triangles > 0) break;
    await page.wait(200);
  }
  assert.ok(initial, 'Studio did not become ready in time');
  assert.equal(initial.activeAssetId, 'wr-tervain-hero-warden');
  assert.ok(initial.triangles >= 1500, `Expected Warden triangles >= 1500, got ${initial.triangles}`);
  assert.equal(initial.bones, 15);
  assert.equal(initial.clipCount, 6);
  report.checks.bootDefaultRig = true;

  // Verify published version.json stamp next to index.html
  const stamp = await page.eval(
    'const r = await fetch(new URL("version.json", document.baseURI)); return r.ok ? await r.json() : null;',
  );
  assert.equal(stamp?.name, 'tervain-editor');
  assert.equal(stamp?.route, '/Tervain/editor/');
  report.build = { version: stamp.version, revision: stamp.revision };
  report.checks.versionStamp = true;

  // 2. Pause, frame-step (+1f twice), crossfade, and treadmill speed match
  const frameStepResult = await page.eval(`
    const ed = window.__tervainEditor;
    ed.stage.setPlaying(false);
    ed.stage.seekTime(0);
    const f0 = ed.state().frame;
    document.getElementById('btn-step-fwd').click();
    document.getElementById('btn-step-fwd').click();
    const f2 = ed.state().frame;
    await ed.stage.crossfadeToClip('Cut', 0.15);
    document.getElementById('btn-match-pace').click();
    return { f0, f2, afterClip: ed.state().clipName, treadmill: ed.state().treadmillMps };
  `);
  assert.equal(frameStepResult.f0, 0);
  assert.equal(frameStepResult.f2, 2);
  assert.equal(frameStepResult.afterClip, 'Cut');
  assert.ok(frameStepResult.treadmill > 0);
  report.checks.transportAndCrossfade = true;

  // 3. Load 24-joint Bellwether Vale Resident (`vale-npc-rillford-reeve`), retarget 42-clip motion library, and attach hand axe!
  const residentResult = await page.eval(`
    const ed = window.__tervainEditor;
    await ed.selectAsset('vale-npc-rillford-reeve', 'talk.open');
    const socketBone = await ed.attachTool('kit-axe', 'right');
    ed.stage.step(0.08);
    return { state: ed.state(), socketBone };
  `);
  assert.equal(residentResult.state.activeAssetId, 'vale-npc-rillford-reeve');
  assert.equal(residentResult.state.bones, 24);
  assert.equal(residentResult.state.clipCount, 42);
  assert.equal(residentResult.state.clipName, 'talk.open');
  assert.equal(residentResult.socketBone, 'RightHand');
  await page.shot(path.join(outDir, '01-resident-retargeted-tool.png'));
  await assertNonBlankPng(path.join(outDir, '01-resident-retargeted-tool.png'));
  report.checks.resident24RetargetAndHandSocket = true;

  // 4. Load Meshopt-compressed Hero Oak (`vale-flora-hero-oak`) & Hex-footprint Cottage (`kit-cottage-rillford`) in Dusk lighting
  const worldAssetsResult = await page.eval(`
    const ed = window.__tervainEditor;
    const oakStats = await ed.selectAsset('vale-flora-hero-oak');
    const cottageStats = await ed.selectAsset('kit-cottage-rillford');
    const envSel = document.getElementById('select-env');
    envSel.value = 'dusk';
    envSel.dispatchEvent(new Event('change'));
    document.getElementById('btn-bounds').click();
    ed.stage.step(0.05);
    return {
      oakTris: oakStats.triangles,
      cottageTris: cottageStats.triangles,
      hexTiles: ed.state().footprintCount,
      exportJson: JSON.parse(ed.state().exportJson),
    };
  `);
  assert.ok(worldAssetsResult.oakTris > 500, 'Meshopt hero oak should decode geometry');
  assert.ok(worldAssetsResult.cottageTris > 500, 'Vale kit cottage should load geometry');
  assert.ok(worldAssetsResult.hexTiles > 0, 'Vale kit cottage should carry axial hex footprint tiles');
  const exportedCottageSlot = Object.values(worldAssetsResult.exportJson)[0];
  assert.ok(exportedCottageSlot?.footprint?.length > 0);
  await page.shot(path.join(outDir, '02-cottage-hex-dusk.png'));
  await assertNonBlankPng(path.join(outDir, '02-cottage-hex-dusk.png'));
  report.checks.meshoptAndHexFootprint = true;

  // 5. Load Sealed Bellwether Main Hero (`vale-hero-weathered-wanderer`) with Skeleton overlay
  const heroResult = await page.eval(`
    const ed = window.__tervainEditor;
    await ed.selectAsset('vale-hero-weathered-wanderer', 'Running');
    document.getElementById('btn-skeleton').click();
    ed.stage.step(0.12);
    return ed.state();
  `);
  assert.equal(heroResult.activeAssetId, 'vale-hero-weathered-wanderer');
  assert.ok(heroResult.triangles > 10000);
  assert.ok(heroResult.bones > 40);
  assert.equal(heroResult.clipName, 'Running');
  await page.shot(path.join(outDir, '03-wanderer-skeleton.png'));
  await assertNonBlankPng(path.join(outDir, '03-wanderer-skeleton.png'));
  report.checks.mainHeroAndSkeleton = true;

  // 6. Test Client-Side Local `.glb` Import (`importLocalGlb`)
  const sampleGlbBytes = [...fs.readFileSync(path.join(repoRoot, 'assets/models/vale-kit/stations/campfire.glb'))];
  const localImportResult = await page.call(async (bytes) => {
    const ed = globalThis.__tervainEditor;
    const res = await ed.importLocalGlb('custom-meshy-crystal.glb', bytes);
    ed.stage.applyLightPreset('grotto');
    ed.stage.step(0.05);
    return {
      id: res.asset.id,
      tris: res.stats.triangles,
      height: res.stats.height,
      exportJson: JSON.parse(ed.state().exportJson),
    };
  }, sampleGlbBytes);
  assert.equal(localImportResult.id, 'local-custom-meshy-crystal');
  assert.ok(localImportResult.tris > 50);
  assert.ok(localImportResult.height > 0.1);
  assert.ok(localImportResult.exportJson['custom-meshy-crystal']);
  report.checks.localGlbDropzoneImport = true;

  // A real Blender GLB through the same import and animation path as a local asset.
  const face = await page.eval(`
    const ed = window.__tervainEditor;
    const button = document.getElementById('btn-bell-keeper');
    button.click();
    for (let i=0; i<160 && button.disabled; i++) await new Promise(r=>setTimeout(r, 50));
    const picker = document.querySelector('#face-check .face-select');
    if (!picker) throw Error('Missing Bell Keeper controls');
    picker.value = '0';
    picker.dispatchEvent(new Event('change'));
    ed.stage.step(.04);
    const jaw = document.querySelector('#face-check input[aria-label="Jaw opening"]');
    const stats = ed.stage.getMeasuredStats();
    return { channels:ed.stage.face.available, jaw:jaw.valueAsNumber, ground:stats.minY, height:stats.height,
      shots:picker.options.length-1, clips:ed.state().clipCount };
  `);
  assert.deepEqual(face.channels, ['brows','eyes','jaw']);
  assert.ok(Math.abs(face.ground)<.001 && Math.abs(face.height-1.67)<.001);
  const take = JSON.parse(fs.readFileSync(path.join(repoRoot, 'v0.0.1198/src/data/last-turn.json'), 'utf8'));
  assert.ok(Math.abs(face.jaw-take.cues[0].jaw)<.006);
  assert.equal(face.shots,take.cues.length);
  assert.equal(face.clips,1);
  report.checks.blenderExpressionPreview = true;

  // Local times, no wall-clock assumptions. Inspect the actual rig both
  // inside and outside the one-draw override at the same animation time.
  const clip = lineKeys(scoreLine(take.cues[0]));
  const index = clip.frames.findIndex((row) => row[2] > 3500);
  assert.ok(index > 0);
  const reading = await page.eval(`
    const stage = window.__tervainEditor.stage;
    const cursor = document.querySelector('#face-check input[aria-label="Line frame"]');
    if (!cursor) throw Error("Missing expression transport");
    const weights=()=>{
      const values={};
      stage.activeModelRoot.traverse((mesh)=>{
        for (const [k,i] of Object.entries(mesh.morphTargetDictionary??{}))
          values[k]=mesh.morphTargetInfluences[i];
      });
      return values;
    };
    const at=(i)=>{
      cursor.value=String(i);
      cursor.dispatchEvent(new Event('input'));
      let result;
      stage.face.draw(()=>{result=weights()});
      return result;
    };
    const before=weights(), held=at(${index}), end=at(cursor.max), back=at(${index}), after=weights();
    return {held,end,back,after,before};
  `);
  assert.deepEqual(reading.held,reading.back);
  assert.deepEqual(reading.before,reading.after);
  const [brows,eyes,jaw]=clip.frames[index].map((v)=>v/10000);
  assert.equal(reading.held.jawOpen, jaw);
  assert.equal(reading.held.eyeBlink_L,1-eyes);
  assert.equal(reading.held.browDown_R,Math.max(0,-brows));
  assert.equal(reading.end.jawOpen,0);
  report.checks.timedSpeechAndRestore=true;

  // Repeated wire previews used to leave an extra draw per static mesh.
  // Previously each return to the same campfire also retained the last rig,
  // tool, comparison tree and emitter markers.
  const probe = `
    const ed = window.__tervainEditor, stage = ed.stage;
    // Render the same states every time. A requestAnimationFrame between two
    // awaits can otherwise compile different programs depending on disk speed.
    const snapshot = () => {
      stage.step(1/60);
      const { memory, render, programs } = stage.renderer.info;
      return [memory.geometries, memory.textures, render.triangles, render.calls, programs.length];
    };
  `;
  const cottage = await page.eval(probe + `
    stage.stop();
    stage.renderer.setSize(480, 300, false);
    await ed.selectAsset('kit-cottage-rillford');
    const cottage = [snapshot()];
    for (let i = 0; i < 5; i++) {
      stage.applyShaderMode('lit-wire');
      snapshot();
      stage.applyShaderMode('lit');
      cottage.push(snapshot());
    }
    return cottage;
  `);
  const camp = [];
  for (let i = 0; i < 6; i++) {
    camp.push(await page.eval(probe + `
      await ed.selectAsset('vale-npc-caravan-master');
      await ed.attachTool('kit-axe');
      snapshot();
      await stage.setReferenceAsset('kit-oak-vale');
      snapshot();
      await ed.attachTool('');
      await stage.setReferenceAsset('');
      await ed.selectAsset('kit-campfire');
      stage.applyShaderMode('normals');
      snapshot();
      stage.applyShaderMode('lit');
      return snapshot();
    `));
  }
  await page.eval(probe + `
    stage.resize(document.getElementById('webgl-mount'));
    stage.start();
  `);
  const cycles = { cottage, camp };
  console.log('Cottage and camp renderer counts', JSON.stringify(cycles));
  for (const sample of cycles.cottage) assert.deepEqual(sample, cycles.cottage[0]);
  for (const sample of cycles.camp) {
    // Light changes can compile one more shader variant during the second pass.
    assert.deepEqual(sample.slice(0, 4), cycles.camp[0].slice(0, 4));
  }
  for (const sample of cycles.camp.slice(2)) assert.deepEqual(sample, cycles.camp[1]);
  report.resourceCounts = cycles;
  report.checks.stableAfterSwaps = true;

  // 7. Test Palette & 59 D&D HUD Icons Board
  const boardResult = await page.eval(`
    document.querySelector('[data-cat="palette-icons"]').click();
    await new Promise((r) => setTimeout(r, 250));
    const swatches = document.querySelectorAll('.swatch-card').length;
    const icons = document.querySelectorAll('.hud-icon-card img');
    return { swatches, icons: icons.length };
  `);
  assert.equal(boardResult.swatches, 70);
  assert.equal(boardResult.icons, 59);
  await page.shot(path.join(outDir, '04-palette-and-icons.png'));
  await assertNonBlankPng(path.join(outDir, '04-palette-and-icons.png'));
  report.checks.paletteAndHudIcons = true;

  // 8. Assert zero console errors or uncaught exceptions
  const logs = page.console();
  const severe = logs.filter((line) => line.startsWith('[error]') || line.startsWith('[exception]'));
  assert.deepEqual(severe, [], `Unexpected browser errors: ${severe.join(' | ')}`);
  report.checks.zeroBrowserErrors = true;

  report.pass = Object.values(report.checks).every((v) => v === true);
  fs.writeFileSync(path.join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Studio E2E verification PASSED (${Object.keys(report.checks).length} checks clean).`);
} finally {
  await page?.close();
  await server?.close();
}
