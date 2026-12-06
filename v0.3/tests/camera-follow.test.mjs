import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { followCamera } from '../src/camera-follow.js';

function travel(framesPerSecond) {
  const target = new Vector3(), velocity = new Vector3(), previousGoal = new Vector3();
  const goal = new Vector3();
  const frames = [];
  for (let frame = 0; frame <= 3 * framesPerSecond; frame++) {
    const t = frame / framesPerSecond;
    goal.set(t < 1 ? 4 * t : t < 2 ? 4 * (2 - t) : 0, 0, 0);
    followCamera(target, velocity, previousGoal, goal, frame ? 1 / framesPerSecond : 0, 9);
    frames.push([target.x, velocity.x]);
  }
  return frames;
}

test('camera reverses with continuous velocity at matching times across frame rates', () => {
  const slow = travel(30), fast = travel(120);
  for (let frame = 0; frame < slow.length; frame++) {
    for (let i = 0; i < 2; i++)
      assert.ok(Math.abs(slow[frame][i] - fast[frame * 4][i]) < 1e-9);
  }
  assert.ok(fast[120][1] > 3.9 && fast[121][1] > 3.8, 'a quick reversal keeps the camera from snapping');
  assert.ok(fast[150][1] < -2, 'the camera promptly follows the reversed path');
  assert.ok(Math.abs(fast[360][0]) < .001, 'the camera settles after release');
});

test('scene changes place the camera on the new framing and clear travel velocity', () => {
  const target = new Vector3(16, 2, 20), velocity = new Vector3(5, 0, 4);
  const previousGoal = new Vector3(17, 2, 20), roomGoal = new Vector3(.8, .54, -.14);
  followCamera(target, velocity, previousGoal, roomGoal, 0, 9);
  assert.deepEqual(target.toArray(), roomGoal.toArray());
  assert.deepEqual(previousGoal.toArray(), roomGoal.toArray());
  assert.equal(velocity.length(), 0);
});
