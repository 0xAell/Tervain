// Paired outdoor quest interiors. Their foundations follow the ground
// and share a survey with movement, rather than replacing the height map.
import * as THREE from 'three'
import { G, Kit } from './kit.js'
import { hash } from '../sim/noise.js'
import { salvaged } from '../sim/relics.js'

const pi = Math.PI
const sand = 0xe9b977,
  ochre = 0xbf713f,
  chalk = 0xffe1a5,
  clay = 0xa64f33
const teal = 0x176269,
  jade = 0x259899,
  midnight = 0x163645,
  brass = 0xeab456
const oak = 0x824627,
  wood = 0x5d3627,
  iron = 0x344044,
  tar = 0x32262a,
  rope = 0xb28858
const up = new THREE.Vector3(0, 1, 0)
function span(k, a, b, colour, r, t = r, mat = 'solid') {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
  const g = G.cyl(t, r, v.length(), r < 0.1 ? 3 : 8)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.normalize()))
  k.add(mat, g, colour, a)
}
function block(k, x, y, z, w, h, d, c, mat = 'masonry', rot = 0, roll = 0) {
  k.add(mat, G.box(w, h, d), c, [x, y, z, rot, 1, 1, 1, 0, roll])
}
const band = (k, x, y, z, r, t, h, c) => k.add('solid', G.cyl(t, r, h, 12), c, [x, y, z])
const ring = (k, x, y, z, r, w, c) => k.add('solid', G.torus(r, w, 2 * pi, r < 0.7 ? 16 : 36), c, [x, y, z])

// The intake table once carried six brass bowls. Each met a different
// reservoir on the map. The flood chart still swings above the dry nave.
function clockwork(mats) {
  const k = new Kit()
  for (const r of [3.1, 2.87, 1.73, 1.51, 0.49])
    ring(k, 0, 0, 0, r, r === 3.1 ? 0.128 : 0.063, r > 2 ? teal : brass)
  for (let i = 0; i < 36; i++) {
    const a = (i * pi) / 18,
      x = Math.sin(a),
      y = Math.cos(a)
    span(k, [2.88 * x, 2.88 * y, 0], [3.07 * x, 3.07 * y, 0], brass, 0.055)
    if (i % 6) continue
    span(k, [0.45 * x, 0.45 * y, 0], [1.52 * x, 1.52 * y, 0], brass, 0.12, 0.052)
    span(k, [1.71 * x, 1.71 * y, 0], [2.91 * x, 2.91 * y, 0], teal, 0.073, 0.11)
    ring(k, 2.31 * x, 2.31 * y, 0.025, 0.4, 0.075, brass)
    k.add('glow', new THREE.OctahedronGeometry(0.29), 0xffd977, [2.31 * x, 2.31 * y, 0.08, 0, 1, 1, 0.52])
  }
  k.add('solid', new THREE.IcosahedronGeometry(0.49, 1), jade, [0, 0, 0])
  return k.build(mats)
}

function column(k, p) {
  const { x, z, height, sound, row, j, sign } = p
  const r = row ? 0.63 : 0.82
  const top = height - (sound ? 1.17 : 0)
  block(k, x, -1, z, r * 2.52, 1.44, r * 2.52, sand)
  band(k, x, 0.42, z, r * 1.32, r * 1.2, 0.31, ochre)
  band(k, x, 0.72, z, r * 1.22, r, 0.25, chalk)
  if (height > 2.6) {
    band(k, x, 0.97, z, r, 0.94 * r, 0.37, teal)
    band(k, x, 1.34, z, 0.94 * r, 1.04 * r, 0.095, brass)
  }
  const start = height > 2.6 ? 1.43 : 0.97
  const courses = Math.max(1, Math.ceil((top - start) / 1.63))
  const step = (top - start) / courses
  for (let i = 0; i < courses; i++) {
    const y = start + i * step
    band(
      k,
      x,
      y,
      z,
      r * (1 - (0.09 * i) / courses),
      r * (1 - (0.09 * (i + 1)) / courses),
      step - 0.027,
      hash(i + 4 * j, sign, 52) < 0.29 ? 0xe4a969 : sand,
    )
  }
  if (!sound) {
    // A slanted break at the head of a fallen shaft.
    k.add('solid', G.cyl(0.78 * r, 0.9 * r, 0.3, 12), chalk, [x, top - 0.12, z, 0.4 * j, 1, 1, 1, 0.19, -0.15])
    return
  }
  band(k, x, top, z, r * 0.91, r * 1.21, 0.4, teal)
  band(k, x, top + 0.4, z, r * 1.21, r * 1.28, 0.18, brass)
  block(k, x, height - 0.59, z, r * 2.68, 0.59, r * 2.68, chalk)
  for (let a = 0; a < 8; a++) {
    const dx = Math.cos((pi * a) / 4),
      dz = Math.sin((pi * a) / 4)
    span(
      k,
      [x + dx * r * 1.02, 1.52, z + dz * r * 1.02],
      [x + dx * r * 0.93, top - 0.02, z + dz * r * 0.93],
      chalk,
      0.053,
    )
  }
}

function gate(k, p) {
  const { x, z, top, sign } = p
  const stack = (y, w, h, d, c, mat) => block(k, x, y, z, w, h, d, c, mat)
  stack(-1, 4.1, 2.72, 3.85, ochre)
  stack(1.57, 4.27, 0.36, 4.03, chalk)
  stack(1.91, 3.74, top - 4.16, 3.5, sand)
  stack(top - 2.29, 3.85, 0.43, 3.71, teal, 'solid')
  stack(top - 1.86, 4.17, 0.32, 3.88, brass, 'solid')
  stack(top - 1.56, 4.55, 0.53, 4.23, chalk)
  stack(top - 1.06, 4.19, 0.53, 3.96, sand)
  k.add('slate', G.hip(4.35, 4.16, 0.94), teal, [x, top - 0.54, z])
  band(k, x, top + 0.4, z, 0.38, 0.23, 0.69, brass)
  for (const face of [-1, 1]) {
    block(k, x, 1.95, z + face * 1.764, 1.71, top - 4.28, 0.07, teal, 'solid')
    for (const s of [-1, 1])
      block(k, x + s * 0.96, 1.95, z + face * 1.765, 0.12, top - 4.28, 0.08, brass, 'solid')
    for (let j = 0; j < 4; j++) {
      const y = 3.37 + (j * (top - 6.17)) / 3
      const cz = z + face * 1.85
      ring(k, x, y, cz, 0.47, 0.07, brass)
      k.add('solid', new THREE.OctahedronGeometry(0.31), j % 2 ? jade : chalk, [
        x,
        y,
        cz,
        sign * 0.25,
        1,
        1,
        0.48,
      ])
    }
  }
}

// Arches are built with keystones and wedge joints. The blue glazed
// channel runs above the yellow limestone.
function archivolt(k, z, y, r, d) {
  const pieces = 19
  for (let i = 0; i < pieces; i++) {
    const a = (pi * i) / pieces,
      b = (pi * (i + 1)) / pieces - 0.004
    const keystone = i === 9
    const inner = r - (keystone ? 0.39 : 0),
      outer = r + 0.87 + (keystone ? 0.51 : 0)
    const shape = new THREE.Shape()
    shape.moveTo(Math.cos(a) * inner, Math.sin(a) * inner)
    for (const [v, t] of [
      [outer, a],
      [outer, b],
      [inner, b],
    ])
      shape.lineTo(v * Math.cos(t), v * Math.sin(t))
    shape.closePath()
    const depth = d + (keystone ? 0.42 : 0)
    const piece = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
    k.add('solid', piece, keystone ? teal : i % 2 ? chalk : sand, [0, y, z - depth / 2])
  }
  for (const side of [-1, 1]) {
    k.add('solid', G.torus(r + 0.84, 0.158, pi, 36), brass, [0, y, z + side * 0.51 * d])
    k.add('solid', G.torus(r + 0.03, 0.127, pi, 36), teal, [0, y, z + side * 0.51 * d])
  }
}

function archive(site, mats) {
  const k = new Kit()
  for (const p of site.gates) gate(k, p)
  for (const p of site.shafts) {
    column(k, p)
    if (!p.sound) continue
    const next = site.shafts.find((q) => q.x === p.x && q.j === p.j + 1)
    if (!next?.sound) continue
    block(k, p.x, p.height, p.z + 3, 1.5, 1.01, 6, sand)
    block(k, p.x, p.height + 0.89, p.z + 3, 1.7, 0.41, 6, teal, 'solid')
    block(k, p.x, p.height + 1.31, p.z + 3, 1.87, 0.26, 6, chalk)
  }
  for (const side of [-1, 1]) {
    for (const v of [-9, 9]) {
      block(k, 14 * side, -1.1, v, 1.07, 2.9, 4.54, ochre)
      block(k, 14 * side, 1.79, v, 1.12, 0.14, 4.56, chalk)
    }
    for (const v of [-18, 24]) block(k, side * 7.97, 10.8, v, 3.68, 1.1, 1.2, sand)
    // Broken watercourses retain their old lapis lining.
    for (let j = 0; j < 11; j++) {
      const x = side * 3.04,
        z = j * 4.1 - 17.9
      const y = site.height(x, z)
      if (hash(j, side, 57) < 0.23) continue
      block(k, x, y - 0.26, z, 0.69, 0.29, 4, j % 2 ? teal : jade, 'paving')
      for (const s of [-1, 1]) block(k, x + 0.4 * s, y - 0.24, z, 0.14, 0.34, 4, chalk, 'solid')
    }
  }
  for (const z of [-18, -6, 6, 24]) {
    archivolt(k, z, 11.17, 5.52, 1.17)
  }
  for (const z of [-6, 6]) {
    block(k, 0, 12.5, z, 11.9, 0.46, 0.52, teal, 'solid')
    for (const s of [-1, 1]) block(k, s * 2.11, 12.97, z, 0.16, 3.29, 0.19, brass, 'solid')
  }
  block(k, 0, 12.42, 0, 0.41, 0.56, 13.2, ochre)
  span(k, [0, 11.83, 0], [0, 12.46, 0], brass, 0.13)
  // A chart of canal reaches set flush in the reading floor.
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const x = i * 1.04,
        z = j * 1.04
      block(k, x, site.height(x, z) - 0.15, z, 1.025, 0.19, 1.025, i * j === 0 ? 0xedc783 : 0xe1ac69, 'paving')
    }
  k.add('solid', G.torus(1.94, 0.07, pi * 2, 48), teal, [0, 0.081, 0, 0, 1, 1, 1, pi / 2])
  k.add('solid', G.torus(2.13, 0.032, pi * 2, 48), brass, [0, 0.079, 0, 0, 1, 1, 1, pi / 2])
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3,
      x = Math.sin(a) * 2.02,
      z = Math.cos(a) * 2.02
    k.add('solid', G.cyl(0.23, 0.23, 0.042, 6), teal, [x, 0.11, z])
  }
  fallen(k, site)
  const root = k.build(mats)
  const dial = clockwork(mats)
  dial.name = 'Wheel of six basins'
  dial.position.set(0, 8.61, 0)
  root.add(dial)
  root.userData.turn = (t, opened) => {
    dial.rotation.y = 0.13 * Math.sin(t * 0.59)
    dial.rotation.z = 0.026 * Math.sin(t * 1.52) + (opened * pi) / 3
  }
  return root
}

function wreck(site, mats) {
  const k = new Kit()
  const frost = 0xe2ebdd,
    red = 0x993a30,
    stripe = 0x215062
  // The ribs rise through the shingle. A few planks still span adjacent
  // frames. Missing strakes expose the hold and its buried iron shoes.
  for (const p of site.ribs) {
    if (p.gap) continue
    const rib = (p, t) => [
      p.sign * (p.width - 0.56 + 0.9 * Math.sin(t * 1.96)) - 0.13 * t,
      site.height(p.width * p.sign, p.z) - 0.61 + (p.top + 0.61) * t,
      p.z + Math.sin(t * 2.6) * Math.sign(p.j) * 0.47,
    ]
    const elbow = rib(p, 0.64)
    span(k, rib(p, 0), elbow, wood, 0.34, 0.23)
    span(k, elbow, rib(p, 1), oak, 0.24, 0.17)
    const next = site.ribs.find((q) => p.sign === q.sign && p.j + 1 === q.j)
    if (!next || next.gap) continue
    for (let j = 0; j <= 7; j++) {
      if (j < 6 && hash(j, p.j, p.sign + 62) < 0.11) continue
      const r = j / 7
      const a = rib(p, r),
        b = rib(next, r)
      const delta = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
      const length = delta.length() + 0.26
      const plank = G.box(0.23, 0.58, length).translate(0, -0.29, 0)
      plank.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), delta.normalize()),
      )
      const c = j === 7 ? stripe : j === 6 ? red : j % 2 ? 0x975735 : 0x743c25
      k.add('plank', plank, c, [(a[0] + b[0]) * 0.5 + p.sign * 0.15, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5])
      if (j === 7) {
        span(k, a, b, tar, 0.16)
        a[1] += 0.11
        b[1] += 0.11
        span(k, a, b, frost, 0.094)
      }
    }
  }
  const peak = [-5.32, 16, 8.92],
    yard = [-4.52, 12.26, 8.63]
  const port = [-11.83, 10.64, 8.1],
    star = [2.78, 13.88, 9.17]
  span(k, [-1.8, -1.3, 7.7], peak, wood, 0.44, 0.17)
  span(k, port, star, oak, 0.15, 0.16)
  span(k, star, peak, rope, 0.047)
  span(k, port, peak, rope, 0.047)
  for (const p of [
    [-4.4, 1.34, -8],
    [3.96, 2.1, 3],
    [2.1, 2.7, 13.87],
    [-2.7, 2.6, 14],
  ])
    span(k, peak, p, tar, 0.046)
  // Lazy loops and broken rigging at the last two strong frames.
  for (let j = 0; j < 3; j++) {
    const x = 3.29 - j * 0.52
    const a = new THREE.Vector3(...yard),
      b = new THREE.Vector3(x, 2.71, 12.5)
    const line = new THREE.QuadraticBezierCurve3(a, new THREE.Vector3(2.4 - j * 0.42, 3.42, 10.89), b)
    k.add('solid', new THREE.TubeGeometry(line, 10, 0.049, 4, false), rope)
  }
  // A wind-torn square sail, still laced to the yard. Offset seams
  // follow the billow, with a ragged gap where two panels ripped away.
  const sail = (u, t) => [
    port[0] + (star[0] - port[0]) * u + t * 0.97,
    port[1] + (star[1] - port[1]) * u - t * 6.05,
    port[2] + (star[2] - port[2]) * u + 2.13 * Math.sin(t * 2.78) * Math.sin(pi * u) + 0.82 * t,
  ]
  const depths = [0.65, 0.71, 0.76, 0.53, 0.31, 0.48, 0.13, 0, 0.23, 0.71, 1, 0.94, 0.79, 0.81, 0.67, 0.68]
  for (let i = 0; i < 16; i++) {
    const top = depths[i]
    if (!top) continue
    const u = i / 16,
      v = (i + 1) / 16
    const vertices = []
    for (let j = 0; j < 6; j++) {
      const t = (j / 6) * top,
        w = ((j + 1) / 6) * top
      const a = sail(u, t),
        b = sail(v, t),
        c = sail(v, w),
        d = sail(u, w)
      if (j === 5) {
        c[1] += 0.72 * hash(i, 8, 13)
        d[1] += 0.64 * hash(i, 9, 16)
      }
      vertices.push(...a, ...b, ...d, ...b, ...c, ...d)
      if (i % 2 === 0) span(k, a, d, rope, 0.028)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    k.add('cloth', geo, i === 2 || i === 13 || i === 14 ? red : i % 2 ? 0xedcf93 : 0xe4bd81)
  }
  // The fore and aft halves still hold above water. Both ends have
  // split down the centre, leaving room to reach the hold lengthwise.
  for (const sign of [-1, 1]) {
    const side = (x, y, z) => [sign * x, site.height(sign * x, z) + y, z]
    for (const fore of [true, false]) {
      const end = fore ? 18 : -14.6
      const x = fore ? 1.14 : 1.27,
        z = fore ? 14.0 : -11.2
      const width = fore ? 2.32 : 3.05
      const high = fore ? 7.33 : 5.2
      span(k, side(x, 0, end), side(x + 0.08, high + 0.38, end), wood, 0.36, 0.28)
      for (let j = 0; j < 11; j++) {
        const a = side(width + Math.sin(j * 0.26) * 0.25, j * 0.41, z)
        const b = side(x + 0.08 * sign, (high * j) / 10, end)
        const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
        const g = G.box(0.21, high * 0.105, v.length() + 0.33).translate(0, -0.13, 0)
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.normalize()))
        k.add(
          'plank',
          g,
          j > 8 ? stripe : j > 7 ? red : j % 2 ? oak : wood,
          a.map((d, i) => (d + b[i]) * 0.5),
        )
        span(k, a, b, j > 8 ? frost : tar, 0.073)
      }
      const p = side(x, high + 0.35, end)
      k.add('solid', new THREE.IcosahedronGeometry(0.34, 1), iron, p)
      span(k, side(x, high - 0.19, end), side(x, high + 0.17, end), rope, 0.38)
      if (fore) {
        span(k, p, peak, rope, 0.064)
        span(k, p, side(x + 0.18, high + 1.84, end + 0.76), tar, 0.084)
        k.add('glow', G.cyl(0.18, 0.21, 0.54, 8), 0xffb35b, side(x + 0.18, high + 1.21, end + 0.76))
      }
    }
  }
  shingle(k, site)

  span(k, [1.1, -1.4, -8.3], [3.2, 7.96, -13.71], oak, 0.41, 0.26)
  span(k, [3.2, 7.96, -13.71], [-2.44, 2.82, -11.1], rope, 0.074)
  // A pair of cracked blocks, the stranded tackle and the knots of a net.
  for (const p of [
    [3, 2.16, 8],
    [-4.61, 1.24, -6.5],
  ]) {
    ring(k, ...p, 0.63, 0.107, iron)
    for (let j = -2; j <= 2; j++)
      span(k, [p[0] + j * 0.23, p[1] - 0.387, p[2]], [p[0] + j * 0.23, p[1] + 0.387, p[2]], rope, 0.032)
  }
  span(k, [-3.68, 2.31, 2.55], [-3.68, 2.27, 6.93], tar, 0.11)
  for (const z of [2.56, 6.94]) span(k, [-3.68, 2.34, z], [-3.46, site.height(-3.4, z) - 0.2, z], oak, 0.108)
  span(k, [3, 2.17, 8], [3.68, 3.54, 8.34], rope, 0.063)
  span(k, [-4.61, 1.24, -6.5], [-4.07, 2.6, -5.58], rope, 0.062)
  for (let j = 0; j < 10; j++) {
    const x = -3.73 + 0.11 * Math.sin(j * 1.2)
    const y = 0
    span(k, [x, y + 2.36, 2.84 + j * 0.35], [x + 0.43, y + 0.07, 3.24 + j * 0.35], rope, 0.026)
    span(k, [x, y + 2.36, 3.45 + j * 0.35], [x + 0.43, y + 0.07, 2.42 + j * 0.35], rope, 0.024)
  }
  return k.build(mats)
}

// The chest opens about its back edge. Restore the hinge on the first
// visible frame after loading, then animate later changes in game time.
export function outpost(site, mats) {
  const ruin = site.o.id === 'archive_chest'
  const root = ruin ? archive(site, mats) : wreck(site, mats)
  root.position.set(site.o.x, site.o.y, site.o.z)
  root.rotation.y = site.yaw
  root.name = ruin ? 'The Sunken Archive' : 'The broken whaler'
  const base = new Kit(),
    cover = new Kit()
  const trim = ruin ? brass : iron,
    stain = ruin ? teal : oak
  block(base, 0, -0.26, 0, 1.51, 0.57, 0.87, wood, 'plank')
  block(base, 0, 0.308, 0, 1.37, 0.037, 0.83, tar, 'solid')
  for (const s of [-1, 1]) {
    block(base, s * 0.715, 0.23, 0, 0.12, 0.55, 0.94, stain, 'plank')
    block(base, 0, 0.235, s * 0.43, 1.43, 0.54, 0.08, stain, 'plank')
    for (const n of [-1, 1]) {
      block(base, s * 0.54, 0.072, n * 0.47, 0.093, 0.71, 0.073, trim, 'solid')
      block(base, 0, 0.69, n * 0.46, 1.54, 0.084, 0.055, trim, 'solid')
    }
    for (const n of [-1, 1, 0]) {
      const x = n * 0.37
      if (ruin) span(base, [x, 0.44, s * 0.015 - 0.26], [x + 0.025, 0.48, s * 0.015 + 0.27], chalk, 0.134)
      else base.add('solid', G.torus(0.162, 0.042, pi * 2, 12), rope, [x, 0.42, s * 0.15, 0, 1, 1, 1, pi / 2])
    }
  }
  block(cover, 0, 0, 0.485, 1.58, 0.24, 0.987, stain, 'plank')
  block(cover, 0, 0.23, 0.485, 1.46, 0.11, 0.877, wood, 'plank')
  for (const n of [-1, 1]) block(cover, n * 0.54, -0.016, 0.486, 0.111, 0.38, 1.013, trim, 'solid')
  block(cover, 0, -0.16, 0.992, 0.22, 0.34, 0.065, trim, 'solid')
  ring(cover, 0, 0.047, 1.054, 0.13, 0.026, brass)
  block(cover, 0, 0.345, 0.491, 0.32, 0.023, 0.32, trim, 'solid', pi / 4)
  const lid = cover.build(mats)
  lid.position.set(0, 0.78, -0.485)
  lid.name = 'Hinged cover'
  root.add(base.build(mats), lid)
  let progress = null,
    last = 0
  root.userData.update = (g, t) => {
    const state = salvaged(g, site.o.id) ? 1 : 0
    if (progress == null || progress > state) progress = state
    else progress = Math.min(state, progress + Math.max(0, t - last) * 1.31)
    const opened = progress * progress * (3 - 2 * progress)
    lid.rotation.x = -opened * 1.84
    root.userData.turn?.(t, opened)
    last = t
  }
  return root
}
// A drift is a low crescent of sand or shingle at the base of an
// obstacle. Keep the central line of travel bare in both directions.
function drift(k, site, x, z, width, depth, h, angle, colour) {
  const y = site.height(x, z)
  const dust = new THREE.IcosahedronGeometry(1, 1)
  const p = dust.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getZ(i)
    p.setY(i, p.getY(i) * (0.87 - 0.43 * u + 0.22 * Math.sin(4 * v)))
  }
  dust.computeVertexNormals()
  k.add('solid', dust, colour, [x, y - 0.2, z, angle, width, h, depth])
}
function fallen(k, site) {
  for (const [x, z, length, yaw] of site.fallen) {
    const co = Math.cos(yaw),
      sn = Math.sin(yaw)
    const at = (t) => [x + sn * t, site.height(x + sn * t, z + co * t) + 0.33, z + co * t]
    const n = Math.ceil(length / 1.48)
    for (let i = 0; i < n; i++) {
      const t = (i / n - 0.5) * length
      const a = at(t),
        b = at(t + length / n - 0.032)
      span(k, a, b, i % 2 ? 0xd5a367 : 0xebbb7b, 0.78, 0.75, 'masonry')
    }
    span(k, at(-length / 2 - 0.12), at(-length / 2 + 0.32), teal, 0.91, 0.8)
    span(k, at(-length / 2 + 0.32), at(-length / 2 + 0.41), brass, 0.86, 0.86)
    drift(k, site, x + 0.65 * co, z - 0.65 * sn, 1.86, 0.73 * length, 0.59, yaw, 0xedc988)
  }
  for (const { x, z, sound, sign, row } of site.shafts) {
    if (!sound || row) drift(k, site, x + 0.36 * sign, z + 0.62, 2.3, 2.9, 0.81, 0.36 * sign, 0xf5d99a)
  }
  // Cracked pavers survive in patches between the channels.
  for (let n = 0; n < 148; n++) {
    const d = hash(n, 32, 37)
    const z = hash(n, 19, 59) * 53 - 20
    const x = (n % 2 ? -1 : 1) * (4.8 + hash(n, 3, 6) * 18)
    const y = site.height(x, z)
    if (n % 3)
      block(
        k,
        x,
        y - 0.17,
        z,
        1.36 * d + 0.35,
        0.264,
        0.46 + hash(n, 21, 37) * 0.41,
        n % 2 ? 0xd19354 : chalk,
        'masonry',
        d * 3,
        d * 0.09,
      )
    else
      k.add('solid', new THREE.DodecahedronGeometry(0.13 + 0.28 * d), n % 4 ? 0xcd8f50 : 0xf4c378, [
        x,
        y,
        z,
        d * 7,
        1,
        0.67,
        1.36,
      ])
  }
}
function shingle(k, site) {
  for (let j = 0; j < 270; j++) {
    const sign = j % 2 ? 1 : -1
    const seed = hash(j, 36, 35),
      x = sign * (2.14 + hash(j, 5, 69) ** 2 * 17)
    const z = (hash(j, 19, 59) - 0.49) * 43
    const y = site.height(x, z)
    const stone = [0x766652, 0x5b5953, 0x978e7f, 0x6f6a5b, 0x4c5249][j % 5]
    const h = seed * 0.24 + 0.048
    k.add('solid', new THREE.DodecahedronGeometry(h), stone, [x, y, z, seed * 6, 1.4, 0.61, 0.97])
    if (j % 8 === 1)
      block(
        k,
        x,
        y - 0.07,
        z,
        0.16 + seed * 0.23,
        0.13,
        1.25 + seed * 1.9,
        j % 3 ? wood : tar,
        'plank',
        seed * 6,
        0.09,
      )
    if (j % 14 === 0) {
      for (let i = 0; i < 7; i++)
        k.add('solid', G.cone(0.043, 0.39 + hash(j, i, 16) * 0.48, 3), i % 3 ? 0x918341 : 0x646c43, [
          x + 0.21 * Math.sin(i),
          y - 0.09,
          z + 0.16 * Math.cos(i),
          i,
          1,
          1,
          1,
          0,
          0.31 * Math.cos(i),
        ])
    }
  }
}
