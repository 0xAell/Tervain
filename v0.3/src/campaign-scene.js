import * as T from 'three';
import { beam, box, lantern, part } from './models.js';

const pebble = new T.IcosahedronGeometry(1, 0);
const gem = new T.CylinderGeometry(0, 1, 1, 5);
const round = new T.CylinderGeometry(1, 1, 1, 12);
const ring = new T.TorusGeometry(1, .16, 5, 14);

function stone(group, color, x, y, z, w, h, d, angle = 0) {
  const piece = part(group, pebble, color, x, y, z, w, h, d);
  piece.rotation.y = angle;
  return piece;
}

function disc(group, color, x, y, z, radius, depth) {
  return part(group, round, color, x, y, z, radius, depth, radius);
}

function medallion(group, color, x, y, z, radius, depth) {
  const face = disc(group, color, x, y, z, radius, depth);
  face.rotation.x = Math.PI / 2;
  return face;
}

function note(group, x, y, z, width, height, seal = 'ClothRed') {
  box(group, 'Linen', x, y, z, width, height, .022);
  for (const [row, scale] of [[.22, .66], [0, .74], [-.22, .49]])
    box(group, 'WoodDark', x - width * .035, y + row * height, z + .014, width * scale, .011, .006);
  medallion(group, seal, x + width * .31, y - height * .25, z + .017, .027, .009);
}

function openLedger(group, x, y, z) {
  box(group, 'WoodDark', x, y, z, .29, .034, .22);
  for (const side of [-1, 1]) {
    box(group, 'Canvas', x + side * .064, y + .022, z, .126, .02, .202);
    for (let i = 0; i < 4; i++)
      box(group, 'WoodDark', x + side * .064, y + .034, z - .060 + i * .027, .083 - i * .004, .004, .006);
  }
  box(group, 'ClothRed', x + .016, y + .035, z + .098, .025, .006, .057);
}

function trestle(group, width = 1.04, depth = .47, height = .65) {
  for (const x of [-width * .38, width * .38]) {
    for (const z of [-depth * .38, depth * .38])
      box(group, 'WoodDark', x, height / 2, z, .077, height, .071);
    beam(group, 'Wood', [x, .25, -depth * .39], [x, .25, depth * .39], .051);
  }
  for (let i = 0; i < 3; i++)
    box(group, i === 1 ? 'Wood' : 'WoodLight', 0, height, (i - 1) * depth / 3, width, .082, depth / 3 - .008);
}

function fabric(group, color, x, y, z, width, height, stripe = 'Canvas') {
  box(group, color, x, y, z, width, height, .034);
  box(group, stripe, x, y - height * .30, z + .021, width, .052, .012);
  medallion(group, stripe, x, y + height * .12, z + .024, width * .18, .011);
}

function sack(group, x, y, z, color = 'Canvas') {
  stone(group, color, x, y, z, .19, .22, .19, x * 3.1);
  box(group, 'Rope', x + .01, y + .187, z, .079, .04, .047);
}

const job = (town, id) => town?.jobs?.find((entry) => entry.id === id);
function passed(town, id, site) {
  const current = job(town, id);
  return current?.status === 'complete' || current?.site > site;
}

function floodPost(g) {
  stone(g, 'Cobble', 0, .13, 0, .4, .19, .31, .25);
  box(g, 'BarkPine', 0, .79, -.035, .195, 1.34, .171);
  box(g, 'WoodDark', 0, 1.48, -.035, .26, .115, .25);
  box(g, 'Slate', 0, 1.019, .081, .55, .51, .08);
  box(g, 'Bronze', 0, 1.013, .132, .478, .407, .034);
  for (const [i, w] of [[0, .36], [1, .29], [2, .37]])
    box(g, 'IronDark', 0, 1.103 - i * .075, .153, w, .016, .008);
  for (let i = 0; i < 4; i++)
    box(g, 'WoodLight', .066, .31 + i * .098, .052, .076 - i * .009, .017, .012);
}

function watchRail(g) {
  const z = .15;
  for (const x of [-.46, .46]) box(g, 'WoodDark', x, .352, z, .092, .704, .092);
  box(g, 'WoodLight', 0, .665, z, 1.01, .101, .095);
  box(g, 'Wood', 0, .353, z, .91, .069, .074);
  box(g, 'IronDark', -.22, .49, z + .065, .248, .239, .045);
  fabric(g, 'Cloak', .205, .392, z + .059, .227, .338, 'Linen');
}

function springIntake(g) {
  for (const z of [-.25, .25]) box(g, 'Cobble', -.04, .12, z, .83, .24, .158);
  for (const x of [-.414, .34]) box(g, 'Stone', x, .13, 0, .15, .26, .45);
  box(g, 'Water', -.037, .09, 0, .63, .02, .345);
  box(g, 'StoneDark', .308, .28, -.286, .266, .56, .23);
  beam(g, 'Copper', [.307, .43, -.29], [.307, .43, .023], .061);
  beam(g, 'Verdigris', [.307, .43, .02], [.307, .31, .077], .056);
  stone(g, 'Herb', -.292, .068, .322, .2, .091, .114, .22);
}

function crackedSluice(g) {
  for (const x of [-.48, .4]) {
    box(g, 'StoneDark', x, .136, -.068, .22, .272, .411);
    box(g, 'Stone', x, .305, -.08, .197, .205, .332);
  }
  box(g, 'Water', -.055, .018, .017, .67, .037, .56);
  beam(g, 'Driftwood', [-.49, .33, -.19], [.08, .2, -.23], .08);
  beam(g, 'WoodDark', [.41, .33, -.19], [.128, .164, -.145], .081);
  for (const [x, y, z, slope] of [[-.315, .17, -.058, -.23], [-.17, .17, -.045, -.37],
    [.011, .12, -.02, .29], [.238, .159, -.01, .53]])
    box(g, 'Wood', x, y, z, .109, .32, .077).rotation.z = slope;
  box(g, 'Linen', .45, .217, .15, .11, .019, .024);
  box(g, 'Linen', .45, .245, .15, .09, .014, .023);
  stone(g, 'Schist', .31, .05, .24, .147, .068, .104, .8);
  const repaired = new T.Group(), mill = new T.Group(), quarry = new T.Group();
  beam(repaired, 'WoodLight', [-.51, .43, -.20], [.44, .43, -.20], .065);
  for (const x of [-.42, .35]) box(repaired, 'Bronze', x, .438, -.147, .089, .024, .029);
  box(mill, 'Water', -.261, .049, .16, .228, .018, .31);
  box(quarry, 'Water', .147, .048, .16, .228, .018, .31);
  for (const group of [repaired, mill, quarry]) group.visible = false;
  return { extra: [repaired, mill, quarry], update(town) {
    const { allocation } = town.campaign;
    repaired.visible = !!allocation;
    mill.visible = allocation === 'rillford' || allocation === 'rotation';
    quarry.visible = allocation === 'quarry' || allocation === 'rotation';
  } };
}

function quarryTally(g) {
  stone(g, 'Schist', -.26, .16, 0, .33, .275, .27, .42);
  stone(g, 'Slate', -.47, .09, .24, .18, .116, .16, .82);
  box(g, 'WoodDark', .232, .373, -.123, .11, .747, .115);
  box(g, 'Wood', .192, .66, -.064, .503, .373, .111);
  note(g, .173, .66, .015, .294, .25, 'Ochre');
  for (let i = 0; i < 3; i++) box(g, 'Quartz', -.337 + i * .108, .246, .263, .015, .066, .026).rotation.z = -.53;
}

function waterCouncil(g) {
  trestle(g, 1.31, .5);
  openLedger(g, 0, .71, .034);
  for (const [x, color] of [[-.44, 'ClothRed'], [.46, 'Cloak']]) {
    disc(g, 'Clay', x, .713, -.03, .133, .068);
    disc(g, 'Water', x, .754, -.03, .102, .015);
    fabric(g, color, x, .51, .258, .228, .268, 'Linen');
  }
  for (const x of [-.59, .59]) box(g, 'Cobble', x, .044, .395, .213, .087, .211);
}

function willowRoots(g) {
  const origin = [-.264, .339, -.068];
  beam(g, 'Bark', [-.331, 0, -.109], origin, .147);
  beam(g, 'Bark', origin, [-.354, .65, -.235], .122);
  for (const tip of [[-.46, .035, .235], [.068, .021, .154], [.369, .018, -.204], [-.49, .023, -.294]])
    beam(g, 'WoodDark', origin, tip, .086);
  beam(g, 'Bark', [-.354, .626, -.227], [-.062, .754, -.223], .074);
  for (const [x, y, z] of [[-.244, .71, -.291], [-.135, .77, -.217], [.013, .69, -.179]])
    stone(g, 'LeafOakDeep', x, y, z, .151, .094, .118, x * 2);
  stone(g, 'Moss', .168, .046, .089, .181, .065, .116, .75);
  const relic = new T.Group();
  const clasp = part(relic, ring, 'Bronze', .188, .143, .158, .109, .109, .109);
  clasp.rotation.set(-.99, .24, .38);
  for (let i = 0; i < 3; i++)
    box(relic, 'Gold', .152 + i * .023, .228 - i * .004, .213, .013, .016, .017);
  return { extra: [relic], update: (town) => { relic.visible = !job(town, 'halvar-ring') || job(town, 'halvar-ring').status === 'available'; } };
}

function roadsJunction(g) {
  stone(g, 'Cobble', 0, .077, 0, .338, .104, .335, .73);
  box(g, 'WoodDark', 0, .731, 0, .118, 1.462, .107);
  for (const [x, y, shift, color, rotation] of [[.23, 1.26, .051, 'Cloak', .08],
    [-.213, 1.05, .073, 'ClothBlue', -.10], [.162, .83, .057, 'Cinnabar', -.075]]) {
    const guide = box(g, 'WoodLight', x, y, shift, .57, .161, .067);
    guide.rotation.z = rotation;
    box(g, color, x, y, shift + .044, .365, .072, .015).rotation.z = rotation;
    box(g, 'Gold', x + Math.sign(x) * .195, y + Math.sign(x) * rotation * .195, shift + .045, .047, .067, .018);
  }
}

function underSpring(g) {
  box(g, 'Cobble', 0, .057, -.019, .85, .113, .635);
  box(g, 'CaveDepth', 0, .121, .056, .649, .023, .354);
  box(g, 'Water', 0, .136, .069, .599, .011, .306);
  for (const x of [-.32, .32]) box(g, 'IronDark', x, .162, .035, .063, .079, .439);
  for (let i = 0; i < 6; i++) box(g, i % 2 ? 'IronDark' : 'Iron', -.268 + i * .108, .181, .04, .031, .037, .389);
  stone(g, 'Schist', .262, .19, -.267, .219, .229, .167, .62);
  stone(g, 'CaveMoss', .325, .28, -.307, .183, .067, .107, .81);
  const brace = new T.Group();
  stone(brace, 'Stone', -.325, .236, .174, .146, .14, .116, .32);
  brace.visible = false;
  return { extra: [brace], update: (town) => { brace.visible = passed(town, 'alder', 20); } };
}

function grainWharf(g) {
  for (let i = 0; i < 4; i++)
    box(g, i % 2 ? 'Wood' : 'Driftwood', -.05, .15, -.252 + i * .165, .93, .135, .154);
  for (const x of [-.425, .352]) {
    box(g, 'WoodDark', x, .211, -.209, .11, .422, .12);
    box(g, 'Iron', x, .385, -.209, .124, .051, .128);
  }
  for (const [x, z, cloth] of [[-.271, .153, 'Wheat'], [.03, .03, 'Canvas'], [.244, .193, 'Linen']]) {
    sack(g, x, .402, z, cloth);
    box(g, 'Cloak', x, .426, z + .158, .075, .092, .025);
  }
  box(g, 'WoodDark', .154, .711, -.216, .384, .083, .241);
  beam(g, 'Wood', [.12, .18, -.245], [.12, .674, -.245], .082);
  openLedger(g, .157, .767, -.204);
}

function grainRamp(g) {
  const low = -.453, high = .41, start = .084, rise = .306;
  const slope = rise / (high - low), angle = -Math.atan(slope);
  const railDepth = .128, treadDepth = .075;
  const railAt = (z) => start + (z - low) * slope;
  const treadAt = (z) => railAt(z) + (railDepth + treadDepth) / (2 * Math.cos(angle)) - .004;
  for (const x of [-.334, .334]) {
    box(g, 'Cobble', x, .065, -.275, .26, .13, .288);
    const legHeight = railAt(.31) - railDepth / 2;
    box(g, 'WoodDark', x, legHeight / 2, .31, .115, legHeight, .122);
    beam(g, 'WoodDark', [x, start, low], [x, start + rise, high], .094, railDepth);
  }
  for (const z of [-.391, -.22, .126, .295])
    box(g, 'Driftwood', 0, treadAt(z), z, .833, treadDepth, .143).rotation.x = angle;
  const missing = new T.Group();
  const plankZ = -.044;
  const loose = box(missing, 'WoodLight', 0, treadAt(plankZ), plankZ, .835, treadDepth, .153);
  function setFixed(fixed) {
    loose.position.set(fixed ? 0 : .64, fixed ? treadAt(plankZ) : treadDepth / 2, fixed ? plankZ : .04);
    loose.rotation.set(fixed ? angle : 0, fixed ? 0 : 1.4, 0);
  }
  setFixed(false);
  return { extra: [missing], update: (town) => setFixed(passed(town, 'alder', 22)) };
}

function brambleHearing(g) {
  box(g, 'Sandstone', 0, .124, -.016, .511, .248, .396);
  box(g, 'PlasterWarm', 0, .492, -.025, .363, .54, .302);
  box(g, 'WoodLight', 0, .786, -.02, .554, .108, .362).rotation.x = .136;
  openLedger(g, -.01, .849, -.045);
  box(g, 'WoodDark', -.416, .738, -.194, .091, 1.474, .087);
  beam(g, 'Wood', [-.612, 1.359, -.199], [-.203, 1.359, -.199], .057);
  fabric(g, 'Canvas', -.411, 1.098, -.164, .318, .514, 'SageCloth');
  medallion(g, 'Cloak', 0, .433, .142, .089, .022);
}

function windrow(g) {
  for (const [x, z, yaw] of [[-.39, -.171, -.28], [-.173, -.377, .14], [.103, -.379, .18], [.339, -.218, .35]]) {
    stone(g, 'Schist', x, .266, z, .227, .389, .157, yaw);
    stone(g, 'Quartz', x, .524, z - .006, .171, .077, .126, yaw);
  }
  disc(g, 'StoneDark', 0, .061, .137, .285, .122);
  disc(g, 'IronDark', 0, .189, .137, .225, .157);
  disc(g, 'Coal', 0, .271, .138, .16, .023);
  const ember = new T.Group();
  ember.userData.lightKind = 'fire';
  ember.position.set(0, .281, .137);
  ember.userData.disabled = true;
  ember.visible = false;
  for (const [x, z, h] of [[-.054, -.043, .148], [.038, .064, .174], [.084, -.035, .087]])
    part(ember, gem, x < 0 ? 'Flame' : 'Ember', x, h * .5, z, .079, h, .068).rotation.z = -.124;
  return { extra: [ember], lamp: ember, update(town) {
    const lit = passed(town, 'rimeward', 24);
    ember.visible = lit;
    ember.userData.disabled = !lit;
  } };
}

function ancestorCairn(g) {
  stone(g, 'StoneDark', -.041, .147, -.042, .423, .227, .283, .26);
  stone(g, 'Schist', .011, .334, -.038, .325, .224, .226, -.01);
  stone(g, 'Slate', -.026, .49, -.028, .253, .181, .178, .41);
  stone(g, 'Stone', .036, .612, -.041, .19, .134, .136, .55);
  stone(g, 'Quartz', .043, .714, -.037, .116, .077, .114, .62);
  for (const x of [-.393, .349]) stone(g, 'Stone', x, .105, .203, .174, .149, .15, x);
  disc(g, 'Bronze', .058, .072, .294, .12, .096);
  const token = new T.Group();
  part(token, gem, 'Visor', .057, .179, .297, .044, .118, .044).rotation.z = -.13;
  return { extra: [token], update: (town) => { token.visible = !passed(town, 'rimeward', 25); } };
}

function smeltGallery(g) {
  box(g, 'CaveStone', 0, .214, -.245, .966, .428, .245);
  box(g, 'Coal', 0, .271, -.116, .618, .489, .026);
  for (const x of [-.415, .415]) {
    box(g, 'Schist', x, .182, .033, .26, .364, .329);
    box(g, 'Stone', x, .407, -.063, .23, .181, .3);
  }
  box(g, 'Slate', 0, .543, -.142, 1.064, .151, .457);
  box(g, 'Rust', 0, .098, .164, .518, .042, .146);
  for (const [x, z] of [[-.253, .202], [.034, .161], [.219, .194]])
    stone(g, 'Copper', x, .12, z, .087, .038, .094, x * 2);
  const brace = new T.Group();
  box(brace, 'WoodDark', -.298, .26, .175, .085, .53, .098);
  box(brace, 'WoodDark', .298, .26, .175, .085, .53, .098);
  beam(brace, 'WoodLight', [-.302, .50, .177], [.298, .50, .177], .087);
  brace.rotation.z = .24;
  return { extra: [brace], update(town) {
    brace.rotation.z = passed(town, 'rimeward', 26) ? 0 : .24;
  } };
}

function frostSpire(g) {
  stone(g, 'Slate', -.22, .132, -.088, .417, .216, .281, .63);
  const fixtures = [[-.289, .72, -.09, .185, 1.242, 'Glass'], [-.479, .485, -.061, .109, .802, 'Schist'],
    [-.097, .535, -.197, .152, .928, 'Visor']];
  for (const [x, y, z, width, height, color] of fixtures) {
    part(g, gem, color, x, y, z, width, height, width * .73).rotation.z = x * .422;
    stone(g, 'Quartz', x - .002, y * .47, z + .046, width * .69, .081, .082, x);
  }
  box(g, 'Canvas', .31, .058, .207, .586, .046, .39);
  box(g, 'WoodDark', .311, .194, .172, .315, .266, .249);
  box(g, 'Brass', .31, .254, .303, .092, .063, .017);
  disc(g, 'Glass', .432, .438, .161, .069, .227);
  disc(g, 'Brass', .432, .559, .161, .056, .037);
}

function redstepCustoms(g) {
  trestle(g, .98, .464, .572);
  for (const [x, y, color] of [[-.351, .685, 'Clay'], [-.195, .659, 'Ochre']]) {
    disc(g, color, x, y, .053, .116, .139);
    disc(g, 'IronDark', x, y + .078, .053, .087, .018);
  }
  openLedger(g, .259, .632, .012);
  box(g, 'WoodDark', .405, .656, -.251, .089, 1.312, .105);
  fabric(g, 'Cinnabar', .405, 1.069, -.19, .345, .37, 'Sandstone');
  const lampX = .63, lampY = .94, lampZ = .08, lampSize = .49, armY = 1.17;
  beam(g, 'IronDark', [.42, armY, -.26], [lampX, armY, -.26], .029);
  beam(g, 'IronDark', [lampX, armY, -.26], [lampX, armY, lampZ], .029);
  beam(g, 'IronDark', [lampX, armY, lampZ], [lampX, lampY + .24 * lampSize, lampZ], .024);
  const lamp = lantern(g, lampX, lampY, lampZ, lampSize);
  return { lamp };
}

function waterClock(g) {
  box(g, 'SandstoneDeep', 0, .095, 0, .502, .19, .426);
  box(g, 'Sandstone', 0, .589, -.023, .375, .83, .315);
  box(g, 'SandstoneDeep', 0, 1.008, -.023, .46, .084, .377);
  medallion(g, 'StoneDark', 0, .66, .151, .156, .036);
  medallion(g, 'Brass', 0, .66, .181, .132, .047);
  medallion(g, 'Glass', 0, .66, .212, .111, .023);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    box(g, 'IronDark', .094 * Math.sin(a), .66 + .094 * Math.cos(a), .229, .012, .025, .016).rotation.z = -a;
  }
  const dial = new T.Group();
  dial.position.set(0, .66, .241);
  box(dial, 'IronDark', 0, .042, 0, .014, .11, .014);
  medallion(g, 'Gold', 0, .66, .256, .024, .014);
  dial.rotation.z = -.6;
  beam(g, 'Copper', [.135, .46, .142], [.135, .305, .142], .022);
  medallion(g, 'Verdigris', .136, .302, .179, .05, .039);
  return { extra: [dial], update(town) {
    dial.rotation.z = passed(town, 'saltward', 29) ? .34 : -.6;
  } };
}

function sunkenCistern(g) {
  disc(g, 'StoneDark', -.063, .032, -.01, .418, .065);
  disc(g, 'Water', -.063, .068, -.01, .338, .012);
  for (let i = 0; i < 8; i++) {
    if (i === 3) continue;
    const a = i * Math.PI / 4;
    const rock = box(g, i % 2 ? 'Sandstone' : 'SandstoneDeep', -.063 + .393 * Math.sin(a), .106 + (i % 3) * .014,
      -.01 + .393 * Math.cos(a), .318, .162, .137);
    rock.rotation.y = a;
  }
  stone(g, 'Sandstone', .425, .077, .267, .169, .124, .172, .4);
  beam(g, 'Rope', [.402, .06, .1], [.175, .078, .119], .024);
  const level = new T.Group();
  medallion(level, 'Brass', .255, .249, .263, .078, .027).rotation.x = .92;
  medallion(level, 'Glass', .253, .259, .275, .046, .014).rotation.x = .92;
  return { extra: [level], update(town) { level.visible = !passed(town, 'saltward', 30); } };
}

function waterCourt(g) {
  box(g, 'SandstoneDeep', 0, .041, -.074, 1.028, .082, .665);
  for (let i = 0; i < 7; i++)
    box(g, i % 2 ? 'ClothBlue' : 'Sandstone', -.428 + i * .143, .079, .233, .135, .027, .14);
  box(g, 'PlasterWarm', -.022, .386, -.114, .621, .62, .366);
  box(g, 'Sandstone', -.021, .696, -.113, .736, .095, .425);
  openLedger(g, -.05, .763, -.103);
  medallion(g, 'Verdigris', -.019, .437, .078, .092, .022);
  box(g, 'WoodDark', .459, .548, -.262, .076, 1.093, .076);
  fabric(g, 'ClothBlue', .434, .82, -.214, .258, .367, 'Sandstone');
  disc(g, 'Clay', .37, .215, .051, .105, .303);
  disc(g, 'Water', .37, .382, .051, .087, .026);
}

function vespergate(g) {
  const right = .42, left = -.42;
  box(g, 'Cobble', 0, .042, -.009, 1.293, .086, .696);
  for (const [i, x] of [[0, -.5], [1, -.25], [2, 0], [3, .25], [4, .5]]) {
    const witness = box(g, i % 2 ? 'Slate' : 'Schist', x, .087, .239 - .045 * Math.abs(i - 2), .202, .073, .185);
    witness.rotation.y = (i - 2) * .11;
  }
  box(g, 'Sandstone', 0, .264, -.095, .647, .412, .415);
  box(g, 'Stone', 0, .482, -.095, .742, .097, .447);
  openLedger(g, 0, .557, -.093);
  medallion(g, 'Brass', 0, .325, .122, .089, .02);
  for (const [x, color] of [[left, 'Plum'], [0, 'Cloak'], [right, 'Ochre']]) {
    box(g, 'WoodDark', x, .776, -.373, .071, 1.551, .065);
    disc(g, 'Brass', x, 1.574, -.374, .057, .061);
    beam(g, 'Wood', [x - .162, 1.444, -.367], [x + .16, 1.444, -.367], .059);
    fabric(g, color, x, 1.208, -.324, .264, .434, 'Linen');
  }
  const charter = new T.Group(), commons = new T.Group(), spring = new T.Group();
  box(charter, 'IronDark', 0, .593, -.087, .47, .14, .22);
  beam(charter, 'Brass', [-.206, .62, .031], [.206, .62, .031], .032);
  for (const x of [-.5, -.25, 0, .25, .5]) disc(commons, 'Brass', x, .145, .23, .06, .026);
  disc(spring, 'Slate', 0, .565, -.087, .18, .067);
  disc(spring, 'Water', 0, .608, -.087, .138, .016);
  for (const group of [charter, commons, spring]) group.visible = false;
  return { extra: [charter, commons, spring], update(town) {
    charter.visible = town.campaign.ending === 'iron-charter';
    commons.visible = town.campaign.ending === 'open-ledger';
    spring.visible = town.campaign.ending === 'still-water';
  } };
}

// Prop bounds leave the named site's interaction approach clear. The rail follows
// the deck edge and is lifted to the rebuilt deck by the Vale scene.
const landmarks = [
  [floodPost, .47, 1.79, [.66, 1.60, .55]],
  [watchRail, .56, 1.04, [1.12, .75, .38]],
  [springIntake, .58, 2.15, [1.15, 1.03, 1.20]],
  [crackedSluice, .63, 2.15, [1.24, .93, 1.08]],
  [quarryTally, .52, 2.23, [1.16, 1.12, .92]],
  [waterCouncil, .77, 1.06, [1.42, .92, 1.02]],
  [willowRoots, .63, 1.04, [1.13, .86, .87]],
  [roadsJunction, .53, 1.74, [1.21, 1.51, .51]],
  [underSpring, .55, .73, [1.05, .53, .80]],
  [grainWharf, .63, 2.18, [1.19, 1.03, 1.08]],
  [grainRamp, .78, .76, [1.58, .57, 1.11]],
  [brambleHearing, .69, 1.76, [1.32, 1.51, .68]],
  [windrow, .59, .88, [1.14, .67, 1.10]],
  [ancestorCairn, .56, 1.04, [1.12, .83, 1.04]],
  [smeltGallery, .63, .98, [1.23, .71, .83]],
  [frostSpire, .72, 1.62, [1.31, 1.48, 1.00]],
  [redstepCustoms, .74, 2.27, [1.47, 1.42, .95]],
  [waterClock, .43, 1.36, [.70, 1.13, .56]],
  [sunkenCistern, .55, .67, [1.13, .44, 1.07]],
  [waterCourt, .59, 1.39, [1.12, 1.17, .83]],
  [vespergate, .76, 2.28, [1.42, 1.67, .95]],
];

const cast = {
  14: ['campaign-edda', -.78, -.63, .28],
  15: ['campaign-ila', .74, -.61, -.25],
  16: ['campaign-darin', .56, -.60, -.30],
  21: ['campaign-sel', .72, -.63, -.22],
  28: ['campaign-joss', -.65, -.63, .24],
  32: ['campaign-oren', .88, -.59, -.21],
};

export function makeCampaignSite(id, models) {
  const spec = landmarks[id - 12];
  if (!spec) return null;
  const [build, radius, height, bounds] = spec;
  const object = new T.Group();
  const fixture = new T.Group();
  const { extra = [], lamp, update } = build(fixture) ?? {};
  const batches = [fixture, ...extra];
  object.add(...batches);
  const entry = cast[id];
  let actor;
  if (entry && models?.slots?.[entry[0]]) {
    const [key, x, z, yaw] = entry;
    actor = models.make(key, { animated: true });
    actor.position.set(x, 0, z);
    actor.rotation.y = yaw;
    object.add(actor);
  }
  return { object, batches, radius, height, bounds, lamp, update, actor, floor: id === 13 ? .71 : undefined };
}
