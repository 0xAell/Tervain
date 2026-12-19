// The runner's body: walking, running, swimming, jumping, piers and bridges, and riding ships and barges.
import { vesselPose } from './routes.js'
import { rail, ropeAt } from './quay.js'
import { onSurface } from './settlements.js'
import { dockFor } from './itinerary.js'
import { clamp } from './noise.js'

import { DECK, heightOn, standingWidth } from './deck.js'
export { DECK }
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
    for (const r of this.world.routes) for (const ship of r.ships) out.push(vesselPose(r, t, {}, ship.k))
    return out
  }

  // An assisted step between adjoining surfaces, with the same timetable,
  // quest lock and real moving deck as walking over the gangway.
  cross(landing) {
    const g = this.game,
      p = g.p,
      ob = g.s.onboard
    const r = landing.route
    if (p.hp <= 0 || this.swimming || !this.world.network.landings.includes(landing)) return false
    if (ob) {
      if (ob.route !== r.id) return false
      const v = vesselPose(r, g.s.t, {}, ob.ship)
      if (!v.at || dockFor(this.world, r.id, v.at) !== landing) return false
      g.s.onboard = null
      this.vessel = null
      Object.assign(p, {
        x: landing.x,
        y: landing.y,
        z: landing.z,
        yaw: Math.atan2(landing.x - v.x, landing.z - v.z),
      })
      g.emit('disembark', { route: r.id, at: v.at })
    } else {
      if (
        Math.hypot(p.x - landing.x, p.z - landing.z) > 4.6 ||
        Math.abs(p.y - landing.y) > 1.8 ||
        (r.requires && !g.s.flags[r.requires])
      )
        return false
      const v = r.ships.map((s) => vesselPose(r, g.s.t, {}, s.k)).find((v) => v.at === landing.from)
      if (!v) return false
      g.s.onboard = { route: r.id, ship: v.ship, lx: -0.85, lz: 1.15, ly: 0, yaw: 0 }
      p.yaw = v.yaw
      this.ride(0, 0, 0, {}, [v])
      g.emit('board', { route: r.id, ship: v.ship })
    }
    this.grounded = true
    this.vy = 0
    return true
  }

  climbLine() {
    const g=this.game
    if(!this.swimming||g.s.onboard||g.p.hp<=0)return false
    const grip=ropeAt(this.world,g.p)
    if(!grip)return false
    Object.assign(g.p,grip.land)
    g.p.yaw=Math.atan2(grip.land.x-grip.x,grip.land.z-grip.z)
    this.swimming=false
    this.grounded=true
    this.vy=0
    return true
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
    // Named residents stand at the same anchors used by arrivals. A
    // restored position can be exactly coincident. Start on the street
    // side and try the other side if it would put us over water or a wall.
    const room = 0.86
    for (const person of W.npcs) {
      if (
        person.captain ||
        Math.abs(person.x - nx) >= room ||
        Math.abs(person.z - nz) >= room ||
        Math.abs(person.y - p.y) > 1.6
      )
        continue
      const dx = nx - person.x,
        dz = nz - person.z
      const distance = Math.hypot(dx, dz)
      if (distance >= room) continue
      const toward = distance > 0.012 ? Math.atan2(dx, dz) : person.yaw || 0
      // A small deflection lets straight-line input slide around a stationary
      // person instead of leaving the runner jogging against them.
      const direct = wrap(toward - Math.atan2(-mx, -mz))
      const slide = this.moving && Math.abs(direct) < 0.16 ? (direct < 0 ? -1 : 1) * dt * 0.88 : 0
      for (const turn of [0, 0.4, -0.4, 0.85, -0.85, 1.5, -1.5, 2.32, -2.32, Math.PI]) {
        const a = toward + slide + turn
        const free = W.resolve(person.x + Math.sin(a) * room, person.z + Math.cos(a) * room, RADIUS, this._r)
        if (Math.hypot(free.x - person.x, free.z - person.z) < 0.81) continue
        const height = W.groundAt(free.x, free.z, p.y)
        if (Math.abs(height - here) > 0.84 || height < W.terrain.waterLevel(free.x, free.z)) continue
        nx = free.x
        nz = free.z
        break
      }
    }
    const r = W.resolve(nx, nz, RADIUS, this._r)
    if (this.grounded && !this.swimming && !input.jump) rail(W,p,r,poses)
    nx = clamp(r.x, -15800, 15800)
    nz = clamp(r.z, -11800, 11800)
    gy = W.groundAt(nx, nz, p.y)
    const water = W.terrain.waterLevel(nx, nz)
    // groundAt already includes any deck within a step. A high deck
    // overhead must not turn water into dry ground for a swimmer.
    const deep = gy < water - 1.3
    // Board a vessel by stepping onto its deck.
    for (const v of poses) {
      const route = v.route
      const deck = DECK[route.kind]
      const lx = (nx - v.x) * Math.cos(v.yaw) - (nz - v.z) * Math.sin(v.yaw)
      const lz = (nx - v.x) * Math.sin(v.yaw) + (nz - v.z) * Math.cos(v.yaw)
      if (
        v.phase !== 'docked' ||
        Math.abs(lx) > standingWidth(deck, lz) + 0.5 ||
        lz > deck.hd ||
        lz < deck.cabin
      )
        continue
      if (Math.abs(p.y - v.y) > 1.9) continue
      // A moored barge can overhang a path. Only the open gangway
      // transfers a walker onto the vessel, never its stern or bow.
      const plank = dockFor(W, route.id, v.at)?.gangway
      if (!plank || !onSurface(plank, nx, nz, 0.28)) continue
      if (route.requires && !g.s.flags[route.requires]) {
        if (this.lastRefusal == null || g.s.t - this.lastRefusal > 4) {
          g.emit('message', {
            text: 'Bring all six seals to Iselde Varr at Wellcross Keep. She must release the Concord.',
          })
          this.lastRefusal = g.s.t
        }
        nx = p.x
        nz = p.z
        break
      }
      g.s.onboard = {
        route: route.id,
        ship: v.ship,
        lx: clamp(lx, -deck.hw, deck.hw),
        lz,
        ly: 0,
        yaw: wrap(p.yaw - v.yaw),
      }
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
    const v =
      poses.find((q) => q.route === route && q.ship === ob.ship) || vesselPose(route, g.s.t, {}, ob.ship)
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
    if (v.phase === 'docked' && Math.abs(lx) > deck.hw && Math.abs(lz) < 3.15) {
      // Only the side facing the quay is open.
      const wx = v.x + Math.sign(lx) * (deck.hw + 1.6) * c + lz * s
      const wz = v.z - Math.sign(lx) * (deck.hw + 1.6) * s + lz * c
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
    lz = clamp(lz, deck.cabin + 0.33, deck.hd)
    const span = standingWidth(deck, lz)
    lx = clamp(lx, -span, span)
    // Masts and the helm.
    for (const mz of route.kind === 'sea' ? [-5.5, 4.5] : []) {
      const d = Math.hypot(lx, lz - mz)
      if (d < 0.9) {
        lx = d === 0 ? 0.9 : (lx / d) * 0.9
        lz = mz + ((lz - mz) / (d || 1)) * 0.9
      }
    }
    ob.lx = lx
    ob.lz = lz
    p.x = v.x + lx * c + lz * s
    p.z = v.z - lx * s + lz * c
    p.y = heightOn(v, lx, lz)
  }
}
