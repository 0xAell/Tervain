import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeometry, pigment } from './art.js';
import { beam, box, lantern, Models, part } from './models.js';

const stone = new T.IcosahedronGeometry(1, 0);
const cylinder = new T.CylinderGeometry(1, 1, 1, 9);
const barrel = new T.CylinderGeometry(.77, .86, 1, 10);
const actorSlots = {
  'campaign-darin': 1.915,
  'campaign-edda': 1.814,
  'campaign-ila': 1.812,
  'campaign-joss': 1.928,
  'campaign-oren': 1.97,
  'campaign-sel': 1.823,
  reeve: 1.78,
  ferryman: 1.76,
};
const characters = {
  alderreach: ['campaign-sel', 'campaign-joss'],
  larkspur: ['campaign-ila', 'campaign-edda'],
  kilnwatch: ['campaign-oren', 'campaign-darin'],
  reedgate: ['ferryman', 'campaign-edda'],
  saltcross: ['campaign-darin', 'campaign-ila'],
  beaconfall: ['reeve', 'campaign-oren'],
};
const landingArt = {
  quay: ['ClothBlue', 'fish'], kiln: ['Ochre', 'stone'],
  reedgate: ['SageCloth', 'reeds'], saltcross: ['Linen', 'salt'], beaconfall: ['Ochre', 'oil'],
};
const decals = new Map();

function bake(root) {
  const groups = new Map();
  for (const mesh of [...root.children]) {
    if (!mesh.isMesh || !mesh.userData.tervainPart) continue;
    mesh.updateMatrix();
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);
    geometry.deleteAttribute('uv');
    const list = groups.get(mesh.material) ?? [];
    list.push(geometry);
    groups.set(mesh.material, list);
    paintGeometry(geometry, mesh.material.userData.swatch);
    mesh.removeFromParent();
  }
  for (const [material, geometries] of groups) {
    const mesh = new T.Mesh(mergeGeometries(geometries), material);
    mesh.geometry.userData.stopOwned = true;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    for (const geometry of geometries) geometry.dispose();
  }
  // Lantern lenses and their frames retain their relative transforms under the eaves.
  for (const child of root.children) if (child.isGroup && child.userData.lightKind) bake(child);
}

function removeModel(root) {
  root.removeFromParent();
  root.traverse(object => {
    if (!object.isMesh) return;
    if (object.geometry.userData.stopOwned) object.geometry.dispose();
    if (object.material.userData?.stopOwned) object.material.dispose();
  });
}

function stones(root, tone, width, depth, footing = .19) {
  const top = .095;
  box(root, tone, 0, top - footing * .5, 0, width, footing, depth);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      box(root, i % 2 ? 'Stone' : tone, (i - 1) * width * .30, .057, sign * depth * .484, width * .278, .085, .036);
  }
}

function deck(root, width, depth, height = .105, tone = 'WoodLight') {
  for (let i = 0; i < 6; i++) {
    const x = width * ((i + .5) / 6 - .5);
    box(root, i % 3 ? tone : 'Driftwood', x, height, 0, width / 6 - .009, .051, depth);
  }
}

function leanRoof(root, span, depth, height, drop, swatches) {
  const sections = 6;
  const w = span / sections;
  const ySlope = drop / depth;
  for (let i = 0; i < sections; i++) {
    const strip = box(root, swatches[i % swatches.length], (i + .5) * w - span / 2,
      height + .015 * (i % 2), 0, w + .010, .044, Math.hypot(depth, drop));
    strip.rotation.x = -Math.atan(ySlope);
  }
  for (const end of [-1, 1]) {
    box(root, 'WoodDark', 0, height + end * drop * .5 - .02, end * depth * .49,
      span + .028, .067, .043);
  }
}

function gable(root, span, depth, wallHeight, rise, colors) {
  const half = span / 2;
  const tilt = Math.atan2(rise, half);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const inset = (i + .5) / 3;
      const x = sign * half * inset;
      const y = wallHeight + rise * (1 - inset);
      const tile = box(root, colors[i % colors.length], x, y, 0, Math.hypot(rise, half) / 3 + .027,
        .051, depth + .08);
      tile.rotation.z = -sign * tilt;
    }
  }
  box(root, colors[0], 0, wallHeight + rise + .018, 0, .070, .071, depth + .10);
  for (const side of [-1, 1]) {
    for (const z of [-depth / 2, depth / 2]) {
      beam(root, 'WoodDark', [0, wallHeight + rise, z], [side * half, wallHeight, z], .037);
    }
  }
}

function crate(root, x, y, z, scale = 1) {
  const size = .27 * scale;
  box(root, 'Wood', x, y + size * .49, z, size, size, size * .86);
  for (const edge of [.05, .88]) {
    box(root, 'WoodLight', x, y + size * edge, z + size * .414, size * 1.06, .038 * scale, .026 * scale);
  }
  beam(root, 'WoodLight', [x - size * .37, y + size * .10, z + size * .435],
    [x + size * .38, y + size * .90, z + size * .435], .033 * scale);
}

function cask(root, x, y, z, size = 1) {
  part(root, barrel, 'Wood', x, y + .16 * size, z, .155 * size, .32 * size, .155 * size);
  part(root, cylinder, 'WoodLight', x, y + .318 * size, z, .109 * size, .02, .109 * size);
  for (const band of [.060, .261])
    part(root, cylinder, 'IronDark', x, y + band * size, z, .137 * size, .030 * size, .137 * size);
}

function bundle(root, kind, x = 0, y = 0, z = 0, scale = 1) {
  const colors = {
    wood: ['Wood', 'Bark', 'WoodDark'],
    stone: ['Stone', 'Cobble', 'Schist'],
    reeds: ['Thatch', 'Reed', 'Ochre'],
    fish: ['Steel', 'SlateLight', 'Schist'],
    meal: ['Linen', 'Canvas', 'Thatch'],
    cloth: ['Linen', 'ClothRed', 'ClothBlue'],
    salt: ['Linen', 'Quartz', 'Driftwood'],
    pitch: ['IronDark', 'Coal', 'WoodDark'],
    oil: ['Copper', 'Gold', 'Ochre'],
    lamp: ['Copper', 'Gold', 'Ochre'],
  }[kind] ?? ['Linen', 'Canvas', 'WoodLight'];
  if (kind === 'wood' || kind === 'reeds') {
    for (let i = 0; i < 4; i++) {
      const item = part(root, cylinder, colors[i % colors.length], x + (i % 3 - 1) * .073 * scale,
        y + (.042 + Math.floor(i / 3) * .049) * scale, z,
        .036 * scale, (.27 + .035 * (i % 2)) * scale, .036 * scale);
      item.rotation.x = Math.PI / 2;
    }
    box(root, 'Rope', x, y + .104 * scale, z, .21 * scale, .018 * scale, .041 * scale);
  } else if (kind === 'salt') {
    part(root, stone, 'Linen', x, y + .055 * scale, z, .119 * scale, .079 * scale, .135 * scale);
    for (let i = 0; i < 3; i++) {
      const crystal = box(root, 'Quartz', x + (i - 1) * .049 * scale, y + .12 * scale,
        z + .024 * i * scale, .037 * scale, .042 * scale, .037 * scale);
      crystal.rotation.y = i;
    }
  } else if (kind === 'oil' || kind === 'pitch' || kind === 'lamp') {
    part(root, barrel, colors[0], x, y + .089 * scale, z, .096 * scale, .185 * scale, .095 * scale);
    part(root, cylinder, colors[1], x, y + .194 * scale, z, .044 * scale, .043 * scale, .043 * scale);
  } else if (kind === 'stone') {
    for (let i = 0; i < 3; i++) part(root, stone, colors[i], x + (i - 1) * .076 * scale,
      y + .07 * scale, z, .081 * scale, .078 * scale, .085 * scale);
  } else if (kind === 'cloth') {
    for (let i = 0; i < 3; i++) box(root, colors[i], x, y + (.035 + .049 * i) * scale, z,
      (.28 - .018 * i) * scale, .05 * scale, .19 * scale).rotation.y = (i - 1) * .14;
  } else {
    const sackColor = kind === 'fish' ? 'Driftwood' : colors[0];
    part(root, stone, sackColor, x, y + .104 * scale, z, .132 * scale, .109 * scale, .109 * scale);
    part(root, cylinder, kind === 'fish' ? 'Steel' : colors[1], x + .028 * scale, y + .187 * scale, z,
      .042 * scale, .051 * scale, .036 * scale);
  }
}

function flag(root, x, y, z, cloth, length = .37) {
  const geometry = new T.PlaneGeometry(length, .20, 6, 2).translate(length * .5, -.10, 0);
  geometry.userData.stopOwned = true;
  let material = decals.get(cloth);
  if (!material) {
    material = new T.MeshStandardMaterial({ color: pigment(cloth), roughness: .97, side: T.DoubleSide });
    decals.set(cloth, material);
  }
  const banner = new T.Mesh(geometry, material);
  banner.position.set(x, y, z);
  banner.userData.banner = { length, phase: x * 7 + z * 3 };
  root.add(banner);
  return banner;
}

function shed(root, footing) {
  stones(root, 'Cobble', .75, .70, footing);
  deck(root, .78, .71, .111);
  for (const x of [-.31, .31]) for (const z of [-.29, .29])
    beam(root, 'WoodDark', [x, .076, z], [x, 1.30 - z * .20, z], .057);
  for (let i = 0; i < 4; i++)
    box(root, i % 2 ? 'Wood' : 'WoodDark', 0, .21 + i * .21, -.30, .63, .201, .055);
  gable(root, .91, .74, 1.27, .28, ['Slate', 'SlateLight', 'Cloak']);
  beam(root, 'WoodLight', [-.31, 1.12, .29], [.31, 1.12, .29], .053);
  box(root, 'WoodLight', .19, .66, -.17, .26, .065, .30);
  bundle(root, 'fish', .20, .715, -.16, .69);
  cask(root, -.22, .14, -.15, .75);
  crate(root, .16, .135, .19, .57);
  lantern(root, -.29, .895, .328, .55);
  flag(root, -.247, 1.15, .31, 'ClothBlue', .29);
}

function canopy(root, footing) {
  stones(root, 'SandstoneDeep', .78, .77, footing);
  box(root, 'SageCloth', 0, .112, .04, .65, .032, .56);
  for (const x of [-.35, .35]) for (const z of [-.30, .30])
    beam(root, 'WoodDark', [x, .092, z], [x, 1.39 + z * .26, z], .050);
  leanRoof(root, .87, .78, 1.41, .20, ['ClothRed', 'Linen', 'ClothRed', 'Ochre', 'ClothRed', 'Linen']);
  for (let i = 0; i < 5; i++) {
    const fringe = box(root, i % 2 ? 'Linen' : 'ClothRed', -.32 + i * .16, 1.43, .391, .13, .125, .018);
    fringe.rotation.x = (i % 3 - 1) * .12;
  }
  box(root, 'WoodDark', 0, .40, -.115, .49, .38, .27);
  box(root, 'WoodLight', 0, .608, -.113, .59, .075, .32);
  bundle(root, 'cloth', -.142, .64, -.113, .77);
  bundle(root, 'reeds', .18, .64, -.107, .64);
  bundle(root, 'meal', -.24, .13, .205, .86);
  lantern(root, .35, 1.20, .352, .53);
  flag(root, -.335, 1.30, -.23, 'Plum', .30);
}

function kiln(root, footing) {
  stones(root, 'StoneDark', .84, .72, footing);
  for (let course = 0; course < 4; course++) {
    const y = .186 + .162 * course, tint = course % 2 ? 'SandstoneDeep' : 'Cobble';
    box(root, tint, 0, y, -.298, .71, .154, .064);
    for (const x of [-.325, .325]) box(root, tint, x, y, -.021, .072, .156, .61);
  }
  box(root, 'StoneDark', 0, .454, -.034, .60, .67, .055);
  box(root, 'Coal', 0, .325, .302, .292, .391, .028);
  box(root, 'Ember', 0, .185, .329, .196, .065, .025);
  for (const sign of [-1, 1]) {
    box(root, 'SandstoneDeep', sign * .214, .296, .318, .103, .393, .067);
    box(root, 'Stone', sign * .147, .525, .317, .128, .119, .068).rotation.z = sign * .58;
  }
  box(root, 'Cobble', 0, .587, .320, .181, .099, .076);
  leanRoof(root, .77, .65, .785, -.11, ['Slate', 'SlateLight', 'StoneDark']);
  // The masonry stack stands on its footing outside the rear wall.
  const flueX = .30, flueZ = -.435;
  box(root, 'Cobble', flueX, .731, flueZ, .205, 1.41, .20);
  box(root, 'StoneDark', flueX, 1.456, flueZ, .244, .076, .23);
  box(root, 'Coal', flueX, 1.498, flueZ, .142, .016, .111);
  box(root, 'Stone', -.28, .143, .287, .22, .068, .22);
  bundle(root, 'stone', -.24, .171, .263, .62);
}

function storage(root) {
  box(root, 'WoodDark', 0, .046, 0, .57, .080, .49);
  cask(root, .18, .080, -.12, .72);
  crate(root, -.12, .087, -.13, .89);
  crate(root, -.151, .084, .14, .65);
  bundle(root, 'reeds', .09, .10, .158, .79);
}

function netRack(root, compact = false) {
  const width = compact ? .50 : .63;
  const y = compact ? .82 : 1.03;
  const z = .095;
  for (const sign of [-1, 1]) {
    beam(root, 'Driftwood', [sign * width * .5, .104, z + .10], [sign * width * .48, y, z], .042);
    beam(root, 'Wood', [sign * width * .48, .11, z - .18], [sign * width * .46, y - .21, z], .037);
  }
  beam(root, 'WoodLight', [-width * .53, y - .012, z], [width * .53, y - .012, z], .045);
  const mesh = new T.Group();
  mesh.position.set(0, y - .033, z + .013);
  const drop = compact ? .39 : .48;
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - .5) * width;
    const sag = drop * (1 - .16 * Math.abs(i - 3));
    beam(mesh, 'Rope', [x, 0, 0], [x * .73, -sag, .05], .009);
    if (i % 2 === 0) part(mesh, stone, 'SandstoneDeep', x * .73, -sag, .05, .020, .029, .022);
  }
  for (let i = 1; i <= 4; i++) {
    const t = i / 4;
    const w = width * (.98 - t * .30) * .5;
    const middle = -drop * t;
    beam(mesh, 'Canvas', [-w, middle * .60, t * .04], [0, middle, t * .042], .008);
    beam(mesh, 'Canvas', [0, middle, t * .042], [w, middle * .60, t * .04], .008);
  }
  bake(mesh);
  mesh.userData.net = true;
  root.add(mesh);
}

function reedHouse(root, footing) {
  stones(root, 'SandstoneDeep', .69, .69, footing);
  deck(root, .75, .71, .21, 'Driftwood');
  for (const x of [-.28, .28]) for (const z of [-.27, .27])
    beam(root, 'WoodDark', [x, .069, z], [x, 1.22, z], .067);
  for (let i = 0; i < 5; i++) {
    const y = .275 + i * .156;
    box(root, i % 2 ? 'Reed' : 'Thatch', 0, y, -.27, .59, .135, .034);
    box(root, 'SageCloth', -.275, y, -.081, .041, .145, .385);
  }
  gable(root, .87, .75, 1.21, .33, ['Reed', 'Thatch', 'RoofMoss']);
  for (const x of [-.43, .43])
    box(root, 'Thatch', x, 1.185, -.015, .062, .104, .749);
  const bench = box(root, 'WoodLight', .125, .56, -.065, .32, .065, .28);
  bench.rotation.y = .11;
  bundle(root, 'reeds', .133, .598, -.061, .72);
  bundle(root, 'fish', -.131, .248, .135, .71);
  lantern(root, .287, .986, .281, .51);
  flag(root, -.25, 1.21, .347, 'SageCloth', .31);
}

function saltPan(root, spare = false, footing = .19) {
  stones(root, 'PlasterWarm', .70, .67, footing);
  for (const sign of [-1, 1]) {
    const x = sign * .155;
    box(root, 'StoneDark', x, .112, -.015, .253, .073, .467);
    box(root, sign < 0 ? 'Water' : 'SlateLight', x, .155, -.015, .217, .014, .429);
    for (const edge of [-1, 1]) {
      box(root, 'SandstoneDeep', x + edge * .123, .157, -.016, .043, .086, .487);
      box(root, 'Sandstone', x, .152, -.016 + edge * .231, .252, .077, .035);
    }
    for (let i = 0; i < (spare ? 4 : 6); i++) {
      const crystal = box(root, i % 2 ? 'Quartz' : 'Linen', x + (i % 2 ? .063 : -.081), .169,
        -.211 + (i % 3) * .090, .049, .020, .078);
      crystal.rotation.y = .39 * i;
    }
  }
  if (!spare) bundle(root, 'salt', -.206, .199, .168, .60);
}

function saltShed(root, footing) {
  stones(root, 'PlasterWarm', .75, .68, footing);
  box(root, 'Plaster', 0, .54, -.23, .609, .89, .18);
  for (const x of [-.296, .296]) {
    box(root, 'PlasterWarm', x, .417, -.034, .107, .66, .49);
    for (const z of [-.28, .24])
      beam(root, 'WoodDark', [x, .106, z], [x, 1.14, z], .052);
  }
  leanRoof(root, .84, .74, 1.148, -.157, ['Shingle', 'ShingleLight', 'Ochre', 'Shingle']);
  box(root, 'WoodLight', .045, .493, .015, .409, .046, .325);
  bundle(root, 'salt', -.117, .129, -.054, .94);
  bundle(root, 'salt', .17, .126, .045, .67);
  bundle(root, 'salt', .011, .516, .005, .62);
  cask(root, -.20, .108, .160, .60);
  lantern(root, .29, .894, .266, .47);
  flag(root, -.278, 1.112, .256, 'Linen', .25);
}

function beaconSweep() {
  const geometry = new T.ConeGeometry(.43, 4.4, 10, 1, true);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0, -2.20);
  geometry.userData.stopOwned = true;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { intensity: { value: 1 } },
    vertexShader: `
      varying vec3 pointOnBeam;
      void main() {
        pointOnBeam = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float intensity;
      varying vec3 pointOnBeam;
      void main() {
        float approach = clamp(-pointOnBeam.z/4.4, 0., 1.);
        float beam = (1.-smoothstep(.12,1.,approach))*smoothstep(.01,.13,approach);
        gl_FragColor = vec4(1.,.75,.39,.12*beam*intensity);
      }`,
  });
  material.userData.stopOwned = true;
  const beam = new T.Mesh(geometry, material);
  beam.renderOrder = 4;
  beam.userData.ignorePick = true;
  return beam;
}

function lighthouse(root, footing) {
  const base = new T.CylinderGeometry(.355, .402, footing, 8);
  const masonry = new T.CylinderGeometry(.254, .339, 1, 8);
  part(root, base, 'StoneDark', 0, .108 - footing / 2, 0);
  part(root, masonry, 'Plaster', 0, 1.20, 0, 1, 2.22, 1);
  const courses = [[.15, .329, 'Schist'], [.41, .325, 'SandstoneDeep'], [.78, .309, 'Cobble'],
    [1.17, .294, 'PlasterWarm'], [1.54, .280, 'PlasterWarm'], [1.89, .267, 'PlasterWarm']];
  for (const [y, r, tone] of courses) {
    const ring = new T.CylinderGeometry(r + .009, r + .012, .045, 8);
    part(root, ring, tone, 0, y, 0);
  }
  box(root, 'WoodDark', 0, .323, .315, .239, .435, .066);
  box(root, 'Cloak', 0, .327, .354, .156, .305, .039);
  box(root, 'Stone', 0, .108, .393, .231, .104, .191);
  box(root, 'Gold', .05, .325, .376, .018, .048, .019);
  box(root, 'Schist', 0, 1.53, .267, .133, .284, .041);
  box(root, 'IronDark', 0, 1.532, .293, .074, .191, .021);
  part(root, new T.CylinderGeometry(.361, .289, .117, 8), 'StoneDark', 0, 2.309, 0);
  part(root, new T.CylinderGeometry(.354, .354, .063, 8), 'Cobble', 0, 2.396, 0);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 4 * i;
    const x = Math.cos(a) * .269, z = Math.sin(a) * .269;
    beam(root, 'IronDark', [x, 2.416, z], [x, 2.827, z], .037);
    beam(root, 'Iron', [x, 2.426, z], [Math.cos(a + Math.PI / 4) * .269, 2.426,
      Math.sin(a + Math.PI / 4) * .269], .029);
  }
  part(root, new T.CylinderGeometry(.050, .356, .329, 8), 'Slate', 0, 2.976, 0);
  part(root, new T.CylinderGeometry(.004, .038, .163, 6), 'Copper', 0, 3.199, 0);
  const lamp = new T.Group();
  lamp.position.y = 2.620;
  const mechanism = new T.Mesh(new T.CylinderGeometry(.106, .118, .19, 8), new T.MeshStandardMaterial({
    color: '#796243', roughness: .79, emissive: '#f5b873', emissiveIntensity: 0,
  }));
  mechanism.geometry.userData.stopOwned = true;
  mechanism.material.userData.stopOwned = true;
  lamp.add(mechanism);
  const pivot = new T.Group();
  pivot.add(beaconSweep());
  pivot.visible = false;
  lamp.add(pivot);
  const light = new T.PointLight('#ffb968', 0, 3.4, 2);
  lamp.add(light);
  root.add(lamp);
  root.userData.beacon = { mechanism, pivot, light };
}

function signalStore(root, footing = .19) {
  stones(root, 'StoneDark', .68, .64, footing);
  box(root, 'PlasterWarm', 0, .38, -.051, .505, .59, .468);
  gable(root, .66, .54, .69, .206, ['Slate', 'SlateLight', 'StoneDark']);
  box(root, 'WoodDark', 0, .352, .201, .276, .486, .057);
  for (const x of [-.102, .107]) box(root, 'WoodLight', x, .357, .236, .048, .449, .025);
  beam(root, 'Copper', [.241, .136, -.21], [.241, 1.22, -.21], .038);
  flag(root, .247, 1.176, -.21, 'Ochre', .23);
  lantern(root, -.275, .633, .17, .44);
}

function lampRack(root, footing) {
  stones(root, 'Schist', .68, .62, footing);
  for (const x of [-.261, .261]) {
    beam(root, 'Driftwood', [x, .102, -.188], [x, 1.116, -.188], .051);
    beam(root, 'WoodDark', [x, .11, .175], [x, .858, .175], .048);
  }
  leanRoof(root, .69, .52, .998, -.237, ['Slate', 'SlateLight', 'IronDark', 'Slate']);
  box(root, 'WoodDark', 0, .43, -.034, .526, .071, .383);
  box(root, 'IronDark', 0, .459, .162, .532, .019, .046);
  bundle(root, 'oil', -.15, .478, -.018, 1.16);
  bundle(root, 'reeds', .118, .474, -.050, .60);
  crate(root, -.11, .106, .111, .61);
  part(root, cylinder, 'Iron', .161, .106, -.026, .096, .067, .094);
}

function annex(root, kind, footing) {
  if (kind === 'reedgate-net-house') {
    stones(root, 'SandstoneDeep', .70, .66, footing);
    deck(root, .72, .66, .114, 'Driftwood');
    netRack(root);
    return;
  }
  if (kind === 'saltcross-shed') {
    saltPan(root, true, footing);
    return;
  }
  if (kind === 'beaconfall-lighthouse') {
    signalStore(root, footing);
    return;
  }
  stones(root, kind === 'kiln-house' ? 'StoneDark' : 'SandstoneDeep', .74, .68, footing);
  if (kind === 'quay-shed') {
    deck(root, .70, .62, .112, 'Wood');
    for (const x of [-.252, .252]) {
      box(root, 'WoodDark', x, .47, -.202, .059, .73, .063);
      box(root, 'WoodDark', x, .46, .115, .057, .71, .062);
    }
    box(root, 'WoodLight', 0, .66, -.042, .58, .066, .386);
    box(root, 'WoodLight', 0, .38, -.042, .59, .061, .383);
    for (const x of [-.135, .117]) bundle(root, 'fish', x, .695, -.035, .62);
    crate(root, .12, .122, .20, .77);
    cask(root, -.20, .125, .205, .68);
  } else if (kind === 'market-canopy') {
    deck(root, .70, .62, .116, 'WoodLight');
    for (const x of [-.284, .284]) {
      box(root, 'WoodDark', x, .74, -.257, .052, 1.275, .052);
      box(root, 'Wood', x, .546, .235, .054, .87, .054);
    }
    leanRoof(root, .74, .62, 1.19, -.29, ['ClothBlue', 'Linen', 'ClothBlue']);
    box(root, 'Wood', 0, .46, .009, .53, .066, .37);
    bundle(root, 'cloth', -.10, .502, -.047, .79);
    bundle(root, 'cloth', .15, .500, .065, .50);
    bundle(root, 'reeds', -.11, .140, .13, .69);
  } else {
    // The kiln yard shows graded stone and stacked firewood kept away from the hot mouth.
    box(root, 'StoneDark', 0, .165, -.24, .65, .14, .09);
    for (const x of [-.23, -.04, .17]) {
      bundle(root, 'stone', x, .106, -.066, 1.03);
      bundle(root, 'stone', x + .028, .157, -.127, .63);
    }
    box(root, 'WoodDark', .039, .163, .218, .53, .044, .184);
    for (let i = 0; i < 4; i++) {
      const log = part(root, cylinder, i % 2 ? 'Bark' : 'Wood', .06, .212 + i * .045,
        .182, .039, .41 - i * .016, .039);
      log.rotation.z = Math.PI / 2;
    }
  }
}

function marking(root, cloth) {
  stones(root, 'Cobble', .32, .34);
  beam(root, 'WoodDark', [0, .09, 0], [0, 1.48, 0], .063);
  beam(root, 'WoodLight', [-.04, 1.22, 0], [.29, 1.35, 0], .032);
  lantern(root, .28, 1.01, 0, .53);
  flag(root, .035, 1.28, -.016, cloth, .26);
}

function groundMarket(stop) {
  const root = new T.Group();
  const [cloth, good] = landingArt[stop.kind] ?? ['ClothRed', 'cloth'];
  // The clerk has a full standing space; the goods and sign sit to either side.
  box(root, 'Trail', 0, .020, 0, .73, .037, .66);
  box(root, 'SageCloth', -.235, .044, .031, .25, .023, .421);
  const sign = new T.Group();
  sign.position.set(.294, 0, -.207);
  marking(sign, cloth);
  root.add(sign);
  bake(sign);
  crate(root, -.25, .038, -.14, .59);
  bundle(root, good, -.229, .2, -.125, .51);
  bake(root);
  return root;
}

function dockFacing(root, toward, kind) {
  const plank = kind === 'saltcross' || kind === 'reedgate' ? 'Driftwood' : 'Wood';
  deck(root, .73, .72, .10, plank);
  for (const x of [-.30, .30]) for (const z of [-.26, .28]) {
    box(root, 'WoodDark', x, -.07, z, .077, .31, .080);
  }
  for (const x of [-.28, .28]) {
    box(root, 'WoodDark', x, .233, .194, .088, .288, .073);
    box(root, 'Rope', x, .283, .197, .094, .067, .085);
  }
  box(root, kind === 'beaconfall' ? 'StoneDark' : 'WoodLight', 0, .151, .36, .76, .05, .041);
  if (kind === 'reedgate') {
    bundle(root, 'reeds', -.244, .128, -.247, .41);
  } else if (kind === 'saltcross' || kind === 'beaconfall') {
    box(root, kind === 'saltcross' ? 'PlasterWarm' : 'Schist', 0, .042, -.35, .61, .075, .157);
  }
  lantern(root, -.28, .39, -.207, .45);
  root.rotation.y = toward;
  bake(root);
}

function normalizeFacing(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}
function axialDistance(q, r, at) {
  return Math.max(Math.abs(q - at.q), Math.abs(r - at.r), Math.abs(q - at.q + r - at.r));
}

function fallbackPerson() {
  const root = new T.Group();
  for (const x of [-.103, .103]) box(root, 'Leather', x, .30, 0, .125, .56, .157);
  part(root, stone, 'SageCloth', 0, .85, 0, .249, .353, .22);
  part(root, stone, 'Skin', 0, 1.282, .042, .131, .153, .127);
  part(root, stone, 'SlateWool', 0, 1.417, .026, .152, .098, .134);
  for (const sign of [-1, 1]) {
    beam(root, 'Cloak', [sign * .17, .995, -.001], [sign * .253, .673, .048], .121);
  }
  bake(root);
  return root;
}

export class RoadStopScenery {
  constructor(scene, getCell, groundAt) {
    this.getCell = getCell;
    this.groundAt = groundAt;
    this.root = new T.Group();
    this.structures = new T.Group();
    this.people = new T.Group();
    this.root.add(this.structures, this.people);
    scene.add(this.root);
    this.stops = [];
    this.road = new Map();
    this.rendered = new Map();
    this.actors = new Map();
    this.time = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.models = new Models(Object.fromEntries(Object.entries(actorSlots).map(([id, height]) =>
      [id, { height, url: 'models/' + id + '.glb', clips: { idle: 'Idle', walk: 'Walk', work: 'Work', talk: 'Point' } }])));
  }

  loadActors() {
    if (this.actorLoad) return;
    this.actorLoad = this.models.load().then(() => {
      for (const actor of this.actors.values()) this.attachActor(actor);
    });
  }

  setStops(stops = []) {
    if (stops === this.stops) return;
    const signature = stops.map(stop => [stop.id, stop.q, stop.r, stop.berthQ, stop.berthR, stop.waterQ, stop.waterR,
      stop.road, stop.props?.map(prop => [prop.kind, prop.q, prop.r, prop.rotation, prop.footprint])]);
    const next = JSON.stringify(signature);
    this.stops = stops;
    if (next === this.signature) return;
    this.signature = next;
    this.road.clear();
    for (const stop of stops) {
      const cells = stop.road ?? [];
      for (let i = 0; i + 1 < cells.length; i += 2) this.road.set(cells[i] + ',' + cells[i + 1], stop.kind);
    }
    for (const group of this.rendered.values()) removeModel(group);
    for (const actor of this.actors.values()) removeModel(actor.group);
    this.rendered.clear();
    this.actors.clear();
  }

  roadAt(q, r) {
    return this.road.get(q + ',' + r) ?? null;
  }

  prop(parent, prop, stop) {
    const at = this.getCell(prop.q, prop.r);
    const model = new T.Group();
    model.position.set(at.x, at.height, at.z);
    model.rotation.y = (prop.rotation ?? 0) * Math.PI / 3;
    model.userData.targetCell = { q: stop.q, r: stop.r, stop: stop.id };
    const footprint = prop.footprint ?? [];
    let foot = at.height;
    if (this.groundAt) {
      for (const dx of [-.33, .33]) for (const dz of [-.33, .33])
        foot = Math.min(foot, this.groundAt(at.x + dx, at.z + dz));
    }
    for (let i = 0; i + 1 < footprint.length; i += 2) {
      foot = Math.min(foot, this.getCell(footprint[i], footprint[i + 1]).height);
    }
    const footing = .19 + Math.max(0, at.height - foot);
    if (prop.kind === 'quay-shed') shed(model, footing);
    else if (prop.kind === 'market-canopy') canopy(model, footing);
    else if (prop.kind === 'kiln-house') kiln(model, footing);
    else if (prop.kind === 'trade-crates') storage(model);
    else if (prop.kind === 'reedgate-net-house') reedHouse(model, footing);
    else if (prop.kind === 'reedgate-rack') {
      stones(model, 'Cobble', .63, .58, footing);
      deck(model, .66, .58, .106, 'Driftwood');
      netRack(model, true);
      cask(model, -.18, .133, -.241, .67);
    } else if (prop.kind === 'saltcross-shed') saltShed(model, footing);
    else if (prop.kind === 'saltcross-pan') saltPan(model, false, footing);
    else if (prop.kind === 'beaconfall-lighthouse') {
      lighthouse(model, footing);
      const beam = model.userData.beacon;
      if (Number.isInteger(stop.waterQ) && Number.isInteger(stop.waterR)) {
        const water = this.getCell(stop.waterQ, stop.waterR);
        beam.heading = normalizeFacing(at, water) - model.rotation.y + Math.PI;
      } else beam.heading = Math.PI;
      parent.userData.beacon = beam;
    } else if (prop.kind === 'beaconfall-signal-store') lampRack(model, footing);
    else marking(model, landingArt[stop.kind]?.[0] ?? 'Ochre');
    bake(model);
    parent.add(model);
    for (let i = 0; i + 1 < footprint.length; i += 2) {
      const q = footprint[i], r = footprint[i + 1];
      if (q === prop.q && r === prop.r) continue;
      const next = this.getCell(q, r);
      const wing = new T.Group();
      wing.position.set(next.x, next.height, next.z);
      wing.rotation.copy(model.rotation);
      wing.userData.targetCell = model.userData.targetCell;
      annex(wing, prop.kind, .19 + Math.max(0, next.height - foot));
      bake(wing);
      parent.add(wing);
    }
  }

  buildStop(stop) {
    this.loadActors();
    const group = new T.Group();
    const at = this.getCell(stop.q, stop.r);
    const market = groundMarket(stop);
    market.position.set(at.x, at.height, at.z);
    market.userData.targetCell = { q: stop.q, r: stop.r, stop: stop.id };
    group.add(market);
    for (const prop of stop.props ?? []) this.prop(group, prop, stop);
    if ([stop.berthQ, stop.berthR, stop.waterQ, stop.waterR].every(Number.isInteger)) {
      const berth = this.getCell(stop.berthQ, stop.berthR);
      const water = this.getCell(stop.waterQ, stop.waterR);
      const dock = new T.Group();
      dock.position.set(berth.x, berth.height, berth.z);
      dock.userData.targetCell = { q: stop.berthQ, r: stop.berthR, stop: stop.id, berth: true };
      dockFacing(dock, normalizeFacing(berth, water), stop.kind);
      group.add(dock);
    }
    this.structures.add(group);
    return group;
  }

  attachActor(actor) {
    if (!this.models.templates.has(actor.model) || actor.body.userData.slot === actor.model) return;
    removeModel(actor.body);
    actor.body = this.models.make(actor.model, { tracked: false, animated: true });
    actor.body.scale.setScalar(.75);
    actor.group.add(actor.body);
  }

  merchant(m, stop, supplier, activeDialogue, dt) {
    let actor = this.actors.get(m.id);
    if (!actor) {
      const group = new T.Group();
      const body = fallbackPerson();
      group.add(body);
      this.people.add(group);
      const model = (characters[stop.id] ?? characters[stop.kind] ?? characters.larkspur)[supplier ? 1 : 0];
      actor = { group, body, model };
      body.scale.setScalar(.91);
      this.actors.set(m.id, actor);
      this.attachActor(actor);
    }
    const at = this.getCell(m.q, m.r);
    actor.group.visible = true;
    actor.group.userData.targetCell = { q: m.q, r: m.r, stop: stop.id, merchant: m.id };
    actor.group.position.set(m.x ?? at.x, m.height ?? at.height, m.z ?? at.z);
    actor.group.rotation.y = m.facing ?? -.35;
    const animation = activeDialogue ? 'talk' : m.moving ? 'walk'
      : m.activity === 'Unloading at berth' ? 'work' : 'idle';
    actor.body.userData.animate?.(animation, dt);
    if (actor.carrying !== m.carried) {
      if (actor.load) removeModel(actor.load);
      actor.load = null;
      if (m.carried) {
        const load = actor.load = new T.Group();
        bundle(load, m.carried, 0, 0, 0, 1.13);
        bake(load);
        actor.group.add(load);
      }
      actor.carrying = m.carried;
    }
    if (actor.load) {
      const gait = m.moving && !this.reduced.matches ? Math.sin(this.time * 9) : 0;
      actor.load.position.set(.176, .76 + gait * .025, .233);
      actor.load.rotation.z = .15 + gait * .07;
    }
  }

  sync(state, dt) {
    this.time += dt;
    for (const actor of this.actors.values()) actor.group.visible = false;
    for (const stop of this.stops) {
      const distance = axialDistance(state.q, state.r, stop);
      let group = this.rendered.get(stop.id);
      if (distance > 70 && group) {
        removeModel(group);
        this.rendered.delete(stop.id);
        group = null;
      }
      if (distance > 52) continue;
      if (!group) {
        group = this.buildStop(stop);
        this.rendered.set(stop.id, group);
      }
      const beacon = group.userData.beacon;
      if (beacon) {
        const contract = state.trade?.contract;
        const lit = contract?.beaconLit === true;
        const lighting = contract?.stage === 'lighting' ? contract.progress ?? 0 : 0;
        const turn = this.reduced.matches ? 0 : this.time * .47;
        beacon.pivot.visible = lit;
        beacon.pivot.rotation.y = beacon.heading + turn;
        beacon.mechanism.material.emissiveIntensity = lit ? 2.4 : .58 * lighting;
        beacon.light.intensity = distance < 22 ? lit ? 3.6 : .62 * lighting : 0;
      }
      if (distance < 23 && !this.reduced.matches) {
        group.traverse(object => {
          if (object.userData.net) object.rotation.x = .082 * Math.sin(this.time * 1.4 + object.position.y);
          const wave = object.userData.banner;
          if (!wave) return;
          const pos = object.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), fraction = x / wave.length;
            pos.setZ(i, Math.sin(x * 12 - this.time * 2.3 + wave.phase) * fraction * .033);
          }
          pos.needsUpdate = true;
        });
      }
      for (const m of state.trade?.merchants ?? []) {
        if (m.stop !== stop.id) continue;
        const supplier = m.id.startsWith('freight-');
        this.merchant(m, stop, supplier, state.trade?.dialogue?.id === m.id, dt);
      }
    }
  }

  pickInto(objects) {
    this.root.traverseVisible(object => {
      if (!object.isMesh || object.userData.ignorePick) return;
      let owner = object.parent;
      while (owner && !owner.userData.targetCell) owner = owner.parent;
      if (!owner) return;
      object.userData.targetCell = owner.userData.targetCell;
      objects.push(object);
    });
  }
}
