// Rigged models for the Vale 3D kit: a skeleton of joints, one skinned mesh weighted to them, sockets where held things
// go, and animation clips sampled from pose functions. The bind pose has every joint unrotated, so a joint's frame is
// the model's: +Y up, the front toward +Z, the model's left toward +X.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEG, Model, TAU } from './kit.mjs';

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export class Rigged extends Model {
  /**
   * `joints` lists { name, parent, at } with parents first and `at` the joint's place in the bind pose. `sockets` are
   * empty nodes on a joint where a held thing is attached: { name, joint, at } turned by `rot` (Euler degrees) or by
   * `basis` ({ y, z }: where the held thing's +Y and +Z point in the joint's frame).
   */
  constructor(id, { seed = 1, rig, joints, sockets = [] }) {
    super(id, { seed });
    this.rig = rig;
    this.joints = joints;
    this.jointIndex = new Map(joints.map((j, i) => [j.name, i]));
    for (const j of joints) if (j.parent !== null && !this.jointIndex.has(j.parent)) throw new Error(`${id}: ${j.name} has no parent ${j.parent}`);
    this.sockets = sockets;
    this.clips = [];
    this.bone = null;
  }

  /** The place of a joint in the bind pose. */
  at(name) {
    const j = this.joints[this.jointIndex.get(name)];
    if (!j) throw new Error(`${this.id}: no joint ${name}`);
    return j.at;
  }

  /** Everything added inside `fn` without its own weights goes on `bone`. */
  on(bone, fn) {
    if (!this.jointIndex.has(bone)) throw new Error(`${this.id}: no joint ${bone}`);
    const before = this.bone;
    this.bone = bone;
    try { fn(); } finally { this.bone = before; }
    return this;
  }

  /**
   * As Model.add, with the skin: `bone` puts every new vertex on one joint, `skin` is a function of a vertex's place
   * giving [[joint, weight], ...]. Up to four joints count, the heaviest first.
   */
  add(material, geometry, opts = {}) {
    const { bone = this.bone, skin = null, ...rest } = opts;
    if (!skin && !this.jointIndex.has(bone)) throw new Error(`${this.id}: ${material} has no joint (${bone})`);
    const before = this.parts.get(material)?.pos.length ?? 0;
    super.add(material, geometry, rest);
    const part = this.parts.get(material);
    part.jnt ??= [];
    part.wgt ??= [];
    for (let i = before; i < part.pos.length; i += 3) {
      const sum = new Map();
      for (const [name, w] of skin ? skin([part.pos[i], part.pos[i + 1], part.pos[i + 2]]) : [[bone, 1]]) {
        if (!this.jointIndex.has(name)) throw new Error(`${this.id}: no joint ${name}`);
        if (w > 1e-4) sum.set(name, (sum.get(name) ?? 0) + w);
      }
      const top = [...sum].map(([name, w]) => [this.jointIndex.get(name), w]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4);
      const total = top.reduce((t, [, w]) => t + w, 0);
      const weights = top.map(([, w]) => Math.round((w / total) * 1e4) / 1e4);
      weights[0] = Math.round((1 - weights.slice(1).reduce((t, w) => t + w, 0)) * 1e4) / 1e4;
      for (let k = 0; k < 4; k++) {
        part.jnt.push(top[k]?.[0] ?? 0);
        part.wgt.push(k < top.length ? weights[k] : 0);
      }
    }
    return this;
  }
}

/**
 * Weights along a chain of joints: `links` are [joint, s] with s where that joint begins along `axis(p)`, in order; a
 * vertex within `blend` of a joint is shared between it and the one before, so a sleeve bends instead of breaking.
 */
export function chain(links, axis, blend = 0.04) {
  return (p) => {
    const s = axis(p);
    for (let i = 1; i < links.length; i++) {
      const [bone, at] = links[i], b = Array.isArray(blend) ? blend[i - 1] : blend;
      if (s < at - b) return [[links[i - 1][0], 1]];
      if (s <= at + b) {
        const t = smooth((s - (at - b)) / (2 * b));
        return [[links[i - 1][0], 1 - t], [bone, t]];
      }
    }
    return [[links.at(-1)[0], 1]];
  };
}

/** Mixes two skins: `w(p)` of the second, the rest of the first. */
export const mixSkin = (a, b, w) => (p) => {
  const t = Math.min(1, Math.max(0, w(p)));
  return [...a(p).map(([n, x]) => [n, x * (1 - t)]), ...b(p).map(([n, x]) => [n, x * t])];
};

/**
 * A lofted solid around +Y: rings of `sides` points at each section { y, rx, rz, x, z }, joined and capped. `square`
 * above 2 squares the rings off (a superellipse), for chunky bodies. With `arc` only that part of each ring is made,
 * open-sided and uncapped; a section's own `arc` overrides it there, so an opening can narrow to a point.
 */
export function loft(sections, sides = 10, { square = 2, capTop = true, capBottom = true, phase = 0, arc = null, inside = false } = {}) {
  const pos = [], idx = [], e = 2 / square, ring = arc ? sides + 1 : sides;
  const sgn = (v) => (v < 0 ? -1 : 1);
  for (const s of sections)
    for (let k = 0; k < ring; k++) {
      const r = s.arc ?? arc, a = arc ? r[0] + ((r[1] - r[0]) * k) / sides : (k / sides) * TAU + phase, sa = Math.sin(a), ca = Math.cos(a);
      pos.push((s.x ?? 0) + s.rx * sgn(sa) * Math.abs(sa) ** e, s.y, (s.z ?? 0) + s.rz * sgn(ca) * Math.abs(ca) ** e);
    }
  // Faces point outward whichever way the sections run (inward for the inside of a panel).
  const rising = (sections[0].y < sections.at(-1).y) !== inside;
  for (let i = 0; i < sections.length - 1; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * ring + k, b = i * ring + ((k + 1) % ring), c = a + ring, d = b + ring;
      if (rising) idx.push(a, b, d, a, d, c);
      else idx.push(a, d, b, a, c, d);
    }
  const cap = (n, up) => {
    const s = sections[n], centre = pos.length / 3;
    pos.push(s.x ?? 0, s.y, s.z ?? 0);
    for (let k = 0; k < sides; k++) {
      const a = n * ring + k, b = n * ring + ((k + 1) % ring);
      if (up) idx.push(centre, a, b);
      else idx.push(centre, b, a);
    }
  };
  if (!arc && capBottom) cap(0, !rising);
  if (!arc && capTop) cap(sections.length - 1, rising);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A cloth panel: the part of a loft between angles `arc` (0 the front, toward +X), with an inside `thick` within. */
export function panel(sections, sides, arc, thick = 0.006, opts = {}) {
  const outer = loft(sections, sides, { ...opts, arc });
  const inner = loft(sections.map((s) => ({ ...s, rx: s.rx - thick, rz: s.rz - thick })), sides, { ...opts, arc, inside: true });
  return mergeGeometries([outer, inner]);
}

/** A geometry with a copy of itself inside, `inset` smaller and facing in: cloth seen from both sides. */
export function shell(geometry, inset = 0.05) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const inner = g.clone(), p = inner.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    for (const k of [i, i + 1, i + 2]) p.setXYZ(k, p.getX(k) * (1 - inset), p.getY(k) * (1 - inset), p.getZ(k) * (1 - inset));
    const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
    p.setXYZ(i + 2, x, y, z);
  }
  for (const name of Object.keys(g.attributes)) if (name !== 'position') { g.deleteAttribute(name); inner.deleteAttribute(name); }
  return mergeGeometries([g, inner]);
}

/** A joint's rotation for a pose: Euler degrees applied z, then y, then x (three's 'XYZ'), or a quaternion as it is. */
export const poseQuat = (r = []) => {
  if (r.isQuaternion) return r.clone();
  const [x = 0, y = 0, z = 0] = r;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x * DEG, y * DEG, z * DEG, 'XYZ'));
};

/** The frame a direction pair makes: +Y along `y`, +Z along `z` (made square to y). */
export function frameQuat(y, z) {
  const Y = new THREE.Vector3(...y).normalize(), Z = new THREE.Vector3(...z);
  Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}

/** A socket's turn on its joint, from its `basis` or its `rot`. */
export const socketQuat = (socket) => (socket.basis ? frameQuat(socket.basis.y, socket.basis.z) : poseQuat(socket.rot).normalize());

/** The lowest point of a rigged model in a pose ({ rot, move } as a clip gives it), each vertex moved by its joints. */
export function lowestIn(model, pose) {
  const world = [];
  for (const [i, j] of model.joints.entries()) {
    const local = j.parent === null ? j.at : j.at.map((v, k) => v - model.at(j.parent)[k]);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...local.map((v, k) => v + (pose.move?.[j.name]?.[k] ?? 0))), poseQuat(pose.rot?.[j.name]).normalize(), new THREE.Vector3(1, 1, 1));
    world[i] = j.parent === null ? m : world[model.jointIndex.get(j.parent)].clone().multiply(m);
  }
  const moves = world.map((m, i) => m.multiply(new THREE.Matrix4().makeTranslation(...model.joints[i].at.map((v) => -v))).elements);
  let lowest = Infinity;
  for (const part of model.parts.values())
    for (let v = 0; v < part.pos.length / 3; v++) {
      let y = 0;
      for (let k = 0; k < 4; k++) {
        const w = part.wgt[v * 4 + k], e = moves[part.jnt[v * 4 + k]];
        if (w) y += w * (e[1] * part.pos[v * 3] + e[5] * part.pos[v * 3 + 1] + e[9] * part.pos[v * 3 + 2] + e[13]);
      }
      lowest = Math.min(lowest, y);
    }
  return lowest;
}

/**
 * Keeps clips on the ground however the body is dressed: at every moment the hips rise or drop so that the lowest point
 * of the skinned mesh is at y = 0, as in a fall, where first the feet, then the seat, then the back bear it. A clip in
 * `airborne` (a run, with strides off the ground) is only lifted where it would sink.
 */
export function grounded(model, airborne = []) {
  for (const clip of model.clips) {
    const pose = clip.pose, lift = airborne.includes(clip.name);
    clip.pose = (t) => {
      const p = pose(t), [x, y, z] = p.move.Hips, low = lowestIn(model, p);
      return { ...p, move: { ...p.move, Hips: [x, y - (lift ? Math.min(0, low) : low), z] } };
    };
  }
}

/**
 * Samples a clip: `pose(t)` gives { rot: { joint: [x, y, z] }, move: { joint: [dx, dy, dz] } } at a time t in seconds,
 * and each joint gets one rotation per key (its bind rotation, identity, where the pose leaves it out) and, where moved,
 * its bind place plus the offset. Quaternions keep to one hemisphere from key to key.
 */
export function sampleClip(model, clip) {
  const times = Array.from({ length: clip.keys + 1 }, (_, i) => (clip.seconds * i) / clip.keys);
  const poses = times.map((t) => clip.pose(t));
  const tracks = [];
  for (const [j, joint] of model.joints.entries()) {
    let prev = null;
    const rot = poses.map((p) => {
      const q = poseQuat(p.rot?.[joint.name]).normalize();
      if (prev && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev = q;
      return [q.x, q.y, q.z, q.w];
    });
    tracks.push({ joint: j, path: 'rotation', values: rot });
    if (poses.some((p) => p.move?.[joint.name])) {
      const local = joint.parent === null ? joint.at : joint.at.map((v, k) => v - model.at(joint.parent)[k]);
      tracks.push({ joint: j, path: 'translation', values: poses.map((p) => local.map((v, k) => v + (p.move?.[joint.name]?.[k] ?? 0))) });
    }
  }
  return { times, tracks };
}
