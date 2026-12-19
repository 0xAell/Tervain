// Each tower is a clockwork coastal heliograph. When a runner aligns the
// hand mirrors, the two halves of the visor open and a weight descends.
import * as THREE from 'three'
import { G, Kit } from './kit.js'

const pi = Math.PI,
  brass = 0xeab456,
  honey = 0xffdb89,
  cap = 0x194345,
  bronze = 0x884324,
  ash = 0xb6a281,
  bone = 0xffedc3,
  pine = 0x6e3724,
  rope = 0xbb844b
const base = (k, y, r, t, h, c, n = 10, mat = 'solid') => k.add(mat, G.cyl(t, r, h, n), c, [0, y, 0])
const peg = (k, x, y, z, r, h, c, mat = 'solid') => k.add(mat, G.cyl(r, r, h, 8), c, [x, y, z])
const disc = (k, x, y, z, r, t, c, n = 16) =>
  k.add('solid', G.cyl(r, r, t, n), c, [x, y, z, 0, 1, 1, 1, pi / 2])
const band = (k, x, y, z, r, t, c, mat = 'solid') => k.add(mat, G.torus(r, t, 2 * pi, 28), c, [x, y, z])
const slat = (k, x, y, z, w, h, d, c, rot = 0, mat = 'solid') =>
  k.add(mat, G.box(w, h, d), c, [x, y, z, 0, 1, 1, 1, 0, rot])
function work(w, mats) {
  const k = new Kit(),
    enamel = w.tint
  const R = 1.06
  base(k, -1.8, R, R, 1.98, ash, 10, 'masonry')
  base(k, 0.18, R, 0.87, 0.19, bone, 10, 'masonry')
  base(k, 0.37, 0.86, 0.83, 0.11, bronze)
  base(k, 0.48, 0.83, 0.7, 1.11, enamel)
  base(k, 1.59, 0.78, 0.78, 0.12, brass)
  base(k, 1.71, 0.73, 0.38, 0.83, enamel)
  base(k, 2.5, 0.42, 0.46, 0.19, cap)
  base(k, 2.69, 0.47, 0.56, 0.12, brass)
  base(k, 2.81, 0.58, 0.44, 1.85, pine, 8, 'plank')
  for (let a = 0; a < 10; a++) {
    const r = (a * Math.PI) / 5
    peg(k, Math.sin(r) * 0.7, 0.52, Math.cos(r) * 0.7, 0.07, 1.1, brass)
    peg(k, Math.sin(r) * 0.45, 2.83, Math.cos(r) * 0.45, 0.055, 1.82, enamel)
  }
  // The hand wheel and two inlaid mirrors sit at standing eye level.
  disc(k, 0, 1.24, 0.61, 0.56, 0.22, cap)
  disc(k, 0, 1.24, 0.81, 0.47, 0.06, bronze)
  band(k, 0, 1.24, 0.9, 0.43, 0.043, brass)
  for (let i = 0; i < 8; i++) slat(k, 0, 1.24, 0.92, 0.044, 0.49, 0.047, brass, (pi * i) / 4)
  disc(k, 0, 1.24, 0.89, 0.22, 0.065, cap)
  disc(k, 0, 1.24, 0.95, 0.14, 0.05, honey, 8)
  for (const sign of [-1, 1]) {
    slat(k, 0.37 * sign, 1.91, 0.58, 0.16, 0.21, 0.046, honey, (sign * pi) / 4)
    slat(k, 0.37 * sign, 1.94, 0.62, 0.092, 0.13, 0.04, 0xc1fcf9, (sign * pi) / 4, 'glow')
    // Two long braces and the arms of the gimbal.
    slat(k, 0.4 * sign, 2.88, 0, 0.135, 2.08, 0.19, bronze, -sign * 0.28, 'plank')
    peg(k, 1.09 * sign, 4.73, 0, 0.07, 1.56, brass)
    k.add('solid', G.sphere(0.18), brass, [sign * 1.07, 6.13, 0])
    disc(k, 1.09 * sign, 4.8, -0.19, 0.24, 0.38, cap)
    disc(k, 1.09 * sign, 4.8, 0.19, 0.145, 0.08, brass)
    disc(k, 1.09 * sign, 4.8, 0.26, 0.077, 0.049, honey)
  }
  base(k, 4.5, 0.5, 0.72, 0.19, enamel)
  base(k, 4.69, 0.73, 0.77, 0.07, brass)
  slat(k, 0, 4.73, 0, 2.35, 0.15, 0.24, bronze)
  base(k, 4.91, 0.64, 0.54, 0.18, cap)
  band(k, 0, 6.14, 0, 1.07, 0.085, enamel)
  band(k, 0, 6.14, 0.075, 1.09, 0.035, brass)
  band(k, 0, 6.14, -0.075, 1.09, 0.035, brass)
  // A distinct crown and enamel pattern on every shore.
  const [points, crown] = {
    rillmarch: [12, 0.34],
    saltreach: [8, 0.19],
    ember: [6, 0.58],
    skyreach: [4, 0.75],
    sunmere: [16, 0.27],
    lanternfen: [5, 0.4],
  }[w.realm]
  for (let i = 0; i < points; i++) {
    const a = (i / points) * pi * 2
    k.add('solid', G.cyl(0.018, 0.082, i % 2 ? 0.17 : crown, 4), i % 2 ? enamel : brass, [
      -Math.sin(a) * 1.1,
      6.14 + Math.cos(a) * 1.1,
      0,
      0,
      1,
      1,
      1,
      0,
      a,
    ])
  }
  // Backstay, winch drum and pennant.
  peg(k, -0.58, 1.25, -0.35, 0.026, 3.57, rope)
  peg(k, 0.58, 1.25, -0.35, 0.026, 3.57, rope)
  slat(k, 0, 1.24, -0.49, 1.39, 0.16, 0.22, bronze)
  peg(k, 0, 5.08, -0.53, 0.052, 3.5, cap)
  k.add('solid', G.sphere(0.123), brass, [0, 8.6, -0.53])
  slat(k, 0.73, 8.31, -0.53, 1.53, 0.073, 0.075, bronze)
  for (let i = 0; i < 3; i++) {
    const y = 7.74 + i * 0.18
    k.add('cloth', G.box(i === 1 ? 1.16 : 1.38, 0.185, 0.026), i === 1 ? bone : enamel, [
      0.07 + i * 0.01,
      y,
      -0.53,
    ])
  }
  return k.build(mats)
}

function mirror(mats) {
  const k = new Kit()
  disc(k, 0, 0, -0.1, 0.83, 0.19, cap, 24)
  band(k, 0, 0, 0.05, 0.805, 0.061, brass)
  band(k, 0, 0, -0.08, 0.69, 0.035, brass)
  disc(k, 0, 0, 0.074, 0.727, 0.032, 0x95ced0, 32)
  for (let i = 0; i < 4; i++) band(k, 0, 0, 0.12, 0.18 + i * 0.151, 0.02, bone)
  disc(k, 0, 0, -0.14, 0.3, 0.07, bronze)
  band(k, 0, 0, -0.13, 0.3, 0.028, honey)
  return k.build(mats)
}

function eye(mats) {
  const k = new Kit()
  k.add('glow', G.sphere(0.58, 22, 10), 0xffac54, [0, 0, 0.12, 0, 1, 1, 0.32])
  k.add('glow', G.sphere(0.39), 0xfffff1, [0, 0, 0.27, 0, 1, 1, 0.3])
  band(k, 0, 0, 0.22, 0.545, 0.018, brass)
  band(k, 0, 0, 0.31, 0.402, 0.017, brass)
  band(k, 0, 0, 0.148, 0.712, 0.026, 0xffc153, 'glow')
  disc(k, 0, 0, -0.18, 0.17, 0.05, honey)
  k.add('glow', G.sphere(0.15), 0x7afcea, [0, 0, -0.19])
  return k.build(mats)
}

function visor(mats) {
  const k = new Kit()
  const height = 0.81
  for (let j = 0; j < 6; j++) {
    const y = ((j + 0.5) / 6) * height
    const d = 2 * Math.sqrt(0.82 * 0.82 - y * y)
    slat(k, 0, y - height / 12, 0.22, d, 0.14, 0.057, j % 2 ? cap : 0x2c635f)
    slat(k, 0, y + height / 12 - 0.017, 0.25, d, 0.021, 0.047, brass)
  }
  slat(k, 0, 0.03, 0.275, 0.068, 0.73, 0.043, honey)
  return k.build(mats)
}

function weight(mats) {
  const k = new Kit()
  for (const s of [-1, 1]) {
    peg(k, 0.58 * s, 0, -0.35, 0.122, 0.5, bronze)
    peg(k, 0.58 * s, 0.4, -0.35, 0.128, 0.078, honey)
    peg(k, 0.58 * s, 0.02, -0.35, 0.128, 0.046, brass)
  }
  return k.build(mats)
}

// A soft flare, attached to the face of the lens. Share one additive
// falloff texture instead of allocating a post-processing pass per lamp.
function reflection() {
  const n = 96
  const rgba = new Uint8Array(4 * n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (2 * (i + 0.5)) / n - 1,
        y = (2 * (j + 0.5)) / n - 1
      const d = Math.hypot(x, y),
        v = Math.max(0, 1 - d)
      const ray = Math.exp(-Math.abs(y) * 46) * 0.28
      const alpha = Math.min(1, v * v * 0.88 + ray * v)
      rgba.set([255, 191, 93, Math.round(alpha * 255)], (j * n + i) * 4)
    }
  const map = new THREE.DataTexture(rgba, n, n)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  const glint = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  glint.position.z = 0.68
  return glint
}

// Shared optical parts and one tower mould per coast. Only stations in the
// local landscape get a scene node. Returning from a save restores the pose.
export class SignalLines {
  constructor(world, scene, mats) {
    this.scene = scene
    this.world = world
    this.clock = 0
    this.mats = mats
    this.moulds = new Map()
    this.visible = new Map()
  }
  make(lamp) {
    const w = this.world.watchByRealm[lamp.realm]
    if (!this.moulds.has(lamp.realm)) this.moulds.set(lamp.realm, work(w, this.mats))
    this.parts ??= {
      lens: mirror(this.mats),
      door: visor(this.mats),
      weight: weight(this.mats),
      light: eye(this.mats),
      glint: reflection(),
    }
    const root = this.moulds.get(lamp.realm).clone()
    const lens = this.parts.lens.clone(),
      top = this.parts.door.clone(),
      bottom = top.clone(),
      ballast = this.parts.weight.clone(),
      light = this.parts.light.clone()
    const glint = this.parts.glint.clone()
    light.add(glint)
    root.add(lens, ballast)
    lens.add(light, top, bottom)
    lens.position.y = 6.14
    bottom.rotation.z = pi
    root.position.set(lamp.x, lamp.y, lamp.z)
    root.rotation.y = lamp.yaw
    root.name = lamp.id
    this.scene.add(root)
    return { root, lens, light, glint, top, bottom, ballast }
  }
  update(g, dt) {
    this.clock += dt
    for (const lamp of this.world.lamps) {
      const d = (lamp.x - g.p.x) ** 2 + (lamp.z - g.p.z) ** 2
      let unit = this.visible.get(lamp.id)
      if (d > 740 ** 2) {
        if (unit) unit.root.visible = false
        continue
      }
      if (!unit) {
        unit = this.make(lamp)
        this.visible.set(lamp.id, unit)
      }
      const { root, lens, light, glint, top, bottom, ballast } = unit
      root.visible = true
      const active = g.s.flags[lamp.id] ? 1 : 0
      const prev = unit.open ?? active
      unit.open = prev + Math.sign(active - prev) * Math.min(Math.abs(active - prev), dt * 0.91)
      const q = unit.open * unit.open * (3 - 2 * unit.open)
      // The shutters slide out of sight on two telescoping mounts.
      bottom.position.y = -(top.position.y = 0.79 * q)
      top.scale.y = bottom.scale.y = 1 - q * 0.94
      top.visible = bottom.visible = q < 0.995
      lens.rotation.y = q * 0.65 * Math.sin(this.clock * 0.62 + lamp.index * 1.8)
      ballast.position.y = 3.78 - 2.1 * q
      light.visible = q > 0
      glint.scale.setScalar(5.4 + Math.cos(this.clock * 1.8 + lamp.index) * 0.65)
      light.scale.setScalar(q * (0.985 + 0.015 * Math.sin(this.clock * 6)))
    }
  }
}
