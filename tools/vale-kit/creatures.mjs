// Creatures for the Vale 3D kit: the Thornback, a heavy boar-like beast of the wild country with a ridge of bone down
// its back, on a four-legged rig with its own clips (motion.mjs). The same chunky cel-shaded forms as the people.
import * as THREE from 'three';
import { chain, grounded, loft, Rigged } from './rig.mjs';
import { beastClips } from './motion.mjs';

/** A body lofted along +Z: sections { z, w, h, y } give the half-width, the half-height and the centre's height. */
const along = (sections, sides = 12, square = 2.4) => {
  const g = loft(sections.map((s) => ({ y: s.z, rx: s.w, rz: s.h, x: s.x ?? 0, z: -s.y })), sides, { square });
  return g.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
};

/** The Thornback's measures: where its joints sit, how long its legs are. */
const BEAST = {
  front: { x: 0.3, z: 0.5, top: 0.8, knee: 0.46, ankle: 0.15 },
  back: { x: 0.27, z: -0.56, top: 0.76, knee: 0.44, ankle: 0.15 },
  toe: 0.14, heel: 0.08,
};

function beastJoints() {
  const J = (name, parent, at) => ({ name, parent, at });
  const joints = [
    J('Root', null, [0, 0, 0]), J('Hips', 'Root', [0, 0.86, -0.5]), J('Spine', 'Hips', [0, 0.88, -0.05]), J('Chest', 'Spine', [0, 0.94, 0.4]),
    J('Neck', 'Chest', [0, 0.97, 0.74]), J('Head', 'Neck', [0, 0.95, 0.9]), J('Jaw', 'Head', [0, 0.8, 0.98]),
    J('Tail', 'Hips', [0, 0.9, -0.94]), J('TailTip', 'Tail', [0, 0.8, -1.18]),
  ];
  for (const [end, parent] of [['Front', 'Chest'], ['Back', 'Hips']])
    for (const [side, s] of [['Left', 1], ['Right', -1]]) {
      const l = BEAST[end.toLowerCase()], x = s * l.x, leg = `${end}${side}`;
      joints.push(J(`${leg}UpperLeg`, parent, [x, l.top, l.z]), J(`${leg}LowerLeg`, `${leg}UpperLeg`, [x, l.knee, l.z]), J(`${leg}Foot`, `${leg}LowerLeg`, [x, l.ankle, l.z]));
    }
  return joints;
}

function thornback() {
  const m = new Rigged('thornback', { seed: 907, rig: 'quadruped', joints: beastJoints() });
  const body = chain([['Hips', -9], ['Spine', -0.22], ['Chest', 0.2], ['Neck', 0.7], ['Head', 0.86]], (p) => p[2], [0.16, 0.16, 0.07, 0.05]);
  const at = (p) => () => body(p);

  // The barrel of the body, high at the shoulders, with a paler belly under it.
  m.add('BeastHide', along([
    { z: -1.0, w: 0.18, h: 0.18, y: 0.86 }, { z: -0.9, w: 0.33, h: 0.3, y: 0.85 }, { z: -0.6, w: 0.4, h: 0.35, y: 0.86 }, { z: -0.2, w: 0.42, h: 0.37, y: 0.88 },
    { z: 0.2, w: 0.45, h: 0.43, y: 0.94 }, { z: 0.52, w: 0.42, h: 0.43, y: 0.97 }, { z: 0.78, w: 0.31, h: 0.32, y: 0.95 }, { z: 0.9, w: 0.24, h: 0.26, y: 0.92 },
  ]), { skin: body, shade: 'smooth' });
  m.add('BeastBelly', along([{ z: -0.72, w: 0.24, h: 0.14, y: 0.6 }, { z: -0.2, w: 0.32, h: 0.17, y: 0.58 }, { z: 0.3, w: 0.33, h: 0.18, y: 0.6 }, { z: 0.62, w: 0.24, h: 0.15, y: 0.66 }], 10), { skin: body, shade: 'smooth' });
  // A shaggy ridge along the top, and the thorns of bone through it, tallest over the shoulders.
  m.add('Fur', along([{ z: -0.85, w: 0.12, h: 0.06, y: 1.12 }, { z: -0.3, w: 0.16, h: 0.08, y: 1.22 }, { z: 0.35, w: 0.2, h: 0.1, y: 1.34 }, { z: 0.75, w: 0.15, h: 0.07, y: 1.22 }], 8, 2), { skin: body, shade: 'smooth' });
  const ridge = [[-0.8, 1.13, 0.1], [-0.6, 1.17, 0.13], [-0.38, 1.21, 0.16], [-0.16, 1.26, 0.2], [0.06, 1.31, 0.25], [0.28, 1.37, 0.3], [0.48, 1.38, 0.27], [0.66, 1.3, 0.2], [0.8, 1.22, 0.13]];
  for (const [i, [z, y, h]] of ridge.entries()) {
    m.beam('Bone', [0, y - 0.04, z], [0, y + h, z - 0.4 * h], 0.05 + 0.1 * h, 0.006, 5, { skin: at([0, y, z]), shade: 'flat' });
    if (i % 2 === 0 && i > 0 && i < 8)
      for (const s of [-1, 1]) m.beam('Bone', [s * 0.12, y - 0.07, z], [s * (0.12 + 0.35 * h), y + 0.45 * h, z - 0.35 * h], 0.035 + 0.05 * h, 0.005, 4, { skin: at([s * 0.12, y, z]), shade: 'flat' });
  }

  // The tail: short and thick, ending in a knot of thorns.
  const tail = chain([['Hips', -9], ['Tail', 0.92], ['TailTip', 1.12]], (p) => -p[2], [0.05, 0.08]);
  m.add('BeastHide', along([{ z: -1.32, w: 0.05, h: 0.05, y: 0.74 }, { z: -1.18, w: 0.08, h: 0.08, y: 0.8 }, { z: -0.98, w: 0.11, h: 0.11, y: 0.88 }, { z: -0.86, w: 0.12, h: 0.12, y: 0.9 }], 8, 2), { skin: tail, shade: 'smooth' });
  m.on('TailTip', () => {
    for (const [dx, dy] of [[0, 1], [0.8, -0.5], [-0.8, -0.5]]) m.beam('Bone', [0, 0.75, -1.26], [0.09 * dx, 0.75 + 0.09 * dy, -1.36], 0.035, 0.005, 4);
  });

  // The head: a heavy wedge with a broad snout, small burning eyes under a ridge of brow, and a jaw with tusks.
  m.on('Head', () => {
    m.add('BeastHide', along([
      { z: 0.8, w: 0.25, h: 0.25, y: 0.97 }, { z: 0.98, w: 0.27, h: 0.24, y: 0.95 }, { z: 1.16, w: 0.21, h: 0.18, y: 0.88 }, { z: 1.3, w: 0.16, h: 0.14, y: 0.83 }, { z: 1.36, w: 0.15, h: 0.13, y: 0.82 },
    ]), { shade: 'smooth' });
    m.add('BeastBelly', new THREE.CylinderGeometry(0.135, 0.15, 0.06, 10), { at: [0, 0.82, 1.37], rot: [90, 0, 0], scale: [1, 1, 0.82], shade: 40 });
    for (const s of [-1, 1]) {
      m.box('Coal', [s * 0.05, 0.84, 1.403], [0.04, 0.05, 0.01]);
      m.blob('BeastHide', [s * 0.16, 1.085, 1.06], [0.1, 0.05, 0.09], { detail: 1, lump: 0.08, rot: [0, 0, s * 12] });
      m.blob('GlowAmber', [s * 0.2, 1.02, 1.1], [0.036, 0.03, 0.04], { detail: 1, lump: 0 });
      m.extrude('BeastHide', [[0, 0], [0.13, 0.02], [0.06, 0.1]], 0.04, { at: [s * 0.16, 1.14, 0.86], rot: [0, s * 50, s * 30] });
    }
  });
  m.on('Jaw', () => {
    m.add('BeastBelly', along([{ z: 0.9, w: 0.2, h: 0.08, y: 0.78 }, { z: 1.12, w: 0.17, h: 0.07, y: 0.72 }, { z: 1.28, w: 0.12, h: 0.05, y: 0.7 }], 8), { shade: 'smooth' });
    for (const s of [-1, 1]) {
      const pts = [[s * 0.12, 0.72, 1.2], [s * 0.19, 0.82, 1.27], [s * 0.22, 0.95, 1.24], [s * 0.2, 1.03, 1.17]];
      const r = [0.04, 0.03, 0.018, 0.005];
      for (let i = 0; i < pts.length - 1; i++) m.beam('Bone', pts[i], pts[i + 1], r[i], r[i + 1], 6, { shade: 50 });
    }
  });

  // Four short pillars of legs; the hind ones heavy at the haunch. Each foot a split hoof with claws of bone.
  for (const [end, parent] of [['Front', 'Chest'], ['Back', 'Hips']])
    for (const [side, s] of [['Left', 1], ['Right', -1]]) {
      const l = BEAST[end.toLowerCase()], x = s * l.x, leg = `${end}${side}`, big = end === 'Back' ? 1.12 : 1;
      const skin = chain([[parent, -9], [`${leg}UpperLeg`, -(l.top + 0.06)], [`${leg}LowerLeg`, -l.knee], [`${leg}Foot`, -l.ankle]], (p) => -p[1], [0.06, 0.05, 0.03]);
      m.add('BeastHide', loft([
        { y: l.top + 0.16, rx: 0.14 * big, rz: 0.18 * big, x, z: l.z }, { y: l.top - 0.05, rx: 0.155 * big, rz: 0.19 * big, x, z: l.z }, { y: l.knee + 0.06, rx: 0.125, rz: 0.135, x, z: l.z },
        { y: l.knee - 0.04, rx: 0.115, rz: 0.125, x, z: l.z }, { y: l.ankle + 0.02, rx: 0.1, rz: 0.105, x, z: l.z },
      ], 8, { square: 2.3 }), { skin, shade: 'smooth' });
      if (end === 'Back') m.blob('BeastHide', [x * 0.95, l.top + 0.02, l.z - 0.04], [0.16, 0.24, 0.24], { detail: 1, lump: 0.04, skin: (p) => [[parent, 0.45], [`${leg}UpperLeg`, 0.55]] });
      m.on(`${leg}Foot`, () => {
        m.chamfer('BeastHide', [x, 0.075, l.z + 0.035], [0.24, 0.15, 0.29], 0.045);
        m.box('Coal', [x, 0.01, l.z + 0.035], [0.22, 0.02, 0.27]);
        for (const dx of [-0.07, 0, 0.07]) m.beam('Bone', [x + dx, 0.055, l.z + 0.15], [x + dx * 1.15, 0.008, l.z + 0.24], 0.03, 0.005, 4, { shade: 'flat' });
      });
    }

  m.clips = beastClips(BEAST);
  grounded(m, ['Run']);
  return m;
}

export const CREATURES = [
  {
    id: 'thornback', category: 'enemies', title: 'Thornback', use: 'A heavy beast of the wild country: a ridge of bone down its back, tusks, eyes like coals. It charges. Enemy: hp 110, reach 2.9 m.',
    footprint: null, rigged: { rig: 'quadruped', capsule: { radius: 0.6, height: 2.6, axis: 'z', centre: [0, 0.8, 0] } }, make: thornback,
  },
];
