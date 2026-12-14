import * as T from 'three';
import { beam, box, lantern, material, part } from './models.js';
import { makeValeMarket } from './living-vale.js';

const root = () => new T.Group();
const grain = new T.IcosahedronGeometry(1, 1);
const wheelRim = new T.TorusGeometry(.31, .042, 5, 10);
const jobStatus = (town, key) => town.jobs.find(({ id }) => id === key)?.status;

function paper(board, x, y, width, height, stamp) {
  box(board, 'Linen', x, y, .112, width, height, .018);
  for (let row = 0; row < 3; row++) {
    box(board, 'WoodDark', x - width * .05, y + height * (.28 - row * .19), .126,
      width * (.69 - (row % 2) * .16), .012, .004);
  }
  box(board, stamp, x + width * .28, y - height * .32, .131, .07, .065, .012);
}

function noticeBoard() {
  const object = root(), board = root(), dispatch = root(), report = root();
  for (const x of [-.49, .49]) box(board, 'WoodDark', x, .80, 0, .105, 1.60, .14);
  for (let row = 0; row < 3; row++)
    box(board, 'Wood', 0, .97 + row * .21, .013, 1.2, .204, .17);
  beam(board, 'WoodDark', [-.69, 1.54, .01], [0, 1.72, .01], .105, .42);
  beam(board, 'WoodDark', [0, 1.72, .01], [.69, 1.54, .01], .105, .42);
  paper(board, -.28, 1.21, .33, .42, 'ClothRed');
  paper(board, .18, 1.05, .38, .28, 'Ochre');
  box(dispatch, 'Canvas', .34, 1.31, .126, .35, .17, .047);
  box(dispatch, 'ClothRed', .34, 1.29, .153, .067, .063, .015);
  paper(report, -.12, 1.18, .36, .44, 'ClothRed');
  report.position.z = .06;
  object.add(board, dispatch, report);
  dispatch.visible = report.visible = false;
  return {
    object, batches: [board, dispatch, report], radius: .72, height: 1.98, bounds: [1.47, 1.8, .5],
    update(town) {
      dispatch.visible = jobStatus(town, 'lost-dispatch') === 'complete';
      report.visible = jobStatus(town, 'westbank-justice') === 'active';
    },
  };
}

function dispatchSatchel() {
  const object = root(), debris = root(), bag = root();
  const board = box(debris, 'Driftwood', 0, .10, 0, .72, .15, .47);
  board.rotation.y = -.22;
  const caseBody = box(bag, 'Leather', 0, .32, 0, .45, .29, .21);
  caseBody.rotation.x = -.12;
  box(bag, 'WoodLight', 0, .405, 0, .42, .13, .22);
  for (const x of [-.1, .1]) box(bag, 'WoodDark', x, .32, .109, .031, .27, .014);
  box(bag, 'Bronze', 0, .33, .131, .076, .062, .026);
  beam(bag, 'WoodDark', [-.27, .22, -.09], [-.33, .45, .04], .023);
  beam(bag, 'WoodDark', [-.33, .45, .04], [-.22, .465, .04], .023);
  object.add(debris, bag);
  return {
    object, batches: [debris, bag], radius: .5, height: .77, bounds: [.9, .65, .7],
    update(town) {
      bag.visible = jobStatus(town, 'lost-dispatch') === 'available';
    },
  };
}

function markerLamp() {
  const object = root(), timber = root(), bundles = root();
  box(timber, 'Cobble', 0, .095, 0, .53, .19, .49);
  beam(timber, 'WoodDark', [0, .12, 0], [0, 2.15, 0], .14);
  beam(timber, 'Wood', [0, 1.98, 0], [0, 1.98, .49], .108);
  beam(timber, 'WoodLight', [0, 1.61, 0], [0, 1.96, .41], .08);
  for (const x of [-.13, .14]) {
    for (let stalk = 0; stalk < 4; stalk++)
      beam(bundles, 'Reed', [x + stalk * .024, .09, .29], [x + stalk * .016, .13, .64], .024);
    box(bundles, 'Rope', x + .04, .12, .47, .115, .053, .038);
  }
  object.add(timber, bundles);
  const lamp = lantern(object, 0, 1.71, .47, .94);
  const litGlass = lamp.children[0];
  const darkGlass = litGlass.clone();
  darkGlass.material = material('Slate');
  lamp.add(darkGlass);
  function setLit(isLit) {
    lamp.userData.disabled = !isLit;
    litGlass.visible = isLit;
    darkGlass.visible = !isLit;
  }
  setLit(false);
  return {
    object, lamp, batches: [timber, bundles], radius: .58, height: 2.45, bounds: [.86, 2.26, .84],
    update(town) {
      const lit = jobStatus(town, 'landing-marker') === 'complete';
      setLit(lit);
      bundles.visible = !lit;
    },
  };
}

function waystationCradle() {
  const object = root();
  for (const x of [-.43, .43]) box(object, 'WoodDark', x, .42, .02, .105, .84, .29);
  box(object, 'WoodLight', 0, .84, .015, 1.15, .1, .49);
  box(object, 'Wood', -.29, 1.015, .015, .36, .25, .33);
  box(object, 'Rope', -.3, 1.014, .187, .298, .032, .028);
  box(object, 'WoodDark', .42, .92, -.11, .091, 1.71, .12);
  box(object, 'Wood', .17, 1.47, -.105, .56, .27, .14);
  box(object, 'Linen', .15, 1.48, -.028, .37, .16, .02);
  box(object, 'ClothBlue', .15, 1.48, -.013, .28, .04, .008);
  return { object, batches: [object], radius: .64, height: 1.99, bounds: [1.2, 1.8, .64] };
}

function wagonWheel() {
  const wheel = root();
  part(wheel, wheelRim, 'WoodDark', 0, 0, 0);
  const center = new T.CylinderGeometry(.075, .075, .13, 6);
  center.rotateX(Math.PI / 2);
  part(wheel, center, 'Iron', 0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 4;
    const x = .29 * Math.cos(angle), y = .29 * Math.sin(angle);
    beam(wheel, 'WoodLight', [-x, -y, 0], [x, y, 0], .044);
  }
  return wheel;
}

function whetstoneStand() {
  // Gothic 3–inspired sandstone whetstone wheel on an oak trestle with water trough (burst B10).
  const stand = root();
  for (const x of [-.24, .24]) {
    for (const z of [-.14, .14])
      beam(stand, 'WoodDark', [x, 0, z], [x * .82, .56, z * .82], .052);
    beam(stand, 'Wood', [x * .88, .22, -.14], [x * .88, .22, .14], .042);
  }
  box(stand, 'Wood', 0, .54, 0, .58, .065, .28);
  // Water-cooling trough beneath the wheel.
  box(stand, 'WoodDark', 0, .46, 0, .42, .12, .19);
  const wheel = new T.CylinderGeometry(.22, .22, .085, 14);
  wheel.rotateX(Math.PI / 2);
  part(stand, wheel, 'Sandstone', 0, .60, 0);
  const axle = new T.CylinderGeometry(.024, .024, .34, 6);
  axle.rotateX(Math.PI / 2);
  part(stand, axle, 'IronDark', 0, .60, 0);
  // Iron hand-crank on the +Z cheek.
  box(stand, 'Iron', 0, .65, .175, .028, .12, .024);
  box(stand, 'WoodLight', 0, .70, .215, .026, .026, .08);
  return stand;
}

function grainWagon() {
  const object = root(), bed = root(), chocks = root(), yardTools = root();
  box(bed, 'WoodDark', -.08, .38, 0, .18, .17, 1.22);
  for (let row = 0; row < 4; row++)
    box(bed, 'WoodLight', 0, .52, -.33 + row * .22, 1.64, .12, .2);
  for (const z of [-.46, .46]) {
    box(bed, 'Wood', 0, .70, z, 1.64, .24, .08);
    beam(bed, 'WoodDark', [-.69, .41, z], [-.69, .84, z], .078);
    beam(bed, 'WoodDark', [.68, .41, z], [.68, .84, z], .078);
    beam(bed, 'WoodDark', [.54, .48, z * .61], [1.42, .54, z * .83], .073);
  }
  for (const [x, z, hue] of [[-.45, .1, 'Canvas'], [0, -.13, 'Wheat'], [.38, .12, 'Linen']]) {
    part(bed, grain, hue, x, .74, z, .235, .19, .25).rotation.y = x * 2;
    box(bed, 'Rope', x, .92, z, .052, .022, .064);
  }
  const left = wagonWheel(), right = wagonWheel();
  left.position.set(-.08, .34, -.6);
  right.position.set(-.27, .305, .64);
  right.rotation.z = -.33;
  right.rotation.x = .23;
  for (const side of [-1, 1])
    part(chocks, grain, 'Schist', -.36, .086, side * .6, .14, .104, .112);
  chocks.visible = false;
  const whetstone = whetstoneStand();
  whetstone.position.set(-.86, 0, -.68);
  whetstone.rotation.y = .38;
  yardTools.add(whetstone);
  yardTools.visible = false;
  object.add(bed, left, right, chocks, yardTools);
  return {
    object, batches: [bed, left, right, chocks, yardTools], radius: 1.12, height: 1.38, bounds: [2.34, 1.04, 1.56],
    update(town) {
      const fixed = jobStatus(town, 'stalled-wagon') === 'complete';
      right.position.set(fixed ? -.08 : -.27, fixed ? .34 : .305, fixed ? .6 : .64);
      right.rotation.set(fixed ? 0 : .23, 0, fixed ? 0 : -.33);
      chocks.visible = fixed;
      yardTools.visible = fixed;
    },
  };
}

function threefoldShrine() {
  const object = root(), stone = root(), offerings = root();
  const ledge = .20;
  // Weathered flagstone apron gives the relocated shrine its own quiet wayside nook.
  for (const [x, z, w, d, tone, yaw] of [
    [-.48, .58, .52, .38, 'Cobble', .08], [.02, .64, .56, .40, 'Schist', -.05],
    [.50, .56, .46, .34, 'Cobble', -.14], [-.72, .16, .34, .42, 'Stone', .12],
    [.72, .14, .34, .40, 'Stone', -.10],
  ]) {
    const slab = box(stone, tone, x, .024, z, w, .048, d);
    slab.rotation.y = yaw;
  }
  box(stone, 'Schist', 0, ledge / 2, .04, 1.49, ledge, .88);
  box(stone, 'Stone', 0, .34, -.17, 1.22, .31, .62);
  for (const [x, height] of [[-.42, .69], [0, .98], [.42, .80]]) {
    box(stone, 'Schist', x, .49 + height / 2, -.17, .26, height, .31).rotation.z = x * -.12;
    box(stone, 'Stone', x, .51 + height, -.17, .30, .1, .36);
  }
  beam(stone, 'Bronze', [-.52, .91, 0], [-.32, .91, 0], .025, .027);
  beam(stone, 'Bronze', [-.52, .84, 0], [-.32, .84, 0], .025, .027);
  beam(stone, 'Copper', [-.09, 1.24, 0], [0, 1.39, 0], .035, .025);
  beam(stone, 'Copper', [0, 1.39, 0], [.09, 1.24, 0], .035, .025);
  box(stone, 'Bronze', .42, 1.04, 0, .12, .12, .022).rotation.z = Math.PI / 4;
  for (const [x, z, size] of [[-.44, .22, .13], [-.32, .26, .08], [.36, .22, .14]]) {
    part(offerings, grain, 'Driftwood', x, ledge + size * .45, z, size, size * .45, size * .8);
  }
  const lampZ = .30, lampY = .74, lampSize = .55;
  const armY = lampY + .25 * lampSize + .08;
  box(stone, 'IronDark', 0, armY, -.012, .09, .17, .04);
  beam(stone, 'IronDark', [0, armY, -.015], [0, armY, lampZ], .034);
  beam(stone, 'IronDark', [0, armY, lampZ], [0, lampY + .24 * lampSize, lampZ], .023);
  const light = lantern(object, 0, lampY, lampZ, lampSize);
  object.add(stone, offerings);
  return { object, lamp: light, batches: [stone, offerings], radius: .78, height: 1.65, bounds: [1.55, 1.56, .92] };
}

const townSites = { 7: noticeBoard, 8: dispatchSatchel, 9: markerLamp, 10: waystationCradle, 11: grainWagon, 33: threefoldShrine, 34: makeValeMarket };

export function makeTownSite(id) {
  return townSites[id]?.();
}

export function makeTownDressing(slot) {
  if (slot === 'relief-canopy') {
    const shelter = root();
    for (const x of [-.9, .9]) {
      beam(shelter, 'WoodDark', [x, 0, -.56], [x, 1.65, -.56], .13);
      beam(shelter, 'Wood', [x, 0, .56], [x, 1.85, .56], .11);
      beam(shelter, 'WoodLight', [x, 1.66, -.7], [x, 1.86, .7], .095);
    }
    beam(shelter, 'WoodDark', [-1.05, 1.84, .55], [1.05, 1.84, .55], .095);
    const canvas = box(shelter, 'Canvas', 0, 1.78, -.015, 2.14, .075, 1.44);
    canvas.rotation.x = -.14;
    const hem = box(shelter, 'ClothRed', 0, 1.81, .67, 2.14, .18, .04);
    hem.rotation.x = -.14;
    for (const x of [-.56, .05, .62]) {
      const sack = part(shelter, grain, x === .05 ? 'Linen' : 'Wheat', x, .30, -.28, .3, .32, .28);
      sack.rotation.y = x;
      box(shelter, 'Rope', x, .59, -.28, .05, .055, .05);
    }
    return shelter;
  }
  if (slot === 'shoring-rack') {
    const rack = root();
    for (const x of [-.68, .68]) {
      box(rack, 'WoodDark', x, .26, -.21, .12, .52, .12);
      box(rack, 'WoodDark', x, .13, .21, .12, .26, .12);
      beam(rack, 'Wood', [x, .2, .27], [x, .2, -.27], .12);
    }
    for (let j = 0; j < 4; j++)
      box(rack, j % 2 ? 'WoodLight' : 'Driftwood', .024 * j, .24 + j * .069, -.1, 1.65, .063, .36);
    return rack;
  }
  if (slot === 'common-oven') {
    const oven = root();
    const flameGeo = new T.CylinderGeometry(0, 1, 1, 5);
    // Stone hearth base + domed cobble bread oven facing +X toward Merrit.
    box(oven, 'Schist', 0, .27, 0, .96, .54, .92);
    box(oven, 'Stone', .04, .56, 0, 1.04, .09, .98);
    part(oven, grain, 'PlasterWarm', -.04, .88, 0, .48, .38, .46);
    part(oven, grain, 'Cobble', -.06, .76, 0, .50, .22, .48);
    // Dark recessed iron firebox arch facing +X.
    box(oven, 'IronDark', .44, .76, 0, .14, .34, .40);
    box(oven, 'Coal', .39, .69, 0, .20, .18, .28);
    // Separate live-lit fire group toggled off when oven fuel runs dry.
    const fire = root();
    fire.position.set(.44, .68, 0);
    fire.userData.lightKind = 'fire';
    fire.userData.ovenFire = true;
    for (const [z, h, hue] of [[-.05, .17, 'Flame'], [.04, .14, 'Ember'], [0, .11, 'GlowAmber']]) {
      const tongue = part(fire, flameGeo, hue, .02, h * .45, z, .055, h, .055);
      tongue.userData.tervainPart = false;
    }
    oven.add(fire);
    // Brick chimney stack + gentle smoke origin.
    box(oven, 'StoneDark', -.24, 1.38, -.08, .26, .82, .26);
    box(oven, 'Cobble', -.24, 1.80, -.08, .32, .08, .32);
    oven.userData.smokeOrigin = [-.24, 1.88, -.08];
    oven.userData.ovenFireGroup = fire;
    // Stacked firewood cord on the south side + flour sack & wooden baker's peel.
    for (let i = 0; i < 4; i++)
      beam(oven, i % 2 ? 'Bark' : 'Wood', [-.18, .10 + (i > 1 ? .11 : 0), .56 + (i % 2) * .11], [.28, .10 + (i > 1 ? .11 : 0), .56 + (i % 2) * .11], .075);
    part(oven, grain, 'Canvas', .22, .20, -.56, .18, .22, .17).rotation.y = .4;
    box(oven, 'Rope', .22, .38, -.56, .05, .04, .05);
    beam(oven, 'WoodLight', [.54, .06, .34], [.40, 1.18, .40], .032);
    box(oven, 'Wood', .38, 1.24, .41, .16, .22, .03);
    return oven;
  }
  if (slot === 'weaver-loom') {
    const loom = root();
    // Standing oak A-frame loom facing +X toward Siva.
    for (const z of [-.48, .48]) {
      beam(loom, 'WoodDark', [-.22, 0, z], [.08, 1.62, z], .082);
      beam(loom, 'Wood', [.24, 0, z], [.08, 1.62, z], .072);
      box(loom, 'WoodDark', .02, .06, z, .62, .10, .10);
    }
    beam(loom, 'WoodLight', [.08, 1.54, -.54], [.08, 1.54, .54], .078);
    beam(loom, 'Wood', [.06, .42, -.50], [.06, .42, .50], .064);
    beam(loom, 'WoodLight', [.11, .92, -.49], [.11, .92, .49], .048);
    // Vertical taut linen warp threads + woven crimson-and-ochre cloth panel.
    for (let i = 0; i < 7; i++) {
      const z = -.36 + i * .12;
      beam(loom, 'Linen', [.07, .44, z], [.08, 1.52, z], .014);
    }
    box(loom, 'ClothRed', .09, .76, 0, .032, .56, .76);
    box(loom, 'Ochre', .105, .64, 0, .016, .07, .76);
    box(loom, 'Linen', .105, .92, 0, .016, .05, .76);
    // Basket of dyed yarn spools beside the loom foot.
    box(loom, 'Driftwood', .30, .14, .42, .28, .26, .26);
    for (const [dx, dz, hue] of [[-.05, -.04, 'ClothRed'], [.06, .03, 'ClothBlue'], [0, .05, 'Ochre']])
      part(loom, grain, hue, .30 + dx, .29, .42 + dz, .07, .07, .07);
    return loom;
  }
  if (slot === 'herb-garden') {
    const garden = root();
    // Timber-bordered raised herb bed with rich soil & fresh green tufts.
    for (const [x, z, w, d] of [[0, .18, 1.18, .66], [-.06, -.36, .92, .36]]) {
      box(garden, 'WoodDark', x, .11, z, w, .22, d);
      box(garden, 'Soil', x, .18, z, w - .12, .11, d - .12);
    }
    for (const [x, z, hue, s] of [
      [-.38, .18, 'Herb', .12], [-.16, .26, 'Moss', .11], [.06, .14, 'LeafShade', .13],
      [.28, .24, 'Herb', .11], [.42, .12, 'Moss', .10], [-.24, -.34, 'LeafShade', .11],
      [.04, -.36, 'Herb', .12], [.22, -.32, 'Moss', .10],
    ]) {
      part(garden, grain, hue, x, .29, z, s, s * .85, s).rotation.y = x * 4;
    }
    for (const [x, z, hue] of [[-.28, .28, 'FlowerYellow'], [.16, .22, 'FlowerViolet'], [-.12, -.34, 'FlowerYellow']])
      part(garden, grain, hue, x, .36, z, .05, .04, .05);
    // Wooden A-frame herb drying rack + terracotta watering crock + lantern.
    for (const x of [-.44, .44]) box(garden, 'Wood', x, .54, -.52, .07, 1.08, .07);
    beam(garden, 'WoodLight', [-.50, 1.02, -.52], [.50, 1.02, -.52], .055);
    for (let i = 0; i < 4; i++) {
      const hx = -.30 + i * .20;
      beam(garden, 'Rope', [hx, 1.0, -.52], [hx, .84, -.52], .014);
      part(garden, grain, i % 2 ? 'Herb' : 'LeafShade', hx, .76, -.52, .07, .12, .06);
    }
    part(garden, grain, 'Clay', .56, .16, .26, .13, .17, .13);
    lantern(garden, .46, .88, -.46, .44);
    return garden;
  }
  if (slot === 'camp-hearth') {
    const camp = root();
    const flameGeo = new T.CylinderGeometry(0, 1, 1, 5);
    // Stone-ringed carters' hearth fire with crossed logs & warm practical light.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      part(camp, grain, i % 2 ? 'Cobble' : 'Schist', Math.cos(a) * .33, .08, Math.sin(a) * .33, .13, .09, .12).rotation.y = a;
    }
    box(camp, 'Coal', 0, .04, 0, .44, .06, .44);
    beam(camp, 'Driftwood', [-.24, .08, -.10], [.22, .14, .12], .065);
    beam(camp, 'WoodDark', [-.18, .12, .16], [.22, .08, -.16], .062);
    const fire = root();
    fire.position.set(0, .10, 0);
    fire.userData.lightKind = 'fire';
    for (const [dx, dz, h, hue] of [[-.05, -.02, .26, 'Flame'], [.05, .04, .22, 'Ember'], [0, -.04, .18, 'GlowAmber']]) {
      const tongue = part(fire, flameGeo, hue, dx, h * .45, dz, .065, h, .065);
      tongue.userData.tervainPart = false;
    }
    camp.add(fire);
    // Suspended cast-iron tripod street cauldron over the live coals (Gothic 3 Cape Dun study burst B03).
    for (let leg = 0; leg < 3; leg++) {
      const a = .35 + (leg / 3) * Math.PI * 2;
      beam(camp, 'IronDark', [Math.cos(a) * .37, .04, Math.sin(a) * .37], [0, .86, 0], .026);
    }
    beam(camp, 'Iron', [0, .84, 0], [0, .54, 0], .016);
    part(camp, grain, 'IronDark', 0, .43, 0, .17, .14, .17);
    const potRim = new T.TorusGeometry(.145, .018, 5, 10);
    potRim.rotateX(Math.PI / 2);
    part(camp, potRim, 'Iron', 0, .51, 0);
    const broth = new T.CylinderGeometry(.13, .13, .02, 10);
    part(camp, broth, 'Ochre', 0, .50, 0);
    // Split-log seat on the east side + woven wool-and-linen shelter mat on the west side for Ruth.
    beam(camp, 'Bark', [.46, .14, -.28], [.52, .14, .30], .13);
    box(camp, 'WoodLight', .49, .21, .01, .16, .05, .54).rotation.y = -.11;
    const mat = box(camp, 'SageCloth', -.48, .032, .14, .44, .05, .74);
    mat.rotation.y = .22;
    const pillow = box(camp, 'Linen', -.53, .075, -.12, .32, .065, .20);
    pillow.rotation.y = .22;
    return camp;
  }
  return null;
}
