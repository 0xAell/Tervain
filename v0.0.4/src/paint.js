import * as T from 'three'
import { TAU, random, clamp } from './world.js'

// Combine a model into a single vertex-painted mesh. Reuse the palette and
// primitive templates across islands, but keep each moving part independent.
const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const shapes = new Map()
function shape(id, make) {
  if (!shapes.has(id)) {
    const g = make()
    shapes.set(id, g.index ? g.toNonIndexed() : g)
  }
  return shapes.get(id)
}
const cube = shape('cube', () => new T.BoxGeometry())
const ico = shape('ico', () => new T.IcosahedronGeometry(1, 0))
const ball = shape('ball', () => new T.IcosahedronGeometry(1, 1))
const soft = shape('soft', () => new T.SphereGeometry(1, 24, 14))
export const color = (c) => new T.Color(c)
export const blend = (a, b, f) => color(a).lerp(color(b), f).getHex()
const pos = new T.Vector3(),
  q = new T.Quaternion(),
  scale = new T.Vector3(),
  rot = new T.Euler()
const m = new T.Matrix4(),
  nm = new T.Matrix3(),
  up = new T.Vector3(0, 1, 0),
  u = new T.Vector3(),
  v = new T.Vector3()
export class Paint {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
  }
  stamp(geom, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (rx?.isQuaternion) q.copy(rx)
    else q.setFromEuler(rot.set(rx, ry, rz, 'YXZ'))
    m.compose(pos.set(x, y, z), q, scale.set(w, h, d))
    nm.getNormalMatrix(m)
    const { position, normal, color: base } = geom.attributes
    const col = color(c)
    for (let j = 0; j < position.count; j++) {
      u.fromBufferAttribute(position, j).applyMatrix4(m)
      v.fromBufferAttribute(normal, j).applyNormalMatrix(nm)
      this.p.push(u.x, u.y, u.z)
      this.n.push(v.x, v.y, v.z)
      if (base) this.c.push(base.getX(j), base.getY(j), base.getZ(j))
      else this.c.push(col.r, col.g, col.b)
    }
    return this
  }
  box(c, x, y, z, w, h, d, ...r) {
    return this.stamp(cube, c, x, y, z, w, h, d, ...r)
  }
  stone(c, x, y, z, w, h = w, d = w, ...r) {
    return this.stamp(ico, c, x, y, z, w, h, d, ...r)
  }
  oval(c, x, y, z, w, h = w, d = w, ...r) {
    return this.stamp(ball, c, x, y, z, w, h, d, ...r)
  }
  round(c, x, y, z, w, h = w, d = w, ...r) {
    return this.stamp(soft, c, x, y, z, w, h, d, ...r)
  }
  tube(c, x, y, z, r, h, t = r, n = 10, ...a) {
    const f = Math.round((t / r) * 100)
    const g = shape('c' + n + ':' + f, () => new T.CylinderGeometry(f / 100, 1, 1, n))
    return this.stamp(g, c, x, y, z, r, h, r, ...a)
  }
  line(c, x, y, z, x1, y1, z1, r, t = r, n = 7) {
    const dir = new T.Vector3(x1 - x, y1 - y, z1 - z)
    const len = dir.length()
    const orient = new T.Quaternion().setFromUnitVectors(up, dir.normalize())
    return this.tube(c, (x + x1) * 0.5, (y + y1) * 0.5, (z + z1) * 0.5, r, len, t, n, orient)
  }
  ring(c, x, y, z, r, w, rx = Math.PI / 2, ry = 0, rz = 0) {
    const f = Math.round((w / r) * 100)
    const g = shape('r' + f, () => new T.TorusGeometry(1, f / 100, 5, 32))
    return this.stamp(g, c, x, y, z, r, r, r, rx, ry, rz)
  }
  tri(a, b, d, c, c1 = c, c2 = c) {
    this.p.push(...a, ...b, ...d)
    u.fromArray(a)
    v.fromArray(b).sub(u)
    u.fromArray(d).sub(new T.Vector3(...a))
    v.cross(u).normalize()
    for (const tint of [c, c1, c2]) {
      const z = color(tint)
      this.n.push(v.x, v.y, v.z)
      this.c.push(z.r, z.g, z.b)
    }
  }
  geom() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    return g
  }
  mesh(mat = solid, shadow = true) {
    const o = new T.Mesh(this.geom(), mat === true ? glow : mat)
    o.receiveShadow = shadow && mat !== true
    o.castShadow = o.receiveShadow
    return o
  }
}
export function put(parent, obj, x = 0, y = 0, z = 0, s = 1, ry = 0) {
  obj.position.set(x, y, z)
  obj.rotation.y = ry
  obj.scale.setScalar(s)
  parent.add(obj)
  return obj
}
export const group = (...args) => put(args[0], new T.Group(), ...args.slice(1))
export const gold = 0xffb63b,
  light = 0xffedaf,
  timber = 0x774032,
  cedar = 0xb46138,
  night = 0x19314b,
  seaGreen = 0x087e79,
  red = 0xf34b31,
  ivory = 0xffefce
export function blooms(k, x, y, z, s, flower, rng) {
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4,
      d = 0.23 * rng() * s,
      dx = x + d * Math.sin(a),
      dz = z + d * Math.cos(a)
    const h = s * (0.14 + rng() * 0.22)
    k.stone(j % 2 ? 0x59a948 : 0x91bd38, dx, y + h * 0.4, dz, 0.07 * s, h, 0.07 * s, 0.32, a, 0.38)
    if (j < 3) k.stone(flower, dx, y + h, dz, 0.092 * s, 0.078 * s, 0.09 * s)
  }
}
export function bell(k, x, y, z, s) {
  const b = (dy, r, h, t, c) => k.tube(c, x, y + dy * s, z, r * s, h * s, t * s, 16)
  b(0.91, 0.44, 0.29, 0.22, light)
  b(0.51, 0.53, 0.58, 0.44, gold)
  b(0.19, 0.64, 0.16, 0.525, 0xd07520)
  b(0.073, 0.72, 0.11, 0.635, light)
  b(0.29, 0.56, 0.074, 0.56, light)
  b(1.1, 0.105, 0.25, 0.09, timber)
  k.oval(0x75402c, x, y - 0.12 * s, z, 0.16 * s)
}
function windowFrame(k, x, y, z, s) {
  k.box(timber, x, y, z, s * 1.21, s * 1.43, 0.13)
  k.box(0x244e60, x, y, z + 0.07, s, s * 1.15, 0.08)
  k.box(0xffb74c, x, y - 0.08, z + 0.12, 0.85 * s, s * 0.79, 0.02)
  k.box(cedar, x, y, z + 0.14, 0.065 * s, s * 1.28, 0.08)
  k.box(timber, x, y + 0.12, z + 0.15, s, 0.06, 0.08)
  k.box(cedar, x, y - 0.68 * s, z + 0.1, s * 1.39, 0.12, 0.37)
}
export function cottage(k, roof = 0xe25229) {
  const w = 2.23,
    d = 1.86
  k.box(0x96816a, 0, 0.19, 0, 4.62, 0.75, 3.83)
  k.box(0xffe7b2, 0, 1.66, 0, w * 2, 2.41, d * 2)
  k.box(timber, 0, 0.53, 0, 4.61, 0.17, 3.8)
  for (const j of [-1, 1]) {
    k.tri([-w, 2.8, d * j], [w, 2.8, d * j], [0, 4.93, d * j], 0xffdb94)
    k.box(timber, 0, 2.75, j * d, w * 2, 0.2, 0.16)
    k.box(timber, 0, 3.67, j * d, 0.18, 1.92, 0.18)
    for (const a of [-1, 1]) k.box(cedar, a * 2.11, 1.59, j * d, 0.24, 2.66, 0.21)
    k.box(timber, j * w, 1.69, 0, 0.21, 2.53, 0.25)
    k.box(timber, j * w, 2.73, 0, 0.26, 0.25, 3.85)
    k.box(0x366071, j * (w + 0.04), 1.54, 0.97, 0.12, 1.14, 0.82)
    k.box(0xffc765, j * (w + 0.12), 1.54, 0.97, 0.06, 0.96, 0.66)
    k.box(timber, j * (w + 0.15), 1.56, 0.97, 0.12, 0.98, 0.08)
    k.box(timber, j * 1.25, 3.83, 0, 3.78, 0.25, 4.61, 0, 0, -j * 0.741)
    for (let a = 0; a < 6; a++) {
      const c = blend(roof, 0x8d2638, (0.32 * a) / 6)
      const xx = j * (0.19 + 0.436 * a),
        yy = 5.07 - 0.4 * a
      k.box(c, xx, yy, 0, 0.73, 0.24, 4.64, 0, 0, -j * 0.615)
      for (let m = 0; m < 5; m++) {
        const zz = -1.96 + m * 0.91 + (a % 2) * 0.24
        k.box(
          blend(c, 0xffbc55, ((a + m * 3) % 5) * 0.05),
          xx,
          yy + 0.11,
          zz,
          0.66,
          0.09,
          0.63,
          0,
          0,
          -j * 0.615,
        )
      }
    }
    k.box(0xffb262, j * 1.26, 3.9, 2.32, 3.61, 0.19, 0.13, 0, 0, -j * 0.74)
  }
  k.line(roof, 0, 5.25, -2.44, 0, 5.25, 2.45, 0.17)
  k.box(0x8f5842, -1.28, 4.64, -0.75, 0.64, 2.3, 0.69)
  k.box(0xffd18a, -1.28, 5.68, -0.75, 0.82, 0.26, 0.88)
  k.box(timber, -1.28, 5.83, -0.75, 0.54, 0.08, 0.56)
  k.box(timber, -0.24, 1.32, 1.9, 1.28, 2.17, 0.18)
  k.box(seaGreen, -0.24, 1.23, 2, 1.01, 1.96, 0.16)
  k.box(0x976046, -0.24, 0.13, 2.24, 1.62, 0.26, 0.78)
  k.oval(gold, 0.06, 1.12, 2.15, 0.09)
  windowFrame(k, 1.22, 1.52, d, 0.83)
  k.tube(timber, 0, 3.59, 1.99, 0.48, 0.21, 0.48, 12, Math.PI / 2)
  k.tube(gold, 0, 3.59, 2.105, 0.35, 0.04, 0.35, 12, Math.PI / 2)
  k.box(cedar, 0, 3.59, 2.14, 0.07, 0.72, 0.05)
  k.box(cedar, 0, 3.59, 2.14, 0.72, 0.07, 0.05)
}
export function tower(k, kind) {
  const mill = kind === 'mill',
    lighthouse = kind === 'spire'
  const roof = mill ? 0xe56530 : lighthouse ? 0x205478 : red
  k.tube(0x9b826a, 0, 0.39, 0, 2, 1.3, 1.84, 12)
  k.tube(ivory, 0, 3.23, 0, 1.82, 5, 1.29, 12)
  for (const h of [1.2, 3.42, 5.59]) {
    const r = 1.97 - h * 0.095
    k.tube(h === 3.42 ? roof : timber, 0, h, 0, r, 0.24, r, 12)
  }
  k.box(timber, 0, 1.24, 1.7, 1.16, 2.42, 0.26)
  k.box(seaGreen, 0, 1.09, 1.88, 0.84, 2.17, 0.14)
  for (let a = 0; a < 6; a++) {
    const x = Math.sin((a * TAU) / 6),
      z = Math.cos((a * TAU) / 6)
    k.box(0x325268, 1.4 * x, 4.56, 1.4 * z, 0.48, 1.06, 0.19, 0, (a * TAU) / 6)
    k.box(gold, 1.5 * x, 4.56, 1.5 * z, 0.32, 0.84, 0.09, 0, (a * TAU) / 6)
  }
  k.tube(cedar, 0, 5.71, 0, 1.91, 0.36, 1.94, 12)
  for (let a = 0; a < 6; a++) {
    const x = Math.sin(((a + 0.5) * TAU) / 6),
      z = Math.cos(((a + 0.5) * TAU) / 6)
    k.tube(timber, x * 1.42, 6.9, z * 1.42, 0.11, 2.24)
  }
  if (lighthouse) k.oval(gold, 0, 6.92, 0, 1.14)
  else if (!mill) bell(k, 0, 6.29, 0, 1.26)
  else k.tube(ivory, 0, 6.88, 0, 1.34, 2.19, 1.16)
  k.tube(timber, 0, 8.02, 0, 1.96, 0.25, 1.96, 12)
  for (let j = 0; j < 4; j++)
    k.tube(blend(roof, 0xffb242, j * 0.09), 0, 8.37 + j * 0.65, 0, 2.06 - j * 0.47, 0.75, 1.41 - j * 0.47, 12)
  k.oval(gold, 0, 10.82, 0, 0.27)
  k.tube(timber, 0, 11.38, 0, 0.05, 1.14)
  k.tri([0, 12, 0], [1.91, 11.78, 0.3], [0, 11.27, 0], 0xff3d25)
}
export function sails() {
  const k = new Paint()
  for (let n = 0; n < 4; n++) {
    const a = (n * Math.PI) / 2,
      x = Math.sin(a),
      y = Math.cos(a)
    k.line(timber, 0, 0, 0, x * 4.6, y * 4.6, 0, 0.102, 0.065)
    k.box(ivory, x * 2.85 + y * 0.46, y * 2.85 - x * 0.46, 0, 0.82, 3.5, 0.096, 0, 0, -a)
    for (let d of [1.3, 2.7, 4.4])
      k.box(
        d > 4 ? red : cedar,
        x * d + y * 0.46,
        y * d - x * 0.46,
        0.06,
        0.84,
        d > 4 ? 0.34 : 0.08,
        0.05,
        0,
        0,
        -a,
      )
  }
  k.oval(gold, 0, 0, 0.13, 0.44)
  return k.mesh()
}
export function tree(k, kind, rng, id) {
  const h = 2.42 + rng() * 1.27
  const leaf =
    id === 1 ? 0xd25b21 : id === 7 ? 0x447ea3 : id === 3 ? 0x317a78 : id === 2 ? 0xf58e90 : 0x71ac30
  if (kind === 'rock') {
    k.oval(
      id === 1 ? 0x746068 : 0x7c9290,
      0,
      0.28,
      0,
      1.4,
      0.72 + rng() * 0.66,
      0.96,
      0.13,
      rng() * TAU,
      0.15,
    )
    k.stone(0x929c8d, 0.74, 0.35, 0.62, 0.66, 0.57, 0.51)
  } else if (kind === 'bush') {
    k.oval(0x59982f, 0, 0.5, 0, 1.26, 0.76, 1.05)
    k.oval(0x8cbb36, 0.3, 0.84, 0.07, 0.82, 0.56, 0.71)
    for (let j = 0; j < 6; j++) k.stone(gold, rng() * 1.44 - 0.7, 0.88 + rng() * 0.35, 0.62, 0.115)
  } else if (kind === 'pillar') {
    k.tube(0x68728e, 0, h * 0.5, 0, 0.82, h, 0.76, 8)
    k.tube(0xc0b695, 0, h, 0, 1, 0.48, 1, 8)
    k.ring(gold, 0, h * 0.78, 0, 0.82, 0.06)
  } else {
    k.tube(timber, 0, h * 0.49, 0, 0.44, h + 0.35, 0.22, 8)
    if (kind === 'oak') {
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4,
          x = Math.sin(a) * 1.2,
          z = Math.cos(a) * 1.2
        k.line(timber, 0, 1.32, 0, x, h + 0.4, z, 0.21, 0.11)
        k.oval(blend(leaf, 0x114f39, 0.1 + 0.31 * rng()), x, h + rng() * 0.9, z, 1.4, 1.23, 1.54, 0, a, 0.14)
        k.oval(
          blend(leaf, 0xffd951, rng() * 0.29),
          x * 0.88,
          h + 1.01 + rng() * 0.64,
          z * 0.9,
          1.54,
          1.35,
          1.54,
          0.1,
          a,
          0.1,
        )
      }
      k.oval(blend(leaf, 0xffda53, 0.23), 0, h + 2.28, 0, 1.7, 1.25, 1.76)
    } else if (kind === 'palm') {
      for (let j = 0; j < 9; j++) {
        const a = (TAU * j) / 9,
          x = Math.sin(a),
          z = Math.cos(a),
          y = h + 1.45 + rng()
        k.oval(0x62b442, x * 1.14, (h + y) * 0.5, z * 1.14, 0.59, 0.16, 1.59, -0.65, a)
        k.oval(j % 2 ? 0x42853f : 0x458f2f, x * 2.69, y - 0.52, z * 2.69, 0.53, 0.13, 1.18, 0.68, a)
      }
      k.oval(cedar, 0, h, 0, 0.52)
    } else {
      const c = kind === 'cypress' ? 0xc55921 : id === 3 ? 0x085569 : 0x0a704e
      for (let j = 0; j < 4; j++)
        k.tube(
          blend(c, 0x9ec631, 0.12 * j),
          0,
          h * 0.79 + j * 1.19,
          0,
          2.01 - j * 0.31,
          2.82,
          0,
          9,
          0,
          j * 0.61,
        )
    }
  }
}
export function scenery(k, kind, rng, id) {
  if (kind === 'house') cottage(k, [0xe85827, 0xab3b26, 0x178c80, 0x276097, 0xff623b][id % 5])
  else if (['tower', 'mill', 'spire'].includes(kind)) tower(k, kind)
  else if (kind === 'market') {
    for (let i of [-1, 1]) for (let j of [-1, 1]) k.tube(timber, 1.57 * i, 1.48, j, 0.105, 3.12)
    for (let j = -3; j <= 3; j++) {
      const c = j % 2 ? red : ivory
      k.box(c, j * 0.54, 2.98, 0, 0.55, 0.16, 2.78, 0.17)
      k.box(c, j * 0.54, 2.58, 1.27, 0.55, 0.41, 0.18)
      for (let a = 0; a < 3; a++) k.stone(j % 2 ? gold : red, j * 0.45, 1.26, a * 0.27 + 0.32, 0.18)
    }
    k.box(cedar, 0, 0.61, 0.59, 3.32, 1.12, 1.25)
  } else if (kind === 'wreck') {
    k.oval(timber, 0, 0.9, 0, 3.67, 1.63, 1.92, 0, 0, 0.35)
    k.line(cedar, 0, 0, 0, 2.1, 7, 0, 0.22)
    k.tri([2, 6.6, 0], [-1.32, 3.33, 0], [0.94, 2.7, 0], ivory)
  } else tree(k, kind, rng, id)
}
