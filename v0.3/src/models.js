import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { riverTrout } from './river-models.js';
import { dressSurface, finish, paintGeometry } from './art.js';
import { castGesture } from './combat-effects.js';

const materials = new Map();
export function material(name) {
  if (!materials.has(name))
    materials.set(name, dressSurface(new T.MeshStandardMaterial(finish(name))));
  return materials.get(name);
}
const boxGeo = new T.BoxGeometry(),
  stoneGeo = new T.IcosahedronGeometry(1, 0);
export function part(parent, geo, color, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new T.Mesh(geo, material(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.tervainPart = true;
  parent.add(m);
  return m;
}
export function box(p, c, x, y, z, w, h, d) {
  return part(p, boxGeo, c, x, y, z, w, h, d);
}
function post(p, c, x, y, z, rb, rt, h, n = 8) {
  return part(p, new T.CylinderGeometry(rt, rb, h, n), c, x, y, z);
}
export function beam(p, c, a, b, width, depth = width) {
  const av = new T.Vector3(...a),
    bv = new T.Vector3(...b),
    v = bv.clone().sub(av);
  const m = box(p, c, 0, 0, 0, width, v.length(), depth);
  m.position.copy(av).lerp(bv, 0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  return m;
}
const lampGlass = material('Flame');
const windowGlass = material('Window');
const forward = new T.Vector3(0, 0, 1);

function markEmitter(parent, kind, position, outward) {
  const emitter = new T.Object3D();
  emitter.userData.lightKind = kind;
  emitter.position.fromArray(position);
  if (outward) emitter.quaternion.setFromUnitVectors(forward, new T.Vector3(...outward));
  parent.add(emitter);
}

export function fixtureEmitters(root) {
  const emitters = [];
  root.traverse((object) => {
    if (object.userData.lightKind) emitters.push(object);
  });
  return emitters;
}

export function lantern(p, x, y, z, size = 1) {
  const lamp = new T.Group();
  lamp.userData.lightKind = 'lantern';
  lamp.position.set(x, y, z);
  lamp.scale.setScalar(size);
  p.add(lamp);
  const pane = post(lamp, 'Flame', 0, 0, 0, 0.145, 0.11, 0.31, 6);
  pane.material = lampGlass;
  post(lamp, 'IronDark', 0, -0.185, 0, 0.085, 0.157, 0.09, 6);
  post(lamp, 'WoodDark', 0, 0.19, 0, 0.185, 0.071, 0.12, 6);
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3])
    box(lamp, 'WoodDark', 0.119 * Math.cos(a), 0, 0.119 * Math.sin(a), 0.018, 0.31, 0.018);
  return lamp;
}
const wood = 'Wood',
  beamDark = 'WoodDark',
  plank = 'WoodLight',
  stone = 'Stone';
function cottage(p, variant) {
  box(p, 'Cobble', 0, 0.25, 0, 4.25, 0.5, 3.25);
  box(p, 'Plaster', 0, 1.43, 0, 3.95, 2.4, 3.04);
  for (const x of [-1.88, 0, 1.88])
    for (const z of [-1.55, 1.55]) box(p, beamDark, x, 1.5, z, 0.15, 2.4, 0.14);
  for (const z of [-1.57, 1.57]) {
    box(p, wood, 0, 0.65, z, 4, 0.15, 0.13);
    box(p, wood, 0, 2.53, z, 4, 0.18, 0.15);
    beam(p, wood, [-1.82, 0.72, z], [-0.1, 2.45, z], 0.12);
    beam(p, wood, [0.1, 2.45, z], [1.82, 0.72, z], 0.12);
  }
  box(p, 'WoodDark', 0.9, 1.04, 1.61, 0.78, 1.58, 0.13);
  box(p, 'Wood', 0.9, 1.02, 1.7, 0.63, 1.45, 0.07);
  for (const x of [-0.9, 0.92]) {
    box(p, beamDark, x, 1.75, -1.56, 0.77, 0.78, 0.14);
    box(p, 'Window', x, 1.75, -1.64, 0.55, 0.56, 0.04).material = windowGlass;
    markEmitter(p, 'window', [x, 1.75, -1.66], [0, 0, -1]);
    box(p, beamDark, x, 1.75, -1.69, 0.07, 0.57, 0.03);
  }
  box(p, beamDark, -0.95, 1.65, 1.6, 0.68, 0.67, 0.13);
  box(p, 'Window', -0.95, 1.65, 1.68, 0.49, 0.46, 0.03).material = windowGlass;
  markEmitter(p, 'window', [-0.95, 1.65, 1.70], [0, 0, 1]);
  for (const side of [-1, 1]) {
    box(p, variant === 1 ? 'SageCloth' : 'Wood', -0.95 + side * 0.45, 1.65, 1.69, 0.19, 0.64, 0.07);
  }
  box(p, 'Stone', 0.91, 0.24, 1.83, 1.02, 0.25, 0.51);
  for (const side of [-1, 1]) {
    const x = side * 1.99;
    box(p, beamDark, x, 1.56, 0, 0.14, 0.85, 0.83);
    box(p, 'Window', x + side * 0.08, 1.57, 0, 0.055, 0.61, 0.57).material = windowGlass;
    markEmitter(p, 'window', [x + side * 0.11, 1.57, 0], [side, 0, 0]);
    box(p, beamDark, x + side * 0.12, 1.55, 0, 0.045, 0.63, 0.064);
    box(p, wood, x + side * 0.115, 1.1, 0, 0.25, 0.11, 0.98);
  }
  const tiles = [
    ['Shingle', 'ShingleLight', 'ShingleLight', 'ShingleDark'],
    ['Slate', 'SlateLight', 'SlateLight', 'Slate'],
    ['ShingleDark', 'Shingle', 'ShingleDark', 'Shingle'],
  ][variant];
  const cross = new T.Shape();
  cross.moveTo(-1.85, 0);
  cross.lineTo(1.85, 0);
  cross.lineTo(0, 1.62);
  cross.closePath();
  const roof = new T.ExtrudeGeometry(cross, { depth: 4.6, bevelEnabled: false });
  roof.rotateY(Math.PI / 2);
  roof.translate(-2.3, 2.6, 0);
  part(p, roof, 'Shingle', 0, 0, 0);
  for (const side of [-1, 1])
    for (let row = 0; row < 5; row++) {
      const z = side * (0.24 + row * 0.36),
        y = 4.2 - Math.abs(z) * 0.875;
      for (let col = 0; col < 7 + (row % 2); col++) {
        const left = Math.max(-2.28, -2.28 + (col - (row % 2) * 0.5) * 0.652);
        const right = Math.min(2.28, -2.28 + (col + 1 - (row % 2) * 0.5) * 0.652);
        const grain = Math.abs(Math.sin((col + 2) * 23.73 + row * 7.41 + side * 1.6));
        const m = box(
          p,
          tiles[Math.min(3, Math.floor(grain * 4))],
          (left + right) / 2,
          y + 0.018,
          z,
          right - left - 0.012,
          0.12,
          0.56,
        );
        m.rotation.x = side * 0.72;
      }
    }
  for (const x of [-2.31, 2.31]) {
    for (const z of [-1.88, 1.88]) beam(p, wood, [x, 4.24, 0], [x, 2.61, z], 0.12, 0.16);
  }
  box(p, 'WoodDark', 0, 4.24, 0, 4.7, 0.17, 0.21);
  if (variant !== 2) {
    // Each masonry course steps toward a flue outside the gable verge and clear of the window.
    const flueX = -2.64, flueZ = -0.96;
    const chimney = new T.Group();
    chimney.name = 'Cottage chimney';
    p.add(chimney);
    box(chimney, 'Cobble', -2.19, 0.83, flueZ, 0.64, 1.66, 0.74);
    box(chimney, stone, -2.30, 1.75, flueZ, 0.64, 0.22, 0.68);
    box(chimney, 'Cobble', -2.42, 1.94, flueZ, 0.60, 0.22, 0.63);
    box(chimney, stone, flueX, 3.25, flueZ, 0.43, 2.47, 0.55);
    for (const side of [-1, 1]) {
      box(chimney, 'StoneDark', flueX + side * 0.225, 4.56, flueZ, 0.14, 0.19, 0.69);
      box(chimney, 'StoneDark', flueX, 4.56, flueZ + side * 0.275, 0.31, 0.19, 0.14);
    }
    box(chimney, 'Coal', flueX, 4.49, flueZ, 0.34, 0.022, 0.46);
  }
  beam(p, beamDark, [1.42, 2.15, 1.62], [1.42, 2.15, 1.99], 0.07);
  lantern(p, 1.42, 1.94, 1.98, 0.82);
  if (variant === 1) {
    for (const x of [-1.65, 1.65]) box(p, beamDark, x, 1.0, 2.0, 0.12, 1.85, 0.12);
    const awning = box(p, 'Cloak', 0, 2.05, 1.83, 3.65, 0.14, 0.9);
    awning.rotation.x = 0.13;
  } else if (variant === 2) {
    box(p, beamDark, -1.56, 1.33, 1.78, 0.14, 1.68, 0.16);
    beam(p, wood, [-1.55, 2.17, 1.78], [-0.58, 2.17, 1.78], 0.085);
    box(p, 'Driftwood', -1.0, 1.91, 1.78, 0.53, 0.45, 0.08);
  }
}
function tower(p) {
  box(p, 'Cobble', 0, 0.13, 0, 1.8, 0.26, 1.18);
  for (const x of [-0.62, 0.62])
    for (const z of [-0.31, 0.31]) box(p, wood, x, 1.44, z, 0.18, 2.7, 0.19);
  beam(p, beamDark, [-0.62, 0.3, -0.32], [0.62, 1.87, -0.32], 0.12);
  box(p, beamDark, 0, 2.75, 0, 1.7, 0.23, 1.08);
  post(p, 'Bronze', 0, 2.12, 0, 0.37, 0.16, 0.6, 12);
  post(p, 'Gold', 0, 1.84, 0, 0.43, 0.37, 0.11, 12);
  post(p, 'WoodDark', 0, 1.72, 0, 0.085, 0.085, 0.18);
  const roof = part(p, new T.ConeGeometry(1.34, 0.82, 4), 'Cloak', 0, 3.23, 0, 1, 1, 0.75);
  roof.rotation.y = Math.PI / 4;
}
function bridge(p, built) {
  const n = 17;
  for (const z of [-0.79, 0.79]) {
    if (built) box(p, beamDark, 0, 0.16, z, 8.8, 0.22, 0.27);
    else for (const sign of [-1, 1]) box(p, beamDark, sign * 3.34, 0.15, z, 2.15, 0.22, 0.27);
    for (const x of [-4.12, -2.15, 2.15, 4.12]) {
      const lean = box(p, wood, x, 0.65, z * 1.21, 0.16, 1.35, 0.17);
      lean.rotation.z = built ? 0 : 0.035 * Math.sign(x);
      const railHeight = Math.abs(x) > 3 ? 1.12 : 0.98;
      for (const offset of [-0.048, 0.015, 0.078]) {
        const binding = post(p, 'Rope', x, railHeight + offset, z * 1.21, 0.132, 0.132, 0.045);
        binding.rotation.y = Math.PI / 8;
      }
    }
    for (const s of [-1, 1])
      beam(p, plank, [s * 4.13, 1.12, z * 1.22], [s * 2.15, 0.98, z * 1.22], 0.09);
    if (built) beam(p, plank, [-2.15, 0.98, z * 1.22], [2.15, 0.98, z * 1.22], 0.09);
  }
  for (let i = 0; i < n; i++) {
    if (!built && i > 3 && i < 13) continue;
    const x = (i - 8) * 0.51,
      board = box(p, i % 3 ? 'WoodLight' : 'Driftwood', x, 0.37, 0, 0.47, 0.13, 1.78);
    if (!built && (i === 3 || i === 13)) board.rotation.z = i === 3 ? -0.2 : 0.24;
    for (const side of [-1, 1]) post(p, 'IronDark', x, 0.441, side * 0.72, 0.037, 0.033, 0.015, 6);
  }
}
function ferrySkiff(p) {
  const stations = [
    [-1.65, 0.06, 0.49],
    [-1.06, 0.37, 0.4],
    [-0.2, 0.54, 0.39],
    [0.87, 0.43, 0.42],
    [1.66, 0.035, 0.63],
  ];
  for (const side of [-1, 1]) {
    for (let i = 1; i < stations.length; i++) {
      const [x, w, h] = stations[i - 1],
        [end, width, rise] = stations[i];
      const a = [x, 0.055, side * w * 0.61],
        b = [end, 0.055, side * width * 0.61],
        c = [x, h, side * w],
        d = [end, rise, side * width];
      const panel = new T.BufferGeometry();
      panel.setAttribute(
        'position',
        new T.Float32BufferAttribute([...a, ...c, ...b, ...c, ...d, ...b], 3),
      );
      panel.computeVertexNormals();
      const hull = part(p, panel, 'Wood', 0, 0, 0);
      hull.material = skiffPlanking;
      beam(p, 'WoodLight', c, d, 0.07);
      beam(p, 'Wood', [x, h * 0.6, side * w * 0.83], [end, rise * 0.6, side * width * 0.83], 0.034);
    }
  }
  box(p, 'BarkPine', 0, 0.085, 0, 2.15, 0.1, 0.61);
  for (const x of [-0.68, 0.5]) box(p, 'WoodLight', x, 0.36, 0, 0.23, 0.08, 0.83);
  // A coil of the same hemp used on the bridge rests on the forward thwart.
  for (let i = 0; i < 3; i++) {
    const coil = part(
      p,
      new T.TorusGeometry(0.075 + i * 0.035, 0.018, 5, 12),
      'Rope',
      0.5,
      0.419 + i * 0.006,
      0.035,
    );
    coil.rotation.x = Math.PI / 2;
    coil.scale.y = 0.73;
  }
  beam(p, 'Driftwood', [-1.12, 0.43, -0.35], [0.76, 0.53, 0.37], 0.062);
  beam(p, 'WoodDark', [-1.22, 0.32, 0], [-1.22, 1.04, 0], 0.065);
  beam(p, 'WoodDark', [-1.22, 1.04, 0], [-1.01, 1.04, 0], 0.052);
  lantern(p, -1.025, 0.88, 0, 0.64);
}
const skiffPlanking = dressSurface(
  new T.MeshStandardMaterial({ ...finish('WoodDark'), side: T.DoubleSide }),
);
function tree(p, key) {
  const pine = key === 'pine',
    birch = key === 'birch';
  post(
    p,
    birch ? 'BirchBark' : pine ? 'BarkPine' : 'Bark',
    0,
    1.5,
    0,
    birch ? 0.18 : 0.29,
    0.12,
    3.1,
  );
  if (birch)
    for (const y of [0.57, 1.12, 1.84, 2.25])
      box(p, 'BirchMark', 0.015, y, 0.13, 0.16, 0.045, 0.035);
  if (pine)
    for (let i = 0; i < 3; i++)
      part(
        p,
        new T.ConeGeometry(1.68 - 0.28 * i, 2.75, 8),
        ['LeafPine', 'LeafPine', 'FirTip'][i],
        0,
        2.5 + 0.9 * i,
        0,
      );
  else
    for (let i = 0; i < 6; i++) {
      const a = i * 2.39,
        rad = i === 0 ? 0 : 1.04;
      part(
        p,
        stoneGeo,
        birch ? 'LeafBirch' : ['LeafOakDeep', 'LeafOak', 'Moss'][i % 3],
        Math.sin(a) * rad,
        3.3 + Math.cos(a) * 0.48,
        Math.cos(a) * rad,
        1.61,
        1.3,
        1.49,
      );
    }
}
function person(p, key) {
  const guard = key === 'guard',
    ferryman = key === 'ferryman',
    reeve = key === 'reeve';
  const coat = {
    guard: 'Iron',
    ferryman: 'Ochre',
    reeve: 'ClothRed',
    traveler: 'Cloak',
  }[key];
  box(p, 'Leather', -0.16, 0.48, 0, 0.22, 0.9, 0.25);
  box(p, 'Leather', 0.16, 0.48, 0, 0.22, 0.9, 0.25);
  post(p, coat, 0, 1.08, 0, 0.41, 0.31, 0.79, 6);
  part(p, stoneGeo, guard ? 'Steel' : 'Skin', 0, 1.67, 0, 0.26, 0.3, 0.24);
  if (reeve) {
    part(p, stoneGeo, 'HairBrown', 0, 1.83, -0.04, 0.26, 0.19, 0.24);
    part(p, stoneGeo, 'HairBrown', 0, 1.68, -0.23, 0.16, 0.15, 0.15);
  } else {
    const hat = part(
      p,
      new T.ConeGeometry(0.37, 0.34, 6),
      guard ? 'IronDark' : ferryman ? 'SlateWool' : 'Cloak',
      0,
      1.93,
      0,
    );
    hat.rotation.z = -0.12;
  }
  for (const side of [-1, 1]) {
    const x = side * 0.34;
    box(p, key === 'traveler' ? 'SageCloth' : coat, x, 1.22, 0.04, 0.19, 0.38, 0.22);
    box(p, guard ? 'IronDark' : 'Leather', x, 0.98, 0.12, 0.15, 0.22, 0.17);
  }
  if (ferryman) {
    part(p, stoneGeo, 'Whiskers', 0, 1.54, 0.16, 0.19, 0.18, 0.12);
    const rope = part(p, new T.TorusGeometry(0.13, 0.031, 5, 12), 'Rope', -0.34, 0.84, 0.18);
    rope.scale.y = 1.3;
  } else if (reeve) {
    box(p, 'Leather', -0.32, 0.97, 0.21, 0.25, 0.32, 0.07);
    box(p, 'Linen', -0.32, 0.98, 0.22, 0.23, 0.29, 0.068);
    part(p, stoneGeo, 'Brass', 0, 1.25, 0.27, 0.08, 0.08, 0.03);
  } else {
    box(p, 'Steel', -0.34, 0.65, 0.19, 0.071, 0.55, 0.035);
    box(p, 'Bronze', -0.34, 0.93, 0.19, 0.23, 0.041, 0.065);
    if (guard) {
      box(p, 'Plum', 0.36, 1.1, 0.18, 0.42, 0.64, 0.092);
      box(p, 'Gold', 0.36, 1.1, 0.231, 0.053, 0.55, 0.023);
      box(p, 'Visor', 0, 1.68, 0.226, 0.28, 0.057, 0.031);
    }
  }
}
export function placeholder(key, variant = 0) {
  if (key === 'riverTrout') return riverTrout();
  const p = new T.Group();
  switch (key) {
    case 'reedhouse':
    case 'posthouse':
    case 'cottage':
      cottage(p, key === 'reedhouse' ? 1 : key === 'posthouse' ? 2 : variant);
      break;
    case 'bell':
      tower(p);
      break;
    case 'bridgeBroken':
    case 'bridgeBuilt':
      bridge(p, key === 'bridgeBuilt');
      break;
    case 'pine':
    case 'birch':
    case 'oak':
      tree(p, key);
      break;
    case 'ferryman':
    case 'reeve':
    case 'traveler':
    case 'guard':
      person(p, key);
      break;
    case 'timber':
      for (let i = 0; i < 5; i++) {
        const top = i >= 3,
          z = top ? (i - 3.5) * 0.34 : (i - 1) * 0.34,
          y = top ? 0.45 : 0.16,
          length = 1.8 + (i % 3) * 0.16;
        const x = ((i % 2) - 0.5) * 0.23,
          log = post(p, ['Bark', 'Wood', 'Bark'][i % 3], x, y, z, 0.17, 0.15, length, 8);
        log.rotation.z = Math.PI * 0.5;
        for (const end of [-1, 1]) {
          const cut = post(
            p,
            'WoodLight',
            x + end * (length / 2 + 0.005),
            y,
            z,
            0.137,
            0.137,
            0.015,
            8,
          );
          cut.rotation.z = Math.PI * 0.5;
        }
      }
      break;
    case 'rush':
      for (let i = 0; i < 19; i++) {
        const a = i * 2.4,
          r = 0.17 + (i % 4) * 0.1,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r,
          y = 0.6 + (i % 5) * 0.13;
        beam(p, 'Herb', [x, 0, z], [x + Math.cos(a) * 0.24, y, z + Math.sin(a) * 0.24], 0.035);
        if (i % 3 === 0)
          post(
            p,
            'Cattail',
            x + Math.cos(a) * 0.24,
            y,
            z + Math.sin(a) * 0.24,
            0.055,
            0.046,
            0.22,
            5,
          );
      }
      break;
    case 'skiff':
      ferrySkiff(p);
      break;
    case 'bench':
      box(p, plank, 0, 0.87, 0, 1.8, 0.14, 0.86);
      for (const x of [-0.67, 0.67])
        for (const z of [-0.3, 0.3]) box(p, wood, x, 0.4, z, 0.15, 0.8, 0.15);
      break;
    case 'barrel':
      post(p, wood, 0, 0.48, 0, 0.37, 0.35, 0.95);
      break;
    case 'crate':
      box(p, plank, 0, 0.35, 0, 0.81, 0.7, 0.73);
      break;
    case 'copper':
      part(p, stoneGeo, 'StoneDark', 0, 0.34, 0, 0.74, 0.53, 0.65);
      part(p, stoneGeo, 'Copper', 0.18, 0.55, 0.19, 0.33, 0.34, 0.27);
      part(p, stoneGeo, 'Verdigris', -0.13, 0.36, 0.31, 0.18, 0.17, 0.13);
      break;
    case 'stump':
      post(p, 'BarkPine', 0, 0.19, 0, 0.28, 0.22, 0.36, 9);
      post(p, 'WoodLight', 0, 0.38, 0, 0.20, 0.20, 0.026, 9);
      break;
    case 'campfire':
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        part(p, stoneGeo, stone, 0.33 * Math.sin(a), 0.09, 0.33 * Math.cos(a), 0.16, 0.13, 0.14);
      }
      beam(p, 'Coal', [-0.19, 0.10, -0.21], [0.19, 0.18, 0.21], 0.10);
      beam(p, 'Bark', [-0.19, 0.12, 0.23], [0.18, 0.22, -0.22], 0.10);
      post(p, 'Ember', 0, 0.34, 0.01, 0.15, 0.02, 0.29, 5);
      post(p, 'Flame', -0.01, 0.28, 0.04, 0.09, 0.01, 0.24, 5);
      markEmitter(p, 'fire', [0, 0.34, 0.01]);
      break;
    case 'fence':
      for (const side of [-1, 1])
        post(p, 'WoodDark', 0.56 * side, 0.43, 0, 0.075, 0.06, 0.86, 6);
      beam(p, 'WoodLight', [-0.58, 0.61, 0], [0.58, 0.61, 0], 0.082);
      beam(p, 'Wood', [-0.58, 0.33, 0], [0.58, 0.33, 0], 0.082);
      break;
    case 'shrub':
    case 'nettle':
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          reach = i ? 0.3 : 0;
        const leaf = part(
          p,
          stoneGeo,
          i % 2 ? 'Herb' : 'LeafShade',
          Math.cos(a) * reach,
          key === 'shrub' ? 0.28 : 0.19,
          Math.sin(a) * reach,
          0.19,
          key === 'shrub' ? 0.26 : 0.18,
          0.12,
        );
        leaf.rotation.set(0, -a, key === 'nettle' ? -0.53 : -0.15);
      }
      break;
    case 'sign':
      post(p, 'WoodDark', 0, 0.85, 0, 0.09, 0.075, 1.7);
      beam(p, 'WoodDark', [0, 1.41, 0], [0, 1.41, -0.29], 0.065);
      lantern(p, 0, 1.27, -0.29, 0.57);
      for (const side of [-1, 1]) {
        const y = 1.4 + side * 0.13;
        box(p, 'WoodLight', side * 0.21, y, 0.065, 0.69, 0.17, 0.077);
        box(p, 'Ochre', side * 0.46, y, 0.107, 0.07, 0.13, 0.012);
      }
      break;
    default:
      part(p, stoneGeo, stone, 0, 0.24, 0, 0.84, 0.52, 0.69);
  }
  const bounds = new T.Box3().setFromObject(p);
  p.updateMatrixWorld(true);
  p.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.geometry = mesh.geometry.clone();
    paintGeometry(mesh.geometry, mesh.material.userData.swatch, mesh.matrixWorld, bounds);
  });
  return p;
}

// Walk and Run plant at the midpoint and wrap of their authored clips.
export function sampleFootContact(gait, locomotion) {
  const planted = locomotion ? Math.floor(2 * gait.action.time / gait.action.getClip().duration) % 2 : null;
  gait.footContact = gait.plantedFoot != null && planted !== gait.plantedFoot ? planted : null;
  gait.plantedFoot = planted;
}

export async function fetchModelBytes(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (response.ok) return await response.arrayBuffer();
      if (response.status !== 408 && response.status !== 429 && response.status < 500) return null;
    } catch (error) {
      if (!(error instanceof TypeError) && error.name !== 'TimeoutError' && error.name !== 'AbortError') throw error;
    }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 220));
  }
  return null;
}

export class Models {
  constructor(slots) {
    this.slots = slots;
    this.templates = new Map();
    this.failures = [];
    this.objects = [];
  }
  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(
      Object.entries(this.slots)
        .filter(([, v]) => v.url)
        .map(async ([key, v]) => {
          try {
            const url = new URL(v.url, document.baseURI);
            const bytes = await fetchModelBytes(url);
            if (!bytes) throw Error('Model download unavailable');
            const gltf = await loader.parseAsync(bytes, new URL('.', url).href);
            const shared = new Set();
            gltf.scene.traverse((o) => {
              if (o.isMesh) for (const m of [].concat(o.material)) shared.add(m);
            });
            const roofed = ['cottage', 'reedhouse', 'bell', 'posthouse'].includes(key);
            for (const m of shared) {
              dressSurface(m, roofed);
              if (key === 'reedhouse' && m.name === 'Vale_Glass') {
                m.emissive.copy(windowGlass.emissive);
                m.emissiveIntensity = windowGlass.emissiveIntensity;
              }
            }
            // Catalogue markers share the model's baked coordinates before normalization and yaw.
            for (const { kind, position, outward } of v.emitters ?? [])
              markEmitter(gltf.scene, kind, position, outward);
            this.templates.set(key, gltf);
          } catch {
            this.failures.push(key);
          }
        }),
    );
  }
  make(key, { animated = false, variant = 0, tracked = true } = {}) {
    const slot = this.slots[key],
      gltf = this.templates.get(key),
      outer = new T.Group();
    const model = gltf
      ? animated
        ? cloneSkeleton(gltf.scene)
        : gltf.scene.clone(true)
      : placeholder(key, variant);
    const bounds = new T.Box3().setFromObject(model),
      size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    // Bridge dimensions are defined by the walking deck. Other slots use authored height in metres.
    const scale = key.startsWith('bridge')
      ? 8.8 / Math.max(0.01, size.x)
      : slot.height / Math.max(size.y, 0.01);
    const inner = new T.Group();
    inner.scale.setScalar(scale);
    model.position.x -= center.x;
    model.position.y -= bounds.min.y;
    model.position.z -= center.z;
    inner.add(model);
    inner.rotation.y = slot.yaw ?? 0;
    outer.add(inner);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    outer.userData.slot = key;
    outer.userData.source = gltf ? 'catalogue' : 'placeholder';
    if (animated && gltf?.animations.length) {
      const mixer = new T.AnimationMixer(model),
        actions = {};
      for (const [name, clipName] of Object.entries(slot.clips ?? {})) {
        const clip = T.AnimationClip.findByName(gltf.animations, clipName);
        if (clip) actions[name] = mixer.clipAction(clip);
      }
      if (key === 'ferryman' && !actions.walk) {
        const walk = this.templates.get('reeve')?.animations.find(clip => clip.name === 'Walk');
        // These two Vale rigs share bone axes. Keep Torren’s own proportions and bind positions.
        const rotations = walk?.tracks.filter(track => track.name.endsWith('.quaternion'));
        if (rotations?.length) actions.walk = mixer.clipAction(new T.AnimationClip('Torren walk', walk.duration, rotations));
      }
      if (key === 'traveler' || ['campaign-oren', 'ferryman', 'guard'].includes(key)) {
        const gesture = castGesture(model);
        if (gesture) actions[key === 'traveler' ? 'cast' : 'release-shot'] = mixer.clipAction(gesture);
      }
      outer.userData.animate = (name, dt, workPhase, gaitRate = 1) => {
        const next = actions[name] ?? actions.idle;
        if (next && outer.userData.action !== next) {
          const previous = outer.userData.action;
          const stride =
            (name === 'walk' || name === 'run') &&
            (outer.userData.pose === 'walk' || outer.userData.pose === 'run');
          const phase = stride ? previous.time / previous.getClip().duration : 0;
          previous?.fadeOut(0.12);
          next.reset();
          const once = ['down', 'roll', 'strike', 'brace', 'talk', 'cast', 'release-shot'].includes(name);
          next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
          next.clampWhenFinished = once;
          next.time = (phase % 1) * next.getClip().duration;
          next.fadeIn(0.12).play();
          outer.userData.action = next;
          outer.userData.pose = name;
        }
        if (next && next === actions.walk) next.timeScale = gaitRate;
        if (next && next === actions.work) {
          next.paused = workPhase !== undefined;
          if (next.paused) next.time = workPhase * next.getClip().duration;
        }
        mixer.update(dt);
        sampleFootContact(outer.userData, !!next && (next === actions.walk || next === actions.run));
      };
    }
    if (tracked) this.objects.push(outer);
    return outer;
  }
  forget(object) {
    const index = this.objects.indexOf(object);
    if (index >= 0) this.objects.splice(index, 1);
    if (object.userData.source === 'placeholder') {
      object.traverse((mesh) => mesh.geometry?.dispose());
    }
  }
}
