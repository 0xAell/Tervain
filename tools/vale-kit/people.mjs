// People for the Vale 3D kit: the wanderer, the residents of the coast and the toll-jumpers who hold the ford, all on
// one humanoid rig with the same clips (motion.mjs). Chunky cel-shaded forms: a large head, short sturdy limbs, mitten
// hands, heavy boots, cloth in flat dyes. Each look follows the person's colours in data/game/residents.json and the
// cut of the game's outfits (src/presentation/human/outfits.ts), restyled for the kit; nothing here reads those files
// when it builds.
import * as THREE from 'three';
import { chain, grounded, loft, panel, Rigged, shell } from './rig.mjs';
import { humanClips } from './motion.mjs';

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const BUILDS = {
  man: { shoulder: 1, waist: 0.95, hip: 0.94 },
  woman: { shoulder: 0.9, waist: 0.84, hip: 1.02 },
  neutral: { shoulder: 0.95, waist: 0.9, hip: 0.98 },
};

/** How much larger than life the head is drawn: the kit's people are a little more head than a real body. */
const HEAD = 1.12;

/**
 * The measures of a person `height` and `girth` times the kit's standard one, about 1.7 m to the crown: heights of
 * the body's landmarks, where the joints sit, the head's size and place.
 */
export function bodyOf({ height = 1, girth = 1, build = 'man' }) {
  const H = height, G = girth, B = BUILDS[build], y = (v) => v * H;
  const b = {
    H, G, B, build, K: H * HEAD,
    ankle: y(0.095), knee: y(0.425), crotch: y(0.7), hipJoint: y(0.76), hips: y(0.8), waist: y(0.85), spine: y(0.9), belly: y(0.95),
    chest: y(1.04), upper: y(1.16), shoulderY: y(1.235), neck: y(1.285), neckBase: y(1.3), head: y(1.35),
  };
  b.shoulderX = (0.194 * G * B.shoulder + 0.014) * H;
  b.elbowX = b.shoulderX + 0.215 * H;
  b.wristX = b.elbowX + 0.19 * H;
  b.legX = 0.098 * Math.sqrt(G) * B.hip * H;
  b.thighLen = b.hipJoint - b.knee;
  b.shinLen = b.knee - b.ankle;
  b.toe = 0.18 * H;
  b.heel = 0.075 * H;
  b.headR = [0.142 * b.K, 0.158 * b.K, 0.148 * b.K];
  b.headAt = [0, b.head + 0.148 * b.K, 0.007 * H];
  /** The front of the head, as z, a little left (x) and above (dy) its centre. */
  b.face = (x, dy) => b.headAt[2] + b.headR[2] * Math.sqrt(Math.max(0, 1 - (x / b.headR[0]) ** 2 - (dy / b.headR[1]) ** 2));
  b.top = b.headAt[1] + b.headR[1];
  return b;
}

/** Joints named as Unity's humanoid bones, so an avatar maps them without help. */
function humanJoints(b) {
  const J = (name, parent, at) => ({ name, parent, at });
  const joints = [J('Root', null, [0, 0, 0]), J('Hips', 'Root', [0, b.hips, 0]), J('Spine', 'Hips', [0, b.spine, 0]), J('Chest', 'Spine', [0, b.chest, 0]), J('Neck', 'Chest', [0, b.neck, 0]), J('Head', 'Neck', [0, b.head, 0])];
  for (const [side, s] of [['Left', 1], ['Right', -1]])
    joints.push(J(`${side}UpperArm`, 'Chest', [s * b.shoulderX, b.shoulderY, 0]), J(`${side}LowerArm`, `${side}UpperArm`, [s * b.elbowX, b.shoulderY, 0]), J(`${side}Hand`, `${side}LowerArm`, [s * b.wristX, b.shoulderY, 0]));
  for (const [side, s] of [['Left', 1], ['Right', -1]])
    joints.push(J(`${side}UpperLeg`, 'Hips', [s * b.legX, b.hipJoint, 0]), J(`${side}LowerLeg`, `${side}UpperLeg`, [s * b.legX, b.knee, 0]), J(`${side}Foot`, `${side}LowerLeg`, [s * b.legX, b.ankle, 0]));
  return joints;
}

/**
 * Where held things go: in the fist, turned so that a kit tool (grip at its origin, handle along +Y, working edge
 * toward +Z) leaves the fist on the thumb side with its edge toward the fingertips, as an axe is held. The handle
 * crosses the palm on a slant, leaning toward the fingertips by GRIP_SLANT.
 */
const GRIP_SLANT = 20;
const handSockets = (b) =>
  ['Left', 'Right'].map((side, i) => {
    const s = i ? -1 : 1, a = (GRIP_SLANT * Math.PI) / 180;
    const basis = { y: [s * Math.sin(a), 0, Math.cos(a)], z: [s * Math.cos(a), 0, -Math.sin(a)] };
    return { name: `Socket_${side}Hand`, joint: `${side}Hand`, at: [s * (b.wristX + 0.06 * b.H), b.shoulderY - 0.004 * b.H, 0.01 * b.H], basis };
  });

/* ------------------------------------------------------------------ shapes of the body */

function torsoSections(b, grow = 0) {
  const { H, G, B } = b, gz = G ** 0.75;
  return [
    [b.crotch, 0.148 * G * B.hip, 0.104 * gz, -0.005], [b.hipJoint, 0.17 * G * B.hip, 0.12 * gz, -0.008], [b.waist, 0.16 * G * B.waist, 0.117 * gz, 0],
    [b.belly, 0.166 * G * B.waist, 0.124 * gz, 0.004], [b.chest + 0.02 * H, 0.186 * G * B.shoulder, 0.134 * gz, 0.008], [b.upper, 0.194 * G * B.shoulder, 0.13 * gz, 0.006],
    [b.shoulderY + 0.01 * H, 0.172 * G * B.shoulder, 0.11 * gz, 0], [b.neckBase, 0.088 * Math.sqrt(G), 0.075, -0.004],
  ].map(([y, rx, rz, z]) => ({ y, rx: rx * H + grow, rz: rz * H + grow, z: z * H }));
}

/** The torso's half-width, half-depth and centre at a height. */
function torsoAt(b, y) {
  const s = torsoSections(b);
  if (y <= s[0].y) return s[0];
  for (let i = 1; i < s.length; i++)
    if (y <= s[i].y) {
      const t = (y - s[i - 1].y) / (s[i].y - s[i - 1].y), mix = (k) => s[i - 1][k] + t * (s[i][k] - s[i - 1][k]);
      return { y, rx: mix('rx'), rz: mix('rz'), z: mix('z') };
    }
  return s.at(-1);
}

const armProfile = (b) => {
  const k = b.H * b.G ** 0.6, H = b.H;
  return [[b.shoulderX - 0.08 * H, 0.062 * k], [b.shoulderX - 0.01 * H, 0.071 * k], [b.shoulderX + 0.09 * H, 0.066 * k], [b.elbowX, 0.058 * k], [b.elbowX + 0.09 * H, 0.056 * k], [b.wristX, 0.047 * k]];
};
const legProfile = (b) => {
  const k = b.H * b.G ** 0.55, H = b.H;
  return [[-(b.hipJoint + 0.06 * H), 0.08 * k], [-(b.hipJoint - 0.02 * H), 0.096 * k], [-(b.knee + 0.11 * H), 0.082 * k], [-b.knee, 0.072 * k], [-(b.knee - 0.11 * H), 0.07 * k], [-(b.ankle + 0.025 * H), 0.058 * k]];
};

/** A profile [[s, r], ...] cut to [s0, s1], the ends interpolated. */
function cut(profile, s0, s1) {
  const at = (s) => {
    if (s <= profile[0][0]) return profile[0][1];
    for (let i = 1; i < profile.length; i++) if (s <= profile[i][0]) return profile[i - 1][1] + ((s - profile[i - 1][0]) / (profile[i][0] - profile[i - 1][0])) * (profile[i][1] - profile[i - 1][1]);
    return profile.at(-1)[1];
  };
  return [s0, ...profile.map(([s]) => s).filter((s) => s > s0 + 1e-4 && s < s1 - 1e-4), s1].map((s) => [s, at(s)]);
}

/** The skin weights of a body: torso, arms, legs and the cloth that hangs below the waist. */
function skinsOf(b) {
  const H = b.H;
  const torso = chain([['Hips', -9], ['Spine', b.spine], ['Chest', b.chest], ['Neck', b.neck], ['Head', b.head]], (p) => p[1], [0.05 * H, 0.06 * H, 0.035 * H, 0.02 * H]);
  const arm = (side) => {
    const s = side === 'Left' ? 1 : -1;
    return chain([['Chest', -9], [`${side}UpperArm`, b.shoulderX - 0.03 * H], [`${side}LowerArm`, b.elbowX], [`${side}Hand`, b.wristX]], (p) => s * p[0], [0.045 * H, 0.045 * H, 0.02 * H]);
  };
  const leg = (side) => chain([['Hips', -9], [`${side}UpperLeg`, -(b.hipJoint + 0.03 * H)], [`${side}LowerLeg`, -b.knee], [`${side}Foot`, -b.ankle]], (p) => -p[1], [0.04 * H, 0.045 * H, 0.02 * H]);
  // Cloth below the waist follows the thighs more the lower it hangs, each side its own leg.
  const skirt = (p) => {
    const follow = 0.8 * smoothstep(b.hips, b.knee, p[1]), left = smoothstep(-0.07 * H, 0.07 * H, p[0]);
    return [['Hips', 1 - follow], ['LeftUpperLeg', follow * left], ['RightUpperLeg', follow * (1 - left)]];
  };
  return { torso, arm, leg, skirt, garment: (p) => (p[1] >= b.hips ? torso(p) : skirt(p)) };
}

/** The height a hem reaches, as a share of the leg below the hip joint. */
const hemAt = (b, share) => b.hipJoint - share * (b.hipJoint - b.ankle);

/* ------------------------------------------------------------------ a person */

/**
 * Builds a person from a look: build, height and girth; skin, hair, cut and beard; a shirt, an outer garment with its
 * hem (a share of the leg below the hip) and sleeves; trousers, footwear, belt; and what else they wear or carry.
 */
export function person(spec) {
  const b = bodyOf(spec), H = b.H, G = b.G, K = b.K;
  const m = new Rigged(spec.id, { seed: spec.seed, rig: 'humanoid', joints: humanJoints(b), sockets: handSockets(b) });
  const S = skinsOf(b);
  const outer = spec.outer ?? null;
  const [, hy, hz] = b.headAt;

  // Torso: the outer garment, or the shirt where the garment is a vest or there is none.
  const torsoMat = !outer || outer.kind === 'vest' ? spec.shirt : outer.mat;
  m.add(torsoMat, loft(torsoSections(b), 12, { square: 2.6 }), { skin: S.torso, shade: 'smooth' });
  if (outer?.kind === 'vest') m.add(outer.mat, panel(torsoSections(b, 0.009 * H).slice(1, 7), 9, [0.5, 5.78]), { skin: S.torso, shade: 'smooth' });
  // The shirt shows in a V at the open neck of a tunic or a jerkin.
  if (outer && ['tunic', 'jerkin'].includes(outer.kind)) {
    const vee = [[b.neckBase, 0.58], [b.shoulderY + 0.01 * H, 0.4], [b.shoulderY - 0.03 * H, 0.2], [b.upper + 0.012 * H, 0.025]].map(([y, a]) => {
      const t = torsoAt(b, y);
      return { y, rx: t.rx + 0.005 * H, rz: t.rz + 0.005 * H, z: t.z, arc: [-a, a] };
    });
    m.add(spec.shirt, loft(vee, 4, { square: 2.6, arc: [-1, 1] }), { skin: S.torso, shade: 'smooth' });
  }
  m.add(spec.skin, loft([{ y: b.neckBase - 0.01 * H, rx: 0.06 * H * G ** 0.3, rz: 0.058 * H * G ** 0.3 }, { y: b.head + 0.07 * H, rx: 0.055 * H, rz: 0.055 * H }], 8), { skin: S.torso, shade: 'smooth' });
  if (outer?.collar) m.add(outer.mat, loft([{ y: b.neckBase - 0.012 * H, rx: 0.104 * H * G ** 0.5, rz: 0.092 * H }, { y: b.neckBase + 0.075 * H, rx: 0.082 * H, rz: 0.079 * H }], 10, { capTop: false, capBottom: false }), { skin: S.torso, shade: 'smooth' });

  // Below the waist: the garment's skirt, out over the legs, with its trim.
  if (outer && outer.hem > 0.15) {
    const hemY = hemAt(b, outer.hem), hip = torsoAt(b, b.hipJoint), w = torsoAt(b, b.waist + 0.07 * H), flare = 0.02 * H + 0.11 * H * outer.hem;
    const secs = [{ y: b.waist + 0.07 * H, rx: w.rx + 0.012 * H, rz: w.rz + 0.012 * H, z: w.z }, { y: b.hipJoint, rx: hip.rx + 0.016 * H, rz: hip.rz + 0.016 * H, z: hip.z }, { y: hemY, rx: hip.rx + flare, rz: hip.rz + flare * 0.9, z: -0.005 * H }];
    m.add(outer.mat, panel(secs, 14, [0, 2 * Math.PI], 0.008 * H), { skin: S.garment, shade: 'smooth' });
    if (outer.trim) {
      const end = secs.at(-1), up = { ...end, y: hemY + 0.035 * H, rx: end.rx - flare * 0.06, rz: end.rz - flare * 0.05 };
      m.add(outer.trim, panel([{ ...up, rx: up.rx + 0.005 * H, rz: up.rz + 0.005 * H }, { ...end, rx: end.rx + 0.005 * H, rz: end.rz + 0.005 * H }], 14, [0, 2 * Math.PI], 0.01 * H), { skin: S.garment, shade: 'smooth' });
    }
  }

  // Arms: sleeves of the garment or the shirt, rolled sleeves show the forearm; mitten hands with a thumb.
  for (const side of ['Left', 'Right']) {
    const s = side === 'Left' ? 1 : -1, prof = armProfile(b);
    const tube = (material, s0, s1, grow = 0) => {
      const secs = cut(prof, s0, s1).map(([at, r]) => ({ y: at, rx: r + grow, rz: r + grow }));
      m.add(material, loft(secs, 8, { square: 2.2 }), { at: [0, b.shoulderY, 0], rot: [0, 0, -s * 90], skin: S.arm(side), shade: 'smooth' });
    };
    const sleeveMat = outer && outer.sleeve !== 'none' ? outer.mat : spec.shirt;
    const rolled = (!outer || outer.sleeve === 'none') && spec.sleeve === 'rolled';
    const start = prof[0][0];
    if (rolled) {
      tube(sleeveMat, start, b.elbowX + 0.02 * H);
      tube(spec.skin, b.elbowX - 0.01 * H, b.wristX + 0.01 * H);
      tube(sleeveMat, b.elbowX - 0.02 * H, b.elbowX + 0.025 * H, 0.012 * H);
    } else if (outer?.sleeve === 'wide') {
      tube(sleeveMat, start, b.elbowX + 0.06 * H);
      const cuff = cut(prof, b.elbowX + 0.04 * H, b.wristX - 0.01 * H).map(([at, r], i, all) => ({ y: at, rx: r + 0.008 * H + (0.05 * H * i) / (all.length - 1), rz: r + 0.008 * H + (0.05 * H * i) / (all.length - 1) }));
      m.add(sleeveMat, panel(cuff, 10, [0, 2 * Math.PI], 0.008 * H), { at: [0, b.shoulderY, 0], rot: [0, 0, -s * 90], skin: S.arm(side), shade: 'smooth' });
      tube(spec.skin, b.wristX - 0.08 * H, b.wristX + 0.01 * H);
    } else {
      tube(sleeveMat, start, b.wristX + 0.005 * H);
      if (outer && outer.sleeve !== 'none' && outer.trim) tube(outer.trim, b.wristX - 0.035 * H, b.wristX + 0.004 * H, 0.008 * H);
    }
    if (spec.bracers) tube(spec.bracers, b.elbowX + 0.07 * H, b.wristX - 0.004 * H, 0.009 * H);
    const hand = spec.gloves ?? spec.skin, k = G ** 0.3 * H;
    m.on(`${side}Hand`, () => {
      m.chamfer(hand, [s * (b.wristX + 0.062 * H), b.shoulderY - 0.004 * H, 0.004 * H], [0.125 * k, 0.06 * k, 0.1 * k], 0.024 * k);
      m.chamfer(hand, [s * (b.wristX + 0.038 * H), b.shoulderY - 0.012 * H, 0.056 * k], [0.056 * k, 0.034 * k, 0.038 * k], 0.012 * k, { rot: [0, -s * 35, 0] });
    });
    if (spec.pauldrons) m.blob(spec.pauldrons, [s * (b.shoulderX + 0.01 * H), b.shoulderY + 0.04 * H, 0], [0.094 * H * G ** 0.5, 0.06 * H, 0.096 * H * G ** 0.5], { detail: 1, lump: 0.04, flatten: -0.3, rot: [0, 0, -s * 18], skin: S.arm(side) });
  }
  if (spec.shoulderGuard) m.blob(spec.shoulderGuard, [b.shoulderX + 0.01 * H, b.shoulderY + 0.04 * H, 0], [0.1 * H, 0.064 * H, 0.1 * H], { detail: 1, lump: 0.05, flatten: -0.3, rot: [0, 0, -18], skin: S.arm('Left') });

  // Legs: trousers, then boots or shoes over them, wraps between.
  const feet = spec.feet;
  for (const side of ['Left', 'Right']) {
    const s = side === 'Left' ? 1 : -1, prof = legProfile(b);
    const tube = (material, y0, y1, grow = 0) => {
      const secs = cut(prof, -y0, -y1).map(([at, r]) => ({ y: -at, rx: r + grow, rz: r + grow, x: s * b.legX }));
      m.add(material, loft(secs, 8, { square: 2.2 }), { skin: S.leg(side), shade: 'smooth' });
    };
    tube(spec.legs, b.hipJoint + 0.06 * H, b.ankle + 0.025 * H);
    const top = feet.kind === 'boots' ? b.knee - 0.14 * H : b.ankle + 0.045 * H;
    tube(feet.mat, top, b.ankle - 0.01 * H, 0.01 * H);
    if (feet.cuff) tube(feet.mat, top + 0.005 * H, top - 0.04 * H, 0.022 * H);
    if (feet.wraps) tube(feet.wraps, b.knee - 0.17 * H, top - 0.01 * H, 0.005 * H);
    const k = G ** 0.3;
    m.on(`${side}Foot`, () => {
      m.chamfer(feet.mat, [s * b.legX, 0.055 * H, 0.052 * H], [0.12 * H * k, 0.094 * H, 0.255 * H], 0.03 * H);
      m.box(feet.sole ?? 'DyeMud', [s * b.legX, 0.009 * H, 0.052 * H], [0.116 * H * k, 0.018 * H, 0.248 * H]);
    });
  }

  // The belt, its buckle, a pouch and a knife.
  if (spec.belt) {
    const w = torsoAt(b, b.waist), belt = spec.belt, front = w.z + w.rz;
    m.add(belt.mat, loft([{ y: b.waist - 0.026 * H, rx: w.rx + 0.014 * H, rz: w.rz + 0.014 * H, z: w.z }, { y: b.waist + 0.026 * H, rx: w.rx + 0.013 * H, rz: w.rz + 0.013 * H, z: w.z }], 14, { square: 2.6, capTop: false, capBottom: false }), { skin: S.torso, shade: 'flat' });
    if (belt.rope) for (const x of [-0.025, 0.02]) m.beam(belt.mat, [x * H, b.waist, front + 0.018 * H], [x * 1.4 * H, b.waist - 0.2 * H, front + 0.04 * H], 0.009 * H, 0.008 * H, 5, { skin: S.garment });
    else m.box(belt.metal ?? 'Iron', [0, b.waist, front + 0.018 * H], [0.052 * H, 0.046 * H, 0.012 * H], { bone: 'Hips' });
    if (belt.pouch) m.chamfer(belt.pouch, [-(w.rx + 0.01 * H) * 0.72, b.waist - 0.055 * H, (w.rz + 0.02 * H) * 0.75], [0.078 * H, 0.084 * H, 0.042 * H], 0.012 * H, { rot: [0, -40, 0], bone: 'Hips' });
    if (belt.knife) {
      m.beam('DyeMud', [(w.rx + 0.012 * H) * 0.8, b.waist - 0.015 * H, -0.06 * H], [(w.rx + 0.03 * H) * 0.8, b.waist - 0.185 * H, -0.04 * H], 0.02 * H, 0.012 * H, 5, { bone: 'Hips' });
      m.beam('Wood', [(w.rx + 0.012 * H) * 0.8, b.waist - 0.015 * H, -0.06 * H], [(w.rx + 0.002 * H) * 0.8, b.waist + 0.075 * H, -0.07 * H], 0.014 * H, 0.014 * H, 5, { bone: 'Hips' });
    }
  }

  // Head: skull, ears, nose, eyes, brows and a mouth; then hair, beard and what is worn on the head.
  m.on('Head', () => {
    const skull = new THREE.IcosahedronGeometry(1, 2), p = skull.attributes.position;
    // A little narrower at the jaw, a little fuller at the cheeks.
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * (1 - 0.13 * -p.getY(i)));
    m.add(spec.skin, skull, { at: b.headAt, scale: b.headR, shade: 'smooth' });
    for (const s of [-1, 1]) {
      m.blob(spec.skin, [s * (b.headR[0] - 0.006 * K), hy - 0.012 * K, hz - 0.012 * K], [0.022 * K, 0.037 * K, 0.026 * K], { detail: 1, lump: 0 });
      const ex = s * 0.052 * K, ey = -0.006 * K;
      m.add('Eye', new THREE.SphereGeometry(1, 8, 6), { at: [ex, hy + ey, b.face(ex, ey) - 0.004 * K], scale: [0.02 * K, 0.029 * K, 0.012 * K], shade: 'smooth' });
      const bx = s * 0.057 * K, by = 0.043 * K;
      m.box(spec.brows ?? spec.hair, [bx, hy + by, b.face(bx, by) - 0.001 * K], [0.05 * K, 0.013 * K, 0.016 * K], { rot: [-8, s * 20, -s * 7] });
    }
    if (!spec.mask) {
      m.blob(spec.skin, [0, hy - 0.032 * K, b.face(0, -0.032 * K) + 0.004 * K], [0.021 * K, 0.027 * K, 0.025 * K], { detail: 1, lump: 0 });
      if (spec.beard === 'none' || spec.beard === 'goatee') m.box('Eye', [0, hy - 0.086 * K, b.face(0, -0.086 * K) - 0.002 * K], [0.034 * K, 0.007 * K, 0.01 * K]);
    }
    hair(m, b, spec);
    headwear(m, b, spec);
  });

  wear(m, b, S, spec);
  m.clips = humanClips(b, m.sockets);
  grounded(m, ['Run']);
  return m;
}

/* ------------------------------------------------------------------ hair and beards */

function hair(m, b, spec) {
  const K = b.K, [, hy] = b.headAt, mat = spec.hair;
  const cap = { short: [0.035, -0.012, 0.152, 0.132, 0.158, 0.06], cropped: [0.045, -0.008, 0.147, 0.122, 0.154, 0.03], tied: [0.035, -0.012, 0.152, 0.132, 0.158, 0.05], long: [0.035, -0.012, 0.154, 0.134, 0.16, 0.05], bun: [0.042, -0.01, 0.148, 0.126, 0.155, 0.03] }[spec.cut];
  if (cap && !spec.hood && !spec.scarf) {
    const [dy, dz, rx, ry, rz, lump] = cap;
    m.blob(mat, [0, hy + dy * K, dz * K], [rx * K, ry * K, rz * K], { detail: 2, lump });
  }
  if (spec.cut === 'tied' && !spec.hood) {
    m.blob(mat, [0, hy + 0.005 * K, -0.165 * K], [0.045 * K, 0.05 * K, 0.045 * K], { detail: 1, lump: 0.08 });
    m.blob(mat, [0, hy - 0.07 * K, -0.168 * K], [0.034 * K, 0.068 * K, 0.034 * K], { detail: 1, lump: 0.1 });
  }
  if (spec.cut === 'long' && !spec.hood) m.blob(mat, [0, hy - 0.085 * K, -0.075 * K], [0.148 * K, 0.165 * K, 0.098 * K], { detail: 2, lump: 0.07 });
  if (spec.cut === 'bun' && !spec.hood) m.blob(mat, [0, hy + 0.075 * K, -0.145 * K], [0.062 * K, 0.06 * K, 0.06 * K], { detail: 1, lump: 0.06 });
  if (spec.mask) return;
  if (spec.beard === 'full') m.blob(mat, [0, hy - 0.085 * K, 0.06 * K], [0.128 * K, 0.1 * K, 0.105 * K], { detail: 2, lump: 0.08 });
  if (spec.beard === 'short') m.blob(mat, [0, hy - 0.08 * K, 0.07 * K], [0.122 * K, 0.085 * K, 0.092 * K], { detail: 2, lump: 0.05 });
  if (spec.beard === 'goatee') {
    m.blob(mat, [0, hy - 0.128 * K, 0.112 * K], [0.042 * K, 0.05 * K, 0.04 * K], { detail: 1, lump: 0.06 });
    m.blob(mat, [0, hy - 0.06 * K, b.face(0, -0.06 * K) + 0.004 * K], [0.05 * K, 0.014 * K, 0.018 * K], { detail: 1, lump: 0 });
  }
}

/** Hats, helmets, hoods, kerchiefs and headbands: all on the head joint. */
function headwear(m, b, spec) {
  const K = b.K, [, hy] = b.headAt, at = (profile) => profile.map(([r, y]) => [r * K, y * K]);
  if (spec.hat) m.lathe(spec.hat, [0, hy + 0.068 * K, -0.008 * K], at([[0, 0], [0.27, -0.004], [0.276, 0.012], [0.165, 0.026], [0.15, 0.12], [0.11, 0.152], [0, 0.158]]), 16, { rot: [-6, 0, 0], shade: 40 });
  if (spec.helmet) {
    m.lathe(spec.helmet, [0, hy + 0.02 * K, -0.005 * K], at([[0, 0.03], [0.2, -0.008], [0.212, 0.006], [0.162, 0.03], [0.158, 0.1], [0.122, 0.158], [0.06, 0.18], [0, 0.186]]), 14, { shade: 40 });
    m.lathe(spec.helmet, [0, hy + 0.12 * K, -0.005 * K], at([[0, 0.07], [0.01, 0.075], [0.01, 0.09], [0, 0.092]]), 6);
  }
  if (spec.hood) {
    // Open at the face: the sphere's front 115 degrees are left out.
    const g = new THREE.SphereGeometry(1, 14, 9, Math.PI / 2 + 1.0, 2 * Math.PI - 2.0, 0, 0.74 * Math.PI);
    m.add(spec.hood, shell(g, 0.06), { at: [0, hy + 0.02 * K, -0.022 * K], scale: [0.178 * K, 0.192 * K, 0.182 * K], shade: 50 });
  }
  if (spec.scarf) {
    m.blob(spec.scarf, [0, hy + 0.035 * K, -0.014 * K], [0.156 * K, 0.137 * K, 0.162 * K], { detail: 2, lump: 0.03 });
    m.blob(spec.scarf, [0, hy - 0.035 * K, -0.165 * K], [0.05 * K, 0.04 * K, 0.04 * K], { detail: 1, lump: 0.08 });
  }
  if (spec.headband) m.add(spec.headband, new THREE.TorusGeometry(1, 0.1, 5, 18), { at: [0, hy + 0.06 * K, -0.01 * K], rot: [98, 0, 0], scale: [0.154 * K, 0.162 * K, 0.14 * K], shade: 60 });
  if (spec.mask) m.blob(spec.mask, [0, hy - 0.07 * K, 0.05 * K], [0.15 * K, 0.09 * K, 0.118 * K], { detail: 2, lump: 0.03 });
}

/* ------------------------------------------------------------------ what is worn and carried */

function wear(m, b, S, spec) {
  const H = b.H, G = b.G, nb = b.neckBase;
  const neckRing = (material, y, r, tube, geometry = new THREE.TorusGeometry(1, tube / r, 6, 14)) => m.add(material, geometry, { at: [0, y, -0.004 * H], rot: [90, 0, 0], scale: [r, r * 0.92, r], skin: S.torso, shade: 'smooth' });
  // Around the neck and shoulders.
  if (spec.hood || spec.cowl) {
    const mat = spec.cowl ?? spec.hood, w = torsoAt(b, nb - 0.1 * H);
    m.add(mat, loft([{ y: nb + 0.13 * H, rx: 0.1 * H, rz: 0.098 * H, z: -0.008 * H }, { y: nb + 0.03 * H, rx: 0.19 * H * G ** 0.5, rz: 0.15 * H, z: -0.004 * H }, { y: nb - 0.1 * H, rx: w.rx + 0.05 * H, rz: w.rz + 0.042 * H, z: w.z }], 14, { square: 2.3, capTop: false, capBottom: false }), { skin: S.torso, shade: 'smooth' });
  }
  if (spec.shawl) {
    const w = torsoAt(b, nb - 0.14 * H);
    m.add(spec.shawl, loft([{ y: nb + 0.07 * H, rx: 0.106 * H, rz: 0.1 * H }, { y: nb - 0.01 * H, rx: 0.2 * H * G ** 0.5, rz: 0.152 * H }, { y: nb - 0.14 * H, rx: w.rx + 0.034 * H, rz: w.rz + 0.034 * H, z: w.z }], 14, { square: 2.4, capTop: false, capBottom: false }), { skin: S.torso, shade: 'smooth' });
    m.blob(spec.shawl, [0, nb - 0.13 * H, w.z + w.rz + 0.03 * H], [0.045 * H, 0.04 * H, 0.03 * H], { detail: 1, lump: 0.1, skin: S.torso });
  }
  if (spec.furCollar) {
    const g = new THREE.TorusGeometry(1, 0.42, 6, 16), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.12 * Math.sin(7 * Math.atan2(y, x)) * Math.cos(5 * z + 1);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    neckRing(spec.furCollar, nb + 0.015 * H, 0.13 * H * G ** 0.5, 0.054 * H, g);
  }
  if (spec.neckScarf) {
    neckRing(spec.neckScarf, nb + 0.055 * H, 0.08 * H * G ** 0.3, 0.028 * H);
    m.blob(spec.neckScarf, [0.02 * H, nb + 0.025 * H, 0.09 * H], [0.036 * H, 0.042 * H, 0.026 * H], { detail: 1, lump: 0.1, skin: S.torso });
  }

  // Cloth over the front and back, following the torso and, below the hips, the legs.
  const front = (material, y0, y1, arc, grow, opts = {}) => {
    const secs = [];
    for (let i = 0; i <= 6; i++) {
      const y = y0 + ((y1 - y0) * i) / 6;
      const t = torsoAt(b, Math.max(y, b.hipJoint)), below = Math.max(0, b.hipJoint - y) / (b.hipJoint - b.ankle);
      const out = grow + (opts.flare ?? 0.1) * H * below;
      secs.push({ y, rx: t.rx + out, rz: t.rz + out, z: t.z });
    }
    m.add(material, panel(secs, opts.sides ?? 6, arc, 0.006 * H), { skin: S.garment, shade: 'smooth' });
  };
  if (spec.tabard) {
    for (const arc of [[-0.85, 0.85], [Math.PI - 0.85, Math.PI + 0.85]]) {
      front(spec.tabard.mat, nb, b.knee + 0.1 * H, arc, 0.02 * H, { flare: 0.3 });
      front(spec.tabard.trim, b.knee + 0.15 * H, b.knee + 0.1 * H, arc, 0.028 * H, { flare: 0.32 });
    }
  }
  if (spec.scapular) for (const arc of [[-0.36, 0.36], [Math.PI - 0.36, Math.PI + 0.36]]) front(spec.scapular, nb + 0.01 * H, b.ankle + 0.2 * H, arc, 0.022 * H, { flare: 0.28, sides: 3 });
  if (spec.apron) {
    front(spec.apron.mat, b.waist + 0.05 * H, b.knee - 0.02 * H, [-0.95, 0.95], 0.03 * H, { flare: 0.26 });
    if (spec.apron.bib) front(spec.apron.mat, b.chest + 0.14 * H, b.waist + 0.04 * H, [-0.6, 0.6], 0.012 * H);
    const w = torsoAt(b, b.waist + 0.05 * H);
    m.add(spec.apron.mat, loft([{ y: b.waist + 0.035 * H, rx: w.rx + 0.022 * H, rz: w.rz + 0.022 * H, z: w.z }, { y: b.waist + 0.065 * H, rx: w.rx + 0.02 * H, rz: w.rz + 0.02 * H, z: w.z }], 14, { square: 2.6, capTop: false, capBottom: false }), { skin: S.torso, shade: 'flat' });
  }
  if (spec.cloak) {
    const secs = [[nb + 0.015 * H, 0.06, 0.03], [b.shoulderY - 0.03 * H, 0.07, 0.05], [b.belly, 0.075, 0.075], [b.hipJoint, 0.085, 0.1], [hemAt(b, spec.cloak.hem), 0.11, 0.14]].map(([y, gx, gz]) => {
      const t = torsoAt(b, Math.max(y, b.hipJoint));
      return { y, rx: t.rx + gx * H, rz: t.rz + gz * H, z: t.z - 0.01 * H };
    });
    m.add(spec.cloak.mat, panel(secs, 12, [Math.PI / 2 + 0.15, (3 * Math.PI) / 2 - 0.15], 0.008 * H), { skin: S.garment, shade: 'smooth' });
    m.blob(spec.cloak.mat, [0, nb + 0.04 * H, -0.09 * H], [0.16 * H * G ** 0.5, 0.058 * H, 0.08 * H], { detail: 1, lump: 0.06, skin: S.torso });
    for (const s of [-1, 1]) m.blob(spec.cloak.clasp ?? 'Bronze', [s * 0.09 * H, nb, 0.105 * H], [0.019 * H, 0.019 * H, 0.012 * H], { detail: 0, lump: 0, skin: S.torso });
  }

  // A strap lying on the torso: points [x, y, f] with f the share of the torso's depth in front (behind when negative);
  // near zero, f is a height above the shoulder line's middle instead, for the top of a shoulder.
  const strap = (material, path, r = 0.013 * H) => {
    const pt = ([x, y, f]) => {
      const t = torsoAt(b, y);
      return [x * H * G ** 0.5, y, Math.abs(f) < 0.1 ? f * H : t.z + Math.sign(f) * (t.rz * Math.abs(f) + r)];
    };
    for (let i = 0; i < path.length - 1; i++) m.beam(material, pt(path[i]), pt(path[i + 1]), r, r, 4, { skin: S.torso });
  };

  // Carried: a satchel at the right hip on a strap from the left shoulder, a pack, a quiver, a ledger.
  if (spec.satchel) {
    const w = torsoAt(b, b.waist - 0.01 * H);
    m.chamfer(spec.satchel.mat, [-(w.rx + 0.036 * H), b.hipJoint + 0.03 * H, 0.02 * H], [0.062 * H, 0.155 * H, 0.175 * H], 0.02 * H, { bone: 'Hips' });
    m.box(spec.satchel.mat, [-(w.rx + 0.07 * H), b.hipJoint + 0.07 * H, 0.02 * H], [0.008 * H, 0.085 * H, 0.177 * H], { bone: 'Hips' });
    const path = [[0.11, nb, 0.035], [0.06, b.upper, 1.02], [-0.06, b.belly + 0.05 * H, 1.03], [-0.15, b.waist + 0.02 * H, 0.95]];
    for (const way of [path, path.map(([x, y, f]) => [x, y, -f])]) strap(spec.satchel.strap, way);
  }
  if (spec.pack) {
    const t = torsoAt(b, b.chest + 0.02 * H), z = t.z - t.rz - 0.078 * H;
    m.on('Chest', () => {
      m.chamfer(spec.pack.mat, [0, b.chest, z], [0.28 * H * G ** 0.5, 0.3 * H, 0.145 * H], 0.03 * H);
      m.box('DyeMud', [0, b.chest + 0.04 * H, z - 0.074 * H], [0.18 * H, 0.1 * H, 0.012 * H]);
      if (spec.pack.roll) m.beam(spec.pack.roll, [-0.175 * H * G ** 0.5, b.shoulderY, z], [0.175 * H * G ** 0.5, b.shoulderY, z], 0.057 * H, 0.057 * H, 8);
    });
    // Over each shoulder from the pack's top, down the chest to under the arm.
    for (const s of [-1, 1]) strap('DyeMud', [[s * 0.1, b.upper, -1.0], [s * 0.1, b.shoulderY, -0.9], [s * 0.1, nb + 0.004 * H, 0.03], [s * 0.11, b.shoulderY, 0.95], [s * 0.115, b.upper, 1.02], [s * 0.165, b.chest, 1.0]], 0.014 * H);
  }
  if (spec.quiver) {
    const t = torsoAt(b, b.chest + 0.06 * H), z = t.z - t.rz - 0.052 * H;
    m.on('Chest', () => {
      m.beam(spec.quiver, [0.1 * H, b.waist + 0.01 * H, z], [-0.08 * H, nb, z], 0.05 * H, 0.054 * H, 8);
      for (const [x, d] of [[-0.08, 0], [-0.065, 0.02], [-0.095, -0.015]]) {
        m.beam('Wood', [x * H, nb - 0.02 * H, z + d * H], [(x - 0.04) * H, nb + 0.12 * H, z + d * H], 0.006 * H, 0.006 * H, 4);
        m.box('Linen', [(x - 0.035) * H, nb + 0.1 * H, z + d * H], [0.012 * H, 0.04 * H, 0.03 * H], { rot: [0, 0, 16] });
      }
    });
    const path = [[0.1, nb + 0.004 * H, 0.03], [0.06, b.upper, 1.02], [-0.06, b.belly + 0.05 * H, 1.03], [-0.15, b.waist + 0.02 * H, 0.95]];
    for (const way of [path, path.map(([x, y, f]) => [x, y, -f])]) strap('DyeMud', way);
  }
  if (spec.ledger)
    m.on('LeftHand', () => {
      m.chamfer(spec.ledger, [b.wristX + 0.055 * H, b.shoulderY - 0.056 * H, 0.03 * H], [0.18 * H, 0.038 * H, 0.14 * H], 0.008 * H);
      m.box('Linen', [b.wristX + 0.057 * H, b.shoulderY - 0.056 * H, 0.03 * H], [0.172 * H, 0.028 * H, 0.144 * H]);
    });
}

/* ------------------------------------------------------------------ who */

const shirt = 'Linen';
const SPECS = [
  // The player character. PLAYER_LOOK in the game: reed-dyed wool, saddle leather, a cloak; nothing in hand.
  {
    id: 'wanderer', category: 'characters', title: 'The wanderer', use: 'The player character: reed-dyed tunic, sea-blue cloak, a satchel for salvage. Tools go in the hand sockets.',
    seed: 1201, build: 'man', height: 1, girth: 1, skin: 'SkinLight', hair: 'HairDark', cut: 'short', beard: 'short', shirt, sleeve: 'long',
    outer: { kind: 'tunic', mat: 'DyeTeal', hem: 0.24, sleeve: 'none', trim: 'DyeSea' }, legs: 'DyeUmber', feet: { kind: 'boots', mat: 'Leather', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'Leather' }, bracers: 'DyeMud', cloak: { mat: 'DyeSea', clasp: 'Bronze', hem: 0.46 }, satchel: { mat: 'Leather', strap: 'DyeMud' },
  },
  {
    id: 'wanderer-unburdened', category: 'characters', title: 'The wanderer, at work', use: 'The same wanderer without cloak or satchel, for work and close views.',
    seed: 1203, build: 'man', height: 1, girth: 1, skin: 'SkinLight', hair: 'HairDark', cut: 'short', beard: 'short', shirt, sleeve: 'rolled',
    outer: { kind: 'tunic', mat: 'DyeTeal', hem: 0.24, sleeve: 'none', trim: 'DyeSea' }, legs: 'DyeUmber', feet: { kind: 'boots', mat: 'Leather', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'Leather', knife: true }, bracers: 'DyeMud',
  },
  // The twelve residents.
  {
    id: 'joss-merrin', category: 'npcs', title: 'Joss Merrin', use: 'Caravan master: trades salvage for the first coin, from his wagon above the ford.',
    seed: 1301, build: 'man', height: 1.02, girth: 1.1, skin: 'SkinTan', hair: 'HairDark', cut: 'tied', beard: 'full', shirt, sleeve: 'long',
    outer: { kind: 'coat', mat: 'DyeUmber', hem: 0.56, sleeve: 'long', trim: 'DyeMud', collar: true }, legs: 'DyeCharcoal', feet: { kind: 'boots', mat: 'Leather', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'Leather', knife: true }, hat: 'DyeMud',
  },
  {
    id: 'mara-venn', category: 'npcs', title: 'Mara Venn', use: 'Reeve of Rillford, of the Hearth League: green wool and an ochre shawl.',
    seed: 1303, build: 'woman', height: 1, girth: 1, skin: 'SkinLight', hair: 'HairBrown', cut: 'long', beard: 'none', shirt, sleeve: 'long',
    outer: { kind: 'dress', mat: 'DyeMoss', hem: 0.86, sleeve: 'long', trim: 'DyeOchre' }, legs: 'DyeMud', feet: { kind: 'shoes', mat: 'Leather' },
    belt: { mat: 'Leather', metal: 'Bronze', pouch: 'Leather' }, shawl: 'DyeOchre',
  },
  {
    id: 'edda-sorn', category: 'npcs', title: 'Sister Edda Sorn', use: 'Waterkeeper of the spring, a Templar: the order’s blue robe, a cream scapular, a cowl.',
    seed: 1305, build: 'woman', height: 0.98, girth: 0.95, skin: 'SkinTan', hair: 'HairGrey', cut: 'bun', beard: 'none', shirt,
    outer: { kind: 'robe', mat: 'DyeSlate', hem: 0.87, sleeve: 'wide' }, legs: 'DyeMud', feet: { kind: 'shoes', mat: 'DyeMud' },
    belt: { mat: 'DyeGilt', rope: true }, scapular: 'Linen', cowl: 'DyeNavy',
  },
  {
    id: 'darin-kest', category: 'npcs', title: 'Darin Kest', use: 'Quarry foreman on a Marcher contract: rust leather, a fur collar, an iron kettle hat.',
    seed: 1307, build: 'man', height: 1.08, girth: 1.25, skin: 'SkinBrown', hair: 'HairBlack', cut: 'cropped', beard: 'short', shirt, sleeve: 'rolled',
    outer: { kind: 'jerkin', mat: 'DyeRust', hem: 0.12, sleeve: 'none' }, legs: 'DyeCharcoal', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'Leather' }, bracers: 'DyeMud', helmet: 'Iron', furCollar: 'Fur', gloves: 'DyeMud',
  },
  {
    id: 'ila-rusk', category: 'npcs', title: 'Ila Rusk', use: 'Seasonal stoneworker from Rimeward, who keeps the walls and wells: a satchel of tools, a red scarf.',
    seed: 1309, build: 'woman', height: 0.92, girth: 0.9, skin: 'SkinFair', hair: 'HairDark', cut: 'long', beard: 'none', shirt, sleeve: 'rolled',
    outer: { kind: 'tunic', mat: 'DyeTaupe', hem: 0.26, sleeve: 'none', trim: 'ClothRed' }, legs: 'DyeMud', feet: { kind: 'shoes', mat: 'Leather', wraps: 'Linen' },
    belt: { mat: 'Leather', metal: 'Iron', pouch: 'Leather' }, satchel: { mat: 'Leather', strap: 'DyeMud' }, neckScarf: 'ClothRed',
  },
  {
    id: 'oren-halvek', category: 'npcs', title: 'Oren Halvek', use: 'Steward of the Marcher estate: a navy coat, a goatee, the estate’s ledger.',
    seed: 1311, build: 'man', height: 1, girth: 0.9, skin: 'SkinFair', hair: 'HairAsh', cut: 'short', beard: 'goatee', shirt, sleeve: 'long',
    outer: { kind: 'coat', mat: 'DyeNavy', hem: 0.5, sleeve: 'long', trim: 'DyeKhaki', collar: true }, legs: 'DyeMud', feet: { kind: 'boots', mat: 'DyeMud' },
    belt: { mat: 'DyeMud', metal: 'Bronze', pouch: 'DyeMud' }, ledger: 'Leather',
  },
  {
    id: 'sel-anrit', category: 'npcs', title: 'Sel Anrit', use: 'Recorder for the Ash Witness: an ash-grey hood over a charcoal robe, a rope belt.',
    seed: 1313, build: 'neutral', height: 1, girth: 0.85, skin: 'SkinTan', hair: 'HairBlack', cut: 'tied', beard: 'none', shirt, sleeve: 'long',
    outer: { kind: 'robe', mat: 'DyeCharcoal', hem: 0.62, sleeve: 'long' }, legs: 'DyeCharcoal', feet: { kind: 'shoes', mat: 'DyeMud', wraps: 'DyeAsh' },
    belt: { mat: 'DyeAsh', rope: true }, hood: 'DyeAsh',
  },
  {
    id: 'tolan-harrow', category: 'npcs', title: 'Tolan Harrow', use: 'Shrine warden of the Templars: a padded coat under the order’s blue tabard with its pale gold trim.',
    seed: 1315, build: 'man', height: 1.06, girth: 1.15, skin: 'SkinBrown', hair: 'HairBrown', cut: 'cropped', beard: 'full', shirt,
    outer: { kind: 'gambeson', mat: 'DyeKhaki', hem: 0.26, sleeve: 'long', trim: 'DyeGilt', collar: true }, legs: 'DyeMud', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Bronze' }, bracers: 'DyeMud', pauldrons: 'DyeMud', tabard: { mat: 'DyeSlate', trim: 'DyeGilt' }, gloves: 'DyeMud',
  },
  {
    id: 'bess-corran', category: 'npcs', title: 'Bess Corran', use: 'Mill hand at Rillford: a kerchief, a linen apron, flour on everything.',
    seed: 1317, build: 'neutral', height: 0.96, girth: 1.05, skin: 'SkinLight', hair: 'HairAuburn', cut: 'tied', beard: 'none', shirt, sleeve: 'rolled',
    outer: { kind: 'tunic', mat: 'DyeKhaki', hem: 0.34, sleeve: 'none' }, legs: 'DyeUmber', feet: { kind: 'shoes', mat: 'Leather', wraps: 'Linen' },
    belt: { mat: 'Leather', metal: 'Iron' }, apron: { mat: 'Linen' }, scarf: 'Linen',
  },
  {
    id: 'pell-dunmore', category: 'npcs', title: 'Pell Dunmore', use: 'Quarry hand: a vest, a pack with a bedroll, a rust headband.',
    seed: 1319, build: 'man', height: 1, girth: 1.1, skin: 'SkinTan', hair: 'HairDark', cut: 'short', beard: 'short', shirt, sleeve: 'rolled',
    outer: { kind: 'vest', mat: 'DyeOlive', hem: -0.1, sleeve: 'none' }, legs: 'DyeNavy', feet: { kind: 'shoes', mat: 'DyeMud', wraps: 'Linen' },
    belt: { mat: 'Leather', metal: 'Iron', knife: true }, bracers: 'Leather', pack: { mat: 'Leather', roll: 'DyeTaupe' }, headband: 'DyeRust', neckScarf: 'DyeKhaki',
  },
  {
    id: 'hesper-lowe', category: 'npcs', title: 'Hesper Lowe', use: 'Baker at Rillford: an ochre dress under a bibbed apron.',
    seed: 1321, build: 'neutral', height: 0.97, girth: 1.15, skin: 'SkinFair', hair: 'HairDark', cut: 'long', beard: 'none', shirt, sleeve: 'rolled',
    outer: { kind: 'dress', mat: 'DyeOchre', hem: 0.72, sleeve: 'none' }, legs: 'Leather', feet: { kind: 'shoes', mat: 'Leather' },
    belt: { mat: 'Leather', metal: 'Iron' }, apron: { mat: 'Linen', bib: true },
  },
  {
    id: 'rowan-vale', category: 'npcs', title: 'Rowan Vale', use: 'Hunter and provisioner on the Rillford road: a green jerkin under a hunter’s cloak.',
    seed: 1323, build: 'man', height: 1.02, girth: 1.06, skin: 'SkinBrown', hair: 'HairDark', cut: 'tied', beard: 'short', shirt, sleeve: 'long',
    outer: { kind: 'jerkin', mat: 'DyeForest', hem: 0.22, sleeve: 'none' }, legs: 'DyeUmber', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'Leather', knife: true }, bracers: 'Leather', cloak: { mat: 'DyeOlive', clasp: 'Iron', hem: 0.42 },
  },
  // People of the coast who are not in the story.
  {
    id: 'coast-fisher', category: 'npcs', title: 'Fisher', use: 'Mends nets on the shore: a vest, a pack, a grey beard.',
    seed: 1331, build: 'man', height: 1, girth: 1.08, skin: 'SkinBrown', hair: 'HairAsh', cut: 'short', beard: 'full', shirt, sleeve: 'rolled',
    outer: { kind: 'vest', mat: 'DyeCharcoal', hem: -0.1, sleeve: 'none' }, legs: 'DyeMud', feet: { kind: 'shoes', mat: 'Leather', wraps: 'Linen' },
    belt: { mat: 'Leather', metal: 'Iron', pouch: 'Leather' }, pack: { mat: 'Leather', roll: 'DyeOlive' }, neckScarf: 'DyeOlive',
  },
  {
    id: 'coast-fireside', category: 'npcs', title: 'At the fire', use: 'Sits by the caravan fire and talks: a long dress and a shawl.',
    seed: 1333, build: 'woman', height: 1, girth: 0.9, skin: 'SkinTan', hair: 'HairDark', cut: 'bun', beard: 'none', shirt, sleeve: 'long',
    outer: { kind: 'dress', mat: 'DyeUmber', hem: 0.84, sleeve: 'long' }, legs: 'DyeMud', feet: { kind: 'shoes', mat: 'Leather' },
    belt: { mat: 'Leather', metal: 'Iron', pouch: 'Leather' }, shawl: 'DyeOlive', scarf: 'DyeKhaki',
  },
  {
    id: 'coast-keeper', category: 'npcs', title: 'Lighthouse keeper', use: 'Keeps the light on the point: a long charcoal coat, a pale fur collar, a hat.',
    seed: 1335, build: 'man', height: 1.03, girth: 1, skin: 'SkinBrown', hair: 'HairGrey', cut: 'short', beard: 'full', shirt, sleeve: 'long',
    outer: { kind: 'coat', mat: 'DyeCharcoal', hem: 0.52, sleeve: 'long', trim: 'DyeUmber', collar: true }, legs: 'DyeMud', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'DyeMud' }, hat: 'DyeCharcoal', furCollar: 'FurPale',
  },
  // The game's hostiles (data/game/enemies.json): the toll-jumpers who hold the ford, hooded in hard-worn leather (its two
  // variants), a cut-road archer and a shield deserter. The Thornback is in creatures.mjs.
  {
    id: 'toll-jumper', category: 'enemies', title: 'Toll-jumper', use: 'A bandit at the ford: hood up, face masked, a sword in hand. Enemy: hp 55, reach 1.9 m.',
    seed: 1401, build: 'man', height: 1.04, girth: 1.08, skin: 'SkinBrown', hair: 'HairBlack', cut: 'short', beard: 'short', shirt, sleeve: 'rolled',
    outer: { kind: 'jerkin', mat: 'DyeForest', hem: 0.16, sleeve: 'none' }, legs: 'DyeCharcoal', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'DyeMud', knife: true }, bracers: 'DyeMud', hood: 'DyeCharcoal', mask: 'DyeMud', shoulderGuard: 'DyeMud',
  },
  {
    id: 'toll-jumper-bruiser', category: 'enemies', title: 'Toll-jumper bruiser', use: 'The heavier of the ford’s bandits: fur collar, pauldrons, a cudgel. Enemy: hp 55, reach 1.9 m.',
    seed: 1403, build: 'man', height: 1.09, girth: 1.2, skin: 'SkinTan', hair: 'HairDark', cut: 'cropped', beard: 'full', shirt, sleeve: 'long',
    outer: { kind: 'jerkin', mat: 'DyeMud', hem: 0.16, sleeve: 'none' }, legs: 'DyeCharcoal', feet: { kind: 'shoes', mat: 'DyeMud', wraps: 'Linen' },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'DyeMud', knife: true }, bracers: 'DyeMud', pauldrons: 'DyeMud', furCollar: 'Fur',
  },
  {
    id: 'cut-road-archer', category: 'enemies', title: 'Cut-road archer', use: 'Shoots from cover along the road: a hood, a quiver, the kit’s bow. Enemy: hp 46, reach 14 m.',
    seed: 1405, build: 'neutral', height: 1, girth: 0.95, skin: 'SkinLight', hair: 'HairAuburn', cut: 'tied', beard: 'none', shirt, sleeve: 'long',
    outer: { kind: 'jerkin', mat: 'DyeForest', hem: 0.2, sleeve: 'none' }, legs: 'DyeMud', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'DyeMud' }, bracers: 'DyeMud', hood: 'DyeForest', quiver: 'Leather',
  },
  {
    id: 'shield-deserter', category: 'enemies', title: 'Shield deserter', use: 'Walked away from a levy and kept its kit: an iron kettle hat, a padded coat under a faded tabard, the kit’s sword and shield. Enemy: hp 88, reach 2.3 m.',
    seed: 1407, build: 'man', height: 1.06, girth: 1.16, radius: 0.53, skin: 'SkinLight', hair: 'HairBrown', cut: 'cropped', beard: 'short', shirt, sleeve: 'long',
    outer: { kind: 'gambeson', mat: 'DyeTaupe', hem: 0.26, sleeve: 'long', trim: 'DyeMud', collar: true }, legs: 'DyeMud', feet: { kind: 'boots', mat: 'DyeMud', cuff: true },
    belt: { mat: 'DyeMud', metal: 'Iron', pouch: 'DyeMud' }, bracers: 'DyeMud', pauldrons: 'Iron', tabard: { mat: 'DyeRust', trim: 'DyeUmber' }, gloves: 'DyeMud', helmet: 'Iron',
  },
];

/** Catalogue entries: the capsule is the body an engine moves (radius as in the game's data, where it has one). */
export const PEOPLE = SPECS.map((spec) => {
  const radius = spec.radius ?? (spec.category === 'npcs' ? 0.45 : 0.4);
  return {
    id: spec.id, category: spec.category, title: spec.title, use: spec.use, footprint: null,
    rigged: { rig: 'humanoid', capsule: { radius } },
    make: () => person(spec),
  };
});
