// Tervain uses Vale terrain, checkpoint sites and local encounter boundaries.
import type { WorldState } from '../../../src/core/game/types'
import { WORLD, type V2 } from '../../../src/core/world/layout'
import { realmRadius } from '../../../src/core/world/terrain'
import { inBuilding, navigable, waterAt } from '../../../src/isometric/land'
import { canClimb, terrainHeight } from '../../../src/isometric/relief'
import { passesRocks } from '../../../src/isometric/waterObstacles'
import { deckAt } from '../../../src/isometric/crossing'
import { passesTrunks, rootsNear } from '../../../src/isometric/propCatalogue'
import { isTree, trunkRadius } from '../../../src/isometric/treeHabitat'
// Deterministic simulation core. No DOM, no three.js, no wall clock — fixed 60Hz steps.
// Renderer/HUD consume state + per-step events; they never mutate sim outcomes.
import { Rng, Hasher } from './rng'
import {
  CLASSES, ENEMIES, BOSS, ELITE, PLAYER, ZONE, SIM_DT, fixtureAnchor, checkpointLanding,
  type ClassDef, type EnemyDef, type Rect,
} from './content'
import {
  BOSS_REWARD, POCKET_REWARDS, createInventory, equipOwnedItem, grantItem, inventoryEffect,
  type InventoryState, type ItemId,
} from './items'

export interface Input {
  sprint?: boolean
  mx: number; mz: number          // move axis, -1..1 (renderer normalizes)
  aimX: number; aimZ: number      // world-space aim direction (may be 0,0)
  attack: boolean; skill: boolean; parry: boolean; dodge: boolean; flask: boolean; interact: boolean
}

export const NULL_INPUT: Input = {
  mx: 0, mz: 0, aimX: 0, aimZ: 0,
  attack: false, skill: false, parry: false, dodge: false, flask: false, interact: false,
}

export type AttackPhase = 'idle' | 'windup' | 'active' | 'recover'
export type EnemyState = 'idle' | 'chase' | 'windup' | 'active' | 'recover' | 'return' | 'dead'
export type EnemyAttack = 'strike' | 'bolt' | 'swing' | 'rush' | 'slam' | 'volley'

export interface Enemy {
  id: number
  kind: EnemyDef['kind']
  def: EnemyDef
  x: number; z: number
  faceX: number; faceZ: number
  hp: number; maxHp: number
  state: EnemyState
  t: number                       // time in state
  homeX: number; homeZ: number
  attack: EnemyAttack
  lockX: number; lockZ: number    // aim locked at windup start (counterplay)
  slowT: number
  hurtT: number
  slamCd: number; volleyCd: number; rushCd: number
  pocket: string | null
  contactDone: boolean
  elite: boolean
}

export interface Projectile {
  x: number; z: number; vx: number; vz: number
  ttl: number; dmg: number; from: 'player' | 'enemy'
  r: number
  id: number
}

export interface SimEvent {
  t: string
  x?: number; z?: number; n?: number; id?: number; s?: string
}

export interface PocketState { id: string; state: 'idle' | 'active' | 'cleared' }

export interface SaveData {
  v: 1 | 2 | 3
  classId: ClassDef['id']
  souls: number; level: number
  cleared: string[]
  checkpoint: string
  victory: boolean
  bossDown?: boolean
  inventory?: ItemId[]
  equipped?: { relic: ItemId | null }
}

export interface Sim {
  doorAccess?: WorldState // Both doors retain their individual permissions from the Vale journey.
  tick: number
  time: number
  rng: Rng
  cls: ClassDef
  // player
  px: number; pz: number
  roadRun: number
  faceX: number; faceZ: number
  hp: number; maxHp: number
  dmgBonus: number
  atk: AttackPhase; atkT: number; atkAimX: number; atkAimZ: number
  skillCd: number
  parryT: number; parryCd: number
  dodgeT: number; dodgeCd: number; dodgeDX: number; dodgeDZ: number
  flasks: number; sipT: number
  invulnT: number
  souls: number; level: number
  inventory: InventoryState
  // world
  enemies: Enemy[]
  projs: Projectile[]
  pockets: PocketState[]
  gateOpen: boolean
  bossState: 'unspawned' | 'active' | 'dead'
  phase2: boolean
  zone2Seen: boolean
  checkpoint: string
  dead: boolean
  victory: boolean
  events: SimEvent[]
  nextId: number
}

// ---------- geometry helpers ----------
function inRect(r: Rect, x: number, z: number): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
}
function walkable(x: number, z: number, pr: number): boolean {
  if (x <= WORLD.minX + 1 || x >= WORLD.maxX - 1 || z <= WORLD.minZ + 1 || z >= WORLD.maxZ - 1 ||
      realmRadius(x, z) >= 1.01 || inBuilding({ x, z })) return false
  return !rootsNear({ x, z }, pr + 1.5).some(tree =>
    isTree(tree.key) && Math.hypot(x - tree.x, z - tree.z) < trunkRadius(tree) + pr)
}

export function traversable(from: V2, to: V2, access: boolean | WorldState = false): boolean {
  return navigable(from, to, access) && passesTrunks(from, to)
}

function zone1Pockets(sim: Sim): PocketState[] {
  return sim.pockets.filter(p => ZONE.pockets.some(zp => zp.id === p.id && zp.zone === 1 && !zp.optional))
}

function len(x: number, z: number): number { return Math.hypot(x, z) }
function norm(x: number, z: number): [number, number] {
  const l = len(x, z)
  return l > 1e-6 ? [x / l, z / l] : [0, 0]
}
function dist(ax: number, az: number, bx: number, bz: number): number { return Math.hypot(ax - bx, az - bz) }

// Axis-separated collision uses the same physical ground, doors, bridge rails, rocks and
// tree footprints as the Vale. The boss arena is local to the east bank of the ford.
function moveCircle(sim: Sim, x: number, z: number, dx: number, dz: number, isPlayer: boolean, followSlope = false): [number, number] {
  let from = { x, z }
  const tryMove = (to: V2) => {
    if (isPlayer && sim.bossState === 'active' && inRect(ZONE.arenaBounds, from.x, from.z) &&
        !inRect(ZONE.arenaBounds, to.x, to.z)) return
    if (traversable(from, to, sim.doorAccess ?? false) && (isPlayer || !inBuilding(to))) { from = to; return true }
    return false
  }
  if (dx && dz && tryMove({ x: x + dx, z: z + dz })) return [from.x, from.z]
  if (dx !== 0) tryMove({ x: from.x + dx, z: from.z })
  if (dz !== 0) tryMove({ x: from.x, z: from.z + dz })
  if (followSlope && from.x === x && from.z === z && !canClimb(from, { x: x + dx, z: z + dz })) {
    // On a steep terrace, try an oblique ascent before stopping. Both candidates pass
    // through the same swept collision and climb checks as a hand-steered diagonal.
    const k = Math.SQRT1_2
    const left = { x: x + (dx - dz) * k, z: z + (dx + dz) * k }
    const right = { x: x + (dx + dz) * k, z: z + (dz - dx) * k }
    if (terrainHeight(left.x, left.z) < terrainHeight(right.x, right.z)) tryMove(left) || tryMove(right)
    else tryMove(right) || tryMove(left)
  }
  return [from.x, from.z]
}

// ---------- construction ----------
let enemySeq = 1
function spawnEnemy(sim: Sim, kind: EnemyDef['kind'], x: number, z: number, pocket: string | null, elite = false): Enemy {
  const def = ENEMIES[kind]!
  const hp = Math.round(def.hp * (elite ? ELITE.hpMul : 1))
  const e: Enemy = {
    id: sim.nextId++, kind, def, elite,
    x, z, faceX: 0, faceZ: -1,
    hp, maxHp: hp,
    state: 'idle', t: 0,
    homeX: x, homeZ: z,
    attack: 'strike', lockX: 0, lockZ: -1,
    slowT: 0, hurtT: 0, slamCd: 0, volleyCd: 2, rushCd: 1.5,
    pocket, contactDone: false,
  }
  sim.enemies.push(e)
  return e
}

// Elite hits harder through the same telegraphs — one authoritative damage source.
export function enemyDamage(e: Enemy): number {
  return Math.round(e.def.dmg * (e.elite ? ELITE.dmgMul : 1))
}

export function createSim(seed: number, classId: ClassDef['id'], save?: SaveData | null): Sim {
  const cls = CLASSES.find(c => c.id === classId) ?? CLASSES[0]!
  const validSave = save?.classId === classId ? save : null
  let inventory = createInventory(validSave?.inventory, validSave?.equipped?.relic)
  // v1 migration: cleared pockets had already earned their deterministic rewards.
  if (validSave?.v === 1) {
    for (const pocketId of validSave.cleared) {
      const reward = POCKET_REWARDS[pocketId]
      if (reward) inventory = grantItem(inventory, reward, inventory.equipped.relic === null).state
    }
  }
  // Content migration: saves created before the Barrow Crown existed already
  // proved the boss kill. Backfill the earned reward once instead of making
  // returning players kill an already-dead boss or lose the item forever.
  if (validSave?.bossDown || validSave?.victory) {
    inventory = grantItem(inventory, BOSS_REWARD, inventory.equipped.relic === null).state
  }
  const restoredEffect = inventoryEffect(inventory)
  const sim: Sim = {
    tick: 0, time: 0, rng: new Rng(seed), cls,
    px: ZONE.playerSpawn.x, pz: ZONE.playerSpawn.z, roadRun: 0,
    faceX: 0, faceZ: 1,
    hp: cls.hp, maxHp: cls.hp, dmgBonus: 0,
    atk: 'idle', atkT: 0, atkAimX: 0, atkAimZ: 1,
    skillCd: 0,
    parryT: -1, parryCd: 0,
    dodgeT: -1, dodgeCd: 0, dodgeDX: 0, dodgeDZ: 1,
    flasks: PLAYER.flaskMax, sipT: -1,
    invulnT: 0,
    souls: 0, level: 0,
    inventory,
    enemies: [], projs: [],
    pockets: ZONE.pockets.map(p => ({ id: p.id, state: 'idle' as const })),
    gateOpen: false,
    bossState: 'unspawned', phase2: false, zone2Seen: false,
    checkpoint: 'mere-gate',
    dead: false, victory: false,
    events: [], nextId: 1,
  }
  if (validSave) {
    sim.souls = validSave.souls
    sim.level = validSave.level
    sim.maxHp = cls.hp + validSave.level * PLAYER.levelHp + restoredEffect.maxHp
    sim.dmgBonus = validSave.level * PLAYER.levelDmg
    sim.hp = sim.maxHp
    for (const pid of validSave.cleared) {
      const p = sim.pockets.find(q => q.id === pid); if (p) p.state = 'cleared'
    }
    sim.gateOpen = zone1Pockets(sim).every(p => p.state === 'cleared')
    sim.checkpoint = ZONE.shrines.find(s => s.id === validSave.checkpoint)?.id ?? ZONE.shrines[0]!.id
    const landing = checkpointLanding(sim.checkpoint)
    sim.px = landing.x; sim.pz = landing.z
    if (validSave.v === 3) {
      if (validSave.bossDown) sim.bossState = 'dead'
      if (validSave.victory) sim.victory = true
    } else {
      // v1/v2 migration: a saved "victory" meant the Barrow Knight was dead. The
      // fight no longer ends the game, so we carry that forward as bossDown and
      // let play continue into zone 2 rather than re-freezing on an old victory.
      if (validSave.victory) sim.bossState = 'dead'
    }
  }
  sim.zone2Seen = sim.bossState === 'dead' && sim.checkpoint === 'ossuary-gate'
  return sim
}

export function makeSave(sim: Sim): SaveData {
  return {
    v: 3, classId: sim.cls.id, souls: sim.souls, level: sim.level,
    cleared: sim.pockets.filter(p => p.state === 'cleared').map(p => p.id),
    checkpoint: sim.checkpoint, victory: sim.victory,
    bossDown: sim.bossState === 'dead',
    inventory: [...sim.inventory.owned],
    equipped: { ...sim.inventory.equipped },
  }
}

// ---------- damage ----------
function playerDamageValue(sim: Sim, base: number): number {
  return base + sim.dmgBonus + inventoryEffect(sim.inventory).damage
}

function applyEquipmentHpDelta(sim: Sim, before: number, after: number): void {
  const delta = after - before
  sim.maxHp += delta
  if (delta > 0) sim.hp += delta
  sim.hp = Math.min(sim.maxHp, sim.hp)
}

function grantRewardItem(sim: Sim, reward: ItemId): boolean {
  const before = inventoryEffect(sim.inventory)
  const tx = grantItem(sim.inventory, reward, sim.inventory.equipped.relic === null)
  if (!tx.changed) return false
  sim.inventory = tx.state
  const after = inventoryEffect(sim.inventory)
  applyEquipmentHpDelta(sim, before.maxHp, after.maxHp)
  sim.events.push({ t: 'itemGain', s: reward })
  if (tx.equippedChanged) sim.events.push({ t: 'equip', s: reward })
  return true
}

export function grantPocketReward(sim: Sim, pocketId: string): boolean {
  const reward = POCKET_REWARDS[pocketId]
  return reward ? grantRewardItem(sim, reward) : false
}

export function grantBossReward(sim: Sim): boolean {
  return grantRewardItem(sim, BOSS_REWARD)
}

export function equipItem(sim: Sim, itemId: ItemId): boolean {
  const before = inventoryEffect(sim.inventory)
  const tx = equipOwnedItem(sim.inventory, itemId)
  if (!tx.changed) return sim.inventory.equipped.relic === itemId
  sim.inventory = tx.state
  const after = inventoryEffect(sim.inventory)
  applyEquipmentHpDelta(sim, before.maxHp, after.maxHp)
  sim.events.push({ t: 'equip', s: itemId })
  return true
}

type DefenseOutcome = 'evade' | 'parry' | 'hit'

function hurtPlayer(sim: Sim, dmg: number, source: Enemy | null = null, parryable = false): DefenseOutcome {
  if (sim.dead) return 'evade'
  const dodging = sim.dodgeT >= PLAYER.dodgeIframe0 && sim.dodgeT <= PLAYER.dodgeIframe1
  if (dodging || sim.invulnT > 0) return 'evade'
  if (parryable && sim.parryT >= 0 && sim.parryT <= PLAYER.parryWindow) {
    // A discrete parry consumes on first authoritative contact. Hollowmere has
    // no posture meter, so VESPERKNELL's posture damage becomes extra recovery.
    sim.parryT = -1
    if (source && source.state !== 'dead') {
      source.state = 'recover'
      source.t = -PLAYER.parryStagger
      source.contactDone = true
      source.hurtT = 0.2
    }
    sim.events.push({
      t: 'parry', id: source?.id,
      x: source ? source.x : sim.px, z: source ? source.z : sim.pz,
    })
    return 'parry'
  }
  sim.hp -= dmg
  sim.invulnT = PLAYER.invulnAfterHit
  sim.events.push({ t: 'playerHit', n: dmg, x: sim.px, z: sim.pz })
  if (sim.hp <= 0) {
    sim.hp = 0
    sim.dead = true
    sim.events.push({ t: 'death' })
  }
  return 'hit'
}

function hurtEnemy(sim: Sim, e: Enemy, dmg: number): void {
  if (e.state === 'dead') return
  e.hp -= dmg
  e.hurtT = 0.15
  sim.events.push({ t: 'hit', id: e.id, n: dmg, x: e.x, z: e.z })
  if (e.hp <= 0) {
    e.hp = 0
    e.state = 'dead'
    e.t = 0
    sim.events.push({ t: 'kill', id: e.id, x: e.x, z: e.z, s: e.kind })
    gainSouls(sim, e.def.souls * (e.elite ? ELITE.soulsMul : 1))
    if (e.kind === 'barrow') {
      grantBossReward(sim)
      sim.bossState = 'dead'
      sim.events.push({ t: 'bossDown' })
    }
    checkPockets(sim)
  }
}

function gainSouls(sim: Sim, n: number): void {
  sim.souls += n
  sim.events.push({ t: 'souls', n })
  while (sim.level < PLAYER.levelThresholds.length && sim.souls >= PLAYER.levelThresholds[sim.level]!) {
    sim.level++
    sim.maxHp += PLAYER.levelHp
    sim.dmgBonus += PLAYER.levelDmg
    sim.hp = Math.min(sim.maxHp, sim.hp + sim.maxHp * PLAYER.levelHealFrac)
    sim.events.push({ t: 'levelup', n: sim.level })
  }
}

function checkPockets(sim: Sim): void {
  for (const p of sim.pockets) {
    if (p.state === 'active') {
      const alive = sim.enemies.some(e => e.pocket === p.id && e.state !== 'dead')
      if (!alive) {
        p.state = 'cleared'
        sim.events.push({ t: 'pocketCleared', s: p.id })
        grantPocketReward(sim, p.id)
      }
    }
  }
  if (!sim.gateOpen && zone1Pockets(sim).every(p => p.state === 'cleared')) {
    sim.gateOpen = true
    sim.events.push({ t: 'gateOpen' })
  }
}

// ---------- player ----------
function stepPlayer(sim: Sim, inp: Input, dt: number): void {
  const cls = sim.cls
  if (sim.invulnT > 0) sim.invulnT -= dt
  if (sim.skillCd > 0) sim.skillCd -= dt
  if (sim.parryCd > 0) sim.parryCd -= dt
  if (sim.dodgeCd > 0) sim.dodgeCd -= dt
  if (sim.parryT >= 0) {
    sim.parryT += dt
    if (sim.parryT > PLAYER.parryWindow) sim.parryT = -1
  }

  // facing/aim
  let [ax, az] = norm(inp.aimX, inp.aimZ)
  if (ax === 0 && az === 0) { ax = sim.faceX; az = sim.faceZ }

  // flask sip
  if (sim.sipT >= 0) {
    sim.sipT += dt
    if (sim.sipT >= PLAYER.flaskSip) {
      sim.sipT = -1
      sim.hp = Math.min(sim.maxHp, sim.hp + sim.maxHp * PLAYER.flaskHeal)
      sim.events.push({ t: 'flask' })
    }
  } else if (inp.flask && sim.flasks > 0 && sim.hp < sim.maxHp && sim.atk === 'idle' && sim.dodgeT < 0 && sim.parryT < 0) {
    sim.flasks--
    sim.sipT = 0
    sim.events.push({ t: 'sip' })
  }

  // dodge
  if (sim.dodgeT >= 0) {
    sim.dodgeT += dt
    const [nx, nz] = moveCircle(sim, sim.px, sim.pz, sim.dodgeDX * PLAYER.dodgeSpeed * dt, sim.dodgeDZ * PLAYER.dodgeSpeed * dt, true)
    sim.px = nx; sim.pz = nz
    if (sim.dodgeT >= PLAYER.dodgeTime) { sim.dodgeT = -1; sim.dodgeCd = PLAYER.dodgeCd }
  } else if (inp.dodge && sim.dodgeCd <= 0 && sim.sipT < 0 && sim.parryT < 0) {
    let [dx, dz] = norm(inp.mx, inp.mz)
    if (dx === 0 && dz === 0) { dx = ax; dz = az }
    sim.dodgeT = 0; sim.dodgeDX = dx; sim.dodgeDZ = dz
    sim.atk = 'idle'; sim.atkT = 0
    sim.events.push({ t: 'dodge' })
  }

  // F parry: an uncancellable 0.22s perfect window with no lingering guard.
  if (
    inp.parry && sim.parryCd <= 0 && sim.parryT < 0
    && sim.atk === 'idle' && sim.dodgeT < 0 && sim.sipT < 0
  ) {
    sim.parryT = 0
    sim.parryCd = PLAYER.parryCd
    sim.faceX = ax; sim.faceZ = az
    sim.events.push({ t: 'parryStart', x: sim.px, z: sim.pz })
  }

  // Running is a travel pace. Combat inputs and nearby enemies always use the class timing.
  const surface = waterAt(sim.px, sim.pz)
  const wading = surface && !deckAt({ x: sim.px, z: sim.pz })
  const striding = (inp.mx !== 0 || inp.mz !== 0) && !wading && sim.dodgeT < 0 && sim.sipT < 0 &&
    sim.atk === 'idle' && sim.parryT < 0 && !(inp.attack || inp.skill || inp.parry || inp.dodge || inp.flask)
  const threatened = (inp.sprint || sim.roadRun > 0) && sim.enemies.some(e =>
    e.state !== 'dead' && dist(sim.px, sim.pz, e.x, e.z) <= PLAYER.roadRunThreat)
  if (!striding || threatened) sim.roadRun = 0
  else sim.roadRun = Math.max(0, Math.min(1, sim.roadRun + (inp.sprint ? 1 : -1) * dt / PLAYER.roadRunRamp))

  // Movement is blocked mid-dodge and slowed during the sip windup.
  if (sim.dodgeT < 0) {
    let [mx, mz] = norm(inp.mx, inp.mz)
    let spd = cls.speed * (1 + (PLAYER.roadRunScale - 1) * sim.roadRun)
    if (sim.sipT >= 0) spd *= 0.4
    if (sim.parryT >= 0) spd *= 0.35
    if (sim.atk === 'windup' || sim.atk === 'active') spd *= cls.melee ? 0.25 : 0.5
    if (mx !== 0 || mz !== 0) {
      if (wading) spd *= surface === 'sea' ? 0.55 : 0.80
      const [nx, nz] = moveCircle(sim, sim.px, sim.pz, mx * spd * dt, mz * spd * dt, true, true)
      sim.px = nx; sim.pz = nz
      if (sim.atk === 'idle') { sim.faceX = mx; sim.faceZ = mz }
    }
  }
  if (sim.atk !== 'idle') { sim.faceX = sim.atkAimX; sim.faceZ = sim.atkAimZ }

  // Q skill (instant cast, before primary state machine so it can interrupt idle only)
  if (inp.skill && sim.skillCd <= 0 && sim.atk === 'idle' && sim.dodgeT < 0 && sim.sipT < 0 && sim.parryT < 0) {
    sim.skillCd = cls.skillCd
    if (cls.skill === 'cleave') {
      // lunge toward aim then wide arc
      const dashLen = 3.0
      const steps = 6
      for (let i = 0; i < steps; i++) {
        const [nx, nz] = moveCircle(sim, sim.px, sim.pz, ax * (dashLen / steps), az * (dashLen / steps), true)
        sim.px = nx; sim.pz = nz
      }
      sim.faceX = ax; sim.faceZ = az
      for (const e of sim.enemies) {
        if (e.state === 'dead') continue
        if (dist(sim.px, sim.pz, e.x, e.z) <= cls.skillRange + e.def.radius) {
          hurtEnemy(sim, e, playerDamageValue(sim, cls.skillDmg))
        }
      }
      sim.events.push({ t: 'cleave', x: sim.px, z: sim.pz })
    } else {
      for (const e of sim.enemies) {
        if (e.state === 'dead') continue
        if (dist(sim.px, sim.pz, e.x, e.z) <= cls.skillRange + e.def.radius) {
          hurtEnemy(sim, e, playerDamageValue(sim, cls.skillDmg))
          e.slowT = PLAYER.novaSlowTime
        }
      }
      sim.events.push({ t: 'nova', x: sim.px, z: sim.pz })
    }
  }

  // primary attack state machine
  switch (sim.atk) {
    case 'idle':
      if (inp.attack && sim.dodgeT < 0 && sim.sipT < 0 && sim.parryT < 0) {
        sim.atk = 'windup'; sim.atkT = 0
        sim.atkAimX = ax; sim.atkAimZ = az
        sim.events.push({ t: 'attack' })
      }
      break
    case 'windup':
      sim.atkT += dt
      if (sim.atkT >= cls.windup) {
        sim.atk = 'active'; sim.atkT = 0
        if (cls.melee) {
          const arc = (cls.arcDeg * Math.PI) / 180
          for (const e of sim.enemies) {
            if (e.state === 'dead') continue
            const d = dist(sim.px, sim.pz, e.x, e.z)
            if (d > cls.range + e.def.radius) continue
            const [tx, tz] = norm(e.x - sim.px, e.z - sim.pz)
            const dot = tx * sim.atkAimX + tz * sim.atkAimZ
            if (Math.acos(Math.max(-1, Math.min(1, dot))) <= arc / 2) {
              hurtEnemy(sim, e, playerDamageValue(sim, cls.dmg))
            }
          }
          sim.events.push({ t: 'swing', x: sim.px, z: sim.pz })
        } else {
          sim.projs.push({
            id: sim.nextId++,
            x: sim.px + sim.atkAimX * 0.6, z: sim.pz + sim.atkAimZ * 0.6,
            vx: sim.atkAimX * cls.projSpeed, vz: sim.atkAimZ * cls.projSpeed,
            ttl: cls.range / cls.projSpeed, dmg: playerDamageValue(sim, cls.dmg), from: 'player', r: 0.25,
          })
          sim.events.push({ t: 'bolt', x: sim.px, z: sim.pz })
        }
      }
      break
    case 'active':
      sim.atkT += dt
      if (sim.atkT >= cls.active) { sim.atk = 'recover'; sim.atkT = 0 }
      break
    case 'recover':
      sim.atkT += dt
      if (sim.atkT >= cls.recover) { sim.atk = 'idle'; sim.atkT = 0 }
      break
  }

  const shrine = inp.interact && shrineAt(sim)
  if (shrine) {
    sim.checkpoint = shrine.id
    sim.flasks = PLAYER.flaskMax
    sim.hp = sim.maxHp
    sim.events.push({ t: 'shrine', s: shrine.id }, { t: 'save' })
  }
}

// ---------- enemies ----------
function enemySpeed(e: Enemy, sim: Sim): number {
  let s = e.def.speed
  if (e.elite) s *= ELITE.speedMul
  if (e.kind === 'barrow' && sim.phase2) s *= BOSS.p2SpeedMul
  if (e.slowT > 0) s *= PLAYER.novaSlowMul
  return s
}
// Authoritative attack timings for the current attack (incl. boss phase-2 windup mul).
// Exported so the state machine, bot, and view all use the same durations for
// transitions, counterplay, clip stretching, and telegraph fill.
export function enemyAttackTiming(e: Enemy, sim: Sim): { windup: number; active: number; recover: number } {
  const base = e.attack === 'rush' ? BOSS.rushWindup
    : e.attack === 'slam' ? BOSS.slamWindup
    : e.attack === 'volley' ? 0.5
    : e.def.windup
  return {
    windup: e.kind === 'barrow' && sim.phase2 ? base * BOSS.p2WindupMul : base,
    active: e.attack === 'rush' ? BOSS.rushActive
      : e.attack === 'slam' || e.attack === 'volley' || e.attack === 'bolt' ? 0.05
      : e.def.active,
    recover: e.attack === 'rush' ? BOSS.rushRecover : e.def.recover,
  }
}

export const ENEMY_MELEE_HALF_ANGLE = Math.PI / 3

// Authoritative strike/swing danger shape. The view draws this sector and the
// contact resolver below consumes the same range + half-angle.
export function enemyMeleeThreat(e: Enemy): { range: number; halfAngle: number } {
  return {
    range: e.attack === 'strike' ? e.def.attackRange + 1.6 : e.def.attackRange,
    halfAngle: ENEMY_MELEE_HALF_ANGLE,
  }
}

function stepEnemy(sim: Sim, e: Enemy, dt: number): void {
  if (e.state === 'dead') { e.t += dt; return }
  if (e.hurtT > 0) e.hurtT -= dt
  if (e.slowT > 0) e.slowT -= dt
  if (e.slamCd > 0) e.slamCd -= dt
  if (e.volleyCd > 0) e.volleyCd -= dt
  if (e.rushCd > 0) e.rushCd -= dt
  e.t += dt

  const d = dist(e.x, e.z, sim.px, sim.pz)
  const playerAlive = !sim.dead

  // boss phase check
  if (e.kind === 'barrow' && !sim.phase2 && e.hp <= e.maxHp * BOSS.phase2At) {
    sim.phase2 = true
    sim.events.push({ t: 'bossPhase', n: 2 })
  }

  const moveToward = (tx: number, tz: number, mul = 1): void => {
    const [dx, dz] = norm(tx - e.x, tz - e.z)
    const [nx, nz] = moveCircle(sim, e.x, e.z, dx * enemySpeed(e, sim) * mul * dt, dz * enemySpeed(e, sim) * mul * dt, false)
    e.x = nx; e.z = nz
    if (dx !== 0 || dz !== 0) { e.faceX = dx; e.faceZ = dz }
  }

  switch (e.state) {
    case 'idle':
      if (playerAlive && d <= e.def.aggro) { e.state = 'chase'; e.t = 0; sim.events.push({ t: 'aggro', id: e.id }) }
      break
    case 'return':
      moveToward(e.homeX, e.homeZ)
      if (dist(e.x, e.z, e.homeX, e.homeZ) < 0.4) { e.state = 'idle'; e.t = 0; e.hp = e.maxHp }
      break
    case 'chase': {
      if (!playerAlive) { e.state = 'return'; e.t = 0; break }
      if (e.kind !== 'barrow' && (dist(e.x, e.z, e.homeX, e.homeZ) > e.def.leash || dist(sim.px, sim.pz, e.homeX, e.homeZ) > e.def.leash + e.def.aggro * 0.5)) { e.state = 'return'; e.t = 0; break }
      // pick attack
      if (e.kind === 'barrow') {
        if (sim.phase2 && d >= BOSS.volleyMinRange && e.volleyCd <= 0) {
          e.state = 'windup'; e.t = 0; e.attack = 'volley'
          e.lockX = sim.px; e.lockZ = sim.pz
          const [lx, lz] = norm(e.lockX - e.x, e.lockZ - e.z)
          e.faceX = lx; e.faceZ = lz
          sim.events.push({ t: 'tele', id: e.id, s: 'volley' })
          break
        }
        if (d >= BOSS.rushMinRange && d <= BOSS.rushMaxRange && e.rushCd <= 0) {
          e.state = 'windup'; e.t = 0; e.attack = 'rush'
          const [lx, lz] = norm(sim.px - e.x, sim.pz - e.z)
          e.lockX = lx; e.lockZ = lz; e.faceX = lx; e.faceZ = lz
          sim.events.push({ t: 'tele', id: e.id, s: 'rush' })
          break
        }
        if (d <= BOSS.slamRadius * 0.8 && e.slamCd <= 0) {
          e.state = 'windup'; e.t = 0; e.attack = 'slam'
          sim.events.push({ t: 'tele', id: e.id, s: 'slam' })
          break
        }
        if (d <= e.def.attackRange) {
          e.state = 'windup'; e.t = 0; e.attack = 'swing'
          const [lx, lz] = norm(sim.px - e.x, sim.pz - e.z)
          e.lockX = lx; e.lockZ = lz; e.faceX = lx; e.faceZ = lz
          sim.events.push({ t: 'tele', id: e.id, s: 'swing' })
          break
        }
        moveToward(sim.px, sim.pz)
        break
      }
      if (e.def.melee) {
        if (d <= e.def.attackRange) {
          e.state = 'windup'; e.t = 0; e.attack = 'strike'
          const [lx, lz] = norm(sim.px - e.x, sim.pz - e.z)
          e.lockX = lx; e.lockZ = lz; e.faceX = lx; e.faceZ = lz
          sim.events.push({ t: 'tele', id: e.id, s: 'strike' })
        } else moveToward(sim.px, sim.pz)
      } else {
        // ranged: hold band, retreat if crowded, cast when in range
        if (d < e.def.preferRange - 2) moveToward(sim.px, sim.pz, -0.9)
        else if (d > e.def.attackRange) moveToward(sim.px, sim.pz)
        else {
          e.state = 'windup'; e.t = 0; e.attack = 'bolt'
          e.lockX = sim.px; e.lockZ = sim.pz
          const [fx, fz] = norm(sim.px - e.x, sim.pz - e.z)
          e.faceX = fx; e.faceZ = fz
          sim.events.push({ t: 'tele', id: e.id, s: 'bolt' })
        }
      }
      break
    }
    case 'windup': {
      const w = enemyAttackTiming(e, sim).windup
      if (e.t >= w) {
        e.state = 'active'; e.t = 0; e.contactDone = false
        if (e.attack === 'bolt') {
          const [dx, dz] = norm(e.lockX - e.x, e.lockZ - e.z)
          sim.projs.push({
            id: sim.nextId++,
            x: e.x + dx * 0.6, z: e.z + dz * 0.6,
            vx: dx * e.def.projSpeed, vz: dz * e.def.projSpeed,
            ttl: 2.2, dmg: enemyDamage(e), from: 'enemy', r: 0.3,
          })
          sim.events.push({ t: 'ebolt', id: e.id })
        } else if (e.attack === 'volley') {
          // Fire along the position captured when the windup began. Re-aiming here
          // would let the fan track through its tell and invalidate sidestep counterplay.
          const [bx, bz] = norm(e.lockX - e.x, e.lockZ - e.z)
          const base = Math.atan2(bx, bz)
          const spread = (BOSS.volleySpreadDeg * Math.PI) / 180
          for (let i = 0; i < BOSS.volleyCount; i++) {
            const a = base - spread / 2 + (spread * i) / (BOSS.volleyCount - 1)
            sim.projs.push({
              id: sim.nextId++,
              x: e.x + Math.sin(a) * 0.8, z: e.z + Math.cos(a) * 0.8,
              vx: Math.sin(a) * BOSS.volleyProjSpeed, vz: Math.cos(a) * BOSS.volleyProjSpeed,
              ttl: BOSS.volleyProjTtl, dmg: BOSS.volleyDmg, from: 'enemy', r: 0.3,
            })
          }
          e.volleyCd = BOSS.volleyCd
          sim.events.push({ t: 'volley', id: e.id })
        } else if (e.attack === 'slam') {
          sim.events.push({ t: 'slam', id: e.id, x: e.x, z: e.z })
          if (dist(e.x, e.z, sim.px, sim.pz) <= BOSS.slamRadius + PLAYER.radius) {
            hurtPlayer(sim, BOSS.slamDmg, e, false)
          }
          e.slamCd = BOSS.slamCd
        } else if (e.attack === 'rush') {
          e.rushCd = BOSS.rushCd
          sim.events.push({ t: 'rush', id: e.id, x: e.x, z: e.z })
        }
      }
      break
    }
    case 'active': {
      const activeT = enemyAttackTiming(e, sim).active
      if (e.attack === 'strike' || e.attack === 'swing') {
        // melee contact during active window, along locked dir
        if (!e.contactDone) {
          const threat = enemyMeleeThreat(e)
          const playerDist = dist(e.x, e.z, sim.px, sim.pz)
          const [tx, tz] = norm(sim.px - e.x, sim.pz - e.z)
          const inArc = playerDist <= 1e-6
            || tx * e.lockX + tz * e.lockZ >= Math.cos(threat.halfAngle)
          if (playerDist <= threat.range + PLAYER.radius && inArc) {
            hurtPlayer(sim, enemyDamage(e), e, true)
            e.contactDone = true
          }
        }
        if (e.attack === 'strike') {
          // lunge step
          const [nx, nz] = moveCircle(sim, e.x, e.z, e.lockX * 6 * dt, e.lockZ * 6 * dt, false)
          e.x = nx; e.z = nz
        }
      }
      if (e.attack === 'rush' && e.state === 'active') {
        const [nx, nz] = moveCircle(
          sim, e.x, e.z,
          e.lockX * BOSS.rushSpeed * dt, e.lockZ * BOSS.rushSpeed * dt,
          false,
        )
        e.x = nx; e.z = nz
        if (!e.contactDone && dist(e.x, e.z, sim.px, sim.pz) <= e.def.radius + PLAYER.radius + 0.25) {
          hurtPlayer(sim, BOSS.rushDmg, e, true)
          e.contactDone = true
        }
      }
      if (e.state === 'active' && e.t >= activeT) { e.state = 'recover'; e.t = 0 }
      break
    }
    case 'recover':
      if (e.t >= enemyAttackTiming(e, sim).recover) { e.state = 'chase'; e.t = 0 }
      break
  }
}

// ---------- projectiles ----------
function stepProjectiles(sim: Sim, dt: number): void {
  for (const p of sim.projs) {
    const previous = { x: p.x, z: p.z }
    p.x += p.vx * dt
    p.z += p.vz * dt
    p.ttl -= dt
    if (p.ttl <= 0) { p.ttl = -1; continue }
    if (!walkable(p.x, p.z, p.r) || !passesRocks(previous, p, 0.7)) { p.ttl = -1; sim.events.push({ t: 'projHit', x: p.x, z: p.z }); continue }
    if (p.from === 'player') {
      for (const e of sim.enemies) {
        if (e.state === 'dead') continue
        if (dist(p.x, p.z, e.x, e.z) <= p.r + e.def.radius) {
          hurtEnemy(sim, e, p.dmg)
          p.ttl = -1
          sim.events.push({ t: 'projHit', x: p.x, z: p.z })
          break
        }
      }
    } else {
      if (dist(p.x, p.z, sim.px, sim.pz) <= p.r + PLAYER.radius) {
        const outcome = hurtPlayer(sim, p.dmg, null, true)
        if (outcome === 'parry') {
          p.from = 'player'
          p.vx *= -PLAYER.parryReflectSpeedMul
          p.vz *= -PLAYER.parryReflectSpeedMul
          p.dmg = playerDamageValue(sim, PLAYER.parryReflectDmg)
          p.ttl = Math.max(p.ttl, 1.5)
          sim.events.push({ t: 'reflect', id: p.id, x: p.x, z: p.z })
        } else {
          p.ttl = -1
          sim.events.push({ t: 'projHit', x: p.x, z: p.z })
        }
      }
    }
  }
  sim.projs = sim.projs.filter(p => p.ttl > 0)
}

// The prompt and the authoritative interact tick use the same reach and progression checks.
export function shrineAt(sim: Sim) {
  return ZONE.shrines.find(sh => dist(sim.px, sim.pz, sh.x, sh.z) <= 1.8)
}

export function canEquipCheckpointWeapon(sim: Sim): boolean {
  return !sim.dead && sim.atk === 'idle' && sim.dodgeT < 0 && sim.parryT < 0 && sim.sipT < 0
    && sim.bossState !== 'active' && !sim.pockets.some(p => p.state === 'active') && !!shrineAt(sim)
}

export function equipCheckpointWeapon(sim: Sim, classId: ClassDef['id']): boolean {
  const next = CLASSES.find(c => c.id === classId)
  if (!next || !canEquipCheckpointWeapon(sim)) return false
  if (next === sim.cls) return true

  const maxHp = sim.maxHp + next.hp - sim.cls.hp
  sim.hp = (sim.hp / sim.maxHp) * maxHp
  sim.skillCd = (Math.max(0, sim.skillCd) / sim.cls.skillCd) * next.skillCd
  sim.maxHp = maxHp
  sim.cls = next
  return true
}

export function canRingBell(sim: Sim): boolean {
  return !sim.victory && sim.bossState === 'dead' && inRect(ZONE.victoryTrigger, sim.px, sim.pz)
    && sim.pockets.some(p => p.id === 'p3' && p.state === 'cleared')
}

// ---------- world triggers ----------
function stepTriggers(sim: Sim, interact: boolean): void {
  for (const pd of ZONE.pockets) {
    const ps = sim.pockets.find(p => p.id === pd.id)!
    if (pd.zone === 2 && sim.bossState !== 'dead') continue
    if (ps.state === 'idle' && inRect(pd.trigger, sim.px, sim.pz)) {
      ps.state = 'active'
      for (const s of pd.spawns) spawnEnemy(sim, s.kind, s.x, s.z, pd.id, s.elite === true)
      sim.events.push({ t: 'pocketStart', s: pd.id })
    }
  }
  if (sim.gateOpen && sim.bossState === 'unspawned' && inRect(ZONE.arenaTrigger, sim.px, sim.pz)) {
    sim.bossState = 'active'
    spawnEnemy(sim, 'barrow', ZONE.bossSpawn.x, ZONE.bossSpawn.z, null)
    sim.events.push({ t: 'bossSpawn' })
    sim.events.push({ t: 'arenaLock' })
  }
  if (!sim.zone2Seen && sim.bossState === 'dead' && inRect(ZONE.millLane, sim.px, sim.pz)) {
    sim.zone2Seen = true
    sim.events.push({ t: 'zone2' })
  }
  if (interact && canRingBell(sim)) {
    sim.victory = true
    sim.events.push({ t: 'victory' })
  }
}

// ---------- respawn / death ----------
export function respawn(sim: Sim): void {
  if (!sim.dead) return
  const landing = checkpointLanding(sim.checkpoint)
  sim.px = landing.x; sim.pz = landing.z
  sim.hp = sim.maxHp
  sim.roadRun = 0
  sim.flasks = PLAYER.flaskMax
  sim.dead = false
  sim.invulnT = 1
  sim.atk = 'idle'; sim.atkT = 0; sim.dodgeT = -1; sim.sipT = -1; sim.skillCd = 0
  sim.parryT = -1; sim.parryCd = 0
  sim.projs = []
  // reset non-cleared pockets + boss
  for (const p of sim.pockets) if (p.state === 'active') p.state = 'idle'
  sim.enemies = sim.enemies.filter(e => {
    if (e.pocket !== null) {
      const ps = sim.pockets.find(q => q.id === e.pocket)!
      return ps.state === 'cleared' && e.state === 'dead'
    }
    return e.kind !== 'barrow'
  })
  if (sim.bossState === 'active') { sim.bossState = 'unspawned'; sim.phase2 = false }
  sim.events.push({ t: 'respawn' })
}

// ---------- objective ----------
export function objectiveTarget(sim: Sim): V2 & { label: string } {
  const p1 = sim.pockets.find(p => p.id === 'p1')!
  const p2 = sim.pockets.find(p => p.id === 'p2')!
  const p3 = sim.pockets.find(p => p.id === 'p3')!
  const target = (id: string, label: string) => {
    const foe = sim.enemies.find(e => e.pocket === id && e.state !== 'dead')
    return { ...(foe ? { x: foe.x, z: foe.z } : fixtureAnchor(id)), label }
  }
  if (p1.state !== 'cleared') return target('p1', 'Clear the trail at the Grey Strand signpost')
  if (p2.state !== 'cleared') return target('p2', 'Secure the grain road outside the waystation')
  if (sim.bossState !== 'dead') return { ...ZONE.bossSpawn, label: sim.bossState === 'active'
    ? 'Defeat the Barrow Knight on the far bank' : 'Cross Rillford ford and confront the Barrow Knight' }
  if (p3.state !== 'cleared') return target('p3', 'Drive the drowned from the sluice road north of Rillford')
  return { ...fixtureAnchor('victory'), label: sim.victory ? 'The grain road is open' : 'Return to Rillford and ring the bell' }
}
export function objective(sim: Sim): string { return objectiveTarget(sim).label }

// ---------- main step ----------
export function step(sim: Sim, inp: Input): SimEvent[] {
  sim.events = []
  if (sim.dead) {
    sim.tick++
    sim.time += SIM_DT
    return sim.events
  }
  const dt = SIM_DT
  stepPlayer(sim, inp, dt)
  stepTriggers(sim, inp.interact)
  for (const e of sim.enemies) stepEnemy(sim, e, dt)
  // enemy-player separation: enemies press to the player's edge, never inside it
  for (const e of sim.enemies) {
    if (e.state === 'dead') continue
    const dx = e.x - sim.px, dz = e.z - sim.pz
    const minD = e.def.radius + PLAYER.radius + 0.05
    const d = Math.hypot(dx, dz)
    if (d > 1e-6 && d < minD) {
      const push = minD - d
      const [ex2, ez2] = moveCircle(sim, e.x, e.z, (dx / d) * push, (dz / d) * push, false)
      e.x = ex2; e.z = ez2
    }
  }
  // enemy-enemy separation: no stacked mobs (combat readability)
  for (let i = 0; i < sim.enemies.length; i++) {
    const a = sim.enemies[i]!
    if (a.state === 'dead') continue
    for (let j = i + 1; j < sim.enemies.length; j++) {
      const b = sim.enemies[j]!
      if (b.state === 'dead') continue
      const dx = b.x - a.x, dz = b.z - a.z
      const minD = a.def.radius + b.def.radius + 0.12
      const d = Math.hypot(dx, dz)
      if (d > 1e-6 && d < minD) {
        const push = (minD - d) / 2
        const ux = dx / d, uz = dz / d
        const [ax2, az2] = moveCircle(sim, a.x, a.z, -ux * push, -uz * push, false)
        a.x = ax2; a.z = az2
        const [bx2, bz2] = moveCircle(sim, b.x, b.z, ux * push, uz * push, false)
        b.x = bx2; b.z = bz2
      }
    }
  }
  stepProjectiles(sim, dt)
  sim.tick++
  sim.time += dt
  return sim.events
}

// ---------- hashing (regression determinism) ----------
export function simHash(sim: Sim): number {
  const h = new Hasher()
  h.add(sim.tick)
  h.add(sim.px); h.add(sim.pz); h.add(sim.roadRun); h.add(sim.hp); h.add(sim.flasks)
  h.add(sim.parryT); h.add(sim.parryCd)
  h.add(sim.souls); h.add(sim.level)
  h.add(sim.inventory.owned.includes('mourning-edge') ? 1 : 0)
  h.add(sim.inventory.owned.includes('barrow-heart') ? 1 : 0)
  h.add(sim.inventory.owned.includes('barrow-crown') ? 1 : 0)
  h.add(sim.inventory.owned.includes('drowned-idol') ? 1 : 0)
  h.add(
    sim.inventory.equipped.relic === 'mourning-edge' ? 1
    : sim.inventory.equipped.relic === 'barrow-heart' ? 2
    : sim.inventory.equipped.relic === 'barrow-crown' ? 3
    : sim.inventory.equipped.relic === 'drowned-idol' ? 4
    : 0
  )
  h.add(sim.gateOpen ? 1 : 0)
  h.add(sim.bossState === 'dead' ? 1 : 0)
  h.add(sim.enemies.length)
  for (const e of sim.enemies) {
    h.add(e.x); h.add(e.z); h.add(e.hp)
    h.add(['idle', 'chase', 'windup', 'active', 'recover', 'return', 'dead'].indexOf(e.state))
    h.add(e.elite ? 1 : 0)
  }
  h.add(sim.projs.length)
  for (const p of sim.projs) { h.add(p.x); h.add(p.z) }
  return h.digest()
}

export { walkable, ZONE, PLAYER, CLASSES, BOSS }
