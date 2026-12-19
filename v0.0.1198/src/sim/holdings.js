// The valley's commons extend from a town's last house to the first steep
// ground. Two reversible shears bow the boundary lines around the hills.
// Crops, furrows and the fruit trees along their edges share these plots.
import { hash, smoothstep } from './noise.js'

const W = 79
const D = 53
const cos = Math.cos(0.37),
  sin = Math.sin(0.37)
const drift = (z) => 5.2 * Math.sin(z * 0.024) + 7.9 * Math.sin(z * 0.011)
const rise = (x) => 3.8 * Math.sin(x * 0.05) + 6.3 * Math.sin(x * 0.019)
const stagger = (row) => 62 * hash(row, 3, 43)
export function parcel(x, z, out = {}) {
  const across = x * cos - z * sin
  const v = x * sin + z * cos + rise(across)
  const j = Math.floor(v / D)
  const u = across + drift(v) + stagger(j)
  const i = Math.floor(u / W)
  out.i = i
  out.j = j
  out.u = u - i * W
  out.v = v - j * D
  out.edge = Math.min(out.u, W - out.u, out.v, D - out.v)
  return out
}

export function plotPoint(i, j, u, v) {
  const along = j * D + v * D
  const across = i * W + u * W - stagger(j) - drift(along)
  const line = along - rise(across)
  return { x: across * cos + line * sin, z: line * cos - across * sin }
}

// Tall oats, red clover and blue flax. Leave some fields to pasture.
// Return coverage separately so shoreline, road and rock remain legible.
export const crops = [
  null,
  { soil: 0xb28734, leaf: 0xdda631, head: 0xffdc70, size: 1.44 },
  { soil: 0x78843b, leaf: 0x75932e, head: 0xf1605e, size: 0.89 },
  { soil: 0x6d8673, leaf: 0x559075, head: 0x8ea9fc, size: 1.03 },
]

export function planting(s, x, z, slope, out) {
  out.cover = 0
  if (
    s.biome !== 0 ||
    s.h < 3 ||
    s.h > 178 ||
    s.town ||
    s.forest > 0.5 ||
    s.road >= 1 ||
    s.water > s.h - 1.3 ||
    slope > 0.44
  )
    return 0
  let nearest = Infinity
  for (const t of s.realm.towns) {
    const d = (t.x - x) ** 2 + (t.z - z) ** 2
    if (d < nearest) nearest = d
  }
  if (nearest > 1550 * 1550) return 0
  const plot = parcel(x, z, out)
  const seed = hash(plot.i, plot.j, 383)
  if (seed < 0.27) return 0
  const fade = smoothstep(1550 * 1550, 770 * 770, nearest) * smoothstep(178, 110, s.h) * smoothstep(3, 9, s.h)
  const weight = smoothstep(0.4, 4, plot.edge) * smoothstep(0.44, 0.13, slope) * smoothstep(0.5, 0.06, s.forest)
  out.cover = fade * weight * (1 - s.road) * (1 - s.yard)
  return seed < 0.68 ? 1 : seed < 0.88 ? 2 : 3
}

// Only the north and west edge belongs to a farm. A hedge follows its
// contour in short, broken lengths. Some growers shelter an orchard
// there. Others leave bundles of oats drying in the lee of the hedge.
export function fieldEdges(T, x, z, size, add) {
  const cx = x + size / 2,
    cz = z + size / 2
  const halfDiagonal = size / Math.sqrt(2)
  const across = cx * cos - cz * sin,
    along = cx * sin + cz * cos
  // Project the cell onto the grid. Allow the maximum drift on both axes.
  const padX = halfDiagonal + 13.2,
    padZ = halfDiagonal + 10.2
  const sample = {},
    plot = {}
  for (let j = Math.floor((along - padZ) / D); j <= Math.floor((along + padZ) / D); j++) {
    const row = across + stagger(j)
    for (let i = Math.floor((row - padX) / W); i <= Math.floor((row + padX) / W); i++) {
      const seed = hash(i, j, 383)
      if (seed < 0.27) continue
      const orchard = hash(i, j, 472) < 0.36
      const pick = hash(i, j, 473)
      const fields = pick < 0.28 ? 0 : pick < 0.76 ? 1 : 2
      const offer = (kind, u, v, k, scale, vertical = false) => {
        const p = plotPoint(i, j, u, v)
        if (p.x < x || p.x >= x + size || p.z < z || p.z >= z + size) return
        const s = T.sample(p.x, p.z, sample)
        if (!s.realm || s.road > 0.004 || s.glow > 0 || s.yard > 0.04 || s.town || s.h < s.water + 2) return
        const slope = T.slope(p.x, p.z)
        if (!planting(s, p.x, p.z, slope, plot) || slope > 0.336 || s.forest > 0.38) return
        // The boundary itself is deliberately bare in the ground shader.
        // Check its neighbouring crop rather than rejecting the bare soil.
        const probe = plotPoint(i, j, Math.max(0.085, u), Math.max(0.105, v))
        const inside = T.sample(probe.x, probe.z, {})
        if (!planting(inside, probe.x, probe.z, slope, plot) || plot.cover < 0.16) return
        const d = plotPoint(i, j, u + (vertical ? 0 : 0.006), v + (vertical ? 0.008 : 0))
        const rot = Math.atan2(p.z - d.z, d.x - p.x)
        add({
          kind,
          x: p.x,
          z: p.z,
          y: s.h - 0.1,
          rot: rot + (hash(i, j, 610 + k) - 0.5) * 0.39,
          sc: scale,
          tint: 0.87 + hash(i, j, 921 + k) * 0.29,
        })
      }
      for (let side = 0; side < fields; side++) {
        const n = side ? 16 : 24
        const gap = Math.floor(hash(i, j, 509 + side) * (n - 5)) + 1
        for (let k = 0; k < n; k++) {
          if ((k >= gap && k <= gap + 2) || hash(i, j, 1113 + k + side * 70) < 0.13) continue
          const t = (k + 0.5) / n
          const fruit = orchard && k % 3 === 1 && !side
          offer(
            fruit ? 'orchard' : 'hedge',
            side ? 0.008 : t,
            side ? t : 0.009,
            k + side * 100,
            fruit ? 0.49 + 0.21 * hash(i, j, 1600 + k) : 0.81 + 0.46 * hash(i, j, 1700 + k),
            !!side,
          )
        }
      }
      if (seed < 0.68 && hash(i, j, 900) < 0.58) {
        const start = 0.18 + hash(i, j, 1911) * 0.43
        for (let k = 0; k < 4; k++) {
          offer(
            'sheaf',
            start + 0.054 * k,
            0.77 + hash(i, j, 1974 + k) * 0.045,
            220 + k,
            0.82 + 0.29 * hash(i, j, 2990 + k),
          )
        }
      }
    }
  }
}
