import { chapters, entries } from '../showcase/atlas/entries.mjs';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'showcase/atlas');
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

export function stageAtlas(showcase, base = join(root, 'docs/media/atlas')) {
  const out = join(showcase, 'atlas');
  const data = join(showcase, 'media/atlas');
  const chart = JSON.parse(readFileSync(join(base, 'atlas.json')));
  const record = JSON.parse(readFileSync(join(base, 'passage.json')));
  const artifacts = ['relief.png', 'atlas.json', 'passage.json'];
  const n = entries.length;
  assert.equal(record.stops.length, n);
  assert.equal(record.resume, null);
  assert.equal(chart.part.length, n);
  assert.equal(chart.readouts.at(-1).done, 8);
  for (const [i, [slug]] of entries.entries()) {
    const s = record.stops[i];
    const id = String(i + 1).padStart(2, '0');
    const point = record.points[chart.part[i]];
    const view = chart.readouts[i];
    const code = s.label.match(/^arrived-([a-z_]+)-(\d+)$/);
    const key = code?.[1] || s.label;
    assert.ok(
      key === slug || (['gather-herb', 'gather-ore'].includes(slug) && key.startsWith(slug + '-')),
      s.label + ' at ' + id
    );
    assert.equal(view.id, i + 1);
    assert.equal(view.label, s.label);
    assert.equal(point.kind, 'stop');
    assert.ok(Math.hypot(point.x - s.x, point.z - s.z) < 0.1 && Math.abs(point.t - s.t) < 0.06);
    assert.equal(s.sha256, hash(join(base, id + '.json')), s.label + ' journey');
    assert.equal(view.frame, hash(join(base, id + '.jpg')), s.label + ' image');
    artifacts.push(id + '.jpg', id + '.json');
  }
  mkdirSync(out, { recursive: true });
  mkdirSync(data, { recursive: true });
  for (const name of artifacts) copyFileSync(join(base, name), join(data, name));
  for (const name of ['atlas.js', 'atlas.css']) copyFileSync(join(source, name), join(out, name));
  const json = JSON.stringify({ chart, record, chapters, entries })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
  const html = readFileSync(join(source, 'index.html'), 'utf8').replace('<!--atlas-->', () => json);
  writeFileSync(join(out, 'index.html'), html);
  return n;
}
