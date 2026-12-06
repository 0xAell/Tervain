import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Scene } from 'three';
import { LivingCast } from '../src/living-vale.js';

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
