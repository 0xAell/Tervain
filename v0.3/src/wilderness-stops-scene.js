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
};
const characters = {
  alderreach: ['campaign-sel', 'campaign-joss'],
  larkspur: ['campaign-ila', 'campaign-edda'],
  kilnwatch: ['campaign-oren', 'campaign-darin'],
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
    if (object.isMesh && object.geometry.userData.stopOwned) object.geometry.dispose();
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
  }[kind] ?? ['Linen', 'Canvas', 'WoodLight'];
  if (kind === 'wood' || kind === 'reeds') {
    for (let i = 0; i < 4; i++) {
      const item = part(root, cylinder, colors[i % colors.length], x + (i % 3 - 1) * .073 * scale,
        y + (.042 + Math.floor(i / 3) * .049) * scale, z,
        .036 * scale, (.27 + .035 * (i % 2)) * scale, .036 * scale);
      item.rotation.x = Math.PI / 2;
    }
    box(root, 'Rope', x, y + .104 * scale, z, .21 * scale, .018 * scale, .041 * scale);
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

function annex(root, kind, footing) {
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
  const cloth = stop.kind === 'quay' ? 'ClothBlue' : stop.kind === 'kiln' ? 'Ochre' : 'ClothRed';
  // The clerk has a full standing space; the goods and sign sit to either side.
  box(root, 'Trail', 0, .020, 0, .73, .037, .66);
  box(root, 'SageCloth', -.235, .044, .031, .25, .023, .421);
  const sign = new T.Group();
  sign.position.set(.294, 0, -.207);
  marking(sign, cloth);
  root.add(sign);
  bake(sign);
  crate(root, -.25, .038, -.14, .59);
  bundle(root, stop.kind === 'quay' ? 'fish' : stop.kind === 'kiln' ? 'stone' : 'cloth',
    -.229, .2, -.125, .51);
  bake(root);
  return root;
}

function dockFacing(root, toward) {
  deck(root, .73, .72, .10, 'Wood');
  for (const x of [-.30, .30]) for (const z of [-.26, .28]) {
    box(root, 'WoodDark', x, -.07, z, .077, .31, .080);
  }
  for (const x of [-.28, .28]) {
    box(root, 'WoodDark', x, .233, .194, .088, .288, .073);
    box(root, 'Rope', x, .283, .197, .094, .067, .085);
  }
  box(root, 'WoodLight', 0, .151, .36, .76, .05, .041);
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
    else { marking(model, stop.kind === 'quay' ? 'ClothBlue' : 'Ochre'); }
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
      dockFacing(dock, normalizeFacing(berth, water));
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
      if (distance < 23 && !this.reduced.matches) {
        group.traverse(object => {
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
      if (!object.isMesh) return;
      let owner = object.parent;
      while (owner && !owner.userData.targetCell) owner = owner.parent;
      if (!owner) return;
      object.userData.targetCell = owner.userData.targetCell;
      objects.push(object);
    });
  }
}
