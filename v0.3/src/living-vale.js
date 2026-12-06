import * as T from 'three';
import { beam, box, lantern, part } from './models.js';

const lowPoly = new T.IcosahedronGeometry(1, 0);
const splitRoll = new T.CylinderGeometry(.5, .5, 1, 7);
const roleModels = {
  trader: 'reeve', hunter: 'campaign-oren', baker: 'campaign-ila', pilgrim: 'campaign-joss',
  guard: 'guard', child: 'campaign-ila', herbalist: 'campaign-edda', wayfarer: 'campaign-sel',
  hawker: 'campaign-joss', weaver: 'campaign-oren', landlord: 'campaign-darin',
  priest: 'campaign-edda', runner: 'campaign-sel', prowler: 'traveler', bandit: 'campaign-darin', doomsayer: 'campaign-edda',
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
  herbs: { x: -.38, z: -.25, scale: .58 }, cloth: { x: .38, z: -.25, scale: .51 },
};
const commonLoaf = { x: 0, z: .32 };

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
  } else if (kind === 'cloth') {
    part(object, splitRoll, 'ClothRed', 0, .02, 0, .145, .33, .145).rotation.z = Math.PI / 2;
    part(object, splitRoll, 'Linen', 0, .02, 0, .16, .032, .16).rotation.z = Math.PI / 2;
  }
  return object;
}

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
  for (const [kind, { x, z, scale }] of Object.entries(wareDisplays)) {
    box(tables, 'WoodLight', x, counterY + .017, z, .62, .034, .40);
    const items = Array.from({ length: 6 }, (_, index) => {
      const item = ware(kind);
      item.scale.setScalar(scale);
      item.rotation.y = Math.PI + (index % 2 ? -.10 : .10);
      const base = new T.Box3().setFromObject(item).min.y;
      item.position.set(x + (index % 3 - 1) * .19, trayY - base, z + (index < 3 ? .095 : -.095));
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
  return {
    object, lamp: light, batches: [timber, canopy, tables], radius: 1.07, bounds: [1.96, 2.35, 1.38],
    setStock(goods, commonLoafReserved) {
      for (const { id, stock } of goods)
        shelf.get(id)?.forEach((item, index) => { item.visible = index < stock; });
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

const crowdGap = .075;
const playerRadius = .40;
const sightRadius = 19;
const steeringAngles = [0, .48, -.48, .95, -.95, 1.45, -1.45, 1.95, -1.95];

// Test the whole stride. A person already overlapping at a doorway can step out,
// but cannot push further through the other body.
function clearsPeople(entry, bodies, dx, dz) {
  const pos = entry.position;
  const lengthSq = dx * dx + dz * dz;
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

function placeArrival(core, entry, occupied) {
  const pos = entry.position;
  const free = (x, z) => occupied.every(body => Math.hypot(body.position.x - x, body.position.z - z) >=
    entry.radius + body.radius + crowdGap);
  if (free(pos.x, pos.z)) return;
  // Reconcile the loaded moment before it is drawn, keeping shop counter and walls solid.
  for (const ring of [.36, .72, 1.08, 1.44]) {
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

function movePerson(core, entry, state, bodies, targetX, targetZ, dt) {
  const { position: pos, radius } = entry;
  let dx = targetX - pos.x, dz = targetZ - pos.z;
  // A short displacement past a post can put a wall between us and the schedule.
  // Use the same hex navigator as the simulation to rejoin the route on foot.
  entry.replan -= dt;
  if (entry.replan <= 0 && (entry.blockedPath || entry.detour || Math.hypot(dx, dz) > .35)) {
    const route = core.LivingDetour(pos.x, pos.z, targetX, targetZ);
    entry.detour = route.length > 2 ? route : null;
    entry.corner = 0;
    entry.blockedPath = false;
    entry.noRoute = route.length === 0;
    entry.replan = .55;
  }
  if (entry.detour) {
    const path = entry.detour;
    while (entry.corner < path.length - 2 &&
      Math.hypot(path[entry.corner] - pos.x, path[entry.corner + 1] - pos.z) < .055) entry.corner += 2;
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
    if (along > 0 && along < ahead && along < gap + .46 && Math.abs(across) < gap + .055
        && (along <= distance || Math.hypot(x - dx, z - dz) < gap + .035)) {
      blocker = body;
      ahead = along;
    }
  }

  let yaw = Math.atan2(dx, dz);
  const pace = entry.actor.supportStage ? 5.5 : 2.5;
  let step = Math.min(distance * (1 - Math.exp(-10 * dt)), pace * dt);
  if (closest) {
    const awayX = pos.x - closest.position.x, awayZ = pos.z - closest.position.z;
    yaw = Math.hypot(awayX, awayZ) > .00001 ? Math.atan2(awayX, awayZ)
      : entry.actor.id < (closest.actor?.id ?? '') ? Math.PI / 2 : -Math.PI / 2;
    step = Math.min(overlap + .001, 1.8 * dt);
  } else if (blocker) {
    const x = blocker.position.x - pos.x, z = blocker.position.z - pos.z;
    const gap = radius + blocker.radius + crowdGap + .035;
    // A stationary person owns their standing place. Stop at conversation distance
    // if the target itself is occupied; pass on a consistent side for through traffic.
    if (Math.hypot(targetX - blocker.position.x, targetZ - blocker.position.z) < gap) {
      step = Math.min(step, Math.max(0, Math.hypot(x, z) - gap));
    } else {
      const across = forwardZ * x - forwardX * z;
      if (!entry.passSide || entry.passing !== blocker || Math.abs(across) > gap * .45) entry.passSide = across > .025 ? -1 : 1;
      const tangent = Math.asin(Math.min(1, gap / Math.hypot(x, z)));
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
  if (step < .00005) return null;
  for (const offset of steeringAngles) {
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
    return direction;
  }
  if (blocker && !closest) entry.passSide *= -1;
  return null;
}

export class LivingCast {
  constructor(scene, core, models, residents = []) {
    Object.assign(this, { scene, core, models });
    this.people = new Map();
    this.residentBodies = Array.from(residents, resident => ({ position: resident.position, radius: .32 }));
    this.sampleAge = 0;
    this.transfers = [];
    this.transferPool = new Map();
    this.playerBody = { position: {}, radius: playerRadius };
  }

  update(visit, reset = false) {
    const seen = new Set();
    const timeJump = this.lastHours !== undefined && Math.abs(visit.hours - this.lastHours) > .20;
    if (reset || timeJump) {
      for (const transfer of this.transfers) {
        this.scene.remove(transfer.mesh);
        this.transferPool.get(transfer.good).push(transfer.mesh);
      }
      this.transfers.length = 0;
    }
    this.lastHours = visit.hours;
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
        const cargo = new T.Group();
        const hand = rig.getObjectByName('HandR') ?? rig.getObjectByName('Hand.R');
        cargo.position.set(.36, .86, .17).multiply(rig.scale);
        group.add(rig, cargo);
        this.scene.add(group);
        const proxy = new T.Mesh(new T.CylinderGeometry(.39, .43, 1.42, 7));
        proxy.visible = false;
        proxy.userData.livingId = actor.id;
        this.scene.add(proxy);
        const [shoulder, strideSpeed] = gaitByModel[model];
        const radius = shoulder * rig.scale.x;
        entry = { group, rig, cargo, hand, proxy, actor, radius, strideSpeed: strideSpeed * rig.scale.y, position: group.position };
        proxy.scale.set(rig.scale.x, rig.scale.y, rig.scale.z);
        this.people.set(actor.id, entry);
      }
      if (actor.carry !== entry.carry || actor.carryCount !== entry.carryCount) {
        entry.cargo.clear();
        const previous = entry.ware;
        entry.ware = actor.carry && (actor.carry === 'grain' || Object.hasOwn(wareDisplays, actor.carry))
          ? actor.carry === entry.carry ? previous : ware(actor.carry) : null;
        if (entry.ware) {
          cargoCount(entry.ware, actor.carryCount);
          entry.cargo.add(entry.ware);
        }
        entry.carry = actor.carry;
        entry.carryCount = actor.carryCount;
      }
      if (!entry.initialized || reset || timeJump || entry.culled || !entry.seen || actor.visible && !entry.actor.visible) {
        entry.sampleX = actor.x;
        entry.sampleZ = actor.z;
        entry.detour = entry.passing = null;
        entry.blockedPath = entry.noRoute = entry.walking = false;
        entry.strideDistance = entry.barkTime = 0;
        entry.replan = 0;
        entry.needsPlacement = true;
        entry.built = undefined;
        entry.position.set(actor.x, this.core.LivingSurface(actor.x, actor.z), actor.z);
        entry.group.rotation.y = actor.yaw;
      } else {
        entry.sampleX = entry.actor.x;
        entry.sampleZ = entry.actor.z;
      }
      entry.actor = actor;
      entry.seen = true;
      entry.initialized = true;
    }
    for (const [id, entry] of this.people) if (!seen.has(id)) entry.seen = entry.group.visible = false;
  }

  visibleEntries() {
    return Array.from(this.people.values()).filter(({ group }) => group.visible);
  }

  frame(dt, state, reduced, zoom = 1) {
    this.sampleAge += dt;
    const phase = Math.min(1, this.sampleAge / this.sampleDuration);
    const smoothing = 1 - Math.exp(-9 * dt);
    const present = [];
    const drawRadius = sightRadius * Math.max(1, zoom);
    for (const entry of this.people.values()) {
      const { group, actor, position } = entry;
      entry.culled = Math.hypot(position.x - state.x, position.z - state.z) >= drawRadius;
      group.visible = entry.seen && actor.visible && !entry.culled;
      entry.walking = false;
      if (group.visible) present.push(entry);
    }
    this.playerBody.position = state;
    const bodies = [...this.residentBodies, this.playerBody];
    for (const entry of present) if (!entry.needsPlacement) bodies.push(entry);
    for (const entry of present) if (entry.needsPlacement) {
      placeArrival(this.core, entry, bodies);
      entry.needsPlacement = false;
      bodies.push(entry);
    }
    for (const entry of present) {
      const { group, rig, actor, cargo, proxy, position: pos } = entry;
      if (entry.built !== state.built) {
        pos.y = this.core.LivingSurface(pos.x, pos.z);
        entry.built = state.built;
        entry.replan = 0;
      }
      const targetX = T.MathUtils.lerp(entry.sampleX, actor.x, phase);
      const targetZ = T.MathUtils.lerp(entry.sampleZ, actor.z, phase);
      const oldX = pos.x, oldZ = pos.z;
      const shooting = group.userData.shotTime > 0;
      if (shooting) group.userData.shotTime = Math.max(0, group.userData.shotTime - dt);
      const direction = shooting ? null : movePerson(this.core, entry, state, bodies, targetX, targetZ, dt);
      const displacement = Math.hypot(pos.x - oldX, pos.z - oldZ);
      entry.strideDistance += displacement;
      const speed = dt > 0 ? displacement / dt : 0;
      const traveling = entry.walking = direction !== null && speed > .018;
      const yaw = shooting ? group.userData.shotYaw : traveling ? direction : actor.yaw;
      group.rotation.y += Math.atan2(Math.sin(yaw - group.rotation.y), Math.cos(yaw - group.rotation.y)) * smoothing;
      proxy.position.set(pos.x, pos.y + proxy.scale.y * .69, pos.z);
      const working = /bak|weav|unload|trad|sell|mend|pract|hang|sort|putting a loaf aside|collecting the common loaf/i.test(actor.activity);
      const resting = /sleeping|fever|ill in bed/i.test(actor.activity);
      rig.rotation.z = T.MathUtils.lerp(rig.rotation.z, resting ? -Math.PI * .46 : 0, smoothing);
      rig.position.y = Math.abs(Math.sin(rig.rotation.z)) * .24;
      const pose = shooting ? 'release-shot' : traveling ? 'walk' : entry.barkTime > 0 ? 'talk' : working ? 'work' : 'idle';
      rig.userData.animate?.(pose, dt, undefined, T.MathUtils.clamp(speed / entry.strideSpeed, .035, 1.6));
      if (entry.ware) carryAnchor(entry, cargo.position);
      entry.barkTime = Math.max(0, (entry.barkTime ?? 0) - dt);
    }
    for (let i = this.transfers.length - 1; i >= 0; i--) {
      const transfer = this.transfers[i];
      transfer.age += dt;
      const phase = Math.min(1, transfer.age / .62);
      transfer.path.getPointAt(phase, transfer.mesh.position);
      transfer.mesh.rotation.y += dt * 2.5;
      if (phase === 1) {
        this.scene.remove(transfer.mesh);
        this.transferPool.get(transfer.good).push(transfer.mesh);
        this.transfers.splice(i, 1);
      }
    }
  }

  moveWare(event, market, player, reduced) {
    if (reduced || this.transfers.length >= 4 || !Object.hasOwn(wareDisplays, event.good)) return;
    if (!['delivery', 'barter', 'purchase', 'theft', 'gift'].includes(event.kind)) return;
    const person = this.people.get(event.actor);
    if (event.actor !== 'player' && (!person?.actor.visible || !person.group.visible)) return;
    const { x, z } = event.kind === 'gift' ? commonLoaf : wareDisplays[event.good];
    const stall = new T.Vector3(market.marketX + x, this.core.Height(market.marketX, market.marketZ) + trayY + .08,
      market.marketZ + z);
    const customer = person ? person.group.localToWorld(carryAnchor(person, new T.Vector3())) : new T.Vector3(
      player.x + Math.sin(player.facing) * .27, player.ground + .92, player.z + Math.cos(player.facing) * .27);
    if (stall.distanceTo(customer) > 1.85) return;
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
    if (event.kind === 'delivery') points.reverse();
    const path = new T.CatmullRomCurve3(points);
    if (!this.transferPool.has(event.good)) this.transferPool.set(event.good, []);
    const mesh = this.transferPool.get(event.good).pop() ?? ware(event.good);
    mesh.scale.setScalar(wareDisplays[event.good].scale);
    mesh.position.copy(points[0]);
    this.scene.add(mesh);
    this.transfers.push({ mesh, path, age: 0, good: event.good });
  }
}
