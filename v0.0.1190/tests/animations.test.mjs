import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import {
  attachActorMotion,
  crossfadeDuration,
  inferWorkStyle,
  triggerActorRecoil,
} from '../src/actor-motion.js';
import { makeReedPunt } from '../src/solo-boat-scene.js';

function makeHumanoidRig() {
  const outer = new T.Group();
  const inner = new T.Group();
  const model = new T.Group();
  outer.add(inner);
  inner.add(model);

  const pelvis = new T.Bone();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.83, 0);
  const chest = new T.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.13, 0);
  const head = new T.Bone();
  head.name = 'Head';
  head.position.set(0, 0.52, 0);

  const upperArmL = new T.Bone();
  upperArmL.name = 'UpperArm.L';
  upperArmL.position.set(-0.26, 0.42, 0);
  const forearmL = new T.Bone();
  forearmL.name = 'Forearm.L';
  forearmL.position.set(0, 0.32, 0);

  const upperArmR = new T.Bone();
  upperArmR.name = 'UpperArm.R';
  upperArmR.position.set(0.26, 0.42, 0);
  const forearmR = new T.Bone();
  forearmR.name = 'Forearm.R';
  forearmR.position.set(0, 0.32, 0);

  const thighL = new T.Bone();
  thighL.name = 'Thigh.L';
  const shinL = new T.Bone();
  shinL.name = 'Shin.L';
  const thighR = new T.Bone();
  thighR.name = 'Thigh.R';
  const shinR = new T.Bone();
  shinR.name = 'Shin.R';

  model.add(pelvis);
  pelvis.add(chest, thighL, thighR);
  thighL.add(shinL);
  thighR.add(shinR);
  chest.add(head, upperArmL, upperArmR);
  upperArmL.add(forearmL);
  upperArmR.add(forearmR);

  const mixer = new T.AnimationMixer(model);
  const qIdentity = [0, 0, 0, 1, 0, 0, 0, 1];
  const makeClip = (clipName, duration) =>
    new T.AnimationClip(clipName, duration, [
      new T.QuaternionKeyframeTrack('Chest.quaternion', [0, duration], qIdentity),
    ]);

  const actions = {
    idle: mixer.clipAction(makeClip('Idle', 1.6)),
    walk: mixer.clipAction(makeClip('Walk', 1.0)),
    run: mixer.clipAction(makeClip('Run', 0.68)),
    work: mixer.clipAction(makeClip('Work', 1.2)),
    strike: mixer.clipAction(makeClip('Cut', 0.48)),
    talk: mixer.clipAction(makeClip('Point', 0.9)),
  };

  attachActorMotion(outer, inner, model, mixer, actions);
  return { outer, inner, pelvis, chest, head, upperArmL, upperArmR, forearmR, actions };
}

test('crossfade matrix prioritizes snappy combat onset and smooth locomotion transitions', () => {
  assert.ok(crossfadeDuration('idle', 'strike') <= 0.07);
  assert.ok(crossfadeDuration('walk', 'roll') <= 0.07);
  assert.equal(crossfadeDuration('walk', 'run'), 0.16);
  assert.ok(crossfadeDuration('run', 'idle') >= 0.19);
});

test('actor motion preserves QA clip names, syncs walk/run stride phase, and scales run timeScale', () => {
  const { outer, actions } = makeHumanoidRig();
  outer.userData.animate('idle', 0.016);
  assert.equal(outer.userData.pose, 'idle');
  assert.equal(outer.userData.action.getClip().name, 'Idle');

  outer.userData.animate('walk', 0.25, undefined, 1.0);
  assert.equal(outer.userData.pose, 'walk');
  assert.equal(outer.userData.action.getClip().name, 'Walk');
  const walkPhase = actions.walk.time / actions.walk.getClip().duration;
  assert.ok(walkPhase > 0.04);

  // Transitioning from Walk to Run preserves normalized stride phase and applies gaitRate to Run.
  outer.userData.animate('run', 0.016, undefined, 1.18);
  assert.equal(outer.userData.pose, 'run');
  assert.equal(outer.userData.action.getClip().name, 'Run');
  assert.ok(Math.abs(actions.run.timeScale - 1.18) < 1e-6);
  const runPhase = actions.run.time / actions.run.getClip().duration;
  assert.ok(Math.abs(runPhase - walkPhase) < 0.06);
});

test('head look-at, turn banking, recoil, work styles, and paused clips never accumulate drift', () => {
  const { outer, inner, chest, head, forearmR } = makeHumanoidRig();

  // Paused workPhase over 240 frames stays bounded without quaternion drift.
  for (let i = 0; i < 240; i++) {
    outer.userData.animate('work', 1 / 60, 0.5, 1, {
      workStyle: inferWorkStyle('baking loaves', 'baker', -1),
      carry: true,
      carryCount: 3,
    });
  }
  assert.ok(Math.abs(1 - head.quaternion.length()) < 1e-4);
  assert.ok(Math.abs(1 - chest.quaternion.length()) < 1e-4);
  assert.ok(forearmR.quaternion.angleTo(new T.Quaternion()) > 0.25, 'carried cargo bends cradling forearm');

  // Turning while running banks the inner rig into the curve.
  outer.rotation.y = 0;
  outer.userData.animate('run', 1 / 60, undefined, 1.1);
  for (let i = 1; i <= 12; i++) {
    outer.rotation.y = i * 0.045;
    outer.userData.animate('run', 1 / 60, undefined, 1.1);
  }
  assert.ok(inner.rotation.z < -0.015, 'turning left banks actor into the turn');

  // Look-at turns head and upper torso toward a nearby speaker in front, and relaxes when behind.
  outer.rotation.y = 0;
  for (let i = 0; i < 30; i++) {
    outer.userData.animate('idle', 1 / 30, undefined, 1, {
      lookAt: { x: 1.8, y: 1.55, z: 2.2 },
    });
  }
  const lookAngleFront = head.quaternion.angleTo(new T.Quaternion());
  assert.ok(lookAngleFront > 0.22, 'head tracks speaker in front-right quadrant');

  for (let i = 0; i < 40; i++) {
    outer.userData.animate('idle', 1 / 30, undefined, 1, {
      lookAt: { x: 0, y: 1.55, z: -3.0 },
    });
  }
  const lookAngleBehind = head.quaternion.angleTo(new T.Quaternion());
  assert.ok(lookAngleBehind < 0.06, 'head smoothly releases targets directly behind shoulders');

  // Combat hit recoil produces an immediate chest impulse and decays cleanly.
  triggerActorRecoil(outer, 1.1, 1);
  outer.userData.animate('idle', 1 / 60);
  assert.ok(chest.quaternion.angleTo(new T.Quaternion()) > 0.12);

  // Reduced motion zeroes banking, recoil, and stride bounce.
  triggerActorRecoil(outer, 1.2, 1);
  outer.rotation.y += 0.12;
  outer.userData.animate('run', 1 / 60, undefined, 1.1, { reduced: true });
  assert.equal(inner.rotation.z, 0);
  assert.equal(inner.position.y, 0);
});

test('Rillbank reed punt animates its ash pole while underway and stows it under reduced motion', () => {
  const punt = makeReedPunt();
  punt.sync({ x: 0, z: 0, facing: 0, aboard: true }, 0.016, { snap: true });
  const stowedY = punt.pole.position.y;
  for (let i = 1; i <= 20; i++) {
    punt.sync({ x: 0, z: i * 0.045, facing: 0, aboard: true }, 0.016, { reducedMotion: false });
  }
  assert.ok(punt.motion > 0.25);
  assert.ok(Math.abs(punt.pole.position.y - stowedY) > 0.04, 'punt pole lifts into poling stroke');

  punt.sync({ x: 0, z: 1.0, facing: 0, aboard: true }, 0.016, { reducedMotion: true });
  assert.ok(Math.abs(punt.pole.position.y - stowedY) < 1e-4, 'reduced motion stows the punt pole cleanly');
  punt.dispose();
});
