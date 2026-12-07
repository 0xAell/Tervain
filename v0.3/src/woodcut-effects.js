import * as T from 'three';
import { pigment } from './art.js';

export const treeImpactTime = 0.67;
export const treeFallDuration = 0.99;
export const rootPullDuration = 0.55;

const profiles = {
  chop: { count: 6, reach: 0.12, lift: 0.46, speed: 0.82, tint: 'WoodLight' },
  fall: { count: 12, reach: 0.48, lift: 0.10, speed: 1.18, tint: 'LeafPine' },
  pull: { count: 11, reach: 0.25, lift: 0.18, speed: 1.04, tint: 'Trail' },
  split: { count: 5, reach: 0.18, lift: 0.20, speed: 0.73, tint: 'WoodLight' },
  stone: { count: 6, reach: 0.22, lift: 0.28, speed: 0.87, tint: 'Schist', shape: [1.1, 0.87, 1.16] },
  ore: { count: 7, reach: 0.24, lift: 0.34, speed: 0.94, tint: 'Copper', shape: [1.08, 0.78, 1.01] },
  reeds: { count: 5, reach: 0.18, lift: 0.36, speed: 0.63, tint: 'Reed', shape: [2.2, 0.28, 0.72] },
  herbs: { count: 5, reach: 0.17, lift: 0.20, speed: 0.54, tint: 'Herb', shape: [1.38, 0.40, 1.16] },
};
const woodChip = [1.8, 0.63, 0.9];

export class ResourceImpactEffects {
  constructor(scene, core) {
    this.core = core;
    this.pose = new T.Object3D();
    this.particles = [];
    this.seed = 1;
    this.mesh = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshLambertMaterial(), 36);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  burst(kind, x, z) {
    const { count, reach, lift, speed, tint, shape = woodChip } = profiles[kind];
    const tone = new T.Color(pigment(tint));
    for (let i = 0; i < count && this.particles.length < 36; i++) {
      const angle = (this.seed++ * 2.399963) % (Math.PI * 2);
      const cos = Math.cos(angle), sin = Math.sin(angle), offset = reach * (0.32 + (i % 4) * 0.19);
      const px = x + cos * offset, pz = z + sin * offset;
      const pace = speed * (0.34 + (i % 5) * 0.14);
      this.particles.push({
        x: px, z: pz, vx: cos * pace, vz: sin * pace,
        y: this.core.Height(px, pz) + lift, vy: 0.74 + (i % 4) * 0.32,
        size: 0.028 + (i % 4) * 0.011, age: 0, life: 0.29 + (i % 4) * 0.067,
        shape, tint: tone.clone().multiplyScalar(0.74 + (i % 5) * 0.12),
      });
    }
  }

  frame(dt, reduced) {
    if (reduced) this.particles.length = 0;
    if (!this.mesh.visible && this.particles.length === 0) return;
    this.particles = this.particles.filter((p) => (p.age += dt) < p.life);
    const pose = this.pose;
    this.particles.forEach((p, i) => {
      const { age } = p;
      const x = p.x + p.vx * age, z = p.z + p.vz * age;
      pose.position.set(x, Math.max(this.core.Height(x, z) + 0.013, p.y + p.vy * age - 5.3 * age * age), z);
      pose.rotation.set(age * 8 + i, age * 5, i * 0.9 - age * 6);
      pose.scale.fromArray(p.shape).multiplyScalar(p.size * (1 - (age / p.life) ** 3));
      pose.updateMatrix();
      this.mesh.setMatrixAt(i, pose.matrix);
      this.mesh.setColorAt(i, p.tint);
    });
    this.mesh.count = this.particles.length;
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

const contactSounds = {
  pine: { body: 108, grit: 1300, decay: 27, edge: .38, gain: .68, seed: 317 },
  timber: { body: 145, grit: 1540, decay: 33, edge: .40, gain: .62, seed: 563 },
  stone: { body: 272, grit: 2100, decay: 42, edge: .52, gain: .65, seed: 419 },
  copper: { body: 365, grit: 2250, decay: 31, edge: .52, gain: .62, seed: 607 },
  rush: { body: 240, grit: 2550, decay: 32, edge: .88, gain: .48, seed: 431 },
  nettle: { body: 195, grit: 1850, decay: 38, edge: .82, gain: .47, seed: 971 },
  'herb-crush': { body: 191, grit: 1050, decay: 27, edge: .55, gain: .31, seed: 769 },
  'cloth-wrap': { body: 103, grit: 875, decay: 19, edge: .94, gain: .34, seed: 127 },
  'reed-twist': { body: 227, grit: 1480, decay: 24, edge: .90, gain: .36, seed: 827 },
  'loot-satchel': { body: 122, grit: 1060, decay: 23, edge: .84, gain: .42, seed: 482 },
  'bread-tear': { body: 207, grit: 1180, decay: 38, edge: .84, gain: .33, seed: 738 },
  'roast-sizzle': { body: 163, grit: 1130, decay: 20, edge: .95, gain: .33, seed: 452 },
  'roast-bite': { body: 134, grit: 850, decay: 27, edge: .59, gain: .26, seed: 254 },
  'door-latch': { body: 340, grit: 1360, decay: 57, edge: .60, gain: .42, seed: 553 },
  'door-board': { body: 99, grit: 720, decay: 26, edge: .28, gain: .52, seed: 861 },
  'hammer-wood': { body: 166, grit: 1340, decay: 43, edge: .29, gain: .60, seed: 743 },
  'hammer-stone': { body: 238, grit: 1690, decay: 48, edge: .44, gain: .52, seed: 653 },
  'rope-pull': { body: 119, grit: 1180, decay: 24, edge: .65, gain: .33, seed: 911 },
};

export function gatherContactSound(material, rate) {
  const profile = contactSounds[material];
  if (!profile) return null;
  const { body, grit, decay, edge, gain, seed } = profile;
  const samples = new Float32Array(Math.ceil(rate * .18));
  const smoothing = 1 - Math.exp(-2 * Math.PI * grit / rate);
  let noise = seed, texture = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
    texture += (noise / 2147483648 - 1 - texture) * smoothing;
    const envelope = Math.min(1, t / .004, (.18 - t) / .03) * Math.exp(-t * decay);
    const resonance = Math.sin(2 * Math.PI * body * t) + .26 * Math.sin(2 * Math.PI * body * 2.39 * t);
    samples[i] = envelope * gain * (edge * texture + (1 - edge) * resonance * .64);
  }
  return samples;
}

// Layer short wood fibers, leaf and soil texture, and a round low body with no sharp treble.
export function woodcutSound(kind, rate) {
  const fall = kind === 'tree-fall';
  const duration = fall ? 1.12 : 0.63;
  const samples = new Float32Array(Math.ceil(rate * duration));
  const filter = (hz) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
  const detailCutoff = filter(1350), lowCutoff = filter(205), outputCutoff = filter(1150);
  const fibers = fall ? [[0.025, 0.63], [0.155, 0.25], [0.32, 0.38]] : [[0.025, 0.32], [0.135, 0.76], [0.202, 0.37]];
  const contact = fall ? treeImpactTime : 0.31;
  const impulse = (time, length) => time < 0 ? 0 : (1 - Math.exp(-time * 310)) * Math.exp(-time * length);
  let seed = fall ? 67391 : 14939, detail = 0, low = 0, output = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    detail += (seed / 2147483648 - 1 - detail) * detailCutoff;
    low += (detail - low) * lowCutoff;
    const grain = detail - low * 0.82;
    let value = 0;
    for (const [at, strength] of fibers) {
      const age = t - at;
      const snap = impulse(age, 65);
      value += strength * (1.45 * grain + 0.27 * Math.sin(2 * Math.PI * (age * 165 - 79 * age * age))) * snap;
    }
    if (fall && t >= 0.18) {
      const age = (t - 0.18) / duration;
      value += grain * 0.55 * Math.sin(Math.PI * age * 1.27) ** 2;
    }
    const hit = t - contact;
    value += (fall ? 1 : 0.55) * impulse(hit, 17) *
      (0.42 * Math.sin(2 * Math.PI * (58 * hit + 20 * (1 - Math.exp(-15 * Math.max(0, hit))) / 15)) + 1.05 * low + 0.31 * grain);
    value += grain * (fall ? 0.54 : 0.23) * impulse(hit - 0.06, 12);
    output += (value - output) * outputCutoff;
    samples[i] = Math.tanh(output * 1.46) * Math.min(1, (duration - t) / 0.052);
  }
  return samples;
}
