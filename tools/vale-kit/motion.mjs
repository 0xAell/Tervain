// Motion for the kit's rigs: each clip is a pose as a function of time, sampled into keyframes when the model is
// written (glb.mjs). Clips play in place: walking and running move the feet against the ground under the body, and the
// game moves the body; `stride` says how far one cycle carries it. Rotations are Euler degrees on the bind frames
// (rig.mjs): x pitches (forward is positive for a spine, a nod, a knee), y turns toward the model's left, z rolls.
import { DEG, TAU } from './kit.mjs';
import { frameQuat, poseQuat, socketQuat } from './rig.mjs';

const wrap = (t) => t - Math.floor(t);

/**
 * A smooth curve through keys [[t, value], ...] with t in [0, 1] ascending from 0: cyclic when `loop`, else flat
 * beyond the ends. Between keys it is a cubic through its neighbours, so motion does not stop at every key.
 */
export function curve(keys, loop = false) {
  const n = keys.length;
  const key = (i) => {
    if (!loop) return keys[Math.min(n - 1, Math.max(0, i))];
    const k = keys[((i % n) + n) % n];
    return [k[0] + Math.floor(i / n), k[1]];
  };
  const slope = (i) => {
    if (!loop && (i <= 0 || i >= n - 1)) return 0;
    const [t0, v0] = key(i - 1), [t1, v1] = key(i + 1);
    return (v1 - v0) / (t1 - t0);
  };
  return (t) => {
    if (loop) t = wrap(t);
    else if (t <= keys[0][0]) return keys[0][1];
    else if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (i < (loop ? n : n - 1) - 1 && t >= key(i + 1)[0]) i++;
    if (loop && t < keys[0][0]) i = -1;
    const [t0, v0] = key(i), [t1, v1] = key(i + 1), h = t1 - t0, s = (t - t0) / h;
    const s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * slope(i) + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * h * slope(i + 1);
  };
}

/* ------------------------------------------------------------------ people */

/** A person's limbs in plain terms, as joint rotations. */
const arm = (side, forward, drop, elbow, twist = 0) => {
  const s = side === 'Left' ? 1 : -1;
  return { [`${side}UpperArm`]: [-forward, s * twist, -s * drop], [`${side}LowerArm`]: [0, -s * elbow, 0] };
};
const leg = (side, thigh, knee, foot, spread = 0) => {
  const s = side.endsWith('Left') ? 1 : -1;
  return { [`${side}UpperLeg`]: [-thigh, 0, s * spread], [`${side}LowerLeg`]: [knee, 0, 0], [`${side}Foot`]: [foot, 0, -s * spread] };
};

/**
 * The hand's turn that points what it holds: the socket's +Y (a tool's handle) along `handle` and its +Z (the working
 * edge) toward `edge`, both in the model's frame, whatever the arm above it is doing.
 */
function aim(rot, side, socket, handle, edge) {
  const parent = ['Hips', 'Spine', 'Chest', `${side}UpperArm`, `${side}LowerArm`].reduce((q, j) => q.multiply(poseQuat(rot[j])), poseQuat());
  return parent.invert().multiply(frameQuat(handle, edge)).multiply(socketQuat(socket).invert());
}

/**
 * How far the hips drop so the lowest foot rests on the ground: each leg as { thigh, knee, pitch, spread } with
 * `pitch` the foot's own tilt against the ground (toe down positive).
 */
function settle(b, legs) {
  let reach = -Infinity;
  for (const { thigh, knee, pitch = 0, spread = 0 } of legs) {
    const down = (b.thighLen * Math.cos(thigh * DEG) + b.shinLen * Math.cos((thigh - knee) * DEG)) * Math.cos(spread * DEG);
    const foot = b.ankle * Math.cos(pitch * DEG) + (pitch > 0 ? b.toe : b.heel) * Math.abs(Math.sin(pitch * DEG));
    reach = Math.max(reach, down + foot);
  }
  return reach - (b.thighLen + b.shinLen + b.ankle);
}

/** Both legs, standing: the feet flat, the knees soft. */
function stand(b, thigh = 4, knee = 8, spread = 3) {
  const rot = { ...leg('Left', thigh, knee, thigh - knee, spread), ...leg('Right', thigh, knee, thigh - knee, spread) };
  return { rot, dy: settle(b, [{ thigh, knee, spread }, { thigh, knee, spread }]) };
}

/** A gait: thigh, knee and foot-pitch curves over one leg's cycle (0 = heel strike), the other leg half a cycle on. */
function gait(b, p, { thigh, knee, pitch }) {
  const rot = {}, legs = [];
  let ahead = 0, behind = 0;
  for (const [side, offset] of [['Left', 0], ['Right', 0.5]]) {
    const q = wrap(p + offset), t = thigh(q), k = knee(q), f = pitch(q);
    Object.assign(rot, leg(side, t, k, f + t - k));
    legs.push({ thigh: t, knee: k, pitch: f });
  }
  for (let i = 0; i < 64; i++) {
    const q = i / 64, t = thigh(q), k = knee(q);
    const x = b.thighLen * Math.sin(t * DEG) + b.shinLen * Math.sin((t - k) * DEG);
    if (q < 0.6) { ahead = Math.max(ahead, x); behind = Math.min(behind, x); }
  }
  return { rot, dy: settle(b, legs), stride: 2 * (ahead - behind) };
}

/** Hanging hands bent a little toward the little finger, so a held tool leans forward and down, not straight out. */
const WRISTS = { LeftHand: [0, 38, 0], RightHand: [0, -38, 0] };

const WALK = { thigh: curve([[0, 24], [0.5, -17]], true), knee: curve([[0, 4], [0.12, 14], [0.32, 5], [0.55, 30], [0.72, 60], [0.9, 16]], true), pitch: curve([[0, -14], [0.14, 0], [0.42, 0], [0.6, 24], [0.74, 8], [0.88, -8]], true) };
const RUN = { thigh: curve([[0, 30], [0.38, -26], [0.62, -8], [0.86, 42]], true), knee: curve([[0, 22], [0.16, 38], [0.36, 22], [0.55, 80], [0.72, 112], [0.88, 58]], true), pitch: curve([[0, -6], [0.16, 0], [0.38, 34], [0.6, 30], [0.84, -8]], true) };

/** The clips every person has, fitted to a body from bodyOf (people.mjs) and its hand sockets. */
export function humanClips(b, sockets) {
  const grip = Object.fromEntries(sockets.map((s) => [s.joint.replace('Hand', ''), s]));
  const clips = [];
  const { rot: standRot, dy: standDy } = stand(b);

  clips.push({
    name: 'Idle', seconds: 2.4, loop: true, keys: 12,
    pose: (t) => {
      const p = t / 2.4, br = Math.sin(TAU * p);
      return {
        rot: {
          ...standRot, Spine: [1 + 0.5 * br, 0, 0], Chest: [1.5 + 1.2 * br, 0, 0], Neck: [-1, 0, 0], Head: [-2 + 1.5 * Math.sin(TAU * p + 1), 3 * Math.sin(TAU * p + 0.5), 0],
          ...arm('Left', 4 + 1.5 * br, 76 - 1.2 * br, 14), ...arm('Right', 4 + 1.5 * br, 76 - 1.2 * br, 14), ...WRISTS,
        },
        move: { Hips: [0, standDy - 0.004 * b.H * (1 - Math.cos(TAU * p)) * 0.5, 0] },
      };
    },
  });

  const walkStride = gait(b, 0, WALK).stride;
  clips.push({
    name: 'Walk', seconds: 1, loop: true, keys: 16, stride: walkStride,
    pose: (t) => {
      const p = wrap(t), c = Math.cos(TAU * p), s = Math.sin(TAU * p), { rot, dy } = gait(b, p, WALK);
      const swing = (side) => (side === 'Left' ? -16 * c : 16 * c);
      return {
        rot: {
          ...rot, Hips: [0, -6 * c, 4 * s], Spine: [3, 2 * c, -2 * s], Chest: [2, 6 * c, -2 * s], Neck: [0, -3 * c, 0], Head: [-2 + Math.cos(2 * TAU * p), -3 * c, 0],
          ...arm('Left', swing('Left'), 78, 18 + Math.max(0, swing('Left')) * 0.8), ...arm('Right', swing('Right'), 78, 18 + Math.max(0, swing('Right')) * 0.8), ...WRISTS,
        },
        move: { Hips: [0, dy, 0] },
      };
    },
  });

  const runStride = gait(b, 0, RUN).stride * 1.25;
  clips.push({
    name: 'Run', seconds: 0.64, loop: true, keys: 16, stride: runStride,
    pose: (t) => {
      const p = wrap(t / 0.64), c = Math.cos(TAU * p), s = Math.sin(TAU * p), { rot, dy } = gait(b, p, RUN);
      // Off the ground between strides: the body rises after each push.
      const lift = 0.035 * b.H * Math.max(0, Math.sin(TAU * (2 * p - 0.42)));
      return {
        rot: {
          ...rot, Hips: [0, -9 * c, 4 * s], Spine: [8, 3 * c, -2 * s], Chest: [6, 9 * c, -2 * s], Neck: [-4, -4 * c, 0], Head: [-6, -4 * c, 0],
          ...arm('Left', -34 * c, 74, 84 + 12 * c), ...arm('Right', 34 * c, 74, 84 - 12 * c),
        },
        move: { Hips: [0, dy + lift - 0.02 * b.H, 0] },
      };
    },
  });

  // One overhead stroke with the right hand: lift, strike, follow through. It serves an axe, a pick, a hammer or a blade.
  // `tilt` is where the handle points, in degrees above the way the person faces: up and back over the shoulder at the
  // top, level at the strike; the edge leads.
  const sw = {
    tilt: curve([[0, -42], [0.36, 150], [0.52, -8], [0.7, -46], [1, -42]]),
    rf: curve([[0, 4], [0.36, 168], [0.52, 42], [0.7, 30], [1, 4]]), rd: curve([[0, 76], [0.36, 82], [0.52, 78], [1, 76]]), re: curve([[0, 14], [0.36, 104], [0.52, 6], [0.7, 18], [1, 14]]),
    lf: curve([[0, 4], [0.36, 42], [0.52, 22], [1, 4]]), le: curve([[0, 14], [0.36, 72], [0.52, 40], [1, 14]]), ld: curve([[0, 76], [0.36, 68], [1, 76]]),
    lean: curve([[0, 1], [0.36, -12], [0.52, 16], [0.72, 10], [1, 1]]), turn: curve([[0, 0], [0.36, -14], [0.52, 10], [1, 0]]),
    nod: curve([[0, -2], [0.36, -8], [0.52, 10], [1, -2]]), knee: curve([[0, 8], [0.36, 12], [0.54, 26], [1, 8]]),
  };
  clips.push({
    name: 'Swing', seconds: 1.1, loop: false, keys: 22,
    pose: (t) => {
      const u = t / 1.1, k = sw.knee(u), legs = stand(b, k / 2, k, 4), a = sw.tilt(u) * DEG;
      const rot = {
        ...legs.rot, Spine: [sw.lean(u) * 0.4, sw.turn(u) * 0.4, 0], Chest: [sw.lean(u) * 0.6, sw.turn(u) * 0.6, 0], Head: [sw.nod(u), -sw.turn(u) * 0.5, 0],
        ...arm('Right', sw.rf(u), sw.rd(u), sw.re(u)), ...arm('Left', sw.lf(u), sw.ld(u), sw.le(u)), LeftHand: WRISTS.LeftHand,
      };
      rot.RightHand = aim(rot, 'Right', grip.Right, [0, Math.sin(a), Math.cos(a)], [0, -Math.cos(a), Math.sin(a)]);
      return { rot, move: { Hips: [0, legs.dy, 0] } };
    },
  });

  clips.push({
    name: 'Talk', seconds: 2.4, loop: true, keys: 16,
    pose: (t) => {
      const p = t / 2.4, w = Math.sin(TAU * p), w2 = Math.sin(2 * TAU * p);
      return {
        rot: {
          ...standRot, Spine: [1, 2 * w, 0], Chest: [1, 3 * w, 0], Head: [-1 + 3 * Math.sin(2 * TAU * p + 0.6), 6 * w, 2 * w],
          ...arm('Right', 30 + 8 * w, 68, 72 + 14 * w2, 10), RightHand: [0, 0, -10 + 12 * w2], ...arm('Left', 8 - 4 * w, 74, 22 + 6 * w),
        },
        move: { Hips: [0, standDy, 0] },
      };
    },
  });

  // On a bench or a log about 0.43 m high (the kit's bench-log): the seat is under the origin, the feet ahead of it,
  // so the game puts the person where the seat is.
  const sitThigh = 72, sitKnee = 88, sitDy = settle(b, [{ thigh: sitThigh, knee: sitKnee }]);
  clips.push({
    name: 'Sit', seconds: 3, loop: true, keys: 8, seat: +(b.hipJoint + sitDy - 0.085 * b.H).toFixed(3),
    pose: (t) => {
      const br = Math.sin((TAU * t) / 3);
      return {
        rot: {
          ...leg('Left', sitThigh, sitKnee, sitThigh - sitKnee, 6), ...leg('Right', sitThigh, sitKnee, sitThigh - sitKnee, 6),
          Spine: [6 + 0.6 * br, 0, 0], Chest: [4 + 1.2 * br, 0, 0], Head: [-6, 0, 0],
          ...arm('Left', 32, 72, 58), ...arm('Right', 32, 72, 58),
        },
        move: { Hips: [0, sitDy, 0] },
      };
    },
  });

  const hit = { lean: curve([[0, 1], [0.24, -16], [1, 1]]), head: curve([[0, -2], [0.24, -15], [1, -2]]), arm: curve([[0, 0], [0.24, 1], [1, 0]]), knee: curve([[0, 8], [0.3, 24], [1, 8]]), back: curve([[0, 0], [0.24, -0.06], [1, 0]]) };
  clips.push({
    name: 'Hit', seconds: 0.5, loop: false, keys: 10,
    pose: (t) => {
      const u = t / 0.5, a = hit.arm(u), k = hit.knee(u), legs = stand(b, k / 2, k, 4);
      return {
        rot: { ...legs.rot, Spine: [hit.lean(u) * 0.4, 4 * a, 0], Chest: [hit.lean(u) * 0.6, 6 * a, 0], Head: [hit.head(u), 0, 6 * a], ...arm('Left', 4 - 16 * a, 76 - 22 * a, 14 + 30 * a), ...arm('Right', 4 - 12 * a, 76 - 18 * a, 14 + 26 * a), ...WRISTS },
        move: { Hips: [0, legs.dy, hit.back(u) * b.H] },
      };
    },
  });

  // Knees go, then the body falls back and lies on the ground, the feet where it stood.
  const down = {
    hipTilt: curve([[0, 0], [0.22, 8], [0.62, -58], [0.82, -90], [0.9, -86], [1, -88]]),
    hipY: curve([[0, 0], [0.22, -0.16], [0.62, -0.5], [0.82, -0.75], [0.9, -0.72], [1, -0.745]]),
    hipZ: curve([[0, 0], [0.22, -0.04], [0.62, -0.42], [0.82, -0.62], [1, -0.64]]),
    thigh: curve([[0, 4], [0.22, 34], [0.62, 20], [0.82, 6], [1, 8]]), knee: curve([[0, 8], [0.22, 66], [0.62, 40], [0.82, 12], [1, 16]]),
    lean: curve([[0, 1], [0.22, 22], [0.62, 6], [0.82, -4], [1, 0]]), head: curve([[0, -2], [0.22, 18], [0.62, -10], [0.82, 4], [1, 2]]),
    spread: curve([[0, 0], [0.5, 0.4], [0.82, 1], [1, 1]]),
  };
  clips.push({
    name: 'Down', seconds: 1.4, loop: false, keys: 28,
    pose: (t) => {
      const u = t / 1.4, a = down.spread(u), th = down.thigh(u), kn = down.knee(u);
      const rot = {
        Hips: [down.hipTilt(u), 0, 0], Spine: [down.lean(u) * 0.5, 0, 0], Chest: [down.lean(u) * 0.5, 0, 0], Head: [down.head(u), 28 * a, 0],
        ...leg('Left', th, kn, th - kn, 4 + 6 * a), ...leg('Right', th * 0.7, kn * 0.6, (th - kn) * 0.6, 4 + 3 * a),
        ...arm('Left', 4 - 30 * a, 76 - 50 * a, 14 + 20 * a), ...arm('Right', 4 + 10 * a, 76 - 62 * a, 14 + 30 * a),
      };
      // The hands open out on the ground: whatever they hold comes to lie flat beside the body.
      for (const [side, s] of [['Left', 1], ['Right', -1]]) rot[`${side}Hand`] = poseQuat(WRISTS[`${side}Hand`]).slerp(aim(rot, side, grip[side], [0.6 * s, 0, 0.8], [0.8 * s, 0, -0.6]), a);
      return { rot, move: { Hips: [0, down.hipY(u) * b.H, down.hipZ(u) * b.H] } };
    },
  });
  return clips;
}


/* ------------------------------------------------------------------ beasts */

const LEGS4 = ['FrontLeft', 'FrontRight', 'BackLeft', 'BackRight'];
const WALK4 = {
  thigh: curve([[0, 16], [0.62, -16], [0.8, -4], [0.92, 12]], true), knee: curve([[0, 6], [0.3, 10], [0.6, 8], [0.74, 46], [0.88, 26]], true),
  pitch: curve([[0, -4], [0.12, 0], [0.55, 0], [0.7, 22], [0.86, 4]], true), duty: 0.62,
};
const TROT4 = {
  thigh: curve([[0, 24], [0.42, -24], [0.62, -10], [0.82, 16]], true), knee: curve([[0, 10], [0.2, 18], [0.42, 12], [0.6, 70], [0.8, 36]], true),
  pitch: curve([[0, -2], [0.15, 0], [0.4, 20], [0.58, 30], [0.85, -6]], true), duty: 0.42,
};

/**
 * The clips of a four-legged beast from its measures (creatures.mjs): `front` and `back` give each pair's hip, knee and
 * ankle heights. Legs bend as a person's do; the body drops so the lowest foot is on the ground.
 */
export function beastClips(B) {
  const lens = (legName) => {
    const l = legName.startsWith('Front') ? B.front : B.back;
    return { thigh: l.top - l.knee, shin: l.knee - l.ankle, ankle: l.ankle };
  };
  const reach = (L, { thigh, knee, pitch = 0, spread = 0 }) =>
    (L.thigh * Math.cos(thigh * DEG) + L.shin * Math.cos((thigh - knee) * DEG)) * Math.cos(spread * DEG) + L.ankle * Math.cos(pitch * DEG) + (pitch > 0 ? B.toe : B.heel) * Math.abs(Math.sin(pitch * DEG));
  /** Legs { FrontLeft: { thigh, knee, pitch }, ... } as joint rotations, and the drop that puts the lowest foot down. */
  const legs4 = (legs) => {
    const rot = {};
    let dy = -Infinity;
    for (const [name, p] of Object.entries(legs)) {
      Object.assign(rot, leg(name, p.thigh, p.knee, (p.pitch ?? 0) + p.thigh - p.knee, p.spread ?? 0));
      const L = lens(name);
      dy = Math.max(dy, reach(L, p) - (L.thigh + L.shin + L.ankle));
    }
    return { rot, dy };
  };
  const rest = (thigh = 3, knee = 6) => Object.fromEntries(LEGS4.map((n) => [n, { thigh, knee }]));
  /** A gait: each leg its own phase of one cycle; the body moves a stride in one cycle. */
  const gait4 = (p, g, phase) => legs4(Object.fromEntries(LEGS4.map((n) => {
    const q = wrap(p + phase[n]);
    return [n, { thigh: g.thigh(q), knee: g.knee(q), pitch: g.pitch(q) }];
  })));
  const strideOf = (g) => {
    const L = lens('FrontLeft');
    let ahead = -Infinity, behind = Infinity;
    for (let i = 0; i < 64; i++) {
      const q = (i / 64) * g.duty, t = g.thigh(q), k = g.knee(q), x = L.thigh * Math.sin(t * DEG) + L.shin * Math.sin((t - k) * DEG);
      ahead = Math.max(ahead, x); behind = Math.min(behind, x);
    }
    return (ahead - behind) / g.duty;
  };
  const clips = [];

  clips.push({
    name: 'Idle', seconds: 3, loop: true, keys: 12,
    pose: (t) => {
      const p = t / 3, br = Math.sin(TAU * p), { rot, dy } = legs4(rest());
      return {
        rot: { ...rot, Spine: [0.8 * br, 0, 0], Chest: [-1.2 * br, 0, 0], Neck: [2, 6 * Math.sin(TAU * p + 0.4), 0], Head: [3 + 3 * Math.sin(TAU * p + 1.2), 6 * Math.sin(TAU * p + 0.8), 2 * Math.sin(TAU * p)], Jaw: [3 + 3 * Math.max(0, br), 0, 0], Tail: [6, 14 * Math.sin(TAU * p), 0], TailTip: [4, 10 * Math.sin(TAU * p - 0.8), 0] },
        move: { Hips: [0, dy - 0.006 * (1 - Math.cos(TAU * p)), 0] },
      };
    },
  });

  // A walk in four beats: left hind, left fore, right hind, right fore.
  const walkPhase = { BackLeft: 0, FrontLeft: 0.75, BackRight: 0.5, FrontRight: 0.25 };
  clips.push({
    name: 'Walk', seconds: 1.2, loop: true, keys: 16, stride: strideOf(WALK4),
    pose: (t) => {
      const p = wrap(t / 1.2), c = Math.cos(TAU * p), s = Math.sin(TAU * p), { rot, dy } = gait4(p, WALK4, walkPhase);
      return {
        rot: { ...rot, Spine: [0, 3 * c, 1.5 * s], Chest: [0, 2 * c, -2 * s], Neck: [0, -2 * c, 0], Head: [4 + 2 * Math.cos(2 * TAU * p), -3 * c, 0], Jaw: [3, 0, 0], Tail: [4, 12 * s, 0], TailTip: [4, 10 * Math.sin(TAU * p - 0.9), 0] },
        move: { Hips: [0, dy, 0] },
      };
    },
  });

  // A heavy trot, diagonal legs together, off the ground between beats.
  const trotPhase = { FrontLeft: 0, BackRight: 0, FrontRight: 0.5, BackLeft: 0.5 };
  clips.push({
    name: 'Run', seconds: 0.6, loop: true, keys: 16, stride: strideOf(TROT4) * 1.15,
    pose: (t) => {
      const p = wrap(t / 0.6), { rot, dy } = gait4(p, TROT4, trotPhase), bounce = Math.sin(2 * TAU * p);
      return {
        rot: { ...rot, Spine: [2 * bounce, 0, 0], Chest: [-3 * bounce, 0, 0], Neck: [-4, 0, 0], Head: [10 + 4 * bounce, 0, 0], Jaw: [6, 0, 0], Tail: [-10 + 6 * bounce, 0, 0], TailTip: [-6, 0, 0] },
        move: { Hips: [0, dy + 0.03 * Math.max(0, Math.sin(2 * TAU * (p - 0.18))), 0] },
      };
    },
  });

  // Head down, gather, then a lunge with the tusks swept up through whatever is in front.
  const atk = {
    dz: curve([[0, 0], [0.28, -0.12], [0.42, 0.38], [0.6, 0.3], [1, 0]]), crouch: curve([[0, 6], [0.28, 30], [0.42, 12], [0.6, 14], [1, 6]]),
    head: curve([[0, 3], [0.28, 26], [0.4, 10], [0.5, -30], [0.66, -14], [1, 3]]), jaw: curve([[0, 3], [0.36, 6], [0.48, 24], [0.7, 10], [1, 3]]),
    tail: curve([[0, 6], [0.28, 30], [0.5, -12], [1, 6]]),
  };
  clips.push({
    name: 'Attack', seconds: 1.2, loop: false, keys: 24,
    pose: (t) => {
      const u = t / 1.2, dz = atk.dz(u), k = atk.crouch(u);
      // The feet stay where they stand while the body moves over them.
      const legs = Object.fromEntries(LEGS4.map((n) => {
        const L = lens(n), lean = -Math.asin(Math.max(-0.9, Math.min(0.9, dz / (L.thigh + L.shin)))) / DEG;
        return [n, { thigh: lean + k / 2, knee: k }];
      }));
      const { rot, dy } = legs4(legs);
      return {
        rot: { ...rot, Spine: [-dz * 8, 0, 0], Chest: [4 - dz * 6, 0, 0], Neck: [atk.head(u) * 0.35, 0, 0], Head: [atk.head(u) * 0.65, 0, 0], Jaw: [atk.jaw(u), 0, 0], Tail: [atk.tail(u), 0, 0], TailTip: [atk.tail(u) * 0.5, 0, 0] },
        move: { Hips: [0, dy, dz] },
      };
    },
  });

  const hit = { jolt: curve([[0, 0], [0.22, 1], [1, 0]]) };
  clips.push({
    name: 'Hit', seconds: 0.5, loop: false, keys: 10,
    pose: (t) => {
      const a = hit.jolt(t / 0.5), { rot, dy } = legs4(rest(3, 6 + 18 * a));
      return {
        rot: { ...rot, Spine: [-3 * a, 0, 4 * a], Chest: [-5 * a, 0, 5 * a], Neck: [-8 * a, 0, 0], Head: [3 - 14 * a, 8 * a, 0], Jaw: [3 + 16 * a, 0, 0], Tail: [6 - 24 * a, 0, 0] },
        move: { Hips: [0, dy, -0.08 * a] },
      };
    },
  });

  // The forelegs go, then the hind ones; it settles on its belly and rolls onto its side.
  const fall = {
    y: curve([[0, 0], [0.3, -0.12], [0.6, -0.4], [0.8, -0.43], [1, -0.42]]), roll: curve([[0, 0], [0.55, 4], [0.85, 74], [1, 70]]),
    chest: curve([[0, 0], [0.3, 12], [0.6, 2], [1, 0]]), head: curve([[0, 3], [0.3, 14], [0.6, 20], [0.85, 6], [1, 10]]), jaw: curve([[0, 3], [0.6, 8], [1, 18]]),
    ft: curve([[0, 3], [0.3, 40], [0.6, 50], [1, 24]]), fk: curve([[0, 6], [0.3, 84], [0.6, 104], [1, 46]]),
    bt: curve([[0, 3], [0.3, 8], [0.6, 40], [1, 18]]), bk: curve([[0, 6], [0.3, 18], [0.6, 92], [1, 40]]),
  };
  clips.push({
    name: 'Down', seconds: 1.6, loop: false, keys: 32,
    pose: (t) => {
      const u = t / 1.6, rot = {};
      for (const n of LEGS4) {
        const f = n.startsWith('Front'), th = f ? fall.ft(u) : fall.bt(u), kn = f ? fall.fk(u) : fall.bk(u);
        Object.assign(rot, leg(n, th, kn, th - kn, 6 * (fall.roll(u) / 70)));
      }
      return {
        rot: { ...rot, Hips: [0, 0, fall.roll(u)], Chest: [fall.chest(u), 0, 0], Neck: [fall.head(u) * 0.4, 0, 0], Head: [fall.head(u) * 0.6, 0, -fall.roll(u) * 0.2], Jaw: [fall.jaw(u), 0, 0], Tail: [-10 * (fall.roll(u) / 70), 0, 0] },
        move: { Hips: [0, fall.y(u), 0] },
      };
    },
  });
  return clips;
}
