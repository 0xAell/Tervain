import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Scene } from 'three';
import { LivingCast, makeValeMarket } from '../src/living-vale.js';

const flat = {
  LivingSurface: () => 0,
  LivingStep: () => 0,
  LivingDetour: (_x, _z, x, z) => [x, z],
};
const player = { x: 0, z: 5, facing: 0, speed: 0, built: false };
function villager(id, x, z, moving = true) {
  return { id, x, z, moving, visible: true, yaw: 0, activity: '', people: 'Human' };
}
function cast(core = flat) {
  return new LivingCast(new Scene(), core, { make: () => new Group() });
}

test('oncoming villagers pass each other, then walk on past a stationary bystander', () => {
  const crowd = cast();
  let minDistance = Infinity;
  // Snapshots arrive every 300 ms while the display runs at 60 fps.
  for (let frame = 0; frame < 840; frame++) {
    const t = frame / 60, offset = Math.min(4, t * .8);
    if (!(frame % 18)) crowd.update({ hours: t / 60, actors: [
      villager('baker', -2 + offset, 0), villager('hunter', 2 - offset, 0), villager('pilgrim', 1.25, .59, false),
    ] });
    crowd.frame(1 / 60, player);
    const bodies = [...crowd.people.values()];
    for (let i = 0; i < bodies.length; i++) for (let j = 0; j < i; j++)
      minDistance = Math.min(minDistance, bodies[i].position.distanceTo(bodies[j].position));
  }
  assert.ok(minDistance > .78, 'villagers maintained shoulder clearance: ' + minDistance);
  assert.ok(crowd.people.get('baker').position.x > 1.95);
  assert.ok(crowd.people.get('hunter').position.x < -1.95);
  for (const id of ['baker', 'hunter']) assert.ok(crowd.people.get(id).strideDistance < 5);
  assert.equal(crowd.people.get('pilgrim').strideDistance, 0);
});

test('returning from outside the draw radius, resting and loading restore the correct positions', () => {
  const crowd = cast();
  const visit = (hours, x, z, reset) => {
    crowd.update({ hours, actors: [villager('guard', x, z, false)] }, reset);
    crowd.frame(1 / 60, player);
    return crowd.people.get('guard');
  };
  assert.equal(visit(9, 25, 1).group.visible, false);
  assert.equal(visit(9.01, 17, 1).group.visible, true);
  assert.equal(visit(15, 3, 1).position.x, 3);
  assert.equal(visit(15, -4, -1, true).position.x, -4);
  const overlapping = visit(16, player.x, player.z);
  assert.ok(Math.hypot(overlapping.position.x - player.x, overlapping.position.z - player.z) > .75);
});

test('a delayed shopper follows walkable corners around the counter', () => {
  const crossesCounter = (x, z, x2, z2) => {
    for (let i = 0; i <= 20; i++) {
      const a = i / 20;
      if (Math.abs(x + (x2 - x) * a) <= .60 && Math.abs(z + (z2 - z) * a) < 1) return true;
    }
    return false;
  };
  const core = { ...flat,
    LivingStep: (...segment) => crossesCounter(...segment) ? NaN : 0,
    LivingDetour(x, z, tx, tz) {
      if (!crossesCounter(x, z, tx, tz)) return [tx, tz];
      const path = [];
      if (x < -.68 && z < 1.05) path.push(-.74, 1.10);
      path.push(.74, 1.10, tx, tz);
      return path;
    },
  };
  const crowd = cast(core);
  crowd.update({ hours: 8.50, actors: [villager('child', -1, 0)] });
  for (let frame = 0; frame < 480; frame++) {
    if (frame % 18 === 0 && frame > 0)
      crowd.update({ hours: 8.50 + frame / 3600, actors: [villager('child', 1, 0, false)] });
    crowd.frame(1 / 60, player);
    const { x, z } = crowd.people.get('child').position;
    assert.ok(!crossesCounter(x, z, x, z), 'a shopper must remain outside the counter');
  }
  assert.ok(crowd.people.get('child').position.x > .99);
});

test('four crossing villagers give way without deadlocking at different frame rates', () => {
  const roles = ['baker', 'hunter', 'guard', 'runner'];
  for (const dt of [1 / 120, 1 / 30, .12]) {
    const crowd = cast();
    let nextPoll = 0;
    for (let t = 0; t < 14; t += dt) {
      if (t >= nextPoll) {
        nextPoll += .29;
        const offset = Math.min(2, t * .8 - 2);
        crowd.update({ hours: 8 + t / 60, actors: roles.map((role, i) =>
          villager(role, offset * Math.cos(i * Math.PI / 2), offset * Math.sin(i * Math.PI / 2), t < 5)) });
      }
      crowd.frame(dt, player);
    }
    for (const { actor, position } of crowd.people.values())
      assert.ok(Math.hypot(actor.x - position.x, actor.z - position.z) < .02, actor.id + ' finished crossing');
  }
});

test('a delivery waits clear of a parked player and resumes once the berth opens', () => {
  const crowd = cast();
  const berth = { x: -12.72, z: 2.93 };
  let waitingDistance;
  for (let frame = 0; frame <= 720; frame++) {
    const t = frame / 60, remaining = Math.max(0, 3 - .85 * t);
    if (frame % 18 === 0) crowd.update({ hours: 7.65 + t / 60,
      actors: [villager('baker', berth.x + remaining, berth.z, remaining > 0)] });
    crowd.frame(1 / 60, { ...player, x: berth.x + (t < 8 ? 0 : 3), z: berth.z });
    const baker = crowd.people.get('baker');
    const distance = Math.hypot(baker.position.x - berth.x, baker.position.z - berth.z);
    if (t < 8) assert.ok(distance > .85);
    if (t === 4) waitingDistance = baker.strideDistance;
    if (t >= 4 && t < 8) {
      assert.equal(baker.strideDistance, waitingDistance);
      assert.equal(baker.walking, false);
    }
    if (t === 12) assert.ok(distance < .01 && !baker.walking);
  }
});

test('shoppers converging on an occupied vendor berth queue calmly without body-ramming', () => {
  const crowd = cast();
  const berth = { x: -13.25, z: 3.25 };
  let minPair = Infinity;
  for (let frame = 0; frame < 600; frame++) {
    const t = frame / 60;
    if (frame % 18 === 0) {
      crowd.update({
        hours: 9 + t / 60,
        marketOpen: true,
        marketX: -13.2,
        marketZ: 2.08,
        actors: [
          villager('pilgrim', berth.x, berth.z, false),
          villager('child', berth.x + Math.max(0, 2.2 - t * .9), berth.z + .15, t < 2.4),
          villager('wayfarer', berth.x - Math.max(0, 2.5 - t * .9), berth.z + .2, t < 2.8),
        ],
      });
    }
    crowd.frame(1 / 60, { ...player, x: -10, z: 3 });
    const entries = [...crowd.people.values()];
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        minPair = Math.min(minPair, entries[i].position.distanceTo(entries[j].position));
      }
    }
  }
  assert.ok(minPair > .60, 'queued shoppers never rammed into each other: ' + minPair);
  for (const id of ['pilgrim', 'child', 'wayfarer']) {
    const entry = crowd.people.get(id);
    assert.equal(entry.walking, false, id + ' settled calmly instead of oscillating');
    assert.ok(entry.position.x <= berth.x + .26, id + ' leaves the east approach available');
    assert.ok(entry.strideDistance < 5.5, id + ' did not pace or jitter: ' + entry.strideDistance);
  }

  crowd.update({
    hours: 9.2, marketOpen: true, marketX: -13.2, marketZ: 2.08,
    actors: [villager('child', berth.x, berth.z, false), villager('wayfarer', berth.x, berth.z, false)],
  });
  for (let frame = 0; frame < 240; frame++) crowd.frame(1 / 60, { ...player, x: -10, z: 3 });
  const distances = ['child', 'wayfarer'].map(id => {
    const { x, z } = crowd.people.get(id).position;
    return Math.hypot(x - berth.x, z - berth.z);
  });
  assert.ok(Math.min(...distances) < .055, 'one customer advances to the vacant counter');
  assert.ok(Math.max(...distances) > .60, 'the other customer keeps a separate berth');
});

test('a villager nudged into an unroutable margin recovers onto walkable ground', () => {
  const blocked = (x, z) => x > -.2 && x < .2 && z > -.2 && z < .2;
  const core = {
    ...flat,
    LivingStep: (_x, _z, x2, z2) => blocked(x2, z2) ? NaN : 0,
    LivingDetour: (x, z, tx, tz) => blocked(x, z) ? [] : [tx, tz],
  };
  const crowd = cast(core);
  crowd.update({ hours: 8.5, actors: [villager('weaver', 0, 0, false)] }, true);
  crowd.frame(1 / 60, player);
  crowd.update({ hours: 8.51, actors: [villager('weaver', 2.2, 0, false)] });
  for (let frame = 0; frame < 360; frame++) crowd.frame(1 / 60, player);
  assert.ok(crowd.people.get('weaver').position.x > 2.0, 'weaver escaped margin and reached target');
});

test('greeting a villager pauses their walk and turns them toward the speaker', () => {
  const crowd = cast();
  crowd.update({ hours: 10, actors: [villager('baker', 0, 0, false)] }, true);
  crowd.frame(1 / 60, { ...player, x: 0, z: 5 });
  crowd.greet('baker', { x: 2, z: 0 }, 3);
  crowd.update({ hours: 10.01, actors: [villager('baker', 0, -1.2, true)] });
  for (let frame = 0; frame < 90; frame++) crowd.frame(1 / 60, { ...player, x: 2, z: 0 });
  const baker = crowd.people.get('baker');
  assert.equal(baker.walking, false, 'greeted villager pauses instead of walking off');
  assert.ok(Math.abs(baker.group.rotation.y - Math.PI / 2) < .15, 'greeted villager turns to face speaker');
});

test('a market pickup shows a single loaf until the handoff lands or the scene resets', () => {
  const crowd = cast({ ...flat, Height: () => 0 });
  const market = { marketX: 0, marketZ: 0, hours: 13.4,
    actors: [{ ...villager('wayfarer', 0, 1.17, false), carry: 'bread', carryCount: 1 }] };
  crowd.update(market);
  crowd.frame(1 / 60, player);
  const customer = crowd.people.get('wayfarer');
  const heldLoaf = customer.ware;
  const pickup = { actor: 'wayfarer', kind: 'gift', good: 'bread' };
  const contacts = [];
  const onContact = point => contacts.push(point.clone());
  assert.ok(crowd.moveWare(pickup, market, player, false, onContact) > 0);
  assert.equal(heldLoaf.visible, false);
  assert.equal(crowd.transfers.length, 1);
  const destination = crowd.transfers[0].path.points.at(-1);
  for (let frame = 0; frame < 18; frame++) crowd.frame(1 / 60, player);
  crowd.update({ ...market, hours: 13.41, actors: [
    { ...market.actors[0], z: 2.05, moving: true, yaw: 0 },
  ] });
  for (let frame = 0; frame < 18; frame++) crowd.frame(1 / 60, player);
  assert.equal(contacts.length, 0);
  for (let frame = 0; frame < 2; frame++) crowd.frame(1 / 60, player);
  const hand = customer.group.localToWorld(customer.cargo.position.clone());
  assert.equal(contacts.length, 1);
  assert.ok(contacts[0].distanceTo(destination) > .1, 'a departing customer moved away from the original endpoint');
  assert.ok(contacts[0].distanceTo(hand) < 1e-6, 'the prop and contact reach the live hand');
  assert.equal(crowd.transfers.length, 0);
  assert.equal(heldLoaf.visible, true);

  crowd.update(market, true);
  crowd.frame(1 / 60, player);
  assert.ok(crowd.moveWare(pickup, market, player, false, onContact) > 0);
  crowd.update({ ...market, hours: 14.4 });
  assert.equal(crowd.transfers.length, 0);
  assert.equal(heldLoaf.visible, true);

  assert.equal(contacts.length, 1, 'reset cancels the sound contact with the visual handoff');
  crowd.moveWare(pickup, market, player, true, onContact);
  assert.equal(heldLoaf.visible, true);
  assert.equal(crowd.transfers.length, 0);
});

test('a delivery joins the visible shelf stock only when its prop lands', () => {
  const crowd = cast({ ...flat, Height: () => 0 });
  const stall = makeValeMarket();
  const market = { marketX: 0, marketZ: 0, hours: 8.1, actors: [villager('hunter', -1.4, 0, false)] };
  crowd.update(market);
  crowd.frame(1 / 60, player);
  const visibleProps = () => stall.object.children.filter(child => child.visible).length;
  stall.setStock([{ id: 'rabbit', stock: 1 }], false);
  const before = visibleProps();
  const delivery = { actor: 'hunter', kind: 'delivery', good: 'rabbit', quantity: 2 };
  assert.ok(crowd.moveWare(delivery, market, player, false) > 0);
  const goods = [{ id: 'rabbit', stock: 3 }];
  stall.setStock(goods, false, crowd.transfers);
  assert.equal(visibleProps(), before);
  for (let frame = 0; frame < 40; frame++) crowd.frame(1 / 60, player);
  stall.setStock(goods, false, crowd.transfers);
  assert.equal(visibleProps(), before + 2);
});

test('neighbors turn toward their conversation partner without pinning their schedules', () => {
  const crowd = cast();
  const trader = villager('trader', 0, 0, false);
  const shopper = villager('wayfarer', 0, -2.25, false);
  const traveler = { ...player, x: 2, z: 0 };
  const visit = { hours: 13.4, marketOpen: true, actors: [trader, shopper] };
  crowd.update(visit);
  crowd.frame(1 / 60, traveler);
  const nella = crowd.people.get('trader'), ruth = crowd.people.get('wayfarer');
  crowd.exchange('wayfarer', 'trader', 4.1);
  for (let frame = 0; frame < 40; frame++) crowd.frame(1 / 60, traveler);
  assert.ok(Math.cos(nella.group.rotation.y) < -.9, 'Nella faces Ruth ahead of the nearby player');
  assert.ok(Math.cos(ruth.group.rotation.y) > .9);
  assert.equal(nella.barkTime, 0);
  assert.ok(ruth.barkTime > 0);

  crowd.update({ ...visit, hours: 13.41, actors: [trader, { ...shopper, x: -3, moving: true }] });
  for (let frame = 0; frame < 40; frame++) crowd.frame(1 / 60, traveler);
  assert.equal(nella.exchangePartner, null);
  assert.ok(ruth.position.x < -.5, 'Ruth can leave when her schedule asks her to move on');
});
