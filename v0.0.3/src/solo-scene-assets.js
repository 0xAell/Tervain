import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeometry } from './art.js';
import { beam, box, lantern, part } from './models.js';

const boulder = new T.IcosahedronGeometry(1, 0);
const round = new T.CylinderGeometry(1, 1, 1, 8);
const cone = new T.CylinderGeometry(.14, 1, 1, 8);
const taper = new T.CylinderGeometry(.70, 1, 1, 8);
const plank = 'WoodLight';
const brace = 'WoodDark';
const fixed = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, flatShading: true });

export function bakeSceneObject(root) {
  const groups = new Map();
  for (const mesh of [...root.children]) {
    if (mesh.isGroup && mesh.userData.lightKind) { bakeSceneObject(mesh); continue; }
    if (!mesh.isMesh || !mesh.userData.tervainPart) continue;
    mesh.updateMatrix();
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);
    geometry.deleteAttribute('uv');
    paintGeometry(geometry, mesh.material.userData.swatch);
    const list = groups.get(mesh.material) ?? [];
    list.push(geometry);
    groups.set(mesh.material, list);
    mesh.removeFromParent();
  }
  for (const [material, pieces] of groups) {
    const geometry = mergeGeometries(pieces);
    geometry.userData.soloOwned = true;
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    for (const piece of pieces) piece.dispose();
  }
}

export function releaseSceneObject(root) {
  root.removeFromParent();
  root.traverse(mesh => {
    if (mesh.isMesh && mesh.geometry.userData.soloOwned) mesh.geometry.dispose();
    if (mesh.isMesh && mesh.material.userData?.soloOwned) mesh.material.dispose();
  });
}

function pine(root, amber) {
  part(root, taper, 'BarkPine', 0, .58, 0, .105, 1.17, .093);
  const colors = amber ? ['LeafOakDeep', 'Moss', 'LeafBirch'] : ['LeafPine', 'LeafShade', 'FirTip'];
  for (let i = 0; i < 4; i++) {
    const width = .44 - .081 * i;
    const limb = part(root, cone, colors[Math.min(i, 2)], i % 2 ? -.036 : .024, .69 + i * .29, 0,
      width, .76 - .062 * i, width * .94);
    limb.rotation.y = .17 + .48 * i;
    limb.rotation.z = -.075 - .038 * i;
  }
}

function looseStone(root, copper = false, clay = false) {
  for (let i = 0; i < 3; i++) {
    const [x, z, w, h] = [[.07,-.018,.232,.198],[-.169,-.096,.150,.117],[-.025,.167,.118,.094]][i];
    const color = clay ? ['Clay','SandstoneDeep','Clay'][i] : ['SlateLight','Schist','Cobble'][i];
    const stone = part(root, boulder, color, x, h * .57, z, w, h, w * .88);
    stone.rotation.set(.17 + i * .38, i * 1.38, -.18);
    if (copper) {
      for (let chip = 0; chip < 2; chip++) {
        const piece = part(root, boulder, chip ? 'Copper' : 'Verdigris',
          x + w * (.45 - chip * .26), h * (1.19 + chip * .11), z + w * .22, w * .39, .027, w * .47);
        piece.rotation.set(.55, i * .61 + chip, -.42 * chip);
      }
    }
  }
}

function reeds(root) {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.40, x = Math.cos(a) * (.086 + .018 * i), z = Math.sin(a) * (.082 + .012 * i);
    const top = .29 + .091 * (i % 3);
    beam(root, 'Reed', [x * .44, 0, z * .32], [x + .098, top, z], .016, .020);
    if (i % 2 === 0) part(root, taper, 'Cattail', x + .081, top - .018, z, .028, .109, .026).rotation.z = -.28;
    else {
      const leaf = part(root, cone, 'LeafShade', x + .036, .140, z, .040, .29, .014);
      leaf.rotation.z = -.34;
    }
  }
}

function berry(root) {
  for (let i = 0; i < 4; i++) {
    const a = i * 2.40;
    const x = Math.cos(a) * .177, z = Math.sin(a) * .139;
    part(root, boulder, i % 2 ? 'Herb' : 'LeafOak', x, .159, z, .189, .172, .159).rotation.y = a;
    if (i % 2) {
      part(root, boulder, 'Plum', x + .049, .291, z + .058, .051, .049, .052);
      part(root, boulder, 'Apple', x - .021, .274, z + .099, .033, .034, .033);
    }
  }
}

function brush(root, blossom = false) {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.40, height = .099 + .021 * i;
    const x = Math.cos(a) * .048 * i, z = Math.sin(a) * .037 * i;
    const leaf = part(root, cone, i % 2 ? 'Moss' : 'LeafShade', x, height * .48, z, .022, height, .018);
    leaf.rotation.z = .18 + .089 * i;
    if (blossom && i % 2 === 0) {
      part(root, boulder, i % 3 ? 'FlowerYellow' : 'FlowerViolet', x - .016, height, z, .031, .022, .027);
    }
  }
}

function faded(root, resource) {
  if (resource === 1) {
    part(root, taper, 'BarkPine', 0, .121, 0, .204, .25, .184);
    part(root, round, plank, 0, .245, 0, .141, .020, .133);
    part(root, round, 'Wood', 0, .255, 0, .073, .009, .075);
    for (const side of [-1, 1])
      beam(root, 'Bark', [side * .07, .081, .022], [side * .181, .019, .096], .050);
  } else if ([2, 4, 5].includes(resource)) {
    for (let i = 0; i < 3; i++)
      part(root, boulder, resource === 4 ? 'Clay' : 'Schist',
        i * .087 - .122, .039, .052 * (i % 2), .091, .058, .077);
  } else {
    for (let i = 0; i < 4; i++)
      beam(root, 'Reed', [i * .058 - .084, 0, .041 * (i % 2)], [i * .06 - .065, .103, -.017], .013);
  }
}

function bakedTemplate(root) {
  root.updateMatrixWorld(true);
  const slices = [];
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    geo.deleteAttribute('uv');
    paintGeometry(geo, mesh.material.userData.swatch);
    // Match the tint multiplication performed by the shared painted fixture material.
    const c = geo.attributes.color;
    const pigment = mesh.material.color;
    for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * pigment.r, c.getY(i) * pigment.g, c.getZ(i) * pigment.b);
    slices.push(geo);
  });
  const geometry = mergeGeometries(slices);
  for (const slice of slices) slice.dispose();
  return { geometry, material: fixed };
}

export function sceneryTemplates() {
  const makers = [
    [1, r => pine(r, false)], [2, r => looseStone(r)], [3, reeds], [4, r => looseStone(r, false, true)],
    [5, r => looseStone(r, true)], [6, berry], [7, r => pine(r, true)], [8, r => brush(r, true)], [9, brush],
  ];
  for (let i = 1; i <= 6; i++) makers.push([-i, r => faded(r, i)]);
  return new Map(makers.map(([id, draw]) => {
    const root = new T.Group();
    draw(root);
    return [id, bakedTemplate(root)];
  }));
}

function bench(root) {
  for (const x of [-.235, .235]) for (const z of [-.145,.145])
    box(root, brace, x, .246, z, .094, .48, .084);
  box(root, 'Wood', 0, .224, 0, .593, .063, .296);
  for (const z of [-.132, -.044, .044, .132])
    box(root, plank, 0, .492, z, .651, .071, .084);
  box(root, 'IronDark', .15, .557, -.045, .158, .072, .119);
  box(root, 'Iron', .189, .609, -.044, .041, .063, .125);
  beam(root, 'Bark', [-.243, .546, .098], [-.043, .545, -.038], .025);
  box(root, 'Stone', -.235, .557, .098, .077, .045, .064);
  box(root, 'Wood', -.116, .297, -.048, .203, .112, .179);
}

function tent(root) {
  const start = [-.314, .024], end = [.314, .024];
  for (const z of [-.293, .296]) {
    beam(root, brace, [...start,z], [0, 1.306, z], .042);
    beam(root, brace, [...end,z], [0, 1.306, z], .042);
  }
  for (const side of [-1, 1]) {
    const cloth = box(root, side < 0 ? 'Linen' : 'Canvas', side * .168, .667, -.029,
      1.311, .026, .659);
    cloth.rotation.z = -side * 1.33;
    const trim = box(root, 'SageCloth', side * .170, .666, .303, 1.315, .030, .048);
    trim.rotation.z = -side * 1.33;
    beam(root, 'Rope', [side * .064, 1.089, .295], [side * .360, .025, .369], .013);
  }
  beam(root, 'Wood', [0, 1.306, -.355], [0, 1.306, .360], .039);
  box(root, 'Cloak', 0, .025, -.026, .387, .045, .537);
  box(root, 'Thatch', .015, .064, -.187, .230, .059, .152);
}

function stash(root, large = false) {
  const width = large ? .673 : .482, depth = large ? .542 : .365;
  box(root, brace, 0, .063, 0, width + .057, .106, depth + .034);
  box(root, 'Wood', 0, .259, 0, width, .355, depth);
  box(root, plank, 0, .467, 0, width + .071, .094, depth + .065);
  for (const x of [-.33 * width, .33 * width])
    box(root, 'IronDark', x, .292, depth / 2 + .007, .047, .330, .038);
  for (const y of [.155, .414]) box(root, plank, 0, y, depth * .51, width, .054, .041);
  box(root, 'Gold', 0, .381, depth * .547, .062, .059, .025);
  if (large) {
    part(root, boulder, 'Canvas', -.131, .588, -.048, .144, .108, .108);
    part(root, boulder, 'Linen', .141, .560, -.067, .122, .097, .081);
    beam(root, brace, [-.276, .114, -.133], [-.276, .702, -.133], .059);
    lantern(root, -.276, .671, -.111, .41);
  }
}

const counterFallback = [11, 7, 16, 17];
const counterPositions = [-.236, -.123, -.010, .103];

function counterItem(root, item, rank, x, y, z) {
  if ([1, 3, 7, 11, 20].includes(item)) {
    const colors = item === 3 || item === 7 || item === 20 ? ['Reed', 'Rope'] : ['WoodLight', 'Wood'];
    for (let i = 0; i <= rank; i++) {
      const strip = box(root, colors[i % 2], x, y + i * .027, z + i * .011, .088, .029, .137 - i * .012);
      strip.rotation.y = (i - 1) * .18;
    }
    if (item === 7) box(root, 'WoodDark', x, y + rank * .025 + .013, z + .017, .032, .020, .143);
  } else if ([2, 4, 5, 12, 13, 19].includes(item)) {
    const color = item === 4 || item === 12 ? 'Clay' : item === 5 || item === 13 ? 'Verdigris' : 'Stone';
    for (let i = 0; i <= rank; i++) {
      const chunk = part(root, boulder, color, x + (i - 1) * .020, y + i * .013, z - i * .027,
        .046 - i * .004, .034, .038);
      chunk.rotation.y = i * .80;
    }
  } else {
    const cloth = item === 6 ? 'Plum' : item === 16 ? 'Linen' : 'Canvas';
    for (let i = 0; i <= rank; i++) {
      part(root, boulder, cloth, x + (i - 1) * .018, y + .034 + i * .016, z - i * .029, .047, .050, .038);
      box(root, 'Rope', x + (i - 1) * .019, y + .072 + i * .014, z - i * .028, .035, .021, .026);
    }
  }
}

export function syncMarketCounter(root, market) {
  const counter = root.userData.counter;
  if (!counter) return;
  if (!Array.isArray(market?.lines) && counter.children.length) return;
  const stock = Array.isArray(market?.lines) ?
    market.lines.filter(line => Number.isInteger(line?.item) && line.stock > 0).slice(0, counterPositions.length) :
    counterFallback.map(item => ({ item, stock: 3 }));
  const display = stock.map(line => [line.item, Math.min(2, Math.floor(line.stock / 3))]);
  const signature = display.map(pair => pair.join(':')).join('/');
  if (root.userData.stockSignature === signature) return;
  root.userData.stockSignature = signature;
  for (const item of [...counter.children]) releaseSceneObject(item);
  const goods = new T.Group();
  display.forEach(([item, rank], i) => counterItem(goods, item, rank, counterPositions[i], .779, .159));
  bakeSceneObject(goods);
  counter.add(goods);
}

export function marketClerkFallback() {
  const figure = new T.Group();
  for (const side of [-1, 1]) box(figure, 'Leather', side * .075, .238, -.02, .111, .466, .118);
  part(figure, taper, 'ClothBlue', 0, .57, 0, .167, .581, .120);
  part(figure, roughCircle, 'Linen', 0, .833, .035, .138, .182, .103);
  part(figure, boulder, 'Skin', 0, 1.068, .055, .089, .121, .098);
  part(figure, boulder, 'Ochre', 0, 1.157, .021, .107, .074, .125);
  for (const side of [-1, 1])
    beam(figure, 'ClothBlue', [side * .112, .872, .011], [side * .173, .668, .081], .070, .066);
  bakeSceneObject(figure);
  return figure;
}

const roughCircle = new T.IcosahedronGeometry(1, 1);

function marketStall(root) {
  const zBack = -.284, zFront = .284;
  for (const x of [-.351, .027]) {
    for (const z of [zBack, zFront]) {
      const top = z === zBack ? 1.544 : 1.61;
      box(root, 'Cobble', x, .008, z, .114, .128, .108);
      beam(root, brace, [x, -.033, z], [x, top, z], .067, .059);
      box(root, 'Rope', x, 1.474, z, .070, .034, .066);
    }
  }
  const colors = ['SageCloth', 'Linen', 'Ochre', 'Linen', 'SageCloth'];
  for (let i = 0; i < colors.length; i++) {
    const x = -.161 + (i - 2) * .084;
    const canvas = box(root, colors[i], x, 1.605 - (i % 2) * .014, 0, .089, .042, .668);
    canvas.rotation.x = -.114;
    const fringe = box(root, colors[i], x, 1.580, .328, .080, .107, .024);
    fringe.rotation.x = (i % 2 ? .24 : -.09);
  }
  beam(root, 'WoodDark', [-.365,1.552,zBack], [.039,1.552,zBack], .044);
  beam(root, 'WoodLight', [-.365,1.597,zFront], [.039,1.597,zFront], .045);
  for (const x of [-.273, .123]) {
    box(root, brace, x, .376, .210, .076, .750, .093);
    box(root, 'Wood', x, .370, .209, .065, .061, .225);
  }
  box(root, 'Wood', -.082, .371, .226, .494, .087, .205);
  box(root, plank, -.085, .733, .199, .533, .065, .284);
  for (const x of [-.243, -.078, .077])
    box(root, x < 0 ? 'WoodDark' : 'Wood', x, .535, .317, .173, .243, .039);
  box(root, 'Leather', .102, .775, .264, .103, .031, .082).rotation.y = -.11;
  box(root, 'Linen', .102, .795, .265, .083, .014, .067).rotation.y = -.11;
  box(root, 'Copper', .097, .817, .290, .041, .016, .023);
  box(root, 'SageCloth', -.240, .620, .338, .108, .225, .028);
  box(root, 'Ochre', -.240, .643, .358, .068, .081, .027);
  lantern(root, -.349, 1.318, .255, .45);
  const stock = new T.Group();
  root.add(stock);
  root.userData.counter = stock;
  syncMarketCounter(root, null);
}

function kiln(root) {
  const wall = new T.CylinderGeometry(.292, .352, .540, 9);
  part(root, wall, 'Clay', 0, .382, -.021);
  part(root, new T.CylinderGeometry(.159,.296,.266,9), 'SandstoneDeep', 0, .744, -.021);
  part(root, round, 'Stone', 0, .082, 0, .371, .132, .349);
  part(root, round, 'Clay', .059, .964, -.095, .105, .317, .105);
  part(root, round, 'StoneDark', .059, 1.119, -.095, .128, .062, .126);
  box(root, 'Coal', 0, .310, .313, .215, .285, .033);
  const heatGeo = new T.BoxGeometry(.151, .036, .034);
  const heatMat = new T.MeshBasicMaterial({ color:'#4f3526' });
  heatGeo.userData.soloOwned = heatMat.userData.soloOwned = true;
  const embers = new T.Mesh(heatGeo, heatMat);
  embers.position.set(0,.194,.335);
  root.add(embers);
  root.userData.embers = embers;
  for (const side of [-1, 1]) {
    box(root, 'Sandstone', side * .146, .307, .330, .077, .276, .039);
    box(root, 'Cobble', side * .089, .468, .332, .117, .064, .041).rotation.z = side * .39;
  }
  flatFurnaceLip(root);
}

function flatFurnaceLip(root) {
  box(root, 'StoneDark', 0, .139, .335, .294, .051, .155);
  for (const x of [-.092, .009, .096])
    part(root, boulder, 'Coal', x, .182, .369, .036, .025, .029);
}

function claim(root) {
  part(root, taper, 'Cobble', 0, .087, 0, .225, .171, .186);
  beam(root, brace, [0, .092, 0], [.03, 1.711, .026], .076);
  beam(root, plank, [-.179, 1.369, .015], [.325, 1.369, .012], .037);
  box(root, 'ClothRed', .154, 1.203, .032, .325, .285, .026);
  const rune = part(root, round, 'Gold', .145, 1.221, .052, .057, .022, .057);
  rune.rotation.x = Math.PI / 2;
  box(root, 'Cloak', .143, 1.195, .067, .018, .090, .014).rotation.z = -.42;
  beam(root, 'Rope', [.308, 1.343, .023], [.003, .728, .023], .011);
  lantern(root, -.129, 1.123, .020, .46);
}

function plot(root, plantState) {
  box(root, 'Soil', 0, .033, 0, .635, .065, .615);
  for (const x of [-.289, .29])
    box(root, 'Driftwood', x, .064, 0, .058, .082, .616);
  for (const z of [-.291, .288]) box(root, 'Wood', 0, .060, z, .625, .078, .050);
  for (const x of [-.183,0,.184]) {
    const ridge = box(root, 'Clay', x, .069, 0, .091, .018, .481);
    ridge.rotation.y = -.045;
    if (plantState === 'empty') continue;
    for (const z of [-.179,.146]) {
      const ripe = plantState === 'ripe';
      part(root, boulder, ripe ? 'LeafOak' : 'Herb', x, ripe ? .131 : .101, z,
        ripe ? .074 : .046, ripe ? .082 : .038, .047);
      if (ripe) {
        part(root, boulder, 'Apple', x + .026, .189, z + .025, .026, .026, .024);
        part(root, boulder, 'Plum', x - .021, .166, z - .022, .025, .023, .028);
      }
    }
  }
}

function trailWork(root, progress) {
  for (const side of [-1, 1]) {
    const x = side * .286;
    beam(root, 'Driftwood', [x,-.037,.081], [x,.155,.078], .026);
    box(root, 'Ochre', x, .132, .082, .042, .049, .030);
  }
  for (let i=0; i<4; i++) {
    const x = -.228 + (i % 2) * .059;
    const z = -.219 + Math.floor(i/2) * .071;
    const pebble = part(root, boulder, i % 2 ? 'Sandstone' : 'Cobble',
      x,.028,z,.047,.049 - i * .005,.041);
    pebble.rotation.y = i * 1.34;
  }
  if (progress > .25) {
    const float = box(root, 'Driftwood', .178, .046, -.184, .236, .044, .039);
    float.rotation.y = .76;
    beam(root, brace, [.183,.069,-.187], [.152,.114,-.128], .022);
  }
}

function project(root, progress) {
  for (const x of [-.27, .27]) {
    for (const z of [-.235, .235]) box(root, 'Wood', x, .128 + progress * .067, z, .059, .257 + progress * .154, .049);
    box(root, plank, x, .053, -.014, .052, .067, .497);
  }
  for (const z of [-.24, .235]) box(root, brace, 0, .053, z, .501, .067, .059);
  const side = progress * .19 + .021;
  box(root, 'Rope', -.26, side, .09, .011, .032, .254);
  if (progress > .36) box(root, plank, -.073, .104, 0, .140, .053, .482);
  if (progress > .67) box(root, plank, .101, .104, 0, .139, .053, .482);
}

const wheelRim = new T.TorusGeometry(.109, .014, 5, 12);
const ropeCoil = new T.TorusGeometry(.047, .011, 5, 10);

function wheel(root, x, y, z, turn) {
  const rim = part(root, wheelRim, 'Driftwood', x, y, z);
  rim.rotation.z = turn;
  for (let i = 0; i < 4; i++) {
    const a = turn + i * Math.PI / 4;
    const dx = .102 * Math.cos(a), dy = .102 * Math.sin(a);
    beam(root, 'Wood', [x - dx, y - dy, z], [x + dx, y + dy, z], .017, .027);
  }
  const hub = part(root, round, 'IronDark', x, y, z, .036, .043, .036);
  hub.rotation.x = Math.PI / 2;
}

function wagonYard(root) {
  for (const x of [-.302, .302]) {
    box(root, 'Cobble', x, .022, -.274, .107, .123, .102);
    beam(root, brace, [x,-.021,-.274], [x,1.410,-.274], .073, .065);
    box(root, 'Cobble', x, .020, .120, .101, .116, .098);
    beam(root, brace, [x,-.020,.120], [x,1.570,.120], .069, .062);
    beam(root, plank, [x,1.405,-.295], [x,1.566,.175], .042);
    beam(root, brace, [x,1.113,.124], [x,1.437,-.075], .047);
  }
  for (const z of [-.274, .12]) {
    const y = z < 0 ? 1.396 : 1.553;
    beam(root, 'Wood', [-.352,y,z], [.352,y,z], .069);
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .101;
    box(root, ['Thatch','Canvas','Linen'][i % 3], x, 1.501 - .019 * Math.abs(x), -.086, .108, .043, .551)
      .rotation.x = -.342;
  }

  // Open work face, with one wheel on the trestle and a stack of uncut rails to one side.
  for (const x of [-.257,.116]) {
    beam(root, brace, [x,-.027,-.128], [x,.529,-.038], .047);
    beam(root, brace, [x,-.027,.067], [x,.529,-.038], .047);
  }
  box(root, plank, -.069, .519, -.038, .497, .062, .119);
  wheel(root, -.224, .680, .003, .21);
  box(root, 'Iron', .105, .564, -.039, .098, .025, .037).rotation.y = -.19;
  beam(root, 'Leather', [.061,.568,.010], [.164,.568,.074], .017);
  for (let i = 0; i < 3; i++) {
    const x = .238 + (i % 2) * .061;
    box(root, i === 1 ? 'Driftwood' : 'Wood', x, .043 + i * .045, -.119, .073, .045, .324)
      .rotation.y = -.062 + i * .09;
  }
  const coil = part(root, ropeCoil, 'Rope', .244, .13, .195);
  coil.rotation.x = -Math.PI / 2;
  for (const [x,z] of [[-.365,.047],[-.273,.221],[.271,.181]])
    part(root, boulder, 'Cobble', x, .024, z, .032, .034, .028);
  lantern(root, -.298, 1.231, .151, .35);
}

function tiedYak(root, x, z, scale, wool, dark) {
  const at = (dx, y, dz) => [x + dx * scale, y * scale, z + dz * scale];
  const piece = (geo, color, dx, y, dz, a, b, c) =>
    part(root, geo, color, ...at(dx, y, dz), a * scale, b * scale, c * scale);
  for (const side of [-1,1]) for (const row of [-.153,.116]) {
    beam(root, dark, at(side * .103,.334,row), at(side * .105,.082,row + .013), .054 * scale);
    piece(boulder, 'IronDark', side * .106,.050,row + .017,.043,.045,.060);
  }
  piece(boulder, wool, 0,.379,-.031,.163,.201,.264).rotation.x = -.12;
  piece(boulder, dark, 0,.443,.097,.151,.180,.197).rotation.x = .21;
  piece(boulder, dark, 0,.465,.230,.103,.111,.121).rotation.x = -.21;
  piece(boulder, 'Hide', 0,.385,.285,.089,.071,.079).rotation.x = -.22;
  for (const side of [-1,1]) {
    beam(root, 'Ivory', at(side * .065,.482,.257), at(side * .149,.560,.228), .026 * scale);
    piece(boulder, dark, side * .107,.493,.193,.043,.027,.049).rotation.z = side * .49;
    piece(boulder, 'Coal', side * .070,.476,.307,.017,.017,.012);
  }
  beam(root, dark, at(0,.419,-.266), at(.035,.188,-.310), .029 * scale);
  const halter = piece(ropeCoil, 'Rope', 0,.425,.287,1.43,1.40,1);
  halter.rotation.x = .13;
  return at(0,.413,.319);
}

function stockyard(root) {
  for (const x of [-.303,.303]) {
    for (const z of [-.276,.229]) {
      beam(root, 'Wood', [x,-.036,z], [x,.579,z], .055);
      box(root, 'Driftwood', x, .578, z, .064, .061, .066).rotation.y = x * 1.3;
    }
    for (const y of [.276,.459]) beam(root, plank, [x,y,-.271],[x,y-.025,.203],.048);
  }
  for (const y of [.285,.473]) beam(root, plank, [-.286,y,.226],[.286,y,.210],.047);
  const head1 = tiedYak(root, -.147, -.053, .82, 'Bark', 'Bristle');
  const head2 = tiedYak(root, .147, -.035, .70, 'Hide', 'Leather');
  beam(root, 'Rope', head1, [-.251,.331,.214], .015);
  beam(root, 'Rope', head2, [.253,.307,.209], .015);
  box(root, 'WoodDark', 0, .099, .269, .408, .124, .159);
  box(root, 'Thatch', 0, .157, .270, .344, .042, .113);
  for (const [x,z] of [[-.31,.103],[.315,-.125],[-.197,-.256],[.244,-.272]])
    box(root, 'WheatStem', x, .035, z, .033, .049, .078).rotation.y = x * 7;
}

function shoreLanding(root, reedbridge) {
  const deck = reedbridge ? 'Driftwood' : plank;
  const width = reedbridge ? .414 : .53;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - .04);
    beam(root, brace, [x,.010,-.330], [x,.025,.371], .065);
    for (const z of [-.254,.290]) {
      beam(root, 'Wood', [x,-.236,z], [x, z < 0 ? .210 : .302, z], .075);
      box(root, 'Rope', x, z < 0 ? .145 : .225, z, .083, .039, .086);
    }
  }
  for (let i = 0; i < 8; i++) {
    const z = -.31 + i * .095;
    const board = box(root, i % 3 === 1 ? 'Wood' : deck, 0, .077 - i * .003, z,
      width - Math.max(0, i - 5) * .036, .052, .087);
    board.rotation.y = reedbridge ? (i % 3 - 1) * .059 : 0;
  }
  if (reedbridge) {
    beam(root, 'Rope', [-.180,.175,-.239], [-.165,.243,.290], .018);
    const rope = part(root, ropeCoil, 'Rope', -.121, .081, .219);
    rope.rotation.x = -Math.PI / 2;
    for (const side of [-1,1]) for (let i = 0; i < 3; i++) {
      const x = side * (.272 + i * .03), z = .112 - i * .105;
      beam(root, 'Reed', [x,-.035,z], [x + side * .037,.267 + i * .066,z - .011], .012);
      part(root, taper, 'Cattail', x + side * .037,.262 + i * .066,z - .011,.019,.063,.020);
    }
  } else {
    for (const z of [-.178,.036,.210]) {
      const roller = part(root, round, 'Driftwood', 0,.105,z,.035,.383,.035);
      roller.rotation.z = Math.PI / 2;
    }
    beam(root, 'Wood', [-.312,-.052,-.061], [-.312,.728,-.061], .064);
    beam(root, 'WoodDark', [-.311,.690,-.062], [-.209,.690,-.062], .037);
    lantern(root, -.210,.645,-.063,.38);
    const rope = part(root, ropeCoil, 'Rope', .135,.094,-.269,1.32,1.32,1);
    rope.rotation.x = -Math.PI / 2;
  }
}

function monumentBase(root, tint) {
  const skirt = part(root, taper, 'Cobble', 0,.025,0,.335,.139,.302);
  skirt.rotation.y = Math.PI / 8;
  const block = box(root, tint, 0,.117,0,.459,.117,.342);
  block.rotation.y = -.07;
  for (const [x,z] of [[-.274,-.179],[.239,.204],[-.083,.286]]) {
    part(root, boulder, 'Schist', x,.079,z,.058,.089,.052).rotation.y = z * 2.3;
    part(root, boulder, 'Moss', x + .021,.053,z + .005,.048,.049,.040);
  }
}

function bellbarrow(root) {
  monumentBase(root, 'Sandstone');
  for (const side of [-1,1]) {
    box(root, 'Schist', side * .167,.407,0,.107,.498,.196).rotation.z = -side * .048;
    box(root, 'Sandstone', side * .159,.686,0,.129,.122,.208).rotation.z = side * .09;
    beam(root, 'SandstoneDeep', [side * .152,.734,.003], [side * .054,.862,.003], .112, .201);
  }
  box(root, 'Slate', 0,.875,0,.120,.092,.220).rotation.y = -.14;
  beam(root, brace, [-.138,.683,.023], [.128,.683,.012], .046);
  const bell = part(root, cone, 'Bronze', .019,.540,.028,.090,.183,.085);
  bell.rotation.z = .12;
  part(root, round, 'IronDark', .031,.464,.031,.090,.033,.089);
  part(root, boulder, 'Gold', .034,.430,.033,.021,.023,.025);
  box(root, 'WoodDark', -.114,.202,.160,.111,.055,.035).rotation.y = -.12;
}

function memoryVault(root) {
  monumentBase(root, 'Slate');
  box(root, 'StoneDark', 0,.319,0,.403,.372,.323).rotation.y = -.05;
  box(root, 'Schist', 0,.503,0,.440,.105,.355).rotation.z = -.03;
  box(root, 'SlateLight', 0,.375,.171,.274,.166,.027);
  box(root, 'IronDark', 0,.366,.187,.233,.129,.024);
  const plate = box(root, 'Verdigris', 0,.367,.205,.182,.099,.014);
  plate.rotation.y = -.06;
  for (const x of [-.053,.016,.068])
    box(root, 'Quartz', x,.362 + (x > 0 ? .008 : 0),.218,.023,.050,.010).rotation.z = -.29;
  for (const x of [-.132,.133]) box(root, 'Iron', x,.513,.130,.037,.031,.110);
  beam(root, 'SlateLight', [-.165,.521,-.151], [-.165,.748,-.151], .064);
  beam(root, 'SlateLight', [.143,.519,-.151], [.143,.713,-.151], .061);
  box(root, 'Slate', -.012,.730,-.146,.370,.067,.139).rotation.z = -.11;
}

function saltwindWatch(root) {
  monumentBase(root, 'Schist');
  for (let i = 0; i < 4; i++) {
    const tier = box(root, i % 2 ? 'Slate' : 'Stone', -.026 + i * .020,.225 + i * .133,-.014,
      .314 - i * .027,.130,.230 - i * .014);
    tier.rotation.y = -.19 + i * .105;
  }
  box(root, 'Driftwood', .017,.698,-.020,.239,.070,.204).rotation.y = -.18;
  beam(root, brace, [.020,.707,-.027], [.046,1.262,-.028], .064);
  beam(root, plank, [-.140,1.104,.004], [.229,1.154,-.010], .035);
  const pennant = box(root, 'ClothBlue', .132,.995,.018,.212,.251,.027);
  pennant.rotation.z = -.215;
  pennant.rotation.y = -.18;
  box(root, 'Linen', .146,1.030,.034,.119,.029,.016).rotation.z = -.215;
  lantern(root, -.127,1.032,-.002,.31);
}

function waymark(root, id) {
  if (id === 'memory-ledger') memoryVault(root);
  else if (id === 'saltwind-watch') saltwindWatch(root);
  else bellbarrow(root);
}

const villageClothes = {
  cartwright: { coat:'Linen', vest:'Leather', accent:'Ochre', pants:'SlateWool', hair:'BarkPine' },
  hearthkeeper: { coat:'ClothRed', vest:'SageCloth', accent:'Canvas', pants:'WoodDark', hair:'BirchBark' },
  scout: { coat:'Cloak', vest:'SlateWool', accent:'SageCloth', pants:'WoodDark', hair:'Bark' },
  surveyor: { coat:'ClothBlue', vest:'Ochre', accent:'Linen', pants:'SlateWool', hair:'Bristle' },
};

export function villageRoleFallback(kind) {
  const root = new T.Group();
  if (!Object.hasOwn(villageClothes, kind)) return root;
  const dress = villageClothes[kind];
  for (const side of [-1,1]) {
    beam(root, 'Leather', [side*.070,.083,.056], [side*.075,.272,.004], .099, .110);
    box(root, 'WoodDark', side*.070,.051,.058,.103,.069,.171);
    beam(root, dress.pants, [side*.073,.226,.005], [side*.078,.677,.001], .096, .100);
    beam(root, dress.coat, [side*.141,1.002,.001], [side*.231,.826,.031], .091, .087);
    beam(root, dress.coat, [side*.231,.826,.031], [side*.202,.700,.101], .071, .078);
    part(root, boulder, 'Skin', side*.201,.684,.108,.046,.068,.047);
  }
  part(root, taper, dress.coat, 0,.830,.009,.181,.572,.122);
  part(root, taper, dress.vest, 0,.647,.017,.187,.265,.126);
  box(root, 'Leather', 0,.759,.046,.338,.040,.181);
  box(root, 'Bronze', .069,.755,.142,.047,.040,.017);
  part(root, round,'Skin',0,1.077,.027,.053,.107,.053);
  part(root, roughCircle,'Skin',0,1.213,.035,.101,.141,.112).rotation.y = -.12;
  part(root, roughCircle,dress.hair,0,1.265,-.020,.117,.113,.121).rotation.x = -.28;
  part(root, boulder,'Skin',.006,1.198,.137,.030,.029,.028);
  for (const side of [-1,1]) part(root, boulder,'Coal',side*.039,1.227,.130,.011,.009,.010);
  if (kind === 'cartwright') {
    box(root, dress.vest, 0,.742,.123,.230,.377,.035);
    beam(root, dress.accent, [-.119,1.026,.079], [-.079,.880,.145], .036);
    beam(root, 'Wood', [.200,.623,.123], [.204,.830,.142], .024);
    box(root, 'IronDark', .201,.837,.144,.111,.069,.065).rotation.z = -.16;
  } else if (kind === 'hearthkeeper') {
    box(root, dress.accent, 0,.702,.129,.226,.306,.027);
    part(root, boulder, 'Canvas', .194,.658,.132,.066,.047,.060);
    beam(root, 'WoodDark', [-.206,.658,.118], [-.204,.818,.148], .017);
    part(root, boulder,'Wood',-.202,.819,.153,.035,.041,.025);
  } else if (kind === 'scout') {
    const mantle = box(root, dress.accent, .013,.924,-.116,.270,.355,.038);
    mantle.rotation.x = -.19;
    beam(root, 'Leather', [-.134,1.040,.097],[.120,.761,.156],.034);
    box(root, 'Iron', .180,.645,.114,.031,.129,.020).rotation.z = -.18;
  } else {
    for (const z of [.063,-.068]) box(root, dress.accent, -.145,.904,z,.047,.261,.025);
    box(root, 'WoodDark', .174,.722,.148,.130,.171,.042).rotation.set(-.15,.15,-.16);
    box(root, 'Linen', .179,.735,.172,.110,.124,.018).rotation.set(-.15,.15,-.16);
  }
  bakeSceneObject(root);
  return root;
}

export function structureModel(kind, stage = 'complete', progress = 0, plantState = 'growing', id = '') {
  const root = new T.Group();
  if (stage === 'project' && kind === 'trail') trailWork(root, progress);
  else if (stage === 'project') project(root, progress);
  else if (kind === 'bench' || kind === 'workbench') bench(root);
  else if (kind === 'kiln') kiln(root);
  else if (kind === 'market') marketStall(root);
  else if (kind === 'yard') wagonYard(root);
  else if (kind === 'stable') stockyard(root);
  else if (kind === 'landing') shoreLanding(root, id === 'reedbridge-landing');
  else if (kind === 'waymark') waymark(root, id);
  else if (Object.hasOwn(villageClothes, kind)) return root;
  else if (kind === 'shelter') tent(root);
  else if (kind === 'storehouse' || kind === 'stash') stash(root, kind === 'storehouse');
  else if (kind === 'plot') plot(root, plantState);
  else {
    const marker = new T.Group();
    marker.position.set(.245, 0, -.148);
    claim(marker);
    bakeSceneObject(marker);
    root.add(marker);
  }
  bakeSceneObject(root);
  return root;
}
