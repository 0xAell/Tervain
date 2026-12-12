import { site, bounds, point, dist, plans, islands, clamp, polar, angle } from './world.js'

export const sea = -2
export const afloat = (i) => i.r * 1.34 + 13.7
export function region(at, build) {
  if (at === sea) return { blocks: islands.map((i) => ({ ...i, r: afloat(i) })), edge: bounds }
  const i = site(at)
  const blocks = i.blocks.map((p) => ({ ...p, r: p.r + 0.41 }))
  if (at < 0)
    plans.forEach((p, j) => {
      if (build[j]) blocks.push({ ...p, r: p.r + 0.31 })
    })
  return { blocks, i, edge: null }
}
function clip(p, { edge, i }) {
  if (edge) {
    p.x = clamp(p.x, edge.left, edge.right)
    p.z = clamp(p.z, edge.top, edge.bottom)
  } else {
    const n = i.id < 0 ? Math.hypot(p.x / 6.68, p.z / 7.58) : dist(i, p) / (i.r * 1.285)
    if (n > 1) {
      p.x = i.x + (p.x - i.x) / n
      p.z = i.z + (p.z - i.z) / n
    }
  }
  return p
}
export function resolve(p, zone) {
  clip(p, zone)
  for (let n = 0; n < 3; n++) {
    let hit = false
    for (const b of zone.blocks) {
      const dx = p.x - b.x,
        dz = p.z - b.z
      if (dx * dx + dz * dz < b.r * b.r) {
        const a = Math.atan2(dx, dz)
        p.x = b.x + (b.r + 0.003) * Math.sin(a)
        p.z = b.z + (b.r + 0.003) * Math.cos(a)
        hit = true
      }
    }
    if (!hit) break
    clip(p, zone)
  }
  return p
}
function visible(a, b, blocks) {
  const x = b.x - a.x,
    z = b.z - a.z,
    l = x * x + z * z
  if (l < 0.0001) return true
  return blocks.every((o) => {
    const t = clamp(((o.x - a.x) * x + (o.z - a.z) * z) / l)
    return (a.x + t * x - o.x) ** 2 + (a.z + t * z - o.z) ** 2 >= (o.r - 0.01) ** 2
  })
}
// A visibility graph. Route around the padded rims only when the direct
// route touches it. The last leg stops on the beach when a course ends inland.
export function path(from, to, zone) {
  const dest = resolve(point(to.x, to.z), zone)
  if (visible(from, dest, zone.blocks)) return [dest]
  const nodes = [{ p: from, g: 0, prev: null, closed: false }]
  const candidates = []
  for (const o of zone.blocks) {
    const n = o.r > 10 ? 18 : 8
    for (let j = 0; j < n; j++) {
      const p = polar(o, (j * Math.PI * 2) / n, o.r / Math.cos(Math.PI / n) + 0.09)
      const q = resolve({ ...p }, zone)
      if (dist(p, q) < 0.02) candidates.push({ p: q, g: Infinity, h: dist(q, dest) })
    }
  }
  candidates.push({ p: dest, g: Infinity, h: 0 })
  let best = nodes[0],
    near = dist(from, dest)
  while (nodes.length) {
    let k = 0
    for (let j = 1; j < nodes.length; j++) if (nodes[j].f < nodes[k].f) k = j
    const cur = nodes.splice(k, 1)[0]
    cur.closed = true
    const d = dist(cur.p, dest)
    if (d < near) {
      best = cur
      near = d
    }
    if (d < 0.01) break
    for (const c of candidates) {
      if (c.closed) continue
      const g = cur.g + dist(cur.p, c.p)
      if (g >= c.g || !visible(cur.p, c.p, zone.blocks)) continue
      if (c.g === Infinity) nodes.push(c)
      c.g = g
      c.f = g + c.h
      c.prev = cur
    }
  }
  const steps = []
  for (let c = best; c.prev; c = c.prev) steps.unshift(c.p)
  return steps
}
export const landing = (boat, i) => polar(i, angle(i, boat), i.r * 0.77)
export function berth(from, i) {
  return polar(i, angle(i, from), afloat(i) + 1)
}
