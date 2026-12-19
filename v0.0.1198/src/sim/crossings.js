// The river follows the road at Rillford. Its true crossing is much
// longer than the water is wide. Approach lengths come from surveying
// the banks along the road, signed from the centre of the old stone span.
import { clamp } from './noise.js'
const profiles = {
  rillford: { name: 'The Cloth Exchange', style: 'exchange', low: -134, high: 148, tint: 0x147875 },
  oakhallow: { name: 'Southwatch Gate', style: 'fort', low: -42, high: 82, tint: 0x395a83 },
  wellcross: { name: 'The Mill Bridge', style: 'mill', low: -55, high: 55, tint: 0xa6462b },
}
export function deckHeight(s, x, z) {
  return s.grade ? s.y + s.grade * ((x - s.x) * s.axisX + (z - s.z) * s.axisZ) : s.y
}
export function atBridge(c, u, v) {
  return { x: c.x + c.axisZ * u + c.axisX * v, z: c.z - c.axisX * u + c.axisZ * v, y: c.height(v) }
}
export function layApproaches(W) {
  W.crossings = []
  for (const s of [...W.surfaces]) {
    if (s.kind !== 'bridge' || !profiles[s.bridge.roadFrom]) continue
    const { x, z, y, yaw, hw, hd } = s
    const c = {
      ...profiles[s.bridge.roadFrom],
      x,
      z,
      y,
      yaw,
      hw,
      axisX: Math.sin(yaw),
      axisZ: Math.cos(yaw),
      segments: [],
      ladders: [],
    }
    c.height = (v) => {
      const part = c.segments.find((p) => v <= p.to) || c.segments.at(-1)
      return part.base + part.grade * (clamp(v, part.from, part.to) - part.from)
    }
    const at = (v) => W.terrain.height(x + c.axisX * v, z + c.axisZ * v)
    const low = Math.min(c.low, -hd),
      high = Math.max(c.high, hd)
    const tip = (v) => Math.min(y, at(v) + 0.035)
    const spans =
      c.style === 'exchange'
        ? [
            [low, tip(low)],
            [-105, y],
            [-hd, y],
            [hd, y],
            [high, tip(high)],
          ]
        : [
            [low, tip(low)],
            [-hd, y],
            [hd, y],
            [high, tip(high)],
          ]
    s.crossing = c
    for (let i = 1; i < spans.length; i++) {
      const [from, base] = spans[i - 1],
        [to, end] = spans[i]
      const half = (to - from) / 2,
        mid = from + half,
        grade = (end - base) / (to - from)
      c.segments.push({ from, to, base, grade })
      if (from === -hd && to === hd) continue
      const p = {
        kind: 'apron',
        x: x + c.axisX * mid,
        z: z + c.axisZ * mid,
        y: (base + end) / 2,
        yaw,
        hw,
        hd: half + 0.001,
        grade,
        axisX: c.axisX,
        axisZ: c.axisZ,
        crossing: c,
      }
      W.surfaces.push(p)
      W.addToGrid(W.surfGrid, p.x, p.z, Math.hypot(hw, p.hd), p)
    }
    // Keep ladders clear of the bridge piers and the guardhouse.
    const n = Math.ceil((high - low) / 14)
    for (let i = 0; i < n; i++) {
      const middle = low + ((i + 0.5) * (high - low)) / n
      const v = middle + (middle < 0 ? -2 : 2)
      for (const side of [-1, 1]) {
        const p = atBridge(c, side * 2.89, v)
        if (W.terrain.waterLevel(p.x, p.z) < W.terrain.height(p.x, p.z) + 0.35) continue
        const land = atBridge(c, side * 1.5, v)
        c.ladders.push({
          ...p,
          depth: p.y - W.terrain.waterLevel(p.x, p.z) + 1.65,
          id: 'ladder:' + s.bridge.roadFrom + ':' + side + ':' + i,
          v,
          side,
          land,
        })
      }
    }
    W.crossings.push(c)
  }
}
export function alongRail(c, p, next) {
  const u = (next.x - c.x) * c.axisZ - (next.z - c.z) * c.axisX
  if (Math.abs(u) <= c.hw - 0.75) return
  const v = (next.x - c.x) * c.axisX + (next.z - c.z) * c.axisZ
  if (v < c.low + 5 || v > c.high - 5 || Math.abs(c.height(v) - p.y) > 0.57) return
  const out = atBridge(c, clamp(u, -c.hw + 0.75, c.hw - 0.75), v)
  next.x = out.x
  next.z = out.z
}
export function rescuePoint(world, p) {
  let best = null,
    limit = 4.1
  for (const c of world.crossings) {
    if (Math.abs(c.y - p.y) > 8 || Math.abs(c.x - p.x) > 160 || Math.abs(c.z - p.z) > 160) continue
    for (const rope of c.ladders) {
      const d = Math.hypot(rope.x - p.x, rope.z - p.z)
      if (d < limit && p.y <= rope.y + 0.3 && p.y >= rope.y - rope.depth - 0.55) {
        best = rope
        limit = d
      }
    }
  }
  return best
}
