// Coordinates are measured from a pier's centre. Posts and escape
// lines share their spacing with the rendered dock.
import { alongRail, rescuePoint } from './crossings.js'
import { clamp } from './noise.js'

export function pierSpacing(pier) {
  const n = Math.ceil(pier.hd / 3)
  return { n, pitch: (pier.hd - 0.3) / n }
}
export function onPier(pier, u, v) {
  const a = Math.cos(pier.yaw),
    b = Math.sin(pier.yaw)
  return { x: pier.x + a * u + b * v, z: pier.z - b * u + a * v, y: pier.y }
}
function local(pier, p) {
  const a = Math.cos(pier.yaw),
    b = Math.sin(pier.yaw)
  const dx = p.x - pier.x,
    dz = p.z - pier.z
  return { u: dx * a - dz * b, v: dx * b + dz * a }
}

// Leave room for a shoulder against a rope. The berth only opens while
// the boat is actually alongside. Jumping the rail is always deliberate.
export function rail(W, p, next, poses) {
  const pier = W.surfaceAt(p.x, p.z)
  if (pier?.crossing) return alongRail(pier.crossing, p, next)
  if (pier?.kind !== 'pier' || Math.abs(p.y - pier.y) > 0.53) return
  const { u, v } = local(pier, next)
  const span = pier.hw - 0.42
  const near = Math.abs(u) > span
  if (!near && v <= pier.hd - 0.38) return
  if (v < -pier.hd + 2 || W.terrain.height(next.x, next.z) >= pier.y - 0.58) return
  if (near && v > pier.hd - 36) {
    for (const landing of W.network.landings) {
      if (landing.from !== pier.owner || landing.kind !== 'sea') continue
      const cut = local(pier, landing.gangway)
      if (Math.sign(u) !== Math.sign(cut.u) || Math.abs(v - cut.v) > landing.gangway.hd) continue
      if (poses.some((s) => s.at === pier.owner && s.route === landing.route)) return
    }
  }
  const base = onPier(pier, clamp(u, -span, span), Math.min(v, pier.hd - 0.38))
  next.x = base.x
  next.z = base.z
}

// A swimmer can catch the nearest weighted line, even under the boards.
export function ropeAt(W, p) {
  let best = null,
    distance = 4.75
  for (const pier of W.surfaces) {
    if (pier.kind !== 'pier' || Math.abs(pier.x - p.x) > pier.hd + 6 || Math.abs(p.y - pier.y) > 5) continue
    const { u, v } = local(pier, p)
    if (Math.abs(u) > pier.hw + 4.3 || Math.abs(v) > pier.hd + 3) continue
    const { n, pitch } = pierSpacing(pier)
    const post = clamp(Math.round(v / pitch), -n, n)
    for (const sign of [1, -1]) {
      const along = post * pitch
      const d = Math.hypot(u - sign * (pier.hw - 0.2), v - along)
      if (d >= distance) continue
      const grip = onPier(pier, sign * (pier.hw - 0.2), along)
      const land = onPier(pier, sign * 0.73, clamp(along, -pier.hd + 1.8, pier.hd - 1.8))
      const spot = W.resolve(land.x, land.z, 0.42)
      if (Math.hypot(spot.x - land.x, spot.z - land.z) > 0.05) continue
      best = { ...grip, id: pier.owner + ':' + post + ':' + sign, land }
      distance = d
    }
  }
  return best || rescuePoint(W, p)
}
