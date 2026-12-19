// Convert one completed, uninterrupted control run to a reproducible field atlas.
// Never publish a player's imported journey. Only accept the exact automated trail.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { readJourney } from '../src/sim/folio.js';
import data from '../src/data/world.json' with { type: 'json' };
import story from '../src/data/chronicle.json' with { type: 'json' };
import { relief } from './relief.mjs';

const [capture, output, browserFile] = process.argv.slice(2);
if (!capture || !output) throw Error('Give a new capture directory and an empty output directory.');
const source = resolve(capture);
const game = browserFile || fileURLToPath(new URL('../dist/Tervain-The-Tidebound.html', import.meta.url));
const get = (name) => readFileSync(join(source, name));
const digest = (buf) => createHash('sha256').update(buf).digest('hex');
const raw = get('passage.json');
const log = JSON.parse(raw);
assert.equal(log.resume, null, 'Use a single session, with no imported saves.');
assert.equal(log.binary, digest(readFileSync(game)), 'Check the build that created these saves.');
const world = new World(data, story);
const readouts = [];
const jpg = [];
let last = -1;
for (const [i, s] of log.stops.entries()) {
  assert.match(s.label, /^[a-z0-9_-]+$/);
  const save = get(s.label + '.journey.json');
  const j = readJourney(save.toString(), world);
  assert.ok(j, s.label + ' was refused by the game');
  assert.equal(s.sha256, digest(save));
  assert.ok(s.t >= last && s.t === j.t && s.x === j.player.x && s.z === j.player.z);
  assert.equal(s.coin, j.player.coin);
  assert.equal(s.level, j.player.level);
  const frame = get(s.label + '.jpg');
  assert.equal(frame.readUInt16BE(0), 0xffd8);
  jpg.push({ frame, save });
  readouts.push({
    id: i + 1,
    label: s.label,
    frame: digest(frame),
    done: Object.entries(j.quests).filter(([id, q]) => id.startsWith('main_') && q.state === 'done').length,
  });
  last = s.t;
}
assert.equal(readouts.at(-1).done, 8);
assert.equal(log.stops.at(-1).label, 'returned');

// Walk dots are observed positions. For the 34 jumps between gates, infer
// the connecting road or scheduled vessel from the two towns. Draw that
// line in dashes and keep its length out of the observed walking distance.
const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const nearest = (p) => world.towns.reduce((a, b) => (dist(a, p) < dist(b, p) ? a : b));
const xz = ([x, z]) => ({ x, z });
const pair = (p) => [+(p.x / 20 + 800).toFixed(2), +(p.z / 20 + 600).toFixed(2)];
const outline = (pts, step = 1) => pts.flatMap((p, i) => (i % step && i !== pts.length - 1 ? [] : pair(p)));
const travel = [
  ...world.realms.flatMap((r) =>
    r.roads.map((q) => ({ kind: 'cart', from: q.from, to: q.to, points: q.pts.map(xz) }))
  ),
  ...world.routes.map((q) => ({
    kind: q.kind,
    from: q.from,
    to: q.to,
    points: q.legs[0].tab.pts.map((p) => ({ x: p[0], z: p.at(-1) })),
  })),
];
const dots = log.points,
  link = [];
const counts = { cart: 0, sea: 0, sky: 0 };
let walk = 0,
  part = [];
for (let i = 0; i < dots.length; i++) {
  const a = dots[i - 1],
    b = dots[i];
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.z) && b.t >= (a?.t ?? 0));
  const d = i ? dist(a, b) : 0;
  if (d > 75) {
    const from = nearest(a),
      to = nearest(b);
    const r = travel.find(
      (l) => (l.from === from.id && l.to === to.id) || (l.from === to.id && l.to === from.id)
    );
    assert.ok(r && from !== to, 'Unmatched passage at ' + i);
    counts[r.kind]++;
    const course = r.from === from.id ? r.points : [...r.points].reverse();
    link.push({
      kind: r.kind,
      from: from.name,
      to: to.name,
      index: i,
      line: outline([a, ...course, b], r.kind === 'cart' ? 3 : 8),
    });
  } else walk += d;
  if (b.kind === 'stop') {
    const s = log.stops[part.length];
    assert.ok(dist(s, b) < 0.1 && Math.abs(s.t - b.t) < 0.06, 'Missing observation at ' + i);
    part.push(i);
  }
}
assert.equal(part.length, log.stops.length);
assert.deepEqual(counts, { cart: 27, sea: 5, sky: 2 });
const sketch = {
  readouts,
  part,
  walk: Math.round(walk),
  counts,
  link,
  towns: world.towns.map((t) => [t.name, ...pair(t)]),
  streams: world.realms.filter((r) => r.river?.pts).map((r) => outline(r.river.pts.map(xz), 2)),
  roads: travel.filter((r) => r.kind === 'cart').map((r) => outline(r.points, 4)),
};
for (const [table, values] of Object.entries(sketch)) {
  const raw = JSON.stringify(values);
  const column = raw.indexOf('null');
  if (column >= 0) throw Error(table + ' at ' + raw.slice(Math.max(column - 36, 0), column + 39));
}
const publish = resolve(output);
if (existsSync(publish)) throw Error('Select a fresh destination for this record.');
mkdirSync(publish, { recursive: true });
const write = (name, buf) => writeFileSync(join(publish, name), buf);
write('passage.json', raw);
write('atlas.json', JSON.stringify(sketch) + '\n');
write('relief.png', relief(world));
for (const [i, { frame, save }] of jpg.entries()) {
  const n = String(1 + i).padStart(2, '0');
  write(n + '.jpg', frame);
  write(n + '.json', save);
}
console.log(
  log.binary,
  readouts.length,
  'saves,',
  dots.length,
  'samples,',
  counts,
  sketch.walk,
  'm walked between samples'
);
