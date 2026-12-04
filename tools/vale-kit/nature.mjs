// Things that grow or lie in the Vale and can be gathered: trees and what is left of them, rock and ore, crops and
// forage. Trees stand on one blocking tile with a ring of perimeter tiles; small forage blocks nothing.
import { Model, TAU, footprint, hexDisk, HEX } from './kit.mjs';

const TREE = footprint({ hitbox: [[0, 0]] });
const FORAGE = footprint({ hitbox: [], walkable: [[0, 0]], perimeter: [] });
const ROCK = footprint({ hitbox: [[0, 0]] });
const OUTCROP = footprint({ hitbox: hexDisk(1) });

/** A tapering trunk with a flared foot and a few roots running out over the ground. */
function trunk(m, material, { height, foot, top, sides = 7, roots = 4, lean = [0, 0] }) {
  m.lathe(material, [0, 0, 0], [[0, 0], [foot * 1.35, 0], [foot, foot * 0.55], [foot * 0.86, height * 0.3], [top * 1.15, height * 0.75], [top, height], [0, height]], sides, { shade: 55, rot: [lean[0], m.rand() * 360, lean[1]] });
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * TAU + m.rand() * 0.6, reach = foot * (1.7 + m.rand() * 0.5);
    m.beam(material, [Math.sin(a) * foot * 0.5, foot * 0.55, Math.cos(a) * foot * 0.5], [Math.sin(a) * reach, -0.05, Math.cos(a) * reach], foot * 0.42, foot * 0.12, 5);
  }
}

/** Points scattered over the visible upper part of a sphere. */
function onSphere(m, centre, radius, count, minY = -0.2) {
  const out = [];
  while (out.length < count) {
    const u = m.rand() * 2 - 1, a = m.rand() * TAU, s = Math.sqrt(1 - u * u);
    if (u < minY) continue;
    out.push([centre[0] + radius * s * Math.cos(a), centre[1] + radius * u, centre[2] + radius * s * Math.sin(a)]);
  }
  return out;
}

/** A broadleaf crown: a dome of soft clumps, the lower and inner ones a deeper green. */
function crown(m, { at, spread, height, clumps, size, outer = 'LeafOak', inner = 'LeafOakDeep' }) {
  m.blob(outer, [at[0], at[1] + height * 0.55, at[2]], [size * 1.15, size, size * 1.15], { lump: 0.1, detail: size > 1 ? 3 : 2 });
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * TAU + m.rand() * 0.5, r = spread * (0.85 + m.rand() * 0.3), s = size * (0.75 + m.rand() * 0.25);
    m.blob(outer, [at[0] + Math.sin(a) * r, at[1] + height * (0.15 + m.rand() * 0.25), at[2] + Math.cos(a) * r], [s, s * 0.85, s], { lump: 0.12, detail: s > 0.9 ? 3 : 2 });
  }
  for (let i = 0; i < Math.ceil(clumps / 2); i++) {
    const a = (i / Math.ceil(clumps / 2)) * TAU + 0.4, r = spread * 0.55, s = size * 0.7;
    m.blob(inner, [at[0] + Math.sin(a) * r, at[1] - height * 0.12, at[2] + Math.cos(a) * r], [s, s * 0.7, s], { lump: 0.1, detail: 1 });
  }
}

function oak(id, seed, scale) {
  const m = new Model(id, { seed });
  const h = 2.2 * scale;
  trunk(m, 'Bark', { height: h + 0.9 * scale, foot: 0.7 * scale, top: 0.42 * scale, roots: scale > 0.7 ? 5 : 3, sides: 8 });
  // Three limbs fork from the bole into the crown.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    m.beam('Bark', [0, h * 0.8, 0], [Math.sin(a) * 1.25 * scale, h + 1.2 * scale, Math.cos(a) * 1.25 * scale], 0.27 * scale, 0.13 * scale, 6);
  }
  crown(m, { at: [0, h + 1.35 * scale, 0], spread: 1.6 * scale, height: 2.3 * scale, clumps: scale > 0.7 ? 6 : 4, size: 1.4 * scale });
  return m;
}

function pine(id, seed, scale) {
  const m = new Model(id, { seed });
  const height = 8.4 * scale;
  trunk(m, 'BarkPine', { height: height * 0.92, foot: 0.36 * scale, top: 0.07 * scale, roots: 4, sides: 7 });
  const tiers = scale > 0.7 ? 5 : 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, base = height * (0.18 + 0.68 * t), radius = (2.1 - 1.5 * t + m.rand() * 0.18) * scale, rise = (2.2 - 0.6 * t) * scale;
    // Each tier is a skirt of needles: a cone whose rim droops and turns back under.
    m.lathe('LeafPine', [0, base, 0], [[0.05, 0.12 * rise], [radius * 0.9, -0.08 * rise], [radius, 0.05 * rise], [radius * 0.55, 0.45 * rise], [radius * 0.16, 0.9 * rise], [0, rise]], 8, { shade: 'flat', rot: [m.rand() * 4 - 2, m.rand() * 360, m.rand() * 4 - 2] });
  }
  return m;
}

function birch(id, seed) {
  const m = new Model(id, { seed });
  for (const [x, z, h, lean] of [[0, 0, 6.2, -4], [0.42, 0.16, 4.8, 12]]) {
    const top = [x + Math.sin(lean * 0.01745) * h, h, z];
    m.beam('BirchBark', [x, -0.05, z], top, 0.2, 0.08, 7, { shade: 55 });
    // Dark lenticel bands, wrapped part way round the stem.
    for (let i = 0; i < 7; i++) {
      const t = 0.08 + i * 0.1 + m.rand() * 0.04, a = m.rand() * 360, r = 0.2 - 0.12 * t;
      m.lathe('BirchMark', [x + (top[0] - x) * t, h * t, z], [[r * 1.04, 0], [r * 1.04, 0.05 + m.rand() * 0.04], [r * 0.8, 0.09]], 5, { shade: 'flat', rot: [0, a, 0] });
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + m.rand(), t = 0.55 + i * 0.08, r = 0.75 - i * 0.07;
      const at = [x + (top[0] - x) * t + Math.sin(a) * r, h * t + 0.3, z + Math.cos(a) * r];
      m.beam('BirchBark', [x + (top[0] - x) * t, h * t - 0.3, z], at, 0.05, 0.03, 4);
      m.blob('LeafBirch', at, [0.72, 0.6, 0.72], { lump: 0.14, detail: 1 });
    }
    m.blob('LeafBirch', [top[0], h + 0.15, z], [0.62, 0.7, 0.62], { lump: 0.12, detail: 1 });
  }
  return m;
}

function appleTree() {
  const m = new Model('apple-tree', { seed: 31 });
  trunk(m, 'Bark', { height: 1.7, foot: 0.26, top: 0.16, roots: 3 });
  const clumps = [[0, 2.75, 0, 1.25], [0.95, 2.35, 0.35, 0.95], [-0.85, 2.4, 0.5, 0.95], [0.1, 2.3, -0.95, 0.95], [-0.5, 2.15, -0.6, 0.8]];
  for (const [i, [x, y, z]] of clumps.entries()) if (i) m.beam('Bark', [0, 1.5, 0], [x * 0.7, y - 0.2, z * 0.7], 0.12, 0.06, 5);
  for (const [x, y, z, r] of clumps) m.blob('LeafApple', [x, y, z], [r, r * 0.82, r], { lump: 0.1 });
  for (const [x, y, z, r] of clumps.slice(0, 4))
    for (const p of onSphere(m, [x, y, z], r * 0.92, 4, -0.5)) m.blob('Apple', p, [0.11, 0.1, 0.11], { detail: 0, lump: 0.05 });
  return m;
}

function stump() {
  const m = new Model('stump-oak', { seed: 5 });
  m.lathe('Bark', [0, 0, 0], [[0, 0], [0.7, 0], [0.58, 0.2], [0.5, 0.5], [0.47, 0.58], [0.4, 0.6], [0, 0.6]], 7, { shade: 55 });
  // The felling cut: a pale face sitting on the bark's rim, its heart a darker ring.
  m.lathe('WoodLight', [0, 0.56, 0], [[0.43, 0], [0.43, 0.07], [0.18, 0.07], [0, 0.07]], 7, { shade: 'flat' });
  m.lathe('Wood', [0, 0.6, 0], [[0.16, 0], [0.16, 0.045], [0, 0.045]], 7, { shade: 'flat' });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.3;
    m.beam('Bark', [Math.sin(a) * 0.3, 0.25, Math.cos(a) * 0.3], [Math.sin(a) * 0.95, -0.04, Math.cos(a) * 0.95], 0.2, 0.05, 5);
  }
  m.blob('Moss', [0.25, 0.32, -0.32], [0.24, 0.16, 0.18], { lump: 0.15, detail: 0, shade: 'flat' });
  return m;
}

function fallenLog() {
  const m = new Model('log-fallen', { seed: 8 });
  m.beam('Bark', [-1.45, 0.32, 0], [1.45, 0.3, 0.05], 0.36, 0.32, 8, { shade: 50 });
  // The sawn ends, pale and a hair proud of the bark.
  m.beam('WoodLight', [-1.47, 0.32, 0], [-1.43, 0.32, 0], 0.33, 0.33, 8, { shade: 'flat' });
  m.beam('WoodLight', [1.43, 0.3, 0.05], [1.47, 0.3, 0.05], 0.29, 0.29, 8, { shade: 'flat' });
  m.blob('Moss', [-0.4, 0.62, 0.02], [0.75, 0.12, 0.28], { lump: 0.18, detail: 1, shade: 'flat' });
  m.beam('Bark', [0.6, 0.5, 0.12], [0.95, 1.05, 0.55], 0.1, 0.05, 5);
  m.blob('Grass', [0.3, 0.05, 0.42], [0.35, 0.18, 0.2], { lump: 0.2, detail: 0, shade: 'flat' });
  return m;
}

function bramble() {
  const m = new Model('bush-bramble', { seed: 17 });
  for (const [x, z, s] of [[0, 0, 0.7], [0.55, 0.25, 0.5], [-0.5, 0.2, 0.52], [0.1, -0.5, 0.5]]) m.blob('LeafOakDeep', [x, s * 0.75, z], [s, s * 0.8, s], { lump: 0.16 });
  for (const [x, z, s] of [[0, 0, 0.7], [0.55, 0.25, 0.5], [-0.5, 0.2, 0.52]])
    for (const p of onSphere(m, [x, s * 0.75, z], s * 0.98, 5, -0.3)) m.blob('FlowerViolet', p, [0.06, 0.06, 0.06], { detail: 0, lump: 0 });
  return m;
}

function herbPatch() {
  const m = new Model('herb-patch', { seed: 23 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + m.rand() * 0.4, r = 0.18 + m.rand() * 0.18, x = Math.sin(a) * r, z = Math.cos(a) * r;
    for (let k = 0; k < 4; k++) {
      const b = (k / 4) * TAU + m.rand();
      m.blob('Herb', [x + Math.sin(b) * 0.08, 0.1, z + Math.cos(b) * 0.08], [0.06, 0.12, 0.14], { detail: 0, lump: 0, rot: [-35, b / 0.01745, 0], shade: 'flat' });
    }
    if (i % 2 === 0) {
      m.beam('Herb', [x, 0.05, z], [x * 1.1, 0.42, z * 1.1], 0.018, 0.012, 4);
      m.blob(i % 4 === 0 ? 'FlowerYellow' : 'FlowerViolet', [x * 1.1, 0.45, z * 1.1], [0.07, 0.05, 0.07], { detail: 0, lump: 0, shade: 'flat' });
    }
  }
  return m;
}

function mushrooms() {
  const m = new Model('mushroom-cluster', { seed: 41 });
  for (const [x, z, h, r] of [[0, 0, 0.34, 0.22], [0.22, 0.14, 0.22, 0.15], [-0.2, 0.12, 0.18, 0.12], [0.05, -0.22, 0.14, 0.1]]) {
    m.lathe('MushroomStem', [x, 0, z], [[0, 0], [r * 0.42, 0], [r * 0.32, h * 0.6], [r * 0.3, h], [0, h]], 7, { shade: 50 });
    m.lathe('MushroomCap', [x, h * 0.92, z], [[0, 0], [r, 0], [r * 1.02, r * 0.25], [r * 0.75, r * 0.62], [0, r * 0.78]], 8, { shade: 60 });
    for (const p of onSphere(m, [x, h * 0.92 + r * 0.15, z], r * 0.66, 3, 0.35)) m.blob('MushroomStem', p, [r * 0.16, r * 0.07, r * 0.16], { detail: 0, lump: 0, shade: 'flat' });
  }
  return m;
}

function reeds() {
  const m = new Model('reed-clump', { seed: 13 });
  for (let i = 0; i < 13; i++) {
    const a = m.rand() * TAU, r = m.rand() * 0.35, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.9 + m.rand() * 0.7;
    const tip = [x + Math.sin(a) * 0.25, h, z + Math.cos(a) * 0.25];
    m.beam('Reed', [x, -0.05, z], tip, 0.03, 0.006, 3);
    if (i % 4 === 0) m.beam('Cattail', [tip[0] * 0.95, h * 0.78, tip[2] * 0.95], [tip[0] * 0.98, h * 0.95, tip[2] * 0.98], 0.045, 0.045, 6, { shade: 50 });
  }
  return m;
}

function boulder() {
  const m = new Model('boulder-granite', { seed: 3 });
  // Each stone's centre sits low enough that its flattened underside is below the ground.
  m.rock('Stone', [0, 0.2, 0], [1.25, 1.15, 1.05], { detail: 1, jag: 0.12, rot: [0, 20, 0] });
  m.rock('StoneDark', [0.95, 0.06, 0.55], [0.5, 0.42, 0.45], { jag: 0.18 });
  m.rock('Stone', [-0.85, 0.04, 0.6], [0.32, 0.28, 0.3], { jag: 0.2 });
  m.blob('Moss', [-0.2, 1.22, -0.15], [0.55, 0.1, 0.42], { lump: 0.2, detail: 1, shade: 'flat' });
  return m;
}

function rocks() {
  const m = new Model('rock-cluster', { seed: 9 });
  m.rock('Stone', [0, 0.07, 0], [0.45, 0.45, 0.4], { jag: 0.18 });
  m.rock('StoneDark', [0.38, 0.02, 0.22], [0.24, 0.24, 0.22], { jag: 0.2 });
  m.rock('Stone', [-0.3, 0.01, 0.25], [0.2, 0.19, 0.18], { jag: 0.2 });
  return m;
}

function quarryOutcrop() {
  const m = new Model('quarry-outcrop', { seed: 19 });
  // Bedded sandstone worked in steps. Each bench is a squared block on a darker bedding plane, its faces split along
  // the joints.
  const benches = [[0, 0, -0.3, 2.9, 0.85, 1.95, 4], [-0.15, 0.85, -0.65, 2.3, 0.7, 1.3, -3], [-0.4, 1.55, -0.85, 1.4, 0.55, 0.85, 6]];
  for (const [x, y, z, w, h, d, turn] of benches) {
    m.chamfer('SandstoneDeep', [x, y + 0.04, z], [w * 1.02, 0.08, d * 1.02], 0.02, { rot: [0, turn, 0] });
    m.chamfer('Sandstone', [x - w * 0.24, y + h / 2 + 0.04, z], [w * 0.5 - 0.03, h - 0.08, d], 0.05, { rot: [0, turn, 0] });
    m.chamfer('Sandstone', [x + w * 0.26, y + h / 2 + 0.06, z + 0.03], [w * 0.48 - 0.03, h - 0.04, d * 0.96], 0.05, { rot: [0, turn + 2, 0] });
  }
  m.rock('SandstoneDeep', [1.25, 1.0, -0.75], [0.5, 0.4, 0.5], { jag: 0.15 });
  m.blob('Grass', [-0.55, 2.12, -0.9], [0.5, 0.08, 0.32], { lump: 0.2, detail: 1, shade: 'flat' });
  // A block cut free and ready to carry, a wedge still in its split, and the chips around it.
  m.chamfer('Sandstone', [0.8, 0.25, 0.9], [0.72, 0.5, 0.5], 0.04, { rot: [0, -18, 0] });
  m.box('Iron', [0.8, 0.53, 0.9], [0.05, 0.12, 0.16], { rot: [0, -18, 0] });
  for (let i = 0; i < 8; i++) m.rock(i % 2 ? 'Sandstone' : 'SandstoneDeep', [-1.3 + m.rand() * 1.7, 0.05, 0.55 + m.rand() * 0.6], [0.14, 0.09, 0.12], { jag: 0.25 });
  return m;
}

function oreVein(id, seed, rockMat, oreMat, crystal) {
  const m = new Model(id, { seed });
  m.rock(rockMat, [0, 0.12, 0], [1.0, 1.0, 0.9], { detail: 1, jag: 0.14 });
  m.rock(rockMat, [0.75, 0.03, 0.45], [0.45, 0.42, 0.4], { jag: 0.18 });
  const spots = [[0.35, 0.95, 0.35, 20, 30], [-0.45, 0.8, 0.45, -25, 10], [0.6, 0.55, -0.35, 30, -40], [-0.3, 1.05, -0.3, -15, -20], [0.05, 0.7, 0.75, 5, 50]];
  for (const [x, y, z, rx, rz] of spots) {
    if (crystal) {
      // Hexagonal crystals with pointed ends, in twos and threes.
      for (let k = 0; k < 2; k++) {
        const h = 0.38 + m.rand() * 0.22, r = 0.08 + m.rand() * 0.04;
        m.lathe(oreMat, [x + k * 0.1, y - 0.1, z], [[0, -0.1], [r, -0.1], [r, h], [0, h + r * 1.6]], 6, { shade: 'flat', rot: [rx + k * 12, m.rand() * 60, rz - k * 15] });
      }
    } else {
      // Rusty iron stone breaking out of the rock in knuckles.
      m.rock(oreMat, [x * 1.05, y, z * 1.05], [0.3, 0.2, 0.26], { jag: 0.2, sink: 1, rot: [rx, m.rand() * 90, rz] });
      m.rock('Iron', [x * 1.12, y + 0.12, z * 1.12], [0.12, 0.08, 0.1], { jag: 0.2, sink: 1 });
    }
  }
  return m;
}

function driftwood() {
  const m = new Model('driftwood', { seed: 27 });
  m.beam('Driftwood', [-1.2, 0.18, -0.1], [0.4, 0.22, 0.12], 0.2, 0.16, 6, { shade: 45 });
  m.beam('Driftwood', [0.4, 0.22, 0.12], [1.25, 0.15, 0.4], 0.16, 0.08, 6, { shade: 45 });
  m.beam('Driftwood', [0.0, 0.25, 0.05], [0.35, 0.65, -0.35], 0.08, 0.04, 5);
  m.beam('Driftwood', [-1.0, 0.2, -0.05], [-1.35, 0.32, -0.45], 0.1, 0.04, 5);
  m.beam('Driftwood', [-0.4, 0.07, 0.45], [0.5, 0.06, 0.7], 0.07, 0.06, 5);
  return m;
}

function wheatPlot() {
  const m = new Model('crop-wheat', { seed: 37 });
  m.hexSlab('Soil', [0, -0.06, 0], HEX.outer * 0.97, 0.14);
  // Ears stand in tufts on the tiles' seven points and between them.
  const spots = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.34, Math.cos((i / 6) * TAU) * 0.34]), ...Array.from({ length: 6 }, (_, i) => [Math.sin(((i + 0.5) / 6) * TAU) * 0.55, Math.cos(((i + 0.5) / 6) * TAU) * 0.55])];
  for (const [x, z] of spots)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + m.rand(), h = 0.72 + m.rand() * 0.16, tip = [x + Math.sin(a) * 0.08, h, z + Math.cos(a) * 0.08];
      m.beam('WheatStem', [x, 0.08, z], tip, 0.014, 0.01, 3);
      m.blob('Wheat', [tip[0], h + 0.07, tip[2]], [0.035, 0.1, 0.035], { detail: 0, lump: 0, shade: 'flat' });
    }
  return m;
}

export const NATURE = [
  { id: 'oak-vale', category: 'nature', title: 'Vale oak', use: 'Felled for logs and planks; the woods around Rillford.', footprint: TREE, make: () => oak('oak-vale', 11, 1) },
  { id: 'oak-vale-young', category: 'nature', title: 'Young oak', use: 'A regrowing oak, between sapling and felling size.', footprint: TREE, make: () => oak('oak-vale-young', 12, 0.6) },
  { id: 'pine-deepwood', category: 'nature', title: 'Deepwood pine', use: 'The tall conifers of Deepwood; resinous logs.', footprint: TREE, make: () => pine('pine-deepwood', 21, 1) },
  { id: 'pine-deepwood-young', category: 'nature', title: 'Young pine', use: 'A regrowing pine.', footprint: TREE, make: () => pine('pine-deepwood-young', 22, 0.6) },
  { id: 'birch-strand', category: 'nature', title: 'Strand birch', use: 'Pale twin-stemmed birches at the woodland edge; light timber and bark.', footprint: TREE, make: () => birch('birch-strand', 15) },
  { id: 'apple-tree', category: 'nature', title: 'Orchard apple', use: 'Apples to pick; the orchard by Rillford.', footprint: TREE, make: appleTree },
  { id: 'stump-oak', category: 'nature', title: 'Oak stump', use: 'What a felled tree leaves until it regrows.', footprint: TREE, make: stump },
  { id: 'log-fallen', category: 'nature', title: 'Fallen log', use: 'Deadfall to split for firewood.', footprint: footprint({ hitbox: [[-1, 0], [0, 0], [1, 0]] }), make: fallenLog },
  { id: 'bush-bramble', category: 'nature', title: 'Bramble', use: 'Berries to forage.', footprint: FORAGE, make: bramble },
  { id: 'herb-patch', category: 'nature', title: 'Wild herbs', use: 'Herbs for cooking and poultices.', footprint: FORAGE, make: herbPatch },
  { id: 'mushroom-cluster', category: 'nature', title: 'Mushrooms', use: 'Forage for trail stew.', footprint: FORAGE, make: mushrooms },
  { id: 'reed-clump', category: 'nature', title: 'Reeds', use: 'Reeds and rushes along the channels; thatch and baskets.', footprint: FORAGE, make: reeds },
  { id: 'boulder-granite', category: 'nature', title: 'Granite boulder', use: 'Broken for stone.', footprint: footprint({ hitbox: [[0, 0], [1, 0], [-1, 0]] }), make: boulder },
  { id: 'rock-cluster', category: 'nature', title: 'Loose rocks', use: 'A few stones to pick up.', footprint: FORAGE, make: rocks },
  { id: 'quarry-outcrop', category: 'nature', title: 'Quarry face', use: 'Worked sandstone for building blocks; the quarry above the ford.', footprint: OUTCROP, make: quarryOutcrop },
  { id: 'ore-copper', category: 'nature', title: 'Copper seam', use: 'Copper ore.', footprint: ROCK, make: () => oreVein('ore-copper', 47, 'Stone', 'Verdigris', true) },
  { id: 'ore-iron', category: 'nature', title: 'Iron seam', use: 'Iron ore.', footprint: ROCK, make: () => oreVein('ore-iron', 53, 'StoneDark', 'Rust', false) },
  { id: 'driftwood', category: 'nature', title: 'Driftwood', use: 'Salvage on the Grey Strand.', footprint: FORAGE, make: driftwood },
  { id: 'crop-wheat', category: 'nature', title: 'Wheat plot', use: 'One tile of ripe wheat for the mill.', footprint: FORAGE, make: wheatPlot },
];

