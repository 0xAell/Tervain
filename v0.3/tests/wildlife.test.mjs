import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { ValeWildlife } from '../src/vale-wildlife.js';

test('a startled squirrel moves away around scenery, then returns without a position jump', () => {
  const core = { WaterDepth: () => 0, Height: () => 0 };
  const tree = { x: -11.1, z: 5.0, radius: .28 };
  const world = new ValeWildlife(new Scene(), core, { clearings: [tree] });
  const squirrel = () => world.snapshot.find(animal => animal.id === 'orchard-squirrel');
  let time = 0;
  const player = { x: -10, z: 7, speed: 0, facing: 0 };
  world.frame(time, 8, player);
  const anchor = squirrel();
  assert.ok(anchor);
  player.x = anchor.x - .35;
  player.z = anchor.z + .2;
  player.speed = 4;
  let distance = Math.hypot(anchor.x - player.x, anchor.z - player.z);
  const startDistance = distance;
  for (let i = 0; i < 50; i++) {
    world.frame(time += 1 / 60, 8, player);
    const animal = squirrel();
    assert.ok(Math.hypot(animal.x - tree.x, animal.z - tree.z) >= tree.radius + .07);
    assert.ok(animal.distance >= distance - .08, 'the squirrel moves away from the traveler');
    distance = animal.distance;
  }
  assert.ok(distance > startDistance + .55);
  player.x -= 3;
  player.speed = 0;
  let position = squirrel();
  for (let i = 0; i < 110; i++) {
    world.frame(time += 1 / 60, 8, player);
    const animal = squirrel();
    assert.ok(Math.hypot(animal.x - position.x, animal.z - position.z) <= .06);
    position = animal;
  }
  assert.equal(world.wildlife.find(animal => animal.habitat.id === 'orchard-squirrel').detour, null);
  assert.notEqual(squirrel().activity, 'startled');
});

test('a dog keeps its footing and steers around a structure placed on an existing route', () => {
  const obstacle = { x: -6.86, z: 1.70, radius: .28 };
  let occupied = false;
  const clearance = (x, z) => Math.hypot(x - obstacle.x, z - obstacle.z) >= obstacle.radius;
  const core = { WaterDepth: () => 0, Height: () => 0, WildlifeClear: (x, z) => !occupied || clearance(x, z) };
  const world = new ValeWildlife(new Scene(), core);
  world.wildlife.find(animal => animal.habitat.id === 'landing-dog').clock = 0;
  const player = { x: -8, z: 3.7, speed: 0 };
  const dog = () => world.snapshot.find(animal => animal.id === 'landing-dog');
  world.frame(0, 8, player);
  let last = dog();
  occupied = true;
  let passed = false;
  for (let i = 1; i < 150; i++) {
    world.frame(i / 60, 8, player);
    const current = dog();
    assert.ok(clearance(current.x, current.z), 'the dog never enters the new footprint');
    assert.ok(Math.hypot(current.x - last.x, current.z - last.z) <= .021);
    if (current.x > obstacle.x + obstacle.radius) passed = true;
    last = current;
  }
  assert.equal(passed, true, 'the dog finds a route around the footprint');
});
