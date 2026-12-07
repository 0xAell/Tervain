import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeometry } from './art.js';
import { beam, box, lantern, Models, part } from './models.js';

export const INTERIOR_FIXTURES = Object.freeze({
  door: Object.freeze({ x: 0, z: 2.75, width: .94, depth: .56, lift: .32 }),
  helm: Object.freeze({ x: 0, z: -2.65, width: .56, depth: .52, lift: 1.10 }),
  galley: Object.freeze({ x: -.85, z: -.9, width: .68, depth: 1.12, lift: .93 }),
  bunk: Object.freeze({ x: .85, z: -.9, width: .70, depth: 1.32, lift: .63 }),
  chest: Object.freeze({ x: .85, z: 1, width: .72, depth: .60, lift: .58 }),
  bench: Object.freeze({ x: -.85, z: 1, width: .72, depth: 1, lift: .87 }),
  chart: Object.freeze({ x: .85, z: -2.1, width: .56, depth: .56, lift: .84 }),
});

const PI = Math.PI;
const TAU = PI * 2;
const circ = new T.CylinderGeometry(.5, .5, 1, 12);
const jar = new T.CylinderGeometry(.4, .52, 1, 8);
const pot = new T.CylinderGeometry(.48, .4, 1, 8);
const ball = new T.IcosahedronGeometry(.5, 1);
const angular = new T.IcosahedronGeometry(.5, 0);
const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
const foot = new T.Vector3();
const target = new T.Vector3();
const dummy = new T.MeshBasicMaterial({ visible: false });
const room = { x: 1.55, z: 3.15 };
const rings = [
  [0, -4.38], [.72, -4.09], [1.61, -3.41], [1.87, -2.62], [1.96, -.46],
  [1.93, 1.77], [1.74, 3.04], [1.33, 3.65], [.68, 3.89], [-.68, 3.89],
  [-1.33, 3.65], [-1.74, 3.04], [-1.93, 1.77], [-1.96, -.46], [-1.87, -2.62],
  [-1.61, -3.41], [-.72, -4.09],
];

function groupAt(parent, x = 0, y = 0, z = 0) {
  const group = new T.Group();
  parent.add(group);
  group.position.set(x, y, z);
  return group;
}

function fitBatch(root) {
  const byMaterial = new Map();
  for (const mesh of [...root.children]) {
    if (!mesh.isMesh || !mesh.userData.tervainPart) continue;
    mesh.updateMatrix();
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);
    geometry.deleteAttribute('uv');
    paintGeometry(geometry, mesh.material.userData.swatch);
    const bucket = byMaterial.get(mesh.material) ?? { geometry: [], castShadow: false };
    bucket.geometry.push(geometry);
    bucket.castShadow ||= mesh.castShadow;
    byMaterial.set(mesh.material, bucket);
    mesh.removeFromParent();
  }
  for (const [material, { geometry, castShadow }] of byMaterial) {
    const merged = new T.Mesh(mergeGeometries(geometry), material);
    merged.castShadow = castShadow;
    merged.receiveShadow = true;
    root.add(merged);
    geometry.forEach(data => data.dispose());
  }
}

function triangleSurface(vertices) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function panel(parent, tone, a, b, c, d) {
  return part(parent, triangleSurface([...a, ...b, ...c, ...a, ...c, ...d]), tone, 0, 0, 0);
}

function curvedTimber(parent, tone, points, width) {
  const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  return part(parent, new T.TubeGeometry(curve, 10, width, 5, false), tone, 0, 0, 0);
}

function disc(parent, tone, x, y, z, diameter, width) {
  const axle = part(parent, circ, tone, x, y, z, diameter, width, diameter);
  axle.rotation.z = PI / 2;
  return axle;
}

function roundJar(parent, x, y, z, size, tone = 'Clay') {
  part(parent, jar, tone, x, y + size * .47, z, size * .86, size * .94, size * .86);
  part(parent, circ, 'WoodDark', x, y + size * .94, z, size * .49, size * .13, size * .49);
}

function book(p, x, y, z, color, turn = 0) {
  const cover = groupAt(p, x, y, z);
  cover.rotation.y = turn;
  box(cover, color, 0, .012, 0, .25, .024, .32);
  box(cover, 'Ivory', 0, .042, -.006, .224, .043, .294);
  box(cover, color, 0, .069, 0, .25, .024, .32);
  box(cover, 'Gold', 0, .083, -.035, .105, .005, .021);
  fitBatch(cover);
}

function chestFurniture(p, ship) {
  const body = ship ? 'Driftwood' : 'Wood';
  box(p, 'WoodDark', 0, .065, 0, .68, .13, .56);
  for (let row = 0; row < 3; row++) box(p, row === 1 ? 'WoodLight' : body, 0, .202 + row * .102, 0, .665, .098, .558);
  box(p, body, 0, .497, 0, .69, .105, .54);
  for (const x of [-.21, .21]) {
    box(p, 'IronDark', x, .548, 0, .042, .018, .555);
    box(p, 'IronDark', x, .331, .286, .042, .414, .021);
    for (const y of [.172, .451]) box(p, 'Iron', x, y, .298, .022, .022, .016);
  }
  box(p, 'Bronze', 0, .402, .294, .118, .094, .02);
  box(p, 'IronDark', 0, .397, .306, .018, .033, .012);
}

function mattress(p, x, y, z, ship, narrow = false) {
  const width = narrow ? .54 : .658;
  box(p, 'WoodDark', x, y - .111, z, width + .02, .12, 1.28);
  box(p, 'Linen', x, y, z, width, .112, 1.20);
  box(p, 'Ivory', x, y + .073, z - .414, width - .097, .09, .256);
  const cloth = ship ? 'SlateWool' : 'Wine';
  box(p, cloth, x - .014, y + .062, z + .17, width, .037, .86);
  box(p, cloth, x - width * .48, y -.016, z + .17, .043, .118, .86);
  for (const dz of [.34, .45]) box(p, ship ? 'ClothBlue' : 'Ochre', x - .018, y + .086, z + dz, width, .015, .031);
}

function bunkFurniture(p, ship) {
  for (const x of [-.292, .292]) for (const z of [-.604, .604])
    box(p, 'WoodDark', x, ship ? .56 : .34, z, .075, ship ? 1.122 : .68, .075);
  mattress(p, 0, .40, 0, ship);
  if (ship) {
    // A narrow upper berth preserves the view of the lower berth in cutaway.
    mattress(p, .074, 1.00, 0, ship, true);
    for (const y of [.21, .43, .67, .91]) box(p, 'WoodLight', .225, y, .655, .26, .055, .051);
    for (const x of [.10, .35]) beam(p, 'WoodDark', [x, .02, .67], [x, 1.02, .64], .044);
  } else {
    box(p, 'WoodLight', 0, .593, -.611, .66, .07, .08);
    box(p, 'WoodLight', 0, .568, .61, .66, .07, .08);
    box(p, 'Leather', .048, .17, .04, .47, .19, .61);
  }
}

function galleyFurniture(p, ship) {
  box(p, 'Cobble', 0, .044, 0, .68, .088, 1.10);
  for (const z of [-.47, .47]) box(p, 'StoneDark', 0, .086, z, .64, .025, .021);
  box(p, 'IronDark', .025, .32, -.174, .52, .46, .63);
  box(p, 'Iron', .025, .563, -.174, .57, .045, .68);
  box(p, 'Coal', .293, .315, -.18, .034, .285, .38);
  box(p, 'Ember', .318, .304, -.18, .013, .104, .238);
  for (const z of [-.31, -.22, -.135, -.052]) box(p, 'IronDark', .329, .31, z, .020, .142, .021);
  box(p, 'Bronze', .329, .397, -.07, .021, .016, .102);
  part(p, circ, 'IronDark', -.155, .701, -.343, .133, .23, .133);
  part(p, circ, 'Iron', -.155, .826, -.343, .165, .029, .165);
  part(p, pot, 'IronDark', .034, .685, -.048, .257, .22, .257);
  part(p, circ, 'Iron', .034, .800, -.048, .264, .03, .264);
  part(p, ball, 'Bronze', .034, .832, -.048, .080, .067, .08);
  curvedTimber(p, 'Iron', [[-.085, .683, -.05], [-.063, .843, -.05], [.034, .891, -.05], [.133, .843, -.05], [.153, .683, -.05]], .012);
  for (const z of [.23, .49]) box(p, 'WoodDark', -.23, .211, z, .087, .42, .08);
  box(p, 'Wood', -.012, .438, .356, .49, .069, .403);
  const cutting = box(p, 'WoodLight', -.058, .481, .359, .29, .028, .24);
  cutting.rotation.y = -.13;
  for (const [x, z, color] of [[.012, .277, 'Apple'], [-.066, .368, 'Wheat'], [-.135, .402, 'Herb']])
    part(p, angular, color, x, .522, z, .112, .079, .097);
  roundJar(p, .171, .475, .391, .179, ship ? 'Verdigris' : 'Clay');
}

function benchFurniture(p, ship) {
  for (const x of [-.26, .26]) for (const z of [-.409, .409])
    box(p, 'WoodDark', x, .303, z, .093, .604, .105);
  box(p, 'Wood', 0, .174, 0, .58, .07, .90);
  box(p, 'WoodLight', 0, .657, 0, .70, .112, .965);
  box(p, 'WoodDark', -.292, .721, 0, .087, .045, .959);
  box(p, 'IronDark', .283, .762, -.309, .132, .111, .16);
  box(p, 'Steel', .283, .824, -.309, .143, .039, .184);
  part(p, circ, 'Iron', .354, .747, -.309, .035, .022, .039).rotation.z = PI / 2;
  beam(p, 'WoodDark', [-.15, .743, -.163], [.10, .744, .013], .033);
  box(p, 'Iron', .105, .751, .014, .115, .056, .070).rotation.y = -.88;
  box(p, ship ? 'ClothBlue' : 'SageCloth', -.086, .721, .250, .336, .018, .32).rotation.y = .14;
  for (let i = 0; i < 3; i++) beam(p, 'Wood', [-.174, .239, -.34 + i * .1], [.14, .245, -.08 + i * .1], .075);
  roundJar(p, -.118, .713, .383, .16, 'Stone');
}

function chartFurniture(p, ship) {
  box(p, 'WoodDark', .015, .369, 0, .48, .738, .45);
  box(p, 'WoodLight', -.02, .75, 0, .55, .062, .55);
  box(p, 'Canvas', -.08, .793, .005, .333, .020, .382).rotation.y = -.18;
  for (let i = 0; i < 4; i++) {
    const z = -.112 + i * .068;
    beam(p, i === 2 ? 'Verdigris' : 'Leather', [-.198, .807, z], [.033, .807, z - .032], .009);
  }
  book(p, .131, .781, -.078, ship ? 'Navy' : 'Wine', .19);
  const dial = part(p, circ, 'Bronze', .121, .805, .159, .115, .04, .115);
  box(p, 'IronDark', .121, .832, .159, .01, .01, .090).rotation.y = -.31;
  dial.castShadow = false;
}

function pilotWheel(p, y, z, radius = .27) {
  const wheel = groupAt(p, 0, y, z);
  part(wheel, new T.TorusGeometry(radius, .031, 5, 14), 'WoodLight', 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const t = i * TAU / 6;
    beam(wheel, 'Wood', [0, 0, .015], [Math.sin(t) * radius * 1.17, Math.cos(t) * radius * 1.17, .015], .041);
  }
  const pin = part(wheel, circ, 'Bronze', 0, 0, .028, .117, .075, .117);
  pin.rotation.x = PI / 2;
  fitBatch(wheel);
  return wheel;
}

function helmFurniture(p, ship) {
  if (ship) {
    box(p, 'WoodDark', 0, .371, -.062, .23, .742, .25);
    box(p, 'WoodLight', 0, .727, -.062, .27, .081, .28);
    return pilotWheel(p, .85, .105);
  }
  // Forward-facing driver's seat and rein bar. There is no decorative wheel on land.
  box(p, 'WoodDark', 0, .296, -.063, .52, .592, .374);
  box(p, 'Leather', 0, .610, -.092, .548, .087, .324);
  for (const x of [-.233, .233]) beam(p, 'Wood', [x, .61, .128], [x, .938, .152], .047);
  box(p, 'WoodLight', 0, .916, .145, .51, .107, .047);
  for (const x of [-.129, .129])
    curvedTimber(p, 'Leather', [[x, .47, -.272], [x, .773, -.185], [x, .974, -.147], [x * .72, .835, -.186]], .019);
  return null;
}

function hatchFurniture(p, ship) {
  for (let i = 0; i < 3; i++) box(p, ship ? 'Driftwood' : 'WoodLight', 0, .024, -.16 + i * .163, .90, .046, .143);
  const color = ship ? 'Bronze' : 'WoodDark';
  for (const x of [-.422, .422]) {
    box(p, color, x, .058, 0, .048, .094, .505);
    box(p, 'Wood', x, .367, .212, .057, .63, .071);
  }
  for (const x of [-.30, .30]) box(p, 'Brass', x, .055, .172, .028, .011, .029);
}

const directionMarks = [[0, .15], [-.11, -.045], [0, .021], [.11, -.045]];
function markFloor(p, ship) {
  const runner = ship ? 'SageCloth' : 'Ochre';
  box(p, 'WoodDark', 0, .005, .294, .68, .010, 3.58);
  box(p, runner, 0, .012, .294, .63, .010, 3.51);
  for (const x of [-.276, .276]) box(p, 'Rope', x, .022, .29, .024, .006, 3.46);
  for (const z of [-1.33, 1.92]) {
    box(p, 'Canvas', 0, .022, z, .606, .006, .042);
    box(p, 'Driftwood', 0, .022, z + .059, .591, .006, .018);
  }
  for (const z of [-.18, .77]) {
    const stripe = box(p, 'Canvas', 0, .021, z, .184, .009, .184);
    stripe.rotation.y = PI / 4;
    box(p, ship ? 'Navy' : 'Wine', 0, .032, z, .127, .005, .127).rotation.y = PI / 4;
  }
  for (let n = 0; n < directionMarks.length; n++) {
    const a = directionMarks[n], b = directionMarks[(n + 1) % directionMarks.length];
    beam(p, 'Linen', [a[0], .055, 2.52 + a[1]], [b[0], .055, 2.52 + b[1]], .019);
  }
}

function woodenFloor(p, ship) {
  // True board seams, staggered across the walking deck.
  box(p, 'WoodDark', 0, -.095, 0, 3.33, .18, 6.64);
  const color = ship ? ['Driftwood', 'WoodLight', 'Wood'] : ['WoodLight', 'Wood', 'WoodLight'];
  for (let lane = 0; lane < 12; lane++) {
    const x = -1.51 + lane * .275;
    const splits = [-3.3, -1.36 + (lane % 3) * .41, .65 + (lane % 4) * .26, 3.3];
    for (let i = 0; i < splits.length - 1; i++) {
      const a = splits[i], b = splits[i + 1];
      box(p, color[(lane + i * 2) % 3], x, -.025, (a + b) * .5, .267, .05, b - a - .012);
      for (const z of [a + .064, b - .064]) box(p, 'IronDark', x + (lane % 2 === 0 ? -.089 : .089), .002, z, .019, .007, .018);
    }
  }
}

function windowWall(p, x, z, ship) {
  const sx = ship ? .780 : .851, frame = ship ? 'Bronze' : 'WoodDark';
  box(p, ship ? 'Driftwood' : 'Canvas', x, .635, z, .085, .186, sx);
  box(p, ship ? 'Driftwood' : 'Canvas', x, 1.833, z, .085, .146, sx);
  for (const side of [-1, 1]) {
    box(p, ship ? 'Wood' : 'Canvas', x, 1.189, z + side * sx * .37, .085, 1.03, sx * .316);
  }
  const pane = box(p, 'Glass', x + .030, 1.242, z, .047, .601, .535);
  pane.castShadow = false;
  box(p, 'Window', x + .060, 1.238, z - .118, .009, .462, .147);
  box(p, 'Window', x + .060, 1.238, z + .118, .009, .462, .147);
  for (const y of [.965, 1.52]) box(p, frame, x + .073, y, z, .069, .050, .611);
  for (const dz of [-.282, 0, .282]) box(p, frame, x + .085, 1.242, z + dz, .063, .589, .052);
  box(p, 'WoodLight', x + .122, .942, z, .242, .052, .653);
}

function hull(p, y = 0, cutaway = false) {
  const rib = s => s * (cutaway ? .91 : 1);
  // Tapered hull from waterline to gunwale. Deck centre remains entirely flat.
  for (let i = 0; i < rings.length; i++) {
    const [x, z] = rings[i], [nx, nz] = rings[(i + 1) % rings.length];
    const lo = [x * .70, y - .67, z * .86], loNext = [nx * .70, y - .67, nz * .86];
    const mid = [x * .90, y - .23, z * .96], midNext = [nx * .90, y - .23, nz * .96];
    const top = [x, y + .105, z], topNext = [nx, y + .105, nz];
    panel(p, i % 3 === 0 ? 'WoodDark' : 'Wood', lo, mid, midNext, loNext);
    panel(p, i % 2 ? 'Cloak' : 'SageCloth', mid, top, topNext, midNext);
    beam(p, 'WoodLight', top, topNext, .088);
    const a = [x * .98, y + .055, z * .978], b = [nx * .98, y + .055, nz * .978];
    part(p, triangleSurface([...a, 0, y + .055, 0, ...b]), 'Driftwood', 0, 0, 0);
    // No tall posts at the stern aperture.
    if (i > 0 && i !== 8 && i !== 9) box(p, 'WoodDark', x * .953, y + rib(.33), z * .98, .063, rib(.55), .063);
    if (!cutaway && i !== 8)
      beam(p, 'Rope', [x * .953, y + .57, z * .98], [nx * .953, y + .57, nz * .98], .035);
  }
}

function cabinBack(interior, ship) {
  const floor = interior.floor, wall = interior.wall, stops = interior.stops;
  const beamTone = ship ? 'WoodDark' : 'WoodLight';
  for (const x of [-1.637, 1.637]) {
    box(floor, ship ? 'Cloak' : 'Wood', x, .268, 0, .115, .533, 6.77);
    box(floor, 'WoodLight', x, .541, 0, .15, .048, 6.81);
    const plane = x < 0 ? wall : stops;
    for (const z of [-3.01, -1.695, -.492, .678, 1.885, 3.18]) {
      box(plane, beamTone, x, .835, z, .099, 1.67, .097);
      box(floor, 'Bronze', x + (x < 0 ? .064 : -.064), .358, z, .031, .050, .051);
    }
  }
  for (const z of [-2.31, -1.087, .102, 1.292, 2.52]) {
    windowWall(wall, -1.647, z, ship);
  }
  beam(wall, 'WoodDark', [-1.61, 1.96, -3.24], [-1.61, 1.96, 3.30], .101);
  for (const x of [-1.33, 1.33]) box(floor, ship ? 'Cloak' : 'Wood', x, .248, 3.32, .81, .495, .12);
  for (const x of [-.59, .59]) box(floor, 'WoodDark', x, .493, 3.29, .095, .98, .122);
  beam(floor, 'WoodLight', [-1.49, .525, 3.354], [-.64, .525, 3.354], .058);
  beam(floor, 'WoodLight', [.64, .525, 3.354], [1.49, .525, 3.354], .058);
  if (ship) {
    for (const x of [-.91, .91]) {
      curvedTimber(floor, 'Rope', [[x, .084, -3.35], [x + .11, .116, -3.46], [x + .26, .093, -3.30], [x + .23, .095, -3.16], [x + .11, .081, -3.17], [x, .083, -3.25]], .039);
    }
  } else {
    box(floor, 'WoodDark', 0, .251, -3.340, 3.3, .503, .119);
    for (const z of [-2.85, 2.13]) {
      // Hooks and hanging cloth rolled up into the exposed canvas side.
      part(wall, circ, 'Canvas', -1.624, 1.88, z, .184, .80, .184).rotation.x = PI / 2;
      for (const dz of [-.32, .32]) {
        box(wall, 'Leather', -1.62, 1.886, z + dz, .201, .201, .023);
      }
    }
  }
}

function pointLight(p, color, x, y, z, intensity, distance) {
  const light = new T.PointLight(color, intensity, distance, 1.8);
  light.position.set(x, y, z);
  p.add(light);
  return light;
}

function sceneryMaterial(water) {
  return new T.ShaderMaterial({
    uniforms: { travel: { value: 0 }, clock: { value: 0 } },
    vertexShader: `
      varying vec2 localGround;
      void main() {
        localGround = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      precision highp float;
      varying vec2 localGround;
      uniform float travel;
      uniform float clock;
      void main() {
        vec2 p = vec2(localGround.x, localGround.y + travel);
        vec3 color;
        ${water ? `
          float bands = sin(p.x*1.77+p.y*.94+sin(p.y*1.32-clock))*.48 + sin(p.y*2.77-p.x*.48+clock*.8)*.24;
          float reflected = smoothstep(.67,.80,bands + .18*sin(p.x*7.5+clock*1.1)*sin(p.y*3.1));
          float wake = (1.-smoothstep(-4.7,-.8,localGround.y)) * (1.-smoothstep(.10,.28,abs(abs(localGround.x)-1.9+localGround.y*.21)));
          color = mix(vec3(.07,.177,.213),vec3(.20,.36,.39),.47+bands*.40+reflected*.27+wake*.2);
        ` : `
          float verge = smoothstep(1.82,2.38,abs(p.x)+sin(p.y*.9)*.055);
          float drift = (sin(p.y*1.9+p.x*.68) + sin(p.x*7.5-p.y*5.3))*.024;
          float track = 1.-smoothstep(.015,.11,abs(abs(p.x)-1.44));
          color = mix(vec3(.32,.26,.154) - track*.036,vec3(.194,.257,.138),verge) + drift;
        `}
        color *= 1. - min(.37,length(localGround)*.020);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const makers = {
  door: hatchFurniture, helm: helmFurniture, galley: galleyFurniture, bunk: bunkFurniture,
  chest: chestFurniture, bench: benchFurniture, chart: chartFurniture,
};

function roomDressing(ship) {
  const interior = Object.fromEntries(['root', 'floor', 'wall', 'stops', 'fixtures'].map(id => [id, new T.Group()]));
  interior.root.add(interior.floor, interior.wall, interior.stops, interior.fixtures);
  if (ship) hull(interior.floor, -.094, true);
  else {
    const carriage = groupAt(interior.floor, 0, -.74, 0);
    interior.wheels = [...wheelsAt(carriage, 1.98, true), ...wheelsAt(carriage, -1.96, false)];
    for (const x of [-.62, .62]) beam(carriage, 'WoodDark', [x, .47, -3.30], [x, .74, -4.34], .076);
    beam(carriage, 'WoodLight', [-1.018, .74, -4.34], [1.018, .74, -4.34], .081);
    box(carriage, 'WoodDark', 0, .58, 0, 3.41, .21, 6.65);
    fitBatch(carriage);
  }
  woodenFloor(interior.floor, ship);
  cabinBack(interior, ship);
  markFloor(interior.floor, ship);
  for (const [fixture, layout] of Object.entries(INTERIOR_FIXTURES)) {
    const p = groupAt(interior.fixtures, layout.x, 0, layout.z);
    interior[fixture] = p;
    const detail = makers[fixture](p, ship);
    if (fixture === 'helm') interior.wheel = detail;
    fitBatch(p);
  }
  interior.soundingLead = groupAt(interior.chart, .229, .678, .193);
  box(interior.soundingLead, 'Iron', .021, .015, 0, .068, .032, .032);
  const loop = new T.TorusGeometry(.030, .0055, 5, 12);
  part(interior.soundingLead, loop, 'Linen', .061, -.021, 0).rotation.y = PI / 2;
  beam(interior.soundingLead, 'Linen', [.061, -.044, 0], [.065, -.154, .012], .008);
  part(interior.soundingLead, new T.CylinderGeometry(.029, .048, .102, 8), 'Bronze', .066, -.195, .013);
  part(interior.soundingLead, new T.CylinderGeometry(.048, .012, .038, 8), 'Iron', .066, -.265, .013);
  fitBatch(interior.soundingLead);
  const chest = INTERIOR_FIXTURES.chest;
  interior.freight = groupAt(interior.fixtures, chest.x + .04, .56, chest.z - .025);
  box(interior.freight, 'WoodLight', 0, .102, 0, .339, .199, .248);
  box(interior.freight, 'WoodDark', 0, .199, 0, .351, .038, .259);
  for (const x of [-.102, .102]) {
    box(interior.freight, 'Linen', x, .221, 0, .025, .012, .267);
    box(interior.freight, 'Linen', x, .113, .127, .025, .214, .011);
  }
  box(interior.freight, 'Ivory', 0, .224, .019, .11, .008, .087);
  part(interior.freight, ball, 'Bronze', .033, .231, .046, .031, .011, .031);
  fitBatch(interior.freight);
  lantern(interior.floor, -1.39, 1.43, 2.24, .72);
  lantern(interior.floor, -.53, 1.16, -2.83, .62);
  pointLight(interior.floor, '#ffb47a', -1.35, 1.45, 2.13, 3.2, 3.8);
  pointLight(interior.floor, '#ffce8b', -.51, 1.35, -2.82, 3.4, 3.7);
  interior.embers = pointLight(interior.floor, '#ff9464', -.46, .48, -1.05, 2.6, 2.7);
  for (const p of [interior.floor, interior.wall, interior.stops]) fitBatch(p);

  const proxyMaterial = dummy;
  interior.proxies = Object.entries(INTERIOR_FIXTURES).map(([fixture, layout]) => {
    const proxy = new T.Mesh(new T.BoxGeometry(layout.width + .08, layout.lift, layout.depth + .08), proxyMaterial);
    proxy.position.set(layout.x, layout.lift * .5, layout.z);
    proxy.userData.hit = { fixture, x: layout.x, z: layout.z };
    proxy.updateMatrixWorld(true);
    return proxy;
  });
  return interior;
}

const models = {
  traveler: { url: 'models/traveler.glb', height: 1.82, clips: { idle: 'Idle', walk: 'Walk', work: 'Work' } },
  leda: { url: 'models/ferryman.glb', height: 1.64, clips: { idle: 'Idle', talk: 'Point' } },
  ori: { url: 'models/campaign-joss.glb', height: 1.63, clips: { idle: 'Idle', talk: 'Point' } },
  sana: { url: 'models/campaign-edda.glb', height: 1.68, clips: { idle: 'Idle', talk: 'Point' } },
};

export class WildernessInterior {
  constructor(canvas, renderer) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#1e3635');
    this.camera = new T.PerspectiveCamera(39, 1, .10, 75);
    this.ray = new T.Raycaster();
    this.pointer = new T.Vector2();
    this.crewPick = new T.Sphere(new T.Vector3(), .54);
    this.crewActors = [];
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.bearing = .60;
    this.pitch = .95;
    this.distance = 11.8;
    this.actual = { bearing: .60, pitch: .95, distance: 11.8 };
    this.cameraTarget = new T.Vector3();
    this.elapsed = 0;
    this.travel = 0;
    this.rooms = {};
    this.surroundings = {};
    this.scene.add(new T.HemisphereLight('#e6eff3', '#b49c7c', 1.75));
    this.key = new T.DirectionalLight('#ffeed4', 2.2);
    this.key.position.set(-4.5, 7, 2.9);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.normalBias = .018;
    this.key.shadow.bias = -.00026;
    Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 20 });
    this.scene.add(this.key);
    this.models = new Models(models);
    this.actors = new Map();
    this.ready = false;
    this.catalogueReady = this.models.load().then(() => {
      this.ready = true;
      for (const [id, entry] of this.actors) this.rebuildActor(id, entry.role);
    });
    this.deckHint = new T.Mesh(new T.RingGeometry(.39, .43, 36).rotateX(-PI / 2),
      new T.MeshBasicMaterial({ color: '#e9c780', transparent: true, opacity: .66, depthWrite: false }));
    this.deckHint.visible = false;
    this.deckHint.renderOrder = 2;
    this.scene.add(this.deckHint);
    this.reset();
  }

  reset() {
    this.firstFrame = true;
    this.hover = null;
    this.selected = null;
    this.held = false;
  }

  prepare(form) {
    if (this.rooms[form]) return this.rooms[form];
    const ship = form === 'ship';
    const dressing = roomDressing(ship);
    this.scene.add(dressing.root);
    const surround = new T.Mesh(new T.PlaneGeometry(84, 84), sceneryMaterial(ship));
    surround.position.y = ship ? -.53 : -.77;
    surround.rotation.x = -PI / 2;
    surround.receiveShadow = false;
    this.scene.add(surround);
    this.surroundings[form] = surround;
    this.rooms[form] = dressing;
    return dressing;
  }

  rebuildActor(id, role) {
    const previous = this.actors.get(id)?.actor;
    const slot = role === 'traveler' || this.models.templates.has(role) ? role : 'traveler';
    const actor = this.models.make(slot, { animated: true, tracked: false });
    actor.scale.setScalar(role === 'traveler' ? .77 : .74);
    if (previous) {
      actor.position.copy(previous.position);
      actor.quaternion.copy(previous.quaternion);
      previous.removeFromParent();
    }
    this.scene.add(actor);
    this.actors.set(id, { actor, role });
    return actor;
  }

  placeActor(id, role, x, z, facing, speed, dt, pose) {
    const actor = this.actors.get(id)?.actor ?? this.rebuildActor(id, role);
    actor.position.set(x, 0, z);
    const turn = Math.atan2(Math.sin(facing - actor.rotation.y), Math.cos(facing - actor.rotation.y));
    actor.rotation.y += turn * (this.firstFrame ? 1 : 1 - Math.exp(-17 * dt));
    actor.userData.animate?.(pose ?? (speed > .10 ? 'walk' : 'idle'), dt, 0, Math.max(.7, Math.min(1.32, speed / 2.1)));
    actor.visible = true;
  }

  orbit(dx, dy) {
    this.bearing = T.MathUtils.clamp(this.bearing - dx * .008, -.56, 1.24);
    this.pitch = T.MathUtils.clamp(this.pitch + dy * .007, .82, 1.40);
  }

  zoom(delta) {
    this.distance = T.MathUtils.clamp(this.distance * Math.exp(delta * .0011), 6.5, 15.2);
  }

  direction(x, z) {
    const turn = this.actual.bearing, cos = Math.cos(turn), sin = Math.sin(turn);
    return [x * cos + z * sin, -x * sin + z * cos];
  }

  project(x, z, lift = 0) {
    const p = new T.Vector3(x, lift, z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return [rect.left + (p.x + 1) / 2 * rect.width, rect.top + (1 - p.y) / 2 * rect.height];
  }

  pick(clientX, clientY) {
    if (!this.form) return null;
    const { width, height, left, top } = this.canvas.getBoundingClientRect();
    if (!width || !height) return null;
    this.pointer.set(2 * (clientX - left) / width - 1, 1 - 2 * (clientY - top) / height);
    this.ray.setFromCamera(this.pointer, this.camera);
    const [fixture] = this.ray.intersectObjects(this.rooms[this.form].proxies, false);
    let distance = fixture?.distance ?? Infinity;
    let result = fixture?.object.userData.hit ?? null;
    for (const person of this.crewActors) {
      const x = person.interiorX, z = person.interiorZ;
      this.crewPick.center.set(x, .705, z);
      const hit = this.ray.ray.intersectSphere(this.crewPick, foot);
      if (!hit) continue;
      const next = hit.distanceTo(this.ray.ray.origin);
      if (next >= distance) continue;
      distance = next;
      result = { crew: person.id, q: person.q, r: person.r, x, z };
    }
    if (result) return result;
    const point = this.ray.ray.intersectPlane(floorPlane, foot);
    if (!point || Math.abs(point.x) > room.x || Math.abs(point.z) > room.z) return null;
    return { x: point.x, z: point.z };
  }

  render(state, dt = 0) {
    const inside = state.interior;
    if (!inside) return;
    const form = state.voyage?.form === 'ship' ? 'ship' : 'caravan';
    const dressing = this.prepare(form);
    dressing.freight.visible = (state.trade?.contract?.freight?.length ?? 0) > 0;
    dressing.soundingLead.visible = !!state.offshore?.soundingLead;
    const changed = this.form !== form;
    this.form = form;
    for (const [key, object] of Object.entries(this.rooms)) object.root.visible = key === form;
    for (const [key, floor] of Object.entries(this.surroundings)) floor.visible = key === form;
    const surround = this.surroundings[form];
    const reduce = this.reduced.matches;
    this.elapsed += dt;
    if (state.voyage?.moving) this.travel = (this.travel + dt * (form === 'ship' ? .58 : .85)) % 720;
    surround.material.uniforms.travel.value = reduce ? 0 : this.travel;
    surround.material.uniforms.clock.value = reduce ? 0 : this.elapsed;
    dressing.embers.intensity = 2.6 + (reduce ? 0 : Math.sin(this.elapsed * 6.9) * .10 + Math.sin(this.elapsed * 12.2) * .07);
    if (dressing.wheels && !reduce) for (const wheel of dressing.wheels) wheel.rotation.x = this.travel / .53;
    if (dressing.wheel) dressing.wheel.rotation.z = !reduce && state.voyage?.moving ? .12 * Math.sin(this.elapsed * 1.2) : 0;
    for (const { actor } of this.actors.values()) actor.visible = false;
    this.placeActor('traveler', 'traveler', inside.x, inside.z, inside.facing, inside.speed, dt);
    const crew = state.crew?.people ?? [];
    this.crewActors = crew.filter(person => person.hired &&
      Number.isFinite(person.interiorX) && Number.isFinite(person.interiorZ));
    for (const person of this.crewActors) {
      const steering = person.id === state.crew?.activePilot;
      const facing = steering ? PI : person.interiorX > 0 ? -PI / 2 : PI / 2;
      const speaking = state.crew?.dialogue?.id === person.id;
      this.placeActor(person.id, Object.hasOwn(models, person.id) ? person.id : 'traveler',
        person.interiorX, person.interiorZ, speaking ? Math.atan2(inside.x - person.interiorX, inside.z - person.interiorZ) : facing,
        0, dt, speaking ? 'talk' : 'idle');
    }
    const active = this.hover ?? this.selected;
    const targetFixture = INTERIOR_FIXTURES[active?.fixture ?? active];
    const targetActor = active?.crew ? this.crewActors.find(person => person.id === active.crew) : null;
    this.deckHint.visible = !!(targetFixture || targetActor);
    if (targetActor) this.deckHint.position.set(targetActor.interiorX, .052, targetActor.interiorZ);
    else if (targetFixture) this.deckHint.position.set(targetFixture.x, .052, targetFixture.z);

    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const aspect = width / height;
    const dpi = Math.min(devicePixelRatio || 1, 1.5);
    if (this.renderer.getPixelRatio() !== dpi) this.renderer.setPixelRatio(dpi);
    const size = this.renderer.getSize(this.pointer);
    if (size.x !== width || size.y !== height) this.renderer.setSize(width, height, false);
    if (aspect !== this.camera.aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    const alpha = this.firstFrame || changed || reduce ? 1 : 1 - Math.exp(-10 * dt);
    const portrait = 1 - T.MathUtils.smoothstep(aspect, .57, 1.15);
    const goalBearing = this.bearing * (1 - portrait * .56);
    const goalDistance = this.distance * (1 + portrait * .55);
    this.actual.bearing = T.MathUtils.lerp(this.actual.bearing, goalBearing, alpha);
    this.actual.pitch = T.MathUtils.lerp(this.actual.pitch, this.pitch, alpha);
    this.actual.distance = T.MathUtils.lerp(this.actual.distance, goalDistance, alpha);
    target.set(inside.x * .20, .36, inside.z * .18 - .26);
    this.cameraTarget.lerp(target, alpha);
    const horizontal = this.actual.distance * Math.cos(this.actual.pitch);
    this.camera.position.set(this.cameraTarget.x + Math.sin(this.actual.bearing) * horizontal,
      this.cameraTarget.y + this.actual.distance * Math.sin(this.actual.pitch),
      this.cameraTarget.z + Math.cos(this.actual.bearing) * horizontal);
    this.camera.lookAt(this.cameraTarget);
    // Only rear walls retain the high panelling. Low sides preserve walk-up visibility.
    dressing.wall.visible = this.camera.position.x > -.45;
    dressing.stops.visible = false;
    this.firstFrame = false;
    this.renderer.render(this.scene, this.camera);
  }
}

function exteriorRoof(p, length, half, bottom, height, centerZ, ship) {
  const segments = 12;
  const curve = (i, z) => {
    const t = i * PI / segments;
    return [half * Math.cos(t), bottom + height * Math.sin(t), z];
  };
  const material = ship ? ['SlateWool', 'Navy', 'ClothBlue'] : ['Canvas', 'Linen', 'Canvas'];
  for (let panelIndex = 0; panelIndex < 5; panelIndex++) {
    const z = centerZ - length / 2 + panelIndex * length / 5;
    const far = z + length / 5;
    for (let i = 0; i < segments; i++) {
      panel(p, material[(i + panelIndex * 2) % 3], curve(i, z), curve(i + 1, z), curve(i + 1, far), curve(i, far));
      if (panelIndex > 0) beam(p, ship ? 'Cloak' : 'Rope', curve(i, z), curve(i + 1, z), .031);
    }
  }
  for (const z of [centerZ - length * .5, centerZ + length * .5]) {
    const side = z < centerZ ? -1 : 1;
    for (let i = 0; i < segments; i++) {
      const a = curve(i, z), b = curve(i + 1, z);
      const center = [0, bottom, z];
      part(p, triangleSurface(side < 0 ? [...a, ...center, ...b] : [...a, ...b, ...center]), ship ? 'Navy' : 'Canvas', 0, 0, 0);
      beam(p, ship ? 'WoodDark' : 'Rope', a, b, .049);
    }
  }
  for (const x of [-half, half]) beam(p, 'WoodDark', [x, bottom, centerZ - length * .5], [x, bottom, centerZ + length * .5], .081);
}

function exteriorCabin(p, ship) {
  const half = ship ? 1.35 : 1.58, length = ship ? 3.68 : 5.73;
  const zc = ship ? .549 : .21, middleY = ship ? 1.02 : 1.42;
  const end = zc + length / 2, front = zc - length / 2;
  const base = middleY - .82, roofY = middleY + .82;
  const bays = 4, step = length / bays;
  for (const x of [-half, half]) {
    const wood = ship ? 'Driftwood' : 'WoodLight';
    for (const dy of [-.676, -.404, -.134, .675])
      box(p, dy === -.134 ? 'Wood' : wood, x, middleY + dy, zc, .11, .26, length);
    for (let bay = 0; bay <= bays; bay++) {
      const z = front + bay * step;
      box(p, 'WoodDark', x, middleY, z, .126, 1.72, .102);
      if (bay < bays) {
        const zmid = z + step * .5;
        for (const sign of [-1, 1]) {
          box(p, wood, x, middleY + .29, zmid + sign * step * .34, .11, .638, step * .32);
        }
        box(p, 'Wood', x, middleY + .325, zmid, .135, .58, step * .442);
        box(p, 'Window', x + Math.sign(x) * .074, middleY + .325, zmid, .025, .439, step * .326);
        box(p, 'IronDark', x + Math.sign(x) * .092, middleY + .326, zmid, .021, .439, .037);
        box(p, 'WoodDark', x + Math.sign(x) * .128, middleY + .10, zmid, .209, .071, step * .474);
      }
    }
    box(p, 'WoodDark', x, base + .046, zc, .138, .08, length);
  }
  for (const z of [front, end]) {
    box(p, ship ? 'Driftwood' : 'Wood', 0, middleY, z, half * 2, 1.62, .119);
    for (const x of [-half, 0, half]) box(p, 'WoodDark', x, middleY, z + .057, .101, 1.65, .103);
    box(p, 'WoodLight', 0, roofY - .026, z + .05, half * 2.05, .108, .085);
  }
  // Rear doorway and boarding step, centred over the interior threshold.
  box(p, 'WoodDark', 0, base + .71, end + .077, .94, 1.42, .098);
  for (const x of [-.284, 0, .284]) box(p, ship ? 'Cloak' : 'SageCloth', x, base + .677, end + .138, .269, 1.31, .072);
  for (const dy of [.203, .951]) box(p, 'WoodDark', 0, base + dy, end + .186, .89, .093, .059);
  part(p, new T.TorusGeometry(.064, .017, 5, 10), 'Bronze', .267, base + .707, end + .24);
  box(p, 'WoodLight', 0, base - .022, end + .267, 1.057, .104, .444);
  if (!ship) {
    box(p, 'WoodDark', 0, base - .264, end + .457, .908, .094, .382);
    for (const x of [-.46, .46]) beam(p, 'WoodDark', [x, .22, end + .49], [x, base + .27, end + .054], .091);
  }
  lantern(p, -.66, base + 1.18, end + .195, .62);
  exteriorRoof(p, length + .28, half + .105, roofY, ship ? .53 : .80, zc, ship);
  const chimneyZ = zc - .604;
  part(p, circ, 'IronDark', -half * .75, roofY + (ship ? .44 : .63), chimneyZ, .218, .56, .218);
  part(p, circ, 'Iron', -half * .75, roofY + (ship ? .757 : .938), chimneyZ, .287, .081, .287);
}

function wheelsAt(p, z, large) {
  const wheels = [];
  const radius = large ? .55 : .483;
  disc(p, 'IronDark', 0, radius, z, .102, 3.67);
  for (const x of [-1.747, 1.747]) {
    const wheel = groupAt(p, x, radius, z);
    const frame = part(wheel, new T.TorusGeometry(radius - .053, .078, 5, 16), 'WoodDark', 0, 0, 0);
    frame.rotation.y = PI / 2;
    const rim = part(wheel, new T.TorusGeometry(radius - .027, .045, 5, 16), 'IronDark', 0, 0, 0);
    rim.rotation.y = PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      beam(wheel, i % 2 ? 'WoodLight' : 'Wood', [0, 0, 0], [0, (radius - .055) * Math.cos(a), (radius - .055) * Math.sin(a)], .064);
    }
    disc(wheel, 'Bronze', 0, 0, 0, .214, .222);
    disc(wheel, 'WoodDark', .097 * Math.sign(x), 0, 0, .107, .105);
    fitBatch(wheel);
    wheels.push(wheel);
  }
  return wheels;
}

export function makeDraftAnimal(p, horse, color) {
  const animal = groupAt(p);
  const coat = color ?? (horse ? 'Leather' : 'Bristle');
  const top = horse ? 1.02 : .86;
  const body = groupAt(animal, 0, top, 0);
  part(body, ball, coat, 0, 0, .013, horse ? .67 : .79, horse ? .64 : .70, horse ? 1.43 : 1.38);
  part(body, ball, coat, 0, .071, -.33, horse ? .51 : .71, horse ? .71 : .82, .69);
  part(body, ball, coat, 0, -.011, .432, horse ? .51 : .61, .591, .52);
  if (!horse) {
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const tufts = part(body, angular, i % 2 ? coat : 'DarkLeather', side * (.296 - i * .013), -.233, -.42 + i * .279, .28, .46 - (i % 2) * .07, .39);
      tufts.rotation.x = -.15 + i * .07;
    }
  }
  const neck = groupAt(body, 0, horse ? .24 : .058, -.48);
  const neckMass = part(neck, ball, coat, 0, .095, -.072, horse ? .39 : .57, horse ? .82 : .53, .59);
  neckMass.rotation.x = horse ? .38 : .65;
  const head = groupAt(neck, 0, horse ? .353 : .096, horse ? -.298 : -.295);
  const jaw = part(head, ball, coat, 0, -.089, -.044, horse ? .39 : .49, horse ? .625 : .46, horse ? .395 : .46);
  jaw.rotation.x = .32;
  part(head, ball, 'DarkLeather', 0, -.227, -.12, horse ? .344 : .447, .231, .342);
  part(head, angular, horse ? 'Ivory' : 'Bristle', 0, -.025, -.237, horse ? .101 : .371, horse ? .363 : .223, .091);
  for (const side of [-1, 1]) {
    part(head, ball, 'Pupil', side * (horse ? .167 : .204), -.004, -.121, .046, .040, .051);
    const ear = part(head, angular, coat, side * (horse ? .131 : .246), horse ? .229 : .080, .019, .114, horse ? .23 : .149, .097);
    ear.rotation.z = side * -.36;
    if (!horse) {
      const signed = x => side * x;
      curvedTimber(head, 'Ivory', [[signed(.164), .069, .062], [signed(.299), .095, .048], [signed(.438), .186, -.024], [signed(.471), .305, -.136]], .038);
    }
  }
  if (horse) {
    for (let i = 0; i < 4; i++) {
      part(neck, angular, 'HairDark', .011, .356 - i * .153, .143 + i * .033, .196, .219, .226);
    }
  } else {
    part(head, angular, 'Bristle', 0, -.292, .020, .189, .319, .142);
  }
  const tail = groupAt(body, 0, .166, .64);
  curvedTimber(tail, horse ? 'HairDark' : 'DarkLeather', [[0, 0, 0], [.028, -.16, .18], [.038, -.399, .265], [.107, -.54, .296]], horse ? .065 : .044);
  const legs = [];
  for (const z of [-.382, .445]) {
    for (const x of [-.229, .229]) {
      const knee = groupAt(body, x, -.179, z);
      part(knee, ball, coat, 0, -.104, 0, .236, .365, .236);
      beam(knee, coat, [0, -.139, 0], [0, -(top - .275), z > 0 ? -.072 : -.034], horse ? .115 : .142);
      box(knee, 'Coal', 0, -(top - .214), z > 0 ? -.103 : -.054, .173, .083, .224);
      fitBatch(knee);
      legs.push(knee);
    }
  }
  fitBatch(head);
  fitBatch(neck);
  fitBatch(body);
  fitBatch(tail);
  return { animal, body, head, tail, legs };
}

function riggedSail(p) {
  const mastZ = -2.49;
  box(p, 'WoodDark', 0, .531, mastZ, .314, .197, .327);
  beam(p, 'WoodLight', [0, .552, mastZ], [0, 4.23, mastZ], .148);
  for (const x of [-1.42, 1.42]) beam(p, 'Rope', [x, .388, mastZ + .41], [0, 4.06, mastZ], .030);
  beam(p, 'Rope', [0, .87, -3.98], [0, 4.04, mastZ], .025);
  // The running lines anchor ahead of the cabin, clear of its roof and aisle.
  beam(p, 'Rope', [1.55, .79, -1.57], [0, 4.12, mastZ], .023);
  const sail = groupAt(p, 0, 0, mastZ);
  beam(sail, 'WoodDark', [-1.71, 3.19, .034], [1.78, 3.80, .064], .096);
  const strips = 10;
  for (let i = 0; i < strips; i++) {
    const sample = (j, bottom) => {
      const t = (j / strips) * 2 - 1;
      const arch = Math.cos(t * PI / 2);
      return bottom ? [t * 1.55, 1.40 + t * .29 + arch * .156, arch * .551 - .099]
        : [t * 1.69, 3.50 + t * .29, arch * .133 + .052];
    };
    const bl = sample(i, true), br = sample(i + 1, true), tr = sample(i + 1, false), tl = sample(i, false);
    const stripe = i === 3 || i === 4 ? 'SageCloth' : i % 3 === 0 ? 'Linen' : 'Canvas';
    panel(sail, stripe, bl, br, tr, tl);
    panel(sail, stripe, tl, tr, br, bl);
    if (i > 0) beam(sail, 'Rope', bl, tl, .022);
    beam(sail, 'Rope', bl, br, .033);
  }
  beam(sail, 'Rope', [-1.55, 1.12, -.099], [-1.47, .455, .44], .022);
  beam(sail, 'Rope', [1.55, 1.68, -.099], [1.48, .454, .47], .022);
  fitBatch(sail);
  return sail;
}

function exteriorPilot(parent, at, seated, cloth) {
  const root = groupAt(parent, ...at);
  if (!seated) root.rotation.y = Math.PI;
  const torso = groupAt(root, 0, seated ? .38 : 1.02, .04);
  part(torso, ball, cloth, 0, .04, .01, .56, .65, .38);
  box(torso, 'Leather', 0, -.17, .015, .49, .075, .36);
  const head = groupAt(torso, 0, .47, -.026);
  part(head, ball, 'SkinTan', 0, 0, 0, .34, .36, .33);
  part(head, ball, 'HairDark', 0, .066, .03, .36, .30, .30);
  part(head, circ, cloth, 0, .21, .014, .43, .12, .39);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = groupAt(torso, side * .25, .23, 0);
    const hand = [side * .045, -.27, seated ? -.31 : -.27];
    beam(arm, cloth, [0, 0, 0], [side * .05, -.20, -.092], .138);
    beam(arm, 'Leather', [side * .05, -.20, -.092], hand, .10);
    part(arm, ball, 'SkinTan', ...hand, .12, .13, .13);
    fitBatch(arm);
    arms.push(arm);
    const knee = [side * .163, seated ? -.03 : .37, seated ? -.36 : -.012];
    const toe = [side * .178, seated ? -.51 : -.01, seated ? -.43 : -.071];
    beam(root, 'SlateWool', [side * .153, seated ? .068 : .69, .035], knee, .183);
    beam(root, 'DarkLeather', knee, toe, .134);
    box(root, 'DarkLeather', toe[0], toe[1], toe[2] - .05, .18, .14, .28);
  }
  fitBatch(head);
  fitBatch(torso);
  fitBatch(root);
  return { root, torso, arms };
}

function refitCradle(parent) {
  const root = groupAt(parent);
  const ribs = [];
  for (let n = 0; n < 4; n++) {
    const rib = groupAt(root, (n - 1.5) * .67, .10, 2.6);
    curvedTimber(rib, 'WoodLight', [[-.42, 0, -.62], [-.20, .20, -.23], [0, .33, .11], [.30, .48, .35]], .066);
    fitBatch(rib);
    ribs.push(rib);
  }
  for (const x of [-1.36, 1.36]) {
    beam(root, 'Driftwood', [x, .03, -1.78], [x, .9, -.15], .122);
    beam(root, 'Driftwood', [x, .03, 1.73], [x, .9, -.15], .122);
  }
  fitBatch(root);
  return { root, ribs };
}

export function makeWildernessVessel() {
  const group = new T.Group();
  const coach = groupAt(group), boat = groupAt(group);
  exteriorCabin(coach, false);
  box(coach, 'WoodDark', 0, .538, .06, 3.29, .19, 6.42);
  for (const x of [-1.45, 1.45]) box(coach, 'Wood', x, .402, .057, .176, .151, 5.8);
  const wheels = [...wheelsAt(coach, 1.98, true), ...wheelsAt(coach, -1.96, false)];
  box(coach, 'Wood', 0, .524, -3.005, 2.27, .117, 1.02);
  box(coach, 'WoodDark', 0, .894, -2.89, 1.723, .567, .295);
  box(coach, 'Leather', 0, 1.202, -2.92, 1.735, .108, .392);
  for (const x of [-.65, .65]) beam(coach, 'WoodDark', [x, .428, -2.676], [x, .678, -4.61], .086);
  beam(coach, 'WoodLight', [-1.04, .731, -4.60], [1.04, .731, -4.60], .082);
  for (const x of [-.717, .717])
    curvedTimber(coach, 'Leather', [[x * .54, 1.235, -3.036], [x * .81, 1.06, -3.84], [x, .96, -4.93]], .022);
  fitBatch(coach);

  // A matched pair of draft bodies carries clear yokes and independently animated legs.
  const draught = groupAt(coach);
  const variants = [false, true].map(horse => [[.72, 'Leather'], [-.72, null]].map(([x, coat]) => {
    const animal = makeDraftAnimal(draught, horse, coat);
    animal.animal.position.set(x, 0, -4.98);
    return animal;
  }));
  hull(boat, .286);
  exteriorCabin(boat, true);
  const sail = riggedSail(boat);
  box(boat, 'Cloak', 0, .534, 3.655, .312, .835, .097);
  const boatHelm = groupAt(boat, 0, .613, 2.785);
  beam(boatHelm, 'WoodDark', [0, -.245, 0], [0, .52, 0], .143);
  pilotWheel(boatHelm, .569, .014, .211);
  for (const side of [-1, 1]) {
    const fender = part(boat, ball, 'Rope', side * 1.93, .165, .90, .304, .525, .298);
    fender.rotation.z = side * .12;
    beam(boat, 'Rope', [side * 1.908, .61, .90], [side * 1.936, .22, .90], .025);
  }
  fitBatch(boat);
  fitBatch(boatHelm);
  const wagonPilot = exteriorPilot(coach, [0, 1.27, -3.10], true, 'SageCloth');
  const riverPilot = exteriorPilot(boat, [0, .37, 3.27], false, 'Cloak');
  const cradle = refitCradle(group);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  coach.visible = true;
  boat.visible = false;
  let lastX, lastZ, roll = 0;
  const sync = (state, dt = 0) => {
    const form = state.voyage?.form === 'ship' ? 'ship' : 'caravan';
    const ship = form === 'ship';
    coach.visible = !ship;
    boat.visible = ship;
    const x = state.caravan?.x ?? 0, z = state.caravan?.z ?? 0;
    const distance = lastX === undefined ? 0 : Math.min(.30, Math.hypot(x - lastX, z - lastZ));
    [lastX, lastZ] = [x, z];
    const isMoving = distance > .002;
    roll += distance;
    const refit = state.voyage?.refitProgress;
    cradle.root.visible = refit != null;
    const unfolded = refit == null ? 0 : Math.floor(refit * 4) + 1;
    for (let n = 0; n < cradle.ribs.length; n++) {
      const rib = cradle.ribs[n];
      rib.visible = n < unfolded;
      rib.position.z = 2.6 + n * .08;
      rib.rotation.y = .12 - n * .30;
    }
    for (const pilot of [wagonPilot, riverPilot]) {
      pilot.root.visible = !!state.voyage?.pilot && refit == null;
      const stride = isMoving && !reduced.matches ? Math.sin(roll * (ship ? 2.5 : 5.5)) : 0;
      pilot.torso.rotation.z = stride * .07;
      pilot.arms.forEach((arm, n) => { arm.rotation.x = stride * (n ? -.09 : .09); });
    }
    for (const wheel of wheels) wheel.rotation.x = roll / .52;
    const stock = state.voyage?.animals ?? state.town?.animals;
    let count = 2, horse = false;
    if (Array.isArray(stock)) {
      count = Math.min(2, stock.length);
      horse = stock[0]?.kind === 'horse' || stock[0] === 'horse';
    } else if (Number.isFinite(stock)) count = Math.max(0, Math.min(2, stock));
    for (let n = 0; n < variants.length; n++) variants[n].forEach(({ animal, body, tail, head, legs }, i) => {
      animal.visible = n === Number(horse) && i < count;
      const phase = roll * 9.5 + i * .6;
      const ease = 1 - Math.exp(-8 * dt);
      const amp = isMoving ? .38 : 0;
      body.position.y = (n ? 1.02 : .86) + (isMoving ? Math.abs(Math.sin(phase)) * .052 : 0);
      head.rotation.x = T.MathUtils.lerp(head.rotation.x, Math.sin(phase) * amp * .30, ease);
      tail.rotation.x = T.MathUtils.lerp(tail.rotation.x, Math.sin(phase * .65) * amp * .35, ease);
      for (const [leg, object] of legs.entries()) {
        object.rotation.x = T.MathUtils.lerp(object.rotation.x, Math.sin(phase + ((leg === 0 || leg === 3) ? 0 : PI)) * amp, ease);
      }
    });
    sail.rotation.y = isMoving ? .085 * Math.sin(roll * .73) : 0;
  };
  return { group, sync };
}
