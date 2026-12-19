// The bellhart post. Positions depend on game time alone. A night's sleep,
// a voyage or a reloaded journey must put the same party at the same spot.
import { PAIRS } from '../data/postriders.js'
import { hash, stringSeed } from './noise.js'

export function mailRoutes(W) {
  const routes = []
  for (const r of W.realms)
    for (const road of r.roads) {
      const { from, to, pts } = road
      const key = from + ':' + to
      const [name, hart, greeting] = PAIRS[key]
      const seed = stringSeed(key)
      const lengths = [0]
      for (let i = 1; i < pts.length; i++) {
        const [x, z] = pts[i],
          a = pts[i - 1]
        lengths.push(lengths[i - 1] + Math.hypot(x - a[0], z - a[1]))
      }
      // Change satchels just outside the settlement. Leave room for the
      // longer antlers at a switchback and a few strides to change pace.
      const start = W.townById[from].R * 1.05 + 8
      const distance = lengths.at(-1) - W.townById[to].R * 1.05 - 8 - start
      const pace = 1.52 + hash(seed, 1, 4) * 0.39
      const ramp = 1.65
      const walk = distance / pace + ramp
      const halt = 10 + hash(seed, 2, 4) * 8
      const period = 2 * (walk + halt)
      const offset = hash(seed, 3, 4) * period
      const courier = {
        kind: 'courier',
        id: 'mail:' + key,
        realm: r.id,
        from,
        to,
        name,
        hart,
        greeting,
        seed,
        pack: {},
      }
      // Two departures share the shade at Duneport. The east fork's well
      // sits just inside the western line of travel. Give it a wide berth.
      const spring = key === 'duneport:halcyra' ? W.siteById['road:duneport:mirage_wells:0'] : null
      const route = { courier, pts, lengths, start, distance, pace, ramp, walk, halt, period, offset, spring }
      locate(W, route, 0)
      routes.push(route)
    }
  return routes
}

function centre(route, s) {
  const { pts, lengths } = route
  let lo = 0,
    hi = pts.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1
    if (lengths[mid] < s) lo = mid
    else hi = mid
  }
  const u = (s - lengths[lo]) / (lengths[hi] - lengths[lo])
  const [x, z] = pts[lo]
  return [x + u * (pts[hi][0] - x), z + u * (pts[hi][1] - z)]
}

function at(route, d) {
  const [x, z] = centre(route, d)
  const spring = route.spring
  if (!spring) return [x, z]
  const [ax, az] = centre(route, d - 2)
  const [bx, bz] = centre(route, d + 2)
  const adjust =
    (0.94 * Math.max(0, 1 - ((x - spring.x) ** 2 + (z - spring.z) ** 2) / 121) ** 2) /
    Math.hypot(bx - ax, bz - az)
  return [x - (bz - az) * adjust, z + (bx - ax) * adjust]
}

export function locate(W, route, time, observer = null) {
  const { courier: c, start, distance, walk, period, halt, ramp, pace, offset } = route
  const half = period / 2
  const t = (((time + offset) % period) + period) % period
  const returning = t >= half
  const v = returning ? t - half : t
  const rise = Math.min(v, Math.max(0, walk - v), ramp) / ramp
  let s
  if (v < ramp) s = (pace * v * rise) / 2
  else if (v <= walk - ramp) s = pace * (v - ramp * 0.5)
  else s = distance - (pace * (walk - v) * rise) / 2
  const d = start + (returning ? distance - s : s)
  const [x, z] = at(route, d)
  if (observer && (Math.abs(x - observer.x) > 204 || Math.abs(z - observer.z) > 204)) {
    // Never leave a stale interaction behind after a crossing.
    c.x = x
    c.z = z
    c.time = null
    return null
  }
  const [ax, az] = at(route, d - 1.55),
    [bx, bz] = at(route, d + 1.55)
  const theta = Math.atan2(bx - ax, bz - az)
  const side = Math.cos(theta),
    along = Math.sin(theta)
  const turn = Math.max(0, Math.min(1, (v - walk - halt * 0.4) / 2.35))
  const orientation = turn * turn * (3 - 2 * turn) + (returning ? 1 : 0)
  const stride = Math.cos(Math.PI * orientation)
  c.x = x - 0.81 * side + 0.6 * stride * along
  c.z = z + 0.81 * along + 0.6 * stride * side
  c.y = W.groundAt(c.x, c.z)
  c.yaw = theta + Math.PI * orientation
  c.heading = stride >= 0 ? c.to : c.from
  c.time = time
  c.speed = rise * pace
  c.metres = (returning ? distance : 0) + s
  const animal = c.pack
  animal.x = x + 0.82 * side - 0.22 * stride * along
  animal.z = z - 0.82 * along - 0.22 * stride * side
  animal.y = W.groundAt(animal.x, animal.z)
  animal.yaw = theta - Math.PI * orientation
  return c
}
