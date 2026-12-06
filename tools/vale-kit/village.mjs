// Rillford and the road: houses, the mill, the well, the Dry Bell, the sluice and the ford's bridge, the marks of the
// Hegemony and the Templars, the trader's wagon, and the paving the player lays down.
import * as THREE from 'three';
import { Model, TAU, footprint, hexDisk, hexCentre, hull, HEX } from './kit.mjs';

const ONE = footprint({ hitbox: [[0, 0]] });
const ROW = footprint({ hitbox: [[-1, 0], [0, 0], [1, 0]] });
const SEVEN = footprint({ hitbox: hexDisk(1) });

/** Tiles of a disk whose centres fall inside a rectangle centred on the origin: the blocking part of a building. */
function inRect(radius, halfX, halfZ) {
  return hexDisk(radius).filter(([q, r]) => { const [x, z] = hexCentre(q, r); return Math.abs(x) <= halfX && Math.abs(z) <= halfZ; });
}

/** An arch of points from angle 0 to pi. */
const arch = (rx, ry, n = 10, cx = 0, cy = 0) => Array.from({ length: n + 1 }, (_, i) => [cx - Math.cos((Math.PI * i) / n) * rx, cy + Math.sin((Math.PI * i) / n) * ry]);

/** A spoked cart wheel in the y-z plane, its hub at `at`. */
function wheel(m, at, radius, width = 0.09, spokes = 8) {
  m.add('WoodDark', new THREE.TorusGeometry(radius, width * 0.6, 4, 14), { at, rot: [0, 90, 0], scale: [1, 1, 1.3], shade: 'flat' });
  m.add('Wood', new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 2.2, 8), { at, rot: [0, 0, 90], shade: 50 });
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    m.beam('Wood', at, [at[0], at[1] + Math.sin(a) * radius * 0.95, at[2] + Math.cos(a) * radius * 0.95], 0.03, 0.025, 4);
  }
}

/** A window: dark panes in a frame, its shutters swung open against the wall. `face` is the wall's outward normal. */
function windowOn(m, [x, y, z], face, w = 0.62, h = 0.6) {
  const along = face === 'x' ? [0, 0, 1] : [1, 0, 0], out = face === 'x' ? Math.sign(x) : Math.sign(z);
  const p = (u, v, n) => [x + along[0] * u + (face === 'x' ? out * n : 0), y + v, z + along[2] * u + (face === 'z' ? out * n : 0)];
  const size = (u, v, n) => (face === 'x' ? [n, v, u] : [u, v, n]);
  m.box('Glass', p(0, 0, 0.02), size(w, h, 0.04));
  m.box('WoodDark', p(0, h / 2 + 0.05, 0.05), size(w + 0.2, 0.1, 0.1));
  m.box('WoodDark', p(0, -h / 2 - 0.05, 0.07), size(w + 0.24, 0.1, 0.14));
  m.box('WoodDark', p(0, 0, 0.05), size(0.05, h, 0.06));
  for (const s of [-1, 1]) {
    m.box('WoodDark', p((s * (w + 0.1)) / 2, 0, 0.05), size(0.08, h + 0.1, 0.08));
    m.box('Wood', p(s * (w / 2 + 0.1 + w / 4), 0, 0.06), size(w / 2, h + 0.04, 0.05));
  }
}

function cottage() {
  const m = new Model('cottage-rillford', { seed: 201 });
  const W = 4.6, D = 3.6, base = 0.55, wall = 2.3, top = base + wall, rise = 2.05;
  // A masonry footing with a cap course, then wattle-and-daub walls in a frame of dark oak.
  m.chamfer('Stone', [0, base / 2, 0], [W + 0.3, base, D + 0.3], 0.06);
  m.chamfer('StoneDark', [0, base - 0.02, 0], [W + 0.36, 0.07, D + 0.36], 0.02);
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1, x = -W / 2 + 0.3 + (i / 9) * (W - 0.6);
    m.box('StoneDark', [x, 0.18 + (i % 3) * 0.09, s * (D / 2 + 0.16)], [0.32, 0.05, 0.02]);
  }
  m.box('Plaster', [0, base + wall / 2, 0], [W, wall, D]);
  const post = (x, z) => m.box('WoodDark', [x, base + wall / 2, z], [0.17, wall, 0.17]);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) post(x, z);
  for (const z of [-D / 2, D / 2]) {
    for (const x of [-0.45, 0.9]) post(x, z);
    for (const y of [base + 0.07, top - 0.07]) m.box('WoodDark', [0, y, z], [W + 0.04, 0.14, 0.15]);
  }
  for (const x of [-W / 2, W / 2]) {
    post(x, 0);
    for (const y of [base + 0.07, top - 0.07]) m.box('WoodDark', [x, y, 0], [0.15, 0.14, D + 0.04]);
  }
  // Braces in the end panels.
  for (const s of [-1, 1]) {
    m.beam('WoodDark', [-W / 2 - 0.02, base + 0.15, s * (D / 2 - 0.15)], [-W / 2 - 0.02, top - 0.15, s * 0.12], 0.05, 0.05, 4);
    m.beam('WoodDark', [W / 2 + 0.02, base + 0.15, s * (D / 2 - 0.15)], [W / 2 + 0.02, top - 0.15, s * 0.12], 0.05, 0.05, 4);
  }
  // The gables, plastered, with a king post.
  for (const s of [-1, 1]) {
    m.extrude('Plaster', [[-D / 2, 0], [D / 2, 0], [0, rise]], 0.12, { at: [s * (W / 2 - 0.05), top, 0], rot: [0, 90, 0] });
    m.box('WoodDark', [s * W / 2, top + rise / 2 - 0.15, 0], [0.16, rise - 0.3, 0.15]);
    m.box('WoodDark', [s * W / 2, top + 0.06, 0], [0.16, 0.13, D]);
  }
  // Vertical cuts in the thick thatch leave a fitted opening for the masonry chimney.
  const halfLength = (W + 0.7) / 2, halfSpan = (D + 1.0) / 2;
  const roofRise = rise + 0.38, pitch = Math.atan2(roofRise, halfSpan), thickness = 0.34;
  const horizontalLip = thickness * Math.sin(pitch) / 2, verticalLip = thickness * Math.cos(pitch) / 2;
  const eaveCenter = top - 0.12 + thickness / 2;
  const eaveTop = [-halfSpan - horizontalLip, eaveCenter + verticalLip];
  const eaveBottom = [-halfSpan + horizontalLip, eaveCenter - verticalLip];
  const ridgeTop = [-horizontalLip, eaveCenter + roofRise + verticalLip];
  const ridgeBottom = [horizontalLip, eaveCenter + roofRise - verticalLip];
  const roofTop = (z) => ridgeTop[1] + (z - ridgeTop[0]) * Math.tan(pitch);
  const roofBottom = (z) => roofTop(z) - thickness / Math.cos(pitch);
  const roofPiece = (material, x0, x1, profile) => {
    m.extrude(material, profile.map(([z, y]) => [-z, y]),
      x1 - x0, { at: [(x0 + x1) / 2, 0, 0], rot: [0, 90, 0] });
  };
  const thatch = (x0, x1, profile) => roofPiece('Thatch', x0, x1, profile);
  const backSlope = [eaveTop, ridgeTop, ridgeBottom, eaveBottom];
  const ridgeRollRadius = 0.20;
  const flueX = W / 2 - 0.55, flueZ = -0.63, flueHalf = 0.38, opening = flueHalf + 0.026;
  const cutLow = flueZ - opening, cutHigh = flueZ + opening;
  thatch(-halfLength, halfLength, backSlope.map(([z, y]) => [-z, y]));
  thatch(-halfLength, flueX - opening, backSlope);
  thatch(flueX + opening, halfLength, backSlope);
  thatch(flueX - opening, flueX + opening,
    [eaveTop, [cutLow, roofTop(cutLow)], [cutLow, roofBottom(cutLow)], eaveBottom]);
  thatch(flueX - opening, flueX + opening,
    [[cutHigh, roofTop(cutHigh)], ridgeTop, ridgeBottom, [cutHigh, roofBottom(cutHigh)]]);
  // Four pieces of flashing lap the cut thatch and tuck against the masonry.
  const apron = opening + 0.075, joint = flueHalf - 0.008;
  const flashingHigh = Math.min(flueZ + apron, -ridgeRollRadius - 0.003);
  const flashing = (x0, x1, z0, z1) => roofPiece('StoneDark', x0, x1,
    [[z0, roofTop(z0) + 0.026], [z1, roofTop(z1) + 0.026],
      [z1, roofTop(z1) - 0.023], [z0, roofTop(z0) - 0.023]]);
  flashing(flueX - apron, flueX - joint, flueZ - apron, flashingHigh);
  flashing(flueX + joint, flueX + apron, flueZ - apron, flashingHigh);
  flashing(flueX - joint, flueX + joint, flueZ - apron, flueZ - joint);
  flashing(flueX - joint, flueX + joint, flueZ + joint, flashingHigh);
  m.beam('Thatch', [-(W + 0.7) / 2, top + rise + 0.22, 0], [(W + 0.7) / 2, top + rise + 0.22, 0], ridgeRollRadius, ridgeRollRadius, 6, { shade: 40 });
  m.beam('WoodDark', [-(W + 0.75) / 2, top + rise + 0.36, 0], [(W + 0.75) / 2, top + rise + 0.36, 0], 0.05, 0.05, 4);
  // The masonry hearth supports a stack with a recessed, open-looking flue.
  const flueTop = top + rise + 0.99, capY = flueTop - 0.09;
  m.chamfer('Cobble', [flueX, capY / 2, flueZ], [2 * flueHalf, capY, 2 * flueHalf], 0.025);
  for (const side of [-1, 1]) {
    m.box('StoneDark', [flueX + side * 0.33, capY, flueZ], [0.20, 0.18, 0.86]);
    m.box('StoneDark', [flueX, capY, flueZ + side * 0.33], [0.46, 0.18, 0.20]);
  }
  m.box('Coal', [flueX, capY + 0.005, flueZ], [0.48, 0.016, 0.48]);
  // A planked door up a step, iron hinges and a latch.
  const dx = -1.25, dz = D / 2;
  m.box('WoodLight', [dx, base + 0.93, dz + 0.04], [0.95, 1.86, 0.08]);
  for (let i = 0; i < 4; i++) m.box('Wood', [dx - 0.36 + i * 0.24, base + 0.93, dz + 0.085], [0.02, 1.86, 0.01]);
  for (const y of [base + 0.4, base + 1.45]) m.box('Iron', [dx - 0.15, y, dz + 0.1], [0.62, 0.06, 0.02]);
  m.box('Iron', [dx + 0.36, base + 0.95, dz + 0.11], [0.05, 0.14, 0.03]);
  for (const s of [-1, 1]) m.box('WoodDark', [dx + s * 0.55, base + 1.0, dz + 0.06], [0.14, 2.0, 0.14]);
  m.box('WoodDark', [dx, base + 1.98, dz + 0.06], [1.24, 0.16, 0.14]);
  m.chamfer('Stone', [dx, 0.24, dz + 0.45], [1.15, 0.48, 0.55], 0.04);
  m.chamfer('Stone', [dx, 0.1, dz + 0.85], [1.0, 0.2, 0.35], 0.03);
  windowOn(m, [0.25, base + 1.35, dz], 'z');
  windowOn(m, [1.6, base + 1.35, dz], 'z');
  windowOn(m, [-W / 2, base + 1.35, -0.85], 'x');
  windowOn(m, [W / 2, base + 1.35, 0.8], 'x');
  windowOn(m, [-0.3, base + 1.35, -D / 2], 'z');
  // A flower box under the front window.
  m.box('Wood', [0.25, base + 0.85, dz + 0.22], [0.8, 0.2, 0.22]);
  for (let i = 0; i < 4; i++) m.blob(i % 2 ? 'FlowerYellow' : 'Herb', [0.0 + i * 0.17, base + 1.0, dz + 0.22], [0.1, 0.1, 0.1], { detail: 0, lump: 0.2, shade: 'flat' });
  return m;
}

function watermill() {
  const m = new Model('watermill', { seed: 211 });
  const W = 5.4, D = 4.0, low = 2.2, up = 1.8, rise = 2.2;
  m.chamfer('Cobble', [0, low / 2, 0], [W, low, D], 0.08);
  m.chamfer('StoneDark', [0, low + 0.05, 0], [W + 0.2, 0.12, D + 0.2], 0.03);
  m.box('Wood', [0, low + 0.1 + up / 2, 0], [W, up, D]);
  for (let i = 0; i < 9; i++) m.box('WoodDark', [-W / 2 + 0.3 + i * ((W - 0.6) / 8), low + 0.1 + up / 2, D / 2 + 0.03], [0.04, up, 0.02]);
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) m.box('WoodDark', [x, low + 0.1 + up / 2, z], [0.2, up, 0.2]);
  for (const s of [-1, 1]) m.extrude('Wood', [[-D / 2, 0], [D / 2, 0], [0, rise]], 0.12, { at: [s * (W / 2 - 0.05), low + up + 0.1, 0], rot: [0, 90, 0] });
  m.gable('Shingle', [0, low + up, 0], D + 0.9, W + 0.6, rise + 0.32, 0.18);
  m.beam('WoodDark', [-(W + 0.6) / 2, low + up + rise + 0.28, 0], [(W + 0.6) / 2, low + up + rise + 0.28, 0], 0.09, 0.09, 4);
  // Big double doors for the carts, a loft hoist above them.
  m.box('WoodLight', [-0.9, 0.95, D / 2 + 0.03], [1.6, 1.9, 0.08]);
  m.box('WoodDark', [-0.9, 0.95, D / 2 + 0.08], [0.06, 1.9, 0.02]);
  m.box('WoodDark', [-0.9, 1.95, D / 2 + 0.06], [1.9, 0.18, 0.14]);
  m.box('WoodLight', [-0.9, low + 0.95, D / 2 + 0.03], [0.9, 1.1, 0.08]);
  m.beam('WoodDark', [-0.9, low + up - 0.1, D / 2], [-0.9, low + up - 0.1, D / 2 + 0.9], 0.07, 0.07, 4);
  m.beam('Rope', [-0.9, low + up - 0.15, D / 2 + 0.85], [-0.9, low + 0.6, D / 2 + 0.85], 0.012, 0.012, 4);
  windowOn(m, [1.4, 1.3, D / 2], 'z');
  windowOn(m, [1.4, low + 0.95, D / 2], 'z');
  windowOn(m, [-W / 2, low + 0.95, 0], 'x');
  // The wheel on the east wall in its race, fed by a launder from upstream.
  const hub = [W / 2 + 0.55, 1.65, 0.2];
  m.beam('IronDark', [W / 2, hub[1], hub[2]], [hub[0] + 0.5, hub[1], hub[2]], 0.09, 0.09, 8);
  for (const off of [-0.25, 0.25]) wheel(m, [hub[0] + off, hub[1], hub[2]], 1.55, 0.1, 10);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, r = 1.48;
    m.box('WoodLight', [hub[0], hub[1] + Math.sin(a) * r, hub[2] + Math.cos(a) * r], [0.62, 0.05, 0.32], { rot: [-(a / TAU) * 360, 0, 0] });
  }
  m.box('StoneDark', [hub[0], -0.05, hub[2]], [1.3, 0.1, 3.8]);
  m.box('Water', [hub[0], 0.12, hub[2]], [1.0, 0.08, 3.8]);
  for (const s of [-1, 1]) m.chamfer('Cobble', [hub[0] + s * 0.62, 0.2, hub[2]], [0.22, 0.4, 3.8], 0.03);
  m.box('Wood', [hub[0], 3.45, hub[2] - 1.6], [0.7, 0.12, 2.0]);
  for (const s of [-1, 1]) m.box('Wood', [hub[0] + s * 0.33, 3.58, hub[2] - 1.6], [0.06, 0.2, 2.0]);
  m.box('Water', [hub[0], 3.53, hub[2] - 1.6], [0.56, 0.04, 2.0]);
  m.beam('WoodDark', [hub[0], 0, hub[2] - 2.4], [hub[0], 3.4, hub[2] - 2.4], 0.08, 0.08, 4);
  sackPile(m, [-2.1, 0, D / 2 + 0.7]);
  return m;
}

function sackPile(m, [x, y, z]) {
  for (const [dx, dz, s, turn] of [[0, 0, 0.9, 0], [0.45, 0.1, 0.8, 30], [0.2, 0.4, 0.75, -20]])
    m.lathe('Linen', [x + dx, y, z + dz], [[0, 0], [0.26 * s, 0.02], [0.3 * s, 0.18 * s], [0.27 * s, 0.4 * s], [0.12 * s, 0.56 * s], [0, 0.6 * s]], 8, { shade: 45, rot: [0, turn, 6] });
}

function well() {
  const m = new Model('well-accord', { seed: 221 });
  // A drum of dressed stone with a lip, the water a little below it.
  m.lathe('Stone', [0, 0, 0], [[0, 0], [0.78, 0], [0.8, 0.12], [0.76, 0.7], [0.82, 0.76], [0.82, 0.86], [0.56, 0.86], [0.54, 0.8], [0.54, 0.5], [0, 0.5]], 12, { shade: 25 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; m.box('StoneDark', [Math.sin(a) * 0.79, 0.42, Math.cos(a) * 0.79], [0.02, 0.5, 0.04], { rot: [0, (a / TAU) * 360, 0] }); }
  m.lathe('Water', [0, 0.5, 0], [[0.55, 0], [0.55, 0.02], [0, 0.02]], 12, { shade: 'flat' });
  // A roof on two posts over a windlass with its crank.
  for (const s of [-1, 1]) {
    m.beam('Wood', [s * 0.7, 0.78, 0], [s * 0.7, 2.05, 0], 0.07, 0.065, 6);
    m.beam('Wood', [s * 0.7, 1.82, 0], [s * 0.4, 2.05, 0], 0.035, 0.035, 4);
  }
  m.beam('WoodDark', [-0.95, 2.05, 0], [0.95, 2.05, 0], 0.06, 0.06, 4);
  m.gable('Shingle', [0, 2.02, 0], 1.6, 1.95, 0.62, 0.08);
  for (const s of [-1, 1]) m.extrude('Wood', [[-0.8, 0], [0.8, 0], [0, 0.62]], 0.05, { at: [s * 0.72, 2.06, 0], rot: [0, 90, 0] });
  m.beam('Wood', [-0.75, 1.32, 0], [0.82, 1.32, 0], 0.07, 0.07, 8);
  m.lathe('Rope', [-0.2, 1.32, 0], [[0, 0], [0.1, 0], [0.1, 0.4], [0, 0.4]], 8, { rot: [0, 0, -90], shade: 50 });
  m.beam('Iron', [0.82, 1.32, 0], [0.82, 1.32, 0.22], 0.02, 0.02, 4);
  m.beam('Iron', [0.82, 1.32, 0.22], [0.98, 1.32, 0.22], 0.02, 0.02, 4);
  m.beam('Rope', [0.0, 1.22, 0.05], [0.42, 0.98, 0.42], 0.012, 0.012, 4);
  m.lathe('Wood', [0.42, 0.86, 0.42], [[0, 0], [0.13, 0], [0.16, 0.24], [0.14, 0.24], [0.12, 0.04], [0, 0.04]], 8, { shade: 40 });
  m.lathe('Iron', [0.42, 0.88, 0.42], [[0.145, 0], [0.155, 0.04], [0.15, 0.05]], 8, { shade: 40 });
  m.add('Iron', new THREE.TorusGeometry(0.15, 0.01, 4, 8, Math.PI), { at: [0.42, 1.08, 0.42], rot: [0, 45, 0] });
  return m;
}

function bellFrame() {
  const m = new Model('bell-frame-dry', { seed: 231 });
  m.chamfer('Stone', [0, 0.12, 0], [3.0, 0.24, 1.5], 0.05);
  // Two trestles carry the headstock; the bell hangs between them on its yoke.
  for (const x of [-1.15, 1.15]) {
    for (const z of [-0.6, 0.6]) m.beam('WoodDark', [x, 0.24, z], [x, 2.75, 0], 0.1, 0.085, 4);
    m.beam('WoodDark', [x, 1.0, -0.42], [x, 1.0, 0.42], 0.06, 0.06, 4);
    m.chamfer('WoodDark', [x, 2.78, 0], [0.3, 0.18, 0.4], 0.02);
  }
  m.beam('Wood', [-1.35, 2.72, 0], [1.35, 2.72, 0], 0.1, 0.1, 6);
  m.chamfer('WoodDark', [0, 2.55, 0], [0.7, 0.2, 0.26], 0.03);
  m.lathe('Bronze', [0, 1.38, 0], [[0, 0.02], [0.5, 0], [0.53, 0.05], [0.46, 0.14], [0.38, 0.42], [0.34, 0.78], [0.3, 0.92], [0.18, 1.0], [0.08, 1.06], [0, 1.06]], 14, { shade: 40 });
  m.lathe('Bronze', [0, 1.38, 0], [[0.51, 0.06], [0.545, 0.09], [0.52, 0.14], [0.47, 0.14]], 14, { shade: 'flat' });
  m.beam('IronDark', [0, 1.38, 0], [0, 1.2, 0], 0.025, 0.025, 6);
  m.blob('IronDark', [0, 1.16, 0], [0.07, 0.08, 0.07], { detail: 0, lump: 0, shade: 'flat' });
  // The bell-rope runs off a wheel at the side down to a cleat.
  m.add('Wood', new THREE.TorusGeometry(0.42, 0.03, 4, 12), { at: [0.42, 2.25, 0], rot: [0, 90, 0], shade: 'flat' });
  m.beam('Rope', [0.42, 1.85, 0.05], [0.9, 0.45, 0.45], 0.015, 0.015, 4);
  m.beam('WoodDark', [0.9, 0.24, 0.45], [0.9, 0.6, 0.45], 0.05, 0.05, 4);
  // A little roof of shingles keeps the rain off the yoke.
  m.gable('Shingle', [0, 2.88, 0], 1.25, 3.1, 0.45, 0.07);
  return m;
}

function sluice() {
  const m = new Model('sluice-gate', { seed: 241 });
  // Two masonry cheeks with the channel between, the gate in grooves, a windlass to raise it.
  for (const s of [-1, 1]) {
    m.chamfer('Cobble', [s * 1.05, 0.45, 0], [0.75, 1.3, 1.5], 0.06);
    m.chamfer('StoneDark', [s * 1.05, 1.13, 0], [0.82, 0.1, 1.58], 0.03);
    m.beam('WoodDark', [s * 0.66, -0.2, 0], [s * 0.66, 2.1, 0], 0.08, 0.08, 4);
  }
  m.box('StoneDark', [0, -0.25, 0], [1.4, 0.1, 1.5]);
  m.box('Water', [0, -0.08, 0.15], [1.32, 0.3, 1.2]);
  m.box('Water', [0, -0.2, -0.55], [1.32, 0.12, 0.4]);
  m.beam('WoodDark', [-1.4, 2.1, 0], [1.4, 2.1, 0], 0.09, 0.09, 4);
  for (let i = 0; i < 6; i++) m.box(i % 2 ? 'Wood' : 'WoodLight', [0, 0.55 + i * 0.15, 0.0], [1.22, 0.14, 0.1]);
  for (const x of [-0.4, 0.4]) m.box('Iron', [x, 0.92, 0.06], [0.06, 0.9, 0.02]);
  m.beam('IronDark', [0, 1.34, 0], [0, 2.05, 0], 0.03, 0.03, 6);
  m.beam('WoodDark', [-0.5, 2.3, 0], [0.5, 2.3, 0], 0.05, 0.05, 6);
  for (const x of [-0.5, 0.5]) m.beam('WoodDark', [x, 2.1, 0], [x, 2.3, 0], 0.05, 0.05, 4);
  const hub = [0, 2.3, 0];
  m.add('Wood', new THREE.TorusGeometry(0.42, 0.035, 4, 12), { at: hub, rot: [0, 0, 0], shade: 'flat' });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.beam('Wood', hub, [Math.sin(a) * 0.4, hub[1] + Math.cos(a) * 0.4, 0], 0.025, 0.02, 4); }
  for (const s of [-1, 1]) m.blob('Moss', [s * 1.25, 1.2, -0.4], [0.3, 0.06, 0.4], { detail: 1, lump: 0.2, shade: 'flat' });
  return m;
}

function footbridge() {
  const m = new Model('footbridge', { seed: 251 });
  const L = 3.9, Wd = 1.15, rise = 0.35, n = 14;
  const yAt = (x) => rise * (1 - (x / (L / 2)) ** 2) + 0.12;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * (L / n), slope = (-2 * rise * x) / (L / 2) ** 2;
    m.box(i % 3 ? 'WoodLight' : 'Wood', [x, yAt(x), (m.rand() - 0.5) * 0.04], [L / n - 0.025, 0.07, Wd + (m.rand() - 0.5) * 0.08], { rot: [0, 0, Math.atan(slope) / 0.01745] });
  }
  for (const z of [-0.45, 0.45])
    for (let i = 0; i < 6; i++) {
      const a = -L / 2 + (i / 6) * L, b = -L / 2 + ((i + 1) / 6) * L;
      m.beam('WoodDark', [a, yAt(a) - 0.1, z], [b, yAt(b) - 0.1, z], 0.07, 0.07, 4);
    }
  for (const z of [-0.6, 0.6]) {
    for (const x of [-1.85, -0.62, 0.62, 1.85]) m.beam('Wood', [x, yAt(x) - 0.05, z], [x, yAt(x) + 0.95, z], 0.05, 0.05, 5);
    for (let i = 0; i < 6; i++) {
      const a = -1.85 + (i / 6) * 3.7, b = -1.85 + ((i + 1) / 6) * 3.7;
      m.beam('WoodLight', [a, yAt(a) + 0.92, z], [b, yAt(b) + 0.92, z], 0.04, 0.04, 5);
    }
  }
  for (const x of [-1.95, 1.95]) m.chamfer('Stone', [x, 0.0, 0], [0.5, 0.3, 1.5], 0.04);
  return m;
}

function fenceSection() {
  const m = new Model('fence-section', { seed: 261 });
  for (const x of [-HEX.inner, HEX.inner]) {
    m.beam('Wood', [x, -0.1, 0], [x, 1.02, 0], 0.065, 0.06, 5);
    m.lathe('Wood', [x, 1.02, 0], [[0.06, 0], [0.03, 0.06], [0, 0.07]], 5, { shade: 'flat' });
  }
  for (const [y, tilt] of [[0.42, 2], [0.8, -1.5]]) m.beam('WoodLight', [-HEX.inner - 0.06, y, 0.06], [HEX.inner + 0.06, y + tilt * 0.02, 0.06], 0.04, 0.035, 5);
  m.blob('Grass', [0.2, 0.0, 0.1], [0.24, 0.12, 0.14], { detail: 0, lump: 0.2, shade: 'flat' });
  return m;
}

function fenceGate() {
  const m = new Model('fence-gate', { seed: 263 });
  for (const x of [-HEX.inner, HEX.inner]) {
    m.beam('WoodDark', [x, -0.1, 0], [x, 1.25, 0], 0.08, 0.075, 6);
    m.lathe('WoodDark', [x, 1.25, 0], [[0.085, 0], [0.05, 0.08], [0, 0.1]], 6, { shade: 'flat' });
  }
  const w = HEX.inner * 2 - 0.2;
  for (let i = 0; i < 5; i++) m.box('WoodLight', [-w / 2 + (i + 0.5) * (w / 5), 0.55, 0.04], [w / 5 - 0.03, 0.85 - (i % 2) * 0.05, 0.04]);
  for (const y of [0.28, 0.82]) m.box('Wood', [0, y, 0.08], [w, 0.09, 0.04]);
  m.beam('Wood', [-w / 2 + 0.06, 0.32, 0.09], [w / 2 - 0.06, 0.78, 0.09], 0.025, 0.025, 4);
  for (const y of [0.28, 0.82]) m.box('Iron', [-w / 2 - 0.02, y, 0.1], [0.12, 0.05, 0.02]);
  m.box('Iron', [w / 2 - 0.02, 0.6, 0.1], [0.08, 0.04, 0.03]);
  return m;
}

function signpost() {
  const m = new Model('signpost', { seed: 271 });
  m.beam('Wood', [0, 0, 0], [0, 2.35, 0], 0.075, 0.065, 6);
  m.lathe('WoodDark', [0, 2.35, 0], [[0.1, 0], [0.04, 0.12], [0, 0.14]], 6, { shade: 'flat' });
  for (const [y, turn] of [[2.05, 20], [1.75, 150], [1.45, -70]]) {
    const outline = [[0.08, -0.1], [0.78, -0.1], [0.92, 0], [0.78, 0.1], [0.08, 0.1]];
    m.extrude('WoodLight', outline, 0.04, { at: [0, y, 0], rot: [0, turn, 0] });
    m.extrude('WoodDark', [[0.2, -0.015], [0.65, -0.015], [0.65, 0.015], [0.2, 0.015]], 0.05, { at: [0, y + 0.02, 0], rot: [0, turn, 0] });
    m.extrude('WoodDark', [[0.2, -0.015], [0.5, -0.015], [0.5, 0.015], [0.2, 0.015]], 0.05, { at: [0, y - 0.035, 0], rot: [0, turn, 0] });
  }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.rock(i % 2 ? 'Stone' : 'StoneDark', [Math.sin(a) * 0.22, 0.08, Math.cos(a) * 0.22], [0.13, 0.1, 0.12], { jag: 0.2 }); }
  return m;
}

function lanternPost() {
  const m = new Model('lantern-post', { seed: 281 });
  m.chamfer('Stone', [0, 0.1, 0], [0.42, 0.2, 0.42], 0.03);
  m.beam('WoodDark', [0, 0.2, 0], [0, 2.45, 0], 0.07, 0.06, 6);
  m.beam('WoodDark', [0, 2.3, 0], [0, 2.3, 0.55], 0.04, 0.04, 4);
  m.beam('WoodDark', [0, 1.95, 0], [0, 2.3, 0.35], 0.03, 0.03, 4);
  m.beam('Iron', [0, 2.3, 0.5], [0, 2.18, 0.5], 0.012, 0.012, 4);
  // A brass lantern: hood, four corner bars, a glowing glass core and a base.
  const c = [0, 1.92, 0.5];
  m.lathe('Gold', [c[0], c[1] + 0.2, c[2]], [[0.14, 0], [0.04, 0.1], [0.03, 0.13], [0, 0.13]], 4, { shade: 'flat', rot: [0, 45, 0] });
  m.box('Gold', [c[0], c[1] - 0.04, c[2]], [0.2, 0.04, 0.2]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box('Gold', [c[0] + sx * 0.085, c[1] + 0.08, c[2] + sz * 0.085], [0.025, 0.22, 0.025]);
  m.box('Flame', [c[0], c[1] + 0.08, c[2]], [0.15, 0.2, 0.15]);
  return m;
}

function noticeboard() {
  const m = new Model('noticeboard', { seed: 291 });
  for (const x of [-0.75, 0.75]) m.beam('WoodDark', [x, 0, 0], [x, 2.15, 0], 0.07, 0.065, 4);
  m.box('Wood', [0, 1.42, 0], [1.5, 0.95, 0.06]);
  m.box('WoodDark', [0, 0.92, 0.03], [1.55, 0.06, 0.1]);
  m.gable('Shingle', [0, 2.02, 0], 0.55, 1.9, 0.28, 0.05);
  for (const [x, y, w, h, t] of [[-0.45, 1.55, 0.36, 0.46, -4], [0.02, 1.62, 0.3, 0.38, 3], [0.45, 1.5, 0.38, 0.32, -2], [-0.1, 1.22, 0.42, 0.28, 5], [0.42, 1.18, 0.26, 0.24, -6]]) {
    m.box('Linen', [x, y, 0.04], [w, h, 0.012], { rot: [0, 0, t] });
    m.box('Iron', [x, y + h / 2 - 0.05, 0.05], [0.025, 0.025, 0.015]);
  }
  m.box('ClothRed', [0.45, 1.42, 0.05], [0.07, 0.07, 0.012]);
  return m;
}

function bench() {
  const m = new Model('bench-log', { seed: 301 });
  // A split log, flat face up, on two short rounds.
  m.add('Bark', new THREE.CylinderGeometry(0.2, 0.2, 1.7, 8, 1, false, Math.PI / 2, Math.PI), { at: [0, 0.42, 0], rot: [0, 0, 90], shade: 50 });
  m.box('WoodLight', [0, 0.425, 0], [1.7, 0.012, 0.4]);
  for (const x of [-0.55, 0.55]) m.lathe('Bark', [x, 0, 0], [[0, 0], [0.19, 0], [0.18, 0.43], [0, 0.43]], 7, { shade: 50 });
  return m;
}

function marketStall() {
  const m = new Model('market-stall', { seed: 311 });
  m.chamfer('Wood', [0, 0.45, 0.2], [2.4, 0.9, 0.85], 0.03);
  m.box('WoodLight', [0, 0.92, 0.2], [2.5, 0.06, 0.95]);
  for (let i = 0; i < 6; i++) m.box('WoodDark', [-1.0 + i * 0.4, 0.45, 0.63], [0.02, 0.88, 0.01]);
  for (const x of [-1.2, 1.2]) {
    m.beam('Wood', [x, 0, 0.62], [x, 2.05, 0.62], 0.055, 0.05, 6);
    m.beam('Wood', [x, 0, -0.35], [x, 2.45, -0.35], 0.055, 0.05, 6);
  }
  // A striped awning pitched forward over the counter.
  const stripes = 8;
  for (let i = 0; i < stripes; i++)
    m.box(i % 2 ? 'Canvas' : 'ClothRed', [-1.4 + (i + 0.5) * (2.8 / stripes), 2.27, 0.25], [2.8 / stripes + 0.002, 0.04, 1.55], { rot: [-16, 0, 0] });
  for (let i = 0; i < stripes; i++) m.extrude(i % 2 ? 'Canvas' : 'ClothRed', [[0, 0], [2.8 / stripes, 0], [2.8 / stripes / 2, -0.18]], 0.03, { at: [-1.4 + i * (2.8 / stripes), 2.04, 1.0] });
  // Wares: a basket of apples, bolts of cloth, two jugs.
  m.lathe('Rope', [-0.7, 0.95, 0.2], [[0, 0], [0.2, 0], [0.26, 0.16], [0.24, 0.17], [0, 0.04]], 8, { shade: 45 });
  for (let i = 0; i < 7; i++) m.blob('Apple', [-0.7 + Math.sin(i) * 0.12, 1.12 + (i % 2) * 0.03, 0.2 + Math.cos(i) * 0.12], [0.07, 0.065, 0.07], { detail: 0, lump: 0.05 });
  for (const [z, c] of [[0.05, 'ClothBlue'], [0.32, 'Linen'], [0.18, 'Plum']]) m.add(c, new THREE.CylinderGeometry(0.1, 0.1, 0.6, 8), { at: [0.15, 1.05 + (z === 0.18 ? 0.17 : 0), z], rot: [0, 0, 90], shade: 50 });
  for (const x of [0.75, 0.95]) m.lathe('Clay', [x, 0.95, 0.25], [[0, 0], [0.09, 0], [0.11, 0.12], [0.06, 0.22], [0.05, 0.27], [0, 0.27]], 8, { shade: 50 });
  m.chamfer('WoodLight', [1.6, 0.25, 0.4], [0.55, 0.5, 0.55], 0.02, { rot: [0, 15, 0] });
  return m;
}

function wagon() {
  const m = new Model('merchant-wagon', { seed: 321 });
  // A trader's covered wagon: plank bed, four spoked wheels, a canvas hood on hoops, shafts forward along +x.
  m.chamfer('Wood', [0, 0.82, 0], [2.7, 0.16, 1.3], 0.03);
  for (const s of [-1, 1]) m.box('WoodLight', [0, 1.05, s * 0.63], [2.7, 0.32, 0.06]);
  m.box('WoodLight', [-1.33, 1.05, 0], [0.06, 0.32, 1.26]);
  for (const x of [-0.85, 0.85]) {
    m.beam('IronDark', [x, 0.5, -0.82], [x, 0.5, 0.82], 0.04, 0.04, 6);
    for (const s of [-1, 1]) wheel(m, [x, 0.5, s * 0.78], 0.48, 0.08, 8);
  }
  for (const s of [-1, 1]) m.beam('Wood', [1.2, 0.7, s * 0.42], [3.0, 0.62, s * 0.38], 0.045, 0.035, 5);
  m.beam('Wood', [2.7, 0.63, -0.42], [2.7, 0.63, 0.42], 0.035, 0.035, 5);
  const hood = [...arch(0.68, 0.95, 12), ...arch(0.62, 0.89, 12).reverse()];
  m.extrude('Canvas', hood, 2.2, { at: [-0.15, 1.2, 0], rot: [0, 90, 0] });
  for (const x of [-1.25, -0.15, 0.95]) {
    const band = [...arch(0.7, 0.97, 12), ...arch(0.66, 0.93, 12).reverse()];
    m.extrude('WoodDark', band, 0.06, { at: [x, 1.2, 0], rot: [0, 90, 0] });
  }
  // Goods at the tail and on the seat.
  m.chamfer('WoodLight', [-1.7, 0.55, 0.3], [0.5, 0.45, 0.5], 0.02, { rot: [0, 12, 0] });
  m.lathe('Wood', [-1.75, 0, -0.35], [[0, 0], [0.2, 0], [0.24, 0.25], [0.2, 0.5], [0, 0.5]], 8, { shade: 40 });
  m.box('WoodDark', [1.2, 1.25, 0], [0.4, 0.06, 1.1]);
  m.lathe('Plum', [1.2, 1.28, 0.3], [[0, 0], [0.12, 0], [0.13, 0.08], [0, 0.1]], 8, { shade: 45 });
  m.beam('Iron', [1.4, 1.2, -0.62], [1.4, 1.9, -0.62], 0.015, 0.015, 4);
  m.box('Gold', [1.4, 1.82, -0.62], [0.12, 0.16, 0.12]);
  m.box('Flame', [1.4, 1.82, -0.62], [0.08, 0.12, 0.13]);
  return m;
}

function tent() {
  const m = new Model('tent-caravan', { seed: 331 });
  const L = 2.5, half = 1.0, rise = 1.7;
  m.gable('Canvas', [0, -0.02, 0], half * 2, L, rise, 0.05);
  m.extrude('Canvas', [[-half, 0], [half, 0], [0, rise]], 0.05, { at: [-L / 2 + 0.03, 0, 0], rot: [0, 90, 0] });
  // The front flaps tied back, the inside in shade.
  m.extrude('Coal', [[-half * 0.92, 0], [half * 0.92, 0], [0, rise * 0.92]], 0.03, { at: [L / 2 - 0.08, 0, 0], rot: [0, 90, 0] });
  for (const s of [-1, 1]) m.extrude('Canvas', [[0, 0], [s * 0.55, 0], [0, rise * 0.96]], 0.04, { at: [L / 2 + 0.02, 0, s * 0.05], rot: [0, 90 - s * 35, 0] });
  m.beam('WoodDark', [-L / 2 - 0.15, rise + 0.04, 0], [L / 2 + 0.15, rise + 0.04, 0], 0.035, 0.035, 5);
  for (const x of [-L / 2 - 0.1, L / 2 + 0.1]) {
    m.beam('Wood', [x, 0, 0], [x, rise + 0.12, 0], 0.035, 0.035, 5);
    m.beam('Rope', [x, rise + 0.05, 0], [x + Math.sign(x) * 0.8, 0.02, 0], 0.01, 0.01, 4);
    m.box('Wood', [x + Math.sign(x) * 0.8, 0.05, 0], [0.04, 0.14, 0.04]);
  }
  for (const s of [-1, 1]) for (const x of [-0.8, 0.8]) m.box('Wood', [x, 0.05, s * (half + 0.12)], [0.04, 0.12, 0.04]);
  m.lathe('ClothRed', [0.35, 0.0, 0], [[0, 0], [0.32, 0], [0.32, 0.12], [0, 0.12]], 8, { shade: 45, scale: [2.2, 1, 1] });
  return m;
}

/** The Hegemony's crest: a sword point down between two raised wings. In the x-y plane, about 1 m tall. */
function crest(m, at, size) {
  const g = (pts) => pts.map(([x, y]) => [x * size, y * size]);
  m.extrude('Gold', g([[-0.04, -0.42], [0, -0.52], [0.04, -0.42], [0.04, 0.3], [-0.04, 0.3]]), 0.03, { at });
  m.extrude('Gold', g([[-0.2, 0.3], [0.2, 0.3], [0.2, 0.36], [-0.2, 0.36]]), 0.03, { at });
  m.extrude('Gold', g([[-0.03, 0.36], [0.03, 0.36], [0.03, 0.5], [-0.03, 0.5]]), 0.03, { at });
  m.extrude('Gold', g([[-0.06, 0.5], [0.06, 0.5], [0.04, 0.58], [-0.04, 0.58]]), 0.03, { at });
  for (const s of [-1, 1]) {
    const wing = [[0.07, 0.1], [0.2, 0.32], [0.38, 0.46], [0.46, 0.38], [0.36, 0.3], [0.44, 0.22], [0.32, 0.16], [0.38, 0.06], [0.24, 0.04], [0.26, -0.06], [0.12, -0.02]];
    m.extrude('Gold', g(wing.map(([x, y]) => [s * x, y])).map((p) => p), 0.03, { at });
  }
}

function standard() {
  const m = new Model('hegemony-standard', { seed: 341 });
  m.chamfer('Cobble', [0, 0.2, 0], [0.7, 0.4, 0.7], 0.05);
  m.chamfer('StoneDark', [0, 0.42, 0], [0.5, 0.06, 0.5], 0.02);
  m.beam('WoodDark', [0, 0.4, 0], [0, 4.4, 0], 0.07, 0.06, 8);
  m.lathe('Gold', [0, 4.4, 0], [[0.08, 0], [0.09, 0.05], [0.05, 0.08], [0.09, 0.16], [0, 0.42]], 6, { shade: 'flat' });
  m.beam('WoodDark', [-0.72, 4.0, 0.06], [0.72, 4.0, 0.06], 0.04, 0.04, 6);
  for (const x of [-0.72, 0.72]) m.blob('Gold', [x, 4.0, 0.06], [0.06, 0.06, 0.06], { detail: 0, lump: 0, shade: 'flat' });
  // A plum banner with a swallow tail and a gold hem, the crest on its face.
  m.extrude('Plum', [[-0.62, 0], [0.62, 0], [0.62, -2.05], [0, -1.65], [-0.62, -2.05]], 0.04, { at: [0, 3.96, 0.1] });
  m.extrude('Gold', [[-0.62, 0], [0.62, 0], [0.62, -0.06], [-0.62, -0.06]], 0.05, { at: [0, 3.9, 0.1] });
  m.extrude('Gold', [[-0.62, -1.98], [0, -1.58], [0.62, -1.98], [0.62, -2.05], [0, -1.65], [-0.62, -2.05]], 0.05, { at: [0, 3.96, 0.1] });
  crest(m, [0, 3.05, 0.135], 1.05);
  return m;
}

function waystone() {
  const m = new Model('waystone', { seed: 351 });
  // A tall Templar standing stone, the order's living-tree sign cut into its face.
  const pts = [];
  for (const [y, w, d] of [[-0.2, 0.46, 0.3], [0.9, 0.42, 0.27], [1.9, 0.34, 0.23], [2.35, 0.2, 0.16]])
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push(new THREE.Vector3(sx * w * (0.9 + m.rand() * 0.2), y + (y > 2 ? m.rand() * 0.15 : 0), sz * d * (0.9 + m.rand() * 0.2)));
  m.add('Stone', hull(pts), { shade: 'flat' });
  const face = (x, y) => [x, y, 0.26];
  m.add('StoneDark', new THREE.TorusGeometry(0.2, 0.025, 4, 14), { at: face(0, 1.4), shade: 'flat' });
  m.beam('StoneDark', face(0, 1.22), face(0, 1.55), 0.025, 0.025, 4);
  for (const s of [-1, 1]) m.beam('StoneDark', face(0, 1.42), face(s * 0.12, 1.53), 0.02, 0.02, 4);
  m.blob('Moss', [0.05, 2.32, 0], [0.22, 0.08, 0.17], { detail: 1, lump: 0.2, shade: 'flat' });
  m.lathe('Cobble', [0, 0, 0], [[0, 0], [0.95, 0], [0.92, 0.1], [0, 0.1]], 12, { shade: 'flat' });
  for (let i = 0; i < 5; i++) m.blob(i % 2 ? 'FlowerYellow' : 'FlowerViolet', [-0.35 + i * 0.17, 0.14, 0.5], [0.05, 0.04, 0.05], { detail: 0, lump: 0, shade: 'flat' });
  return m;
}

/**
 * A clinker hull as a surface: `u` runs bow to stern, `v` from one gunwale round the keel to the other. Strakes alternate
 * two woods; the faces inside `hole` are left out so the ribs show through.
 */
export function hullSurface(m, { L, beam, depth, hole, strakes = 6, steps = 16 }) {
  const P = (u, v, inset = 0) => {
    const t = u * 2 - 1, w = beam * Math.pow(Math.max(0, 1 - t * t), 0.55) * (t > 0 ? 1 - 0.25 * t : 1), d = depth * (0.75 + 0.25 * Math.cos(t * 1.4));
    const a = v * Math.PI * 0.5;
    const sheer = 0.25 * t * t;
    return [t * L / 2, (1 - Math.cos(a)) * d - d + sheer + inset * 0.06, Math.sin(a) * (w - inset * 0.06)];
  };
  const rows = strakes * 2;
  for (const inner of [false, true]) {
    const byMat = { Wood: [], WoodLight: [] };
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < rows; j++) {
        const u0 = i / steps, u1 = (i + 1) / steps, v0 = -1 + (2 * j) / rows, v1 = -1 + (2 * (j + 1)) / rows;
        if (hole && u0 >= hole[0] && u1 <= hole[1] && v0 >= hole[2] && v1 <= hole[3]) continue;
        const k = inner ? 1 : 0, quad = [P(u0, v0, k), P(u1, v0, k), P(u1, v1, k), P(u0, v1, k)];
        const tris = inner ? [quad[0], quad[2], quad[1], quad[0], quad[3], quad[2]] : [quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]];
        byMat[inner ? 'Wood' : Math.floor(j / 2) % 2 ? 'WoodLight' : 'Wood'].push(...tris.flat());
      }
    for (const [name, list] of Object.entries(byMat)) {
      if (!list.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
      m.add(name, g, { shade: 'flat' });
    }
  }
  return P;
}

function boatWreck() {
  const m = new Model('boat-wreck', { seed: 361 });
  // A small coaster driven up the Grey Strand and heeled over: her side stove in, the ribs bare behind it, the mast
  // broken off and the sail dragged out over the sand.
  const hull = new Model('_hull', { seed: 7 });
  const P = hullSurface(hull, { L: 4.4, beam: 0.95, depth: 0.85, hole: [0.3, 0.62, 0.25, 0.85] });
  for (const u of [0.31, 0.39, 0.47, 0.55, 0.63]) for (let j = 0; j < 6; j++) {
    const v0 = -1 + j / 3, v1 = v0 + 1 / 3;
    hull.beam('WoodDark', P(u, v0, 1.2), P(u, v1, 1.2), 0.04, 0.04, 4);
  }
  hull.beam('WoodDark', P(0, -0.0), [P(0, 0)[0] - 0.25, P(0, 0)[1] + 1.0, 0], 0.08, 0.07, 4);
  hull.beam('WoodDark', P(0.02, 0), P(0.98, 0), 0.07, 0.07, 4);
  for (const v of [-1, 1]) for (let i = 0; i < 8; i++) hull.beam('WoodDark', P(i / 8, v), P((i + 1) / 8, v), 0.045, 0.045, 4);
  for (const x of [-1.1, 0.95]) hull.box('WoodLight', [x, -0.22, 0], [0.18, 0.05, 1.55]);
  for (const [name, part] of hull.parts) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(part.pos, 3));
    geom.setIndex(part.idx);
    m.add(name, geom, { rot: [0, 12, 0], at: [0, 0.55, 0], shade: 'flat', quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0.2, 0.06, 'YXZ')) });
  }
  m.beam('Wood', [0.3, 0.25, 0.9], [-1.5, 0.12, 2.0], 0.09, 0.07, 6);
  m.beam('WoodDark', [-1.4, 0.13, 1.95], [-1.2, 0.13, 2.25], 0.05, 0.05, 4);
  m.extrude('Canvas', [[0, 0], [1.4, 0.1], [1.8, -0.25], [1.1, -0.6], [0.5, -0.4], [0.1, -0.65], [-0.25, -0.2]], 0.03, { at: [-1.25, 0.03, 1.75], rot: [-88, 18, 0] });
  m.add('Rope', new THREE.TorusGeometry(0.2, 0.05, 4, 10), { at: [1.7, 0.06, 1.1], rot: [90, 0, 0], shade: 'flat' });
  for (let i = 0; i < 4; i++) m.box('WoodLight', [-0.9 + i * 0.65, 0.03, 1.45 + m.rand() * 0.4], [0.7, 0.05, 0.15], { rot: [0, m.rand() * 70 - 35, 0] });
  m.chamfer('Wood', [1.35, 0.22, 1.55], [0.42, 0.42, 0.42], 0.02, { rot: [12, 30, 8] });
  return m;
}

function paving(id, seed, kind) {
  const m = new Model(id, { seed });
  const r = HEX.outer * 0.985;
  if (kind === 'cobble') {
    m.hexSlab('StoneDark', [0, -0.04, 0], r, 0.08);
    const spots = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.36, Math.cos((i / 6) * TAU) * 0.36]), ...Array.from({ length: 6 }, (_, i) => [Math.sin(((i + 0.5) / 6) * TAU) * 0.5, Math.cos(((i + 0.5) / 6) * TAU) * 0.5])];
    for (const [x, z] of spots) m.chamfer(m.rand() > 0.3 ? 'Cobble' : 'Stone', [x, 0.04, z], [0.26 + m.rand() * 0.06, 0.08, 0.24 + m.rand() * 0.06], 0.03, { rot: [0, m.rand() * 60, 0] });
  } else if (kind === 'planks') {
    m.hexSlab('WoodDark', [0, -0.05, 0], r, 0.06);
    for (let i = 0; i < 6; i++) {
      const z = -0.62 + (i + 0.5) * (1.24 / 6), edge = Math.abs(z) + 1.24 / 12, w = 2 * Math.min(HEX.inner, (HEX.outer - edge) * 1.732) - 0.04;
      if (w > 0.1) m.box(i % 2 ? 'WoodLight' : 'Wood', [0, 0.03, z], [w, 0.06, 1.24 / 6 - 0.02]);
    }
  } else {
    m.hexSlab('Soil', [0, -0.05, 0], r, 0.07);
    for (let i = 0; i < 26; i++) {
      const a = m.rand() * TAU, d = Math.sqrt(m.rand()) * 0.55;
      m.rock(m.rand() > 0.5 ? 'Stone' : 'Sandstone', [Math.sin(a) * d, 0.03, Math.cos(a) * d], [0.06, 0.035, 0.05], { jag: 0.25 });
    }
  }
  return m;
}


const COTTAGE = footprint({ hitbox: inRect(2, 2.6, 2.1) });
const MILL = footprint({ hitbox: inRect(3, 3.4, 2.4) });
const TILE = footprint({ hitbox: [], walkable: [[0, 0]], perimeter: [] });

export const VILLAGE = [
  { id: 'cottage-rillford', category: 'village', title: 'Rillford cottage', use: 'A home of the Vale: oak frame, daub, thatch, a stone footing and chimney.', footprint: COTTAGE, make: cottage },
  { id: 'watermill', category: 'village', title: 'Watermill', use: 'The mill on the race: grain ground for the village, the wheel turned by the allocated stream.', footprint: MILL, make: watermill },
  { id: 'well-accord', category: 'village', title: 'Accord well', use: 'Shared water under the Accord of the Wells.', footprint: ONE, make: well },
  { id: 'bell-frame-dry', category: 'village', title: 'The Dry Bell', use: 'The drought bell in its frame; rung when the water fails.', footprint: ROW, make: bellFrame },
  { id: 'sluice-gate', category: 'village', title: 'Sluice gate', use: 'Divides the stream between mill and quarry.', footprint: ROW, make: sluice },
  { id: 'footbridge', category: 'village', title: 'Ford footbridge', use: 'A timber footbridge three tiles long.', footprint: footprint({ hitbox: [], walkable: [[-1, 0], [0, 0], [1, 0]] }), make: footbridge },
  { id: 'fence-section', category: 'village', title: 'Rail fence', use: 'One tile of split-rail fence, post to post.', footprint: ONE, make: fenceSection },
  { id: 'fence-gate', category: 'village', title: 'Field gate', use: 'A planked gate between two posts, one tile wide.', footprint: footprint({ hitbox: [], walkable: [[0, 0]] }), make: fenceGate },
  { id: 'signpost', category: 'village', title: 'Fingerpost', use: 'Three arms for the roads out of a crossing.', footprint: ONE, make: signpost },
  { id: 'lantern-post', category: 'village', title: 'Lantern post', use: 'Marks doors and stairs; lit at dusk.', footprint: ONE, make: lanternPost },
  { id: 'noticeboard', category: 'village', title: 'Noticeboard', use: 'Work and news, where the player finds tasks.', footprint: ONE, make: noticeboard },
  { id: 'bench-log', category: 'village', title: 'Log bench', use: 'A seat by a door or a fire.', footprint: ONE, make: bench },
  { id: 'market-stall', category: 'village', title: 'Market stall', use: 'A resident trader’s counter: buy and sell in place of a player market.', footprint: ROW, make: marketStall },
  { id: 'merchant-wagon', category: 'village', title: 'Trader’s wagon', use: 'Joss Merrin’s covered wagon, where salvage earns the first coin.', footprint: ROW, make: wagon },
  { id: 'tent-caravan', category: 'village', title: 'Caravan tent', use: 'The caravan camp above Rillford.', footprint: SEVEN, make: tent },
  { id: 'hegemony-standard', category: 'village', title: 'Hegemony standard', use: 'Plum cloth and the gold sword-and-wings: civic buildings and checkpoints.', footprint: ONE, make: standard },
  { id: 'waystone', category: 'village', title: 'Templar waystone', use: 'A standing stone of the order; in a single-player Vale, the home and return point that stands in for a land claim.', footprint: ONE, make: waystone },
  { id: 'boat-wreck', category: 'village', title: 'Wreck on the Grey Strand', use: 'The shattered boat the wanderer wakes beside; salvage.', footprint: SEVEN, make: boatWreck },
  { id: 'paving-cobble', category: 'village', title: 'Cobble paving', use: 'One tile of laid cobbles.', footprint: TILE, make: () => paving('paving-cobble', 371, 'cobble') },
  { id: 'paving-planks', category: 'village', title: 'Plank paving', use: 'One tile of boardwalk.', footprint: TILE, make: () => paving('paving-planks', 373, 'planks') },
  { id: 'paving-gravel', category: 'village', title: 'Gravel paving', use: 'One tile of rolled gravel.', footprint: TILE, make: () => paving('paving-gravel', 379, 'gravel') },
];
