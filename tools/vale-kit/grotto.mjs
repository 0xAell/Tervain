// The wellspring grotto: the dark water under Rillford that feeds the Accord's wells, lit by glowing caps. Its mood comes
// from a gaussian-splat cavern scene shared by the three.js account (see docs/art/vale-3d-kit.md); the models are this
// kit's own, in its chunky cel-shaded manner: the glow is in the materials, not in the geometry.
import { Model, TAU, footprint, hexDisk } from './kit.mjs';
import { hullSurface } from './village.mjs';

const ONE = footprint({ hitbox: [[0, 0]] });
const SEVEN = footprint({ hitbox: hexDisk(1) });
const FLOAT = footprint({ hitbox: [], walkable: [[0, 0]], perimeter: [] });

/**
 * A glowcap: a curving stem, a domed cap, and a lit underside striped by its gills. `lean` tilts the stem's top away from
 * its foot, in metres per metre of height.
 */
function glowcap(m, [x, y, z], { height, radius, top = 'CapNight', under = 'GlowCyan', stem = 'StemPale', lean = [0, 0], dome = 0.3, gills = 18, spots = true }) {
  const tip = [x + lean[0] * height, y + height, z + lean[1] * height];
  const bend = [x + lean[0] * height * 0.3 - lean[1] * 0.12 * height, y + height * 0.5, z + lean[1] * height * 0.3 + lean[0] * 0.12 * height];
  const r0 = Math.max(0.035, radius * 0.12);
  m.beam(stem, [x, y - 0.05, z], bend, r0 * 1.3, r0, 7, { shade: 45 });
  m.beam(stem, bend, [tip[0], tip[1] - radius * 0.1, tip[2]], r0, r0 * 0.8, 7, { shade: 45 });
  m.blob(stem, [x, y + r0 * 0.6, z], [r0 * 2, r0 * 1.3, r0 * 2], { detail: 1, lump: 0.1 });
  const tilt = [-lean[1] * 40, 0, lean[0] * 40], seat = [tip[0], tip[1] - radius * 0.08, tip[2]];
  m.lathe(top, seat, [[radius, 0], [radius * 0.98, radius * 0.07], [radius * 0.8, radius * dome * 0.62], [radius * 0.45, radius * dome * 0.94], [0, radius * dome]], 16, { shade: 40, rot: tilt });
  m.lathe(under, seat, [[r0 * 0.9, -radius * 0.14], [radius * 0.96, -0.004], [radius * 0.96, 0]], 16, { shade: 'flat', rot: tilt });
  // Gills: darker ribs across the lit underside, read as the stripes of a lamp shade.
  const turn = (v) => {
    const [ax, , az] = tilt.map((d) => (d * Math.PI) / 180);
    const [vx, vy, vz] = v;
    const y1 = vy * Math.cos(ax) - vz * Math.sin(ax), z1 = vy * Math.sin(ax) + vz * Math.cos(ax);
    const x2 = vx * Math.cos(az) - y1 * Math.sin(az), y2 = vx * Math.sin(az) + y1 * Math.cos(az);
    return [seat[0] + x2, seat[1] + y2, seat[2] + z1];
  };
  for (let i = 0; i < gills; i++) {
    const a = (i / gills) * TAU, c = Math.cos(a), s = Math.sin(a);
    m.beam(top, turn([c * r0 * 1.4, -radius * 0.135, s * r0 * 1.4]), turn([c * radius * 0.9, -radius * 0.02, s * radius * 0.9]), radius * 0.018, radius * 0.012, 3, { shade: 'flat' });
  }
  if (spots)
    for (let i = 0; i < 7; i++) {
      const a = m.rand() * TAU, f = 0.25 + m.rand() * 0.6, h = radius * dome * (1 - f * f * 0.85);
      m.blob(under, turn([Math.cos(a) * f * radius, h + 0.005, Math.sin(a) * f * radius]), [radius * 0.07, radius * 0.025, radius * 0.07], { detail: 0, lump: 0, shade: 'flat' });
    }
}

/** A low mound of cave rock, mossed over, with a few glowing specks. */
function mossBed(m, [x, y, z], size) {
  m.rock('CaveStone', [x, y - size * 0.12, z], [size, size * 0.45, size * 0.85], { jag: 0.18 });
  m.blob('CaveMoss', [x - size * 0.1, y + size * 0.2, z], [size * 0.8, size * 0.16, size * 0.65], { detail: 1, lump: 0.22, shade: 'flat' });
  for (let i = 0; i < 4; i++) m.blob('GlowCyan', [x + (m.rand() - 0.5) * size, y + size * 0.3, z + (m.rand() - 0.5) * size * 0.8], [0.025, 0.025, 0.025], { detail: 0, lump: 0, shade: 'flat' });
}

function giantGlowcap() {
  const m = new Model('glowcap-giant', { seed: 501 });
  mossBed(m, [0, 0, 0], 0.7);
  glowcap(m, [0, 0.1, 0], { height: 3.7, radius: 1.55, lean: [0.08, -0.05], dome: 0.3, gills: 26 });
  glowcap(m, [0.55, 0.05, 0.4], { height: 0.65, radius: 0.24, gills: 9 });
  glowcap(m, [-0.45, 0.05, 0.3], { height: 0.42, radius: 0.17, gills: 8, spots: false });
  return m;
}

function glowcapCluster() {
  const m = new Model('glowcap-cluster', { seed: 503 });
  mossBed(m, [0, 0, 0], 0.65);
  glowcap(m, [0, 0.05, -0.1], { height: 1.75, radius: 0.52, lean: [-0.06, 0.02], gills: 14 });
  glowcap(m, [0.38, 0.05, 0.2], { height: 1.1, radius: 0.38, lean: [0.1, 0.05], gills: 12 });
  glowcap(m, [-0.4, 0.03, 0.28], { height: 0.72, radius: 0.27, top: 'CapViolet', under: 'GlowViolet', gills: 10 });
  glowcap(m, [0.12, 0.02, 0.48], { height: 0.42, radius: 0.18, gills: 8, spots: false });
  return m;
}

function violetGlowcap() {
  const m = new Model('glowcap-violet', { seed: 507 });
  mossBed(m, [0, 0, 0], 0.45);
  glowcap(m, [0, 0.05, 0], { height: 2.8, radius: 0.58, top: 'CapViolet', under: 'GlowViolet', lean: [0.05, 0.04], dome: 0.62, gills: 14 });
  glowcap(m, [0.3, 0.03, 0.22], { height: 0.9, radius: 0.24, top: 'CapViolet', under: 'GlowViolet', dome: 0.55, gills: 8 });
  return m;
}

function amberCluster() {
  const m = new Model('ambercap-cluster', { seed: 509 });
  mossBed(m, [0, 0, 0], 0.55);
  glowcap(m, [0, 0.05, 0], { height: 2.1, radius: 0.62, top: 'CapAmber', under: 'GlowAmber', lean: [-0.08, 0.03], dome: 0.16, gills: 16 });
  glowcap(m, [0.35, 0.04, 0.25], { height: 1.35, radius: 0.44, top: 'CapAmber', under: 'GlowAmber', lean: [0.09, 0.02], dome: 0.18, gills: 12 });
  glowcap(m, [-0.32, 0.03, 0.3], { height: 0.8, radius: 0.3, top: 'CapAmber', under: 'GlowAmber', dome: 0.2, gills: 10, spots: false });
  return m;
}

/** A cap that floats flat on still water, its gills turned up and glowing. */
function pad(m, [x, z], r, top, glow) {
  m.lathe(top, [x, -0.02, z], [[0, 0], [r * 0.92, 0], [r, 0.035], [r * 0.93, 0.07], [r * 0.3, 0.085], [0, 0.09]], 14, { shade: 40 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (x + z);
    m.beam(glow, [x + Math.cos(a) * r * 0.22, 0.072, z + Math.sin(a) * r * 0.22], [x + Math.cos(a) * r * 0.84, 0.055, z + Math.sin(a) * r * 0.84], r * 0.035, r * 0.025, 3, { shade: 'flat' });
  }
  m.lathe(glow, [x, 0.06, z], [[r * 0.16, 0], [r * 0.14, 0.035], [0, 0.045]], 8, { shade: 'flat' });
}

function floatingPads() {
  const m = new Model('lilycap-pads', { seed: 511 });
  pad(m, [0, 0], 0.5, 'CapAmber', 'GlowAmber');
  pad(m, [0.62, 0.38], 0.34, 'CapViolet', 'GlowViolet');
  pad(m, [-0.5, 0.42], 0.28, 'CapNight', 'GlowCyan');
  pad(m, [0.2, -0.55], 0.22, 'CapNight', 'GlowCyan');
  return m;
}

function caveRock() {
  const m = new Model('cave-rock-mossy', { seed: 513 });
  m.rock('CaveStone', [0, 0.25, 0], [1.35, 1.25, 1.05], { detail: 1, jag: 0.16 });
  m.rock('CaveStone', [1.0, 0.05, 0.55], [0.6, 0.55, 0.5], { jag: 0.2 });
  m.rock('CaveStone', [-0.95, 0.02, 0.5], [0.42, 0.4, 0.38], { jag: 0.2 });
  m.blob('CaveMoss', [-0.15, 1.38, -0.05], [1.0, 0.18, 0.75], { detail: 1, lump: 0.25, shade: 'flat' });
  m.blob('CaveMoss', [0.95, 0.52, 0.55], [0.48, 0.12, 0.4], { detail: 1, lump: 0.2, shade: 'flat' });
  for (let i = 0; i < 10; i++) {
    const a = m.rand() * TAU, r = 0.3 + m.rand() * 0.7;
    m.blob('GlowCyan', [Math.sin(a) * r, 1.42 + m.rand() * 0.08, Math.cos(a) * r * 0.75], [0.03, 0.03, 0.03], { detail: 0, lump: 0, shade: 'flat' });
  }
  glowcap(m, [-0.35, 1.38, 0.35], { height: 0.55, radius: 0.22, gills: 8 });
  glowcap(m, [0.85, 0.5, 0.75], { height: 0.38, radius: 0.15, top: 'CapViolet', under: 'GlowViolet', gills: 7, spots: false });
  return m;
}

function lanternSkiff() {
  const m = new Model('skiff-lantern', { seed: 515 });
  // A flat-bottomed punt for the grotto's water: it floats with its gunwale a hand above the surface.
  const hull = new Model('_skiff', { seed: 3 });
  const P = hullSurface(hull, { L: 2.7, beam: 0.62, depth: 0.42, hole: null, strakes: 4, steps: 12 });
  for (const v of [-1, 1]) for (let i = 0; i < 8; i++) hull.beam('WoodDark', P(i / 8, v), P((i + 1) / 8, v), 0.035, 0.035, 4);
  for (const x of [-0.55, 0.45]) hull.box('WoodLight', [x, -0.12, 0], [0.2, 0.04, 1.05]);
  hull.box('Wood', [0, -0.34, 0], [2.2, 0.03, 0.5]);
  // The hull is built at its gunwale; lift it so the gunwale rides 0.2 m above the water line.
  for (const [name, part] of hull.parts) {
    m.parts.set(name, m.parts.get(name) ?? { pos: [], nrm: [], idx: [] });
    const into = m.parts.get(name), base = into.pos.length / 3;
    for (let i = 0; i < part.pos.length; i += 3) into.pos.push(part.pos[i], part.pos[i + 1] + 0.2, part.pos[i + 2]);
    into.nrm.push(...part.nrm);
    for (const i of part.idx) into.idx.push(base + i);
  }
  // A lantern on a crook at the bow, and the punting pole laid along the thwarts.
  m.beam('WoodDark', [1.1, -0.1, 0], [1.25, 1.45, 0], 0.035, 0.03, 6);
  m.beam('WoodDark', [1.25, 1.45, 0], [1.6, 1.52, 0], 0.025, 0.025, 5);
  m.beam('Iron', [1.58, 1.5, 0], [1.58, 1.36, 0], 0.01, 0.01, 4);
  const c = [1.58, 1.12, 0];
  m.lathe('Gold', [c[0], c[1] + 0.2, c[2]], [[0.16, 0], [0.05, 0.12], [0, 0.16]], 4, { shade: 'flat', rot: [0, 45, 0] });
  m.box('Gold', [c[0], c[1] - 0.06, c[2]], [0.22, 0.04, 0.22]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box('Gold', [c[0] + sx * 0.095, c[1] + 0.07, c[2] + sz * 0.095], [0.025, 0.26, 0.025]);
  m.box('GlowAmber', [c[0], c[1] + 0.07, c[2]], [0.17, 0.23, 0.17]);
  m.beam('Wood', [-1.5, 0.12, -0.2], [1.3, 0.1, -0.24], 0.022, 0.022, 5);
  return m;
}

function groveSpirit() {
  const m = new Model('grove-spirit', { seed: 517 });
  // A small spirit of the living land: a soft glowing body, a round head, two dark eyes and a leaf on top.
  m.lathe('SpiritGlow', [0, 0, 0], [[0, 0], [0.1, 0], [0.13, 0.05], [0.125, 0.14], [0.09, 0.21], [0.05, 0.24], [0, 0.25]], 10, { shade: 'smooth' });
  m.blob('SpiritGlow', [0, 0.35, 0], [0.15, 0.14, 0.14], { detail: 2, lump: 0.02 });
  for (const s of [-1, 1]) {
    m.blob('BirchMark', [s * 0.055, 0.36, 0.125], [0.022, 0.03, 0.012], { detail: 0, lump: 0, shade: 'flat' });
    m.blob('SpiritGlow', [s * 0.13, 0.15, 0.02], [0.035, 0.06, 0.035], { detail: 0, lump: 0, rot: [0, 0, s * 30] });
  }
  m.beam('Herb', [0, 0.47, 0], [0.02, 0.54, 0], 0.008, 0.006, 4);
  m.blob('LeafBirch', [0.055, 0.56, 0], [0.06, 0.018, 0.035], { detail: 0, lump: 0, shade: 'flat', rot: [0, 0, 20] });
  return m;
}

function glowfinNewt() {
  const m = new Model('glowfin-newt', { seed: 519 });
  // A cave newt the length of an arm, swimming: wide head, feathery glowing gills, a fin of light down its back.
  const spine = [[0.55, 0, 0], [0.3, 0, 0.04], [0.05, 0, 0.0], [-0.22, 0, -0.06], [-0.5, 0, -0.04], [-0.78, 0, 0.05]];
  const girth = [[0.16, 0.09, 0.19], [0.16, 0.11, 0.16], [0.14, 0.11, 0.14], [0.12, 0.09, 0.11], [0.09, 0.065, 0.07], [0.06, 0.04, 0.035]];
  spine.forEach((p, i) => m.blob('NewtBlue', p, girth[i], { detail: 1, lump: 0.04 }));
  m.extrude('GlowViolet', [[0.15, 0.08], [-0.25, 0.16], [-0.6, 0.12], [-0.95, 0.05], [-0.9, 0.0], [-0.5, 0.04], [0.05, 0.06]], 0.02, { at: [0, 0.03, 0] });
  m.extrude('GlowViolet', [[-0.55, -0.02], [-0.95, -0.06], [-0.9, -0.1], [-0.5, -0.06]], 0.02, { at: [0, 0, 0] });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) m.beam('GlowViolet', [0.42, 0.02, s * 0.15], [0.3 - k * 0.05, 0.12 + k * 0.05 - 0.05, s * (0.32 + k * 0.03)], 0.022, 0.006, 4);
    m.blob('BirchMark', [0.62, 0.05, s * 0.11], [0.025, 0.025, 0.02], { detail: 0, lump: 0, shade: 'flat' });
    for (const x of [0.28, -0.25]) m.beam('NewtBlue', [x, -0.03, s * 0.1], [x - 0.12, -0.1, s * 0.22], 0.03, 0.018, 5);
  }
  for (let i = 0; i < 5; i++) m.blob('GlowViolet', [0.3 - i * 0.22, 0.1 - i * 0.012, spine[Math.min(i + 1, 5)][2]], [0.025, 0.02, 0.025], { detail: 0, lump: 0, shade: 'flat' });
  return m;
}

function wellkeeper() {
  const m = new Model('wellkeeper', { seed: 521 });
  // What lives under the wells: a great round swimmer breaking the surface, one amber eye open, a crest of violet spines,
  // its hide freckled with light.
  m.blob('LurkerBlue', [0, 0.2, 0], [1.25, 1.0, 1.15], { detail: 2, lump: 0.05 });
  for (let i = 0; i < 16; i++) {
    const a = m.rand() * TAU, u = 0.2 + m.rand() * 0.65, s = Math.sqrt(1 - u * u);
    m.blob('GlowCyan', [Math.cos(a) * s * 1.24, 0.2 + u * 0.99, Math.sin(a) * s * 1.14], [0.045, 0.045, 0.045], { detail: 0, lump: 0, shade: 'flat' });
  }
  // The eye toward the front, wide and glowing, with a dark slit.
  m.blob('LurkerBlue', [0.45, 0.72, 0.86], [0.36, 0.3, 0.2], { detail: 1, lump: 0.02 });
  m.blob('GlowAmber', [0.47, 0.73, 0.99], [0.26, 0.22, 0.1], { detail: 1, lump: 0 });
  m.blob('Coal', [0.48, 0.73, 1.07], [0.05, 0.15, 0.03], { detail: 0, lump: 0, shade: 'flat' });
  m.blob('Coal', [-0.2, 0.18, 1.12], [0.55, 0.035, 0.06], { detail: 0, lump: 0, shade: 'flat', rot: [0, -10, 4] });
  // A crest of spines from the brow over the back, and frills behind the eye on both sides.
  for (let i = 0; i < 8; i++) {
    const phi = (0.3 + (i / 7) * 0.62) * Math.PI, n = [0, Math.sin(phi), Math.cos(phi)];
    const base = [-0.05, 0.2 + n[1] * 0.98, n[2] * 1.1], len = 0.55 - Math.abs(i - 3) * 0.05;
    m.beam('GlowViolet', base, [base[0], base[1] + n[1] * len + 0.12, base[2] + n[2] * len - 0.18], 0.085, 0.006, 4);
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const base = [s * (1.0 - k * 0.08), 0.6 - k * 0.14, 0.1 - k * 0.22];
      m.beam('GlowViolet', base, [base[0] + s * 0.5, base[1] + 0.22 - k * 0.08, base[2] - 0.3], 0.06, 0.005, 4);
    }
  m.beam('LurkerBlue', [-0.95, -0.02, 0.55], [-1.5, -0.04, 0.95], 0.15, 0.03, 5);
  // Where it breaks the water: broken foam about it and a few drops in the air.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + m.rand() * 0.3, r = 1.22 + m.rand() * 0.22;
    m.blob('Foam', [Math.cos(a) * r, 0.01, Math.sin(a) * r * 0.95], [0.13 + m.rand() * 0.08, 0.025, 0.07], { detail: 0, lump: 0.2, shade: 'flat', rot: [0, -(a * 180) / Math.PI, 0] });
  }
  for (let i = 0; i < 7; i++) m.blob('Foam', [Math.cos(i * 0.9) * 1.42, 0.28 + (i % 3) * 0.17, Math.sin(i * 0.9) * 1.32], [0.04, 0.04, 0.04], { detail: 0, lump: 0, shade: 'flat' });
  return m;
}

function glowMotes() {
  const m = new Model('glow-motes', { seed: 523 });
  // Spores of light drifting over the water, between knee and head height; an engine can bob them gently.
  for (let i = 0; i < 22; i++) {
    const a = m.rand() * TAU, r = Math.sqrt(m.rand()) * 1.1, s = 0.018 + m.rand() * 0.03;
    m.blob(i % 5 === 0 ? 'GlowViolet' : i % 7 === 0 ? 'GlowAmber' : 'GlowCyan', [Math.cos(a) * r, 0.5 + m.rand() * 1.7, Math.sin(a) * r], [s, s, s], { detail: 0, lump: 0, shade: 'flat' });
  }
  return m;
}

export const GROTTO = [
  { id: 'glowcap-giant', category: 'grotto', title: 'Giant glowcap', use: 'The grotto’s great lamp: a cap the width of a cart, lit from beneath.', footprint: ONE, make: giantGlowcap },
  { id: 'glowcap-cluster', category: 'grotto', title: 'Glowcaps', use: 'A clump of glowing caps to light a bank or a ledge.', footprint: ONE, make: glowcapCluster },
  { id: 'glowcap-violet', category: 'grotto', title: 'Violet glowcap', use: 'A tall bell-capped glowcap in violet.', footprint: ONE, make: violetGlowcap },
  { id: 'ambercap-cluster', category: 'grotto', title: 'Ambercaps', use: 'Flat amber caps, the grotto’s warm light; forage for the brave.', footprint: ONE, make: amberCluster },
  { id: 'lilycap-pads', category: 'grotto', title: 'Floating capdisks', use: 'Caps that float on still water, gills up and glowing; they sit at the water line.', footprint: FLOAT, waterline: true, make: floatingPads },
  { id: 'cave-rock-mossy', category: 'grotto', title: 'Mossy cave rock', use: 'Wet cave rock under moss and glowing specks; walls and banks of the grotto.', footprint: SEVEN, make: caveRock },
  { id: 'skiff-lantern', category: 'grotto', title: 'Lantern skiff', use: 'A punt with a lantern on a crook, for the underground water; it floats with its keel below the surface.', footprint: footprint({ hitbox: [], walkable: [[-1, 0], [0, 0], [1, 0]] }), waterline: true, make: lanternSkiff },
  { id: 'grove-spirit', category: 'grotto', title: 'Grove spirit', use: 'A small spirit of the living land that rides with the wanderer and lights the way.', footprint: FLOAT, make: groveSpirit },
  { id: 'glowfin-newt', category: 'grotto', title: 'Glowfin newt', use: 'A cave newt that swims under the boat; place it below the water line.', footprint: ONE, waterline: true, make: glowfinNewt },
  { id: 'glow-motes', category: 'grotto', title: 'Glow motes', use: 'Spores of light drifting in the air of the grotto; they float, so the footprint holds nothing.', footprint: FLOAT, hover: true, make: glowMotes },
  { id: 'wellkeeper', category: 'grotto', title: 'The wellkeeper', use: 'Something down there: the great swimmer of the wellspring, surfacing.', footprint: SEVEN, waterline: true, make: wellkeeper },
];
