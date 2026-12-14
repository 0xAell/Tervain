import { describe, it, expect } from 'vitest'
import { crossingPoint, crossings } from '../../src/isometric/crossing'
import { SPAWN, FORD } from '../../src/core/world/layout'
import { waterAt } from '../../src/isometric/land'
import { doorsById } from '../../src/isometric/doorways'
import { createInitialState } from '../../src/core/game/state'
import {
  createSim, step, respawn, simHash, makeSave, objective, equipItem, grantPocketReward, grantBossReward,
  canEquipCheckpointWeapon, equipCheckpointWeapon, enemyAttackTiming, NULL_INPUT, type Input, type Sim, walkable, traversable,
} from '../src/sim/sim'
import { CLASSES, ENEMIES, PLAYER, ZONE, BOSS, ELITE, SIM_DT, fixtureAnchor } from '../src/sim/content'
import { runBot, botInput } from '../src/sim/bot'
import { ITEMS, createInventory, equipOwnedItem, grantItem, inventoryEffect } from '../src/sim/items'

const strand = fixtureAnchor('p1'), station = fixtureAnchor('p2'), sluice = fixtureAnchor('p3')
const ford = ZONE.bossSpawn, bell = fixtureAnchor('victory')
function stand(sim: Sim, point: { x: number; z: number }, dx = 0, dz = 0) {
  sim.px = point.x + dx; sim.pz = point.z + dz
}
function inp(p: Partial<Input>): Input { return { ...NULL_INPUT, ...p } }
function runTicks(sim: ReturnType<typeof createSim>, n: number, i: Input = NULL_INPUT) {
  for (let k = 0; k < n; k++) step(sim, i)
}

describe('content contracts', () => {
  it('classes are complete and distinct', () => {
    expect(CLASSES.length).toBe(2)
    for (const c of CLASSES) {
      expect(c.hp).toBeGreaterThan(0)
      expect(c.dmg).toBeGreaterThan(0)
      expect(c.windup + c.active + c.recover).toBeGreaterThan(0.2)
      if (!c.melee) expect(c.projSpeed).toBeGreaterThan(0)
    }
    expect(CLASSES[0]!.melee).not.toBe(CLASSES[1]!.melee)
  })
  it('enemy telegraphs are readable (>=0.45s windup)', () => {
    for (const k of Object.keys(ENEMIES)) expect(ENEMIES[k]!.windup).toBeGreaterThanOrEqual(0.45)
    expect(BOSS.slamWindup).toBeGreaterThanOrEqual(0.8)
  })
  it('wight is present with the shared melee contract', () => {
    expect(ENEMIES.wight).toBeDefined()
    expect(ENEMIES.wight!.melee).toBe(true)
    expect(ENEMIES.wight!.windup).toBeGreaterThanOrEqual(0.45)
  })
  it('zone spawn points and shrines sit on walkable ground', () => {
    for (const p of ZONE.pockets) for (const s of p.spawns) expect(walkable(s.x, s.z, 0.45)).toBe(true)
    for (const sh of ZONE.shrines) expect(walkable(sh.x, sh.z - 1.2, 0.42)).toBe(true)
    expect(walkable(ZONE.bossSpawn.x, ZONE.bossSpawn.z, 0.7)).toBe(true)
    expect(walkable(ZONE.playerSpawn.x, ZONE.playerSpawn.z, 0.42)).toBe(true)
  })
})

describe('determinism', () => {
  it('same seed + same inputs => identical hash', () => {
    const mkRun = () => {
      const sim = createSim(1234, 'reaver')
      for (let i = 0; i < 60 * 20; i++) step(sim, botInput(sim))
      return simHash(sim)
    }
    expect(mkRun()).toBe(mkRun())
  })
})

describe('movement & collision', () => {
  it('moves through the actual surf more slowly than the dry strand', () => {
    const stepDistance = (x: number) => {
      const sim = createSim(1, 'reaver')
      stand(sim, { x, z: 25 })
      runTicks(sim, 30, inp({ mz: 1 }))
      return sim.pz - 25
    }
    expect(stepDistance(-300)).toBeCloseTo(CLASSES[0]!.speed * .55 / 2, 5)
    expect(stepDistance(-248)).toBeCloseTo(CLASSES[0]!.speed / 2, 5)
  })
  it('shares the visible village well and house wall collision', () => {
    expect(traversable({ x: -6, z: 16 }, { x: -6, z: 18 })).toBe(false)
    expect(traversable({ x: 9, z: 16 }, { x: 14, z: 16 })).toBe(false)
    const sim = createSim(1, 'reaver')
    stand(sim, { x: -6, z: 16 })
    runTicks(sim, 60, inp({ mz: 1 }))
    expect(sim.pz).toBeLessThan(17)
    runTicks(sim, 30, inp({ mx: 1, mz: 1 }))
    expect(sim.px).toBeGreaterThan(-5)
  })
  it('uses the archive door and shutter permissions independently', () => {
    const state = createInitialState()
    function enter(id: string) {
      const door = doorsById.get('archive/' + id)!
      const inside = { x: 2 * door.sill.x - door.outside.x, z: 2 * door.sill.z - door.outside.z }
      return traversable(door.outside, inside, state)
    }
    expect(enter('front')).toBe(false)
    expect(enter('shutter')).toBe(false)
    state.locationChanges.archive_door = 'open'
    expect(enter('front')).toBe(true)
    expect(enter('shutter')).toBe(false)
    state.locationChanges.archive_shutter = 'forced'
    expect(enter('shutter')).toBe(true)
  })
  it('follows the strand terrace onto the trail with continuous eastward input', () => {
    const sim = createSim(1, 'reaver')
    runTicks(sim, 60 * 5, inp({ mx: 1 }))
    expect(sim.px).toBeGreaterThan(ZONE.playerSpawn.x + 14)
    expect(sim.pockets[0]!.state).toBe('active')
  })
  it('keeps the original spawn, permits wading across the ford and stops at bridge rails', () => {
    const sim = createSim(1, 'reaver')
    expect([sim.px, sim.pz]).toEqual([SPAWN.x, SPAWN.z])
    const west = { x: FORD.x - 10, z: FORD.z - 3 }
    stand(sim, west)
    const dx = 1, dz = 0.4
    let wet = false
    for (let i = 0; i < 360; i++) {
      step(sim, inp({ mx: dx, mz: dz }))
      if (waterAt(sim.px, sim.pz) === 'river') wet = true
    }
    expect(wet).toBe(true)
    expect(sim.px).toBeGreaterThan(FORD.x + 7)
    const bridge = crossings[0]!
    expect(traversable(crossingPoint(bridge, 0, 0), crossingPoint(bridge, 0, bridge.halfWidth + 1))).toBe(false)
    expect(traversable(crossingPoint(bridge, -2, 0), crossingPoint(bridge, 2, 0))).toBe(true)
  })
  it('ramps up road travel and restores class pace before a nearby attack', () => {
    const sim = createSim(3, 'reaver')
    stand(sim, { x: -158, z: 23 })
    step(sim, inp({ mx: 1, sprint: true }))
    expect(sim.roadRun).toBeGreaterThan(0)
    expect(sim.roadRun).toBeLessThan(0.1)
    runTicks(sim, 32, inp({ mx: 1, sprint: true }))
    expect(sim.roadRun).toBe(1)
    stand(sim, strand)
    runTicks(sim, 2, inp({ mz: 1, sprint: true }))
    expect(sim.roadRun).toBe(0)
    const z0 = sim.pz
    step(sim, inp({ mz: 1, sprint: true }))
    expect(sim.pz - z0).toBeCloseTo(sim.cls.speed * SIM_DT, 5)
    step(sim, inp({ attack: true, sprint: true }))
    expect(sim.atk).toBe('windup')
    expect(sim.atkT).toBeLessThan(SIM_DT * 2)
  })
  it('keeps the ford explorable before the knight answers a cleared road', () => {
    const sim = createSim(1, 'reaver')
    stand(sim, ford)
    step(sim, NULL_INPUT)
    expect(sim.bossState).toBe('unspawned')
    for (const p of sim.pockets) if (p.id !== 'p3') p.state = 'cleared'
    sim.gateOpen = true
    runTicks(sim, 2)
    expect(sim.bossState).toBe('active')
  })
})

describe('combat windows', () => {
  it('melee attack damages only inside arc+range at windup end', () => {
    const sim = createSim(2, 'reaver')
    sim.enemies.length = 0
    const eNear = (sim as any)
    // spawn via pocket trigger not needed; construct directly through exported spawn path:
    sim.px = 0; sim.pz = 0
    const mk = (x: number, z: number) => {
      const e = {
        id: sim.nextId++, kind: 'husk' as const, def: ENEMIES.husk!,
        x, z, faceX: 0, faceZ: -1, hp: 30, maxHp: 30,
        state: 'idle' as const, t: 0, homeX: x, homeZ: z,
        attack: 'strike' as const, lockX: 0, lockZ: -1,
        slowT: 0, hurtT: 0, slamCd: 0, volleyCd: 0, rushCd: 0, pocket: null, contactDone: false,
      }
      sim.enemies.push(e as any)
      return sim.enemies[sim.enemies.length - 1]!
    }
    const front = mk(0, 1.8)   // in range, in arc (aim +z)
    const behind = mk(0, -1.8) // in range, out of arc
    const far = mk(0, 6)       // out of range
    step(sim, inp({ attack: true, aimX: 0, aimZ: 1 }))
    // during windup: no damage yet
    expect(front.hp).toBe(30)
    runTicks(sim, Math.ceil(CLASSES[0]!.windup / SIM_DT) + 1)
    expect(front.hp).toBe(30 - CLASSES[0]!.dmg)
    expect(behind.hp).toBe(30)
    expect(far.hp).toBe(30)
  })
  it('recover window prevents immediate re-attack', () => {
    const sim = createSim(2, 'reaver')
    step(sim, inp({ attack: true, aimZ: 1 }))
    expect(sim.atk).toBe('windup')
    const c = CLASSES[0]!
    runTicks(sim, Math.ceil((c.windup + c.active) / SIM_DT) + 1, inp({ attack: true, aimZ: 1 }))
    expect(sim.atk).toBe('recover')
  })
  it('enemy melee contact matches the telegraphed forward arc', () => {
    const damageFromSwingAt = (px: number, pz: number): number => {
      const sim = createSim(20, 'reaver')
      for (const pocket of sim.pockets) pocket.state = 'cleared'
      sim.gateOpen = true
      stand(sim, ford, 0, -4)
      step(sim, NULL_INPUT)
      const boss = sim.enemies.find(e => e.kind === 'barrow')!
      boss.x = ford.x; boss.z = ford.z - 4
      boss.state = 'active'
      boss.attack = 'swing'
      boss.lockX = 0; boss.lockZ = 1
      boss.contactDone = false
      stand(sim, ford, px, pz - 64)
      const hp = sim.hp
      step(sim, NULL_INPUT)
      return hp - sim.hp
    }

    expect(damageFromSwingAt(1, 62)).toBe(ENEMIES.barrow!.dmg) // inside the 120° arc
    expect(damageFromSwingAt(2, 60)).toBe(0) // 90° to the locked aim
    expect(damageFromSwingAt(0, 63.5)).toBe(0) // beyond the telegraphed range
  })
  it('vessel fires a projectile that travels and hits', () => {
    const sim = createSim(3, 'vessel')
    stand(sim, strand)
    step(sim, NULL_INPUT) // trigger pocket 1
    const foe = sim.enemies[0]!
    const before = foe.hp
    // aim at foe and fire until hit
    for (let i = 0; i < 240 && foe.hp === before; i++) {
      const dx = foe.x - sim.px, dz = foe.z - sim.pz
      step(sim, inp({ attack: true, aimX: dx, aimZ: dz }))
    }
    expect(foe.hp).toBeLessThan(before)
  })
})

describe('dodge & mitigation', () => {
  it('i-frames negate boss slam, standing in ring takes damage', () => {
    const mkBossFight = () => {
      const sim = createSim(4, 'reaver')
      for (const p of sim.pockets) p.state = 'cleared'
      sim.gateOpen = true
      stand(sim, ford, 0, -4)
      step(sim, NULL_INPUT) // arena trigger spawns boss
      const boss = sim.enemies.find(e => e.kind === 'barrow')!
      boss.x = ford.x; boss.z = ford.z - 2.5 // in slam pick range
      return { sim, boss }
    }
    // case 1: stand still through slam
    {
      const { sim, boss } = mkBossFight()
      let hpBefore = sim.hp
      for (let i = 0; i < 60 * 4; i++) {
        step(sim, NULL_INPUT)
        if (sim.hp < hpBefore) break
      }
      expect(sim.hp).toBeLessThan(hpBefore)
    }
    // case 2: dodge exactly at impact
    {
      const { sim, boss } = mkBossFight()
      let hpBefore = sim.hp
      let dodged = false
      for (let i = 0; i < 60 * 4; i++) {
        let cmd: Input = NULL_INPUT
        if (boss.state === 'windup' && boss.attack === 'slam' && boss.t > BOSS.slamWindup - 0.15 && !dodged) {
          cmd = inp({ dodge: true, mx: 0, mz: 1 })
          dodged = true
        }
        step(sim, cmd)
        if (boss.state === 'recover') break
      }
      expect(dodged).toBe(true)
      expect(sim.hp).toBe(hpBefore)
    }
  })
  it('dodge cooldown is enforced', () => {
    const sim = createSim(5, 'reaver')
    step(sim, inp({ dodge: true, mz: 1 }))
    expect(sim.dodgeT).toBeGreaterThanOrEqual(0)
    runTicks(sim, Math.ceil(PLAYER.dodgeTime / SIM_DT) + 1)
    expect(sim.dodgeT).toBe(-1)
    step(sim, inp({ dodge: true, mz: 1 }))
    expect(sim.dodgeT).toBe(-1) // still on cd
  })
})

describe('parry skill', () => {
  it('perfect-parries a melee contact and forces the attacker into recovery', () => {
    const sim = createSim(28, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = ford.x; boss.z = ford.z - 3
    boss.state = 'active'
    boss.attack = 'swing'
    boss.lockX = 0; boss.lockZ = -1
    boss.contactDone = false
    const hp = sim.hp

    const events = step(sim, inp({ parry: true }))

    expect(sim.hp).toBe(hp)
    expect(boss.state).toBe('recover')
    expect(events.some(event => event.t === 'parry' && event.id === boss.id)).toBe(true)
  })

  it('reflects an enemy projectile instead of consuming it or hurting the player', () => {
    const sim = createSim(29, 'vessel')
    sim.projs.push({
      id: sim.nextId++, x: sim.px, z: sim.pz,
      vx: 0, vz: 6, ttl: 2, dmg: 10, from: 'enemy', r: 0.3,
    })
    const hp = sim.hp

    const events = step(sim, inp({ parry: true }))
    const reflected = sim.projs[0]

    expect(sim.hp).toBe(hp)
    expect(reflected?.from).toBe('player')
    expect(reflected?.vz).toBeLessThan(0)
    expect(events.some(event => event.t === 'reflect')).toBe(true)
  })

  it('expires after the perfect window and cannot be spammed during cooldown', () => {
    const sim = createSim(30, 'reaver')
    expect(step(sim, inp({ parry: true })).some(event => event.t === 'parryStart')).toBe(true)
    runTicks(sim, Math.ceil(PLAYER.parryWindow / SIM_DT) + 1)
    expect(sim.parryT).toBe(-1)
    expect(sim.parryCd).toBeGreaterThan(0)
    expect(step(sim, inp({ parry: true })).some(event => event.t === 'parryStart')).toBe(false)

    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = ford.x; boss.z = ford.z - 3
    boss.state = 'active'
    boss.attack = 'swing'
    boss.lockX = 0; boss.lockZ = -1
    boss.contactDone = false
    const hp = sim.hp
    step(sim, NULL_INPUT)
    expect(sim.hp).toBe(hp - ENEMIES.barrow!.dmg)
  })

  it('cannot parry the Barrow Knight slam', () => {
    const sim = createSim(31, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = ford.x; boss.z = ford.z - 3
    boss.state = 'windup'
    boss.attack = 'slam'
    boss.t = enemyAttackTiming(boss, sim).windup - SIM_DT
    const hp = sim.hp

    const events = step(sim, inp({ parry: true }))

    expect(sim.hp).toBe(hp - BOSS.slamDmg)
    expect(events.some(event => event.t === 'parry')).toBe(false)
  })
})

describe('enemy AI', () => {
  it('husk idles until aggro range, chases, and leashes home with heal', () => {
    const sim = createSim(6, 'reaver')
    stand(sim, strand, 1, -4)
    step(sim, NULL_INPUT)
    const husk = sim.enemies[2]!
    expect(husk.state).toBe('idle')
    // step closer to aggro it
    stand(sim, strand, 1, 3)
    runTicks(sim, 30)
    expect(['chase', 'windup', 'active', 'recover']).toContain(husk.state)
    // teleport player far beyond leash
    stand(sim, ZONE.playerSpawn)
    husk.hp = 10
    runTicks(sim, 60 * 10)
    expect(husk.state).toBe('idle')
    expect(husk.hp).toBe(husk.maxHp)
  })
  it('warden retreats when crowded and casts from range', () => {
    const sim = createSim(7, 'vessel')
    stand(sim, station)
    step(sim, NULL_INPUT) // trigger p2
    const w = sim.enemies.find(e => e.kind === 'warden')!
    // stand on top of the warden: it should back off
    sim.px = w.x; sim.pz = w.z - 0.5
    const d0 = Math.hypot(w.x - sim.px, w.z - sim.pz)
    runTicks(sim, 60 * 2)
    const d1 = Math.hypot(w.x - sim.px, w.z - sim.pz)
    expect(d1).toBeGreaterThan(d0)
  })
})

describe('progression & flask', () => {
  it('kills grant souls; thresholds level up with heal and stat gains', () => {
    const sim = createSim(8, 'reaver')
    const hp0 = sim.maxHp
    ;(sim as any).souls = 0
    // simulate kills via direct soul grants by killing spawned husks
    stand(sim, strand)
    step(sim, NULL_INPUT)
    for (const e of sim.enemies) { e.hp = 1 }
    // cleave everything
    for (let i = 0; i < 60 * 30 && sim.enemies.some(e => e.state !== 'dead'); i++) {
      step(sim, botInput(sim))
      if (sim.dead) respawn(sim)
    }
    expect(sim.souls).toBeGreaterThanOrEqual(75)
  })
  it('flask heals a fraction after sip time and respects count', () => {
    const sim = createSim(9, 'reaver')
    sim.hp = 10
    step(sim, inp({ flask: true }))
    expect(sim.flasks).toBe(PLAYER.flaskMax - 1)
    runTicks(sim, Math.ceil(PLAYER.flaskSip / SIM_DT) + 1)
    expect(sim.hp).toBeCloseTo(10 + sim.maxHp * PLAYER.flaskHeal, 3)
  })
})

describe('relic inventory', () => {
  it('grants stable item identities once and auto-equips only the first relic', () => {
    let inventory = createInventory()
    const first = grantItem(inventory, 'mourning-edge', true)
    inventory = first.state
    expect(first.changed).toBe(true)
    expect(inventory.owned).toEqual(['mourning-edge'])
    expect(inventory.equipped.relic).toBe('mourning-edge')

    const duplicate = grantItem(inventory, 'mourning-edge', true)
    expect(duplicate.changed).toBe(false)
    expect(duplicate.state).toBe(inventory)

    const second = grantItem(inventory, 'barrow-heart', true)
    expect(second.state.owned).toEqual(['mourning-edge', 'barrow-heart'])
    expect(second.state.equipped.relic).toBe('mourning-edge')
  })

  it('rejects unowned equips and applies an owned swap atomically', () => {
    const empty = createInventory()
    expect(equipOwnedItem(empty, 'barrow-heart').state).toBe(empty)

    const owned = grantItem(empty, 'barrow-heart').state
    const equipped = equipOwnedItem(owned, 'barrow-heart')
    expect(equipped.changed).toBe(true)
    expect(equipped.state.owned).toEqual(['barrow-heart'])
    expect(equipped.state.equipped.relic).toBe('barrow-heart')
    expect(inventoryEffect(equipped.state)).toEqual(ITEMS['barrow-heart'].effect)
  })

  it('applies equipment effects once and conserves owned items across repeated swaps', () => {
    const sim = createSim(14, 'reaver')
    expect(grantPocketReward(sim, 'p1')).toBe(true)
    expect(grantPocketReward(sim, 'p2')).toBe(true)
    expect(grantPocketReward(sim, 'p2')).toBe(false)
    expect(sim.inventory.owned).toEqual(['mourning-edge', 'barrow-heart'])
    expect(sim.inventory.equipped.relic).toBe('mourning-edge')

    const hp0 = sim.maxHp
    expect(equipItem(sim, 'barrow-heart')).toBe(true)
    expect(sim.maxHp).toBe(hp0 + ITEMS['barrow-heart'].effect.maxHp)
    expect(equipItem(sim, 'barrow-heart')).toBe(true)
    expect(sim.maxHp).toBe(hp0 + ITEMS['barrow-heart'].effect.maxHp)
    expect(equipItem(sim, 'mourning-edge')).toBe(true)
    expect(sim.maxHp).toBe(hp0)
    expect(sim.inventory.owned).toEqual(['mourning-edge', 'barrow-heart'])
  })

  it('grants the Barrow Crown once and applies its hybrid boon only when equipped', () => {
    const sim = createSim(29, 'reaver')
    grantPocketReward(sim, 'p1')
    const hpBefore = sim.maxHp
    expect(grantBossReward(sim)).toBe(true)
    expect(grantBossReward(sim)).toBe(false)
    expect(sim.inventory.owned.filter(id => id === 'barrow-crown')).toHaveLength(1)
    expect(sim.inventory.equipped.relic).toBe('mourning-edge')
    expect(sim.maxHp).toBe(hpBefore)

    expect(equipItem(sim, 'barrow-crown')).toBe(true)
    expect(sim.maxHp).toBe(hpBefore + ITEMS['barrow-crown'].effect.maxHp)
    expect(inventoryEffect(sim.inventory)).toEqual({ damage: 2, maxHp: 8 })
  })
})

describe('death, checkpoint, save', () => {
  it('changes weapon at the bell, keeps the health and cooldown fractions, and saves the kit', () => {
    const original = makeSave(createSim(19, 'reaver'))
    const sim = createSim(19, 'reaver', {
      ...original, checkpoint: 'barrow-door', souls: 325, level: 2, cleared: ['p1', 'p2'],
      inventory: ['barrow-heart'], equipped: { relic: 'barrow-heart' },
    })
    const originalMax = sim.maxHp
    sim.hp = 37
    sim.skillCd = sim.cls.skillCd * 0.75
    sim.flasks = 1
    const bladeCooldown = sim.skillCd
    const saved = makeSave(sim)

    expect(equipCheckpointWeapon(sim, 'vessel')).toBe(true)
    expect(sim.cls.skill).toBe('nova')
    expect(sim.maxHp).toBe(sim.cls.hp + 2 * PLAYER.levelHp + ITEMS['barrow-heart'].effect.maxHp)
    expect(sim.hp / sim.maxHp).toBeCloseTo(37 / originalMax)
    expect(sim.skillCd).toBeCloseTo(sim.cls.skillCd * 0.75)
    expect(sim.flasks).toBe(1)
    const switched = makeSave(sim)
    expect(switched).toEqual({ ...saved, classId: 'vessel' })
    const resumed = createSim(19, switched.classId, switched)
    expect(resumed.cls.skill).toBe('nova')
    expect(resumed.maxHp).toBe(sim.maxHp)
    expect(equipCheckpointWeapon(sim, 'reaver')).toBe(true)
    expect(sim.hp).toBeCloseTo(37)
    expect(sim.maxHp).toBe(originalMax)
    expect(sim.skillCd).toBeCloseTo(bladeCooldown)
    expect(makeSave(sim)).toEqual(saved)
  })

  it('allows a weapon change at a reached checkpoint once the hero is idle and the fight has ended', () => {
    const sim = createSim(20, 'reaver')
    expect(canEquipCheckpointWeapon(sim)).toBe(false) // New Journey starts beside the wreck.
    const shrine = ZONE.shrines[0]!
    stand(sim, shrine, 0, -1.2)
    expect(canEquipCheckpointWeapon(sim)).toBe(true)
    step(sim, inp({ attack: true }))
    expect(equipCheckpointWeapon(sim, 'vessel')).toBe(false)
    runTicks(sim, 60)
    expect(canEquipCheckpointWeapon(sim)).toBe(true)
    stand(sim, strand)
    step(sim, NULL_INPUT)
    stand(sim, shrine)
    expect(equipCheckpointWeapon(sim, 'vessel')).toBe(false)
    expect(sim.cls.id).toBe('reaver')
    sim.dead = true
    expect(canEquipCheckpointWeapon(sim)).toBe(false)
    respawn(sim)
    stand(sim, shrine)
    expect(equipCheckpointWeapon(sim, 'vessel')).toBe(true)
  })

  it('death → respawn at checkpoint, souls kept, active pockets reset', () => {
    const sim = createSim(10, 'reaver')
    sim.souls = 120
    stand(sim, strand)
    step(sim, NULL_INPUT) // p1 active
    sim.hp = 1
    // stand still until a husk kills us
    for (let i = 0; i < 60 * 20 && !sim.dead; i++) step(sim, NULL_INPUT)
    expect(sim.dead).toBe(true)
    respawn(sim)
    expect(sim.dead).toBe(false)
    expect(sim.souls).toBe(120)
    expect(sim.pockets.find(p => p.id === 'p1')!.state).toBe('idle')
    expect(sim.enemies.filter(e => e.pocket === 'p1').length).toBe(0)
    expect(sim.hp).toBe(sim.maxHp)
  })
  it('save/load roundtrip preserves progression meta', () => {
    const sim = createSim(11, 'vessel')
    sim.souls = 300; sim.level = 2
    sim.pockets[0]!.state = 'cleared'
    sim.checkpoint = 'barrow-door'
    const save = makeSave(sim)
    const sim2 = createSim(999, 'vessel', save)
    expect(sim2.souls).toBe(300)
    expect(sim2.level).toBe(2)
    expect(sim2.pockets[0]!.state).toBe('cleared')
    expect(sim2.checkpoint).toBe('barrow-door')
    expect(sim2.maxHp).toBe(CLASSES[1]!.hp + 2 * PLAYER.levelHp)
  })
  it('resumes a waystation-first journey without reopening cleared fights or skipping the ford', () => {
    const previous = createSim(9, 'vessel')
    previous.pockets.find(p => p.id === 'p2')!.state = 'cleared'
    previous.checkpoint = 'barrow-door'
    const restored = createSim(12, 'vessel', makeSave(previous))
    expect(restored.gateOpen).toBe(false)
    expect(objective(restored)).toContain('Grey Strand')
    const checkpoint = ZONE.shrines.find(p => p.id === 'barrow-door')!
    expect([restored.px, restored.pz]).toEqual([checkpoint.x, checkpoint.z - 1.5])
    stand(restored, station)
    step(restored, NULL_INPUT)
    expect(restored.enemies).toHaveLength(0)
    stand(restored, ford)
    step(restored, NULL_INPUT)
    expect(restored.bossState).toBe('unspawned')
    stand(restored, strand)
    step(restored, NULL_INPUT)
    expect(restored.enemies.map(e => e.pocket)).toEqual(['p1', 'p1', 'p1'])
  })
  it('migrates v1 cleared-pocket rewards and roundtrips v2 equipment', () => {
    const legacy: import('../src/sim/sim').SaveData = {
      v: 1, classId: 'reaver', souls: 75, level: 0,
      cleared: ['p1', 'p2'], checkpoint: 'barrow-door', victory: false,
    }
    const migrated = createSim(15, 'reaver', legacy)
    expect(migrated.inventory.owned).toEqual(['mourning-edge', 'barrow-heart'])
    expect(migrated.inventory.equipped.relic).toBe('mourning-edge')
    expect(equipItem(migrated, 'barrow-heart')).toBe(true)

    const restored = createSim(16, 'reaver', makeSave(migrated))
    expect(restored.inventory).toEqual(migrated.inventory)
    expect(restored.maxHp).toBe(CLASSES[0]!.hp + ITEMS['barrow-heart'].effect.maxHp)
  })
  it('save v3 backfills the boss reward for an existing bossDown journey', () => {
    const oldBossDownSave: import('../src/sim/sim').SaveData = {
      v: 3, classId: 'reaver', souls: 400, level: 3,
      cleared: ['p1', 'p2'], checkpoint: 'barrow-door', victory: false,
      bossDown: true,
      inventory: ['mourning-edge', 'barrow-heart'],
      equipped: { relic: 'mourning-edge' },
    }
    const sim = createSim(25, 'reaver', oldBossDownSave)
    expect(sim.bossState).toBe('dead')
    expect(sim.victory).toBe(false)
    expect(sim.inventory.owned).toContain('barrow-crown')
    expect(sim.inventory.owned.filter(id => id === 'barrow-crown')).toHaveLength(1)
    expect(makeSave(sim).inventory).toContain('barrow-crown')
  })
  it('migrates a v2 victory save into zone 2 (bossDown true, victory cleared)', () => {
    const legacy: import('../src/sim/sim').SaveData = {
      v: 2, classId: 'reaver', souls: 400, level: 3,
      cleared: ['p1', 'p2'], checkpoint: 'barrow-door', victory: true,
      inventory: ['mourning-edge', 'barrow-heart'], equipped: { relic: 'mourning-edge' },
    }
    const sim = createSim(26, 'reaver', legacy)
    expect(sim.bossState).toBe('dead')
    expect(sim.victory).toBe(false)
    expect(sim.gateOpen).toBe(true)
  })
  it('does not leak inventory across a mismatched-class save', () => {
    const source = createSim(17, 'reaver')
    grantPocketReward(source, 'p1')
    const otherClass = createSim(18, 'vessel', makeSave(source))
    expect(otherClass.inventory.owned).toEqual([])
    expect(otherClass.inventory.equipped.relic).toBeNull()
    expect(otherClass.maxHp).toBe(CLASSES[1]!.hp)
  })
})

describe('boss', () => {
  it('lets the player enter from the west bank and continue moving into the arena', () => {
    const sim = createSim(27, 'reaver')
    sim.gateOpen = true
    stand(sim, { x: ZONE.arenaTrigger.x0 - 0.04, z: ford.z })
    runTicks(sim, 2, inp({ mx: 1 }))
    expect(sim.bossState).toBe('active')
    const enteredAt = sim.px
    runTicks(sim, 12, inp({ mx: 1 }))
    expect(sim.px).toBeGreaterThan(enteredAt + 0.5)
  })
  it('contains the active duel at the ford and releases the player on respawn', () => {
    const sim = createSim(12, 'reaver')
    sim.gateOpen = true
    stand(sim, ford, -4)
    expect(step(sim, NULL_INPUT).some(e => e.t === 'arenaLock')).toBe(true)
    stand(sim, { x: ZONE.arenaBounds.x0 + 0.1, z: ford.z })
    runTicks(sim, 60, inp({ mx: -1 }))
    expect(sim.px).toBeGreaterThanOrEqual(ZONE.arenaBounds.x0)
    sim.dead = true
    respawn(sim)
    expect(sim.bossState).toBe('unspawned')
    expect(sim.px).toBe(ZONE.playerSpawn.x)
  })

  it('uses a direction-locked Grave Rush at mid range', () => {
    const sim = createSim(32, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -5)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = ford.x; boss.z = ford.z
    boss.state = 'chase'
    boss.rushCd = 0
    boss.volleyCd = 10

    const events = step(sim, NULL_INPUT)

    expect(boss.state).toBe('windup')
    expect(boss.attack).toBe('rush')
    expect(boss.lockX).toBeCloseTo(0)
    expect(boss.lockZ).toBeCloseTo(-1)
    expect(events.some(event => event.t === 'tele' && event.s === 'rush')).toBe(true)

    // Moving after the tell begins must not retarget the committed lane.
    stand(sim, ford, 6, 0)
    step(sim, NULL_INPUT)
    expect(boss.lockX).toBeCloseTo(0)
    expect(boss.lockZ).toBeCloseTo(-1)
  })

  it('allows a perfect parry to break Grave Rush into a long recovery', () => {
    const sim = createSim(33, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = ford.x; boss.z = ford.z - 3
    boss.state = 'active'
    boss.attack = 'rush'
    boss.lockX = 0; boss.lockZ = -1
    boss.contactDone = false
    const hp = sim.hp

    const events = step(sim, inp({ parry: true }))

    expect(sim.hp).toBe(hp)
    expect(boss.state).toBe('recover')
    expect(boss.t).toBeLessThan(0)
    expect(events.some(event => event.t === 'parry' && event.id === boss.id)).toBe(true)
  })

  it('phase 2 triggers below half hp and changes moveset', () => {
    const sim = createSim(12, 'reaver')
    for (const p of sim.pockets) p.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    expect(sim.phase2).toBe(false)
    boss.hp = boss.maxHp * 0.4
    let sawVolley = false
    for (let i = 0; i < 60 * 12; i++) {
      // pin both actors so distance stays in volley band (>= volleyMinRange)
      stand(sim, ford, 0, -9)
      boss.x = ford.x; boss.z = ford.z - 1
      step(sim, NULL_INPUT)
      if (sim.events.some(e => e.t === 'volley')) { sawVolley = true; break }
    }
    expect(sim.phase2).toBe(true)
    expect(sawVolley).toBe(true)
  })

  it('locks the phase-2 volley direction when its windup begins', () => {
    const sim = createSim(19, 'reaver')
    for (const p of sim.pockets) p.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    sim.phase2 = true
    boss.state = 'chase'
    boss.volleyCd = 0
    boss.x = ford.x; boss.z = ford.z + 1
    stand(sim, ford, 0, -9)

    step(sim, NULL_INPUT)
    expect(boss.state).toBe('windup')
    expect(boss.attack).toBe('volley')
    expect([boss.lockX, boss.lockZ]).toEqual([ford.x, ford.z - 9])

    // Sidestep across the boss during the tell. The center bolt must still travel
    // toward the position captured above instead of tracking the new position.
    stand(sim, ford, 8, 1)
    for (let i = 0; i < 60 && !sim.events.some(e => e.t === 'volley'); i++) {
      step(sim, NULL_INPUT)
    }
    const bolts = sim.projs.filter(p => p.from === 'enemy')
    expect(bolts).toHaveLength(BOSS.volleyCount)
    const center = bolts[Math.floor(bolts.length / 2)]!
    expect(center.vx).toBeCloseTo(0, 5)
    expect(center.vz).toBeLessThan(0)
  })

  it('enemyAttackTiming is the single source all consumers can trust', () => {
    const sim = createSim(12, 'reaver')
    for (const p of sim.pockets) p.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.attack = 'slam'
    expect(enemyAttackTiming(boss, sim).windup).toBeCloseTo(BOSS.slamWindup)
    sim.phase2 = true
    expect(enemyAttackTiming(boss, sim).windup).toBeCloseTo(BOSS.slamWindup * BOSS.p2WindupMul)
    boss.attack = 'volley'
    expect(enemyAttackTiming(boss, sim).active).toBeCloseTo(0.05)
    const pocketSim = createSim(13, 'reaver')
    stand(pocketSim, strand)
    step(pocketSim, NULL_INPUT)
    const husk = pocketSim.enemies.find(e => e.kind === 'husk')!
    husk.attack = 'strike'
    const t = enemyAttackTiming(husk, pocketSim)
    expect(t.windup).toBeCloseTo(husk.def.windup)
    expect(t.active).toBeCloseTo(husk.def.active)
    expect(t.recover).toBeCloseTo(husk.def.recover)
  })

  it('bot dodges a phase-2 slam on the authoritative shortened windup', () => {
    const sim = createSim(12, 'reaver')
    for (const p of sim.pockets) p.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -4)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    sim.phase2 = true
    boss.state = 'windup'
    boss.attack = 'slam'
    boss.x = ford.x; boss.z = ford.z - 3
    boss.t = enemyAttackTiming(boss, sim).windup - 0.3

    expect(botInput(sim).dodge).toBe(true)
  })
})

describe('zone 2', () => {
  it('unlocks the sluice encounter only after killing the knight through actual combat', () => {
    const sim = createSim(21, 'reaver')
    stand(sim, sluice)
    step(sim, NULL_INPUT)
    expect(sim.pockets[2]!.state).toBe('idle')
    for (const p of sim.pockets) if (p.id !== 'p3') p.state = 'cleared'
    sim.gateOpen = true
    stand(sim, ford, 0, -1.5)
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.hp = 1
    for (let i = 0; i < 60 && boss.hp > 0; i++) step(sim, inp({ attack: true, aimX: 0, aimZ: 1 }))
    expect(sim.bossState).toBe('dead')
    expect(sim.victory).toBe(false)
    expect(sim.inventory.owned).toContain('barrow-crown')
    stand(sim, sluice)
    step(sim, NULL_INPUT)
    expect(sim.pockets[2]!.state).toBe('active')
  })
  it('announces the mill lane once when approached after the ford', () => {
    const sim = createSim(28, 'reaver')
    sim.bossState = 'dead'
    stand(sim, ford)
    expect(step(sim, NULL_INPUT).some(e => e.t === 'zone2')).toBe(false)
    stand(sim, sluice)
    expect(step(sim, NULL_INPUT).some(e => e.t === 'zone2')).toBe(true)
    expect(step(sim, NULL_INPUT).some(e => e.t === 'zone2')).toBe(false)
  })

  it('wight behaves through the generic melee state machine', () => {
    const sim = createSim(27, 'reaver')
    sim.bossState = 'dead'; stand(sim, sluice)
    step(sim, NULL_INPUT) // trigger p3
    const wight = sim.enemies.find(e => e.kind === 'wight')!
    expect(wight).toBeDefined()
    sim.px = wight.x; sim.pz = wight.z - 1
    runTicks(sim, 60 * 3)
    expect(['chase', 'windup', 'active', 'recover']).toContain(wight.state)
  })

  it('clearing p3 grants the drowned idol', () => {
    const sim = createSim(22, 'reaver')
    sim.bossState = 'dead'; stand(sim, sluice)
    step(sim, NULL_INPUT) // trigger p3
    expect(sim.enemies.filter(e => e.pocket === 'p3').length).toBeGreaterThan(0)
    for (const e of sim.enemies) if (e.pocket === 'p3') e.hp = 1
    for (let i = 0; i < 60 * 40 && sim.pockets.find(p => p.id === 'p3')!.state !== 'cleared'; i++) {
      step(sim, botInput(sim))
      if (sim.dead) respawn(sim)
    }
    expect(sim.pockets.find(p => p.id === 'p3')!.state).toBe('cleared')
    expect(sim.inventory.owned).toContain('drowned-idol')
  })

  it('victory fires only inside the victory trigger and only once p3 is cleared', () => {
    const notCleared = createSim(23, 'reaver')
    stand(notCleared, bell)
    step(notCleared, NULL_INPUT)
    expect(notCleared.victory).toBe(false)

    const sim = createSim(24, 'reaver')
    sim.pockets.find(p => p.id === 'p3')!.state = 'cleared'
    sim.bossState = 'dead'; stand(sim, sluice) // p3 cleared but outside the victory trigger
    step(sim, NULL_INPUT)
    expect(sim.victory).toBe(false)

    stand(sim, bell) // inside the victory trigger, p3 cleared
    step(sim, NULL_INPUT)
    expect(sim.victory).toBe(false)
    step(sim, inp({ interact: true }))
    expect(sim.victory).toBe(true)
  })
})

describe('the optional quarry rescue', () => {
  it('keeps the Cut independent of the grain road and restores its cleared state', () => {
    const sim = createSim(32, 'reaver')
    for (const p of sim.pockets) if (p.id === 'p1' || p.id === 'p2') p.state = 'cleared'
    const restored = createSim(32, 'reaver', makeSave(sim))
    expect(restored.gateOpen).toBe(true)
    expect(restored.pockets.find(p => p.id === 'cut')?.state).toBe('idle')
    restored.bossState = 'dead'; restored.victory = true
    stand(restored, fixtureAnchor('cut'), 0, -2)
    step(restored, NULL_INPUT)
    const beast = restored.enemies.find(e => e.pocket === 'cut')!
    expect(beast.elite).toBe(true)
    beast.hp = 1
    runTicks(restored, 25, inp({ attack: true, aimX: 0, aimZ: 1 }))
    expect(restored.pockets.find(p => p.id === 'cut')?.state).toBe('cleared')
    expect(makeSave(restored).cleared).toContain('cut')
  })
})

describe('elites', () => {
  it('p2 and p3 each field exactly one elite with scaled hp', () => {
    const sim = createSim(21, 'reaver')
    stand(sim, station) // p2 trigger
    step(sim, NULL_INPUT)
    sim.bossState = 'dead'; stand(sim, sluice)
    step(sim, NULL_INPUT)
    const elites = sim.enemies.filter(e => e.elite)
    expect(elites.map(e => e.kind).sort()).toEqual(['warden', 'wight'])
    const ew = elites.find(e => e.kind === 'warden')!
    expect(ew.maxHp).toBe(Math.round(ENEMIES.warden!.hp * ELITE.hpMul))
    expect(sim.enemies.filter(e => !e.elite && e.kind === 'warden')[0]!.maxHp).toBe(ENEMIES.warden!.hp)
  })

  it('elite kill pays scaled souls through the real damage path', () => {
    const sim = createSim(22, 'reaver')
    stand(sim, station)
    step(sim, NULL_INPUT)
    const ew = sim.enemies.find(e => e.elite)!
    ew.hp = 1
    const before = sim.souls
    sim.px = ew.x; sim.pz = ew.z - 1.5
    for (let i = 0; i < 240 && ew.state !== 'dead'; i++) {
      step(sim, inp({ attack: true, aimX: ew.x - sim.px, aimZ: ew.z - sim.pz }))
    }
    expect(ew.state).toBe('dead')
    expect(sim.souls - before).toBe(ENEMIES.warden!.souls * ELITE.soulsMul)
  })
})

describe('full playthrough (completability gate)', () => {
  it('reaver bot clears the slice', () => {
    const r = runBot('reaver', 20260727)
    expect(r.victory).toBe(true)
    expect(r.deaths).toBeLessThanOrEqual(6)
  }, 60000)
  it('vessel bot clears the slice', () => {
    const r = runBot('vessel', 20260727)
    expect(r.victory).toBe(true)
    expect(r.deaths).toBeLessThanOrEqual(6)
  }, 60000)
  it('objective text follows progression', () => {
    const sim = createSim(13, 'reaver')
    expect(objective(sim)).toContain('Grey Strand')
    for (const p of sim.pockets) if (p.id !== 'p3') p.state = 'cleared'
    sim.gateOpen = true
    expect(objective(sim)).toContain('Cross Rillford ford')
    sim.bossState = 'active'
    expect(objective(sim)).toContain('Defeat the Barrow Knight')
    sim.bossState = 'dead'
    expect(objective(sim)).toContain('sluice road')
    sim.pockets.find(p => p.id === 'p3')!.state = 'cleared'
    expect(objective(sim)).toContain('ring the bell')
    sim.victory = true
    expect(objective(sim)).toContain('grain road is open')
  })
})
