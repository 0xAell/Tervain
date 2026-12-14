// Deterministic 2-D gradient noise and small maths helpers. Pure functions: the simulation, the view, the map and the
// tests all call these, so the same coordinates always give the same land.

const GX = new Float32Array(256)
const GZ = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const a = (i / 256) * Math.PI * 2
  GX[i] = Math.cos(a)
  GZ[i] = Math.sin(a)
}

export function ihash(ix, iz, seed) {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b9)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

export const hash = (ix, iz, seed = 0) => ihash(ix, iz, seed) / 4294967296

export function noise(x, z, seed = 0) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
  let g = ihash(ix, iz, seed) & 255
  const a = GX[g] * fx + GZ[g] * fz
  g = ihash(ix + 1, iz, seed) & 255
  const b = GX[g] * (fx - 1) + GZ[g] * fz
  g = ihash(ix, iz + 1, seed) & 255
  const c = GX[g] * fx + GZ[g] * (fz - 1)
  g = ihash(ix + 1, iz + 1, seed) & 255
  const d = GX[g] * (fx - 1) + GZ[g] * (fz - 1)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.41
}

export function fbm(x, z, octaves, seed = 0) {
  let sum = 0
  let amp = 1
  let norm = 0
  let f = 1
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * f, z * f, seed + i * 17) * amp
    norm += amp
    amp *= 0.5
    f *= 2.03
  }
  return sum / norm
}

// Sharp crests (0..1) for mountain ranges.
export function ridged(x, z, octaves, seed = 0) {
  let sum = 0
  let amp = 1
  let norm = 0
  let f = 1
  let weight = 1
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise(x * f, z * f, seed + i * 31))
    n *= n * weight
    weight = Math.min(1, n * 1.6)
    sum += n * amp
    norm += amp
    amp *= 0.5
    f *= 2.07
  }
  return sum / norm
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

// Distance from (x, z) to a polyline of [x, z] points; also returns the parameter along it.
export function polylineDistance(pts, x, z, out) {
  let best = Infinity
  let bestT = 0
  let acc = 0
  let total = 0
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0]
    const az = pts[i - 1][1]
    const dx = pts[i][0] - ax
    const dz = pts[i][1] - az
    const len2 = dx * dx + dz * dz
    let t = len2 > 0 ? ((x - ax) * dx + (z - az) * dz) / len2 : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const px = ax + dx * t - x
    const pz = az + dz * t - z
    const d = px * px + pz * pz
    const len = Math.sqrt(len2)
    if (d < best) {
      best = d
      bestT = (acc + len * t) / (total || 1)
    }
    acc += len
  }
  if (out) out.t = bestT
  return Math.sqrt(best)
}

// Seeded random stream for layout work.
export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function stringSeed(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

// Centripetal Catmull-Rom through points, resampled every `step` metres. Works on [x, z] or [x, y, z].
export function spline(points, step) {
  const dim = points[0].length
  const out = []
  const P = [points[0], ...points, points[points.length - 1]]
  for (let i = 1; i < P.length - 2; i++) {
    const p0 = P[i - 1]
    const p1 = P[i]
    const p2 = P[i + 1]
    const p3 = P[i + 2]
    const segLen = Math.hypot(...p2.map((v, k) => v - p1[k]))
    const n = Math.max(1, Math.ceil(segLen / step))
    for (let j = 0; j < n; j++) {
      const t = j / n
      const t2 = t * t
      const t3 = t2 * t
      const pt = []
      for (let k = 0; k < dim; k++) {
        pt.push(
          0.5 *
            (2 * p1[k] +
              (-p0[k] + p2[k]) * t +
              (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
              (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3),
        )
      }
      out.push(pt)
    }
  }
  out.push([...points[points.length - 1]])
  return out
}

export function pathLength(pts) {
  let L = 0
  for (let i = 1; i < pts.length; i++) L += Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k]))
  return L
}
