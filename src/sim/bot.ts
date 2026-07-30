// Deterministic scripted player ("bot"): proves the slice is completable and powers ?bot=1.
// Reads sim state only — no randomness of its own beyond sim.rng-free heuristics.
import {
  type Sim, type Input, type Enemy, NULL_INPUT, step, respawn, simHash, createSim,
  enemyAttackTiming, walkable,
} from './sim'
import { ZONE, BOSS, ENEMIES } from './content'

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

function currentTarget(sim: Sim): { x: number; z: number; interact: boolean } {
  const p1 = sim.pockets.find(p => p.id === 'p1')!
  const p2 = sim.pockets.find(p => p.id === 'p2')!
  const p3 = sim.pockets.find(p => p.id === 'p3')!
  if (p1.state !== 'cleared') return { x: 0, z: 21.5, interact: false }
  if (p2.state !== 'cleared') return { x: 0, z: 39.5, interact: false }
  if (sim.bossState !== 'dead') {
    // checkpoint may have already advanced past 'barrow-door' (e.g. the zone-2
    // shrine) by the time we loop back here after a death — only chase the
    // barrow-door save while the fight itself is still unresolved.
    if (sim.checkpoint !== 'barrow-door') {
      const sh = ZONE.shrines[1]!
      return { x: sh.x, z: sh.z - 1, interact: true }
    }
    return { x: ZONE.bossSpawn.x, z: ZONE.bossSpawn.z - 4, interact: false }
  }
  // zone 2: beyond the Barrow Knight
  if (sim.checkpoint !== 'ossuary-gate') {
    const sh = ZONE.shrines.find(s => s.id === 'ossuary-gate')!
    return { x: sh.x, z: sh.z - 1, interact: true }
  }
  if (p3.state !== 'cleared') return { x: 0, z: 102, interact: false }
  return { x: 0, z: 120, interact: false }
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
  // Line-of-fire check: projectiles die on non-walkable ground, and enemies have no
  // pathfinding. A blocked line means a wall standoff (observed: warden duel across the
  // p1/p2 void — both sides plinked the wall forever). Break engagement and walk the
  // objective route instead; the line clears once both stand in the same pocket.
  // 'void' = the line crosses water between pockets: no shot will ever connect from
  // here — take the objective route (spine) instead. 'prop' = a grave/pillar in the
  // same pocket: advancing a few meters restores the line. Two different answers.
  const lineState = (e: Enemy): 'clear' | 'prop' | 'void' => {
    const d = dist(e.x, e.z, sim.px, sim.pz)
    const steps = Math.max(2, Math.ceil(d / 0.8))
    for (let i = 1; i < steps; i++) {
      const x = sim.px + ((e.x - sim.px) * i) / steps
      const z = sim.pz + ((e.z - sim.pz) * i) / steps
      if (!walkable(x, z, 0.05)) {
        const inAnyRect = ZONE.walk.some(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)
        return inAnyRect ? 'prop' : 'void'
      }
    }
    return 'clear'
  }
  // Melee doesn't need a firing line — gating it on obstacles makes the reaver refuse
  // every fight behind a gravestone. Ranged is the class whose damage dies on walls.
  const foeLine = foe && !cls.melee ? lineState(foe) : 'clear'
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

  // Prop-blocked skirmish (ranged only): a live foe is nearby in the SAME pocket but a
  // grave/pillar eats the shot — parking at the waypoint deadlocks (observed at the p2
  // waypoint). Close on the foe; moveCircle slides around the prop and the engagement
  // resumes the moment the line clears. Void-blocked lines fall through to waypoint
  // travel instead (advancing into a rect corner just pins the bot).
  if (foe && !cls.melee && foeLine === 'prop' && foe.state !== 'idle' && dist(foe.x, foe.z, sim.px, sim.pz) < 12) {
    const [dx, dz] = norm(foe.x - sim.px, foe.z - sim.pz)
    inp.mx = dx; inp.mz = dz
    if (Math.floor(sim.tick / 45) % 6 === 5) {
      const [sx, sz] = strafe(sim, dx, dz)
      inp.mx = dx + sx * 0.7; inp.mz = dz + sz * 0.7
    }
    return inp
  }

  // travel to objective waypoint
  const tgt = currentTarget(sim)
  const d = dist(tgt.x, tgt.z, sim.px, sim.pz)
  if (d > 0.6) {
    const [dx, dz] = norm(tgt.x - sim.px, tgt.z - sim.pz)
    inp.mx = dx; inp.mz = dz
    // deterministic wiggle to slip around obstacle circles
    if (Math.floor(sim.tick / 45) % 6 === 5) {
      const [sx, sz] = strafe(sim, dx, dz)
      inp.mx = (dx + sx * 0.7); inp.mz = (dz + sz * 0.7)
    }
  } else if (tgt.interact) {
    inp.interact = true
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
