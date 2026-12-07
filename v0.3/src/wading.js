import * as T from 'three';
import { pigment } from './art.js';

export const rippleCount = 4;
const dropletsPerStep = 6;
const rippleLife = 1.30;
const enterDepth = 0.035;
const exitDepth = 0.015;
const surfaceFlow = 0.22;
const flowProbe = 0.3;
const clamp = T.MathUtils.clamp;

export function wadingUniforms() {
  return {
    wader: { value: new T.Vector4() },
    wadeWake: { value: 0 },
    wadeRipples: { value: Array.from({ length: rippleCount }, () => new T.Vector4()) },
    wadeActive: { value: 0 },
  };
}

export class Wading {
  constructor(scene, core, hero, water, reduced) {
    this.core = core;
    this.uniforms = water.material.uniforms;
    this.reduced = reduced;
    this.feet = ['L', 'R'].map((side) =>
      hero.getObjectByName('Foot' + side) ?? hero.getObjectByName('Foot.' + side),
    );
    this.anchor = new T.Vector3();
    this.pose = new T.Object3D();
    this.drops = new T.InstancedMesh(
      new T.OctahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ color: pigment('Foam'), opacity: 0.77, transparent: true, depthWrite: false, toneMapped: false }),
      rippleCount * dropletsPerStep,
    );
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 2;
    this.drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(this.drops);
    this.rings = Array.from({ length: rippleCount }, () => ({ age: rippleLife }));
    this.reset();
  }

  reset(state) {
    this.depth = state?.waterDepth ?? 0;
    this.wet = this.depth >= enterDepth;
    this.previousX = state?.x;
    this.previousZ = state?.z;
    this.stride = this.foot = this.nextRing = this.impacts = this.steps = this.wake = 0;
    this.last = null;
    for (const ring of this.rings) ring.age = rippleLife;
    this.uniforms.wader.value.set(0, 0, 0, -1);
    this.uniforms.wadeActive.value = this.uniforms.wadeWake.value = 0;
    this.drops.visible = false;
  }

  get snapshot() {
    return {
      wet: this.wet,
      depth: this.depth,
      wake: this.wake,
      impacts: this.impacts,
      steps: this.steps,
      last: this.last,
    };
  }

  riverSlope(z) {
    return (this.core.RiverCenter(z + flowProbe) - this.core.RiverCenter(z - flowProbe)) / (2 * flowProbe);
  }

  impact(kind, state, depth, fallbackX, fallbackZ, foot = this.foot) {
    const left = foot === 0;
    const bone = this.feet[foot];
    this.foot = 1 - foot;
    const facing = state.facing;
    const spread = left ? -0.14 : 0.14;
    const point = this.anchor.set(
      state.x + Math.cos(facing) * spread + 0.08 * Math.sin(facing),
      0,
      state.z - Math.sin(facing) * spread + 0.08 * Math.cos(facing),
    );
    if (bone && kind === 'step') bone.getWorldPosition(point);
    if (this.core.WaterDepth(point.x, point.z, !!state.built) < exitDepth) {
      point.x = fallbackX;
      point.z = fallbackZ;
    }
    const strength = kind === 'enter' ? 0.44 : kind === 'exit' ? 0.20 : 0.36;
    const energy = clamp(strength + depth * 0.50 + state.speed * 0.073, 0, 1);
    const event = { kind, energy, x: point.x, z: point.z };
    const slope = this.riverSlope(point.z);
    const flowZ = surfaceFlow / Math.hypot(slope, 1);
    Object.assign(this.rings[this.nextRing], event, { age: 0, facing, left, flowX: slope * flowZ, flowZ });
    this.nextRing = (this.nextRing + 1) % this.rings.length;
    this.impacts++;
    if (kind === 'step') this.steps++;
    this.last = event;
    return event;
  }

  frame(state, dt, playing, gait) {
    if (!playing) {
      this.reset();
      return null;
    }
    const { x, z, speed } = state;
    const depth = state.waterDepth ?? 0;
    const lastX = this.previousX ?? x, lastZ = this.previousZ ?? z;
    const dx = x - lastX, dz = z - lastZ;
    const distance = Math.hypot(dx, dz);
    if (distance > 2) this.reset(state);
    const wet = this.wet ? depth > exitDepth : depth >= enterDepth;
    let event = null;
    if (wet !== this.wet) {
      if (wet) event = this.impact('enter', state, depth, x, z);
      else if (speed > 0.15) event = this.impact('exit', state, this.depth, lastX, lastZ);
      this.stride = 0;
    } else if (wet && speed > 0.15 && distance < 2) {
      if (gait?.plantedFoot != null) {
        this.stride = 0;
        if (gait.footContact != null)
          event = this.impact('step', state, depth, x, z, 1 - gait.footContact);
      } else if (!gait?.animate) {
        // The fallback model has no animated feet.
        this.stride += distance;
        const strideLength = 0.51 - depth * 0.26;
        if (this.stride >= strideLength) {
          this.stride -= strideLength;
          event = this.impact('step', state, depth, x, z);
        }
      }
    }
    this.previousX = x;
    this.previousZ = z;
    this.wet = wet;
    this.depth = depth;
    const reduced = this.reduced.matches;
    const wantWake = wet ? (0.13 + Math.min(0.60, speed * 0.19)) * (reduced ? 0.35 : 1) : 0;
    this.wake += (wantWake - this.wake) * (1 - Math.exp(-12 * dt));
    const u = this.uniforms;
    if (wet) {
      const slope = this.riverSlope(z);
      const flowZ = surfaceFlow / Math.hypot(slope, 1);
      // The wake trails relative to the current, even when the traveler stands still.
      const travel = speed > .15 && dt > 0 ? 1 / dt : 0;
      const aheadX = dx * travel - slope * flowZ, aheadZ = dz * travel - flowZ;
      const direction = u.wader.value;
      let heading = Math.atan2(direction.w, direction.z);
      if (Math.hypot(aheadX, aheadZ) > .001) {
        const cross = direction.z * aheadZ - direction.w * aheadX;
        const dot = direction.z * aheadX + direction.w * aheadZ;
        // Rotate through the turn so an about-face cannot collapse the wake's axis.
        heading += Math.atan2(cross, dot) * (1 - Math.exp(-14 * dt));
      }
      direction.set(x, z, Math.cos(heading), Math.sin(heading));
    }
    u.wadeWake.value = this.wake;
    let active = this.wake > 0.003;
    let count = 0;
    for (const [index, ring] of this.rings.entries()) {
      if (ring.age < rippleLife) ring.age += dt;
      if (ring.age >= rippleLife) {
        u.wadeRipples.value[index].w = 0;
        continue;
      }
      active = true;
      u.wadeRipples.value[index].set(ring.x + ring.age * ring.flowX, ring.z + ring.age * ring.flowZ, ring.age,
        ring.energy * (reduced ? 0.42 : 1));
      if (!reduced) count = this.spray(ring, count);
    }
    this.drops.count = count;
    this.drops.visible = count > 0;
    if (count) this.drops.instanceMatrix.needsUpdate = true;
    u.wadeActive.value = Number(active);
    return event;
  }

  spray(ring, offset) {
    const age = ring.age;
    const life = ring.kind === 'exit' ? 0.23 : 0.32 + 0.12 * ring.energy;
    if (age >= life) return offset;
    const t = age / life;
    for (let n = 0; n < dropletsPerStep; n++) {
      const turn = ring.facing + (n - 2.5) * 0.55 + (ring.left ? -0.52 : 0.52);
      const travel = (0.03 + t * (0.16 + 0.028 * n)) * (0.63 + 0.44 * ring.energy);
      const crest = Math.sin(Math.PI * t) * (0.06 + ring.energy * 0.13 + (n % 3) * 0.028);
      this.pose.position.set(ring.x + Math.sin(turn) * travel + age * ring.flowX, 0.017 + crest,
        ring.z + Math.cos(turn) * travel + age * ring.flowZ);
      this.pose.scale.set(0.016, 0.038, 0.016).multiplyScalar((1 - t) * (0.66 + ring.energy * 0.58));
      this.pose.rotation.set(n * 1.3 + t, turn, n * 0.4);
      this.pose.updateMatrix();
      this.drops.setMatrixAt(offset++, this.pose.matrix);
    }
    return offset;
  }
}
