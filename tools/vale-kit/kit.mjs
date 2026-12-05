// Modelling tools for the Vale 3D kit: metres, +Y up, the front faces +Z, the origin on the ground at the centre of the
// model's footprint. Every model is one node and one mesh with one primitive per named palette material.
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATERIALS } from './palette.mjs';

export const TAU = 2 * Math.PI;
export const DEG = Math.PI / 180;

/**
 * The hex grid the kit is laid out on, in metres. It is the small hex tile of the BitCraft open-source code
 * (`HexMetrics.cs`, `coordinates/consts.rs`): pointy-top, outer radius 10/3 world units. A character's capsule there is
 * 8 units tall (`Player.prefab`), so with a 1.8 m person one unit is 0.225 m and the tile's outer radius is 0.75 m.
 */
export const UNIT = 0.225;
export const HEX = { outer: (10 / 3) * UNIT, inner: (10 / 3) * UNIT * 0.8660254, elevation: UNIT };

/** The centre of axial tile (q, r) in model space: x = (2q + r) * inner, z = 1.5 * r * outer, as in the code above. */
export const hexCentre = (q, r) => [(2 * q + r) * HEX.inner, 1.5 * r * HEX.outer];

/** Every axial tile within `radius` steps of the origin. */
export function hexDisk(radius) {
  const tiles = [];
  for (let q = -radius; q <= radius; q++)
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) tiles.push([q, r]);
  return tiles;
}

/** The ring of tiles exactly `radius` steps from the origin. */
export const hexRing = (radius) => hexDisk(radius).filter(([q, r]) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === radius);

/**
 * A footprint in the code's footprint vocabulary: `hitbox` tiles block, `walkable` tiles are stood on, `perimeter` tiles
 * keep space around a thing and may overlap another's perimeter. Mirrored in x: an importer that flips x (glTF to Unity)
 * gets the same tiles.
 */
export function footprint({ hitbox = [[0, 0]], walkable = [], perimeter = null }) {
  const key = ([q, r]) => `${q},${r}`;
  const taken = new Set([...hitbox, ...walkable].map(key));
  const around = perimeter ?? [...new Set([...hitbox, ...walkable].flatMap(([q, r]) => [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([a, b]) => key([q + a, r + b]))))]
    .map((k) => k.split(',').map(Number)).filter((t) => !taken.has(key(t)));
  const tiles = [...hitbox.map((t) => [...t, 'hitbox']), ...walkable.map((t) => [...t, 'walkable']), ...around.map((t) => [...t, 'perimeter'])];
  for (const [q, r] of tiles) if (!tiles.some(([a, b]) => a === -q - r && b === r)) throw new Error(`Footprint is not mirrored in x at ${q},${r}`);
  return tiles.sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([q, r, type]) => ({ q, r, type }));
}

/** A small seeded generator, so every build of a model is the same. */
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

const v3 = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);

/** A model under construction: geometry by material, then one mesh. */
export class Model {
  constructor(id, { seed = 1 } = {}) {
    this.id = id;
    this.rand = rng(seed);
    this.parts = new Map();
  }

  /**
   * Add a geometry in one material. `shade` is 'flat' (faceted), 'smooth', or a crease angle in degrees: faces meeting
   * at a sharper angle keep a hard edge, which reads best under one-step cel shading.
   */
  add(material, geometry, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, quat = null, shade = 'flat' } = {}) {
    if (!MATERIALS[material]) throw new Error(`${this.id}: no palette material ${material}`);
    let g = geometry.index ? geometry : geometry;
    for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    const q = quat ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, 'YXZ'));
    g.applyMatrix4(new THREE.Matrix4().compose(v3(at), q, v3(s)));
    if (shade === 'flat') {
      g = g.index ? g.toNonIndexed() : g;
      g.computeVertexNormals();
    } else if (shade === 'smooth') {
      g = mergeVertices(g, 1e-4);
      g.computeVertexNormals();
    } else {
      g = toCreasedNormals(g.index ? g.toNonIndexed() : g, shade * DEG);
    }
    if (!this.parts.has(material)) this.parts.set(material, { pos: [], nrm: [], idx: [] });
    const part = this.parts.get(material), base = part.pos.length / 3;
    const p = g.attributes.position, n = g.attributes.normal;
    const index = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, k) => k);
    // Triangles that collapse to a line (where a lathe's profile meets its axis) are dropped, and with them any vertex
    // that no remaining triangle uses, so every normal written has unit length.
    const remap = new Map(), corner = (i) => [p.getX(i), p.getY(i), p.getZ(i)];
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map(corner);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const area = Math.hypot(...cross);
      if (area < 1e-9) continue;
      for (const i of [index[t], index[t + 1], index[t + 2]]) {
        if (!remap.has(i)) {
          remap.set(i, base + remap.size);
          let normal = [n.getX(i), n.getY(i), n.getZ(i)];
          if (Math.hypot(...normal) < 1e-6) normal = cross.map((x) => x / area);
          part.pos.push(p.getX(i), p.getY(i), p.getZ(i));
          part.nrm.push(...normal);
        }
        part.idx.push(remap.get(i));
      }
    }
    g.dispose();
    return this;
  }

  /** An axis-aligned block from its lower corner to its upper corner, optionally turned about its centre. */
  block(material, min, max, opts = {}) {
    const size = max.map((v, i) => Math.abs(v - min[i])), centre = max.map((v, i) => (v + min[i]) / 2);
    return this.add(material, new THREE.BoxGeometry(...size), { ...opts, at: centre });
  }

  /** A box centred on `at`. */
  box(material, at, size, opts = {}) {
    return this.add(material, new THREE.BoxGeometry(...size), { ...opts, at });
  }

  /** A box with its edges cut at 45 degrees, `bevel` metres deep. */
  chamfer(material, at, size, bevel, opts = {}) {
    return this.add(material, chamferBox(size, bevel), { shade: 30, ...opts, at });
  }

  /** A tapered round or polygonal post from point a to point b. */
  beam(material, a, b, r0, r1 = r0, sides = 8, opts = {}) {
    const dir = v3(b).sub(v3(a)), mid = v3(a).add(v3(b)).multiplyScalar(0.5);
    const g = new THREE.CylinderGeometry(r1, r0, dir.length(), sides, 1);
    return this.add(material, g, { shade: sides >= 8 ? 50 : 'flat', ...opts, at: mid.toArray(), quat: new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()) });
  }

  /** A solid of revolution from [radius, height] pairs, standing on `at`. */
  lathe(material, at, profile, sides = 12, opts = {}) {
    return this.add(material, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), { shade: 50, ...opts, at });
  }

  /** A lumpy rounded mass: an icosphere pushed in and out by a seeded noise. */
  blob(material, at, radii, { detail = 1, lump = 0.12, flatten = null, shade = 'smooth', rot = [0, 0, 0], ...opts } = {}) {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail));
    const p = g.attributes.position, seed = this.rand() * 1000;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + lump * (Math.sin(3.1 * x + seed) * Math.cos(2.7 * z - seed) + 0.6 * Math.sin(4.3 * y + 1.7 * x + seed * 0.5));
      p.setXYZ(i, x * k, flatten !== null && y < flatten ? flatten + (y - flatten) * 0.25 : y * k, z * k);
    }
    return this.add(material, g, { ...opts, at, scale: radii, rot, shade });
  }

  /** A faceted rock: a coarse icosphere with each corner moved at random, its underside sunk below the ground. */
  rock(material, at, radii, { detail = 0, jag = 0.22, rot = [0, 0, 0], sink = 0.25, shade = 'flat', ...opts } = {}) {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + jag * (this.rand() * 2 - 1);
      const y = p.getY(i);
      p.setXYZ(i, p.getX(i) * k, (y < -sink ? -sink + (y + sink) * 0.2 : y) * k, p.getZ(i) * k);
    }
    return this.add(material, g, { ...opts, at, scale: radii, rot, shade });
  }

  /** A pointy-top hexagonal slab, `radius` to its corners, standing on `y`. */
  hexSlab(material, [x, y, z], radius, height, opts = {}) {
    return this.add(material, new THREE.CylinderGeometry(radius, radius, height, 6), { shade: 'flat', ...opts, at: [x, y + height / 2, z] });
  }

  /** A flat 2D outline in the x-y plane pulled `depth` along z and centred on it. */
  extrude(material, outline, depth, opts = {}) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -depth / 2);
    return this.add(material, g, { shade: 'flat', ...opts });
  }

  /** A gable roof: a triangular prism `width` across, `length` along x, its ridge `rise` above `at`, with eaves. */
  gable(material, at, width, length, rise, thickness = 0.12, opts = {}) {
    const half = width / 2, slope = Math.hypot(half, rise), angle = Math.atan2(rise, half) / DEG;
    for (const side of [-1, 1]) {
      const centre = [at[0], at[1] + rise / 2, at[2] + (side * half) / 2];
      this.add(material, new THREE.BoxGeometry(length, thickness, slope), { shade: 'flat', ...opts, at: [centre[0], centre[1] + thickness / 2, centre[2]], rot: [side * angle, 0, 0] });
    }
    return this;
  }

  /** Triangles of this model by material. */
  get triangles() {
    let t = 0;
    for (const part of this.parts.values()) t += part.idx.length / 3;
    return t;
  }

  /** The model's bounds as [min, max]. */
  bounds() {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const part of this.parts.values())
      for (let i = 0; i < part.pos.length; i += 3) for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], part.pos[i + k]);
        max[k] = Math.max(max[k], part.pos[i + k]);
      }
    return [min, max];
  }
}

/** A box whose twelve edges are cut at 45 degrees. */
export function chamferBox([w, h, d], bevel) {
  const b = Math.min(bevel, w / 2.01, h / 2.01, d / 2.01);
  const pts = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const x = (sx * w) / 2, y = (sy * h) / 2, z = (sz * d) / 2;
    pts.push(v3([x - sx * b, y, z - sz * b]), v3([x, y - sy * b, z - sz * b]), v3([x - sx * b, y - sy * b, z]));
  }
  return hull(pts);
}

/** The convex hull of points, as a non-indexed geometry. */
export function hull(points) {
  return new ConvexHullGeometry(points);
}

// ConvexGeometry ships with three's examples; imported lazily to keep this file's imports in one place.
import { ConvexGeometry as ConvexHullGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
