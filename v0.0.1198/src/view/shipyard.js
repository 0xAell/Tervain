// Hull, plank seams and railings share a profile with deck movement.
// All trim is baked into the vessel, not individual scene objects.
import * as THREE from 'three'
import { DECK, beamAt } from '../sim/deck.js'
import { G } from './kit.js'

const cream = 0xffedbd,
  brass = 0xf1b444,
  bronze = 0xb07537,
  black = 0x1c2e35,
  walnut = 0x633825
const tau = Math.PI * 2

function stay(kit, a, b, r, color) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
  const tube = G.cyl(r, r, d.length(), 5)
  tube.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
  kit.add('m', tube, color, a)
}

// Loft a continuous band between two pairs of half-width and height.
function strake(kit, deck, a, b, col, steps = 32, from = -1, to = 1) {
  const p = []
  for (let i = 0; i < steps; i++) {
    const start = deck.half * (from + ((to - from) * i) / steps),
      end = deck.half * (from + ((to - from) * (i + 1)) / steps)
    const j = beamAt(deck, start),
      k = beamAt(deck, end)
    const P = [a[0] * j, a[1], start],
      Q = [a[0] * k, a[1], end]
    const R = [b[0] * j, b[1], start],
      S = [b[0] * k, b[1], end]
    p.push(...P, ...Q, ...R, ...Q, ...S, ...R)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  kit.add('m', g, col)
}

export function hull(kit, lamp, kind, paint) {
  const d = DECK[kind],
    H = d.keel,
    L = d.half,
    sea = kind === 'sea'
  // Traverse the cross-section counterclockwise looking towards the stern.
  const bands = [
    [1, 0],
    [1, -H * 0.086],
    [1, -H * 0.133],
    [0.986, -H * 0.32],
    [0.981, -H * 0.36],
    [0.92, -H * 0.58],
    [0.69, -H * 0.772],
    [0.12, -H],
    [0, -H],
  ]
  const colours = [paint, brass, black, bronze, walnut, 0x844337, black, brass]
  // Waterline and keel. Reverse the port winding so both sides face out.
  for (const side of [-1, 1]) {
    const profile = bands.map(([w, y]) => [side * w, y])
    for (let j = 0; j < colours.length; j++) {
      const a = profile[j],
        b = profile[j + 1]
      strake(kit, d, side > 0 ? a : b, side > 0 ? b : a, colours[j])
    }
    for (const e of [-1, 1]) {
      const pts = []
      for (let j = 0; j < colours.length; j++) {
        const a = profile[j],
          b = profile[j + 1],
          w = beamAt(d, e * L),
          z = e * L
        const tri = [
          [0, 0, z],
          [a[0] * w, a[1], z],
          [b[0] * w, b[1], z],
        ]
        if (side === e) tri.reverse()
        pts.push(...tri.flat())
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
      kit.add('m', g, walnut)
    }
    // Open rails on both sides of the central boarding point.
    const n = sea ? 12 : 8
    for (const dir of [-1, 1]) {
      let prev
      for (let i = 0; i <= n; i++) {
        const z = dir * (1.65 + ((L - 1.65) * i) / n)
        const x = side * beamAt(d, z) * 0.96
        const h = 0.91 + Math.max(0, Math.abs(z / L) - 0.6) ** 2 * 2.22
        kit.add('m', G.box(0.118, h, 0.119), walnut, [x, 0, z])
        if (i % 3 === 0) {
          kit.add('m', G.cyl(0.115, 0.114, 0.112, 6), brass, [x, h, z])
          if (i === 0) lamp.add('g', G.cyl(0.133, 0.098, 0.217, 6), 0xffce71, [x, h + 0.12, z])
        }
        if (prev) {
          stay(kit, prev, [x, h, z], 0.078, bronze)
          stay(kit, [prev[0], prev[1] * 0.33, prev[2]], [x, h * 0.33, z], 0.045, black)
        }
        prev = [x, h, z]
      }
    }
    for (let i = -4; i <= 4; i++) {
      const z = ((i + 0.1) * L) / 6.5,
        x = beamAt(d, z) * 0.995 * side,
        y = -0.225 * H
      if (sea) {
        kit.add('m', G.torus(0.191, 0.043, tau, 10), brass, [x, y, z, (side * Math.PI) / 2])
        lamp.add('g', G.cyl(0.146, 0.146, 0.15, 10).rotateZ((-side * Math.PI) / 2), 0xffb65a, [
          x - side * 0.07,
          y,
          z,
        ])
      }
    }
  }
  for (let i = 0; i < 17; i++) {
    const a = -1 + (2 * i) / 17,
      b = -1 + (2 * (i + 1)) / 17
    strake(kit, d, [a, 0], [b, 0], i % 3 === 1 ? 0xc28c55 : i % 3 ? 0xaa7549 : 0xb8824d)
  }
  for (const side of [-1, 1]) {
    const z = sea ? -14.2 : -6.2,
      x = side * (sea ? 2.805 : 1.605)
    for (const y of [0.3, 1.93]) kit.add('m', G.box(0.178, 0.164, sea ? 3.38 : 2.88), bronze, [x, y, z])
    for (let j = -1; j <= 1; j++) {
      const az = z + j * 0.826
      kit.add('m', G.box(0.124, 1.07, 0.677), black, [x, 0.728, az])
      lamp.add('g', G.box(0.157, 0.84, 0.475), 0xffcb67, [x, 0.84, az])
      kit.add('m', G.box(0.2, 0.066, 0.67), walnut, [x, 1.24, az])
    }
  }
  for (let i = -1; i <= 1; i++) {
    const x = (sea ? 1.6 : 0.92) * i,
      z = sea ? -15.82 : -7.62
    kit.add('m', G.box(0.84, 1.24, 0.21), black, [x, 0.71, z])
    lamp.add('g', G.box(0.63, 1.01, 0.26), cream, [x, 0.823, z])
    for (const y of [1.14, 1.51]) kit.add('m', G.box(0.84, 0.09, 0.29), bronze, [x, y, z])
  }
}

export function airTrim(kit, lamp, env) {
  // Diagonal crown bands, clamped bow and stern caps, and the twin
  // compass roses of the Masons of Skyreach stitched into the envelope.
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const pts = []
    for (let j = 0; j <= 18; j++) {
      const u = (j / 18 - 0.5) * Math.PI * 0.94
      const p = [Math.sin(a) * 6.243 * Math.cos(u), 13 + Math.cos(a) * 5.646 * Math.cos(u), 17.08 * Math.sin(u)]
      if (j > 0) stay(kit, pts.at(-1), p, i % 3 ? 0.041 : 0.091, i % 3 ? bronze : cream)
      pts.push(p)
    }
  }
  for (const side of [-1, 1]) {
    for (const n of [0, 1, 2, 3]) {
      const z = side * [7.53, 8.16, 14.6, 15.26][n]
      const r = Math.sqrt(1 - (z / 17) ** 2)
      kit.add('m', G.torus(1, 0.031, tau, 32), n % 2 ? black : brass, [0, 13, z, 0, r * 6.293, r * 5.681, 6.31])
    }
    kit.add('m', G.sphere(1), black, [0, 13, side * 16.375, 0, 1.982, 1.73, 0.92])
    kit.add('m', G.cyl(0.47, 0.67, 1.61, 8).rotateX((side * Math.PI) / 2), brass, [0, 13, side * 16.66])
    lamp.add('g', G.sphere(0.38, 10), 0xffda71, [0, 13, side * 18.31])
    kit.add('m', G.cyl(2.29, 2.37, 0.43, 32).rotateZ((-side * Math.PI) / 2), black, [side * 5.98, 13, 0])
    const angle = (Math.PI / 2) * side
    for (const r of [1.697, 2.228]) kit.add('m', G.torus(r, 0.091, tau, 32), brass, [side * 6.45, 13, 0, angle])
    for (let j = 0; j < 8; j++) {
      const t = (j * tau) / 8
      kit.add('m', new THREE.OctahedronGeometry(1), j % 2 ? brass : cream, [
        side * 6.525,
        13 + Math.cos(t) * 0.81,
        side * Math.sin(t) * 0.81,
        angle,
        0.351,
        j % 2 ? 0.68 : 1.203,
        0.136,
        0,
        t,
      ])
    }
    kit.add('m', G.sphere(0.561), env, [side * 6.58, 13, 0])
    lamp.add('g', new THREE.OctahedronGeometry(0.38), 0xffeb87, [side * 6.99, 13, 0])
    for (const z of [-6, -2, 2, 6]) {
      stay(kit, [side * 3.61, 8.12, z * 1.29], [side * 1.88, 6.99, z], 0.069, brass)
      if (z === 2 || z === -2) {
        stay(kit, [side * 2.45, 4.43, z], [side * 2.45, 8.03, z], 0.06, bronze)
        for (let j = 0; j < 4; j++)
          stay(
            kit,
            [side * 2.45 + Math.cos((j * tau) / 4) * 0.45, 3.77, z + Math.sin((j * tau) / 4) * 0.45],
            [side * 2.45 + Math.cos((j * tau) / 4) * 0.34, 4.45, z + Math.sin((j * tau) / 4) * 0.34],
            0.033,
            black,
          )
        lamp.add('g', G.cyl(0.34, 0.54, 0.62, 7), 0xffc263, [side * 2.45, 3.84, z])
        for (const h of [3.77, 4.49]) kit.add('m', G.cyl(0.558, 0.511, 0.097, 7), bronze, [side * 2.45, h, z])
      }
    }
    for (const z of [-5.04, -3.16]) {
      kit.add('m', G.cyl(0.645, 0.646, 0.22, 12).rotateX(Math.PI / 2), brass, [side * 4.2, 2, z])
    }
    kit.add('m', G.torus(1.84, 0.082, tau, 22), bronze, [side * 4.2, 2, -5.13])
    kit.add('m', G.cyl(0.31, 0.275, 0.92, 9).rotateX(Math.PI / 2), brass, [side * 4.2, 2, -5.76])
  }
}

// Cut and colour the fabric by triangle, keeping all seams on the same
// surface as the furling sail, so the gold cannot float off in a gust.
export function cutSail(kit, w, h, col, top) {
  const geo = new THREE.PlaneGeometry(w, h, 24, 24).toNonIndexed()
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w + 0.5,
      y = p.getY(i) / h + 0.5
    const curve = Math.sin(x * Math.PI)
    p.setXYZ(
      i,
      p.getX(i),
      h * (y - 1) - curve * 0.43 * (1 - y),
      0.17 + curve * (0.9 * Math.sin(y * Math.PI) + 0.27 * (1 - y)),
    )
  }
  geo.computeVertexNormals()
  const base = top ? col.clone().lerp(new THREE.Color(cream), 0.28) : col
  const thread = new THREE.Color(base.getHSL({}).l < 0.46 ? cream : 0x8d4027)
  const s = kit.add('m', geo, base)
  const uv = s.attributes.color
  const gold = new THREE.Color(brass),
    edge = new THREE.Color(black)
  for (let i = 0; i < p.count; i += 3) {
    const x = Math.abs((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 / w)
    const y = -((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / h)
    const r = Math.abs(x - 0.0) + Math.abs(y - 0.54)
    const ink =
      x > 0.46 || y > 0.977
        ? edge
        : x > 0.416 || y > 0.935
          ? gold
          : !top && r < 0.113
            ? gold
            : !top &&
                (Math.abs(r - 0.294) < 0.036 ||
                  x * 0.93 + Math.abs(y - 0.54) * 0.24 < 0.088 ||
                  x * 0.33 + Math.abs(y - 0.54) < 0.071)
              ? thread
              : null
    if (ink) for (let j = 0; j < 3; j++) uv.setXYZ(i + j, ink.r, ink.g, ink.b)
  }
}
