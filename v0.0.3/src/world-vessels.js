/**
 * Live 3D Sky-Barge (Wind-Airship) & Coastal Caravel silhouettes for Bellwether Vale.
 * Synchronized directly to WorldTransit's continuous WoW-style vessel schedule so players
 * can literally watch Cloudspire cruising across the upper sky ridge and HMS Bellwether
 * gliding along the southern river mouth as they approach and depart!
 */

import * as T from 'three';
import { box, beam, part } from './models.js';

function buildSkyBarge() {
  const root = new T.Group();
  root.name = 'Sky-Barge Cloudspire';

  // Woven linen dirigible gasbag with tapered fore/aft hull
  const envelopeGeo = new T.SphereGeometry(1, 14, 10);
  part(root, envelopeGeo, 'Linen', 0, 2.35, 0, 1.38, 1.12, 3.35);
  // Decorative ochre & sanctuary-teal meridian bands
  const bandGeo = new T.CylinderGeometry(1.39, 1.39, 0.34, 14);
  bandGeo.rotateX(Math.PI / 2);
  part(root, bandGeo, 'Ochre', 0, 2.35, 0.45, 0.99, 0.81, 1);
  part(root, bandGeo, 'Cloak', 0, 2.35, -0.55, 0.97, 0.79, 1);

  // Brass longitudinal keel rib & dorsal tail fins
  box(root, 'Brass', 0, 1.32, 0, 0.14, 0.12, 5.1);
  box(root, 'Ochre', 0, 2.95, -2.75, 0.08, 1.25, 1.35);
  box(root, 'Canvas', 0, 2.35, -2.85, 2.15, 0.08, 1.15);

  // Suspension rigging cables from envelope to timber gondola
  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-1.25, 1.15]) {
      beam(root, 'Rope', [sx * 1.3, 1.55, sz], [sx * 0.78, 0.34, sz * 0.82], 0.04);
    }
  }

  // Timber gondola hull, captain's prow, and warm stern cabin lantern
  box(root, 'WoodDark', 0, 0.0, 0, 1.18, 0.56, 2.85);
  box(root, 'WoodLight', 0, 0.32, 0, 1.28, 0.12, 2.98);
  box(root, 'Wood', 0, 0.54, 1.35, 0.82, 0.38, 0.58);
  box(root, 'GlowAmber', 0, 0.52, -1.48, 0.28, 0.34, 0.28);

  // Twin side wind-propellers mounted on brass outriggers
  const rotors = [];
  for (const side of [-1, 1]) {
    beam(root, 'Brass', [side * 0.58, 0.18, -0.35], [side * 1.18, 0.22, -0.35], 0.06);
    const hub = new T.Group();
    hub.position.set(side * 1.2, 0.22, -0.35);
    box(hub, 'WoodLight', 0, 0, 0, 0.07, 1.18, 0.14);
    box(hub, 'WoodLight', 0, 0, 0, 0.07, 0.14, 1.18);
    box(hub, 'Brass', 0, 0, 0, 0.16, 0.16, 0.16);
    root.add(hub);
    rotors.push(hub);
  }

  // Softly prevent raycasting & unnecessary shadow bloat
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return { root, rotors };
}

function buildCoastalCaravel() {
  const root = new T.Group();
  root.name = 'Caravel HMS Bellwether';

  // Multi-strake wooden hull with raised quarterdeck & bowsprit
  box(root, 'WoodDark', 0, 0.22, 0, 1.52, 0.62, 4.15);
  box(root, 'Wood', 0, 0.58, -0.15, 1.62, 0.24, 4.32);
  box(root, 'WoodLight', 0, 0.92, -1.35, 1.48, 0.52, 1.55);
  beam(root, 'Wood', [0, 0.68, 1.95], [0, 1.26, 3.25], 0.09);

  // Main mast & foremast
  beam(root, 'WoodDark', [0, 0.5, 0.12], [0, 4.85, 0.12], 0.12);
  beam(root, 'WoodDark', [0, 0.5, 1.38], [0, 3.65, 1.38], 0.09);

  // Yards & billowing square sails with Tervain ochre band
  beam(root, 'Wood', [-1.62, 3.72, 0.22], [1.62, 3.72, 0.22], 0.07);
  box(root, 'Linen', 0, 2.65, 0.28, 3.02, 2.05, 0.09);
  box(root, 'Ochre', 0, 2.65, 0.31, 3.04, 0.36, 0.10);
  box(root, 'Cloak', 0, 4.78, -0.16, 0.08, 0.34, 0.92);

  beam(root, 'Wood', [-1.12, 2.95, 1.46], [1.12, 2.95, 1.46], 0.06);
  box(root, 'Canvas', 0, 2.2, 1.52, 2.05, 1.4, 0.08);

  // Warm stern lantern
  box(root, 'GlowAmber', 0, 1.45, -2.18, 0.26, 0.32, 0.26);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return { root };
}

export class WorldVessels {
  constructor(scene) {
    this.skyBarge = buildSkyBarge();
    this.caravel = buildCoastalCaravel();
    this.skyBarge.root.scale.setScalar(1.05);
    this.caravel.root.scale.setScalar(0.92);
    scene.add(this.skyBarge.root, this.caravel.root);
    this._phase = 0;
  }

  /**
   * Moves both vessels gracefully along high-sky & outer river-mouth corridors
   * synchronized to the live WorldTransit clock so they feel alive in Bellwether Vale.
   */
  frame(t, dt, transitClock = t, reduced = false) {
    this._phase = reduced ? 0.28 : transitClock;

    // Sky-Barge cruises high across the northern ridge arc (z ~ -24..-18, y ~ 12.5..14.8)
    const airLoop = (this._phase % 72) / 72;
    const airAngle = airLoop * Math.PI * 2;
    const ax = Math.cos(airAngle) * 28.0;
    const az = -22.5 + Math.sin(airAngle) * 7.2;
    const ay = 13.4 + (reduced ? 0 : Math.sin(t * 0.85) * 0.42);
    const adx = -Math.sin(airAngle) * 28.0;
    const adz = Math.cos(airAngle) * 7.2;
    this.skyBarge.root.position.set(ax, ay, az);
    this.skyBarge.root.rotation.y = Math.atan2(adx, adz);
    this.skyBarge.root.rotation.z = reduced ? 0 : Math.sin(t * 0.7) * 0.04;
    if (!reduced) {
      for (const rotor of this.skyBarge.rotors) {
        rotor.rotation.x += dt * 7.4;
      }
    }

    // Coastal Caravel glides along the far southern river estuary (x ~ -18..22, z ~ 21..25)
    const seaLoop = (this._phase % 84) / 84;
    const seaAngle = seaLoop * Math.PI * 2;
    const sx = 2.0 + Math.sin(seaAngle) * 21.0;
    const sz = 22.8 + Math.cos(seaAngle * 2) * 1.4;
    const sy = -0.08 + (reduced ? 0 : Math.sin(t * 1.15) * 0.06);
    const sdx = Math.cos(seaAngle) * 21.0;
    const sdz = -Math.sin(seaAngle * 2) * 2.8;
    this.caravel.root.position.set(sx, sy, sz);
    this.caravel.root.rotation.y = Math.atan2(sdx, sdz);
    this.caravel.root.rotation.z = reduced ? 0 : Math.sin(t * 0.92) * 0.045;
  }
}
