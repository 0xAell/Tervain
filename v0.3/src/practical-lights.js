import * as T from 'three';
import { fixtureEmitters } from './models.js';

const styles = {
  post: { color: '#ffc78e', intensity: 8.5, range: 4.8, pulse: 0.025 },
  porch: { color: '#ffc78e', intensity: 3.4, range: 3.7, pulse: 0.025 },
  sign: { color: '#ffc78e', intensity: 4, range: 3.7, pulse: 0.025 },
  skiff: { color: '#ffc78e', intensity: 2.8, range: 3.15, pulse: 0.027 },
  window: { color: '#ffcf9c', intensity: 5, range: 3.45, pulse: 0 },
  fire: { color: '#ffa26b', intensity: 2.45, range: 3.35, pulse: 0.14 },
};

export const waterLampCount = 3;
export function practicalStrength(kind, darkness) {
  const night = T.MathUtils.smoothstep(darkness, .04, .86);
  const daytime = kind === 'fire' ? .45 : kind === 'window' ? .05 : .14;
  return T.MathUtils.lerp(daytime, 1, night);
}
function glowKind(material) {
  const swatch = material.userData.swatch;
  if (swatch === 'Window' || ['M_Tervain_window_warm', 'Vale_Glass'].includes(material.name)) return 'window';
  if (swatch === 'Flame' || material.name === 'M_Tervain_glow_amber') return 'lantern';
  return null;
}

const forwards = new T.Vector3(0, 0, 1);

export class PracticalLights {
  constructor(scene, software) {
    this.fixed = [];
    this.placed = [];
    this.placements = new WeakMap();
    this.glowMaterials = new Map();
    this.river = [];
    this.waterGlow = Array.from({ length: waterLampCount }, () => new T.Vector4());
    this.frustum = new T.Frustum();
    this.projection = new T.Matrix4();
    this.sphere = new T.Sphere();
    const make = (count, create) => Array.from({ length: count }, () => {
      const lamp = create();
      scene.add(lamp);
      if (lamp.isSpotLight) scene.add(lamp.target);
      return { lamp, fixture: null, fade: 0 };
    });
    // Keep light counts stable in the main and reflected scene, including when a fire is placed.
    this.points = make(software ? 3 : 4, () => new T.PointLight(0xffffff, 0));
    this.windows = make(software ? 2 : 3, () => new T.SpotLight(0xffffff, 0, 0, 0.83, 0.78));
  }

  sources(root, shore) {
    const lanternStyle = shore ?? (root.userData.slot === 'sign' ? 'sign' : 'porch');
    return fixtureEmitters(root).map((marker) => {
      const kind = marker.userData.lightKind;
      const style = styles[kind === 'lantern' ? lanternStyle : kind];
      return {
        kind, marker, style, active: 0,
        position: new T.Vector3(),
        direction: kind === 'window' ? new T.Vector3() : null,
        phase: marker.id * 2.39996,
        dynamic: shore === 'skiff',
      };
    });
  }

  dressGlow(root, fixtures) {
    const kinds = new Set(fixtures.map(({ kind }) => kind));
    const exteriorGlow = (material) => {
      const kind = glowKind(material);
      if (!kinds.has(kind) || !(material.emissiveIntensity > 0)) return material;
      if (!this.glowMaterials.has(material)) {
        const instance = material.clone();
        instance.onBeforeCompile = material.onBeforeCompile;
        instance.customProgramCacheKey = material.customProgramCacheKey;
        this.glowMaterials.set(material, { instance, kind, intensity: material.emissiveIntensity });
      }
      return this.glowMaterials.get(material).instance;
    };
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(exteriorGlow) : exteriorGlow(mesh.material);
    });
  }

  add(root, shore) {
    const fixtures = this.sources(root, shore);
    if (fixtures.some(({ kind }) => kind === 'window' || kind === 'lantern')) this.dressGlow(root, fixtures);
    for (const fixture of fixtures) this.pose(fixture);
    this.fixed.push(...fixtures);
    if (shore && this.river.length < waterLampCount) {
      const lamp = fixtures.find(({ kind }) => kind === 'lantern');
      if (lamp) this.river.push(lamp);
    }
  }

  setPlaced(entries) {
    this.placed = [];
    for (const { model, data } of entries) {
      if (data.project || data.slot !== 'campfire') continue;
      if (!this.placements.has(model)) {
        const fixtures = this.sources(model);
        for (const fixture of fixtures) this.pose(fixture);
        this.placements.set(model, fixtures);
      }
      this.placed.push(...this.placements.get(model));
    }
  }

  pose(fixture) {
    const { marker, position, direction } = fixture;
    marker.updateWorldMatrix(true, false);
    position.setFromMatrixPosition(marker.matrixWorld);
    if (direction) {
      direction.copy(forwards).transformDirection(marker.matrixWorld);
      position.addScaledVector(direction, 0.12);
      direction.y -= 0.48;
      direction.normalize();
    } else if (fixture.kind === 'fire') position.y += 0.12;
  }

  rank(pool, candidates, focus, windows) {
    const resident = new Set(pool.map(({ fixture }) => fixture));
    const nearby = [];
    for (const fixture of candidates) {
      if (fixture.marker.userData.disabled || Boolean(fixture.direction) !== windows) continue;
      this.sphere.center.copy(fixture.position);
      this.sphere.radius = fixture.style.range + 1;
      if (!this.frustum.intersectsSphere(this.sphere)) continue;
      const dx = focus.x - fixture.position.x, dz = focus.z - fixture.position.z;
      let distance = Math.hypot(dx, dz);
      if (fixture.direction && distance > 0.01) {
        const forward = (fixture.direction.x * dx + fixture.direction.z * dz) / distance;
        distance += Math.max(0, 0.2 - forward) * 2;
      }
      if (resident.has(fixture)) distance -= 1.25;
      nearby.push({ fixture, distance });
    }
    nearby.sort((a, b) => a.distance - b.distance);
    return nearby.slice(0, pool.length).map(({ fixture }) => fixture);
  }

  pulse(fixture, time, reduced) {
    const { pulse } = fixture.style;
    if (reduced || !pulse) return 1;
    const phase = time + fixture.phase;
    return 1 + pulse * (0.58 * Math.sin(phase * 6.1) + 0.42 * Math.sin(phase * 11.7));
  }

  updatePool(pool, selected, time, dt, reduced, darkness) {
    const assigned = new Set(pool.map(({ fixture }) => fixture));
    const blend = dt > 0 ? 1 - Math.exp(-14 * dt) : 1;
    for (const slot of pool) {
      const remains = selected.includes(slot.fixture);
      slot.fade += (Number(remains) - slot.fade) * blend;
      if (!remains && slot.fade < 0.018) {
        if (slot.fixture) slot.fixture.active = 0;
        slot.fixture = selected.find((fixture) => !assigned.has(fixture)) ?? null;
        assigned.add(slot.fixture);
        slot.fade = slot.fixture && dt === 0 ? 1 : 0;
      }
      const { fixture, lamp } = slot;
      if (!fixture) {
        lamp.intensity = 0;
        continue;
      }
      lamp.position.copy(fixture.position);
      if (fixture.direction) lamp.target.position.copy(fixture.position).add(fixture.direction);
      lamp.color.set(fixture.style.color);
      lamp.distance = fixture.style.range;
      fixture.active = lamp.intensity = fixture.style.intensity * slot.fade * this.pulse(fixture, time, reduced) * practicalStrength(fixture.kind, darkness);
    }
  }

  frame(camera, focus, time, dt, reduced, darkness) {
    camera.updateMatrixWorld();
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projection);
    for (const { instance, kind, intensity } of this.glowMaterials.values())
      instance.emissiveIntensity = intensity * practicalStrength(kind, darkness);
    const fixtures = [...this.fixed, ...this.placed];
    for (const fixture of fixtures) if (fixture.dynamic) this.pose(fixture);
    this.updatePool(this.points, this.rank(this.points, fixtures, focus, false), time, dt, reduced, darkness);
    this.updatePool(this.windows, this.rank(this.windows, fixtures, focus, true), time, dt, reduced, darkness);
    for (let i = 0; i < this.river.length; i++) {
      const fixture = this.river[i], { x, y, z } = fixture.position;
      this.waterGlow[i].set(x, y, z, 0.14 * this.pulse(fixture, time, reduced) * practicalStrength(fixture.kind, darkness));
    }
  }

  get snapshot() {
    return {
      fixtures: [...this.fixed, ...this.placed].map(({ kind, position, direction, style, active }) => ({
        kind, position: position.toArray(), direction: direction?.toArray() ?? null,
        range: style.range, active,
      })),
      water: this.waterGlow.filter((lamp) => lamp.w > 0).map(({ x, y, z, w }) => ({
        position: [x, y, z], strength: w,
      })),
      glow: Array.from(this.glowMaterials.values(), ({ instance, kind }) => ({
        kind, intensity: instance.emissiveIntensity,
      })),
      budget: { points: this.points.length, windows: this.windows.length },
    };
  }
}
