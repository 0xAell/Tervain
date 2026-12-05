#!/usr/bin/env node
/**
 * Renders the Vale 3D kit the way a cel-shaded engine would show it: one lit and one shaded colour per material, an ink
 * outline, the footprint's tiles under each model. Writes one contact sheet per category and the scenes in scene.mjs,
 * as WebP. The grotto is drawn at night, lit by its own glowing materials.
 *
 *   node tools/vale-kit/preview.mjs [--out docs/art/vale-3d-kit] [--only nature,grotto] [--ids a,b] [--scene-only [name]]
 *
 * Needs Chrome or Chromium (set CHROME); it draws with the browser's software renderer, so it runs on any machine.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { openPage } from '../cdp.mjs';
import { CATALOGUE, KIT_DIR } from './build.mjs';
import { SCENES } from './scene.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true] : null)).filter(Boolean));
const OUT = path.resolve(root, args.out ?? 'docs/art/vale-3d-kit');
const ONLY = args.only ? String(args.only).split(',') : null;
const COLUMNS = Number(args.columns ?? 6), CELL = Number(args.cell ?? 320);
const IDS = args.ids ? String(args.ids).split(',') : null;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
let page = '', spec = {};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/__sheet.html') return res.writeHead(200, { 'content-type': 'text/html' }), res.end(page);
  if (url === '/__spec.json') return res.writeHead(200, { 'content-type': 'application/json' }), res.end(JSON.stringify(spec));
  const file = path.join(root, url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404), res.end();
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

page = `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:#e9eee3;font:600 15px/1.2 system-ui,sans-serif;color:#33302c}
canvas{position:absolute;left:0;top:0}.l{position:absolute;text-align:center;width:${CELL}px}.l small{display:block;font-weight:400;font-size:12px;color:#6c665d}
html.night,html.night body{background:#0b1322;color:#dfe8f5}html.night .l{background:#0b1322}html.night .l small{color:#8fa3bd}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<body><script type="module" src="/tools/vale-kit/preview-page.js"></script></body>`;

const sheets = [];
const categories = [...new Set(CATALOGUE.map((m) => m.category))].filter((c) => !ONLY || ONLY.includes(c));
if (!args['scene-only'])
  for (const category of categories) {
    const models = CATALOGUE.filter((m) => m.category === category && (!IDS || IDS.includes(m.id)));
    if (!models.length) continue;
    sheets.push({
      name: category, columns: COLUMNS, cell: CELL, night: category === 'grotto',
      cells: models.map((m) => ({ id: m.id, title: m.title, file: `/${KIT_DIR}/${m.category}/${m.id}.glb`, footprint: m.footprint, tool: m.category === 'tools' })),
    });
  }
const fileOf = (id) => `/${KIT_DIR}/${CATALOGUE.find((m) => m.id === id).category}/${id}.glb`;
for (const s of SCENES)
  if (args['scene-only'] === true || args['scene-only'] === s.name || (!args['scene-only'] && !ONLY && !IDS))
    sheets.push({ name: s.name, night: !!s.night, view: s.view, width: s.width ?? 1920, height: s.height ?? 1080, scene: s.pieces.map((p) => (p.id ? { ...p, file: fileOf(p.id) } : p)) });

fs.mkdirSync(OUT, { recursive: true });
try {
  for (const sheet of sheets) {
    spec = sheet;
    const rows = sheet.cells ? Math.ceil(sheet.cells.length / sheet.columns) : 0;
    const w = sheet.width ?? sheet.columns * sheet.cell, h = sheet.height ?? rows * (sheet.cell + 34);
    const view = await openPage(`${base}/__sheet.html`, { w, h, dpr: 1, requestTimeoutMs: 900000 });
    try {
      for (let i = 0; i < 1200 && !(await view.eval('return window.__done === true')); i++) {
        const failed = await view.eval('return window.__error || null');
        if (failed) throw new Error(failed);
        await view.wait(500);
      }
      const shot = path.join(OUT, `.${sheet.name}.png`);
      await view.shot(shot);
      await sharp(shot).webp({ quality: 86, effort: 6 }).toFile(path.join(OUT, `${sheet.name}.webp`));
      fs.rmSync(shot);
      const problems = view.console().filter((l) => /^\[(error|exception)\]/.test(l));
      if (problems.length) throw new Error(problems.join('\n'));
      console.log(`vale-kit preview: ${path.relative(root, path.join(OUT, sheet.name + '.webp'))}`);
    } finally {
      await view.close();
    }
  }
} finally {
  server.close();
}
