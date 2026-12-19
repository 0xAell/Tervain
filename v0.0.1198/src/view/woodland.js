// All parts of a species share the same branch graph at both distances.
// The distant version drops the surface detail without moving the silhouette.
import * as THREE from 'three'
import { hash, stringSeed } from '../sim/noise.js'

const tau = Math.PI * 2,
  golden = 2.399963
const defaults = {
  oak: [0x28452a, 0x397038, 0x78a237, 0xc1bf49],
  birch: [0x4e6430, 0x889735, 0xc0bc3b, 0xecbd49],
  spruce: [0x173631, 0x21544c, 0x3d7360, 0x65a083],
  pine: [0x1f3c35, 0x305747, 0x4e7957, 0x8ba955],
  charred: [0x2f2024, 0x57291f, 0x994535, 0xc68746],
  acacia: [0x5c5425, 0x7a7930, 0x95a23b, 0xd0b343],
  palm: [0x285635, 0x428345, 0x79a240, 0xb5c84d],
  willow: [0x305140, 0x51723c, 0x789139, 0xb4b64a],
  cypress: [0x214042, 0x2a5b52, 0x468167, 0x89ae79],
  bush: [0x284531, 0x4d702e, 0x7b9d37, 0xbbbe45],
  juniper: [0x264736, 0x325945, 0x4f7f59, 0x719964],
  scrub: [0x624428, 0x856033, 0xb8914b, 0xd5af62],
}
export const SPECIES = Object.keys(defaults)
const point = (p, a, r, h = 0) => [p[0] + r * Math.sin(a), p[1] + h, p[2] + r * Math.cos(a)]
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
const darken = (c, f) => c.map((v) => v * f)

export function woodland(kind, near = true, palette = defaults[kind], variant = 0) {
  const seed = stringSeed(kind) + variant * 2251
  const rand = (i, k = 0) => hash(i, k, seed)
  const pos = [],
    colors = []
  const shades = palette.map((hex) => new THREE.Color(hex).toArray())
  const bark = new THREE.Color(
    kind === 'birch' ? 0xc2b79c : kind === 'charred' ? 0x3e2a26 : kind === 'palm' ? 0x886448 : 0x64402a,
  ).toArray()
  const leaf = (s) => {
    const j = Math.max(0, Math.min(2, Math.floor(s)))
    return mix(shades[j], shades[j + 1], Math.max(0, Math.min(1, s - j)))
  }
  function triangle(a, b, c, u, v = u, w = u) {
    pos.push(...a, ...b, ...c)
    colors.push(...u, ...v, ...w)
  }
  function foil(a, b, c, u, v = u, w = u) {
    triangle(a, b, c, u, v, w)
    triangle(b, a, c, v, u, w)
  }

  // Tapered limbs keep a shared local basis so the lower and upper rings
  // do not twist when a branch lies almost horizontally.
  function stem(a, b, r, t, sides = near ? 6 : 4, shade = 1) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize()
    const right = new THREE.Vector3(0, 0, 1)
    if (Math.abs(axis.z) > 0.87) right.set(1, 0, 0)
    const forward = new THREE.Vector3().crossVectors(axis, right).normalize()
    right.crossVectors(forward, axis)
    const rim = (p, angle, radius) =>
      new THREE.Vector3(...p)
        .addScaledVector(right, Math.cos(angle) * radius)
        .addScaledVector(forward, Math.sin(angle) * radius)
        .toArray()
    const center = darken(bark, shade)
    for (let j = 0; j < sides; j++) {
      const l = (tau * j) / sides,
        d = (tau * (j + 1)) / sides
      const lo = rim(a, l, r),
        hi = rim(b, l, t),
        next = rim(a, d, r),
        end = rim(b, d, t)
      const col = darken(center, 0.67 + 0.5 * rand(j, 97))
      const base = darken(col, 0.71)
      triangle(lo, next, hi, base, base, col)
      triangle(next, end, hi, base, col, col)
      if (t > 0.018) triangle(hi, end, b, col)
    }
  }

  function bunch(p, r, h, tone, i) {
    // One uneven crown with a darker underside, leaf tips on its sunlit rim.
    const n = near ? 9 : 6
    const ring = [],
      tops = [],
      tint = []
    const top = point(p, 1.8 * i, r * 0.14, h),
      bottom = point(p, i, r * 0.13, -h * 0.76)
    for (let j = 0; j < n; j++) {
      const a = i * 0.71 + (tau * j) / n
      ring.push(point(p, a, r * (0.79 + rand(j, i) * 0.31), h * (-0.29 + rand(i, j + 70) * 0.39)))
      tops.push(point(p, a + 0.23, r * (0.58 + rand(i + 5, j) * 0.23), h * (0.43 + rand(j + 29, i) * 0.25)))
      tint.push(leaf(tone + 0.49 * rand(i, j + 46)))
    }
    for (let j = 0; j < n; j++) {
      const b = (j + 1) % n
      const c = tint[j],
        d = tint[b]
      const deep = leaf(tone - 0.66),
        light = leaf(tone + 0.81)
      triangle(bottom, ring[b], ring[j], deep, deep, c)
      if (near) {
        triangle(ring[j], ring[b], tops[j], deep, d, c)
        triangle(ring[b], tops[b], tops[j], d, c, light)
        triangle(tops[j], tops[b], top, c, light, leaf(tone + 1))
        // Small branch tips are attached at the surface rather than floating
        // on transparent cards. Each tuft has both a lit and a shaded face.
        for (let bough = 0; bough < 3; bough++) {
          const a = i * 0.71 + (tau * j) / n + (bough - 1) * 0.69
          const o = mix(ring[j], tops[j], 0.28 * bough)
          const tip = point(o, a, 0.29 * r, 0.12 * h * (bough - 1))
          const side = point(o, a + 1.54, 0.168 * r, 0.24 * h)
          const edge = point(o, a - 1, 0.093 * r, 0.13 * h)
          const col = leaf(tone + rand(j + 31, i) * 0.77)
          foil(o, tip, side, c, col, light)
          foil(o, edge, tip, d, c, col)
        }
      } else triangle(ring[j], ring[b], top, c, d, light)
    }
  }

  const shrub = ['bush', 'juniper', 'scrub'].includes(kind),
    palm = kind === 'palm',
    ash = kind === 'charred'
  const conifer = ['spruce', 'pine', 'cypress'].includes(kind)
  const slim = kind === 'birch',
    flat = kind === 'acacia',
    weep = kind === 'willow'
  const width = shrub ? 0.131 : slim ? 0.218 : conifer ? 0.333 : 0.441
  const base = [0, -(shrub ? 0.21 : 0.43), 0]
  const height = shrub
    ? kind === 'juniper'
      ? 1.24
      : kind === 'scrub'
        ? 0.49
        : 0.72
    : palm
      ? 8.25
      : conifer
        ? 10.6
        : slim
          ? 8.3
          : flat
            ? 4.9
            : ash
              ? 6.3
              : weep
                ? 5.5
                : 7.26
  const knee = point([0, 0, 0], 1.4, shrub ? 0.03 : palm ? 0.66 : 0.16, height * 0.39)
  const peak = point(knee, 2.24, palm ? 1.07 : shrub ? 0.04 : slim ? 0.55 : 0.25, height * 0.61)
  stem(base, knee, width * 1.21, width * 0.77, near ? 8 : 5)
  stem(knee, peak, width * 0.8, palm ? 0.18 : 0.064, near ? 8 : 5)
  if (near && !shrub) {
    for (let j = 0; j < 6; j++) {
      const tip = point([0, -0.19, 0], j * golden, width * (1.95 + rand(j) * 1.6))
      stem([0, width * 1.65, 0], tip, width * 0.54, 0.038, 5)
    }
    if (slim || palm)
      for (let i = 1; i <= 14; i++) {
        const t = i / 15
        const p = t < 0.39 ? mix(base, knee, t / 0.39) : mix(knee, peak, (t - 0.39) / 0.61)
        const r = width * (1.2 - t * 0.81)
        stem(p, point(p, 1.1, 0.001, 0.083), r * 1.04, r * 0.94, 7, 0.53)
      }
  }

  if (palm) {
    for (let j = 0; j < 11; j++) {
      const a = j * golden
      const span = 2.9 + rand(j, 30) * 1.69
      const blade = (t) => point(peak, a, t * span, Math.sin(t * 2.88) * 1.41 - t * (j % 3) * 0.99)
      const edges = near ? 9 : 4,
        clr = leaf(1 + (j % 3) * 0.63)
      for (let i = 0; i < edges; i++) {
        const t = i / edges,
          d = (i + 1) / edges
        for (const side of [1, -1]) {
          const w = 0.62 * Math.sin((t + d) * Math.PI * 0.5)
          const tip = point(blade(d), a + side * 1.13, w, -w * 0.58)
          const edge = point(blade(t), a + side * 1.43, w * 0.77, -w * 0.49)
          foil(blade(t), tip, blade(d), clr, shades[1], shades[3])
          if (near) foil(blade(t), tip, edge, clr, shades[1], clr)
        }
      }
    }
  } else if (conifer) {
    const pine = kind === 'pine',
      thin = kind === 'cypress',
      N = thin ? 5 : pine ? 4 : 6
    const bottom = pine ? 4.47 : 1.8
    for (let j = 0; j < N; j++) {
      const t = j / N
      const p = mix(knee, peak, (bottom + (height - bottom) * t - height * 0.39) / (height * 0.61))
      const r = (thin ? 1.83 : pine ? 3.18 : 2.66) * (1 - t * (thin ? 0.54 : 0.91))
      const top = point(p, 0.83 * j, 0.1, (pine ? 2.2 : 2.54) * (1 - t * 0.16))
      const n = near ? 12 : 8
      const lower = point(p, 0.9, 0.04, -0.24)
      const branches = Array.from({ length: n }, (_, i) =>
        point(p, j * 1.11 + (tau * i) / n, r * (0.8 + 0.25 * rand(i, j)), (rand(i, j + 34) - 0.5) * 0.53),
      )
      for (let i = 0; i < n; i++) {
        const a = j * 1.11 + (tau * i) / n
        const base = branches[i],
          next = branches[(i + 1) % n]
        const mid = point(mix(base, next, 0.5), a, -0.099 * r, 0.21)
        const c = leaf(0.44 + t * 1.6 + rand(j, i) * 0.35),
          d = leaf(t * 1.8 + 1.27)
        triangle(lower, next, base, shades[0], c, c)
        if (near) {
          triangle(base, mid, top, c, c, d)
          triangle(mid, next, top, c, shades[1], d)
          const tip = point(base, a, r * 0.17, -0.071)
          const root = mix(base, top, 0.47)
          foil(root, tip, mid, d, c, shades[1])
          foil(root, point(tip, a - 1.2, 0.25 * r, 0.12), tip, d, c, d)
          foil(mix(base, top, 0.78), point(tip, a, r * -0.18, 0.37), mix(mid, top, 0.27), d, d, c)
        } else triangle(base, next, top, c, c, d)
      }
    }
  } else {
    const n = shrub ? 5 : ash ? 6 : 7
    for (let j = 0; j < n; j++) {
      const a = j * golden + variant * 0.33
      const t = j / n
      const pivot = mix(knee, peak, t * 0.72 - (ash ? 0.25 : 0))
      const spread = shrub
        ? kind === 'juniper'
          ? 0.67
          : kind === 'scrub'
            ? 0.8
            : 0.865
        : ash
          ? 2.33
          : slim
            ? 1.26
            : flat
              ? 3.48
              : 2.5
      const end = point(
        pivot,
        a,
        spread * (0.9 - 0.38 * t + rand(j, 43) * 0.19),
        flat ? height * (0.69 - 0.405 * t) : height * (0.28 + 0.16 * rand(j, 44)),
      )
      const joint = point(mix(pivot, end, 0.53), a - 0.47, spread * 0.137, -0.14 * width)
      if (near || ash) {
        stem(pivot, joint, width * (0.47 - 0.15 * t), width * 0.27, near ? 5 : 3)
        stem(joint, end, width * 0.31, 0.043, near ? 4 : 3)
        if (!shrub) stem(joint, point(joint, a - 0.81, 0.86, 0.84), width * 0.24, 0.011, 4)
      } else stem(pivot, end, width * 0.38, 0.028, 3)
      if (ash) continue
      const shade = 0.5 + t * 1.04
      const size = spread * (shrub ? 0.91 : flat ? 0.55 : slim ? 1.17 : 0.842)
      bunch(end, size, size * (flat ? 0.41 : slim ? 1.34 : 0.82), shade, j)
      if (weep)
        for (let i = 0; i < (near ? 8 : 2); i++) {
          const b = a + (i / (near ? 7 : 1) - 0.5) * 1.91
          const start = point(end, b, size * 0.85)
          const right = point(start, b + 1.5, 0.32)
          const bottom = point(start, b, 0.34, -1.93 - rand(i, j) * 1.68)
          foil(start, right, bottom, leaf(shade), leaf(shade + 0.4), leaf(shade - 0.22))
          if (near)
            foil(start, point(start, b - 1.33, 0.35, -0.3), bottom, leaf(shade), leaf(shade + 0.4), shades[0])
        }
    }
    if (!ash)
      bunch(
        point(peak, 0, 0, height * 0.11),
        shrub ? 0.99 : slim ? 1.74 : 2.54,
        shrub ? 0.72 : flat ? 1.03 : 2.15,
        1.78,
        71,
      )
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
