import * as T from 'three';
import { beam, box, lantern, part } from './models.js';

const lowPoly = new T.IcosahedronGeometry(1, 0);
const splitRoll = new T.CylinderGeometry(.5, .5, 1, 7);
const roleModels = {
  trader: 'reeve', hunter: 'ferryman', baker: 'campaign-ila', pilgrim: 'campaign-joss',
  guard: 'guard', child: 'campaign-ila', herbalist: 'campaign-edda', wayfarer: 'campaign-sel',
  hawker: 'campaign-joss', weaver: 'campaign-oren', landlord: 'campaign-darin',
  priest: 'campaign-edda', runner: 'campaign-sel', prowler: 'traveler', bandit: 'campaign-darin', doomsayer: 'campaign-edda',
};
const warePositions = {
  bread: [-.45, 0, .07], rabbit: [.34, 0, .07], herbs: [-.47, 0, -.37], cloth: [.45, 0, -.37],
};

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
  const counter = .74;
  for (const x of [-.79, .79]) {
    for (const z of [-.58, .35]) {
      beam(timber, 'WoodDark', [x, 0, z], [x, z < 0 ? 2.02 : 1.67, z], .085);
      box(timber, 'Cobble', x, .05, z, .17, .105, .17);
    }
  }
  beam(timber, 'Wood', [-.92, 1.7, .44], [.92, 1.7, .44], .065);
  beam(timber, 'Wood', [-.92, 2.06, -.62], [.92, 2.06, -.62], .065);
  for (let strip = 0; strip < 5; strip++) {
    box(canopy, strip % 2 ? 'Canvas' : 'ClothRed', (strip - 2) * .38, 1.88, -.085, .381, .035, 1.18).rotation.x = .32;
  }
  box(tables, 'Wood', 0, counter - .08, -.08, 1.53, .11, .77);
  for (const x of [-.64, .64]) {
    box(tables, 'WoodDark', x, .32, -.04, .09, .62, .47);
    box(tables, 'Driftwood', x * .8, .16, -.26, .35, .29, .3);
  }
  const shelf = new Map();
  for (const [kind, [x, , z]] of Object.entries(warePositions)) {
    box(tables, 'WoodLight', x, counter - .015, z, .51, .042, .31);
    const items = Array.from({ length: 6 }, (_, index) => {
      const item = ware(kind);
      item.scale.setScalar(.66);
      item.position.set(x + (index % 3 - 1) * .158, counter + .066 + Math.floor(index / 3) * .069,
        z + Math.floor(index / 3) * .13);
      item.rotation.y = index * .43;
      item.visible = false;
      object.add(item);
      return item;
    });
    shelf.set(kind, items);
  }
  const light = lantern(object, .72, 1.43, .36, .55);
  object.add(timber, canopy, tables);
  return {
    object, lamp: light, batches: [timber, canopy, tables], radius: 1.03, bounds: [1.85, 2.12, 1.14],
    setStock(goods) {
      for (const { id, stock } of goods)
        shelf.get(id)?.forEach((item, index) => { item.visible = index < stock; });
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
  group.scale.setScalar(1 + .13 * Math.max(0, Math.min(4, count) - 1));
}

export class LivingCast {
  constructor(scene, core, models) {
    Object.assign(this, { scene, core, models });
    this.people = new Map();
    this.transfers = [];
    this.transferPool = new Map();
  }

  update(visit) {
    const seen = new Set();
    for (const actor of visit.actors) {
      seen.add(actor.id);
      let entry = this.people.get(actor.id);
      if (!entry) {
        const group = new T.Group();
        const rig = this.models.make(roleModels[actor.id] ?? 'campaign-joss', { animated: true });
        const tint = personScale(actor, rig);
        if (tint !== defaultColor) rig.traverse(mesh => {
          if (!mesh.isMesh || !mesh.material?.color || Array.isArray(mesh.material)) return;
          mesh.material = mesh.material.clone();
          mesh.material.color.multiply(tint);
        });
        const cargo = new T.Group();
        cargo.position.set(.31, .86, .32);
        group.add(rig, cargo);
        group.position.set(actor.x, this.core.Height(actor.x, actor.z), actor.z);
        group.rotation.y = actor.yaw;
        this.scene.add(group);
        const proxy = new T.Mesh(new T.CylinderGeometry(.39, .43, 1.42, 7));
        proxy.visible = false;
        proxy.userData.livingId = actor.id;
        this.scene.add(proxy);
        entry = { group, rig, cargo, proxy, actor, wares: new Map(), initialized: false };
        this.people.set(actor.id, entry);
      }
      if (actor.carry !== entry.actor.carry || actor.carryCount !== entry.actor.carryCount || !entry.initialized) {
        entry.cargo.clear();
        if (actor.carry && (actor.carry === 'grain' || Object.hasOwn(warePositions, actor.carry))) {
          if (!entry.wares.has(actor.carry)) entry.wares.set(actor.carry, ware(actor.carry));
          cargoCount(entry.wares.get(actor.carry), actor.carryCount);
          entry.cargo.add(entry.wares.get(actor.carry));
        }
      }
      if (!entry.initialized || actor.visible && !entry.actor.visible ||
          Math.hypot(entry.group.position.x - actor.x, entry.group.position.z - actor.z) > 6) {
        entry.group.position.set(actor.x, this.core.Height(actor.x, actor.z), actor.z);
        entry.group.rotation.y = actor.yaw;
      }
      entry.actor = actor;
      entry.initialized = true;
    }
    for (const [id, entry] of this.people) if (!seen.has(id)) entry.group.visible = false;
  }

  visibleEntries() {
    return Array.from(this.people.values()).filter(({ group }) => group.visible);
  }

  frame(dt, state, reduced) {
    const smoothing = 1 - Math.exp(-9 * dt);
    for (const entry of this.people.values()) {
      const { group, rig, actor, cargo, proxy } = entry;
      const pos = group.position;
      group.visible = actor.visible && Math.hypot(actor.x - state.x, actor.z - state.z) < 19;
      if (!group.visible) continue;
      pos.x = T.MathUtils.lerp(pos.x, actor.x, smoothing);
      pos.z = T.MathUtils.lerp(pos.z, actor.z, smoothing);
      pos.y = this.core.Height(pos.x, pos.z);
      group.rotation.y += Math.atan2(Math.sin(actor.yaw - group.rotation.y), Math.cos(actor.yaw - group.rotation.y)) * smoothing;
      if (actor.id === 'child') proxy.scale.set(.76, .71, .76);
      proxy.position.set(pos.x, pos.y + proxy.scale.y * .69, pos.z);
      const traveling = actor.moving || Math.hypot(actor.x - pos.x, actor.z - pos.z) > .105;
      const working = /bak|weav|unload|trad|sell|mend|pract|hang|sort/i.test(actor.activity);
      const resting = /sleeping|fever|ill in bed/i.test(actor.activity);
      rig.rotation.z = T.MathUtils.lerp(rig.rotation.z, resting ? -Math.PI * .46 : 0, smoothing);
      rig.position.y = Math.abs(Math.sin(rig.rotation.z)) * .12;
      rig.userData.animate?.(traveling ? 'walk' : entry.barkTime > 0 ? 'talk' : working ? 'work' : 'idle', dt);
      cargo.position.y = .82 + (traveling && !reduced ? .025 * Math.sin(pos.x * 11 + pos.z * 5) : 0);
      entry.barkTime = Math.max(0, (entry.barkTime ?? 0) - dt);
    }
    for (let i = this.transfers.length - 1; i >= 0; i--) {
      const transfer = this.transfers[i];
      transfer.age += dt;
      const phase = Math.min(1, transfer.age / .62);
      transfer.mesh.position.lerpVectors(transfer.from, transfer.to, phase);
      transfer.mesh.position.y += .24 * Math.sin(Math.PI * phase);
      transfer.mesh.rotation.y += dt * 2.5;
      if (phase === 1) {
        this.scene.remove(transfer.mesh);
        this.transferPool.get(transfer.good).push(transfer.mesh);
        this.transfers.splice(i, 1);
      }
    }
  }

  moveWare(event, market, player, reduced) {
    if (reduced || this.transfers.length >= 4 || !Object.hasOwn(warePositions, event.good)) return;
    if (!/deliver|sale|buy|barter|purchase|stock|gift|theft/i.test(event.kind)) return;
    const person = this.people.get(event.actor)?.group.position;
    const [x, , z] = warePositions[event.good];
    const stall = new T.Vector3(market.marketX + x, this.core.Height(market.marketX, market.marketZ) + .9, market.marketZ + z);
    const customer = person ? person.clone() : new T.Vector3(player.x, player.ground, player.z);
    customer.y += .95;
    if (stall.distanceTo(customer) > 4.8) return;
    const received = /deliver|stock/i.test(event.kind);
    const [from, to] = received ? [customer, stall] : [stall, customer];
    if (!this.transferPool.has(event.good)) this.transferPool.set(event.good, []);
    const mesh = this.transferPool.get(event.good).pop() ?? ware(event.good);
    cargoCount(mesh, event.quantity);
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.transfers.push({ mesh, from, to, age: 0, good: event.good });
  }
}
