import * as T from 'three';

const TAU = Math.PI * 2;
const clamp = T.MathUtils.clamp;
const damp = T.MathUtils.damp;

// Shared allocation-free math registers for 60fps per-actor updates.
const _euler = new T.Euler(0, 0, 0, 'YXZ');
const _qDelta = new T.Quaternion();
const _axisX = new T.Vector3(1, 0, 0);

const BONE_ALIASES = {
  pelvis: ['Pelvis'],
  chest: ['Chest'],
  head: ['Head'],
  upperArmL: ['UpperArmL', 'UpperArm.L'],
  upperArmR: ['UpperArmR', 'UpperArm.R'],
  forearmL: ['ForearmL', 'Forearm.L'],
  forearmR: ['ForearmR', 'Forearm.R'],
  handL: ['HandL', 'Hand.L'],
  handR: ['HandR', 'Hand.R'],
  thighL: ['ThighL', 'Thigh.L'],
  thighR: ['ThighR', 'Thigh.R'],
  shinL: ['ShinL', 'Shin.L'],
  shinR: ['ShinR', 'Shin.R'],
};

const ONCE_POSES = new Set(['down', 'roll', 'strike', 'brace', 'talk', 'cast', 'release-shot']);
const FAST_ONSET_POSES = new Set(['strike', 'roll', 'brace', 'cast', 'release-shot', 'down']);

let instanceSeed = 0;

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function crossfadeDuration(fromPose, toPose) {
  if (!fromPose) return 0.08;
  if (FAST_ONSET_POSES.has(toPose)) return 0.065;
  const fromGait = fromPose === 'walk' || fromPose === 'run';
  const toGait = toPose === 'walk' || toPose === 'run';
  if (fromGait && toGait) return 0.16;
  if (fromGait && toPose === 'idle') return 0.20;
  if (fromPose === 'idle' && toGait) return 0.13;
  if (FAST_ONSET_POSES.has(fromPose)) return 0.18;
  return 0.15;
}

function setDeltaEuler(rx, ry, rz) {
  _euler.set(rx, ry, rz, 'YXZ');
  return _qDelta.setFromEuler(_euler);
}

function findBones(model) {
  const tracked = {};
  let count = 0;
  for (const [slot, names] of Object.entries(BONE_ALIASES)) {
    let found = null;
    for (const name of names) {
      found = model.getObjectByName(name);
      if (found) break;
    }
    if (found) {
      tracked[slot] = {
        bone: found,
        mixerQuat: found.quaternion.clone(),
        mixerPos: slot === 'pelvis' ? found.position.clone() : null,
      };
      count++;
    }
  }
  return count > 0 ? tracked : null;
}

export function inferWorkStyle(activity = '', roleId = '', gatherTool = -1) {
  if (gatherTool === 1) return 'chop';
  if (gatherTool === 2) return 'mine';
  if (gatherTool === 3) return 'reap';
  if (roleId === 'baker' || /bak|knead|oven|putting a loaf/i.test(activity)) return 'knead';
  if (roleId === 'weaver' || /weav|loom|shuttle/i.test(activity)) return 'weave';
  if (roleId === 'priest' || /pray|vigil|blessing|shrine/i.test(activity)) return 'pray';
  if (roleId === 'child' || /sweep|clean/i.test(activity)) return 'sweep';
  if (roleId === 'landlord' || /ledger|weighing|tally|counting/i.test(activity)) return 'ledger';
  if (/harvest|herb|tending|garden/i.test(activity)) return 'reap';
  return 'general';
}

export function triggerActorRecoil(actor, strength = 1, side = 1) {
  if (!actor?.userData) return;
  const state = actor.userData.motionState;
  if (!state) return;
  state.recoil = Math.min(1.35, Math.max(state.recoil, strength));
  state.recoilSide = side >= 0 ? 1 : -1;
}

export function attachActorMotion(outer, inner, model, mixer, actions) {
  const bones = model ? findBones(model) : null;
  const baseInnerY = inner.position.y;
  const baseInnerYaw = inner.rotation.y;
  const phase = ((++instanceSeed * 1.61803398875) % 1) * TAU;

  const state = {
    clock: phase * 1.7,
    phase,
    lastYaw: undefined,
    yawRate: 0,
    bankZ: 0,
    pitchX: 0,
    settleY: 0,
    settleVel: 0,
    wasMoving: false,
    wasRunning: false,
    lookYaw: 0,
    lookPitch: 0,
    wadeBlend: 0,
    proneBlend: 0,
    recoil: 0,
    recoilSide: 1,
    puntPhase: 0,
  };
  outer.userData.motionState = state;

  outer.userData.animate = (name, dt, workPhase, gaitRate = 1, extras = null) => {
    const safeDt = Math.min(0.12, Math.max(0, Number.isFinite(dt) ? dt : 0));
    const reduced = !!extras?.reduced;
    state.clock += safeDt;

    // 1. Restore pure AnimationMixer bone transforms before mixer.update(dt) so
    //    Three.js PropertyMixer change-detection never skips clamped/paused tracks
    //    and procedural offsets never accumulate across frames.
    if (bones) {
      for (const entry of Object.values(bones)) {
        entry.bone.quaternion.copy(entry.mixerQuat);
        if (entry.mixerPos) entry.bone.position.copy(entry.mixerPos);
      }
    }

    // 2. Drive AnimationMixer with state-tuned crossfade durations & phase-locked gait transitions.
    if (mixer && actions) {
      const next = actions[name] ?? actions.idle;
      if (next && outer.userData.action !== next) {
        const previous = outer.userData.action;
        const prevPose = outer.userData.pose;
        const strideSync =
          (name === 'walk' || name === 'run') &&
          (prevPose === 'walk' || prevPose === 'run') &&
          previous;
        const prevDuration = previous?.getClip()?.duration || 1;
        const stridePhase = strideSync ? (previous.time / prevDuration) % 1 : 0;
        const fade = reduced ? 0.05 : crossfadeDuration(prevPose, name);

        previous?.fadeOut(fade);
        next.reset();
        const once = ONCE_POSES.has(name);
        next.setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
        next.clampWhenFinished = once;
        next.time = stridePhase * next.getClip().duration;
        next.fadeIn(fade).play();
        outer.userData.action = next;
        outer.userData.pose = name;
      }
      if (next) {
        const clampedRate = Number.isFinite(gaitRate) ? clamp(gaitRate, 0.035, 1.85) : 1;
        if (next === actions.walk || next === actions.run) {
          next.timeScale = clampedRate;
        } else {
          next.timeScale = 1;
        }
        if (next === actions.work) {
          next.paused = workPhase !== undefined;
          if (next.paused) next.time = ((workPhase % 1) + 1) % 1 * next.getClip().duration;
        } else if (next.paused) {
          next.paused = false;
        }
      }
      mixer.update(safeDt);
    } else {
      outer.userData.pose = name;
    }

    // Snapshot pure mixer transforms immediately after mixer.update(dt).
    if (bones) {
      for (const entry of Object.values(bones)) {
        entry.mixerQuat.copy(entry.bone.quaternion);
        if (entry.mixerPos) entry.mixerPos.copy(entry.bone.position);
      }
    }

    // 3. Evaluate physical locomotion dynamics (turn banking, stop compression, wading posture).
    const currentYaw = outer.rotation.y;
    if (state.lastYaw !== undefined && safeDt > 0.0002) {
      const rawRate = wrapAngle(currentYaw - state.lastYaw) / safeDt;
      state.yawRate = damp(state.yawRate, clamp(rawRate, -6.5, 6.5), 11, safeDt);
    } else {
      state.yawRate = damp(state.yawRate, 0, 11, safeDt);
    }
    state.lastYaw = currentYaw;

    const moving = name === 'walk' || name === 'run';
    const running = name === 'run';
    if (!moving && state.wasMoving && !reduced) {
      // Landing/braking settle compression when coming to a stop.
      state.settleVel -= state.wasRunning ? 0.42 : 0.24;
    } else if (moving && !state.wasMoving && !reduced) {
      // Subtle push-off dip on stride onset.
      state.settleVel -= 0.16;
    }
    state.wasMoving = moving;
    state.wasRunning = running;

    // Critically damped spring for vertical stride settle.
    if (reduced) {
      state.settleY = 0;
      state.settleVel = 0;
    } else {
      const springK = 150;
      const springD = 22;
      state.settleVel += (-springK * state.settleY - springD * state.settleVel) * safeDt;
      state.settleY = clamp(state.settleY + state.settleVel * safeDt, -0.055, 0.035);
    }

    const speedFactor = running ? 1 : moving ? clamp(gaitRate * 0.72, 0.2, 0.85) : 0;
    const targetBank = reduced ? 0 : clamp(-state.yawRate * 0.022 * speedFactor, -0.105, 0.105);
    const waterDepth = Math.max(0, extras?.waterDepth ?? 0);
    const targetWade = clamp(waterDepth / 0.36, 0, 1);
    state.wadeBlend = reduced ? targetWade : damp(state.wadeBlend, targetWade, 8, safeDt);
    const slopePitch = clamp(extras?.slope ?? 0, -0.25, 0.25);
    const targetPitch = reduced
      ? 0
      : (running ? 0.055 : moving ? 0.024 : 0) + state.wadeBlend * 0.065 * speedFactor + slopePitch * 0.32;

    state.bankZ = reduced ? 0 : damp(state.bankZ, targetBank, 12, safeDt);
    state.pitchX = reduced ? 0 : damp(state.pitchX, targetPitch, 10, safeDt);

    const proneTarget = extras?.prone ? 1 : 0;
    state.proneBlend = reduced ? proneTarget : damp(state.proneBlend, proneTarget, 9, safeDt);
    state.recoil = reduced ? 0 : Math.max(0, state.recoil - safeDt * 4.4);

    // Apply subtle root/inner banking and settle (works for both GLB and placeholder models).
    inner.rotation.order = 'YXZ';
    inner.rotation.y = baseInnerYaw;
    inner.rotation.z = state.bankZ;
    inner.rotation.x = state.pitchX * 0.45;
    let extraLift = state.settleY;
    if (!bones && !reduced) {
      // Articulated cadence fallback when placeholder meshes are active offline.
      const t = state.clock;
      if (moving) {
        const cadence = t * (running ? 11.5 : 7.6) * clamp(gaitRate, 0.4, 1.4);
        extraLift += Math.abs(Math.sin(cadence)) * (running ? 0.045 : 0.026);
        inner.rotation.z += Math.sin(cadence) * 0.032;
      } else if (name === 'work') {
        inner.rotation.x += 0.14 + 0.08 * Math.sin(t * 5.4);
      } else if (name === 'talk') {
        inner.rotation.x += 0.035 * Math.sin(t * 4.2);
      } else {
        extraLift += 0.008 * Math.sin(t * 1.9);
      }
    }
    inner.position.y = baseInnerY + extraLift;

    if (!bones) return;

    // 4. Damped anatomical head & upper-torso look-at tracking.
    let desiredLookYaw = 0;
    let desiredLookPitch = 0;
    if (extras?.lookAt && state.proneBlend < 0.25 && name !== 'down' && name !== 'roll') {
      const lx = extras.lookAt.x - outer.position.x;
      const lz = extras.lookAt.z - outer.position.z;
      const horizontal = Math.hypot(lx, lz);
      if (horizontal > 0.18 && horizontal < (extras.lookRange ?? 8.5)) {
        const worldAngle = Math.atan2(lx, lz);
        const relYaw = wrapAngle(worldAngle - currentYaw);
        const absYaw = Math.abs(relYaw);
        if (absYaw < 2.05) {
          // Smoothly attenuate when target passes behind shoulder line (> 75 deg).
          const fadeBehind = absYaw > 1.3 ? 1 - (absYaw - 1.3) / 0.75 : 1;
          desiredLookYaw = clamp(relYaw, -1.05, 1.05) * fadeBehind * (extras.lookWeight ?? 0.88);
          const dy = (extras.lookAt.y ?? outer.position.y + 1.55) - (outer.position.y + 1.55);
          desiredLookPitch = clamp(-Math.atan2(dy, Math.max(0.6, horizontal)), -0.34, 0.38) * fadeBehind * 0.65;
        }
      }
    }
    state.lookYaw = damp(state.lookYaw, desiredLookYaw, 8.5, safeDt);
    state.lookPitch = damp(state.lookPitch, desiredLookPitch, 8.5, safeDt);

    if (reduced && state.proneBlend < 0.01 && !extras?.carry && extras?.workStyle !== 'punt') {
      // Under reduced motion, apply only gentle functional head look-at without continuous bobbing.
      if (Math.abs(state.lookYaw) > 0.004 || Math.abs(state.lookPitch) > 0.004) {
        if (bones.chest) bones.chest.bone.quaternion.multiply(setDeltaEuler(0, state.lookYaw * 0.28, 0));
        if (bones.head) bones.head.bone.quaternion.multiply(setDeltaEuler(state.lookPitch, state.lookYaw * 0.72, 0));
      }
      return;
    }

    // 5. Post-mixer secondary bone kinematics (Pelvis, Chest, Head, Arms, Legs).
    const t = state.clock;
    const breath = Math.sin(t * 1.95 + state.phase);
    const sway = Math.sin(t * 0.72 + state.phase * 0.6);

    let chestPitch = -0.016 * breath + state.pitchX * 0.55;
    let chestYaw = state.lookYaw * 0.30;
    let chestRoll = (name === 'idle' ? 0.012 * sway : 0) + state.bankZ * 0.35;

    let headPitch = 0.010 * breath + state.lookPitch;
    let headYaw = state.lookYaw * 0.70;
    let headRoll = -state.lookYaw * 0.08;

    let armLPitch = 0, armLYaw = 0, armLRoll = -0.012 * breath;
    let armRPitch = 0, armRYaw = 0, armRRoll = 0.012 * breath;
    let foreLBend = 0, foreRBend = 0;
    let thighLPitch = 0, thighRPitch = 0, shinLBend = 0, shinRBend = 0;
    let pelvisDrop = state.settleY * 0.65;

    // Wading high-step gait & forearm balance when crossing shallows.
    if (state.wadeBlend > 0.02 && moving) {
      const wadeLift = state.wadeBlend * 0.24;
      armLRoll -= state.wadeBlend * 0.14;
      armRRoll += state.wadeBlend * 0.14;
      foreLBend += state.wadeBlend * 0.18;
      foreRBend += state.wadeBlend * 0.18;
      const strideWave = Math.sin(t * 6.4 * clamp(gaitRate, 0.4, 1.2));
      thighLPitch -= Math.max(0, strideWave) * wadeLift;
      shinLBend += Math.max(0, strideWave) * wadeLift * 0.85;
      thighRPitch -= Math.max(0, -strideWave) * wadeLift;
      shinRBend += Math.max(0, -strideWave) * wadeLift * 0.85;
    }

    // Expressive conversation nods and varied hand accompaniment.
    if (name === 'talk' || extras?.conversing) {
      const nod = Math.sin(t * 4.4 + state.phase);
      const emphasis = Math.max(0, Math.sin(t * 2.1 + state.phase * 1.3));
      headPitch += 0.055 * nod + 0.03 * emphasis;
      headRoll += 0.035 * Math.sin(t * 1.8 + state.phase);
      chestPitch += 0.022 * emphasis;
      armLPitch -= 0.16 * emphasis;
      foreLBend += 0.28 * emphasis;
    }

    // Role- and tool-specific work overlays.
    const workStyle = extras?.workStyle;
    if (name === 'work' && workStyle) {
      const cycle = workPhase !== undefined ? workPhase * TAU : t * 4.2 + state.phase;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      switch (workStyle) {
        case 'chop': {
          // Diagonal timber hatchet raise -> crisp downward cleave snap.
          const snap = s > 0 ? Math.pow(s, 0.6) : -Math.pow(-s, 1.5);
          chestPitch += 0.12 * snap;
          chestYaw -= 0.22 * snap;
          armRPitch += -0.28 + 0.42 * snap;
          armRYaw -= 0.18 * snap;
          foreRBend += 0.22 * Math.max(0, -snap);
          pelvisDrop -= 0.025 * Math.max(0, snap);
          break;
        }
        case 'mine': {
          // High overhead pickaxe lift & weighted downward rock strike.
          const strike = Math.sin(cycle);
          chestPitch += 0.18 * strike;
          armRPitch += -0.38 + 0.52 * strike;
          armLPitch += -0.24 + 0.36 * strike;
          pelvisDrop -= 0.035 * Math.max(0, strike);
          headPitch += 0.08 * strike;
          break;
        }
        case 'reap': {
          // Low sweeping sickle/herb gather arc across the ground.
          chestPitch += 0.22 + 0.06 * s;
          chestYaw += 0.24 * c;
          pelvisDrop -= 0.065;
          thighLPitch -= 0.18;
          thighRPitch -= 0.18;
          shinLBend += 0.30;
          shinRBend += 0.30;
          armRYaw += 0.32 * c;
          break;
        }
        case 'knead': {
          // Baker rhythmic forward weight press & alternating dough fold.
          const press = Math.abs(s);
          chestPitch += 0.14 * press;
          pelvisDrop -= 0.022 * press;
          armLPitch += 0.12 * s;
          armRPitch -= 0.12 * s;
          headPitch += 0.12;
          break;
        }
        case 'weave': {
          // Alternating left-to-right loom shuttle throw.
          chestYaw += 0.18 * s;
          armLYaw += 0.26 * s;
          armRYaw += 0.26 * s;
          headYaw += 0.10 * s;
          break;
        }
        case 'pray': {
          // Quiet devotional bow & clasped hands at the Threefold Shrine.
          const calm = Math.sin(t * 1.2 + state.phase);
          chestPitch += 0.08 + 0.02 * calm;
          headPitch += 0.22 + 0.03 * calm;
          armLPitch -= 0.16;
          armRPitch -= 0.16;
          armLYaw -= 0.24;
          armRYaw += 0.24;
          foreLBend += 0.35;
          foreRBend += 0.35;
          break;
        }
        case 'sweep': {
          // Diagonal hearth/street broom sweep.
          chestYaw += 0.22 * s;
          chestPitch += 0.08;
          armLPitch += 0.14 * s;
          armRPitch -= 0.14 * s;
          armLYaw += 0.24 * s;
          armRYaw += 0.24 * s;
          break;
        }
        case 'ledger': {
          // Left forearm holds ledger/scale steady while right hand tallies entries.
          armLPitch -= 0.12;
          armLYaw -= 0.18;
          foreLBend += 0.32;
          armRPitch += 0.10 * s;
          armRYaw += 0.12 * c;
          headPitch += 0.14;
          break;
        }
        default:
          break;
      }
    }

    // Reed-punt poling & hull-balance kinematics (Rillbank Commons river travel).
    if (workStyle === 'punt') {
      const boatMotion = clamp(extras?.boatMotion ?? 0, 0, 1);
      state.puntPhase += safeDt * (1.6 + boatMotion * 2.4);
      const stroke = Math.sin(state.puntPhase);
      const push = Math.max(0, stroke);
      // Sea-legs balance & rhythmic pole plant -> push -> recovery.
      pelvisDrop -= 0.022 + 0.024 * push * boatMotion;
      thighLPitch -= 0.09 + 0.06 * push * boatMotion;
      thighRPitch -= 0.06;
      shinLBend += 0.16 + 0.08 * push * boatMotion;
      shinRBend += 0.11;
      chestPitch += 0.05 + boatMotion * (0.18 * push - 0.05 * (1 - push));
      chestYaw -= boatMotion * 0.14 * stroke;
      armRPitch -= 0.32 + boatMotion * (0.46 * (1 - push) + 0.18 * push);
      armLPitch -= 0.26 + boatMotion * (0.38 * (1 - push) + 0.14 * push);
      armRYaw += 0.12;
      armLYaw -= 0.16;
      foreRBend += 0.44 + 0.24 * push * boatMotion;
      foreLBend += 0.38 + 0.20 * push * boatMotion;
    }

    // Carried cargo stabilization (bread, rabbit stack, grain sack, cloth roll, herbs).
    if (extras?.carry) {
      const load = clamp((extras.carryCount ?? 1) * 0.25, 0.25, 1);
      armRPitch -= 0.34 + 0.10 * load;
      armRYaw += 0.14;
      armRRoll += 0.06;
      foreRBend += 0.56 + 0.12 * load;
      // Opposite shoulder counter-balances heavier bundles.
      chestRoll -= 0.045 * load;
      armLRoll -= 0.06 * load;
    }

    // Combat hit-recoil / block-shudder impulse.
    if (state.recoil > 0.005) {
      const wave = Math.sin(Math.min(1, state.recoil) * Math.PI * 0.5);
      chestPitch -= 0.24 * wave;
      chestYaw += 0.19 * wave * state.recoilSide;
      headPitch -= 0.18 * wave;
      armLRoll -= 0.16 * wave;
      armRRoll += 0.16 * wave;
      pelvisDrop -= 0.025 * wave;
    }

    // Natural articulated collapse when prone/incapacitated without a dedicated Fall clip.
    if (state.proneBlend > 0.005 && name !== 'down') {
      const p = state.proneBlend;
      thighLPitch -= 0.42 * p;
      thighRPitch -= 0.24 * p;
      shinLBend += 0.72 * p;
      shinRBend += 0.48 * p;
      chestPitch += 0.26 * p;
      headPitch += 0.18 * p;
      armLPitch -= 0.28 * p;
      armRPitch -= 0.18 * p;
      foreLBend += 0.45 * p;
      foreRBend += 0.32 * p;
    }

    // Apply layered transforms cleanly onto skeleton bones.
    if (bones.pelvis && Math.abs(pelvisDrop) > 0.0002) {
      bones.pelvis.bone.position.y += pelvisDrop;
    }
    if (bones.chest) {
      bones.chest.bone.quaternion.multiply(setDeltaEuler(chestPitch, chestYaw, chestRoll));
    }
    if (bones.head) {
      bones.head.bone.quaternion.multiply(setDeltaEuler(headPitch, headYaw, headRoll));
    }
    // UpperArms & Thighs are children of identity-oriented Chest/Pelvis: premultiply in parent space.
    if (bones.upperArmL && (armLPitch || armLYaw || armLRoll)) {
      bones.upperArmL.bone.quaternion.premultiply(setDeltaEuler(armLPitch, armLYaw, armLRoll));
    }
    if (bones.upperArmR && (armRPitch || armRYaw || armRRoll)) {
      bones.upperArmR.bone.quaternion.premultiply(setDeltaEuler(armRPitch, armRYaw, armRRoll));
    }
    // Forearms & Shins bend around their local X hinge axis.
    if (bones.forearmL && foreLBend) {
      bones.forearmL.bone.quaternion.multiply(_qDelta.setFromAxisAngle(_axisX, -foreLBend));
    }
    if (bones.forearmR && foreRBend) {
      bones.forearmR.bone.quaternion.multiply(_qDelta.setFromAxisAngle(_axisX, -foreRBend));
    }
    if (bones.thighL && thighLPitch) {
      bones.thighL.bone.quaternion.premultiply(setDeltaEuler(thighLPitch, 0, 0));
    }
    if (bones.thighR && thighRPitch) {
      bones.thighR.bone.quaternion.premultiply(setDeltaEuler(thighRPitch, 0, 0));
    }
    if (bones.shinL && shinLBend) {
      bones.shinL.bone.quaternion.multiply(_qDelta.setFromAxisAngle(_axisX, shinLBend));
    }
    if (bones.shinR && shinRBend) {
      bones.shinR.bone.quaternion.multiply(_qDelta.setFromAxisAngle(_axisX, shinRBend));
    }
  };
}
