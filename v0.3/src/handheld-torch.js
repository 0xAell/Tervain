import * as T from 'three';
import { beam, box, part } from './models.js';
import { pigment } from './art.js';

const flameCone = new T.ConeGeometry(0.058, 0.21, 6);
flameCone.translate(0, 0.095, 0);
const coreCone = new T.ConeGeometry(0.032, 0.13, 5);
coreCone.translate(0, 0.06, 0);
const sparkGeo = new T.OctahedronGeometry(0.018, 0);

/**
 * Player handheld pine-resin torch inspired by Gothic 3 cavern & night exploration
 * (frame-by-frame study burst B09, frames 2,646,600..2,646,647: +0.239 warm bounce,
 * 60fps dual-harmonic breath envelope, and velocity-trailing flame tip).
 */
export class HandheldTorch {
  constructor(scene, hero, reduced, software = false) {
    this.scene = scene;
    this.hero = hero;
    this.reduced = reduced;
    this.software = software;
    this.lit = false;
    this.stowed = false;
    this.intensity = 0;

    this.holder = new T.Group();
    this.holder.name = 'Traveler handheld torch';
    this.holder.visible = false;

    // Carved ash shaft, iron fire-basket collar, and pitch-soaked wrap.
    beam(this.holder, 'WoodDark', [0, -0.14, 0], [0, 0.28, 0], 0.032, 0.032);
    box(this.holder, 'IronDark', 0, 0.23, 0, 0.056, 0.038, 0.056);
    box(this.holder, 'Coal', 0, 0.295, 0, 0.066, 0.085, 0.066);
    box(this.holder, 'Iron', 0, 0.33, 0, 0.074, 0.018, 0.074);

    const outerMat = new T.MeshBasicMaterial({
      color: pigment('Ember'),
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    const innerMat = new T.MeshBasicMaterial({
      color: pigment('Flame'),
      transparent: true,
      opacity: 0.96,
      toneMapped: false,
    });
    this.flamePivot = new T.Group();
    this.flamePivot.position.set(0, 0.34, 0);
    this.outerFlame = new T.Mesh(flameCone, outerMat);
    this.innerFlame = new T.Mesh(coreCone, innerMat);
    this.flamePivot.add(this.outerFlame, this.innerFlame);
    this.holder.add(this.flamePivot);

    const hand = hero.getObjectByName('Hand.L') ?? hero.getObjectByName('HandL');
    if (hand) {
      this.holder.position.set(0, 0.04, 0.03);
      this.holder.rotation.set(0.42, 0, 0.12);
      hand.add(this.holder);
    } else {
      this.holder.position.set(-0.34, 0.96, 0.22);
      this.holder.rotation.set(0.28, 0, 0.08);
      hero.add(this.holder);
    }

    this.light = new T.PointLight('#ffa458', 0, software ? 5.2 : 6.8, 1.65);
    this.light.castShadow = false;
    scene.add(this.light);

    const sparkMat = new T.MeshBasicMaterial({
      color: pigment('GlowAmber'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false,
    });
    this.sparks = Array.from({ length: software ? 0 : 6 }, (_, i) => {
      const mesh = new T.Mesh(sparkGeo, sparkMat.clone());
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, phase: i / 6, seed: i * 1.91 };
    });

    this._tipWorld = new T.Vector3();
    this._invQuat = new T.Quaternion();
    this._trailLocal = new T.Vector3();
  }

  setLit(next) {
    const target = Boolean(next);
    if (this.lit === target) return this.lit;
    this.lit = target;
    return this.lit;
  }

  toggle() {
    return this.setLit(!this.lit);
  }

  frame(t, dt, state, { playing = false, indoors = false, dusk = 0 } = {}) {
    const busyHands = state && (state.gatherTool >= 0 || state.roll > 0 || state.health <= 0);
    this.stowed = Boolean(busyHands || indoors || !playing);
    const active = this.lit && !this.stowed;
    this.holder.visible = active;

    const targetBase = active ? (3.35 + dusk * 1.45) : 0;
    const rate = dt > 0 ? 1 - Math.exp(-14 * dt) : 1;
    this.intensity += (targetBase - this.intensity) * rate;

    if (!active && this.intensity < 0.02) {
      this.intensity = 0;
      this.light.intensity = 0;
      for (const s of this.sparks) s.mesh.visible = false;
      return;
    }

    const reduced = this.reduced?.matches;
    const flicker = reduced
      ? 1
      : 1 + 0.11 * Math.sin(t * 7.3) + 0.07 * Math.sin(t * 14.9 + 1.1) + 0.04 * Math.cos(t * 23.4);

    if (active) {
      this.holder.updateWorldMatrix(true, false);
      this._tipWorld.set(0, 0.42, 0).applyMatrix4(this.holder.matrixWorld);
      this.light.position.copy(this._tipWorld);

      // Velocity-trailing flame tilt measured in burst B09 (frames 28..47): flame leans opposite travel.
      if (!reduced && state) {
        const speed = Math.min(5.2, state.speed || 0);
        const worldBackX = -Math.sin(state.facing || 0) * speed * 0.095;
        const worldBackZ = -Math.cos(state.facing || 0) * speed * 0.095;
        this.holder.getWorldQuaternion(this._invQuat).invert();
        this._trailLocal.set(worldBackX, 1, worldBackZ).applyQuaternion(this._invQuat).normalize();
        const targetRotX = T.MathUtils.clamp(this._trailLocal.z * 0.65, -0.52, 0.52);
        const targetRotZ = T.MathUtils.clamp(-this._trailLocal.x * 0.65, -0.52, 0.52);
        this.flamePivot.rotation.x += (targetRotX - this.flamePivot.rotation.x) * rate;
        this.flamePivot.rotation.z += (targetRotZ - this.flamePivot.rotation.z) * rate;
      } else {
        this.flamePivot.rotation.set(0, 0, 0);
      }

      this.outerFlame.scale.set(0.94 + 0.06 * flicker, 0.9 + 0.16 * flicker, 0.94 + 0.06 * flicker);
      this.innerFlame.scale.setScalar(0.92 + 0.1 * flicker);
    }

    this.light.intensity = this.intensity * flicker;

    for (const spark of this.sparks) {
      if (!active || reduced) {
        spark.mesh.visible = false;
        continue;
      }
      spark.mesh.visible = true;
      const cycle = (t * 0.85 + spark.phase) % 1;
      spark.mesh.position.set(
        this._tipWorld.x + Math.sin(t * 3.4 + spark.seed) * 0.09 * cycle,
        this._tipWorld.y + cycle * 0.58,
        this._tipWorld.z + Math.cos(t * 2.9 + spark.seed) * 0.09 * cycle,
      );
      const fade = Math.sin(cycle * Math.PI);
      spark.mesh.scale.setScalar(0.65 + (1 - cycle) * 0.55);
      spark.mesh.material.opacity = 0.78 * fade;
    }
  }

  get state() {
    return {
      lit: this.lit,
      active: this.lit && !this.stowed,
      intensity: Number(this.light.intensity.toFixed(3)),
    };
  }
}
