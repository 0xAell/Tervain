// Tervain 0.2 places Hollowmere's combat encounters on the authored Bellwether Vale map.
import { ARRIVAL_ROUTE, BELL, ENEMY_SPAWNS, FORD, SPAWN, type V2 } from '../../../src/core/world/layout'
// Authored content contracts (data only — no runtime state). Single source for tuning.
// Units: world meters, seconds, 60Hz fixed step.

export interface ClassDef {
  id: 'reaver' | 'vessel'
  name: string
  blurb: string
  hp: number
  speed: number
  // primary attack
  windup: number; active: number; recover: number
  melee: boolean
  range: number        // melee reach or projectile lifetime-range
  arcDeg: number       // melee arc
  dmg: number
  projSpeed: number    // ranged only
  // Q skill
  skill: 'cleave' | 'nova'
  skillCd: number
  skillDmg: number
  skillRange: number
  tint: number
}

export const CLASSES: ClassDef[] = [
  {
    id: 'reaver', name: 'Reaver', blurb: 'Close blade. High vigor. Lunging cleave.',
    hp: 110, speed: 5.2,
    windup: 0.16, active: 0.10, recover: 0.26,
    melee: true, range: 2.35, arcDeg: 110, dmg: 12, projSpeed: 0,
    skill: 'cleave', skillCd: 4, skillDmg: 22, skillRange: 3.4, tint: 0xc7854a,
  },
  {
    id: 'vessel', name: 'Vessel', blurb: 'Pale bolts at range. Frost nova when crowded.',
    hp: 85, speed: 5.0,
    windup: 0.12, active: 0.02, recover: 0.30,
    melee: false, range: 16, arcDeg: 0, dmg: 8, projSpeed: 14,
    skill: 'nova', skillCd: 5, skillDmg: 12, skillRange: 3.6, tint: 0x7fd4d0,
  },
]

export interface EnemyDef {
  kind: 'husk' | 'warden' | 'barrow' | 'wight'
  name: string
  hp: number; speed: number; radius: number
  aggro: number; leash: number
  attackRange: number       // starts attack when target within
  windup: number; active: number; recover: number
  dmg: number
  melee: boolean
  projSpeed: number
  preferRange: number       // ranged AI keeps this distance (0 = melee)
  souls: number
  scale: number
}

// Elite variants (owner feedback 07-29: trash dies in 1-2 hits, too easy): same movesets
// and telegraph language, heavier numbers + larger silhouette. Marked per-spawn.
export const ELITE = {
  hpMul: 2.6,
  dmgMul: 1.5,
  soulsMul: 3,
  speedMul: 1.1,
  scaleMul: 1.22,
}

export const ENEMIES: Record<string, EnemyDef> = {
  husk: {
    kind: 'husk', name: 'Mere Husk',
    hp: 46, speed: 3.6, radius: 0.45, aggro: 7, leash: 15,
    attackRange: 1.7, windup: 0.50, active: 0.12, recover: 0.80,
    dmg: 13, melee: true, projSpeed: 0, preferRange: 0, souls: 25, scale: 1,
  },
  warden: {
    kind: 'warden', name: 'Bog Warden',
    hp: 36, speed: 2.7, radius: 0.45, aggro: 9.5, leash: 16,
    attackRange: 9, windup: 0.90, active: 0.02, recover: 1.20,
    dmg: 10, melee: false, projSpeed: 8.5, preferRange: 6.5, souls: 35, scale: 1,
  },
  barrow: {
    kind: 'barrow', name: 'The Barrow Knight',
    hp: 340, speed: 3.0, radius: 0.7, aggro: 12, leash: 99,
    attackRange: 2.8, windup: 0.60, active: 0.14, recover: 0.90,
    dmg: 22, melee: true, projSpeed: 0, preferRange: 0, souls: 300, scale: 1.6,
  },
  wight: {
    kind: 'wight', name: 'Drowned Wight',
    hp: 38, speed: 4.6, radius: 0.42, aggro: 8.5, leash: 14,
    attackRange: 1.6, windup: 0.45, active: 0.10, recover: 0.7,
    dmg: 15, melee: true, projSpeed: 0, preferRange: 0, souls: 40, scale: 0.95,
  },
}

// Boss extra moves (slam AoE + phase-2 volley) — tuning lives here, logic in sim.
export const BOSS = {
  phase2At: 0.5,          // hp fraction
  p2SpeedMul: 1.22,
  p2WindupMul: 0.8,
  // Mid-range, direction-locked rush. Unlike the dodge-only slam, its weapon
  // contact is parryable and leaves a long punish window when countered.
  rushWindup: 0.72,
  rushActive: 0.44,
  rushRecover: 1.15,
  rushSpeed: 13,
  rushDmg: 26,
  rushMinRange: 3.6,
  rushMaxRange: 8,
  rushCd: 5.5,
  rushTelegraphHalfDeg: 8,
  slamWindup: 0.95,
  slamRadius: 3.3,
  slamDmg: 30,
  slamCd: 4.5,
  volleyCount: 5,
  volleySpreadDeg: 50,
  volleyDmg: 9,
  volleyProjSpeed: 9,
  volleyProjTtl: 2.5,
  volleyCd: 5,
  volleyMinRange: 4.5,
}

export const PLAYER = {
  roadRunScale: 1.6, roadRunRamp: 0.4, roadRunThreat: 12,
  radius: 0.42,
  dodgeSpeed: 11.5, dodgeTime: 0.28, dodgeIframe0: 0.04, dodgeIframe1: 0.24, dodgeCd: 0.9,
  // VESPERKNELL-inspired perfect guard, adapted as a discrete Hollowmere skill.
  // It consumes on the first contact: melee staggers; enemy projectiles reflect.
  parryWindow: 0.22, parryCd: 0.9, parryStagger: 0.55, parryReflectSpeedMul: 1.35,
  parryReflectDmg: 18,
  flaskHeal: 0.42,        // fraction of maxHp
  flaskMax: 3,
  flaskSip: 0.6,          // drink time (movement allowed at 40%)
  levelThresholds: [100, 260, 470, 740, 1080],
  levelHp: 12, levelDmg: 2,
  levelHealFrac: 0.35,
  novaSlowMul: 0.45, novaSlowTime: 2.0,
  hitstop: 0.0,           // sim-level none; renderer-side flash only
  invulnAfterHit: 0.35,   // brief grace so packs can't stunlock
}

// Simulation positions, world scenery, and player input all use Vale metres.
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface SpawnDef { kind: 'husk' | 'warden' | 'wight'; x: number; z: number; elite?: boolean }
export interface PocketDef { id: string; zone: 1 | 2; optional?: boolean; trigger: Rect; spawns: SpawnDef[] }

const strand = { x: ARRIVAL_ROUTE[0]!.x + 4, z: ARRIVAL_ROUTE[0]!.z }
const waystation = { x: -103, z: 20 }
const farBank = { x: FORD.x + 23, z: FORD.z + 8 }
const sluiceRoad = { x: 4, z: -43 }
const cut = ENEMY_SPAWNS.find(p => p.id === 'cut_creature')!
function around(p: V2, width: number, depth: number): Rect {
  return { x0: p.x - width, z0: p.z - depth, x1: p.x + width, z1: p.z + depth }
}
function spawn(kind: SpawnDef['kind'], p: V2, dx: number, dz: number, elite = false): SpawnDef {
  return { kind, x: p.x + dx, z: p.z + dz, elite }
}

export const ZONE = {
  name: 'Grey Strand',
  playerSpawn: { x: SPAWN.x, z: SPAWN.z },
  // IDs are persistent. Existing 0.2 saves resume at the corresponding Vale checkpoint.
  shrines: [
    { id: 'mere-gate', label: 'Grey Strand', x: SPAWN.x - 2, z: SPAWN.z + 3.2 },
    { id: 'barrow-door', label: 'Rillford bell', x: BELL.x + 2, z: BELL.z + 2 },
    { id: 'ossuary-gate', label: 'Mill lane', x: 5, z: -26 },
  ],
  pockets: <PocketDef[]>[
    { id: 'p1', zone: 1, trigger: around(strand, 9, 9), spawns: [
      spawn('husk', strand, -1, -3), spawn('husk', strand, 4, 1), spawn('husk', strand, 1, 5),
    ] },
    { id: 'p2', zone: 1, trigger: around(waystation, 9, 8), spawns: [
      spawn('husk', waystation, -3, -2), spawn('husk', waystation, 3, 2),
      spawn('warden', waystation, 1, -4, true), spawn('warden', waystation, 3, -1),
    ] },
    { id: 'p3', zone: 2, trigger: around(sluiceRoad, 9, 8), spawns: [
      spawn('wight', sluiceRoad, -2, 3), spawn('wight', sluiceRoad, -3, -3, true),
      spawn('husk', sluiceRoad, 2, -1), spawn('warden', sluiceRoad, 1, -5),
    ] },
    // The quarry rescue lives alongside the road campaign and uses the same persistent pocket state.
    { id: 'cut', zone: 1, optional: true, trigger: around(cut, 8, 8), spawns: [
      spawn('wight', cut, 0, 0, true),
    ] },
  ],
  bossSpawn: farBank,
  arenaTrigger: around(farBank, 9, 9),
  arenaBounds: around(farBank, 15, 14),
  millLane: around({ x: 5, z: -28 }, 15, 24),
  victoryTrigger: around(BELL, 3, 3),
}

/** The opening waystone stands clear of the wreck provisions; waking places the player on the original landing. */
export function checkpointLanding(id: string): V2 {
  const shrine = ZONE.shrines.find(s => s.id === id)
  if (!shrine || shrine.id === 'mere-gate') return ZONE.playerSpawn
  return { x: shrine.x, z: shrine.z - 1.5 }
}

export function fixtureAnchor(name: string): V2 {
  switch (name) {
    case 'p1': return strand
    case 'p2': return waystation
    case 'boss': case 'bossrush': case 'bossp2': return { x: farBank.x, z: farBank.z - 5 }
    case 'p3': case 'z2': return sluiceRoad
    case 'cut': return cut
    case 'victory': return BELL
    default: return ZONE.playerSpawn
  }
}

export const SIM_DT = 1 / 60
