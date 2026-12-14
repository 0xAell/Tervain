// The runner's body: walking, running, swimming, jumping, piers and bridges, and riding ships and barges.
import { vesselPose } from './routes.js'
import { clamp } from './noise.js'

export const DECK = { sea: { hw: 3.1, hd: 14.6 }, sky: { hw: 2.2, hd: 7.6 } }
const RADIUS = 0.42
const TAU = Math.PI * 2
const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI

export class Controller {
  constructor(world, game) {
    this.world = world
    this.game = game
    this.vy = 0
    this.grounded = true
    this.swimming = false
    this.speed = 0
    this.moving = false
    this.sprinting = false
    this.vessel = null
    this.pose = {}
    this._r = {}
    this.locked = false
  }

  // Poses of every vessel now; the view draws them, the controller rides them.
  vesselPoses(t) {
    const out = []
    for (const r of this.world.routes)
      for (const ship of r.ships) out.push(vesselPose(r, t, {}, ship.k))
    return out
  }

  update(dt, input, fwd, poses) {
    const g = this.game
    const p = g.p
    const W = this.world
    // Desired direction from the camera's forward vector (x, z) and the keys.
    const rx = -fwd.z
    const rz = fwd.x
    let mx = fwd.x * input.y + rx * input.x
    let mz = fwd.z * input.y + rz * input.x
    const len = Math.hypot(mx, mz)
    if (len > 1) {
      mx /= len
      mz /= len
    }
    this.moving = len > 0.05 && !this.locked
    this.sprinting = this.moving && input.sprint && p.sp > 2 && !this.swimming
    const base = this.swimming ? 2.4 : input.walk ? 1.9 : this.sprinting ? 8.2 : 5.1
    const sp = this.moving ? base * Math.min(1, len) : 0
    this.speed = sp
    if (this.moving) {
      const want = Math.atan2(mx, mz)
      p.yaw += wrap(want - p.yaw) * Math.min(1, dt * 12)
    }
    if (input.face != null) p.yaw += wrap(input.face - p.yaw) * Math.min(1, dt * 16)

    if (g.s.onboard) return this.ride(dt, mx * sp, mz * sp, input, poses)

    let nx = p.x + mx * sp * dt
    let nz = p.z + mz * sp * dt
    const here = W.groundAt(p.x, p.z, p.y)
    let gy = W.groundAt(nx, nz, p.y)
    // Cliffs and walls: refuse a step that climbs too steeply.
    const climb = gy - here
    const run = Math.hypot(nx - p.x, nz - p.z) || 1e-6
    if (this.grounded && !this.swimming && climb > 0.65 && climb / run > 1.35) {
      nx = p.x
      nz = p.z
      gy = here
    }
    const r = W.resolve(nx, nz, RADIUS, this._r)
    nx = clamp(r.x, -15800, 15800)
    nz = clamp(r.z, -11800, 11800)
    gy = W.groundAt(nx, nz, p.y)
    const water = W.terrain.waterLevel(nx, nz)
    const surface = W.surfaceAt(nx, nz)
    const deep = gy < water - 1.3 && !(surface && surface.y >= p.y - 0.8)
    // Board a vessel by stepping onto its deck.
    for (const v of poses) {
      const route = v.route
      const deck = DECK[route.kind]
      const lx = (nx - v.x) * Math.cos(v.yaw) - (nz - v.z) * Math.sin(v.yaw)
      const lz = (nx - v.x) * Math.sin(v.yaw) + (nz - v.z) * Math.cos(v.yaw)
      if (Math.abs(lx) > deck.hw + 0.5 || Math.abs(lz) > deck.hd) continue
      if (Math.abs(p.y - v.y) > 1.9) continue
      if (route.requires && !g.s.flags[route.requires]) {
        g.emit('message', { text: `The ${route.ships[v.ship].name} sails only when the Charter carries six seals.` })
        nx = p.x
        nz = p.z
        break
      }
      g.s.onboard = { route: route.id, ship: v.ship, lx: clamp(lx, -deck.hw, deck.hw), lz, ly: 0, yaw: wrap(p.yaw - v.yaw) }
      g.emit('board', { route: route.id, ship: v.ship })
      return this.ride(0, 0, 0, input, poses)
    }
    p.x = nx
    p.z = nz
    if (deep) {
      this.swimming = true
      this.grounded = false
      this.vy = 0
      p.y += (water - 1.25 - p.y) * Math.min(1, dt * 6)
      p.sp = Math.max(0, p.sp - 3 * dt)
      if (p.sp <= 0) g.hurt(4 * dt, false)
      return
    }
    this.swimming = false
    if (input.jump && this.grounded) {
      this.vy = 6.2
      this.grounded = false
      g.emit('jump')
    }
    if (!this.grounded) {
      this.vy -= 22 * dt
      p.y += this.vy * dt
      if (p.y <= gy) {
        if (this.vy < -14) g.hurt(Math.round((-this.vy - 14) * 4), false)
        p.y = gy
        this.vy = 0
        this.grounded = true
        g.emit('land')
      }
    } else if (gy < p.y - 0.9) {
      this.grounded = false
      this.vy = 0
    } else p.y = gy
  }

  // On deck: walk in the vessel's own frame; step off onto the quay or stage while it is moored.
  ride(dt, vx, vz, input, poses) {
    const g = this.game
    const p = g.p
    const ob = g.s.onboard
    const route = this.world.routeById[ob.route]
    const v = poses.find((q) => q.route === route && q.ship === ob.ship) || vesselPose(route, g.s.t, {}, ob.ship)
    const deck = DECK[route.kind]
    const c = Math.cos(v.yaw)
    const s = Math.sin(v.yaw)
    // World velocity into deck frame.
    const lvx = vx * c - vz * s
    const lvz = vx * s + vz * c
    let lx = ob.lx + lvx * dt
    let lz = ob.lz + lvz * dt
    ob.yaw = wrap(p.yaw - v.yaw)
    this.swimming = false
    this.grounded = true
    this.vessel = v
    let leave = false
    if (v.phase === 'docked' && Math.abs(lx) > deck.hw) {
      // Only the side facing the quay is open.
      const wx = v.x + (Math.sign(lx) * (deck.hw + 1.6)) * c + lz * s
      const wz = v.z - (Math.sign(lx) * (deck.hw + 1.6)) * s + lz * c
      const surf = this.world.surfaceAt(wx, wz)
      if (surf && Math.abs(surf.y - v.y) < 1.6) leave = true
    }
    if (leave) {
      const wx = v.x + lx * c + lz * s
      const wz = v.z - lx * s + lz * c
      g.s.onboard = null
      this.vessel = null
      p.x = wx + Math.sign(lx) * 0.9 * c
      p.z = wz - Math.sign(lx) * 0.9 * s
      p.y = this.world.groundAt(p.x, p.z, v.y + 0.5)
      g.emit('disembark', { route: route.id, at: v.at })
      return
    }
    lx = clamp(lx, -deck.hw, deck.hw)
    lz = clamp(lz, -deck.hd, deck.hd)
    // Masts and the helm.
    for (const mz of route.kind === 'sea' ? [-5.5, 4.5] : []) {
      const d = Math.hypot(lx, lz - mz)
      if (d < 0.9) {
        lx = (lx / (d || 1)) * 0.9
        lz = mz + ((lz - mz) / (d || 1)) * 0.9
      }
    }
    ob.lx = lx
    ob.lz = lz
    p.x = v.x + lx * c + lz * s
    p.z = v.z - lx * s + lz * c
    p.y = v.y + (route.kind === 'sea' ? 0.05 : 0.02)
  }
}
