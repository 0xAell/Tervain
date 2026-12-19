// Wildlife: creatures wake when the runner comes near their grounds, defend them, and come back after a while.
import { CREATURE_RESPAWN } from './game.js'

const WAKE = 280
const SLEEP = 360

export class Bestiary {
  constructor(world, game) {
    this.world = world
    this.game = game
    this.live = new Map()
    this.awake = new Set()
    this.timer = 0
    this.held = false
    this.guardWindow = 0
    this.recover = 0
  }

  list() {
    return this.live.values()
  }

  update(dt, ctl) {
    const g = this.game
    const p = g.p
    const W = this.world
    this.timer -= dt
    if (this.timer <= 0) {
      this.timer = 0.5
      for (const z of W.zones) {
        const d = Math.hypot(z.x - p.x, z.z - p.z)
        if (d < WAKE + z.radius && !this.awake.has(z.id)) {
          this.awake.add(z.id)
          z.spawns.forEach(([x, zz], i) => {
            const key = `${z.id}:${i}`
            const killed = g.s.kills[key]
            if (killed != null && g.s.t - killed < CREATURE_RESPAWN) return
            const type = W.creatureTypes[z.type]
            const y = W.terrain.height(x, zz)
            this.live.set(key, {
              key,
              zone: z,
              type: z.type,
              def: type,
              x,
              z: zz,
              y,
              yaw: Math.random() * 6.28,
              hp: type.hp,
              state: 'idle',
              t: Math.random() * 3,
              cd: 0,
              wind: 0,
              home: [x, zz],
              speed: 0,
              hurt: 0,
              fly: type.flying ? 6 : 0,
              dead: 0,
            })
          })
        } else if (d > SLEEP + z.radius && this.awake.has(z.id)) {
          this.awake.delete(z.id)
          for (const [k, c] of this.live) if (c.zone === z) this.live.delete(k)
        }
      }
    }
    const aboard = !!g.s.onboard
    const guarded = !!ctl.blocking && p.hp > 0 && !aboard
    this.guardWindow = Math.max(0, this.guardWindow - dt)
    this.recover = Math.max(0, this.recover - dt)
    if (guarded && !this.held && !this.recover && p.sp >= 5) {
      this.guardWindow = 0.19
      this.recover = 0.47
    }
    if (!guarded) this.guardWindow = 0
    this.held = guarded
    for (const [k, c] of this.live) {
      c.hurt = Math.max(0, c.hurt - dt)
      if (c.state === 'dead') {
        c.dead += dt
        if (c.dead > 9) this.live.delete(k)
        continue
      }
      const dx = p.x - c.x
      const dz = p.z - c.z
      const dist = Math.hypot(dx, dz)
      const fromHome = Math.hypot(c.x - c.home[0], c.z - c.home[1])
      const def = c.def
      const reach = 1.7 + def.scale * 0.6
      c.t -= dt
      c.cd = Math.max(0, c.cd - dt)
      const alert =
        !aboard && p.hp > 0 && (dist < (c.hp < def.hp ? 30 : 17) || (c.state === 'chase' && dist < 40))
      c.open = Math.max(0, (c.open || 0) - dt)
      if (aboard || p.hp <= 0) c.wind = c.open = 0
      if (c.open > 0) {
        c.speed = 0
        c.state = 'attack'
      } else if (c.wind > 0) {
        // The animal commits to the direction of its first step. Continue
        // timing even if the runner dodges, so a missed blow costs time.
        c.state = 'attack'
        c.speed = 0
        c.wind = Math.max(0, c.wind - dt)
        if (!c.wind) {
          c.cd = 1.25 + Math.random() * 0.4
          const line = Math.atan2(dx, dz)
          if (dist < reach + 0.43 && Math.cos(line - c.yaw) > 0.5 && Math.abs(p.y - c.y) < 3.5) {
            const blocking = guarded && p.sp > 0 && Math.cos(p.yaw - line - Math.PI) > 0.3
            if (blocking && this.guardWindow > 0 && p.sp >= 5) {
              p.sp -= 5
              this.guardWindow = 0
              c.open = 0.97
              c.hurt = 0.26
              g.emit('parry', { name: def.name, x: c.x, y: c.y, z: c.z })
            } else g.hurt(def.damage, blocking)
          }
        }
      } else if (c.state === 'return') {
        if (fromHome < 3) c.state = 'idle'
        else this.move(c, c.home[0] - c.x, c.home[1] - c.z, def.speed * 0.8, dt)
        c.hp = Math.min(def.hp, c.hp + 10 * dt)
      } else if (alert && fromHome < 55) {
        c.state = dist < reach ? 'attack' : 'chase'
        if (c.state === 'chase') this.move(c, dx, dz, def.speed, dt)
        else {
          c.yaw = Math.atan2(dx, dz)
          c.speed = 0
          if (c.cd <= 0) c.wind = 0.42
        }
      } else if (fromHome > 55 || (c.state === 'chase' && !alert)) {
        c.state = 'return'
      } else {
        c.state = 'idle'
        if (c.t <= 0) {
          c.t = 3 + Math.random() * 5
          const a = Math.random() * 6.28
          const r = Math.random() * Math.min(18, c.zone.radius * 0.5)
          c.goal = [c.home[0] + Math.cos(a) * r, c.home[1] + Math.sin(a) * r]
        }
        if (c.goal) {
          const gx = c.goal[0] - c.x
          const gz = c.goal[1] - c.z
          if (Math.hypot(gx, gz) > 1) this.move(c, gx, gz, def.speed * 0.3, dt)
          else c.speed = 0
        }
      }
      const ground = this.world.terrain.height(c.x, c.z)
      if (def.flying) {
        const want =
          c.state === 'attack' ? 1.4 : c.state === 'chase' ? 3.5 : 7 + Math.sin(g.s.t + c.home[0]) * 2
        c.fly += (want - c.fly) * Math.min(1, dt * 2.5)
        c.y = ground + c.fly
      } else c.y = ground
    }
  }

  move(c, dx, dz, speed, dt) {
    const d = Math.hypot(dx, dz) || 1
    const nx = c.x + (dx / d) * speed * dt
    const nz = c.z + (dz / d) * speed * dt
    const s = this.world.terrain.sample(nx, nz)
    if (!c.def.flying && s.h < s.water - 0.6) {
      c.speed = 0
      return
    }
    const r = this.world.resolve(nx, nz, 0.6 * c.def.scale, {})
    c.x = r.x
    c.z = r.z
    c.yaw = Math.atan2(dx, dz)
    c.speed = speed
  }

  // The runner swings: hit whatever is in front and in reach.
  strike(dmg, range = 2.9, arc = 0.5) {
    const g = this.game
    const p = g.p
    const hits = []
    for (const c of this.live.values()) {
      if (c.state === 'dead') continue
      const dx = c.x - p.x
      const dz = c.z - p.z
      const d = Math.hypot(dx, dz)
      if (d > range + c.def.scale * 0.5) continue
      if (Math.abs(c.y - p.y) > 3) continue
      const facing = Math.cos(Math.atan2(dx, dz) - p.yaw)
      if (facing < arc) continue
      const counter = c.open > 0
      c.open = 0
      const crit = counter || Math.random() < p.attrs.dex * 0.004
      const n = Math.round(dmg * (crit ? 1.7 : 1) * (0.9 + Math.random() * 0.2))
      c.hp -= n
      c.hurt = 0.3
      if (!c.wind) c.state = 'chase'
      c.x += (dx / (d || 1)) * 0.5
      c.z += (dz / (d || 1)) * 0.5
      hits.push({ c, n, crit, counter })
      if (c.hp <= 0) {
        c.state = 'dead'
        c.dead = 0
        g.kill(c.type, c.zone.realm, c.key)
      }
    }
    return hits
  }

  inCombat() {
    for (const c of this.live.values()) if (c.state === 'chase' || c.state === 'attack') return true
    return false
  }
}
