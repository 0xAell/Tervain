import * as T from 'three';
import { solarBands } from './art.js';
import { interiorFloor } from './foot-surface.js';
import { box, beam, lantern, part } from './models.js';

const styles = [
  { wall: 'PlasterWarm', trim: 'WoodDark', floor: ['Wood', 'Wood', 'WoodLight'],
    cloth: 'SlateWool', accent: 'ClothBlue', braid: 'Linen', light: '#ffd399', background: '#182624' },
  { wall: 'Plaster', trim: 'Wood', floor: ['WoodLight', 'WoodLight', 'Driftwood'],
    cloth: 'SageCloth', accent: 'Moss', braid: 'Canvas', light: '#fff0cb', background: '#222923' },
  { wall: 'Sandstone', trim: 'WoodDark', floor: ['Stone', 'Schist', 'Cobble'],
    cloth: 'Wine', accent: 'ClothRed', braid: 'Ochre', light: '#ffc784', background: '#272729' },
];
const jar = new T.CylinderGeometry(.39, .50, 1, 8);
const ring = new T.TorusGeometry(.43, .055, 4, 10);
const sack = new T.IcosahedronGeometry(1, 0);

function lamp(group, x, z, color, energy, range, y = 1.86) {
  const light = new T.PointLight(color, energy, range);
  light.position.set(x, y, z);
  group.add(light);
  return light;
}

function crock(group, x, y, z, scale = 1, tone = 'Clay') {
  part(group, jar, tone, x, y + .20 * scale, z, .44 * scale, .40 * scale, .44 * scale);
  part(group, jar, 'Leather', x, y + .42 * scale, z, .30 * scale, .08 * scale, .30 * scale);
}

function barrel(group, x, z) {
  part(group, jar, 'Wood', x, .34, z, .65, .68, .65);
  for (const y of [.15, .53]) {
    part(group, ring, 'IronDark', x, y, z, .66, .66, .66).rotation.x = Math.PI / 2;
  }
}

function book(group, x, y, z, tone = 'DarkLeather', yaw = 0) {
  const volume = new T.Group();
  volume.position.set(x, y, z);
  volume.rotation.y = yaw;
  box(volume, tone, 0, .021, 0, .28, .042, .36);
  box(volume, 'Ivory', .005, .051, .010, .25, .018, .33);
  box(volume, tone, 0, .068, 0, .28, .019, .36);
  group.add(volume);
}

function floor(group, style, stone) {
  box(group, 'StoneDark', 0, -.24, 0, 6.98, .26, 5.66);
  box(group, style.trim, 0, -.10, 0, 6.78, .14, 5.52);
  if (stone) {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 10; col++) {
        const x = -3.00 + col * .665, z = -2.38 + row * .673;
        box(group, style.floor[(col * 7 + row * 5 + Math.floor(row / 3)) % 3], x, -.035, z, .645, .07, .650);
      }
    }
    return;
  }
  for (let row = 0; row < 12; row++) {
    const z = -2.52 + row * .455;
    const cut = -1.12 + (row % 4) * .53;
    const edges = [-3.35, cut - 1.02, cut + 1.02, 3.35];
    for (let col = 0; col < 3; col++) {
      const left = edges[col], right = edges[col + 1];
      const tone = style.floor[(row * 7 + col * 5 + Math.floor(row / 3)) % 3];
      box(group, tone, (left + right) / 2, -.035, z, right - left - .014, .07, .435);
    }
  }
}

function rug(group, style, roomId) {
  const width = roomId === 2 ? 1.72 : 2.16, depth = roomId === 2 ? 3.38 : 2.36;
  const position = roomId === 2 ? .13 : .37;
  box(group, style.trim, 0, .008, position, width, .016, depth);
  box(group, style.cloth, 0, .017, position, width - .13, .012, depth - .13);
  for (const x of [-width * .43, width * .43]) {
    box(group, style.braid, x, .026, position, .032, .007, depth - .23);
  }
  for (const z of [position - depth * .42, position + depth * .42]) {
    for (const [offset, color] of [[-.045, style.braid], [.04, style.accent]]) {
      box(group, color, 0, .027, z + offset, width - .30, .007, .044);
    }
  }
  for (const z of [position - .58, position, position + .58]) {
    const diamond = box(group, style.braid, 0, .028, z, .20, .007, .20);
    diamond.rotation.y = Math.PI / 4;
    const inside = box(group, style.accent, 0, .033, z, .115, .005, .115);
    inside.rotation.y = Math.PI / 4;
  }
}

function window(group, fixtures, style, x, width) {
  box(group, style.trim, x, 1.41, -2.60, width + .20, .88, .16);
  box(group, 'Glass', x, 1.41, -2.501, width, .73, .055);
  box(group, style.trim, x, 1.41, -2.459, .049, .76, .038);
  box(group, style.trim, x, 1.42, -2.455, width, .052, .039);
  box(group, 'WoodLight', x, .93, -2.48, width + .36, .10, .40);
  for (const side of [-1, 1]) {
    const fold = box(group, style.accent, x + side * (width / 2 + .13), 1.37, -2.455, .21, .85, .08);
    fold.rotation.z = side * -.075;
  }
  lamp(fixtures, x, -2.23, '#c4e3ff', 4.2, 4.5, 1.56).name = 'window-light';
}

function shell(group, style, roomId, entrance, north, west) {
  floor(group, style, interiorFloor(roomId) === 'stone');
  box(group, style.wall, 0, .19, -2.72, 6.82, .38, .23);
  box(group, style.wall, -3.35, .19, 0, .22, .38, 5.66);
  box(north, style.wall, 0, 1.35, -2.72, 6.82, 1.94, .23);
  box(west, style.wall, -3.35, 1.35, 0, .22, 1.94, 5.66);
  box(group, style.trim, 0, .09, -2.57, 6.67, .18, .11);
  box(group, style.trim, -3.19, .09, 0, .11, .18, 5.32);
  box(north, style.trim, 0, 2.32, -2.69, 6.91, .13, .28);
  box(west, style.trim, -3.31, 2.32, 0, .27, .13, 5.66);
  for (const x of [-3.22, -.02, 3.22]) box(north, style.trim, x, 1.16, -2.56, .13, 2.25, .10);
  if (roomId !== 2) {
    for (let i = 0; i < 9; i++) {
      box(west, i % 2 ? 'Wood' : 'WoodLight', -3.23, .35, -2.34 + i * .58, .074, .56, .555);
    }
    box(west, style.trim, -3.19, .64, 0, .13, .10, 5.26);
  }
  // Low cutaway walls keep the traveler visible from the indoor camera.
  box(group, style.wall, 3.34, .25, 0, .23, .50, 5.60);
  box(group, style.trim, 3.34, .515, 0, .26, .075, 5.60);
  for (const side of [-1, 1]) {
    box(group, style.wall, side * 2.06, .19, 2.72, 2.58, .38, .24);
    box(group, style.trim, side * 2.06, .39, 2.72, 2.58, .08, .27);
    box(group, style.trim, side * .74, .49, 2.7, .17, .98, .23);
  }
  box(entrance, 'Sandstone', 0, .015, 2.52, 1.38, .032, .46);
  box(entrance, 'WoodDark', 0, .024, 2.26, 1.36, .04, .06);
  lantern(group, -.87, 1.15, 2.70, .82);
  lamp(group, -.81, 2.50, style.light, 6.5, 3.5, 1.25);
  if (roomId === 0) {
    // Ferryman's cottage hearth stone & warm glowing embers on the north-west wall.
    box(group, 'Schist', -2.75, .14, -2.18, 1.15, .28, .72);
    box(group, 'Coal', -2.75, .30, -2.18, .66, .06, .38);
    box(group, 'Flame', -2.75, .42, -2.18, .24, .22, .20);
    box(group, 'Ember', -2.62, .38, -2.14, .16, .16, .14);
    lamp(group, -2.65, -1.95, '#ffaa62', 5.2, 4.2, .72);
  } else if (roomId === 1) {
    // Reedhouse hanging river-herb bundles & rolled woven linen.
    beam(west, 'Wood', [-2.85, 1.85, -1.4], [-2.85, 1.85, .6], .045);
    for (let i = 0; i < 4; i++) {
      part(west, sack, i % 2 ? 'Herb' : 'Moss', -2.85, 1.62, -1.1 + i * .48, .12, .18, .10);
    }
    box(group, 'ClothRed', -2.55, .18, 1.55, .42, .16, .28);
    box(group, 'Linen', -2.55, .34, 1.55, .36, .14, .24);
  } else if (roomId === 2) {
    // Rillford waystation charter desk ledger & warm brass lantern.
    book(group, -2.45, .82, -1.75, 'Wine', .18);
    lantern(group, -2.10, 1.05, -1.85, .68);
    lamp(group, -2.10, -1.75, '#ffd08a', 4.6, 3.8, 1.12);
  }
}

function bed(group, style, roomId) {
  const side = roomId === 1 ? -1 : 1;
  const x = side * 1.95, z = -2.02;
  box(group, style.trim, x, .25, z, .99, .17, 1.47);
  for (const dx of [-.40, .40]) {
    for (const dz of [-.56, .56]) box(group, style.trim, x + dx, .13, z + dz, .11, .28, .12);
  }
  box(group, 'Linen', x, .38, z, .93, .16, 1.37);
  box(group, style.trim, x, .51, z - .67, .99, .50, .105);
  box(group, 'WoodLight', x, .78, z - .67, 1.03, .07, .14);
  box(group, 'Canvas', x, .50, z - .45, .70, .13, .31);
  box(group, style.cloth, x, .48, z + .18, .94, .065, .95);
  box(group, style.cloth, x + side * .466, .409, z + .19, .045, .17, .90);
  box(group, style.accent, x, .519, z + .49, .94, .024, .108);
  if (roomId !== 1) {
    box(group, style.braid, x, .528, z + .52, .94, .018, .025);
  }
  const stool = box(group, 'WoodLight', side * 2.89, .16, -2.19, .42, .32, .48);
  stool.rotation.y = side * -.09;
  crock(group, side * 2.89, .32, -2.19, .65, roomId === 1 ? 'Verdigris' : 'Clay');
}

function seat(group, style, roomId) {
  const side = roomId === 1 ? -1 : 1;
  const x = side * -1.90, z = -1.84;
  box(group, style.trim, x, .41, z, 1.06, .13, .68);
  for (const dx of [-.43, .43]) {
    for (const dz of [-.24, .24]) box(group, style.trim, x + dx, .19, z + dz, .10, .38, .12);
  }
  box(group, style.cloth, x, .51, z + .07, .91, .10, .39);
  box(group, style.accent, x, .56, z + .22, .91, .021, .068);
  box(group, style.trim, x, .66, z - .30, .98, .29, .11);
  lantern(group, side * -2.83, .96, -1.94, .64);
  lamp(group, side * -2.78, -1.82, style.light, 7.5, 3.5, 1.1);
  if (roomId === 2) book(group, -2.11, .565, -1.87, 'Wine', .10);
}

function hearth(group, style) {
  const x = .12, z = -2.47;
  box(group, 'Schist', x, .17, z, 1.32, .34, .56);
  const parts = [-.53, -.35, .35, .53];
  for (let i = 0; i < parts.length; i++) {
    box(group, i % 2 ? 'Stone' : 'Cobble', x + parts[i], .69, z, .19, .77, .49);
  }
  box(group, 'StoneDark', x, .68, z - .12, .54, .70, .20);
  box(group, 'Stone', x, 1.10, z, 1.15, .17, .54);
  box(group, 'Schist', x, 1.39, z, .95, .39, .37);
  box(group, 'WoodDark', x, 1.61, z + .04, 1.20, .085, .45);
  for (const [dx, height] of [[-.15, .22], [.04, .31], [.18, .18]]) {
    const flame = part(group, sack, dx < 0 ? 'Ember' : 'Flame', x + dx, .40 + height * .35, z + .13, .12, height, .12);
    flame.rotation.z = dx * 1.70;
  }
  lamp(group, x, z + .49, style.light, 7, 4.6, .67);
  crock(group, x + .31, 1.66, z + .04, .63);
}

function waterman(group, style, table, north) {
  window(north, group, style, -1.77, 1.24);
  hearth(group, style);
  barrel(group, -3.01, .44);
  part(group, ring, 'Rope', -3.027, 1.07, .58, .83, .83, .83).rotation.y = Math.PI / 2;
  for (const z of [1.02, 1.44]) {
    beam(group, 'WoodLight', [-3.15, .06, z], [-3.07, 1.52, z - .07], .065);
    box(group, 'Wood', -3.066, 1.55, z - .065, .06, .54, .17).rotation.x = -.12;
  }
  crock(group, -2.98, .02, 2.03, .85, 'Stone');
}

function reedStore(group, style, table, north) {
  window(north, group, style, -.02, 1.45);
  for (const x of [-.48, .45]) {
    box(group, 'WoodLight', x, .64, -2.50, .73, .087, .37);
    crock(group, x - .12, .69, -2.48, .78, 'Clay');
    crock(group, x + .16, .69, -2.46, .60, 'Verdigris');
  }
  for (const [z, height] of [[.27, 1.19], [.64, .88], [1.43, 1.34]]) {
    part(group, jar, 'Ochre', -3.02, .19, z, .46, .38, .46);
    for (let i = 0; i < 5; i++) {
      const dx = Math.sin(i * 2.4) * .11;
      beam(group, i % 2 === 0 ? 'Reed' : 'WheatStem', [-3.02 + dx, .27, z + dx], [-3.02 + dx * 1.45, height + dx, z + dx * 1.66], .022);
    }
  }
  box(table, 'WoodLight', 3.02, .47, -.35, .53, .095, .67);
  box(table, 'Wood', 3.02, .23, -.35, .50, .46, .65);
  part(table, jar, 'Schist', 3.02, .58, -.49, .31, .13, .31);
  part(table, jar, 'Herb', 3.02, .65, -.49, .17, .025, .17);
  beam(table, 'WoodLight', [2.96, .63, -.49], [3.13, .80, -.57], .045);
  box(table, 'Linen', 3.02, .54, -.16, .30, .035, .16);
  box(table, 'SageCloth', 3.01, .57, -.14, .22, .036, .12).rotation.y = .17;
}

function station(group, style, table, north, west) {
  window(north, group, style, -1.77, 1.11);
  box(group, 'WoodLight', 0, .72, -2.49, 1.96, .11, .52);
  box(group, 'WoodDark', 0, .32, -2.59, 1.82, .64, .18);
  book(group, -.46, .78, -2.51, 'Wine', -.13);
  book(group, -.12, .78, -2.48, 'Navy', .16);
  book(group, .52, .78, -2.50, 'Leather', -.22);
  box(table, 'WoodLight', 0, .73, -.14, 1.4, .12, .68);
  for (const x of [-.57, .57])
    for (const z of [-.40, .12]) box(table, 'WoodDark', x, .35, z, .12, .70, .12);
  book(table, -.34, .80, -.15, 'Wine', -.19);
  book(table, .21, .80, -.18, 'Navy', .10);
  crock(table, .52, .80, -.30, .62, 'Clay');
  box(north, 'Linen', 0, 1.43, -2.463, .89, .68, .043);
  beam(north, 'WoodDark', [-.50, 1.80, -2.44], [.50, 1.80, -2.44], .070);
  for (const [x, y, width] of [[-.04,1.62,.52],[.03,1.46,.47],[-.07,1.31,.46]]) {
    const line = box(north, 'Wood', x, y, -2.434, width, .025, .017);
    line.rotation.z = x;
  }
  box(north, 'ClothRed', .05, 1.22, -2.430, .15, .085, .025);
  for (const z of [.58, 1.20, 1.81]) {
    part(group, sack, 'Canvas', -3.02, .24, z, .25, .31, .24);
    part(group, ring, 'Rope', -3.02, .49, z, .19, .19, .19).rotation.x = Math.PI / 2;
  }
  box(west, 'Wine', -3.12, 1.48, 0, .04, .99, .57);
  box(west, 'Ochre', -3.086, 1.61, 0, .02, .094, .27);
  box(west, 'Ochre', -3.086, 1.44, 0, .02, .087, .36);
}

const dressings = [waterman, reedStore, station];
const daylightWindow = new T.Color('#c4e3ff');
const sunsetWindow = new T.Color('#ffe1b4');
const nightWindow = new T.Color('#8099c5');
const daylightFill = new T.Color('#d6e4f2');
const nightFill = new T.Color('#91a6c9');
const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);

export class InteriorView {
  constructor(roomId, batch) {
    const style = styles[roomId] ?? styles[0];
    this.hearth = roomId === 0 ? { x: .12, z: -2.47 } : null;
    const scene = this.scene = new T.Scene();
    scene.background = new T.Color(style.background);
    const fill = this.fill = new T.HemisphereLight('#d6e4f2', '#a77848', 1.28);
    const sun = this.sun = new T.DirectionalLight('#fff0ce', 2.18);
    sun.position.set(3.5, 6.8, 4.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 17 });
    sun.shadow.normalBias = .028;
    sun.shadow.bias = -.00030;
    scene.add(fill, sun);
    const fixtures = new T.Group();
    scene.add(fixtures);
    this.actionObjects = new Map();
    const actionGroup = (action) => {
      const group = new T.Group();
      this.actionObjects.set(action, group);
      scene.add(group);
      return group;
    };
    const north = new T.Group(), west = new T.Group();
    scene.add(north, west);
    shell(fixtures, style, roomId, actionGroup('leave'), north, west);
    rug(fixtures, style, roomId);
    seat(actionGroup('short-rest'), style, roomId);
    bed(actionGroup('long-rest'), style, roomId);
    const table = roomId === 1 ? actionGroup('bind-dressing') : roomId === 2 ? actionGroup('ledger') : null;
    (dressings[roomId] ?? waterman)(fixtures, style, table, north, west);
    this.windows = [];
    this.practicals = [];
    scene.traverse(object => {
      if (!object.isPointLight) return;
      const lights = object.name === 'window-light' ? this.windows : this.practicals;
      lights.push({ light: object, intensity: object.intensity });
    });
    if (batch) {
      batch(fixtures);
      batch(north);
      batch(west);
      for (const object of this.actionObjects.values()) batch(object);
    } else {
      const plain = new Map();
      scene.traverse((object) => {
        if (!object.isMesh || !object.material.vertexColors) return;
        const painted = object.material;
        if (!plain.has(painted)) {
          const unpainted = painted.clone();
          unpainted.vertexColors = false;
          plain.set(painted, unpainted);
        }
        object.material = plain.get(painted);
      });
    }

    this.fixedOccluders = [fixtures, ...this.actionObjects.values()];
    this.cutawayWalls = [north, west].map((group, index) => {
      const members = [];
      group.traverse(mesh => {
        if (!mesh.isMesh) return;
        const source = mesh.material;
        mesh.material = source.clone();
        members.push({ mesh, source, castsShadow: mesh.castShadow });
      });
      return { group, axis: index === 0 ? 'z' : 'x', opacity: 1, members };
    });
    this.point = new T.Vector3();
    this.proxies = [
      ['leave', 0, 2.13, 1.35, .87, .66],
      ['short-rest', roomId === 1 ? 1.90 : -1.90, -1.65, 1.08, .81, .72],
      ['long-rest', roomId === 1 ? -1.90 : 1.90, -1.65, 1.05, 1.06, .73],
      ...(roomId === 2 ? [['ledger', 0, -.14, 1.4, .68, .84]] : []),
      ...(roomId === 1 ? [['bind-dressing', 3.02, -.35, .53, .67, .73]] : []),
    ].map(([roomAction, x, z, width, depth, lift]) => {
      const proxy = new T.Mesh(new T.BoxGeometry(width, lift + .16, depth));
      proxy.position.set(x, (lift + .16) / 2, z);
      proxy.updateMatrixWorld(true);
      proxy.userData.target = {
        kind: 'room-action', id: 'room:' + roomId + ':' + roomAction, roomAction, x, z, radius: .63, lift,
      };
      return proxy;
    });
  }

  get occluders() {
    return [...this.fixedOccluders, ...this.cutawayWalls
      .filter(wall => wall.opacity > .45).map(wall => wall.group)];
  }

  updateCutaway(camera, target, dt, reduced) {
    const distance = Math.hypot(camera.x - target.x, camera.z - target.z);
    for (const wall of this.cutawayWalls) {
      const facing = (target[wall.axis] - camera[wall.axis]) / distance;
      const goal = 1 - T.MathUtils.smoothstep(facing, .18, .57);
      wall.opacity = reduced ? goal : T.MathUtils.lerp(wall.opacity, goal, 1 - Math.exp(-15 * dt));
      wall.group.visible = wall.opacity > .018;
      const fading = wall.opacity < .985;
      for (const { mesh, source, castsShadow } of wall.members) {
        const material = mesh.material;
        material.opacity = source.opacity * (fading ? wall.opacity : 1);
        const transparent = fading || source.transparent;
        if (material.transparent !== transparent) {
          material.transparent = transparent;
          material.needsUpdate = true;
        }
        material.depthWrite = !fading && source.depthWrite;
        mesh.castShadow = !fading && castsShadow;
      }
    }
  }

  setSolarTime(hours) {
    const stamp = Math.round(hours * 120);
    if (stamp === this.solarStamp) return;
    this.solarStamp = stamp;
    const { night, dawn, golden } = solarBands(hours);
    const warm = Math.min(1, dawn + golden);
    this.fill.intensity = T.MathUtils.lerp(.99, .51, night);
    this.fill.color.copy(daylightFill).lerp(nightFill, night);
    this.sun.intensity = T.MathUtils.lerp(1.75, .09, night);
    for (const { light, intensity } of this.windows) {
      light.intensity = intensity * T.MathUtils.lerp(1, .03, night);
      light.color.copy(daylightWindow).lerp(sunsetWindow, warm).lerp(nightWindow, night);
    }
    for (const { light, intensity } of this.practicals)
      light.intensity = intensity * T.MathUtils.lerp(.78, 1, night);
  }

  get lighting() {
    return {
      fill: this.fill.intensity, sun: this.sun.intensity,
      windows: this.windows.map(({ light }) => light.intensity),
      practicals: this.practicals.map(({ light }) => light.intensity),
    };
  }

  pick(raycaster) {
    const fixture = raycaster.intersectObjects(this.proxies, false)[0];
    if (fixture) return fixture.object.userData.target;
    const point = raycaster.ray.intersectPlane(floorPlane, this.point);
    if (!point || Math.abs(point.x) > 3.0 || Math.abs(point.z) > 2.42) return null;
    return { kind: 'ground', x: point.x, z: point.z };
  }
}
