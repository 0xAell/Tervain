// Survey tool for long-road.mjs. No game runtime depends on this module.
// Search the authored walking surface and the same collision grid as the
// player. The first pass is generous with trees, the last hugs the walls.
import { World } from '../src/sim/world.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
export const W = new World(data, story)
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const collides = (p, r) => {
  const v = W.resolve(p.x, p.z, r)
  if (distance(p, v) > 0.002) return true
  for (const q of W.npcs)
    if (
      !q.captain &&
      Math.abs(q.x - p.x) < r + 0.6 &&
      Math.abs(q.z - p.z) < r + 0.6 &&
      distance(p, q) < r + 0.46
    )
      return true
  return false
}
const dry = (p) => p.y > W.terrain.waterLevel(p.x, p.z) - 1.15
function walkable(a, b, r) {
  const n = Math.ceil(distance(a, b) / 0.42)
  let y = a.y
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n,
      z = a.z + ((b.z - a.z) * i) / n
    const h = W.groundAt(x, z, y)
    if (Math.abs(h - y) > 0.65 || collides({ x, z }, r) || !dry({ x, z, y: h })) return false
    y = h
  }
  return Math.abs(y - b.y) < 0.53
}
function enqueue(q, v) {
  let i = q.length
  while (i) {
    let parent = (i - 1) >> 1
    if (q[parent].cost <= v.cost) break
    q[i] = q[parent]
    i = parent
  }
  q[i] = v
}
function pop(q) {
  const v = q[0],
    w = q.pop()
  if (q.length) {
    let i = 0
    while (i * 2 + 1 < q.length) {
      let a = i * 2 + 1,
        b = a + 1
      if (b < q.length && q[b].cost < q[a].cost) a = b
      if (q[a].cost >= w.cost) break
      q[i] = q[a]
      i = a
    }
    q[i] = w
  }
  return v
}
const dirs = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, -1],
  [-1, 1],
  [1, 1],
  [1, -1],
]
function path(a, b, range, r, step) {
  const q = [],
    known = new Map(),
    origin = { x: a.x, z: a.z, y: a.y ?? W.groundAt(a.x, a.z), u: 0, v: 0, g: 0, cost: 0 }
  enqueue(q, origin)
  let k = 0,
    close = 1e6,
    candidate
  while (q.length && k++ < 49000) {
    const p = pop(q),
      d = distance(p, b)
    if (d < close) {
      close = d
      candidate = [p.x, p.y, p.z]
    }
    if (d <= range && (b.y == null || Math.abs(b.y - p.y) < 2.7)) {
      let chain = []
      for (let n = p; n; n = n.parent) chain.unshift(n)
      const sm = []
      for (let i = 0; i < chain.length - 1;) {
        let j = Math.min(chain.length - 1, i + Math.ceil(44 / step))
        while (j > i + 1 && !walkable(chain[i], chain[j], r)) j--
        sm.push({ x: chain[j].x, z: chain[j].z, y: chain[j].y })
        i = j
      }
      return sm
    }
    for (const [du, dv] of dirs) {
      const u = p.u + du,
        v = p.v + dv,
        g = p.g + Math.hypot(du, dv) * step
      const x = a.x + step * u,
        z = a.z + step * v
      const y = W.groundAt(x, z, p.y),
        next = { x, z, y, u, v, g, parent: p },
        s = W.surfaceAt(x, z)
      const key = u + 32768 * v + (s && y >= s.y - 0.01 ? 1e10 : 0)
      if ((known.get(key) ?? Infinity) <= g + 0.001) continue
      if (!walkable(p, next, r)) continue
      known.set(key, g)
      next.cost = g + 1.18 * distance(next, b)
      enqueue(q, next)
    }
  }
  if (process.env.TRACE) console.log('abandoned', r, step, k, close, candidate)
  return null
}
export function route(a, b, range = 1.76) {
  const long = distance(a, b) > 150
  for (const [r, step] of [
    [0.79, long ? 1.45 : 0.72],
    [0.59, long ? 0.95 : 0.52],
    [0.427, 0.45],
  ]) {
    let p = path(a, b, range, r, step)
    if (p) return p
  }
  throw Error('Cannot plot route to ' + JSON.stringify([a.x, a.z, b.x, b.z, b.y]))
}
