// Tervain's bot follows the same Vale road, ford and bell objectives as the player.
import { ARRIVAL_ROUTE, FORD, ROADS, type V2 } from '../../../src/core/world/layout'
import { walkingRoute } from '../../../src/isometric/walkingRoute'
// Deterministic scripted player ("bot"): proves the slice is completable and powers ?bot=1.
// Reads sim state only — no randomness of its own beyond sim.rng-free heuristics.
import {
  type Sim, type Input, type Enemy, NULL_INPUT, step, respawn, simHash, createSim,
  enemyAttackTiming, traversable,
} from './sim'
import { ZONE, BOSS, fixtureAnchor } from './content'

function dist(ax: number, az: number, bx: number, bz: number): number { return Math.hypot(ax - bx, az - bz) }
function norm(x: number, z: number): [number, number] {
  const l = Math.hypot(x, z)
  return l > 1e-6 ? [x / l, z / l] : [0, 0]
}

function nearestFoe(sim: Sim): Enemy | null {
  let best: Enemy | null = null
  let bd = Infinity
  for (const e of sim.enemies) {
    if (e.state === 'dead') continue
    const d = dist(e.x, e.z, sim.px, sim.pz)
    if (d < bd) { bd = d; best = e }
  }
  return best
}

const village = ARRIVAL_ROUTE[ARRIVAL_ROUTE.length - 1]!
const fordRoad = [village, ...ROADS.find(road => road.points[road.points.length - 1]?.x === FORD.x)!.points,
  { x: 64, z: 44 }, ZONE.bossSpawn]
const millRoad = [village, ...ROADS.find(road => road.points[road.points.length - 1]?.z === -58)!.points]
const strandRoad = [ZONE.playerSpawn, ...ARRIVAL_ROUTE]

// Join the road at its nearest station and walk forward to a point a few metres ahead.
function follow(sim: Sim, road: readonly V2[], end: V2, interact = false): V2 & { interact: boolean } {
  const line = [...road, end]
  let best = Infinity
  let destination = end
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz)
    if (!length) continue
    const t = Math.max(0, Math.min(1, ((sim.px - a.x) * dx + (sim.pz - a.z) * dz) / (length * length)))
    const d = Math.hypot(sim.px - a.x - dx * t, sim.pz - a.z - dz * t)
    if (d > best) continue
    best = d
    const forward = t + 4 / length
    const next = line[i + 1]
    if (forward > 1 && next) {
      const [nx, nz] = norm(next.x - b.x, next.z - b.z)
      const remaining = Math.min((forward - 1) * length, Math.hypot(next.x - b.x, next.z - b.z))
      destination = { x: b.x + nx * remaining, z: b.z + nz * remaining }
    } else destination = { x: a.x + dx * Math.min(1, forward), z: a.z + dz * Math.min(1, forward) }
  }
  return { ...destination, interact: interact && Math.hypot(end.x - sim.px, end.z - sim.pz) <= 1.6 }
}

function currentTarget(sim: Sim): V2 & { interact: boolean } {
  const needs = (id: string) => sim.pockets.find(p => p.id === id)?.state !== 'cleared'
  if (needs('p1')) return follow(sim, [ZONE.playerSpawn], fixtureAnchor('p1'))
  if (needs('p2')) return follow(sim, strandRoad.slice(0, 8), fixtureAnchor('p2'))
  const bell = ZONE.shrines[1]!
  if (sim.bossState !== 'dead') {
    if (sim.checkpoint !== bell.id) return follow(sim, strandRoad, bell, true)
    return follow(sim, fordRoad, fixtureAnchor('boss'))
  }
  const laneShrine = ZONE.shrines[2]!
  if (sim.checkpoint !== laneShrine.id) {
    return follow(sim, [...fordRoad].reverse().concat(millRoad.slice(1, 3)), laneShrine, true)
  }
  if (needs('p3')) return follow(sim, [laneShrine], fixtureAnchor('p3'))
  return follow(sim, [...millRoad].reverse(), fixtureAnchor('victory'), true)
}

// Use the Vale's short-range path search when a tree, rail or foundation blocks the next station.
type Detour = { path: V2[]; until: number }
const detours = new WeakMap<Sim, Detour>()
function travelDirection(sim: Sim, goal: V2): [number, number] {
  let waypoint = goal
  let detour = detours.get(sim)
  if (!detour || sim.tick > detour.until || !detour.path.length) {
    const from = { x: sim.px, z: sim.pz }
    const path = traversable(from, goal) ? [] : walkingRoute(from, goal, false, traversable)
    detour = { path, until: sim.tick + 100 }
    detours.set(sim, detour)
  }
  while (detour.path[0] && dist(sim.px, sim.pz, detour.path[0].x, detour.path[0].z) < 0.4) detour.path.shift()
  if (detour.path[0]) waypoint = detour.path[0]
  return norm(waypoint.x - sim.px, waypoint.z - sim.pz)
}

// Perpendicular strafe dir (deterministic side pick by tick parity window).
function strafe(sim: Sim, fx: number, fz: number): [number, number] {
  const side = Math.floor(sim.tick / 90) % 2 === 0 ? 1 : -1
  return [fz * side, -fx * side]
}

export function botInput(sim: Sim): Input {
  const inp: Input = { ...NULL_INPUT }
  if (sim.dead || sim.victory) return inp
  const cls = sim.cls
  const foe = nearestFoe(sim)
  // A boulder, house or trunk can cover a ranged opponent even on the same road.
  const foeLine = !foe || cls.melee || traversable({ x: sim.px, z: sim.pz }, foe) ? 'clear' : 'prop'
  const engaged = !!foe && dist(foe.x, foe.z, sim.px, sim.pz) < 12
    && (foe.state !== 'idle' || dist(foe.x, foe.z, sim.px, sim.pz) < foe.def.aggro + 1)
    && foeLine === 'clear'

  // flask when hurt and no imminent contact
  const danger = !!foe && foe.state === 'windup'
  if (sim.hp < sim.maxHp * 0.45 && sim.flasks > 0 && !danger) inp.flask = true

  // incoming projectile → dodge perpendicular
  for (const p of sim.projs) {
    if (p.from !== 'enemy') continue
    const d = dist(p.x, p.z, sim.px, sim.pz)
    if (d < 2.2) {
      const [vx, vz] = norm(p.vx, p.vz)
      const toX = sim.px - p.x, toZ = sim.pz - p.z
      const toward = vx * toX + vz * toZ > 0
      if (toward) {
        inp.dodge = true
        const [sx, sz] = strafe(sim, vx, vz)
        inp.mx = sx; inp.mz = sz
        return inp
      }
    }
  }

  if (engaged && foe) {
    const d = dist(foe.x, foe.z, sim.px, sim.pz)
    const [tx, tz] = norm(foe.x - sim.px, foe.z - sim.pz)
    inp.aimX = tx; inp.aimZ = tz

    // telegraph counterplay
    if (foe.state === 'windup') {
      const timing = enemyAttackTiming(foe, sim)
      if (foe.attack === 'slam') {
        // leave the ring; if late, dodge outward
        if (d < BOSS.slamRadius + 0.8) {
          if (foe.t > timing.windup - 0.35) { inp.dodge = true }
          inp.mx = -tx; inp.mz = -tz
          return inp
        }
      } else if (foe.attack === 'rush') {
        if (foe.t > timing.windup - 0.3) {
          inp.dodge = true
          const [sx, sz] = strafe(sim, foe.lockX, foe.lockZ)
          inp.mx = sx; inp.mz = sz
          return inp
        }
      } else if (foe.attack === 'strike' || foe.attack === 'swing') {
        const reach = foe.def.attackRange + (foe.attack === 'strike' ? 2.5 : 1)
        if (d < reach && foe.t > timing.windup - 0.28) {
          inp.dodge = true
          const [sx, sz] = strafe(sim, tx, tz)
          inp.mx = sx; inp.mz = sz
          return inp
        }
      }
    }

    if (cls.melee) {
      const want = cls.range * 0.75
      if (d > want) { inp.mx = tx; inp.mz = tz }
      else {
        const [sx, sz] = strafe(sim, tx, tz)
        inp.mx = sx * 0.4; inp.mz = sz * 0.4
      }
      if (d <= cls.range + foe.def.radius - 0.1) inp.attack = true
      if (sim.skillCd <= 0 && d <= cls.skillRange + 2) inp.skill = true
    } else {
      // kite band 6.5..9.5 — but only melee pressure justifies backing off. Fleeing a
      // ranged duel walks the bot backward across pocket chokepoints where its own
      // bolts die on the void walls (observed stall: warden standoff across p1/p2 gap).
      if (foe.def.melee && d < 5.5) { inp.mx = -tx; inp.mz = -tz }
      else if (d > 9.5) { inp.mx = tx; inp.mz = tz }
      else {
        const [sx, sz] = strafe(sim, tx, tz)
        inp.mx = sx * 0.5; inp.mz = sz * 0.5
      }
      inp.attack = true
      let close = 0
      for (const e of sim.enemies) if (e.state !== 'dead' && dist(e.x, e.z, sim.px, sim.pz) < cls.skillRange) close++
      if (sim.skillCd <= 0 && close >= 2) inp.skill = true
      if (sim.skillCd <= 0 && foe.kind === 'barrow' && d < cls.skillRange) inp.skill = true
    }
    return inp
  }

  // Close around tree cover to re-establish line of sight for the Vessel's bolts.
  if (foe && !cls.melee && foeLine === 'prop' && foe.state !== 'idle' && dist(foe.x, foe.z, sim.px, sim.pz) < 12) {
    const [dx, dz] = travelDirection(sim, foe)
    inp.mx = dx; inp.mz = dz
    if (Math.floor(sim.tick / 45) % 6 === 5) {
      const [sx, sz] = strafe(sim, dx, dz)
      inp.mx = dx + sx * 0.7; inp.mz = dz + sz * 0.7
    }
    return inp
  }

  // travel to objective waypoint
  const tgt = currentTarget(sim)
  inp.sprint = true
  if (tgt.interact) inp.interact = true
  if (dist(tgt.x, tgt.z, sim.px, sim.pz) > 0.32) {
    const [dx, dz] = travelDirection(sim, tgt)
    inp.mx = dx; inp.mz = dz
  }
  return inp
}

export interface BotRunResult {
  victory: boolean
  deaths: number
  ticks: number
  finalHash: number
  souls: number
  level: number
}

export function runBot(classId: 'reaver' | 'vessel', seed: number, maxTicks = 60 * 60 * 14): BotRunResult {
  const sim = createSim(seed, classId)
  let deaths = 0
  for (let i = 0; i < maxTicks; i++) {
    step(sim, botInput(sim))
    if (sim.dead) {
      deaths++
      if (deaths > 6) break
      respawn(sim)
    }
    if (sim.victory) break
  }
  return { victory: sim.victory, deaths, ticks: sim.tick, finalHash: simHash(sim), souls: sim.souls, level: sim.level }
}
