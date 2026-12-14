import * as T from 'three';
import { environment, pigment } from './art.js';

// Anchor spell and impact VFX directly to v0.3/art/vale.json pigments for world-to-VFX cohesion.
const palette = {
  blade: environment.paper,
  impact: pigment('GlowAmber'),
  radiant: pigment('Flame'),
  trail: pigment('Ember'),
  healing: pigment('Foam'),
  leaf: pigment('GlowCyan'),
  miss: pigment('SlateLight'),
  charm: pigment('GlowViolet'),
};
const particleLimit = 16;
const tau = Math.PI * 2;
const unitX = new T.Vector3(1, 0, 0);
const unitY = new T.Vector3(0, 1, 0);
const easeOut = (t) => 1 - (1 - t) ** 3;
const progress = (age, duration) => Math.min(1, Math.max(0, age / duration));

const styles = {
  attack: { length: 0.49, impact: 0.12, color: palette.impact },
  opportunity: { length: 0.49, impact: 0.12, color: palette.impact },
  'ally-bow': { length: .67, impact: .40, color: pigment('WoodLight'), projectile: 'arrow' },
  'ally-sling': { length: .67, impact: .40, color: pigment('Cobble'), projectile: 'stone' },
  'sacred-flame': { length: 0.90, impact: 0.29, color: palette.radiant },
  'guiding-bolt': { length: 0.82, impact: 0.35, color: palette.radiant },
  'cure-wounds': { length: 0.96, impact: 0.04, color: palette.healing },
  'charm-person': { length: 0.82, impact: 0.08, color: palette.charm },
};

function meshMaterial() {
  return new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide });
}

function slot(geometry) {
  const group = new T.Group();
  group.visible = false;
  const ring = new T.Mesh(geometry.ring, meshMaterial());
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 3;
  const arc = new T.Mesh(geometry.arc, meshMaterial());
  arc.renderOrder = 4;
  const flare = new T.Mesh(geometry.flare, meshMaterial());
  flare.renderOrder = 5;
  const particles = new T.InstancedMesh(geometry.shard, meshMaterial(), particleLimit);
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  particles.frustumCulled = false;
  particles.renderOrder = 4;
  particles.count = 0;
  const projectile = new T.Mesh(geometry.stone, new T.MeshLambertMaterial({ flatShading: true }));
  projectile.visible = false;
  group.add(ring, arc, flare, particles, projectile);
  return { group, ring, arc, flare, particles, projectile, age: 0, style: null, from: new T.Vector3(), to: new T.Vector3(), end: new T.Vector3() };
}

export class CombatEffects {
  constructor(scene, reducedMotion) {
    const geometry = {
      ring: new T.RingGeometry(0.83, 1, 24),
      arc: new T.RingGeometry(0.79, 1, 20, 1, 0, Math.PI * 1.13),
      flare: new T.OctahedronGeometry(1, 0),
      shard: new T.OctahedronGeometry(1, 0),
      arrow: new T.LatheGeometry([
        new T.Vector2(0, -.31), new T.Vector2(.052, -.30), new T.Vector2(.021, -.18),
        new T.Vector2(.021, .19), new T.Vector2(.062, .19), new T.Vector2(0, .33),
      ], 5),
      stone: new T.IcosahedronGeometry(.095, 0),
    };
    this.geometry = geometry;
    this.reducedMotion = reducedMotion;
    this.slots = Array.from({ length: 4 }, () => slot(geometry));
    for (const { group } of this.slots) scene.add(group);
    this.dummy = new T.Object3D();
    this.started = 0;
    this.last = null;
  }

  clear() {
    for (const fx of this.slots) fx.group.visible = false;
    this.last = null;
  }

  get snapshot() {
    return { started: this.started, last: this.last, active: this.slots.filter(({ group }) => group.visible).length };
  }

  play(event, from, to) {
    const style = styles[event.kind];
    if (!style) return;
    const fx = this.slots.find(({ group }) => !group.visible) ??
      this.slots.reduce((oldest, entry) => (entry.age > oldest.age ? entry : oldest));
    fx.style = style;
    fx.kind = event.kind;
    fx.hit = event.hit;
    fx.critical = event.critical;
    fx.angle = Math.atan2(to.z - from.z, to.x - from.x);
    fx.age = 0;
    fx.from.copy(from);
    fx.to.copy(to);
    fx.end.copy(to);
    fx.projectile.visible = false;
    if (style.projectile) {
      fx.projectile.geometry = this.geometry[style.projectile];
      fx.projectile.material.color.set(style.color);
    }
    if (!event.hit && (style.projectile || fx.kind === 'guiding-bolt' || fx.kind === 'sacred-flame')) {
      fx.end.x += Math.cos(fx.angle + 0.83) * 0.62;
      fx.end.z += Math.sin(fx.angle + 0.83) * 0.62;
    }
    fx.ring.material.color.set(event.hit ? style.color : palette.miss);
    fx.particles.material.color.set(fx.kind === 'cure-wounds' ? palette.leaf : style.color);
    fx.arc.material.color.set(palette.blade);
    fx.flare.material.color.set(style.color);
    fx.group.visible = true;
    this.render(fx);
    this.started++;
    this.last = { kind: event.kind, hit: event.hit, critical: event.critical };
  }

  frame(dt) {
    for (const fx of this.slots) {
      if (!fx.group.visible) continue;
      fx.age += dt;
      if (fx.age >= fx.style.length) fx.group.visible = false;
      else this.render(fx);
    }
  }

  render(fx) {
    const { kind, style, hit, critical, age, ring, flare, arc, particles } = fx;
    const reduced = this.reducedMotion.matches;
    const melee = kind === 'attack' || kind === 'opportunity';
    const healing = kind === 'cure-wounds';
    const charming = kind === 'charm-person';
    const flight = kind === 'guiding-bolt';
    const t = progress(age, style.length);
    const arrival = reduced ? 0 : style.impact;
    const impact = progress(age - arrival, style.length - arrival);
    const arrived = age >= arrival;

    ring.visible = reduced || !melee || hit && arrived;
    ring.position.copy(fx.end).y += 0.06;
    const spread = healing ? 0.72 : critical ? 0.85 : 0.56;
    ring.scale.setScalar(reduced ? 0.56 : 0.26 + easeOut(impact) * spread);
    ring.material.opacity = (hit ? 0.78 : 0.42) * (1 - t);

    if (style.projectile) {
      const release = .12;
      const p = progress(age - release, style.impact - release);
      const shaft = fx.projectile;
      shaft.visible = !reduced && age >= release && !arrived;
      if (shaft.visible) {
        const lift = style.projectile === 'stone' ? .66 : .26;
        shaft.position.copy(fx.from).lerp(fx.end, p);
        shaft.position.y += 1.13 + 4 * lift * p * (1 - p);
        const tangent = this.dummy.position.subVectors(fx.end, fx.from);
        tangent.y += 4 * lift * (1 - 2 * p);
        shaft.quaternion.setFromUnitVectors(unitY, tangent.normalize());
      }
      ring.visible = arrived;
      arc.visible = flare.visible = false;
      if (!reduced && arrived && hit) this.burst(fx, impact, critical ? 6 : 3, false);
      else particles.count = 0;
      return;
    }

    arc.visible = !reduced && melee && t < 0.65;
    arc.position.copy(fx.from).lerp(fx.to, 0.41).y += 0.99;
    arc.rotation.set(-Math.PI / 2, 0, fx.angle - 0.8 + t * 1.25);
    arc.scale.setScalar(0.42 + t * 0.48);
    arc.material.opacity = (hit ? 0.88 : 0.48) * (1 - progress(t, 0.66));

    flare.visible = !reduced && !melee && !healing && !charming && !arrived;
    if (flare.visible) {
      const p = progress(age, arrival);
      if (flight) {
        this.boltPosition(flare.position, fx, p);
        flare.scale.set(0.28, 0.075, 0.075);
        flare.rotation.set(0, -fx.angle, 0);
      } else {
        flare.position.copy(fx.end).y += 1 + (1 - easeOut(p)) * 2.35;
        flare.scale.set(0.14, 0.60 - p * 0.19, 0.14);
        flare.rotation.set(0, p * tau * 0.28, 0.17);
      }
      flare.material.opacity = 0.94;
    }

    if (reduced || (melee && !hit)) {
      particles.count = 0;
      return;
    }
    if (flight && !arrived) {
      this.boltTrail(fx, progress(age, arrival));
    } else if (healing || arrived && hit) {
      this.burst(fx, impact, healing || charming ? 10 : critical ? particleLimit : 11, healing || charming);
    } else {
      particles.count = 0;
    }
  }

  boltPosition(position, fx, p) {
    position.copy(fx.from).lerp(fx.end, p);
    position.y += 1.06 + Math.sin(p * Math.PI) * 0.30;
  }

  boltTrail(fx, p) {
    const { particles } = fx;
    const count = Math.min(8, 1 + Math.floor(p * 22));
    const { dummy } = this;
    particles.material.color.set(palette.trail);
    particles.material.opacity = 0.61;
    for (let i = 0; i < count; i++) {
      this.boltPosition(dummy.position, fx, Math.max(0, p - i * 0.045));
      dummy.position.y += Math.sin(i * 1.08) * 0.044;
      const width = 0.065 - i * 0.004;
      dummy.rotation.set(0, -fx.angle, 0);
      dummy.scale.set(width * 1.8, width, width);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    particles.count = count;
    particles.instanceMatrix.needsUpdate = true;
  }

  burst(fx, p, count, healing) {
    const { particles } = fx;
    const { dummy } = this;
    particles.material.color.set(fx.kind === 'cure-wounds' ? palette.leaf : fx.style.color);
    particles.material.opacity = (1 - p) * 0.88;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399963 + (healing ? p * 1.85 : fx.angle);
      const varied = (i % 5) * 0.135 + 0.44;
      const radius = healing ? 0.25 + varied * 0.26 + Math.sin(p * Math.PI) * 0.19 : (0.15 + easeOut(p) * 0.88) * varied;
      dummy.position.copy(fx.end);
      dummy.position.x += Math.cos(angle) * radius;
      dummy.position.z += Math.sin(angle) * radius;
      dummy.position.y += healing ? 0.33 + p * 1.32 + varied * 0.39 : 0.95 + Math.sin(p * Math.PI) * varied - p * 0.37;
      const size = (healing ? 0.095 : 0.068) * (1 - p * 0.74) * (0.75 + varied * 0.45);
      dummy.scale.set(size, size * (healing ? 1.85 : 2.35), size * 0.70);
      dummy.rotation.set(angle * 0.22 + p, angle, p * 2);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    particles.count = count;
    particles.instanceMatrix.needsUpdate = true;
  }
}

export function castGesture(rig) {
  const arm = rig.getObjectByName('UpperArmL') ?? rig.getObjectByName('UpperArm.L');
  const forearm = rig.getObjectByName('ForearmL') ?? rig.getObjectByName('Forearm.L');
  const chest = rig.getObjectByName('Chest');
  if (!arm || !forearm) return null;
  const start = arm.quaternion.clone();
  const up = unitY.clone().applyQuaternion(start);
  const coilAim = new T.Vector3(-0.34, -0.15, 0.72).normalize();
  const aim = new T.Vector3(-0.16, 0.32, 1).normalize();
  const coiled = new T.Quaternion().setFromUnitVectors(up, coilAim).multiply(start);
  const raised = new T.Quaternion().setFromUnitVectors(up, aim).multiply(start);
  const loose = forearm.quaternion.clone();
  const gathered = loose.clone().multiply(new T.Quaternion().setFromAxisAngle(unitX, -0.92));
  const extended = loose.clone().multiply(new T.Quaternion().setFromAxisAngle(unitX, -0.22));
  const times = [0, 0.12, 0.28, 0.44, 0.64];
  const track = (joint, poses) => new T.QuaternionKeyframeTrack(joint.name + '.quaternion', times,
    poses.flatMap((rotation) => rotation.toArray()));
  const tracks = [
    track(arm, [start, coiled, raised, start.clone().slerp(raised, 0.68), start]),
    track(forearm, [loose, gathered, extended, loose.clone().slerp(gathered, 0.35), loose]),
  ];
  if (chest) {
    const restChest = chest.quaternion.clone();
    const windChest = restChest.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-0.06, -0.22, 0, 'YXZ')));
    const releaseChest = restChest.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0.08, 0.18, 0, 'YXZ')));
    tracks.push(track(chest, [restChest, windChest, releaseChest, restChest.clone().slerp(releaseChest, 0.42), restChest]));
  }
  return new T.AnimationClip('Cast', 0.64, tracks);
}
