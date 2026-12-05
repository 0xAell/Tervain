// Things people hold. Each stands upright with its grip at the origin, the handle along +Y and the working edge toward
// +Z (the shield's face toward +X), so one hand bone can carry any of them.
import * as THREE from 'three';
import { Model } from './kit.mjs';

const GRIP = { at: [0, 0, 0], axis: '+Y', edge: '+Z' };

function axe() {
  const m = new Model('axe', { seed: 401 });
  m.beam('Wood', [0, -0.18, 0], [0, 0.66, 0], 0.024, 0.02, 6);
  m.beam('Leather', [0, -0.12, 0], [0, 0.1, 0], 0.028, 0.028, 6);
  m.extrude('IronDark', [[-0.06, 0.52], [0.05, 0.53], [0.17, 0.46], [0.2, 0.6], [0.17, 0.74], [0.05, 0.67], [-0.06, 0.68]], 0.05, { rot: [0, -90, 0] });
  m.extrude('Steel', [[0.165, 0.46], [0.2, 0.44], [0.23, 0.6], [0.2, 0.76], [0.165, 0.74], [0.2, 0.6]], 0.03, { rot: [0, -90, 0] });
  return m;
}

function pickaxe() {
  const m = new Model('pickaxe', { seed: 403 });
  m.beam('Wood', [0, -0.18, 0], [0, 0.72, 0], 0.024, 0.021, 6);
  m.beam('Leather', [0, -0.12, 0], [0, 0.1, 0], 0.028, 0.028, 6);
  m.box('IronDark', [0, 0.66, 0], [0.07, 0.1, 0.09]);
  for (const s of [-1, 1]) {
    m.beam('IronDark', [0, 0.66, 0], [0, 0.66, s * 0.2], 0.035, 0.028, 4);
    m.beam('IronDark', [0, 0.66, s * 0.2], [0, 0.6, s * 0.32], 0.028, 0.018, 4);
    m.beam('Steel', [0, 0.6, s * 0.32], [0, 0.55, s * 0.38], 0.018, 0.004, 4);
  }
  return m;
}

function hammer() {
  const m = new Model('hammer', { seed: 405 });
  m.beam('Wood', [0, -0.12, 0], [0, 0.4, 0], 0.02, 0.018, 6);
  m.beam('Leather', [0, -0.1, 0], [0, 0.08, 0], 0.025, 0.025, 6);
  m.chamfer('IronDark', [0, 0.4, 0.02], [0.07, 0.075, 0.2], 0.012);
  m.box('Steel', [0, 0.4, 0.125], [0.072, 0.077, 0.012]);
  return m;
}

function sickle() {
  const m = new Model('sickle', { seed: 407 });
  m.beam('Wood', [0, -0.08, 0], [0, 0.12, 0], 0.022, 0.02, 6);
  m.box('Iron', [0, 0.13, 0], [0.05, 0.03, 0.05]);
  const outer = [], inner = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 1.15 - 0.15;
    outer.push([Math.sin(a) * 0.19, 0.3 - Math.cos(a) * 0.17]);
    inner.push([Math.sin(a) * 0.15, 0.31 - Math.cos(a) * 0.12 + 0.02 * Math.sin(a)]);
  }
  m.extrude('Steel', [...outer, ...inner.reverse()], 0.015, { rot: [0, -90, 0] });
  return m;
}

function knife() {
  const m = new Model('knife', { seed: 409 });
  m.beam('Leather', [0, -0.06, 0], [0, 0.07, 0], 0.017, 0.015, 6);
  m.box('Bronze', [0, 0.08, 0], [0.03, 0.02, 0.05]);
  m.extrude('Steel', [[-0.016, 0.09], [0.016, 0.09], [0.018, 0.22], [0, 0.29], [-0.01, 0.24]], 0.008, { rot: [0, -90, 0] });
  return m;
}

function sword() {
  const m = new Model('sword', { seed: 411 });
  m.beam('Leather', [0, -0.09, 0], [0, 0.08, 0], 0.02, 0.018, 6);
  m.blob('Bronze', [0, -0.11, 0], [0.032, 0.035, 0.032], { detail: 0, lump: 0, shade: 'flat' });
  m.chamfer('IronDark', [0, 0.095, 0], [0.04, 0.035, 0.27], 0.008);
  m.extrude('Steel', [[-0.028, 0.11], [0.028, 0.11], [0.024, 0.8], [0, 0.88], [-0.024, 0.8]], 0.009, { rot: [0, -90, 0] });
  m.extrude('Iron', [[-0.006, 0.12], [0.006, 0.12], [0.004, 0.62], [-0.004, 0.62]], 0.011, { rot: [0, -90, 0] });
  return m;
}

function bow() {
  const m = new Model('bow', { seed: 413 });
  // The limbs bend away from the archer (+Z); the string runs straight between the nocks.
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12 - 0.5, y = t * 1.45;
    pts.push([0, y, 0.12 - 0.5 * t * t * 1.9 + Math.abs(t) * 0.12]);
  }
  for (let i = 0; i < 12; i++) {
    const t = Math.abs((i + 0.5) / 12 - 0.5);
    m.beam('Wood', pts[i], pts[i + 1], 0.024 - t * 0.024, 0.024 - t * 0.024 - 0.001, 5);
  }
  m.beam('Leather', [0, -0.08, pts[6][2]], [0, 0.08, pts[6][2]], 0.03, 0.03, 6);
  m.beam('Linen', pts[0], pts[12], 0.004, 0.004, 3);
  return m;
}

function spade() {
  const m = new Model('spade', { seed: 415 });
  m.beam('Wood', [0, -0.2, 0], [0, 0.62, 0], 0.022, 0.02, 6);
  m.beam('Wood', [0, 0.62, -0.06], [0, 0.62, 0.06], 0.016, 0.016, 5);
  m.beam('Wood', [0, 0.56, 0], [0, 0.62, -0.06], 0.015, 0.015, 4);
  m.beam('Wood', [0, 0.56, 0], [0, 0.62, 0.06], 0.015, 0.015, 4);
  m.extrude('Iron', [[-0.1, -0.2], [0.1, -0.2], [0.1, -0.42], [0.04, -0.47], [-0.04, -0.47], [-0.1, -0.42]], 0.015, { rot: [0, -90, 0] });
  m.box('IronDark', [0, -0.2, 0], [0.06, 0.06, 0.03]);
  return m;
}

function torch() {
  const m = new Model('torch', { seed: 417 });
  m.beam('Wood', [0, -0.15, 0], [0, 0.4, 0], 0.022, 0.026, 6);
  m.lathe('Linen', [0, 0.32, 0], [[0.035, 0], [0.045, 0.05], [0.045, 0.12], [0.03, 0.14]], 6, { shade: 45 });
  m.lathe('Coal', [0, 0.45, 0], [[0.03, 0], [0.035, 0.02], [0, 0.03]], 6, { shade: 'flat' });
  m.lathe('Flame', [0, 0.46, 0], [[0, 0], [0.06, 0.05], [0.045, 0.12], [0.015, 0.22], [0, 0.25]], 6, { shade: 'flat' });
  m.lathe('Ember', [0, 0.46, 0], [[0, 0], [0.04, 0.03], [0.025, 0.08], [0, 0.11]], 6, { shade: 'flat', rot: [0, 30, 0] });
  return m;
}

function cudgel() {
  const m = new Model('cudgel', { seed: 419 });
  // A knotted club: a root-end of hardwood, thick at the head, an iron band and a few studs.
  m.beam('Wood', [0, -0.14, 0], [0, 0.6, 0], 0.022, 0.048, 7);
  m.beam('Leather', [0, -0.11, 0], [0, 0.08, 0], 0.027, 0.027, 6);
  m.blob('Wood', [0, 0.6, 0], [0.054, 0.062, 0.054], { detail: 1, lump: 0.16 });
  for (const [y, a] of [[0.34, 20], [0.45, 150], [0.52, 270]]) m.blob('WoodDark', [0.04 * Math.sin((a * Math.PI) / 180), y, 0.04 * Math.cos((a * Math.PI) / 180)], [0.02, 0.026, 0.02], { detail: 0, lump: 0 });
  m.beam('Iron', [0, 0.4, 0], [0, 0.44, 0], 0.046, 0.048, 8);
  for (const a of [0, 90, 180, 270]) m.box('IronDark', [0.056 * Math.sin((a * Math.PI) / 180), 0.62, 0.056 * Math.cos((a * Math.PI) / 180)], [0.022, 0.022, 0.022], { rot: [45, a, 0] });
  return m;
}

function shield() {
  const m = new Model('shield', { seed: 421 });
  // A round board strapped to the outside of the forearm: it faces +X, so in the left hand it faces out, and its centre
  // lies back along the forearm from the fist. Bare planks, the levy's colour gone from the edge, an iron rim and boss.
  const at = [0.065, -0.04, -0.12], face = { at, rot: [0, 0, -90] };
  m.add('Wood', new THREE.LatheGeometry([[0, 0], [0.272, 0], [0.272, 0.03], [0, 0.03]].map(([r, y]) => new THREE.Vector2(r, y)), 16), { ...face, shade: 'flat' });
  m.lathe('DyeRust', at, [[0.2, 0.026], [0.2, 0.034], [0, 0.034]], 16, { rot: face.rot, shade: 'flat' });
  m.lathe('Iron', at, [[0.266, 0.033], [0.29, 0.031], [0.297, 0.015], [0.29, -0.001], [0.266, -0.003]], 16, { rot: face.rot, shade: 40 });
  m.lathe('IronDark', at, [[0.075, 0.03], [0.075, 0.042], [0.055, 0.07], [0.02, 0.082], [0, 0.083]], 12, { rot: face.rot, shade: 50 });
  // The grip the fist closes on, held off the board's back.
  m.beam('Leather', [0, -0.06, 0], [0, 0.06, 0], 0.015, 0.015, 6);
  for (const y of [-0.06, 0.06]) m.beam('Iron', [0, y, 0], [0.066, y, 0], 0.008, 0.008, 4);
  return m;
}

export const TOOLS = [
  { id: 'axe', category: 'tools', title: 'Felling axe', use: 'Fells trees and splits logs.', grip: GRIP, make: axe },
  { id: 'pickaxe', category: 'tools', title: 'Pickaxe', use: 'Breaks rock and ore.', grip: GRIP, make: pickaxe },
  { id: 'hammer', category: 'tools', title: 'Hammer', use: 'Building and smithing.', grip: GRIP, make: hammer },
  { id: 'sickle', category: 'tools', title: 'Sickle', use: 'Reaps grain, reeds and herbs.', grip: GRIP, make: sickle },
  { id: 'knife', category: 'tools', title: 'Hunting knife', use: 'Skins game and cuts cord.', grip: GRIP, make: knife },
  { id: 'sword', category: 'tools', title: 'Arming sword', use: 'The wanderer’s blade.', grip: GRIP, make: sword },
  { id: 'bow', category: 'tools', title: 'Hunting bow', use: 'Held at the grip; the limbs bend toward +Z.', grip: GRIP, make: bow },
  { id: 'spade', category: 'tools', title: 'Spade', use: 'Digs clay and tills plots.', grip: GRIP, make: spade },
  { id: 'torch', category: 'tools', title: 'Torch', use: 'Light in caves and at night.', grip: GRIP, make: torch },
  { id: 'cudgel', category: 'tools', title: 'Cudgel', use: 'A toll-jumper’s club.', grip: GRIP, make: cudgel },
  { id: 'shield', category: 'tools', title: 'Round shield', use: 'Held at the grip in the left hand, strapped along the forearm; the face toward +X, so it faces out.', grip: { ...GRIP, face: '+X' }, make: shield },
];
