import { locate } from '../sim/caravan.js'
import { Figure } from './figures.js'
import { Bellhart } from './bellhart.js'

const jobs = {
  rillmarch: 'merchant',
  saltreach: 'hunter',
  ember: 'worker',
  skyreach: 'skycrew',
  sunmere: 'monk',
  lanternfen: 'warden',
}
const hair = ['#30251b', '#b7612b', '#ddccad', '#70361d', '#1b1b1b']
function outfit(c) {
  return {
    outfit: jobs[c.realm],
    seed: c.seed,
    hair: hair[c.seed % hair.length],
    build: c.seed % 4 === 0 ? 'tall' : 'plain',
  }
}

export class Caravans {
  constructor(W, scene) {
    this.world = W
    this.scene = scene
    this.views = new Map()
  }
  update(g, ui, dt, sound, obscures) {
    const p = g.p
    for (const route of this.world.mailRoutes) {
      const c = route.courier
      const seen = locate(this.world, route, g.s.t, p)
      if (g.s.post.focus === c.id && g.s.waypoint) {
        g.s.waypoint.x = c.x
        g.s.waypoint.z = c.z
      }
      let v = this.views.get(c.id)
      const distance = seen ? Math.hypot(c.x - p.x, c.z - p.z) : Infinity
      if (distance > 165) {
        if (v) {
          v.person.root.visible = v.deer.root.visible = false
          v.last = null
        }
        continue
      }
      const talking = ui.talk?.npc?.id === c.id
      if (!v) {
        v = { person: new Figure(outfit(c)), deer: new Bellhart(c.realm, c.seed), last: null }
        v.person.root.name = c.name
        v.deer.root.name = c.hart
        this.scene.add(v.person.root, v.deer.root)
        this.views.set(c.id, v)
      }
      const { person, deer } = v
      const speed = v.last != null && c.time > v.last && c.time - v.last < 0.35 ? c.speed : 0
      const a = c.pack
      const yaw = talking ? a.yaw + (c.heading === c.to ? 0.375 : -0.375) : c.yaw
      const delta = yaw - person.root.rotation.y
      person.root.rotation.y =
        v.last === null || talking
          ? yaw
          : person.root.rotation.y + Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 11)
      person.root.position.set(c.x, c.y, c.z)
      person.root.visible = talking || !obscures(c.x, c.y, c.z)
      person.animate(dt, speed, { talk: talking })
      deer.root.position.set(a.x, a.y, a.z)
      deer.root.rotation.y = a.yaw
      deer.root.visible = talking || !obscures(a.x, a.y, a.z)
      // Measure the grade under the two pairs of hooves, including decks.
      const dx = 0.457 * Math.sin(a.yaw),
        dz = 0.457 * Math.cos(a.yaw)
      const rise = (this.world.groundAt(a.x + dx, a.z + dz) - this.world.groundAt(a.x - dx, a.z - dz)) / 0.914
      const attention = talking ? (c.heading === c.to ? 1 : -1) : 0
      const before = Math.floor(deer.phase * 4)
      deer.animate(dt, speed, rise, attention)
      const hoof = Math.floor(deer.phase * 4)
      if (speed > 0.1 && distance < 24 && hoof !== before && sound?.ctx?.state === 'running') {
        const level = (1 - distance / 24) ** 2
        sound.ping(125 + (hoof % 2) * 21, 0.036 * level, 0.12, 0, 0.16, 59)
        if (hoof === 0 && Math.floor(c.metres / 1.369) % 4 === 0) {
          sound.ping(1281, 0.019 * level, 0.59, 0.06, 0.16)
          sound.ping(2027, 0.008 * level, 0.35, 0.06, 0.16)
        }
      }
      v.last = c.time
    }
  }
}
