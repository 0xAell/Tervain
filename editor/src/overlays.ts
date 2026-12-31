import * as THREE from 'three';
import type { EmitterSpec, HexTile, HexTileType } from './types';

export const HEX_OUTER_RADIUS = 0.75;
export const HEX_INNER_RADIUS = (Math.sqrt(3) / 2) * HEX_OUTER_RADIUS; // ~0.649519 m

const HEX_COLORS: Record<HexTileType, { fill: number; stroke: number }> = {
  hitbox: { fill: 0xe38252, stroke: 0xffb38a },
  walkable: { fill: 0x4fc4ad, stroke: 0x9ef2df },
  perimeter: { fill: 0x6f8d96, stroke: 0xa9c7cf },
};

/** Axial pointy-top hex (corner toward +Z) -> world (x, z) in metres (`kit.json` convention). */
export function axialToWorld(q: number, r: number): { x: number; z: number } {
  return {
    x: (2 * q + r) * HEX_INNER_RADIUS,
    z: 1.5 * r * HEX_OUTER_RADIUS,
  };
}

/** World (x, z) in metres -> rounded axial pointy-top hex (q, r). */
export function worldToAxial(x: number, z: number): { q: number; r: number } {
  const rf = z / (1.5 * HEX_OUTER_RADIUS);
  const qf = (x / HEX_INNER_RADIUS - rf) / 2;
  const sf = -qf - rf;

  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);

  const dq = Math.abs(rq - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(rs - sf);

  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq === 0 ? 0 : rq, r: rr === 0 ? 0 : rr };
}

function createPointyHexOutlineGeometry(radius: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const angle = (Math.PI / 3) * i;
    // Corner toward +Z at i = 0 -> sin(0)=0, cos(0)=1 -> (0, 0, radius)
    pts.push(new THREE.Vector3(Math.sin(angle) * radius, 0, Math.cos(angle) * radius));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function createPointyHexDiscGeometry(radius: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const x = Math.sin(angle) * radius;
    const y = Math.cos(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geom = new THREE.ShapeGeometry(shape);
  // Rotate XY shape into XZ plane (+Y up, +Y of shape -> +Z)
  const pos = geom.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    pos.setXYZ(i, sx, 0, sy);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * 1.80 m Tervain Human Scale Reference Silhouette + Architectural Height Ticks
 * (0.45 m bench seat, 0.92 m counter/hip, 1.48 m shoulder, 1.80 m crown, 2.15 m door lintel).
 */
export function createHumanScaleReference(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HumanScaleReference_1.80m';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xeac084,
    roughness: 0.55,
    metalness: 0.15,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xf4d29c,
    transparent: true,
    opacity: 0.78,
  });

  // Legs (0.00 -> 0.88 m)
  const legGeom = new THREE.CapsuleGeometry(0.068, 0.72, 6, 12);
  for (const side of [-0.105, 0.105]) {
    const leg = new THREE.Mesh(legGeom, bodyMat);
    leg.position.set(side, 0.44, 0);
    group.add(leg);
  }

  // Pelvis + Torso (0.86 -> 1.48 m)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.34, 6, 14), bodyMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.set(0, 1.18, 0);
  group.add(torso);

  // Arms in relaxed A-pose
  const armGeom = new THREE.CapsuleGeometry(0.052, 0.54, 6, 10);
  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(armGeom, bodyMat);
    arm.position.set(dir * 0.255, 1.14, 0);
    arm.rotation.z = dir * 0.18;
    group.add(arm);
  }

  // Head (crown right at 1.80 m!)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), bodyMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.set(0, 1.676, 0);
  group.add(head);

  // Architectural gauge pole at x = -0.38 m with ticks at 0.45 m (seat), 0.92 m (counter), 1.80 m (crown), 2.15 m (door lintel)
  const gaugePoints: THREE.Vector3[] = [
    new THREE.Vector3(-0.38, 0, 0),
    new THREE.Vector3(-0.38, 2.15, 0),
  ];
  for (const tickY of [0.45, 0.92, 1.48, 1.8, 2.15]) {
    const half = tickY === 1.8 || tickY === 2.15 ? 0.16 : 0.08;
    gaugePoints.push(new THREE.Vector3(-0.38 - half, tickY, 0), new THREE.Vector3(-0.38 + half, tickY, 0));
  }
  const pole = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([gaugePoints[0]!, gaugePoints[1]!]),
    lineMat,
  );
  group.add(pole);
  for (let i = 2; i < gaugePoints.length; i += 2) {
    const tick = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([gaugePoints[i]!, gaugePoints[i + 1]!]),
      lineMat,
    );
    group.add(tick);
  }

  // Base contact ring (0.35 m radius)
  const basePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    basePts.push(new THREE.Vector3(Math.cos(a) * 0.3, 0.004, Math.sin(a) * 0.3));
  }
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(basePts), lineMat));
  return group;
}

/** Scrollable metric floor grid + shadow-receiving ground disc for locomotion treadmill testing. */
export class TreadmillFloor {
  readonly group = new THREE.Group();
  private readonly gridGroup = new THREE.Group();
  private scrollOffsetZ = 0;
  private readonly cellStep = 1.0;

  constructor() {
    this.group.name = 'TreadmillFloor';

    // Matte shadow-catcher disc
    const groundDisc = new THREE.Mesh(
      new THREE.CircleGeometry(28, 64),
      new THREE.ShadowMaterial({ opacity: 0.34 }),
    );
    groundDisc.rotation.x = -Math.PI / 2;
    groundDisc.position.y = -0.001;
    groundDisc.receiveShadow = true;
    this.group.add(groundDisc);

    // Metric 1 m major grid + 0.25 m center crosshairs
    const major = new THREE.GridHelper(24, 24, 0x4f787d, 0x22383e);
    (major.material as THREE.Material).transparent = true;
    (major.material as THREE.Material & { opacity: number }).opacity = 0.55;
    major.position.y = 0.001;
    this.gridGroup.add(major);

    const fine = new THREE.GridHelper(6, 24, 0x3b5c61, 0x1b2d33);
    (fine.material as THREE.Material).transparent = true;
    (fine.material as THREE.Material & { opacity: number }).opacity = 0.32;
    fine.position.y = 0.0015;
    this.gridGroup.add(fine);

    // +Z forward direction arrow on the ground so facing (+Z convention) is unmistakable
    const arrowPts = [
      new THREE.Vector3(0, 0.004, 0),
      new THREE.Vector3(0, 0.004, 1.35),
      new THREE.Vector3(-0.14, 0.004, 1.12),
      new THREE.Vector3(0, 0.004, 1.35),
      new THREE.Vector3(0.14, 0.004, 1.12),
    ];
    const forwardArrow = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arrowPts),
      new THREE.LineBasicMaterial({ color: 0x8ad6c4, transparent: true, opacity: 0.72 }),
    );
    this.group.add(forwardArrow);
    this.group.add(this.gridGroup);
  }

  update(dt: number, treadmillSpeedMps: number): void {
    if (Math.abs(treadmillSpeedMps) < 1e-4) {
      this.scrollOffsetZ = 0;
      this.gridGroup.position.z = 0;
      return;
    }
    // Character walks toward +Z, so the floor scrolls toward -Z at treadmillSpeedMps.
    this.scrollOffsetZ = (this.scrollOffsetZ - treadmillSpeedMps * dt) % this.cellStep;
    this.gridGroup.position.z = this.scrollOffsetZ;
  }
}

/** BitCraft pointy-top axial hex grid + interactive footprint tile layer. */
export class HexFootprintLayer {
  readonly group = new THREE.Group();
  private readonly ambientGroup = new THREE.Group();
  private readonly tilesGroup = new THREE.Group();
  private readonly outlineGeom = createPointyHexOutlineGeometry(HEX_OUTER_RADIUS * 0.97);
  private readonly discGeom = createPointyHexDiscGeometry(HEX_OUTER_RADIUS * 0.95);
  private tiles = new Map<string, HexTile>();

  constructor(ringRadius = 5) {
    this.group.name = 'BitCraftHexFootprintLayer';
    const ambientMat = new THREE.LineBasicMaterial({
      color: 0x3b5d63,
      transparent: true,
      opacity: 0.42,
    });
    for (let q = -ringRadius; q <= ringRadius; q++) {
      const r1 = Math.max(-ringRadius, -q - ringRadius);
      const r2 = Math.min(ringRadius, -q + ringRadius);
      for (let r = r1; r <= r2; r++) {
        const { x, z } = axialToWorld(q, r);
        const line = new THREE.Line(this.outlineGeom, ambientMat);
        line.position.set(x, 0.003, z);
        this.ambientGroup.add(line);
      }
    }
    this.group.add(this.ambientGroup);
    this.group.add(this.tilesGroup);
  }

  setFootprint(footprint: readonly HexTile[]): void {
    this.tiles.clear();
    for (const tile of footprint) {
      this.tiles.set(`${tile.q},${tile.r}`, { ...tile });
    }
    this.rebuildTileMeshes();
  }

  getFootprint(): HexTile[] {
    return [...this.tiles.values()].sort((a, b) => a.r - b.r || a.q - b.q);
  }

  paintTile(q: number, r: number, brush: HexTileType | 'erase'): HexTile[] {
    const key = `${q},${r}`;
    if (brush === 'erase') {
      this.tiles.delete(key);
    } else {
      const current = this.tiles.get(key);
      if (current?.type === brush) this.tiles.delete(key);
      else this.tiles.set(key, { q, r, type: brush });
    }
    this.rebuildTileMeshes();
    return this.getFootprint();
  }

  private rebuildTileMeshes(): void {
    while (this.tilesGroup.children.length > 0) {
      const child = this.tilesGroup.children[0]!;
      this.tilesGroup.remove(child);
      if ((child as THREE.Mesh).material) {
        ((child as THREE.Mesh).material as THREE.Material).dispose();
      }
    }
    for (const tile of this.tiles.values()) {
      const palette = HEX_COLORS[tile.type];
      const { x, z } = axialToWorld(tile.q, tile.r);
      const disc = new THREE.Mesh(
        this.discGeom,
        new THREE.MeshBasicMaterial({
          color: palette.fill,
          transparent: true,
          opacity: tile.type === 'hitbox' ? 0.36 : 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      disc.position.set(x, 0.006, z);
      this.tilesGroup.add(disc);

      const border = new THREE.Line(
        this.outlineGeom,
        new THREE.LineBasicMaterial({ color: palette.stroke, transparent: true, opacity: 0.92 }),
      );
      border.position.set(x, 0.008, z);
      this.tilesGroup.add(border);
    }
  }
}

/** World-space bounding box wireframe + motivated light emitter markers & active night point lights. */
export class BoundsAndEmitterLayer {
  readonly group = new THREE.Group();
  private boxHelper: THREE.Box3Helper | null = null;
  private readonly emitterGroup = new THREE.Group();
  private emitterLights: THREE.PointLight[] = [];

  constructor() {
    this.group.name = 'BoundsAndEmitterLayer';
    this.group.add(this.emitterGroup);
  }

  updateBounds(box: THREE.Box3 | null, visible: boolean): void {
    if (this.boxHelper) {
      this.group.remove(this.boxHelper);
      this.boxHelper.dispose();
      this.boxHelper = null;
    }
    if (!box || box.isEmpty() || !visible) return;
    this.boxHelper = new THREE.Box3Helper(box.clone(), new THREE.Color(0xeac084));
    this.group.add(this.boxHelper);
  }

  setEmitters(emitters: readonly EmitterSpec[], scaleFactor: number, lightsActive: boolean): void {
    while (this.emitterGroup.children.length > 0) {
      const child = this.emitterGroup.children[0]!;
      this.emitterGroup.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      } else if (child instanceof THREE.PointLight) child.dispose();
    }
    this.emitterLights = [];
    for (const em of emitters) {
      const color = em.kind === 'fire' ? 0xff7b39 : em.kind === 'lantern' ? 0xffc470 : 0xffe0a3;
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        new THREE.MeshBasicMaterial({ color }),
      );
      marker.position.set(
        em.position[0] * scaleFactor,
        em.position[1] * scaleFactor,
        em.position[2] * scaleFactor,
      );
      this.emitterGroup.add(marker);

      const light = new THREE.PointLight(
        color,
        lightsActive ? (em.kind === 'window' ? 1.3 : 2.6) : 0,
        em.kind === 'window' ? 5.5 : 8.5,
        1.7,
      );
      light.position.copy(marker.position);
      this.emitterGroup.add(light);
      this.emitterLights.push(light);
    }
  }

  setEmitterLightsActive(active: boolean): void {
    for (const light of this.emitterLights) {
      light.intensity = active ? 2.2 : 0;
    }
  }
}
