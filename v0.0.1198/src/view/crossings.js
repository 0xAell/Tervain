// Local X crosses the footway. Local Z runs from one bank to the other.
// All the masonry and the walking surface follow the same five survey marks.
import * as THREE from 'three'
import { Kit, G } from './kit.js'
const sides = [-1, 1],
  pi = Math.PI
const slab = 0xbfa989,
  stone = 0x9b8e79,
  cream = 0xebd4a4,
  chalk = 0xffedc6,
  sienna = 0xa94a2f,
  pine = 0x743b27,
  oak = 0x503326,
  coal = 0x282630,
  bronze = 0xae6c38,
  brass = 0xe8b461,
  slate = 0x2b4756,
  glass = 0xffcf7c
function block(k, x, y, z, w, h, d, c, mat = 'solid', roll = 0) {
  k.add(mat, G.box(w, h, d), c, [x, y, z, 0, 1, 1, 1, 0, roll])
}
function spar(k, x, y, z, r, h, c, n = 8) {
  k.add('solid', G.cyl(r, r, h, n), c, [x, y, z])
}
function disk(k, x, y, z, r, d, c) {
  k.add('solid', G.cyl(r, r, d, 16), c, [x, y, z, 0, 1, 1, 1, pi / 2])
}

function cap(k, x, y, z, w, h, d, color) {
  block(k, x, y - 0.13, z, w, 0.14, d, oak)
  k.add('slate', G.hip(w, d, h), color, [x, y, z])
  block(k, x, y + h - 0.045, z, 0.18, 0.14, 0.18, brass)
}
function lamp(k, x, y, z, tint) {
  spar(k, x, y, z, 0.11, 1.01, oak)
  block(k, x, y + 0.94, z, 0.47, 0.09, 0.47, bronze)
  block(k, x, y + 1, z, 0.25, 0.52, 0.25, glass, 'glow')
  for (const i of sides)
    for (const j of sides) block(k, x + i * 0.14, y + 1, z + j * 0.14, 0.043, 0.56, 0.043, coal)
  cap(k, x, y + 1.63, z, 0.62, 0.35, 0.62, tint)
}
function arch(k, x, y, z, r, color, dy = 1) {
  // An extruded semicircular arch with an actual opening below the keystone.
  const shape = new THREE.Shape()
  shape.moveTo(-r, 0)
  shape.absarc(0, 0, r, pi, 0, true)
  shape.lineTo(r + 0.39, 0)
  shape.absarc(0, 0, r + 0.39, 0, pi, false)
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.37, bevelEnabled: false, curveSegments: 10 })
  k.add('masonry', g, color, [x, y, z - 0.185, 0, 1, dy, 1])
}
function support(k, z) {
  block(k, 0, -12, z, 5.2, 11.39, 1.59, stone, 'masonry')
  block(k, 0, -1.1, z, 5.54, 0.34, 2.05, cream, 'masonry')
  for (const s of sides) {
    k.add('masonry', G.cyl(0.91, 1.12, 11.01, 6), stone, [s * 2.38, -12, z])
    k.add('solid', G.cyl(1.05, 0.91, 0.23, 6), slab, [s * 2.38, -1.22, z])
  }
}

function viaduct(k, c, light) {
  const n = Math.ceil((c.high - c.low) / 14),
    pitch = (c.high - c.low) / n
  for (const s of c.segments) {
    const d = s.to - s.from
    const z = (s.to + s.from) / 2
    block(k, 0, -0.69, z, 5.65, 0.6, d + 0.008, stone, 'masonry')
    block(k, 0, -0.11, z, 5.58, 0.11, d + 0.006, slab, 'paving')
    for (const side of sides) {
      block(k, side * 2.66, -0.26, z, 0.44, 0.27, d + 0.005, cream)
      block(k, side * 2.78, -0.58, z, 0.19, 0.18, d + 0.01, bronze)
      block(k, side * 1.51, 0.005, z, 0.115, 0.009, d + 0.005, cream)
    }
  }
  for (let j = 0; j <= n; j++) {
    const z = c.low + j * pitch
    support(k, z)
    if (!j) continue
    const center = z - pitch / 2
    const from = Math.max(c.low + 5, z - pitch),
      to = Math.min(c.high - 5, z)
    const mid = (from + to) * 0.5
    for (const side of sides) {
      const x = side * 2.56
      // A set of braces breaks the silhouette below the parapet.
      for (const t of sides)
        k.add('plank', G.box(0.26, 4.08, 0.29), oak, [
          side * 2.2,
          -3.13,
          center + t * (pitch / 2 - 0.82),
          0,
          1,
          1,
          1,
          -t * 0.89,
        ])
      block(k, x, 0, mid, 0.49, 0.27, to - from, stone, 'masonry')
      block(k, x, 0.79, mid, 0.33, 0.14, to - from, oak, 'plank')
      block(k, x, 0.93, mid, 0.22, 0.045, to - from, brass)
      const steps = Math.ceil((to - from) / 1.56)
      for (let a = 0; a < steps; a++) {
        const z0 = from + ((to - from) * a) / steps
        block(k, x, 0.26, z0, 0.19, 0.53, 0.19, a % 2 ? bronze : pine)
        if (a === 0 || a === steps - 1) block(k, x, 0, z0, 0.56, 1.02, 0.61, slab, 'masonry')
      }
      if (j % 2 === 1 && Math.abs(mid) > 14) {
        block(k, x, 0.23, mid, 0.53, 0.89, 0.46, stone, 'masonry')
        lamp(k, x, 1.12, mid, c.tint)
        light(x, 2.43, mid)
      }
    }
    block(k, 0, 0.003, center, 4.45, 0.021, 0.18, bronze)
    for (const side of sides) block(k, side * 2.11, 0.02, center, 0.21, 0.014, 0.19, brass)
  }
  for (const p of c.ladders) {
    const x = p.side * 2.93
    for (const sign of sides) {
      spar(k, x, -p.depth, p.v + sign * 0.34, 0.055, p.depth + 1.2, bronze)
      block(k, x - p.side * 0.22, 0.84, p.v + sign * 0.34, 0.47, 0.1, 0.1, bronze)
    }
    for (let j = 0; j <= (p.depth + 0.58) / 0.36; j++)
      block(k, x, 0.58 - j * 0.36, p.v, 0.1, 0.081, 0.75, j < 4 ? brass : pine)
    block(k, x - p.side * 0.31, 0.32, p.v, 0.37, 0.43, 0.43, c.tint)
  }
}

function emblem(k, c, y, z) {
  disk(k, 0, y, z - 0.095, 0.91, 0.19, oak)
  disk(k, 0, y, z - 0.117, 0.832, 0.234, brass)
  disk(k, 0, y, z - 0.137, 0.74, 0.274, c.tint)
  disk(k, 0, y, z - 0.157, 0.15, 0.314, cream)
  for (let j = 0; j < 8; j++) block(k, 0, y, z, 0.066, 0.66, 0.33, brass, 'solid', j * pi * 0.25)
}

function hall(k, c, z) {
  const mill = c.style === 'mill'
  const ridge = mill ? 3.25 : 2.19
  for (const side of sides) {
    const x = side * 2.6
    block(k, x, -6, z, 1.22, 7.13, 2, slab, 'masonry')
    block(k, x, 1.11, z, 1.45, 0.18, 2.24, cream)
    block(k, x, 1.29, z, 0.78, 4.62, 1.18, pine, 'plank')
    for (const f of sides) {
      block(k, x, 1.31, z + f * 0.68, 0.54, 3.7, 0.18, c.tint)
      block(k, x, 4.86, z + f * 0.72, 0.57, 0.11, 0.17, brass)
      block(k, x, 1.58, z + f * 0.72, 0.57, 0.11, 0.17, brass)
      block(k, x, 1.8, z + f * 0.82, 0.106, 2.86, 0.12, brass)
      block(k, x, 3.16, z + f * 0.82, 0.48, 0.1, 0.12, brass)
    }
    block(k, x, 5.13, z, 1.03, 0.26, 1.32, brass)
    slatWing(k, side, z)
    for (const f of sides) {
      block(k, x, 2.98, z + f * 1.04, 0.69, 0.096, 1.3, oak)
      lamp(k, x, 3, z + f * 1.44, c.tint)
    }
  }
  for (const side of sides) arch(k, 0, 3.33, z + side * 0.43, 2.13, oak, 1.04)
  block(k, 0, 5.48, z, 7.53, 0.35, 2.93, pine, 'plank')
  block(k, 0, 5.85, z, 6.51, 2.1, 2.56, mill ? chalk : cream, 'lime')
  for (let i = -3; i <= 3; i++) block(k, i, 5.75, z, 0.16, 2.26, 2.84, oak, 'plank')
  for (const f of sides) {
    const m = z + 1.415 * f
    for (const t of sides) {
      block(k, 1.48 * t, 6.21, m, 0.61, 1.23, 0.12, oak)
      for (const w of sides)
        block(k, 1.48 * t + w * 0.131, 6.29, m + 0.068 * f, 0.198, 0.99, 0.032, glass, 'glow')
      block(k, 1.48 * t, 6.73, m + 0.12 * f, 0.48, 0.084, 0.064, oak)
      const a = 2.63 * t
      block(k, a, 5.87, m, 0.16, 2.41, 0.13, pine, 'plank', t * 0.71)
    }
    emblem(k, c, 6.88, m + 0.08 * f)
  }
  cap(k, 0, 8.07, z, 8.07, ridge, 4.05, mill ? sienna : c.tint)
  spar(k, 0, 8 + ridge, z, 0.08, 2, bronze)
  k.add('cloth', G.box(2.15, 1.04, 0.036), c.tint, [1.11, 8.84 + ridge, z])
  k.add('cloth', G.box(0.14, 1.04, 0.04), brass, [0.27, 8.84 + ridge, z])
}
function slatWing(k, side, z) {
  block(k, side * 2.76, 3.57, z, 0.26, 2.22, 0.26, oak, 'plank', -side * 0.45)
  block(k, side * 3.52, 5.86, z, 0.25, 1.87, 0.37, bronze)
}
function turret(k, c, side, z) {
  const x = side * 3.6
  k.add('masonry', G.cyl(1.4, 1.78, 12, 8), stone, [x, -6, z])
  for (let i = 0; i < 3; i++) peg(k, x, i * 2, z, 1.63 - i * 0.04, 0.21, cream)
  peg(k, x, 5.77, z, 1.82, 0.71, slab)
  peg(k, x, 6.46, z, 1.95, 0.19, cream)
  peg(k, x, 6.63, z, 1.55, 2.24, pine)
  for (let j = 0; j < 8; j++) {
    const a = pi * j * 0.25
    k.add('glow', G.box(0.59, 1.14, 0.14), glass, [x + Math.sin(a) * 1.5, 7.06, z + Math.cos(a) * 1.5, a])
  }
  peg(k, x, 8.72, z, 2.04, 0.17, oak)
  k.add('slate', G.cone(2.2, 4.9, 8), c.tint, [x, 8.89, z])
  spar(k, x, 13.48, z, 0.065, 1.06, bronze)
  k.add('solid', G.sphere(0.21, 8, 5), brass, [x, 14.56, z])
  for (const t of sides) block(k, x, 1.71, z + 1.59 * t, 0.51, 1.41, 0.09, coal)
}
function peg(k, x, y, z, r, h, c) {
  k.add('solid', G.cyl(r, r, h, 8), c, [x, y, z])
}

function clothwalk(k, c, z) {
  for (const side of sides) {
    const x = side * 2.66
    for (let i = 0; i <= 4; i++) {
      block(k, x, 0.87, z + i * 3, 0.27, 2.92, 0.29, oak, 'plank')
      block(k, x, 3.55, z + i * 3, 0.44, 0.17, 0.42, brass)
    }
    block(k, x, 3.75, z + 6, 0.3, 0.23, 12.8, oak, 'plank')
    for (let j = 0; j < 4; j++) {
      const t = z + 1.5 + j * 3
      const color = j % 2 === 0 ? c.tint : sienna
      k.add('cloth', G.box(0.04, 1.99, 2.15), color, [x, 1.68, t])
      k.add('cloth', G.box(0.05, 0.19, 2.18), brass, [x, 1.88, t])
    }
  }
}

export function buildCrossing(c, mats, lights = []) {
  const k = new Kit()
  const light = (x, y, z) =>
    lights.push([c.x + c.axisZ * x + c.axisX * z, c.height(z) + y, c.z - c.axisX * x + c.axisZ * z])
  viaduct(k, c, light)
  for (const t of sides) for (const f of sides) light(t * 2.6, 4.3, f * 1.44)
  hall(k, c, 0)
  if (c.style === 'fort') {
    for (const side of sides) turret(k, c, side, 0)
  } else if (c.style === 'exchange') {
    for (const v of [-92, -44, 32, 87]) clothwalk(k, c, v)
  }
  const root = k.build(mats)
  root.name = c.name
  for (const mesh of root.children) {
    const pos = mesh.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, pos.getY(i) + c.height(pos.getZ(i)) - c.y)
    }
  }
  root.position.set(c.x, c.y, c.z)
  root.rotation.y = c.yaw
  return root
}
