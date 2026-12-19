// Ships and sky-barges on fixed timetables. Every vessel's pose is a pure function of world time, so the deck you
// stand on, the marker on the chart and the countdown on the quay board always agree.
import { spline, pathLength, smoothstep, lerp, clamp, stringSeed } from './noise.js'

const TAU = Math.PI * 2
const wrapAngle = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI
const angleLerp = (a, b, t) => a + wrapAngle(b - a) * t

// Resample a polyline into an arc-length table for constant-speed travel.
function table(points) {
  const pts = points
  const cum = [0]
  for (let i = 1; i < pts.length; i++)
    cum.push(cum[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])))
  return { pts, cum, length: cum[cum.length - 1] }
}

function at(tab, s, out) {
  const { pts, cum } = tab
  s = clamp(s, 0, tab.length)
  let lo = 0
  let hi = cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= s) lo = mid
    else hi = mid
  }
  const seg = cum[hi] - cum[lo] || 1
  const t = (s - cum[lo]) / seg
  const a = pts[lo]
  const b = pts[hi]
  out.x = lerp(a[0], b[0], t)
  if (a.length === 3) {
    out.y = lerp(a[1], b[1], t)
    out.z = lerp(a[2], b[2], t)
  } else out.z = lerp(a[1], b[1], t)
  const dx = b[0] - a[0]
  const dz = (a.length === 3 ? b[2] - a[2] : b[1] - a[1]) || 1e-9
  out.yaw = Math.atan2(dx, dz)
  // +Z points forward. A negative pitch lifts the bow in Three's YXZ basis.
  if (a.length === 3) out.pitch = -Math.atan2(b[1] - a[1], Math.hypot(dx, dz) || 1)
  return out
}

// Trapezoid speed: accelerate over `up` metres, cruise, brake over `down`. Returns distance after time t.
function profile(length, v, up, down) {
  up = Math.min(up, length * 0.4)
  down = Math.min(down, length * 0.5)
  const tUp = (2 * up) / v
  const tDown = (2 * down) / v
  const tCruise = (length - up - down) / v
  const T = tUp + tCruise + tDown
  return {
    T,
    s(t) {
      if (t <= 0) return 0
      if (t >= T) return length
      if (t < tUp) return 0.5 * (v / tUp) * t * t
      if (t < tUp + tCruise) return up + v * (t - tUp)
      const r = T - t
      return length - 0.5 * (v / tDown) * r * r
    },
    v(t) {
      if (t <= 0 || t >= T) return 0
      if (t < tUp) return (v * t) / tUp
      if (t < tUp + tCruise) return v
      return (v * (T - t)) / tDown
    },
  }
}

// Push a sea lane round any land between two points.
function clearLane(terrain, a, b, depth = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  let worst = -Infinity
  let wi = 0
  const n = Math.ceil(len / 35)
  for (let i = 1; i < n; i++) {
    const t = i / n
    const x = lerp(a[0], b[0], t)
    const z = lerp(a[1], b[1], t)
    let h = terrain.raw(x, z)
    const nx = -(b[1] - a[1]) / len
    const nz = (b[0] - a[0]) / len
    h = Math.max(h, terrain.raw(x + nx * 40, z + nz * 40), terrain.raw(x - nx * 40, z - nz * 40))
    if (h > worst) {
      worst = h
      wi = t
    }
  }
  if (worst < -9 || depth > 6) return [a, b]
  const mx = lerp(a[0], b[0], wi)
  const mz = lerp(a[1], b[1], wi)
  const nx = -(b[1] - a[1]) / len
  const nz = (b[0] - a[0]) / len
  for (let k = 1; k <= 24; k++) {
    for (const side of [1, -1]) {
      const off = k * 260 * side
      const c = [mx + nx * off, mz + nz * off]
      let ok = true
      for (let j = 0; j <= 8 && ok; j++) {
        const r = j * 30
        for (let q = 0; q < 8 && ok; q++)
          if (terrain.raw(c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r) > -9) ok = false
      }
      if (ok) {
        const left = clearLane(terrain, a, c, depth + 1)
        const right = clearLane(terrain, c, b, depth + 1)
        return [...left.slice(0, -1), ...right]
      }
    }
  }
  return [a, b]
}

export function buildRoutes(world) {
  const { terrain, data } = world
  const sides = {}
  const routes = []
  for (const r of data.routes) {
    const A = terrain.townById[r.from]
    const B = terrain.townById[r.to]
    const seed = stringSeed(r.id)
    const route = { ...r, A, B, offset: (seed % 997) * 1.7, legs: [] }
    if (r.kind === 'sea') {
      const side = (t) => {
        sides[t.id] = (sides[t.id] || 0) + 1
        return sides[t.id] === 1 ? 1 : -1
      }
      route.sideA = side(A)
      route.sideB = side(B)
      const berth = (T, s) => ({ ...T.dock.berth(s), yaw: T.dock.yaw, dir: T.dock.dir, rev: s > 0 ? 130 : 185 })
      route.berthA = berth(A, route.sideA)
      route.berthB = berth(B, route.sideB)
      route.legs = [
        seaLeg(terrain, route.berthA, route.berthB, r.speed),
        seaLeg(terrain, route.berthB, route.berthA, r.speed),
      ]
      route.deck = 2.35
    } else {
      const sa = A.stages.find((s) => s.route === r.id)
      const sb = B.stages.find((s) => s.route === r.id)
      route.berthA = sa.berth
      route.berthB = sb.berth
      route.legs = [
        skyLeg(terrain, sa.berth, sb.berth, r.speed, 1),
        skyLeg(terrain, sb.berth, sa.berth, r.speed, -1),
      ]
    }
    const [l0, l1] = route.legs
    route.cycle = r.dwell + l0.T + r.dwell + l1.T
    route.ships = r.vessels.map((name, k) => ({
      name,
      captain: r.captains[k],
      k,
      shift: (k * route.cycle) / r.vessels.length,
    }))
    route.vessel = r.vessels[0]
    route.captain = r.captains[0]
    routes.push(route)
  }
  return routes
}

function seaLeg(terrain, from, to, speed) {
  const out0 = [from.x + from.dir[0] * from.rev, from.z + from.dir[1] * from.rev]
  const lead = [out0[0] + from.dir[0] * 480, out0[1] + from.dir[1] * 480]
  const far = [to.x + to.dir[0] * (to.rev + 560), to.z + to.dir[1] * (to.rev + 560)]
  const near = [to.x + to.dir[0] * 190, to.z + to.dir[1] * 190]
  const lane = clearLane(terrain, lead, far)
  let pts = spline([out0, ...lane, near, [to.x, to.z]], 10)
  pts = keepRight(pts, 70)
  pts = relax(terrain, pts)
  const tab = table(pts)
  const prof = profile(tab.length, speed, 240, 380)
  const tRev = 34
  const tTurn = 16
  const turnTo = Math.atan2(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1])
  return { kind: 'sea', from, to, tab, prof, tRev, tTurn, turnTo, out0, T: tRev + tTurn + prof.T }
}

// Ships keep to the right of their lane, so the outbound and return crossings pass each other.
function keepRight(pts, off) {
  const tab = table(pts)
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 3)]
    const b = pts[Math.min(pts.length - 1, i + 3)]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len = Math.hypot(dx, dz) || 1
    const edge = Math.min(tab.cum[i], tab.length - tab.cum[i])
    const w = smoothstep(250, 900, edge) * off
    return [p[0] - (dz / len) * w, p[1] + (dx / len) * w]
  })
}

// Nudge any point that has drifted over shallows out into deep water, then smooth.
function relax(terrain, pts) {
  const n = pts.length
  for (let pass = 0; pass < 10; pass++) {
    let moved = false
    for (let i = 3; i < n - 24; i++) {
      const [x, z] = pts[i]
      let h = -Infinity
      for (const [ox, oz] of [
        [0, 0],
        [12, 0],
        [-12, 0],
        [0, 12],
        [0, -12],
      ])
        h = Math.max(h, terrain.raw(x + ox, z + oz))
      if (h < -5) continue
      const e = 25
      const gx = terrain.raw(x + e, z) - terrain.raw(x - e, z)
      const gz = terrain.raw(x, z + e) - terrain.raw(x, z - e)
      const g = Math.hypot(gx, gz) || 1
      const step = Math.min(70, (h + 9) * 4 + 10)
      pts[i] = [x - (gx / g) * step, z - (gz / g) * step]
      moved = true
    }
    if (!moved) break
    for (let k = 0; k < 2; k++) {
      const copy = pts.map((p) => [...p])
      for (let i = 3; i < n - 24; i++)
        pts[i] = [
          (copy[i - 1][0] + copy[i][0] * 2 + copy[i + 1][0]) / 4,
          (copy[i - 1][1] + copy[i][1] * 2 + copy[i + 1][1]) / 4,
        ]
    }
  }
  return pts
}

function skyLeg(terrain, from, to, speed, bend) {
  const lift = 34
  const dx = to.x - from.x
  const dz = to.z - from.z
  const len = Math.hypot(dx, dz)
  const nx = -dz / len
  const nz = dx / len
  const off = 420 * bend
  const ctrl = [
    [from.x, from.z],
    [from.x + dx * 0.25 + nx * off * 0.7, from.z + dz * 0.25 + nz * off * 0.7],
    [from.x + dx * 0.5 + nx * off, from.z + dz * 0.5 + nz * off],
    [from.x + dx * 0.75 + nx * off * 0.7, from.z + dz * 0.75 + nz * off * 0.7],
    [to.x, to.z],
  ]
  const flat = spline(ctrl, 25)
  const ftab = table(flat)
  let top = 0
  for (const [x, z] of flat) top = Math.max(top, terrain.height(x, z))
  const cruise = Math.max(top + 150, 260)
  const y0 = from.y + lift
  const y1 = to.y + lift
  const climb = Math.min(1100, ftab.length * 0.3)
  const pts = flat.map(([x, z], i) => {
    const s = ftab.cum[i]
    const k = Math.min(smoothstep(0, climb, s), smoothstep(ftab.length, ftab.length - climb, s))
    let y = lerp(s < ftab.length / 2 ? y0 : y1, cruise, k)
    const edge = Math.min(s, ftab.length - s)
    if (edge > 120) y = Math.max(y, terrain.height(x, z) + Math.min(70, edge * 0.25))
    return [x, y, z]
  })
  const tab = table(pts)
  const prof = profile(tab.length, speed, 380, 520)
  const tLift = 13
  const tTurn = 9
  const turnTo = Math.atan2(pts[3][0] - pts[0][0], pts[3][2] - pts[0][2])
  return { kind: 'sky', from, to, tab, prof, tLift, tTurn, turnTo, lift, T: tLift + tTurn + prof.T + tLift }
}

// Pose of a route's vessel at world time t (seconds).
export function vesselPose(route, t, out = {}, k = 0) {
  const c = route.cycle
  t += route.ships ? route.ships[k].shift : 0
  out.ship = k
  let tau = (((t + route.offset) % c) + c) % c
  const d = route.dwell
  const [l0, l1] = route.legs
  out.route = route
  out.speed = 0
  out.pitch = 0
  out.roll = 0
  const dock = (berth, town, next) => {
    out.x = berth.x
    out.z = berth.z
    out.y = route.kind === 'sea' ? route.deck : berth.y
    out.yaw = route.kind === 'sea' ? berth.yaw : (berth.yawIn ?? berth.yaw)
    out.phase = 'docked'
    out.at = town.id
    out.departsIn = next
  }
  out.at = null
  out.departsIn = 0
  if (tau < d) {
    dock(route.berthA, route.A, d - tau)
    out.leg = 0
    if (route.kind === 'sky') out.yaw = arrivalYaw(l1)
  } else if ((tau -= d) < l0.T) {
    legPose(l0, tau, out)
    out.leg = 0
  } else if ((tau -= l0.T) < d) {
    dock(route.berthB, route.B, d - tau)
    out.leg = 1
    if (route.kind === 'sky') out.yaw = arrivalYaw(l0)
  } else {
    tau -= d
    legPose(l1, tau, out)
    out.leg = 1
  }
  if (route.kind === 'sea') {
    out.roll = Math.sin(t * 0.9 + route.offset) * (out.phase === 'docked' ? 0.012 : 0.03)
    out.pitch = Math.sin(t * 0.63 + route.offset * 2) * (out.phase === 'docked' ? 0.008 : 0.02)
    out.y = route.deck + Math.sin(t * 1.1 + route.offset) * (out.phase === 'docked' ? 0.06 : 0.18)
  } else {
    out.roll = Math.sin(t * 0.5 + route.offset) * 0.015
    out.y += Math.sin(t * 0.8 + route.offset) * 0.12
  }
  return out
}

function arrivalYaw(leg) {
  const p = leg.tab.pts
  const n = p.length
  const a = p[Math.max(0, n - 4)]
  const b = p[n - 1]
  return Math.atan2(b[0] - a[0], b[a.length === 3 ? 2 : 1] - a[a.length === 3 ? 2 : 1])
}

const scratch = {}
function legPose(leg, tau, out) {
  out.at = null
  if (leg.kind === 'sea') {
    const f = leg.from
    if (tau < leg.tRev) {
      const k = smoothstep(0, 1, tau / leg.tRev)
      out.x = f.x + f.dir[0] * f.rev * k
      out.z = f.z + f.dir[1] * f.rev * k
      out.yaw = f.yaw
      out.phase = 'leaving'
      out.speed = 3
      return out
    }
    tau -= leg.tRev
    if (tau < leg.tTurn) {
      out.x = leg.out0[0]
      out.z = leg.out0[1]
      out.yaw = angleLerp(f.yaw, leg.turnTo, smoothstep(0, 1, tau / leg.tTurn))
      out.phase = 'leaving'
      return out
    }
    tau -= leg.tTurn
    at(leg.tab, leg.prof.s(tau), out)
    out.speed = leg.prof.v(tau)
    out.phase = leg.prof.T - tau < 40 ? 'arriving' : 'underway'
    out.eta = leg.prof.T - tau
    return out
  }
  const f = leg.from
  if (tau < leg.tLift) {
    out.x = f.x
    out.z = f.z
    out.y = f.y + leg.lift * smoothstep(0, 1, tau / leg.tLift)
    out.yaw = f.yawIn ?? f.yaw
    out.phase = 'leaving'
    out.eta = leg.T - tau
    return out
  }
  tau -= leg.tLift
  if (tau < leg.tTurn) {
    out.x = f.x
    out.z = f.z
    out.y = f.y + leg.lift
    out.yaw = angleLerp(f.yawIn ?? f.yaw, leg.turnTo, smoothstep(0, 1, tau / leg.tTurn))
    out.phase = 'leaving'
    out.eta = leg.T - leg.tLift - tau
    return out
  }
  tau -= leg.tTurn
  if (tau < leg.prof.T) {
    at(leg.tab, leg.prof.s(tau), out)
    out.speed = leg.prof.v(tau)
    out.phase = 'underway'
    out.eta = leg.prof.T - tau + leg.tLift
    return out
  }
  tau -= leg.prof.T
  const t = leg.to
  at(leg.tab, leg.tab.length, scratch)
  out.x = t.x
  out.z = t.z
  out.y = t.y + leg.lift * (1 - smoothstep(0, 1, tau / leg.tLift))
  out.yaw = scratch.yaw
  out.phase = 'arriving'
  out.eta = leg.tLift - tau
  return out
}

// Next departure from a town on a route, in seconds from t, and whether the vessel is at the quay now.
export function nextDeparture(route, townId, t) {
  let best = null
  for (const ship of route.ships) {
    const pose = vesselPose(route, t, {}, ship.k)
    let res
    if (pose.phase === 'docked' && pose.at === townId) res = { in: pose.departsIn, docked: true, ship: ship.k }
    else {
      const c = route.cycle
      const tau = (((t + ship.shift + route.offset) % c) + c) % c
      const target = townId === route.A.id ? route.dwell : route.dwell + route.legs[0].T + route.dwell
      let wait = target - tau
      if (wait < 0) wait += c
      res = { in: wait, docked: false, arrivesIn: Math.max(0, wait - route.dwell), ship: ship.k }
    }
    if (!best || res.in < best.in) best = res
  }
  return best
}

export function fmtTime(s) {
  s = Math.max(0, Math.round(s))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
