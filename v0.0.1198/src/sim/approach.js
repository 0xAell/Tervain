// Stage the last few metres in the real settlement. Travel between different
// speakers is a cut. The foreground always uses the normal runner and walls.
import { Game } from './game.js'
import { Controller } from './player.js'

export function arrivals(world, n) {
  const options = []
  for (let spoke = -24; spoke < 24; spoke++) {
    const turn = (spoke * Math.PI) / 24,
      yaw = (n.yaw || 0) + turn
    const sx = Math.sin(yaw),
      sz = Math.cos(yaw)
    let h = n.y,
      clear = 0
    for (let d = 1.25; d <= 16.3; d += 0.24) {
      const x = n.x + sx * d,
        z = n.z + sz * d
      const pos = world.resolve(x, z, 0.51)
      if (Math.hypot(pos.x - x, pos.z - z) > 0.005) break
      // Reject a passage below an overhead deck. A runner could walk there,
      // but the aerial mark and a camera would land on the higher surface.
      const y = world.groundAt(x, z)
      if (Math.abs(y - h) > 0.5 || y < world.terrain.waterLevel(x, z) - 0.025) break
      if (
        world.npcs.some(
          (m) =>
            m !== n &&
            !m.captain &&
            Math.abs(m.x - x) < 1.05 &&
            Math.abs(m.y - y) < 1.75 &&
            Math.hypot(m.x - x, m.z - z) < 1.05,
        )
      )
        break
      h = y
      clear = d
    }
    if (clear < 5.4) continue
    const distance = Math.min(12, Math.max(5, clear - 3.6))
    const x = n.x + sx * distance,
      z = n.z + sz * distance
    options.push({
      x,
      z,
      y: world.groundAt(x, z),
      yaw,
      distance,
      score: Math.min(15.6, clear) - 1.7 * Math.abs(turn),
    })
  }
  options.sort((a, b) => b.score - a.score)
  const chosen = []
  for (const gap of [0.74, 0.42, 0.25]) {
    for (const p of options) {
      if (
        chosen.every((q) => Math.cos(q.yaw - p.yaw) < Math.cos(gap) && Math.hypot(p.x - q.x, p.z - q.z) > 2)
      )
        chosen.push(p)
      if (chosen.length === 3) return chosen
    }
  }
  throw Error('Check the paths around ' + n.name + '.')
}

const tick = 1 / 60
export class Approach {
  constructor(world, actor, start) {
    this.world = world
    this.actor = actor
    this.start = start
    this.forward = { x: -Math.sin(start.yaw), z: -Math.cos(start.yaw) }
    this.reset()
  }

  reset() {
    this.game = new Game(this.world)
    this.body = new Controller(this.world, this.game)
    const { x, y, z, yaw } = this.start
    Object.assign(this.game.p, { x, y, z, yaw: yaw + Math.PI })
    this.elapsed = 0
    this.ticks = 0
  }

  get distance() {
    const p = this.game.p
    return Math.hypot(this.actor.x - p.x, this.actor.z - p.z)
  }
  get ready() {
    return this.distance <= 2.05 && this.body.grounded && Math.abs(this.actor.y - this.game.p.y) < 1.55
  }

  advance(dt, input) {
    this.elapsed += Math.max(0, Math.min(0.1, dt))
    while (this.elapsed + 1e-9 >= tick && !this.ready) {
      this.elapsed -= tick
      const p = this.game.p
      const f = this.forward,
        dx = p.x - this.start.x,
        dz = p.z - this.start.z
      const side = dz * f.x - dx * f.z,
        along = dx * f.x + dz * f.z
      let direction = f,
        keys
      if (input.assist) {
        // Return to the marked lane before continuing around the buildings.
        const target =
          Math.abs(side) > 0.38
            ? Math.max(0, Math.min(this.start.distance, along + 0.12))
            : this.start.distance
        const x = f.x * target - dx,
          z = f.z * target - dz,
          len = Math.hypot(x, z) || 1
        direction = { x: x / len, z: z / len }
        keys = { x: 0, y: 1 }
      } else {
        // A rehearsal occupies a small stage. Stop at its edges so the
        // walker stays inside the fixed view and can always turn back.
        const x = input.x || 0,
          y = input.y || 0
        keys = {
          x: side * Math.sign(x) > 2.12 ? 0 : x,
          y: (along < -0.96 && y < 0) || (along > this.start.distance + 0.35 && y > 0) ? 0 : y,
        }
      }
      this.body.update(tick, keys, direction, [])
      this.ticks++
    }
    if (this.ready) {
      this.body.speed = 0
      this.body.moving = false
      this.elapsed = 0
    }
  }
}
