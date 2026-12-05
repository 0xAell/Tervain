import * as T from 'three';
import { pigment } from './art.js';

const turn = Math.PI * 2;
const amber = new T.Color(pigment('GlowAmber'));
export const skiffMooring = { x: 1.6, z: 5.6, yaw: 1.55 };

// Only lamps on the wharf and the moored skiff spill warm light onto the surface.
export const shoreLights = [
  [-3.35, -1.6, 2.1, 0.105],
  [6.34, 1.56, 2.1, 0.105],
  [skiffMooring.x, skiffMooring.z, 1.8, 0.12],
].map(([x, z, radius, strength]) => ({ x, z, radius, strength, color: amber }));

export function lightAt(lights, x, z, target) {
  target.setRGB(0, 0, 0);
  for (const light of lights) {
    const dx = x - light.x,
      dz = z - light.z;
    const falloff = 1 - (dx * dx + dz * dz) / (light.radius * light.radius);
    if (falloff > 0) {
      const weight = falloff * falloff * light.strength;
      target.r += light.color.r * weight;
      target.g += light.color.g * weight;
      target.b += light.color.b * weight;
    }
  }
  return target;
}

// One short fan of lit droplets at the trout's re-entry, sharing the ripple's clock.
function spray() {
  const drops = new T.InstancedMesh(
    new T.OctahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: pigment('Foam'), toneMapped: false }),
    12,
  );
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return drops;
}
const swimPeriod = 13.5,
  landing = 0.61;
function swimPoint(core, phase, target) {
  const a = phase * turn;
  const z = 3.65 + 3.25 * Math.sin(a) + 0.52 * Math.sin(2 * a - 0.3);
  // Keep the western turn clear of the skiff, including the length of the tail.
  return target.set(core.RiverCenter(z) + 0.76 + 0.66 * Math.cos(a + 0.36), z);
}

export class RiverLife {
  constructor(scene, core, models, water) {
    this.core = core;
    this.water = water;
    this.trout = models.make('riverTrout', { animated: true });
    this.tail = this.trout.getObjectByName('TervainTroutTail');
    scene.add(this.trout);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.here = new T.Vector2();
    this.ahead = new T.Vector2();
    this.landed = new T.Vector2();
    swimPoint(core, landing, this.landed);
    this.drops = spray();
    this.dropPose = new T.Object3D();
    scene.add(this.drops);
  }
  frame(time, dt) {
    const reduced = this.reduced.matches,
      phase = (time / swimPeriod + 0.17) % 1;
    const here = swimPoint(this.core, phase, this.here);
    const direction = swimPoint(this.core, phase + 0.002, this.ahead)
      .sub(here)
      .normalize();
    // The trout stays in the stream throughout the loop. Its back breaks the same water plane that draws its wake.
    const airborne = T.MathUtils.clamp((phase - 0.38) / (landing - 0.38), 0, 1);
    const arch = Math.sin(Math.PI * airborne);
    const lift = arch * arch * (reduced ? 0.16 : 0.77);
    this.trout.position.set(here.x, -0.405 + lift, here.y);
    this.trout.rotation.order = 'YXZ';
    this.trout.rotation.y = Math.atan2(direction.x, direction.y);
    this.trout.rotation.x = (reduced ? -0.08 : -0.34) * Math.sin(airborne * turn);
    this.trout.rotation.z = Math.sin(phase * turn) * 0.075;
    if (this.tail) this.tail.rotation.y = Math.sin(time * 6.4) * 0.31;
    this.trout.userData.animate?.('swim', dt);
    const u = this.water.material.uniforms;
    u.swimmer.value.set(here.x, here.y, direction.x, direction.y);
    const age = ((phase - landing + 1) % 1) * swimPeriod;
    u.splash.value.set(this.landed.x, this.landed.y, age, reduced ? 0.2 : 1);
    this.drops.visible = !reduced && age < 0.68;
    if (this.drops.visible) {
      for (let i = 0; i < this.drops.count; i++) {
        const a = i * 2.39996,
          life = 0.43 + 0.22 * (0.5 + 0.5 * Math.sin(i * 3));
        const u = Math.min(1, age / life),
          r = 0.08 + age * (0.58 + 0.43 * (i % 3));
        const pose = this.dropPose;
        pose.position.set(
          this.landed.x + Math.cos(a) * r,
          0.01 + 4 * u * (1 - u) * (0.18 + 0.13 * (i % 4)),
          this.landed.y + Math.sin(a) * r,
        );
        pose.scale.set(0.025, 0.046, 0.025).multiplyScalar(1 - u * u);
        pose.updateMatrix();
        this.drops.setMatrixAt(i, pose.matrix);
      }
      this.drops.instanceMatrix.needsUpdate = true;
    }
    const justLanded = this.lastSplashAge !== undefined && age < this.lastSplashAge;
    this.lastSplashAge = age;
    return justLanded;
  }
}
