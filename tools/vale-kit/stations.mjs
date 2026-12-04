// Where things are made: the fire, the benches and the workshops of a homestead, and what is kept in them. In a single-
// player Vale these are the player's own stations and the village's; nothing here is shared with other players.
import * as THREE from 'three';
import { Model, TAU, footprint, hexDisk } from './kit.mjs';

const ONE = footprint({ hitbox: [[0, 0]] });
const ROW = footprint({ hitbox: [[-1, 0], [0, 0], [1, 0]] });
const SEVEN = footprint({ hitbox: hexDisk(1) });
const LOOSE = footprint({ hitbox: [], walkable: [[0, 0]], perimeter: [] });

/** A flame: a teardrop of light with a hotter core. */
function flame(m, at, h, r) {
  m.lathe('Flame', at, [[0, 0], [r, h * 0.18], [r * 0.82, h * 0.45], [r * 0.3, h * 0.8], [0, h]], 6, { shade: 'flat', rot: [0, m.rand() * 60, 0] });
}

/** A round of stones on the ground. */
function stoneRing(m, radius, count, size) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    m.rock(i % 3 ? 'Stone' : 'StoneDark', [Math.sin(a) * radius, size * 0.55, Math.cos(a) * radius], [size * 1.15, size * 0.8, size], { jag: 0.2, rot: [0, (a / TAU) * 360, 0] });
  }
}

function campfire() {
  const m = new Model('campfire', { seed: 101 });
  stoneRing(m, 0.52, 9, 0.16);
  m.blob('Coal', [0, 0.03, 0], [0.4, 0.06, 0.4], { detail: 1, lump: 0.1, shade: 'flat' });
  m.blob('Ember', [0, 0.1, 0], [0.24, 0.07, 0.24], { detail: 1, lump: 0.2, shade: 'flat' });
  // Split logs leant into a cone, their ends charred.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3, foot = [Math.sin(a) * 0.42, 0.04, Math.cos(a) * 0.42];
    m.beam('Wood', foot, [Math.sin(a) * 0.12, 0.36, Math.cos(a) * 0.12], 0.06, 0.05, 6);
    m.beam('Coal', [Math.sin(a) * 0.14, 0.34, Math.cos(a) * 0.14], [Math.sin(a) * 0.05, 0.42, Math.cos(a) * 0.05], 0.05, 0.03, 6);
  }
  flame(m, [0, 0.12, 0], 0.62, 0.17);
  flame(m, [0.12, 0.1, 0.06], 0.4, 0.1);
  flame(m, [-0.1, 0.1, -0.05], 0.45, 0.1);
  // A tripod of green poles with the stew pot hung on a chain.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    m.beam('Wood', [Math.sin(a) * 0.85, 0, Math.cos(a) * 0.85], [Math.sin(a) * 0.05, 1.45, Math.cos(a) * 0.05], 0.035, 0.03, 5);
  }
  m.box('Rope', [0, 1.42, 0], [0.12, 0.08, 0.12]);
  m.beam('Iron', [0, 1.4, 0], [0, 0.92, 0], 0.012, 0.012, 4);
  m.lathe('IronDark', [0, 0.62, 0], [[0, 0], [0.14, 0.01], [0.2, 0.1], [0.21, 0.24], [0.18, 0.3], [0.19, 0.32], [0.16, 0.32]], 10, { shade: 55 });
  m.lathe('Soil', [0, 0.9, 0], [[0.165, 0], [0.165, 0.01], [0, 0.01]], 10, { shade: 'flat' });
  m.add('Iron', new THREE.TorusGeometry(0.2, 0.012, 4, 10, Math.PI), { at: [0, 0.92, 0], rot: [0, 0, 0] });
  return m;
}

function workbench() {
  const m = new Model('workbench', { seed: 103 });
  m.chamfer('WoodLight', [0, 0.85, 0], [2.3, 0.14, 0.78], 0.03);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.beam('Wood', [x * 0.95, 0, z * 0.33], [x * 0.9, 0.8, z * 0.3], 0.06, 0.055, 6);
  for (const x of [-1, 1]) m.box('Wood', [x * 0.92, 0.25, 0], [0.09, 0.09, 0.66]);
  for (let i = 0; i < 4; i++) m.box(i % 2 ? 'WoodLight' : 'Wood', [0, 0.27, -0.24 + i * 0.16], [1.75, 0.05, 0.14]);
  // A leg vice at the left end, a saw and a mallet on the top, a few planks waiting on the shelf.
  m.box('Wood', [-0.95, 0.62, 0.42], [0.2, 0.32, 0.08]);
  m.beam('Iron', [-0.95, 0.7, 0.32], [-0.95, 0.7, 0.62], 0.02, 0.02, 6);
  m.beam('WoodDark', [-1.04, 0.7, 0.62], [-0.86, 0.7, 0.62], 0.02, 0.02, 5);
  m.box('Steel', [0.35, 0.93, 0.08], [0.62, 0.012, 0.14], { rot: [0, 12, 0] });
  m.box('Wood', [0.7, 0.95, 0.16], [0.14, 0.05, 0.11], { rot: [0, 12, 0] });
  m.box('WoodDark', [-0.35, 0.97, -0.12], [0.22, 0.12, 0.12], { rot: [0, -20, 0] });
  m.beam('Wood', [-0.35, 0.97, -0.12], [-0.12, 0.95, 0.12], 0.018, 0.018, 5);
  m.blob('WoodLight', [0.0, 0.93, -0.25], [0.14, 0.02, 0.09], { detail: 0, lump: 0.3, shade: 'flat' });
  for (let i = 0; i < 3; i++) m.box('WoodLight', [0.1, 0.33 + i * 0.05, 0.05], [1.4, 0.045, 0.18], { rot: [0, 2 - i * 3, 0] });
  return m;
}

function forge() {
  const m = new Model('forge', { seed: 107 });
  // A waist-high hearth of dressed stone with the fire bed let into its top.
  m.chamfer('Cobble', [0, 0.42, -0.1], [1.5, 0.84, 1.05], 0.06);
  m.chamfer('StoneDark', [0, 0.86, -0.1], [1.56, 0.06, 1.1], 0.02);
  m.blob('Coal', [0, 0.9, -0.1], [0.42, 0.06, 0.3], { detail: 1, lump: 0.1, shade: 'flat' });
  m.blob('Ember', [0, 0.93, -0.1], [0.28, 0.05, 0.2], { detail: 1, lump: 0.25, shade: 'flat' });
  // The hood and its chimney, carried on two corner posts.
  m.add('StoneDark', new THREE.CylinderGeometry(0.28, 0.72, 0.7, 4, 1), { at: [0, 1.85, -0.25], rot: [0, 45, 0], scale: [1, 1, 0.75], shade: 'flat' });
  m.chamfer('Cobble', [0, 2.6, -0.25], [0.42, 0.85, 0.36], 0.04);
  for (const x of [-0.66, 0.66]) for (const z of [-0.58, 0.32]) m.beam('WoodDark', [x, 0.86, z], [x * 0.92, 1.55, z * 0.85 - 0.06], 0.05, 0.05, 4);
  m.beam('WoodDark', [-0.66, 1.52, 0.22], [0.66, 1.52, 0.22], 0.05, 0.05, 4);
  // Bellows at the side, a quench tub at the front, and the tongs.
  m.extrude('Leather', [[0, 0], [0.55, 0.12], [0.55, -0.12]], 0.36, { at: [0.95, 0.75, -0.1], rot: [0, 0, -12] });
  m.box('Wood', [1.25, 0.78, -0.1], [0.5, 0.04, 0.4], { rot: [0, 0, -8] });
  m.beam('WoodDark', [1.45, 0.82, -0.1], [1.75, 0.95, -0.1], 0.025, 0.025, 5);
  m.chamfer('Wood', [-0.55, 0.22, 0.75], [0.8, 0.44, 0.48], 0.03);
  m.box('Water', [-0.55, 0.42, 0.75], [0.7, 0.03, 0.38]);
  for (const x of [-0.92, -0.18]) m.box('Iron', [x, 0.22, 0.75], [0.03, 0.46, 0.5]);
  m.beam('Iron', [0.3, 0.92, 0.38], [0.15, 1.05, 0.05], 0.012, 0.012, 4);
  m.beam('Iron', [0.34, 0.92, 0.36], [0.2, 1.06, 0.03], 0.012, 0.012, 4);
  return m;
}

/** The anvil's side outline: face, waist, foot and the horn. */
const ANVIL = [[-0.36, 0.0], [0.28, 0.0], [0.24, 0.06], [0.14, 0.1], [0.12, 0.2], [0.24, 0.24], [0.28, 0.32], [0.3, 0.36], [-0.2, 0.36], [-0.32, 0.34], [-0.5, 0.3], [-0.24, 0.26], [-0.16, 0.2], [-0.18, 0.1], [-0.3, 0.06]];

function anvil() {
  const m = new Model('anvil', { seed: 109 });
  m.lathe('Bark', [0, 0, 0], [[0, 0], [0.4, 0], [0.36, 0.08], [0.34, 0.52], [0.33, 0.56], [0, 0.56]], 8, { shade: 55 });
  m.lathe('WoodLight', [0, 0.52, 0], [[0.3, 0], [0.3, 0.05], [0, 0.05]], 8, { shade: 'flat' });
  m.extrude('IronDark', ANVIL, 0.2, { at: [0, 0.57, 0], rot: [0, 90, 0] });
  m.box('Steel', [0, 0.93, 0.02], [0.2, 0.012, 0.5]);
  m.box('Wood', [0.08, 0.97, 0.12], [0.03, 0.03, 0.3], { rot: [0, 30, 0] });
  m.box('IronDark', [0.0, 0.97, 0.26], [0.07, 0.07, 0.15], { rot: [0, 30, 0] });
  return m;
}

function loom() {
  const m = new Model('loom', { seed: 113 });
  for (const x of [-0.85, 0.85]) {
    m.beam('Wood', [x, 0, -0.25], [x, 1.85, -0.18], 0.06, 0.05, 6);
    m.beam('Wood', [x, 0, 0.4], [x, 1.0, 0.1], 0.05, 0.05, 6);
    m.box('Wood', [x, 0.12, 0.08], [0.09, 0.09, 0.8]);
  }
  for (const y of [1.78, 1.12, 0.62]) m.beam('WoodDark', [-0.92, y, -0.2], [0.92, y, -0.2], 0.05, 0.05, 8);
  // Warp threads hang from the top beam; the woven cloth grows up from the breast beam.
  for (let i = 0; i < 15; i++) m.box('Linen', [-0.7 + i * 0.1, 1.45, -0.2], [0.012, 0.66, 0.012]);
  m.box('ClothBlue', [0, 0.87, -0.2], [1.5, 0.5, 0.03]);
  for (let i = 0; i < 3; i++) m.box('Linen', [0, 0.7 + i * 0.16, -0.18], [1.5, 0.035, 0.02]);
  m.beam('Wood', [-0.9, 1.2, -0.12], [0.9, 1.2, -0.12], 0.025, 0.025, 6);
  m.box('Wood', [0.1, 1.05, -0.05], [0.4, 0.04, 0.05], { rot: [0, 0, 4] });
  m.box('WoodLight', [0, 0.18, 0.35], [1.2, 0.05, 0.2]);
  m.box('WoodLight', [0, 0.45, 0.45], [0.9, 0.06, 0.3]);
  for (const x of [-0.35, 0.35]) m.beam('Wood', [x, 0, 0.45], [x, 0.42, 0.45], 0.035, 0.035, 5);
  return m;
}

function tanningRack() {
  const m = new Model('tanning-rack', { seed: 127 });
  for (const x of [-0.75, 0.75]) m.beam('Wood', [x, -0.05, 0.25], [x * 0.92, 1.75, -0.05], 0.06, 0.045, 6);
  m.beam('Wood', [-0.9, 1.6, -0.03], [0.9, 1.6, -0.03], 0.045, 0.045, 6);
  m.beam('Wood', [-0.85, 0.35, 0.2], [0.85, 0.35, 0.2], 0.045, 0.045, 6);
  m.beam('Wood', [-0.75, 0.0, -0.55], [-0.72, 1.6, -0.05], 0.04, 0.04, 5);
  m.beam('Wood', [0.75, 0.0, -0.55], [0.72, 1.6, -0.05], 0.04, 0.04, 5);
  // A hide stretched in the frame on cords, its edge uneven.
  m.extrude('Hide', [[-0.5, 0.42], [-0.2, 0.5], [0.15, 0.46], [0.52, 0.52], [0.6, 0.0], [0.5, -0.45], [0.1, -0.52], [-0.3, -0.45], [-0.58, -0.4], [-0.62, 0.05]], 0.03, { at: [0, 0.98, 0.1], rot: [-10, 0, 0] });
  for (const [x, y] of [[-0.6, 1.45], [0.55, 1.47], [-0.62, 0.55], [0.55, 0.55], [0, 1.5], [0, 0.5]]) m.beam('Rope', [x, y, 0.08], [x * 1.25, y > 1 ? 1.6 : 0.37, x ? 0.05 : 0.15], 0.01, 0.01, 4);
  m.blob('Hide', [0.55, 0.12, 0.55], [0.32, 0.1, 0.22], { detail: 1, lump: 0.2, shade: 'flat' });
  return m;
}

function quern() {
  const m = new Model('quern', { seed: 131 });
  m.chamfer('Wood', [0, 0.32, 0], [0.9, 0.64, 0.9], 0.04);
  m.lathe('Stone', [0, 0.64, 0], [[0, 0], [0.4, 0], [0.4, 0.12], [0.36, 0.14], [0, 0.14]], 12, { shade: 40 });
  m.lathe('Stone', [0, 0.79, 0], [[0, 0], [0.38, 0], [0.38, 0.13], [0.12, 0.14], [0.1, 0.1], [0, 0.1]], 12, { shade: 40 });
  m.beam('WoodDark', [0.26, 0.9, 0.1], [0.26, 1.15, 0.1], 0.03, 0.03, 6);
  m.blob('Linen', [0, 0.66, 0.42], [0.12, 0.03, 0.1], { detail: 0, lump: 0.2, shade: 'flat' });
  sack(m, [0.62, 0, 0.35], 0.95, 20);
  return m;
}

/** A tied sack of grain, `s` times full size. */
function sack(m, [x, y, z], s, turn = 0) {
  m.lathe('Linen', [x, y, z], [[0, 0], [0.26 * s, 0.02], [0.3 * s, 0.18 * s], [0.28 * s, 0.4 * s], [0.18 * s, 0.56 * s], [0.07 * s, 0.62 * s], [0, 0.62 * s]], 8, { shade: 45, rot: [4, turn, -5] });
  m.lathe('Rope', [x, y + 0.6 * s, z], [[0.07 * s, 0], [0.075 * s, 0.04 * s], [0, 0.05 * s]], 6, { shade: 'flat' });
  m.lathe('Linen', [x, y + 0.64 * s, z], [[0.05 * s, 0], [0.11 * s, 0.1 * s], [0, 0.12 * s]], 6, { shade: 'flat' });
}

function kiln() {
  const m = new Model('kiln', { seed: 137 });
  m.lathe('Clay', [0, 0, 0], [[0, 0], [0.95, 0], [0.98, 0.35], [0.9, 0.9], [0.62, 1.38], [0.3, 1.6], [0.22, 1.62], [0, 1.62]], 10, { shade: 40 });
  m.lathe('Coal', [0, 1.6, 0], [[0.2, 0], [0.2, 0.04], [0, 0.04]], 8, { shade: 'flat' });
  m.lathe('Clay', [0, 1.55, 0], [[0.28, 0], [0.26, 0.22], [0.2, 0.25], [0.2, 0.04]], 8, { shade: 40 });
  // The firing mouth at the front, glowing.
  m.extrude('Coal', [[-0.3, 0], [0.3, 0], [0.3, 0.32], [0.18, 0.48], [0, 0.53], [-0.18, 0.48], [-0.3, 0.32]], 0.2, { at: [0, 0, 0.88] });
  m.extrude('Ember', [[-0.2, 0], [0.2, 0], [0.2, 0.22], [0, 0.32], [-0.2, 0.22]], 0.05, { at: [0, 0.02, 0.99] });
  m.extrude('Sandstone', [[-0.38, 0], [-0.3, 0], [-0.3, 0.36], [-0.18, 0.52], [0, 0.58], [0.18, 0.52], [0.3, 0.36], [0.3, 0], [0.38, 0], [0.38, 0.4], [0.22, 0.6], [0, 0.66], [-0.22, 0.6], [-0.38, 0.4]], 0.12, { at: [0, 0, 0.98] });
  for (const [x, z, s] of [[1.05, 0.55, 1], [1.25, 0.15, 0.75], [-1.1, 0.5, 0.85]])
    m.lathe('Clay', [x, 0, z], [[0, 0], [0.12 * s, 0], [0.18 * s, 0.12 * s], [0.17 * s, 0.26 * s], [0.1 * s, 0.34 * s], [0.12 * s, 0.38 * s], [0, 0.36 * s]], 8, { shade: 50 });
  m.chamfer('Wood', [-1.0, 0.12, -0.55], [0.6, 0.24, 0.3], 0.02, { rot: [0, 30, 0] });
  return m;
}

function chest() {
  const m = new Model('chest', { seed: 139 });
  m.chamfer('Wood', [0, 0.27, 0], [0.95, 0.54, 0.58], 0.025);
  // An arched lid in the same planks, with iron straps over it and a brass lock plate.
  const arch = [];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8); arch.push([-Math.cos(a) * 0.29, Math.sin(a) * 0.15]); }
  m.extrude('Wood', arch, 0.95, { at: [0, 0.54, 0], rot: [0, 90, 0] });
  for (const x of [-0.32, 0.32]) {
    m.box('Iron', [x, 0.28, 0], [0.06, 0.56, 0.6]);
    const band = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8); band.push([-Math.cos(a) * 0.3, Math.sin(a) * 0.16]); }
    for (let i = 8; i >= 0; i--) { const a = Math.PI * (i / 8); band.push([-Math.cos(a) * 0.27, Math.sin(a) * 0.13]); }
    m.extrude('Iron', band, 0.06, { at: [x, 0.54, 0], rot: [0, 90, 0] });
  }
  m.box('Gold', [0, 0.47, 0.3], [0.12, 0.14, 0.03]);
  m.box('IronDark', [0, 0.45, 0.32], [0.03, 0.05, 0.01]);
  return m;
}

function barrel() {
  const m = new Model('barrel', { seed: 149 });
  m.lathe('Wood', [0, 0, 0], [[0, 0.01], [0.27, 0], [0.33, 0.2], [0.35, 0.42], [0.33, 0.64], [0.27, 0.84], [0.26, 0.86], [0.22, 0.86], [0.22, 0.83], [0, 0.83]], 10, { shade: 40 });
  for (const [y, r] of [[0.1, 0.305], [0.26, 0.342], [0.58, 0.342], [0.75, 0.305]])
    m.lathe('Iron', [0, y - 0.03, 0], [[r, 0], [r + 0.012, 0.01], [r + 0.012, 0.05], [r, 0.06]], 10, { shade: 40 });
  return m;
}

function crate() {
  const m = new Model('crate', { seed: 151 });
  m.chamfer('WoodLight', [0, 0.3, 0], [0.64, 0.6, 0.64], 0.02);
  // Frame slats on every edge of the four sides and the lid.
  for (const s of [-1, 1]) {
    for (const y of [0.04, 0.56]) {
      m.box('Wood', [0, y, s * 0.325], [0.66, 0.08, 0.03]);
      m.box('Wood', [s * 0.325, y, 0], [0.03, 0.08, 0.66]);
    }
    m.box('Wood', [0, 0.3, s * 0.33], [0.66, 0.06, 0.02], { rot: [0, 0, s * 40] });
    m.box('Wood', [s * 0.33, 0.3, 0], [0.02, 0.06, 0.66], { rot: [s * 40, 0, 0] });
    for (const t of [-1, 1]) m.box('Wood', [s * 0.32, 0.3, t * 0.32], [0.05, 0.6, 0.05]);
  }
  m.box('Wood', [0, 0.605, 0], [0.66, 0.02, 0.08]);
  return m;
}

function grainSacks() {
  const m = new Model('grain-sacks', { seed: 157 });
  sack(m, [-0.18, 0, 0], 1, 10);
  sack(m, [0.22, 0, 0.12], 0.9, -25);
  m.lathe('Linen', [0.05, 0, -0.32], [[0, 0], [0.3, 0.02], [0.33, 0.14], [0.25, 0.26], [0, 0.28]], 8, { shade: 45, rot: [0, 0, 0], scale: [1, 1, 0.75] });
  m.blob('Wheat', [0.42, 0.02, -0.2], [0.14, 0.03, 0.1], { detail: 0, lump: 0.3, shade: 'flat' });
  return m;
}

function woodpile() {
  const m = new Model('woodpile', { seed: 163 });
  for (const x of [-0.75, 0.75]) for (const z of [-0.2, 0.2]) m.beam('WoodDark', [x, 0, z], [x, 1.05, z], 0.04, 0.04, 5);
  // Split rounds stacked in four courses, their pale faces out.
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 6 - (row % 2); i++) {
      const x = -0.6 + i * 0.24 + (row % 2) * 0.12, y = 0.11 + row * 0.22;
      m.add('Bark', new THREE.CylinderGeometry(0.11, 0.11, 0.42, 3), { at: [x, y, 0], rot: [90, 0, 30 + m.rand() * 60], shade: 'flat' });
      m.add('WoodLight', new THREE.CylinderGeometry(0.095, 0.095, 0.44, 3), { at: [x, y, 0], rot: [90, 0, 30 + m.rand() * 60], shade: 'flat' });
    }
  m.gable('Shingle', [0, 1.02, 0], 0.75, 1.8, 0.18, 0.05);
  m.box('Steel', [0.95, 0.42, 0.25], [0.04, 0.12, 0.18], { rot: [0, 30, 0] });
  m.beam('Wood', [0.95, 0.38, 0.25], [1.0, 0.0, 0.42], 0.02, 0.02, 5);
  m.lathe('Bark', [0.95, 0, 0.2], [[0, 0], [0.24, 0], [0.22, 0.36], [0, 0.36]], 7, { shade: 50 });
  return m;
}

export const STATIONS = [
  { id: 'campfire', category: 'stations', title: 'Campfire', use: 'Cooking, warmth and a place to rest; a trail stew hangs over it.', footprint: ONE, make: campfire },
  { id: 'workbench', category: 'stations', title: 'Workbench', use: 'Carpentry: planks, handles, furniture.', footprint: ROW, make: workbench },
  { id: 'forge', category: 'stations', title: 'Forge', use: 'Smelting and smithing, with bellows and a quench tub.', footprint: SEVEN, make: forge },
  { id: 'anvil', category: 'stations', title: 'Anvil', use: 'Smithing; stands beside the forge.', footprint: ONE, make: anvil },
  { id: 'loom', category: 'stations', title: 'Loom', use: 'Weaving cloth; the Weaver’s House.', footprint: ROW, make: loom },
  { id: 'tanning-rack', category: 'stations', title: 'Tanning rack', use: 'Hides from the hunt cured into leather.', footprint: ROW, make: tanningRack },
  { id: 'quern', category: 'stations', title: 'Hand quern', use: 'Grinding grain to flour at home when the mill is not yours.', footprint: ONE, make: quern },
  { id: 'kiln', category: 'stations', title: 'Kiln', use: 'Firing clay into pots and bricks.', footprint: SEVEN, make: kiln },
  { id: 'chest', category: 'stations', title: 'Chest', use: 'Storage that keeps what you leave in it.', footprint: ONE, make: chest },
  { id: 'barrel', category: 'stations', title: 'Barrel', use: 'Storage for water, ale or salt fish.', footprint: ONE, make: barrel },
  { id: 'crate', category: 'stations', title: 'Supply crate', use: 'Loose storage and cargo to carry.', footprint: ONE, make: crate },
  { id: 'grain-sacks', category: 'stations', title: 'Grain sacks', use: 'Grain for the mill, flour from it.', footprint: LOOSE, make: grainSacks },
  { id: 'woodpile', category: 'stations', title: 'Woodpile', use: 'Split firewood under a shingle cap, with the splitting block.', footprint: ROW, make: woodpile },
];
