import * as T from 'three';
import { beam, box, lantern, part } from './models.js';
import { paintGeometry, pigment } from './art.js';

const lowPoly = new T.IcosahedronGeometry(1, 0);
const splitRoll = new T.CylinderGeometry(.5, .5, 1, 7);
const contactShadowGeo = new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
const contactShadowMat = new T.MeshBasicMaterial({
  color: pigment('LeafPine'),
  opacity: .22,
  transparent: true,
  depthWrite: false,
});
const roleModels = {
  trader: 'reeve', hunter: 'campaign-oren', baker: 'campaign-ila', pilgrim: 'campaign-joss',
  guard: 'guard', child: 'campaign-ila', herbalist: 'campaign-edda', wayfarer: 'campaign-sel',
  hawker: 'campaign-joss', weaver: 'campaign-oren', landlord: 'campaign-darin',
  priest: 'campaign-edda', freighter: 'campaign-oren', runner: 'campaign-sel', prowler: 'traveler', bandit: 'campaign-darin', doomsayer: 'campaign-edda',
};
// Half-width of the body at shoulder height, and metres per second covered by the
// planted foot in one unscaled Walk cycle. Hand-held gear can extend beyond the body.
const gaitByModel = {
  guard: [.48, 2.26], traveler: [.40, 1.90], reeve: [.31, 1.90],
  'campaign-edda': [.32, 1.92], 'campaign-ila': [.38, 1.95], 'campaign-oren': [.37, 1.99],
  'campaign-joss': [.35, 1.92], 'campaign-sel': [.36, 1.96], 'campaign-darin': [.42, 1.65],
};
const counterY = .74;
const trayY = counterY + .034;
const wareDisplays = {
  bread: { x: -.38, z: .18, scale: .57 }, rabbit: { x: .38, z: .18, scale: .34 },
  herbs: { x: -.48, z: -.25, scale: .58 }, cloth: { x: .48, z: -.25, scale: .51 },
  stone: { x: 0, z: -.25, scale: .57, spacing: .115, trayWidth: .30 },
};
const commonLoaf = { x: 0, z: .32 };
const transferSeconds = .62;

const paintedParts = new Map();
function paintLivingParts(group) {
  group.traverse(mesh => {
    if (!mesh.isMesh || mesh.geometry.hasAttribute('color')) return;
    const swatch = mesh.material.userData.swatch;
    const key = mesh.geometry.uuid + ':' + swatch;
    if (!paintedParts.has(key)) {
      const geometry = mesh.geometry.clone();
      paintGeometry(geometry, swatch);
      paintedParts.set(key, geometry);
    }
    mesh.geometry = paintedParts.get(key);
  });
}

function ware(kind) {
  const object = new T.Group();
  if (kind === 'rabbit') {
    for (const x of [-.095, .10]) {
      part(object, lowPoly, 'Leather', x, 0, 0, .11, .10, .23).rotation.x = .18;
      part(object, lowPoly, 'WoodLight', x, .02, .18, .07, .075, .08);
      for (const dx of [-.024, .024]) box(object, 'Leather', x + dx, .07, .25, .023, .035, .10);
    }
    beam(object, 'Rope', [-.16, .05, -.15], [.16, .05, -.15], .023, .023);
  } else if (kind === 'bread') {
    part(object, lowPoly, 'Ochre', 0, .015, 0, .18, .105, .135);
    for (const x of [-.053, .04]) beam(object, 'Wheat', [x, .098, -.046], [x + .033, .098, .046], .013, .012);
  } else if (kind === 'herbs') {
    for (const x of [-.055, 0, .051]) {
      beam(object, 'LeafShade', [0, -.03, .035], [x, .10, -.115], .021, .024);
      part(object, lowPoly, 'Moss', x, .08, -.06, .047, .023, .085);
    }
    beam(object, 'Rope', [-.055, .012, .03], [.055, .012, .03], .019, .022);
  } else if (kind === 'grain') {
    part(object, lowPoly, 'Canvas', 0, 0, 0, .18, .21, .14);
    beam(object, 'Rope', [-.075, .17, 0], [.075, .17, 0], .024, .024);
  } else if (kind === 'stone') {
    part(object, lowPoly, 'Slate', 0, .055, 0, .15, .11, .13).rotation.y = .39;
    part(object, lowPoly, 'Cobble', -.043, .14, .016, .084, .06, .07).rotation.z = -.12;
  } else if (kind === 'cloth') {
    part(object, splitRoll, 'ClothRed', 0, .02, 0, .145, .33, .145).rotation.z = Math.PI / 2;
    part(object, splitRoll, 'Linen', 0, .02, 0, .16, .032, .16).rotation.z = Math.PI / 2;
  }
  paintLivingParts(object);
  return object;
}

export function makeBreadLoaf() { return ware('bread'); }

export function makeValeMarket() {
  const object = new T.Group(), timber = new T.Group(), canopy = new T.Group(), tables = new T.Group();
  const back = { y: 2.33, z: -.70 }, front = { y: 1.94, z: .59 };
  const canopyHeight = z => T.MathUtils.lerp(back.y, front.y, (z - back.z) / (front.z - back.z));
  for (const x of [-.79, .79]) {
    for (const z of [-.52, .38]) {
      beam(timber, 'WoodDark', [x, .05, z], [x, canopyHeight(z) - .055, z], .095);
      box(timber, 'Cobble', x, .035, z, .17, .07, .17);
    }
    beam(timber, 'Wood', [x, back.y - .035, back.z], [x, front.y - .035, front.z], .075);
  }
  for (const z of [-.52, .38])
    beam(timber, 'Wood', [-.83, canopyHeight(z) - .065, z], [.83, canopyHeight(z) - .065, z], .055);
  const canopyLength = Math.hypot(back.y - front.y, front.z - back.z);
  const canopyPitch = Math.atan2(back.y - front.y, front.z - back.z);
  for (let strip = 0; strip < 5; strip++) {
    box(canopy, strip % 2 ? 'Canvas' : 'ClothRed', (strip - 2) * .39, (back.y + front.y) / 2,
      (back.z + front.z) / 2, .39, .027, canopyLength).rotation.x = canopyPitch;
  }
  box(tables, 'Wood', 0, counterY - .055, -.035, 1.52, .11, .86);
  for (const x of [-.58, .58]) {
    box(tables, 'WoodDark', x, .315, -.035, .10, .63, .58);
    box(tables, 'Driftwood', x * .67, .145, -.18, .28, .29, .29);
  }
  const shelf = new Map();
  for (const [kind, { x, z, scale, spacing = .19, trayWidth = .62 }] of Object.entries(wareDisplays)) {
    box(tables, 'WoodLight', x, counterY + .017, z, trayWidth, .034, .40);
    const items = Array.from({ length: 6 }, (_, index) => {
      const item = ware(kind);
      item.scale.setScalar(scale);
      item.rotation.y = Math.PI + (index % 2 ? -.10 : .10);
      const base = new T.Box3().setFromObject(item).min.y;
      item.position.set(x + (index % 3 - 1) * spacing, trayY - base, z + (index < 3 ? .095 : -.095));
      item.visible = false;
      object.add(item);
      return item;
    });
    shelf.set(kind, items);
  }
  // A loaf put aside by the baker remains at the front of the counter for Ruth to collect.
  const reservedLoaf = ware('bread');
  reservedLoaf.scale.setScalar(.46);
  reservedLoaf.rotation.y = Math.PI / 2;
  box(tables, 'Linen', commonLoaf.x, counterY + .017, commonLoaf.z, .125, .034, .14);
  reservedLoaf.position.set(commonLoaf.x, trayY - new T.Box3().setFromObject(reservedLoaf).min.y, commonLoaf.z);
  reservedLoaf.visible = false;
  object.add(reservedLoaf);
  // The fixture hangs in front of the corner post, with a short timber bracket under the canopy.
  beam(timber, 'WoodDark', [.79, 1.73, .38], [.79, 1.73, .61], .061);
  beam(timber, 'IronDark', [.79, 1.73, .61], [.79, 1.58, .61], .024);
  const light = lantern(object, .79, 1.48, .61, .50);
  object.add(timber, canopy, tables);
  let drawnGoods, drawnReserved, drawnTransfers;
  return {
    object, lamp: light, batches: [timber, canopy, tables], radius: 1.07, bounds: [1.96, 2.35, 1.38],
    setStock(goods, commonLoafReserved, transfers = []) {
      if (goods === drawnGoods && commonLoafReserved === drawnReserved && transfers.length === drawnTransfers) return;
      drawnGoods = goods;
      drawnReserved = commonLoafReserved;
      drawnTransfers = transfers.length;
      for (const { id, stock } of goods) {
        const incoming = transfers.reduce((total, transfer) =>
          total + (transfer.good === id ? transfer.deliveryQuantity : 0), 0);
        shelf.get(id)?.forEach((item, index) => { item.visible = index < stock - incoming; });
      }
      reservedLoaf.visible = !!commonLoafReserved;
    },
  };
}

const defaultColor = new T.Color(0xffffff);
const colorByOrigin = {
  orc: new T.Color('#b7cf9f'), goblin: new T.Color('#d4cf9f'),
  elf: new T.Color('#d3dcee'), gnome: new T.Color('#efd5ba'),
};

function personScale(actor, rig) {
  const identity = actor.people.toLowerCase();
  if (actor.id === 'child') rig.scale.multiplyScalar(.68);
  else if (identity.includes('gnome')) rig.scale.multiplyScalar(.77);
  else if (identity.includes('goblin')) rig.scale.multiplyScalar(.84);
  else if (identity.includes('orc')) rig.scale.multiply(new T.Vector3(1.14, 1.08, 1.12));
  else if (identity.includes('elf')) rig.scale.multiply(new T.Vector3(.92, 1.06, .94));
  return Object.entries(colorByOrigin).find(([people]) => identity.includes(people))?.[1] ?? defaultColor;
}

function cargoCount(group, count) {
  group.scale.setScalar(.66 + .065 * Math.max(0, Math.min(4, count) - 1));
}

function carryAnchor(entry, target) {
  if (!entry.hand) return target.copy(entry.cargo.position);
  entry.group.worldToLocal(entry.hand.localToWorld(target.set(0, .085, 0)));
  target.x += Math.sign(target.x) * .045;
  target.z += .052;
  return target;
}

function customerAnchor(person, player, target) {
  if (person) return person.group.localToWorld(carryAnchor(person, target));
  return target.set(
    player.x + Math.sin(player.facing) * .27,
    player.ground + .92,
    player.z + Math.cos(player.facing) * .27,
  );
}

// Handcrafted Vale-palette silhouettes so each resident reads at a glance across Westbank.
function addRoleAccessory(actorId, rig) {
  const prop = new T.Group();
  let nightLantern = null;
  switch (actorId) {
    case 'trader':
      // Warm merchant shoulder shawl + brass belt scale pouch.
      box(prop, 'Ochre', 0, 1.24, -.02, .42, .11, .28);
      box(prop, 'ClothRed', 0, 1.18, .12, .30, .06, .04);
      box(prop, 'Brass', .19, .86, .09, .09, .11, .08);
      break;
    case 'baker':
      // Flour-dusted cream linen baker's apron + soft baker cap.
      box(prop, 'Linen', 0, .74, .14, .30, .52, .05);
      box(prop, 'Rope', 0, .99, .02, .34, .035, .26);
      part(prop, lowPoly, 'Canvas', 0, 1.66, -.02, .16, .10, .16);
      break;
    case 'hunter':
      // Woodland quiver slung across the back with fletched shafts.
      beam(prop, 'Leather', [-.10, .86, -.16], [.14, 1.32, -.16], .085, .065);
      for (const dx of [.09, .14, .18])
        beam(prop, 'Linen', [dx - .04, 1.26, -.16], [dx + .02, 1.41, -.16], .018, .018);
      break;
    case 'herbalist':
      // Woven herb satchel + sprig of green river leaves at the crown.
      box(prop, 'Leather', -.21, .84, .04, .10, .20, .18);
      part(prop, lowPoly, 'Moss', -.21, .95, .04, .08, .06, .08);
      for (const side of [-1, 1])
        part(prop, lowPoly, 'Herb', side * .12, 1.56, .06, .055, .04, .07);
      break;
    case 'guard': {
      // Iron watchman's lantern carried at the off-hand; warms at dusk and night.
      const held = lantern(prop, -.34, .92, .18, .52);
      nightLantern = held;
      break;
    }
    case 'priest': {
      // Threefold bronze medallion at the chest + dusk prayer lantern.
      box(prop, 'Bronze', 0, 1.14, .15, .10, .10, .024).rotation.z = Math.PI / 4;
      const taper = lantern(prop, -.29, .92, .16, .42);
      nightLantern = taper;
      break;
    }
    case 'pilgrim':
      // Tall carved pilgrim staff with brass ferrule.
      beam(prop, 'Wood', [-.31, .02, .14], [-.31, 1.62, .14], .042, .042);
      box(prop, 'Brass', -.31, 1.50, .14, .062, .08, .062);
      break;
    case 'runner':
      // Wax-sealed leather courier dispatch cylinder slung across the hip.
      beam(prop, 'Leather', [-.22, .80, -.04], [.14, 1.12, -.14], .055, .055);
      box(prop, 'ClothRed', -.19, .83, -.01, .06, .06, .04);
      break;
    case 'weaver':
      // Crimson-dyed yarn bundle + carved wooden shuttle at the waist.
      part(prop, splitRoll, 'ClothRed', .22, .86, .05, .10, .22, .10).rotation.x = Math.PI / 2;
      box(prop, 'WoodLight', -.20, .86, .08, .05, .19, .04);
      break;
    case 'landlord':
      // Bound oak-and-brass lease ledger tucked under the left arm.
      box(prop, 'WoodDark', -.24, .96, .08, .07, .26, .20);
      box(prop, 'Brass', -.27, .96, .08, .016, .06, .05);
      break;
    case 'hawker':
      // Bright cinnabar peddler's feather + bulging travel pack.
      beam(prop, 'Cinnabar', [.10, 1.62, .02], [.22, 1.84, -.04], .026, .048);
      part(prop, lowPoly, 'Canvas', 0, 1.04, -.20, .18, .22, .13);
      break;
    case 'doomsayer':
      // Driftwood bell-staff with weathered bronze chime.
      beam(prop, 'Driftwood', [.30, .02, .12], [.30, 1.56, .12], .04, .04);
      box(prop, 'Bronze', .30, 1.45, .18, .075, .09, .075);
      break;
    case 'wayfarer':
      // Woven rush mending basket slung at the hip.
      part(prop, splitRoll, 'Wheat', -.23, .82, .05, .16, .17, .16);
      beam(prop, 'Rope', [-.23, .91, -.04], [-.23, .91, .14], .02, .02);
      break;
    case 'child':
      // Small wooden hearth broom carried across the shoulder.
      beam(prop, 'WoodLight', [.18, .55, -.14], [.28, 1.38, -.10], .026, .026);
      box(prop, 'Reed', .29, 1.41, -.10, .14, .18, .08);
      break;
    case 'prowler':
      // Dark upturned collar & slung sack.
      box(prop, 'Slate', 0, 1.29, -.03, .36, .11, .28);
      part(prop, lowPoly, 'WoodDark', -.18, .88, -.12, .11, .15, .11);
      break;
    case 'bandit':
      // Road brigand's cinnabar shoulder scarf & belt dagger.
      box(prop, 'Cinnabar', 0, 1.24, .03, .42, .09, .29);
      box(prop, 'IronDark', .22, .82, .08, .04, .22, .04);
      break;
    default:
      return null;
  }
  rig.add(prop);
  return nightLantern;
}

const crowdGap = .075;
const playerRadius = .40;
const sightRadius = 19;
const crowdBuffer = 4;
const steeringAngles = [0, .42, -.42, .88, -.88, 1.35, -1.35, 1.85, -1.85];
const escapeAngles = [0, .48, -.48, .96, -.96, 1.48, -1.48, 2.05, -2.05, Math.PI];

// Test the whole stride. A person already overlapping at a doorway can step out,
// but cannot push further through the other body.
function clearsPeople(entry, bodies, dx, dz) {
  const pos = entry.position;
  const lengthSq = dx * dx + dz * dz;
  if (lengthSq < 1e-12) return true;
  for (const body of bodies) {
    if (entry === body) continue;
    const x = body.position.x - pos.x, z = body.position.z - pos.z;
    const gap = entry.radius + body.radius + crowdGap;
    const startSq = x * x + z * z;
    const projection = x * dx + z * dz;
    if (projection <= 0) continue;
    const along = Math.min(1, projection / lengthSq);
    const nearestSq = (x - dx * along) ** 2 + (z - dz * along) ** 2;
    if (nearestSq < Math.min(startSq, gap * gap) - 1e-9) return false;
  }
  return true;
}

function pointClearOfBodies(entry, bodies, x, z, extraGap = 0) {
  for (const body of bodies) {
    if (body === entry) continue;
    const gap = entry.radius + body.radius + crowdGap + extraGap;
    if (Math.hypot(body.position.x - x, body.position.z - z) < gap) return false;
  }
  return true;
}

function marketWaitClear(entry, bodies, x, z, targetX, targetZ) {
  // Keep the east approach and the gap in front of the counter open for the traveler.
  return x <= targetX + .24 && z >= targetZ - .15 && bodies.every(body => {
    const berth = body.waitBerth;
    return body === entry || !berth ||
      Math.hypot(berth.x - x, berth.z - z) >= entry.radius + body.radius + crowdGap + .04;
  });
}

// When a vendor counter spot or landmark berth is occupied by another person or the player,
// find a nearby open waiting berth on the approaching side so villagers queue calmly instead of ramming.
function findWaitBerth(core, entry, bodies, targetX, targetZ, marketQueue) {
  const pos = entry.position;
  const baseAngle = Math.atan2(pos.x - targetX, pos.z - targetZ);
  let best = null, bestScore = Infinity;
  for (const ring of [.92, 1.24, 1.56]) {
    for (let i = 0; i < 12; i++) {
      const spread = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
      const angle = baseAngle + spread;
      const cx = targetX + Math.sin(angle) * ring;
      const cz = targetZ + Math.cos(angle) * ring;
      if (marketQueue && !marketWaitClear(entry, bodies, cx, cz, targetX, targetZ)) continue;
      if (!pointClearOfBodies(entry, bodies, cx, cz, .02)) continue;
      if (!Number.isFinite(core.LivingStep(cx, cz, cx, cz))) continue;
      const travel = Math.hypot(cx - pos.x, cz - pos.z);
      const score = travel + Math.abs(spread) * .35 + ring * .22;
      if (score < bestScore) {
        bestScore = score;
        best = { x: cx, z: cz };
      }
    }
    if (best) return best;
  }
  return null;
}

function recoverStandable(core, entry, bodies) {
  const pos = entry.position;
  for (const ring of [.24, .48, .78]) {
    for (let i = 0; i < 8; i++) {
      const angle = i * (Math.PI / 4);
      const cx = pos.x + Math.sin(angle) * ring;
      const cz = pos.z + Math.cos(angle) * ring;
      if (!pointClearOfBodies(entry, bodies, cx, cz, -.02)) continue;
      const height = core.LivingStep(pos.x, pos.z, cx, cz);
      if (Number.isFinite(height)) return { x: cx, z: cz, height };
    }
  }
  return null;
}

function placeArrival(core, entry, occupied) {
  const pos = entry.position;
  const free = (x, z) => occupied.every(body => Math.hypot(body.position.x - x, body.position.z - z) >=
    entry.radius + body.radius + crowdGap);
  if (free(pos.x, pos.z)) return;
  // Reconcile the loaded moment before it is drawn, keeping shop counter and walls solid.
  for (const ring of [.36, .72, 1.08, 1.44, 1.80]) {
    for (let i = 0; i < 12; i++) {
      const angle = entry.actor.yaw + i * Math.PI / 6;
      const x = pos.x + Math.sin(angle) * ring, z = pos.z + Math.cos(angle) * ring;
      if (!free(x, z)) continue;
      const height = core.LivingStep(pos.x, pos.z, x, z);
      if (!Number.isFinite(height)) continue;
      pos.set(x, height, z);
      return;
    }
  }
}

function movePerson(core, entry, state, bodies, targetX, targetZ, dt, marketAt) {
  const { position: pos, radius } = entry;
  entry.passHold = Math.max(0, (entry.passHold ?? 0) - dt);
  entry.sepCooldown = Math.max(0, (entry.sepCooldown ?? 0) - dt);
  entry.stallTime = Math.max(0, (entry.stallTime ?? 0) - dt * .6);

  // Check if another person or the player occupies our stationary destination.
  let targetOccupant = null;
  const distToTarget = Math.hypot(targetX - pos.x, targetZ - pos.z);
  if (!entry.actor.moving && distToTarget > .12) {
    for (const body of bodies) {
      if (body === entry) continue;
      const gap = radius + body.radius + crowdGap + .035;
      const bodyToTarget = Math.hypot(targetX - body.position.x, targetZ - body.position.z);
      if (bodyToTarget < gap && bodyToTarget < distToTarget) {
        targetOccupant = body;
        break;
      }
    }
  }

  let goalX = targetX, goalZ = targetZ;
  if (targetOccupant) {
    const marketQueue = marketAt && Math.abs(targetX - marketAt.x) < .35 &&
      Math.abs(targetZ - marketAt.z - 1.17) < .35;
    const directDist = Math.hypot(targetOccupant.position.x - pos.x, targetOccupant.position.z - pos.z);
    const standOff = radius + targetOccupant.radius + crowdGap + .05;
    // If we are already calmly waiting at polite conversation distance with clear separation, hold still.
    if (!marketQueue && directDist >= standOff - .03 && directDist <= standOff + .42 && pointClearOfBodies(entry, bodies, pos.x, pos.z, -.01)) {
      entry.waitBerth = null;
      entry.settled = true;
      return null;
    }
    // If a second villager or crowd backs up behind the occupant, claim a clean curved wait berth.
    const othersNear = bodies.some(b => b !== entry && b !== targetOccupant &&
      Math.hypot(b.position.x - targetX, b.position.z - targetZ) < standOff + .95);
    if (marketQueue || othersNear) {
      const berth = entry.waitBerth;
      const berthValid = berth && pointClearOfBodies(entry, bodies, berth.x, berth.z, 0) &&
        Math.hypot(berth.x - targetX, berth.z - targetZ) < 1.85 &&
        (!marketQueue || marketWaitClear(entry, bodies, berth.x, berth.z, targetX, targetZ));
      if (!berthValid) entry.waitBerth = findWaitBerth(core, entry, bodies, targetX, targetZ, marketQueue);
      if (entry.waitBerth) {
        goalX = entry.waitBerth.x;
        goalZ = entry.waitBerth.z;
      }
    } else {
      entry.waitBerth = null;
    }
  } else {
    entry.waitBerth = null;
  }

  let dx = goalX - pos.x, dz = goalZ - pos.z;
  const directToGoal = Math.hypot(dx, dz);

  // Clean stopping hysteresis prevents micro-twitching or foot-sliding on one spot.
  if (entry.settled && directToGoal < .055 && pointClearOfBodies(entry, bodies, pos.x, pos.z, -.01)) {
    return null;
  }
  if (directToGoal > .085) entry.settled = false;

  // A short displacement past a post can put a wall between us and the schedule.
  // Use the same hex navigator as the simulation to rejoin the route on foot.
  entry.replan -= dt;
  if (entry.replan <= 0 && (entry.blockedPath || entry.detour || directToGoal > .35)) {
    const route = core.LivingDetour(pos.x, pos.z, goalX, goalZ);
    entry.detour = route.length > 2 ? route : null;
    entry.corner = 0;
    entry.blockedPath = false;
    entry.noRoute = route.length === 0;
    entry.replan = .55;
    // Recover gracefully if avoidance nudged us onto a solid fixture margin instead of freezing forever.
    if (entry.noRoute && directToGoal > .45) {
      const safe = recoverStandable(core, entry, bodies);
      if (safe) {
        pos.set(safe.x, safe.height, safe.z);
        entry.noRoute = false;
        entry.replan = 0;
      }
    }
  }
  if (entry.detour) {
    const path = entry.detour;
    while (entry.corner < path.length - 2 &&
      Math.hypot(path[entry.corner] - pos.x, path[entry.corner + 1] - pos.z) < .07) entry.corner += 2;
    if (entry.corner < path.length - 2) {
      dx = path[entry.corner] - pos.x;
      dz = path[entry.corner + 1] - pos.z;
    } else entry.detour = null;
  }
  if (entry.noRoute && entry.replan > 0) dx = dz = 0;
  const distance = Math.hypot(dx, dz);
  const forwardX = distance ? dx / distance : 0, forwardZ = distance ? dz / distance : 0;
  let closest, overlap = 0, blocker, ahead = Infinity;
  for (const body of bodies) {
    if (body === entry) continue;
    const x = body.position.x - pos.x, z = body.position.z - pos.z;
    const gap = radius + body.radius + crowdGap;
    const separation = Math.hypot(x, z);
    if (gap - separation > overlap) {
      closest = body;
      overlap = gap - separation;
    }
    const along = forwardX * x + forwardZ * z;
    const across = forwardZ * x - forwardX * z;
    if (along > 0 && along < ahead && along < gap + .50 && Math.abs(across) < gap + .06
        && (along <= distance || Math.hypot(x - dx, z - dz) < gap + .04)) {
      blocker = body;
      ahead = along;
    }
  }

  let yaw = Math.atan2(dx, dz);
  const pace = entry.actor.supportStage ? 5.5 : 2.5;
  let step = Math.min(distance * (1 - Math.exp(-10 * dt)), pace * dt);
  let angles = steeringAngles;

  if (closest && (overlap > .005 && (entry.actor.moving || directToGoal > .05 || overlap > .035))) {
    const awayX = pos.x - closest.position.x, awayZ = pos.z - closest.position.z;
    yaw = Math.hypot(awayX, awayZ) > .00001 ? Math.atan2(awayX, awayZ)
      : entry.actor.id < (closest.actor?.id ?? '') ? Math.PI / 2 : -Math.PI / 2;
    step = Math.min(overlap + .018, 1.8 * dt);
    angles = escapeAngles;
    entry.sepCooldown = .16;
  } else if (blocker) {
    const x = blocker.position.x - pos.x, z = blocker.position.z - pos.z;
    const gap = radius + blocker.radius + crowdGap + .035;
    // A stationary person owns their standing place. Stop calmly at conversation distance
    // if the goal itself is occupied; otherwise commit smoothly to one passing side.
    if (Math.hypot(goalX - blocker.position.x, goalZ - blocker.position.z) < gap) {
      step = Math.min(step, Math.max(0, Math.hypot(x, z) - gap));
      if (step < .002) {
        entry.settled = true;
        return null;
      }
    } else if (entry.sepCooldown > 0 && Math.hypot(x, z) < gap + .06) {
      return null;
    } else {
      const across = forwardZ * x - forwardX * z;
      if (!entry.passSide || entry.passing !== blocker || (Math.abs(across) > gap * .52 && entry.passHold <= 0)) {
        entry.passSide = across > .025 ? -1 : 1;
        entry.passHold = .65;
      }
      const tangent = Math.asin(Math.min(1, gap / Math.max(.01, Math.hypot(x, z))));
      yaw = Math.atan2(x, z) + entry.passSide * tangent;
    }
  }
  entry.passing = blocker;
  let yieldingToPlayer = false;
  if (!closest && state.speed > .3) {
    const hx = Math.sin(state.facing), hz = Math.cos(state.facing);
    const x = pos.x - state.x, z = pos.z - state.z;
    const along = x * hx + z * hz, across = x * hz - z * hx;
    const gap = radius + playerRadius + crowdGap + .10;
    if (along > -.22 && along < .45 + state.speed * .34 && Math.abs(across) < gap) {
      yieldingToPlayer = true;
      yaw = Math.atan2(hz, -hx) + (across < 0 ? Math.PI : 0);
      step = Math.min(2.5 * dt, gap - Math.abs(across));
    }
  }
  if (step < .00005) {
    if (!closest && directToGoal < .055) entry.settled = true;
    return null;
  }
  for (const offset of angles) {
    const direction = yaw + offset;
    const x = Math.sin(direction) * step, z = Math.cos(direction) * step;
    if (!clearsPeople(entry, bodies, x, z)) continue;
    const height = core.LivingStep(pos.x, pos.z, pos.x + x, pos.z + z);
    if (!Number.isFinite(height)) {
      if (!closest && !blocker && !yieldingToPlayer) {
        entry.blockedPath = true;
        return null;
      }
      continue;
    }
    pos.set(pos.x + x, height, pos.z + z);
    entry.stallTime = 0;
    return direction;
  }
  // Only switch passSide after sustained blockage so villagers never oscillate left-right every frame.
  if (blocker && !closest) {
    entry.stallTime = (entry.stallTime ?? 0) + dt * 1.6;
    if (entry.stallTime > .32 && entry.passHold <= .15) {
      entry.passSide = -(entry.passSide || 1);
      entry.passHold = .95;
      entry.stallTime = 0;
    }
  }
  return null;
}

const freightWheel = new T.CylinderGeometry(1, 1, 1, 10);
const freightWheelRadius = .25;
const freightDrawbarLength = .98;
const freightAxleWidth = .82;

function freightHandcart(parent) {
  const cart = new T.Group();
  cart.position.z = -freightDrawbarLength;
  box(cart, 'Wood', 0, .31, 0, .65, .10, .82);
  for (const x of [-.30, .30]) {
    box(cart, 'WoodDark', x, .44, 0, .055, .18, .80);
    beam(cart, 'WoodDark', [x, .27, -.03], [x * .55, .56, .88], .045);
  }
  box(cart, 'WoodDark', 0, .23, 0, .87, .055, .055);
  const wheels = [-freightAxleWidth / 2, freightAxleWidth / 2].map(x => {
    const hub = new T.Group();
    hub.position.set(x, freightWheelRadius, 0);
    hub.rotation.z = Math.PI / 2;
    const wheel = new T.Group();
    hub.add(wheel);
    part(wheel, freightWheel, 'WoodDark', 0, 0, 0, freightWheelRadius, .085, freightWheelRadius);
    const face = x < 0 ? .05 : -.05;
    for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
      const spokeX = Math.cos(angle) * .19, spokeZ = Math.sin(angle) * .19;
      beam(wheel, 'WoodLight', [-spokeX, face, -spokeZ], [spokeX, face, spokeZ], .025, .025);
    }
    cart.add(hub);
    return wheel;
  });
  const sacks = [-.21, .19].map(z => {
    const sack = ware('grain');
    sack.position.set(0, .48, z);
    sack.scale.setScalar(.75);
    cart.add(sack);
    return sack;
  });
  paintLivingParts(cart);
  parent.add(cart);
  return { cart, wheels, sacks, trail: [], axle: null, body: { position: {}, radius: .54 } };
}

function updateFreightCart(freight, position, carrierYaw, core) {
  const { cart, wheels, trail } = freight;
  if (!trail.length) {
    trail.push({ x: position.x - Math.sin(carrierYaw) * freightDrawbarLength,
      z: position.z - Math.cos(carrierYaw) * freightDrawbarLength, distance: 0 });
    trail.push({ x: position.x, z: position.z, distance: freightDrawbarLength });
  }
  const last = trail.at(-1);
  const step = Math.hypot(position.x - last.x, position.z - last.z);
  if (step >= .02) trail.push({ x: position.x, z: position.z, distance: last.distance + step });
  const rearDistance = last.distance + step - freightDrawbarLength;
  while (trail.length > 2 && trail[1].distance <= rearDistance) trail.shift();
  const [a, b] = trail;
  const fraction = T.MathUtils.clamp((rearDistance - a.distance) / (b.distance - a.distance), 0, 1);
  const x = T.MathUtils.lerp(a.x, b.x, fraction);
  const z = T.MathUtils.lerp(a.z, b.z, fraction);
  const dx = x - position.x, dz = z - position.z;
  const yaw = Math.hypot(dx, dz) > .04 ? Math.atan2(-dx, -dz) : freight.axle?.yaw ?? carrierYaw;
  const sideX = Math.cos(yaw) * freightAxleWidth / 2;
  const sideZ = -Math.sin(yaw) * freightAxleWidth / 2;
  const left = core.LivingSurface(x - sideX, z - sideZ);
  const right = core.LivingSurface(x + sideX, z + sideZ);
  const height = (left + right) / 2;
  const crossSlope = Math.atan2(right - left, freightAxleWidth);
  const cos = Math.cos(carrierYaw), sin = Math.sin(carrierYaw);
  cart.position.set(cos * dx - sin * dz, height - position.y, sin * dx + cos * dz);
  cart.rotation.set(0, yaw - carrierYaw, crossSlope, 'YXZ');
  if (freight.axle) {
    const rotation = Math.hypot(x - freight.axle.x, z - freight.axle.z) / freightWheelRadius;
    for (const wheel of wheels) wheel.rotation.y -= rotation;
  }
  freight.axle = { x, z, yaw, height, crossSlope };
  freight.body.position = freight.axle;

}

export class LivingCast {
  constructor(scene, core, models, residents = [], extraBodies = []) {
    Object.assign(this, { scene, core, models });
    this.people = new Map();
    this.residentBodies = Array.from(residents, resident => ({ position: resident.position, radius: .34 }));
    this.extraBodies = extraBodies;
    this.sampleAge = 0;
    this.transfers = [];
    this.transferPool = new Map();
    this.transferHand = new T.Vector3();
    this.playerBody = { position: {}, radius: playerRadius };
  }

  addStaticBody(position, radius = .34, active = null) {
    this.extraBodies.push({ position, radius, active });
  }

  greet(id, targetPos, duration = 3.2) {
    const entry = this.people.get(id);
    if (!entry) return;
    entry.talkHold = Math.max(entry.talkHold ?? 0, duration);
    entry.talkTarget = targetPos ? { x: targetPos.x, z: targetPos.z } : null;
    entry.barkTime = Math.max(entry.barkTime ?? 0, Math.min(3.2, duration));
  }

  exchange(speakerId, listenerId, duration) {
    const speaker = this.people.get(speakerId);
    const listener = this.people.get(listenerId);
    if (!speaker || !listener) return;
    speaker.exchangePartner = listener;
    listener.exchangePartner = speaker;
    speaker.exchangeLookTime = listener.exchangeLookTime = duration;
    speaker.barkTime = Math.max(speaker.barkTime ?? 0, 2.2);
  }

  update(visit, reset = false) {
    const seen = new Set();
    const timeJump = this.lastHours !== undefined && Math.abs(visit.hours - this.lastHours) > .20;
    if (reset || timeJump) {
      for (const transfer of this.transfers) this.finishTransfer(transfer);
      this.transfers.length = 0;
    }
    this.lastHours = visit.hours;
    this.marketOpen = !!visit.marketOpen;
    this.marketAt = { x: visit.marketX, z: visit.marketZ };
    this.sampleDuration = T.MathUtils.clamp(this.sampleAge, .1, .5);
    this.sampleAge = 0;
    for (const actor of visit.actors) {
      seen.add(actor.id);
      let entry = this.people.get(actor.id);
      if (!entry) {
        const group = new T.Group();
        const model = roleModels[actor.id] ?? 'campaign-joss';
        const rig = this.models.make(model, { animated: true });
        const tint = personScale(actor, rig);
        if (tint !== defaultColor) rig.traverse(mesh => {
          if (!mesh.isMesh || !mesh.material?.color || Array.isArray(mesh.material)) return;
          mesh.material = mesh.material.clone();
          mesh.material.color.multiply(tint);
        });
        const nightLantern = addRoleAccessory(actor.id, rig);
        const shadow = new T.Mesh(contactShadowGeo, contactShadowMat);
        shadow.position.y = .02;
        shadow.userData.ignorePick = true;
        shadow.scale.set(.34 * rig.scale.x, 1, .34 * rig.scale.z);
        const cargo = new T.Group();
        const hand = rig.getObjectByName('HandR') ?? rig.getObjectByName('Hand.R');
        cargo.position.set(.36, .86, .17).multiply(rig.scale);
        group.add(rig, cargo, shadow);
        this.scene.add(group);
        const proxy = new T.Mesh(new T.CylinderGeometry(.39, .43, 1.42, 7));
        proxy.visible = false;
        proxy.userData.livingId = actor.id;
        this.scene.add(proxy);
        const [shoulder, strideSpeed] = gaitByModel[model];
        const radius = shoulder * rig.scale.x;
        entry = {
          group, rig, cargo, hand, proxy, shadow, nightLantern, actor, radius,
          strideSpeed: strideSpeed * rig.scale.y, position: group.position,
          freight: actor.id === 'freighter' ? freightHandcart(group) : null,
        };
        proxy.scale.set(rig.scale.x, rig.scale.y, rig.scale.z);
        this.people.set(actor.id, entry);
      }
      if (actor.carry !== entry.carry || actor.carryCount !== entry.carryCount) {
        entry.cargo.clear();
        const previous = entry.ware;
        entry.ware = !entry.freight && actor.carry && (actor.carry === 'grain' || Object.hasOwn(wareDisplays, actor.carry))
          ? actor.carry === entry.carry ? previous : ware(actor.carry) : null;
        if (entry.ware) {
          cargoCount(entry.ware, actor.carryCount);
          entry.cargo.add(entry.ware);
        }
        entry.carry = actor.carry;
        entry.carryCount = actor.carryCount;
      }
      if (!entry.initialized || reset || timeJump || entry.dormant || !entry.seen || actor.visible && !entry.actor.visible) {
        entry.sampleX = actor.x;
        entry.sampleZ = actor.z;
        entry.detour = entry.passing = entry.waitBerth = null;
        entry.blockedPath = entry.noRoute = entry.walking = entry.settled = false;
        entry.strideDistance = entry.barkTime = entry.talkHold = entry.passHold = entry.sepCooldown = entry.stallTime = 0;
        entry.replan = 0;
        entry.exchangePartner = null;
        entry.exchangeLookTime = 0;
        entry.needsPlacement = true;
        if (entry.freight) {
          entry.freight.trail.length = 0;
          entry.freight.axle = null;
        }
        entry.built = undefined;
        entry.position.set(actor.x, this.core.LivingSurface(actor.x, actor.z), actor.z);
        entry.group.rotation.y = actor.yaw;
      } else {
        entry.sampleX = entry.actor.x;
        entry.sampleZ = entry.actor.z;
      }
      if (!entry.initialized || entry.actor.activity !== actor.activity) {
        entry.resting = /sleeping|fever|ill in bed/i.test(actor.activity);
        entry.working = /bak|weav|unload|trad|sell|mend|pract|hang|sort|mix|sweep|clean|dress|harvest|tending|putting a loaf aside|collecting the common loaf|opening the stall|weighing/i.test(actor.activity);
        entry.carriesLight = /night|lantern/i.test(actor.activity);
      }
      entry.freight?.sacks.forEach((sack, i) => { sack.visible = i < actor.carryCount; });
      entry.actor = actor;
      entry.seen = true;
      entry.initialized = true;
    }
    for (const [id, entry] of this.people) if (!seen.has(id)) entry.seen = entry.group.visible = false;
  }

  visibleEntries() {
    return Array.from(this.people.values()).filter(({ group }) => group.visible);
  }

  frame(dt, state, reduced, zoom = 1, dusk = 0) {
    this.sampleAge += dt;
    const phase = Math.min(1, this.sampleAge / this.sampleDuration);
    const smoothing = 1 - Math.exp(-9 * dt);
    const present = [];
    const drawRadius = sightRadius * Math.max(1, zoom);
    const drawRadiusSq = drawRadius ** 2;
    const crowdRadiusSq = (drawRadius + crowdBuffer) ** 2;
    for (const entry of this.people.values()) {
      const { group, actor, position } = entry;
      const distanceSq = (position.x - state.x) ** 2 + (position.z - state.z) ** 2;
      const scheduledDistanceSq = (actor.x - state.x) ** 2 + (actor.z - state.z) ** 2;
      entry.dormant = !entry.seen || !actor.visible || Math.min(distanceSq, scheduledDistanceSq) >= crowdRadiusSq;
      group.visible = !entry.dormant && distanceSq < drawRadiusSq;
      entry.walking = false;
      // Keep the crowd moving a few metres beyond the draw radius so appearance never resets a route.
      if (!entry.dormant) present.push(entry);
    }
    this.playerBody.position = state;
    const bodies = [...this.residentBodies, this.playerBody];
    for (const extra of this.extraBodies) if (!extra.active || extra.active()) bodies.push(extra);
    const freight = this.people.get('freighter');
    const cartBody = freight && !freight.dormant && freight.freight.axle ? freight.freight.body : null;
    if (cartBody) bodies.push(cartBody);
    for (const entry of present) if (!entry.needsPlacement) bodies.push(entry);
    for (const entry of present) if (entry.needsPlacement) {
      placeArrival(this.core, entry, entry === freight && cartBody ? bodies.filter(body => body !== cartBody) : bodies);
      entry.needsPlacement = false;
      bodies.push(entry);
    }
    for (const entry of present) {
      const { group, rig, actor, cargo, proxy, shadow, nightLantern, position: pos } = entry;
      if (entry.built !== state.built) {
        pos.y = this.core.LivingSurface(pos.x, pos.z);
        entry.built = state.built;
        entry.replan = 0;
      }
      if (nightLantern) nightLantern.visible = dusk > .22 || entry.carriesLight;
      const targetX = T.MathUtils.lerp(entry.sampleX, actor.x, phase);
      const targetZ = T.MathUtils.lerp(entry.sampleZ, actor.z, phase);
      const oldX = pos.x, oldZ = pos.z;
      const shooting = group.userData.shotTime > 0;
      if (shooting) group.userData.shotTime = Math.max(0, group.userData.shotTime - dt);
      if (entry.talkHold > 0) {
        entry.talkHold = Math.max(0, entry.talkHold - dt);
        if (Math.hypot(state.x - pos.x, state.z - pos.z) > 4.6) entry.talkHold = 0;
      }
      const pausingToChat = entry.talkHold > 0 && !actor.supportStage && Math.hypot(targetX - pos.x, targetZ - pos.z) < 2.4;
      const obstacles = entry === freight && cartBody ? bodies.filter(body => body !== cartBody) : bodies;
      const direction = (shooting || pausingToChat) ? null : movePerson(this.core, entry, state, obstacles, targetX, targetZ, dt, this.marketAt);
      const displacement = Math.hypot(pos.x - oldX, pos.z - oldZ);
      entry.strideDistance += displacement;
      const speed = dt > 0 ? displacement / dt : 0;
      const traveling = entry.walking = direction !== null && speed > .02;
      const { resting, working } = entry;
      entry.exchangeLookTime = Math.max(0, (entry.exchangeLookTime ?? 0) - dt);
      const partner = entry.exchangePartner;
      if (entry.exchangeLookTime === 0 || !partner?.group.visible || actor.moving || partner.actor.moving)
        entry.exchangePartner = null;
      let yaw = shooting ? group.userData.shotYaw : traveling ? direction : actor.yaw;
      if (!shooting && !traveling && !resting) {
        if (entry.talkHold > 0) {
          const look = entry.talkTarget ?? state;
          yaw = Math.atan2(look.x - pos.x, look.z - pos.z);
        } else if (entry.exchangePartner) {
          const look = entry.exchangePartner.position;
          yaw = Math.atan2(look.x - pos.x, look.z - pos.z);
        } else if (actor.id === 'trader' && this.marketOpen && Math.hypot(state.x - pos.x, state.z - pos.z) < 2.6) {
          // Nella glances warmly toward a traveler browsing her stall.
          yaw = Math.atan2(state.x - pos.x, state.z - pos.z);
        } else {
          // Stationary neighbors sharing a workplace or shrine gently face one another.
          let companion = null, closestPeer = 2.05;
          for (const other of present) {
            if (other === entry || other.walking || other.resting) continue;
            const d = Math.hypot(other.position.x - pos.x, other.position.z - pos.z);
            if (d < closestPeer && (actor.id === 'trader' || other.actor.id === 'trader' || d < 1.85)) {
              closestPeer = d;
              companion = other;
            }
          }
          if (companion && actor.id !== 'priest' && actor.id !== 'pilgrim') {
            yaw = Math.atan2(companion.position.x - pos.x, companion.position.z - pos.z);
          }
        }
      }
      group.rotation.y += Math.atan2(Math.sin(yaw - group.rotation.y), Math.cos(yaw - group.rotation.y)) * smoothing;
      if (entry.freight) updateFreightCart(entry.freight, pos, group.rotation.y, this.core);
      entry.barkTime = Math.max(0, (entry.barkTime ?? 0) - dt);
      if (!group.visible) continue;
      proxy.position.set(pos.x, pos.y + proxy.scale.y * .69, pos.z);
      rig.rotation.z = T.MathUtils.lerp(rig.rotation.z, resting ? -Math.PI * .46 : 0, smoothing);
      rig.position.y = Math.abs(Math.sin(rig.rotation.z)) * .24;
      if (shadow) shadow.visible = !resting;
      const pose = shooting ? 'release-shot' : traveling ? 'walk' : (entry.barkTime > 0 || entry.talkHold > 0) ? 'talk' : working ? 'work' : 'idle';
      rig.userData.animate?.(pose, dt, undefined, T.MathUtils.clamp(speed / entry.strideSpeed, .035, 1.6));
      if (entry.ware) carryAnchor(entry, cargo.position);
    }
    const axle = freight && !freight.dormant ? freight.freight.axle : null;
    if (axle) this.core.FreightFootprint(axle.x, axle.z, axle.yaw, true);
    else if (this.freightRegistered) this.core.FreightFootprint(0, 0, 0, false);
    this.freightRegistered = !!axle;
    for (let i = this.transfers.length - 1; i >= 0; i--) {
      const transfer = this.transfers[i];
      transfer.age += dt;
      const phase = Math.min(1, transfer.age / transferSeconds);
      if (transfer.recipient && !transfer.recipient.group.visible) {
        this.finishTransfer(transfer);
        this.transfers.splice(i, 1);
        continue;
      }
      if (phase === 1) transfer.mesh.position.copy(transfer.path.points.at(-1));
      else transfer.path.getPointAt(phase, transfer.mesh.position);
      // Follow the receiving hand after clearing the stall posts.
      if (transfer.pickup && phase > .58) {
        const hand = customerAnchor(transfer.recipient, state, this.transferHand);
        transfer.mesh.position.lerp(hand, T.MathUtils.smoothstep(phase, .58, 1));
      }
      transfer.mesh.rotation.y += dt * 2.5;
      if (phase === 1) {
        this.finishTransfer(transfer);
        this.transfers.splice(i, 1);
        transfer.onContact?.(transfer.mesh.position);
      }
    }
  }

  finishTransfer({ mesh, good, receivedWare }) {
    if (receivedWare) receivedWare.visible = true;
    this.scene.remove(mesh);
    this.transferPool.get(good).push(mesh);
  }

  marketArrivals() {
    if (!this.marketAt) return '';
    const arrived = [];
    for (const { actor, dormant, seen, position, talkHold } of this.people.values()) {
      if (!seen || dormant || !actor.visible || actor.moving || talkHold > 0) continue;
      if (Math.hypot(actor.x - this.marketAt.x, actor.z - this.marketAt.z) > 2.45) continue;
      if (Math.hypot(position.x - actor.x, position.z - actor.z) <= .24) arrived.push(actor.id);
    }
    return arrived.join(',');
  }

  moveWare(event, market, player, reduced, onContact) {
    if (reduced || this.transfers.length >= 4 || !Object.hasOwn(wareDisplays, event.good)) return;
    if (!['delivery', 'barter', 'purchase', 'theft', 'gift'].includes(event.kind)) return;
    const person = this.people.get(event.actor);
    if (event.actor !== 'player' && (!person?.actor.visible || !person.group.visible)) return;
    const { x, z } = event.kind === 'gift' ? commonLoaf : wareDisplays[event.good];
    const stall = new T.Vector3(market.marketX + x, this.core.Height(market.marketX, market.marketZ) + trayY + .08,
      market.marketZ + z);
    const customer = customerAnchor(person, player, new T.Vector3());
    const delivering = event.kind === 'delivery';
    if (stall.distanceTo(customer) > (delivering ? 2.65 : 1.85)) return;
    const across = customer.x - market.marketX, ahead = customer.z - market.marketZ;
    const height = stall.y + .14;
    let inside, outside;
    // Keep the goods above the counter and through the opening between the corner posts.
    if (Math.abs(across) > Math.abs(ahead) * 1.23) {
      const side = Math.sign(across);
      inside = new T.Vector3(market.marketX + side * .52, height, market.marketZ - .07);
      outside = new T.Vector3(market.marketX + side * 1.11, height, market.marketZ - .07);
    } else {
      const lane = market.marketX + T.MathUtils.clamp(across, -.46, .46);
      inside = new T.Vector3(lane, height, market.marketZ + (ahead > 0 ? .21 : -.32));
      outside = new T.Vector3(lane, height, market.marketZ + (ahead > 0 ? .68 : -.84));
    }
    const points = [stall, inside, outside, customer];
    if (delivering) points.reverse();
    const path = new T.CatmullRomCurve3(points);
    if (!this.transferPool.has(event.good)) this.transferPool.set(event.good, []);
    const mesh = this.transferPool.get(event.good).pop() ?? ware(event.good);
    mesh.scale.setScalar(wareDisplays[event.good].scale);
    mesh.position.copy(points[0]);
    mesh.rotation.y = 0;
    this.scene.add(mesh);
    // The carried model takes over when the moving prop reaches their hand.
    const receivedWare = !delivering && person?.carry === event.good && person.ware?.visible
      ? person.ware : null;
    if (receivedWare) receivedWare.visible = false;
    this.transfers.push({ mesh, path, age: 0, good: event.good, receivedWare,
      deliveryQuantity: delivering ? event.quantity : 0, onContact,
      pickup: !delivering, recipient: delivering ? null : person });
    return transferSeconds;
  }
}
