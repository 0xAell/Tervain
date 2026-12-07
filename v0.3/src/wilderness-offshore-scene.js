import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeometry, pigment } from './art.js';
import { beam, box, lantern, Models, part } from './models.js';

const rough = new T.IcosahedronGeometry(1, 0);
const post = new T.CylinderGeometry(1, 1, 1, 8);
const taper = new T.CylinderGeometry(.68, 1, 1, 7);
const tau = Math.PI * 2;
const stoneFloat = new T.OctahedronGeometry(1);
const origin = (q, r) => q + ',' + r;
const hexRange = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
const neighbors = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const blade = new T.ConeGeometry(1, 1, 3);
const reliefColors = {
  gullrest: ['#a7aa93', '#8b9c89', '#7d9285', '#a7aa99'].map(value => new T.Color(value)),
  tidevault: ['#b2ac8d', '#aaa28d', '#8f9693', '#7f8b8e'].map(value => new T.Color(value)),
};

function variation(q, r) {
  let n = Math.imul(q, 0x9e3779b1) ^ Math.imul(r, 0x85ebca77);
  n = Math.imul(n ^ n >>> 16, 0x7feb352d);
  return ((n ^ n >>> 15) >>> 0) / 4294967296;
}

function reliefColor(island, field) {
  const palette = reliefColors[island];
  const drift = variation(field.q >> 2, field.r >> 2);
  const lift = field.height + .085 * Math.sin(field.r * .79 + field.q * .43);
  const shelf = island === 'tidevault' ?
    Math.max(0, Math.min(3, (lift - .155) / .249)) :
    Math.max(0, Math.min(3, lift / .28 + .38 * (drift - .5)));
  const band = Math.floor(shelf), next = Math.min(band + 1, 3);
  const color = palette[band].clone();
  const blend = T.MathUtils.smoothstep(shelf % 1, .28, island === 'tidevault' ? .67 : .95);
  return color.lerp(palette[next], blend);
}

function coastalGrass(root, x, y, z, width, gust, amber) {
  const swatches = amber ? ['Thatch', 'Ochre', 'WheatStem'] : ['LeafShade', 'Herb', 'Driftwood'];
  for (let i = 0; i < 4; i++) {
    const a = i * 2.40, size = (.11 + i % 3 * .037) * width;
    const leaf = part(root, blade, swatches[i % 3], x + Math.cos(a) * .07 * width,
      y + size * .37, z + Math.sin(a) * .062 * width, .017 * width, size, .022 * width);
    leaf.rotation.set(-.20 + i * .08, gust, .35 + i * .08);
  }
}

const paving = {
  gullrest: new T.MeshStandardMaterial({ color: pigment('Bank'), roughness: .97 }),
  tidevault: new T.MeshStandardMaterial({ color: pigment('Sandstone'), roughness: .99 }),
};

function bake(root) {
  const groups = new Map();
  for (const object of [...root.children]) {
    if (object.isGroup && object.userData.lightKind) { bake(object); continue; }
    if (!object.isMesh || !object.userData.tervainPart) continue;
    object.updateMatrix();
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrix);
    geometry.deleteAttribute('uv');
    paintGeometry(geometry, object.material.userData.swatch);
    const pool = groups.get(object.material) ?? [];
    pool.push(geometry);
    groups.set(object.material, pool);
    object.removeFromParent();
  }
  for (const [material, pool] of groups) {
    const geometry = mergeGeometries(pool);
    geometry.userData.offshoreOwned = true;
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    for (const item of pool) item.dispose();
  }
}

function release(root) {
  root.removeFromParent();
  root.traverse(object => {
    if (!object.isMesh) return;
    if (object.geometry.userData.offshoreOwned) object.geometry.dispose();
    if (object.material.userData?.offshoreOwned) object.material.dispose();
  });
}

function flatstone(root, x, z, width, length, material = 'Cobble', y = .028, angle = 0) {
  const stone = box(root, material, x, y, z, width, .065, length);
  stone.rotation.y = angle;
  return stone;
}

function platform(terrain, cell, kind) {
  const geometry = new T.BufferGeometry();
  const points = [cell.x, cell.height + .013, cell.z];
  const indices = [];
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 - tau * i / 12;
    const radius = i % 2 ? .383 : .442;
    const x = cell.x + Math.cos(a) * radius, z = cell.z + Math.sin(a) * radius;
    points.push(x, terrain(x, z) + .013, z);
    indices.push(0, i + 1, (i + 1) % 12 + 1);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.offshoreOwned = true;
  const mesh = new T.Mesh(geometry, paving[kind] ?? paving.gullrest);
  mesh.receiveShadow = true;
  return mesh;
}


function pennant(root, x, y, z, width, hue) {
  const geometry = new T.PlaneGeometry(width, .20, 6, 2).translate(width * .5, -.10, 0);
  geometry.userData.offshoreOwned = true;
  const material = new T.MeshStandardMaterial({ color: hue, side: T.DoubleSide, roughness: 1 });
  material.userData.offshoreOwned = true;
  const fabric = new T.Mesh(geometry, material);
  fabric.position.set(x, y, z);
  fabric.userData.wind = { width, phase: y * 4.18 + x * 2 };
  root.add(fabric);
}

function signal(root) {
  for (const side of [-1, 1]) {
    flatstone(root, side * .266, -.204, .218, .166, 'Cobble', .092, side * .14);
    flatstone(root, side * .245, -.307, .215, .103, 'Stone', .161, side * -.16);
  }
  const z = -.236;
  part(root, taper, 'StoneDark', .084, .072, z, .172, .151, .160);
  beam(root, 'WoodDark', [.083, .13, z], [.04, 1.75, z - .018], .064);
  beam(root, 'Driftwood', [-.247, 1.442, z - .016], [.309, 1.442, z - .016], .038);
  beam(root, 'Rope', [.29, 1.418, z - .016], [.115, .206, z + .11], .011);
  pennant(root, .062, 1.405, z + .012, .240, pigment('ClothRed'));
  pennant(root, -.244, 1.376, z + .007, .215, pigment('Linen'));
  box(root, 'Wood', .062, .864, z + .045, .256, .196, .052);
  box(root, 'IronDark', .060, .863, z + .082, .153, .129, .025);
  beam(root, 'Brass', [.014, .817, z + .105], [.109, .906, z + .105], .014);
  box(root, 'Ochre', .062, .861, z + .102, .073, .023, .023);
  // The lower mounting holes and scored iron match the observation at the plate.
  box(root, 'IronDark', .070, .626, z + .038, .107, .176, .033);
  for (const dy of [-.046, .054]) box(root, 'Copper', .066, .625 + dy, z + .064, .020, .028, .022);
  beam(root, 'Schist', [.033, .541, z + .061], [.085, .704, z + .061], .013);
  lantern(root, -.195, 1.175, z + .009, .60);
  const inset = new T.Group();
  inset.rotation.y = .12;
  flatstone(inset, 0, .094, .27, .168, 'Driftwood', .012);
  for (let i = -1; i <= 1; i++)
    box(inset, 'WoodDark', i * .072, .049, .107, .012, .008, .091);
  bake(inset);
  root.add(inset);
}

function stave(root) {
  flatstone(root, -.04, -.175, .366, .248, 'Cobble', .052, -.17);
  flatstone(root, .178, -.173, .112, .088, 'Schist', .091, -.3);
  const board = box(root, 'Driftwood', -.028, .652, -.216, .211, 1.173, .052);
  board.rotation.z = .065;
  box(root, 'Copper', -.05, .14, -.180, .234, .055, .019);
  for (let i = 0; i < 8; i++) {
    const y = .370 + i * .101;
    box(root, i % 3 ? 'WoodDark' : 'IronDark', -.021 - (y - .652) * .058, y, -.184,
      i % 3 ? .114 : .178, i % 3 ? .012 : .022, .017);
  }
  box(root, 'Verdigris', -.144, .733, -.190, .023, .472, .029);
  part(root, stoneFloat, 'Sandstone', .242, .095, .007, .037, .169, .037);
  beam(root, 'Rope', [.241, .167, .003], [.073, .366, -.196], .012);
  for (let i = 0; i < 3; i++)
    part(root, rough, i % 2 ? 'Cobble' : 'SlateLight', .11 + i * .051, .051, -.184 + i * .034, .082, .056, .072);
}

function refuge(root) {
  for (const sign of [-1, 1]) {
    beam(root, 'WoodDark', [sign * .307, .019, -.33], [sign * .298, 1.667, -.34], .054);
    beam(root, 'Driftwood', [sign * .269, .020, -.043], [sign * .276, 1.577, -.039], .048);
    flatstone(root, sign * .268, -.189, .133, .373, 'Cobble', .040);
  }
  for (let i = 0; i < 6; i++) {
    const tile = box(root, i % 3 ? 'Thatch' : 'SageCloth', -.301 + i * .119, 1.615, -.189,
      .123, .044, .391);
    tile.rotation.x = .274;
  }
  box(root, 'WoodDark', 0, 1.555, -.05, .701, .053, .043);
  box(root, 'WoodDark', 0, .356, -.306, .568, .385, .041);
  box(root, 'WoodLight', .035, .201, -.297, .447, .093, .196);
  box(root, 'Canvas', .113, .275, -.294, .202, .071, .152);
  lantern(root, -.26, 1.28, -.023, .42);
  // The hearth sits behind the front approach rather than at the traveler's standing point.
  const fireX = .247, fireZ = -.159;
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    part(root, rough, i % 2 ? 'Cobble' : 'StoneDark', fireX + Math.cos(a) * .104, .044,
      fireZ + Math.sin(a) * .093, .051, .067, .054);
  }
  beam(root, 'Bark', [fireX - .070, .037, fireZ + .064], [fireX + .058, .086, fireZ - .055], .033);
  beam(root, 'Coal', [fireX + .053, .052, fireZ + .057], [fireX - .037, .067, fireZ - .042], .033);
  const glow = new T.Group();
  glow.position.set(fireX, .06, fireZ);
  for (const [color, x, spread, height] of [['#e1914d', -.019, .052, .184], ['#ffcd78', .022, .031, .125]]) {
    const geometry = new T.ConeGeometry(spread, height, 5);
    geometry.userData.offshoreOwned = true;
    const material = new T.MeshBasicMaterial({ color });
    material.userData.offshoreOwned = true;
    const ember = new T.Mesh(geometry, material);
    ember.position.set(x, height * .55, 0);
    ember.rotation.z = .18 - x * 12;
    glow.add(ember);
  }
  const light = new T.PointLight('#dba055', .65, 1.9, 2);
  light.position.y = .17;
  glow.add(light);
  root.userData.hearth = glow;
  root.add(glow);
}

function compassPlate(root, x, y, z, width, brass = false) {
  const group = new T.Group();
  group.position.set(x, y, z);
  root.add(group);
  part(group, post, brass ? 'Bronze' : 'Slate', 0, 0, 0, width, .043, width);
  part(group, post, brass ? 'Copper' : 'Schist', 0, .020, 0, width * .82, .031, width * .82);
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    const tick = box(group, i % 2 ? 'Verdigris' : 'Gold',
      Math.cos(a) * width * .68, .042, Math.sin(a) * width * .68,
      width * .18, .010, width * .043);
    tick.rotation.y = -a;
  }
  box(group, 'Brass', 0, .046, 0, width * 1.16, .012, .017);
  box(group, 'Verdigris', 0, .048, 0, .019, .011, width * .85);
  bake(group);
  return group;
}

function chartFolio(root, enrolled = false) {
  const chart = new T.Group();
  chart.position.set(.021, .694, -.211);
  chart.rotation.x = .19;
  root.add(chart);
  box(chart, 'Canvas', 0, .005, 0, .277, .022, .188);
  for (const z of [-.086, .087])
    box(chart, 'Driftwood', 0, .021, z, .292, .029, .026);
  if (enrolled) {
    const rose = compassPlate(chart, .074, .021, 0, .063, true);
    rose.scale.y = .36;
    for (const [x, z, w, d, t] of [[-.06, -.028, .106, .009, -.14], [-.068, .013, .080, .011, .13],
      [-.022, .045, .137, .008, -.24]]) {
      const ink = box(chart, 'Cloak', x, .019, z, w, .005, d);
      ink.rotation.y = t;
    }
  } else {
    box(chart, 'SageCloth', .008, .023, 0, .252, .029, .156);
    beam(chart, 'Rope', [-.064, .046, -.069], [-.064, .046, .079], .012);
  }
  bake(chart);
  return chart;
}

function archive(root) {
  flatstone(root, 0, -.24, .68, .255, 'Slate', .063);
  for (const sign of [-1, 1]) {
    part(root, taper, 'Cobble', sign * .278, .185, -.291, .108, .316, .116);
    const slab = box(root, sign < 0 ? 'Slate' : 'SlateLight', sign * .264, .682, -.287, .161, .923, .087);
    slab.rotation.z = -sign * .07;
    for (const y of [.42, .684, .935])
      box(root, y === .684 ? 'Bronze' : 'Sandstone', sign * .267, y, -.234, .101, .034, .019);
    part(root, rough, 'Sandstone', sign * .264, 1.155, -.282, .070, .084, .061);
  }
  const lintel = box(root, 'Slate', 0, 1.053, -.262, .465, .104, .109);
  lintel.rotation.z = .037;
  box(root, 'Bronze', 0, 1.046, -.197, .253, .051, .023);
  for (const x of [-.096, -.046, .008, .056, .097])
    box(root, 'Copper', x, 1.049, -.182, .010, .022, .006);
  part(root, taper, 'StoneDark', 0, .317, -.224, .124, .556, .119);
  const witness = box(root, 'SlateLight', 0, .666, -.222, .352, .071, .218);
  witness.rotation.x = .197;
  root.userData.folios = [chartFolio(root), chartFolio(root, true)];
  const rose = compassPlate(root, .021, .025, .071, .161);
  rose.scale.y = .31;
}

function keeperFallback() {
  const figure = new T.Group();
  for (const x of [-.075, .075]) box(figure, 'Leather', x, .218, 0, .105, .420, .116);
  part(figure, taper, 'SlateWool', 0, .638, 0, .168, .682, .137);
  part(figure, rough, 'Skin', 0, 1.040, .016, .088, .142, .091);
  part(figure, rough, 'Linen', 0, 1.129, -.004, .104, .068, .096);
  for (const x of [-.145, .145])
    beam(figure, 'Cloak', [x * .70, .870, -.020], [x, .633, .038], .079);
  bake(figure);
  return figure;
}

function counterplate(root) {
  flatstone(root, -.021, -.231, .489, .284, 'StoneDark', .055);
  for (const x of [-.165, .145]) box(root, 'IronDark', x, .262, -.223, .066, .392, .089);
  const brass = compassPlate(root, -.009, .422, -.227, .171, true);
  brass.rotation.x = Math.PI * .31;
  box(root, 'Cloak', -.059, .138, -.128, .260, .073, .088);
  beam(root, 'Copper', [.218, .075, -.249], [.191, .446, -.246], .024);
  lantern(root, -.247, .431, -.155, .42);
}

function dock(root) {
  const depth = .69;
  for (let i = 0; i < 6; i++) {
    const z = -.278 + i * .112;
    box(root, i % 3 ? 'WoodLight' : 'Driftwood', 0, .055, z, i === 5 ? .635 : .681, .066, .105);
  }
  // Mooring cleats sit outside the center line. The boards stay on the dry berth hex.
  for (const x of [-.29, .29]) {
    box(root, 'WoodDark', x, -.044, .018, .071, .198, depth);
    box(root, 'Bark', x, .127, .224, .074, .312, .078);
    box(root, 'Driftwood', x, .272, .225, .091, .051, .084);
    for (const offset of [-.027, .018, .063])
      box(root, 'Rope', x, .165 + offset, .224, .080, .018, .085);
  }
  lantern(root, -.267, .236, -.232, .44);
}

const buildFixture = { signal, stave, hearth: refuge, archive, counterplate };
const inferred = island => [
  { island: island.id, q: island.q, r: island.r, kind: island.id === 'gullrest' ? 'signal' : 'archive' },
  { island: island.id, q: island.evidenceQ, r: island.evidenceR, kind: island.id === 'gullrest' ? 'stave' : 'counterplate' },
].map(site => ({ ...site, id: island.id + '-' + (site.kind === 'stave' ? 'tide-stave' : site.kind) }));

export class OffshoreScenery {
  constructor(scene, getCell, groundAt) {
    this.root = new T.Group();
    scene.add(this.root);
    this.getCell = getCell;
    this.groundAt = groundAt;
    this.entries = new Map();
    this.road = new Map();
    this.islands = [];
    this.sites = new Map();
    this.relief = new Map();
    this.time = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.keeperModels = new Models({
      'campaign-edda': { url: 'models/campaign-edda.glb', height: 1.814,
        clips: { idle: 'Idle', talk: 'Point' } },
    });
  }

  reset() {
    for (const entry of this.entries.values()) release(entry.root);
    this.entries.clear();
    this.road.clear();
    this.islands = [];
    this.sites.clear();
    this.relief.clear();
    this.signature = null;
    this.time = 0;
  }

  setLayout(islands, sites) {
    const pins = sites.filter(site => Number.isInteger(site.q) && Number.isInteger(site.r));
    const key = JSON.stringify([islands, pins.map(site => [site.id, site.island, site.q, site.r, site.kind])]);
    if (key === this.signature) return;
    this.reset();
    this.signature = key;
    this.islands = islands;
    for (const island of islands) {
      const known = pins.filter(site => site.island === island.id);
      const fixtures = [...known, ...inferred(island).filter(site => !known.some(other => site.kind === other.kind))];
      this.sites.set(island.id, fixtures);
      const ground = island.approach ?? [];
      for (let i = 0; i + 1 < ground.length; i += 2) this.road.set(origin(ground[i], ground[i + 1]), island.id);
      for (const site of fixtures) this.road.set(origin(site.q, site.r), island.id);
    }
  }

  roadAt(q, r) {
    return this.road.get(origin(q, r));
  }

  dryRelief(island) {
    let cells = this.relief.get(island.id);
    if (cells) return cells;
    cells = new Map();
    const visited = new Set();
    const stream = [[island.q, island.r]];
    for (let i = 0; i < stream.length; i++) {
      const [q, r] = stream[i];
      const key = origin(q, r);
      if (visited.has(key)) continue;
      visited.add(key);
      const cell = this.getCell(q, r);
      if (cell.height <= 0 || cell.biome === 8 || hexRange(cell, island) > 20) continue;
      cells.set(key, { ...cell, tint: reliefColor(island.id, cell) });
      for (const [dq, dr] of neighbors) stream.push([q + dq, r + dr]);
    }
    this.relief.set(island.id, cells);
    return cells;
  }

  reliefAt(q, r) {
    if (Math.abs(r) < 920) return null;
    const tile = { q, r };
    const island = this.islands.find(entry => hexRange(tile, entry) < 22);
    return island ? this.dryRelief(island).get(origin(q, r)) ?? null : null;
  }

  landscape(island) {
    const dressing = new T.Group();
    const anchor = this.getCell(island.q, island.r);
    dressing.position.set(anchor.x, 0, anchor.z);
    for (const field of this.dryRelief(island).values()) {
      const { q, r, x, z, height } = field;
      if (height < .105 || this.roadAt(q, r) || neighbors.some(([dq, dr]) => this.roadAt(q + dq, r + dr))) continue;
      const pattern = variation(q, r);
      const leeward = variation(q >> 2, r >> 2);
      const ex = x - anchor.x, ez = z - anchor.z;
      if (island.id === 'gullrest') {
        if (height < .43 && leeward < .62 && pattern < .37) {
          for (let i = 0; i < 3; i++) {
            const a = pattern * tau + 2.49 * i;
            const dx = Math.cos(a) * .124 * i, dz = Math.sin(a) * .124 * i;
            const boulder = part(dressing, rough, i % 2 ? 'Plaster' : 'Sandstone', ex + dx,
              this.groundAt(x + dx, z + dz) + .026, ez + dz, .16 - .030 * i, .084 - .014 * i, .120);
            boulder.rotation.y = a;
          }
        } else if (leeward > .36 && pattern < .40) {
          coastalGrass(dressing, ex, height - .015, ez, .99 + pattern * .4, .42, false);
          coastalGrass(dressing, ex + .12, this.groundAt(x + .12, z - .18) - .013, ez - .18, .71, .43, false);
        }
      } else if (height > .355 && height < .875 && leeward > .33 && pattern < .29) {
        const pivot = variation(q + 14, r - 12) * 1.2;
        const ledge = part(dressing, rough, pattern < .14 ? 'SlateLight' : 'Schist', ex,
          height - .009, ez, .305, .097, .211);
        ledge.rotation.y = pivot;
        if (pattern < .117)
          part(dressing, rough, 'Cobble', ex - .179, this.groundAt(x - .179, z + .101) + .013, ez + .101,
            .163, .122, .128).rotation.y = pivot - .40;
      } else if (height < .635 && pattern > .62 && leeward > .39) {
        coastalGrass(dressing, ex - .08, this.groundAt(x - .08, z) - .018, ez, 1.12, -.46, true);
        coastalGrass(dressing, ex + .14, this.groundAt(x + .14, z - .12) - .017, ez - .12, .94, -.40, true);
      }
    }
    bake(dressing);
    for (const mesh of dressing.children) mesh.castShadow = false;
    return dressing;
  }

  front(site, island) {
    const approach = island.approach ?? [];
    for (let i = 2; i + 1 < approach.length; i += 2) {
      if (approach[i] === site.q && approach[i + 1] === site.r)
        return this.getCell(approach[i - 2], approach[i - 1]);
    }
    return this.getCell(island.berthQ, island.berthR);
  }

  addKeeper(archive) {
    const slot = 'campaign-edda';
    const holder = new T.Group();
    holder.position.set(.301, 0, -.205);
    holder.rotation.y = -.50;
    archive.add(holder);
    const attachModel = () => {
      if (!this.keeperModels.templates.has(slot) || !holder.parent) return;
      for (const figure of [...holder.children]) release(figure);
      const figure = this.keeperModels.make(slot, { tracked: false, animated: true });
      figure.scale.setScalar(.71);
      holder.add(figure);
    };
    holder.add(keeperFallback());
    this.keeperLoad ??= this.keeperModels.load();
    this.keeperLoad.then(attachModel);
    archive.userData.keeper = holder;
  }

  build(island) {
    const root = new T.Group();
    root.add(this.landscape(island));
    const fixtures = [];
    for (const site of this.sites.get(island.id)) {
      const make = buildFixture[site.kind];
      if (!make || !Number.isInteger(site.q) || !Number.isInteger(site.r)) continue;
      const floor = this.getCell(site.q, site.r);
      const target = { q: site.q, r: site.r, island: island.id, offshoreSite: site.id };
      const paving = platform(this.groundAt, floor, island.id);
      paving.userData.targetCell = target;
      root.add(paving);
      const art = new T.Group();
      const front = this.front(site, island);
      art.position.set(floor.x, floor.height, floor.z);
      art.rotation.y = Math.atan2(front.x - floor.x, front.z - floor.z);
      art.userData.targetCell = target;
      make(art);
      bake(art);
      root.add(art);
      if (site.kind === 'archive') this.addKeeper(art);
      fixtures.push(art);
    }
    const landing = this.getCell(island.berthQ, island.berthR);
    const water = this.getCell(island.waterQ, island.waterR);
    const boardwalk = new T.Group();
    boardwalk.position.set(landing.x, landing.height, landing.z);
    boardwalk.rotation.y = Math.atan2(water.x - landing.x, water.z - landing.z);
    boardwalk.userData.targetCell = { q: island.berthQ, r: island.berthR, island: island.id, berth: true };
    dock(boardwalk);
    bake(boardwalk);
    root.add(boardwalk);
    this.root.add(root);
    return { root, fixtures };
  }

  sync(state, dt) {
    this.time += dt;
    const conditions = state.offshore;
    for (const island of this.islands) {
      const distance = hexRange(state, island);
      let entry = this.entries.get(island.id);
      if (distance > 60 && entry) {
        release(entry.root);
        this.entries.delete(island.id);
        entry = null;
      }
      if (distance > 45) continue;
      if (!entry) {
        entry = this.build(island);
        this.entries.set(island.id, entry);
      }
      for (const fixture of entry.fixtures) {
        const data = fixture.userData;
        if (data.keeper) {
          const replying = conditions?.dialogue?.id === data.targetCell.offshoreSite;
          const figure = data.keeper.children[0];
          figure.userData.animate?.(replying ? 'talk' : 'idle', dt);
        }
        if (data.hearth) {
          data.hearth.visible = !!conditions?.hearthLit;
          data.hearth.scale.y = this.reduced.matches ? 1 : 1 + .16 * Math.sin(7.1 * this.time);
        }
        if (data.folios) {
          const recorded = !!conditions?.publicRecord || !!conditions?.sites?.find(site =>
            site.id === data.targetCell.offshoreSite && site.discovered);
          data.folios[0].visible = !recorded;
          data.folios[1].visible = recorded;
        }
        if (distance >= 23 || this.reduced.matches) continue;
        fixture.traverse(object => {
          const shape = object.userData.wind;
          if (!shape) return;
          const positions = object.geometry.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            positions.setZ(i, Math.sin(x * 17 - this.time * 3 + shape.phase) * x / shape.width * .056);
          }
          positions.needsUpdate = true;
        });
      }
    }
  }

  pickInto(objects) {
    this.root.traverseVisible(object => {
      if (!object.isMesh) return;
      let holder = object;
      while (holder && !holder.userData.targetCell) holder = holder.parent;
      if (!holder) return;
      object.userData.targetCell = holder.userData.targetCell;
      objects.push(object);
    });
  }
}
