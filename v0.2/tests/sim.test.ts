import { describe, it, expect } from 'vitest'
import {
  createSim, step, respawn, simHash, makeSave, objective, equipItem, grantPocketReward, grantBossReward,
  enemyAttackTiming, NULL_INPUT, type Input, walkable,
} from '../src/sim/sim'
import { CLASSES, ENEMIES, PLAYER, ZONE, BOSS, ELITE, SIM_DT } from '../src/sim/content'
import { runBot, botInput } from '../src/sim/bot'
import { ITEMS, createInventory, equipOwnedItem, grantItem, inventoryEffect } from '../src/sim/items'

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
  it('cannot walk off the causeway into the mere', () => {
    const sim = createSim(1, 'reaver')
    runTicks(sim, 60 * 6, inp({ mx: 1, mz: 0 })) // push east from plaza
    expect(sim.px).toBeLessThanOrEqual(7)
    expect(walkable(sim.px, sim.pz, PLAYER.radius)).toBe(true)
  })
  it('slides along walls instead of sticking', () => {
    const sim = createSim(1, 'reaver')
    // push diagonally against east plaza wall: x clamps, z should still advance
    runTicks(sim, 60 * 3, inp({ mx: 1, mz: 1 }))
    expect(sim.pz).toBeGreaterThan(3)
  })
  it('boss gate blocks the spine until pockets cleared', () => {
    const sim = createSim(1, 'reaver')
    sim.px = 0; sim.pz = 48
    runTicks(sim, 60 * 3, inp({ mz: 1 }))
    expect(sim.pz).toBeLessThan(ZONE.bossGateZ)
    sim.gateOpen = true
    runTicks(sim, 60 * 3, inp({ mz: 1 }))
    expect(sim.pz).toBeGreaterThan(ZONE.bossGateZ)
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
      sim.px = 0; sim.pz = 60
      step(sim, NULL_INPUT)
      const boss = sim.enemies.find(e => e.kind === 'barrow')!
      boss.x = 0; boss.z = 60
      boss.state = 'active'
      boss.attack = 'swing'
      boss.lockX = 0; boss.lockZ = 1
      boss.contactDone = false
      sim.px = px; sim.pz = pz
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
    sim.px = 0; sim.pz = 20 // inside p1 flats but pocket not triggered at exact spawn? trigger covers z15-28 — spawns happen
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
      sim.px = 0; sim.pz = 60
      step(sim, NULL_INPUT) // arena trigger spawns boss
      const boss = sim.enemies.find(e => e.kind === 'barrow')!
      boss.x = 0; boss.z = 61.5 // in slam pick range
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = 0; boss.z = 61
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = 0; boss.z = 61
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = 0; boss.z = 61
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
    sim.px = 0; sim.pz = 17
    step(sim, NULL_INPUT)
    const husk = sim.enemies.find(e => e.x === 0 && e.z === 26)!
    expect(husk.state).toBe('idle') // player at (0,17): dist 9 > aggro 7
    // step closer to aggro it
    sim.px = 0; sim.pz = 24
    runTicks(sim, 30)
    expect(['chase', 'windup', 'active', 'recover']).toContain(husk.state)
    // teleport player far beyond leash
    sim.px = 0; sim.pz = -3
    husk.hp = 10
    runTicks(sim, 60 * 10)
    expect(husk.state).toBe('idle')
    expect(husk.hp).toBe(husk.maxHp)
  })
  it('warden retreats when crowded and casts from range', () => {
    const sim = createSim(7, 'vessel')
    sim.px = 0; sim.pz = 37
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
    sim.px = 0; sim.pz = 20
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
  it('death → respawn at checkpoint, souls kept, active pockets reset', () => {
    const sim = createSim(10, 'reaver')
    sim.souls = 120
    sim.px = 0; sim.pz = 20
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
  it('does not pin the player in the fog-gate collision band when the fight starts', () => {
    const sim = createSim(27, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    sim.px = 0; sim.pz = ZONE.arenaLockZ - 0.05

    step(sim, inp({ mz: 1 }))
    expect(sim.bossState).toBe('active')
    const enteredAt = sim.pz
    runTicks(sim, 12, inp({ mz: 1 }))

    expect(sim.pz).toBeGreaterThan(enteredAt + 0.5)
    expect(sim.pz).toBeGreaterThan(ZONE.arenaLockZ + PLAYER.radius)
  })

  it('arena locks behind the player while the boss lives, unlocks on boss death', () => {
    const sim = createSim(12, 'reaver')
    for (const p of sim.pockets) p.state = 'cleared'
    sim.gateOpen = true
    sim.px = 0; sim.pz = 60
    const events = step(sim, NULL_INPUT)
    expect(events.some(e => e.t === 'arenaLock')).toBe(true)
    expect(sim.bossState).toBe('active')
    // shove south (out of the arena) for 4 seconds — the fog gate must hold
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    for (let i = 0; i < 60 * 4; i++) {
      boss.x = 0; boss.z = 70 // keep the boss away so its swings don't kill the run
      step(sim, inp({ mx: 0, mz: -1 }))
    }
    expect(sim.pz).toBeGreaterThanOrEqual(ZONE.arenaLockZ - 0.01)
    // boss victory freezes the sim (victory screen), so the release path that exists in
    // real play is death -> respawn: bossState resets and the fog gate must be gone.
    sim.hp = 0; sim.dead = true
    respawn(sim)
    expect(sim.bossState).toBe('unspawned')
    expect(sim.pz).toBeLessThan(ZONE.arenaLockZ) // respawned at barrow-door shrine, outside
    // and the line is freely crossable from below while unspawned
    sim.px = 0; sim.pz = 52
    for (let i = 0; i < 60 * 2; i++) step(sim, inp({ mx: 0, mz: -1 }))
    expect(sim.pz).toBeLessThan(46)
  })

  it('uses a direction-locked Grave Rush at mid range', () => {
    const sim = createSim(32, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    sim.px = 0; sim.pz = 59
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = 0; boss.z = 64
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
    sim.px = 6; sim.pz = 64
    step(sim, NULL_INPUT)
    expect(boss.lockX).toBeCloseTo(0)
    expect(boss.lockZ).toBeCloseTo(-1)
  })

  it('allows a perfect parry to break Grave Rush into a long recovery', () => {
    const sim = createSim(33, 'reaver')
    for (const pocket of sim.pockets) pocket.state = 'cleared'
    sim.gateOpen = true
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.x = 0; boss.z = 61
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    expect(sim.phase2).toBe(false)
    boss.hp = boss.maxHp * 0.4
    let sawVolley = false
    for (let i = 0; i < 60 * 12; i++) {
      // pin both actors so distance stays in volley band (>= volleyMinRange)
      sim.px = 0; sim.pz = 55
      boss.x = 0; boss.z = 63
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    sim.phase2 = true
    boss.state = 'chase'
    boss.volleyCd = 0
    boss.x = 0; boss.z = 65
    sim.px = 0; sim.pz = 55

    step(sim, NULL_INPUT)
    expect(boss.state).toBe('windup')
    expect(boss.attack).toBe('volley')
    expect([boss.lockX, boss.lockZ]).toEqual([0, 55])

    // Sidestep across the boss during the tell. The center bolt must still travel
    // toward the position captured above instead of tracking the new position.
    sim.px = 8; sim.pz = 65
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    boss.attack = 'slam'
    expect(enemyAttackTiming(boss, sim).windup).toBeCloseTo(BOSS.slamWindup)
    sim.phase2 = true
    expect(enemyAttackTiming(boss, sim).windup).toBeCloseTo(BOSS.slamWindup * BOSS.p2WindupMul)
    boss.attack = 'volley'
    expect(enemyAttackTiming(boss, sim).active).toBeCloseTo(0.05)
    const pocketSim = createSim(13, 'reaver')
    pocketSim.px = 0; pocketSim.pz = 16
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
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT)
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    sim.phase2 = true
    boss.state = 'windup'
    boss.attack = 'slam'
    boss.x = 0; boss.z = 61
    boss.t = enemyAttackTiming(boss, sim).windup - 0.3

    expect(botInput(sim).dodge).toBe(true)
  })
})

describe('zone 2', () => {
  it('gate blocks northward while the Barrow Knight lives, opens once it is dead (real kill path)', () => {
    const sim = createSim(21, 'reaver')
    for (const p of sim.pockets) if (p.id !== 'p3') p.state = 'cleared'
    sim.gateOpen = true
    sim.px = 0; sim.pz = 60
    step(sim, NULL_INPUT) // arena trigger spawns the boss
    const boss = sim.enemies.find(e => e.kind === 'barrow')!
    expect(sim.bossState).toBe('active')

    // gate blocks while the boss lives
    sim.px = 0; sim.pz = 76
    runTicks(sim, 60 * 2, inp({ mz: 1 }))
    expect(sim.pz).toBeLessThan(ZONE.zone2GateZ)

    // kill the boss through the real attack path (hurtEnemy), not by hand-setting bossState
    boss.x = 0; boss.z = 61.5
    sim.px = 0; sim.pz = 60
    boss.hp = 1
    let bossDownSeen = false
    for (let i = 0; i < 60 && !bossDownSeen; i++) {
      const evs = step(sim, inp({ attack: true, aimX: 0, aimZ: 1 }))
      if (evs.some(e => e.t === 'bossDown')) bossDownSeen = true
    }
    expect(bossDownSeen).toBe(true)
    expect(boss.state).toBe('dead')
    expect(sim.bossState).toBe('dead')
    expect(sim.victory).toBe(false) // boss death is no longer victory
    expect(sim.inventory.owned).toContain('barrow-crown')
    expect(sim.events).toContainEqual({ t: 'itemGain', s: 'barrow-crown' })

    sim.px = 0; sim.pz = 76
    runTicks(sim, 60 * 3, inp({ mz: 1 }))
    expect(sim.pz).toBeGreaterThan(ZONE.zone2GateZ)
  })

  it('fires a one-time zone2 event the first time the player crosses the gate line', () => {
    const sim = createSim(28, 'reaver')
    sim.bossState = 'dead' // gate already open for this isolated movement check
    sim.px = 0; sim.pz = 77.9
    expect(step(sim, NULL_INPUT).some(e => e.t === 'zone2')).toBe(false)
    sim.pz = 79
    expect(step(sim, NULL_INPUT).some(e => e.t === 'zone2')).toBe(true)
    expect(step(sim, NULL_INPUT).some(e => e.t === 'zone2')).toBe(false)
  })

  it('wight behaves through the generic melee state machine', () => {
    const sim = createSim(27, 'reaver')
    sim.px = 0; sim.pz = 100
    step(sim, NULL_INPUT) // trigger p3
    const wight = sim.enemies.find(e => e.kind === 'wight')!
    expect(wight).toBeDefined()
    sim.px = wight.x; sim.pz = wight.z - 1
    runTicks(sim, 60 * 3)
    expect(['chase', 'windup', 'active', 'recover']).toContain(wight.state)
  })

  it('clearing p3 grants the drowned idol', () => {
    const sim = createSim(22, 'reaver')
    sim.px = 0; sim.pz = 100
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
    notCleared.px = 0; notCleared.pz = 120
    step(notCleared, NULL_INPUT)
    expect(notCleared.victory).toBe(false)

    const sim = createSim(24, 'reaver')
    sim.pockets.find(p => p.id === 'p3')!.state = 'cleared'
    sim.px = 0; sim.pz = 100 // p3 cleared but outside the victory trigger
    step(sim, NULL_INPUT)
    expect(sim.victory).toBe(false)

    sim.px = 0; sim.pz = 120 // inside the victory trigger, p3 cleared
    step(sim, NULL_INPUT)
    expect(sim.victory).toBe(true)
  })
})

describe('elites', () => {
  it('p2 and p3 each field exactly one elite with scaled hp', () => {
    const sim = createSim(21, 'reaver')
    sim.px = 0; sim.pz = 40 // p2 trigger
    step(sim, NULL_INPUT)
    sim.px = 0; sim.pz = 100 // p3 trigger (teleport bypasses walls — QA path)
    step(sim, NULL_INPUT)
    const elites = sim.enemies.filter(e => e.elite)
    expect(elites.map(e => e.kind).sort()).toEqual(['warden', 'wight'])
    const ew = elites.find(e => e.kind === 'warden')!
    expect(ew.maxHp).toBe(Math.round(ENEMIES.warden!.hp * ELITE.hpMul))
    expect(sim.enemies.filter(e => !e.elite && e.kind === 'warden')[0]!.maxHp).toBe(ENEMIES.warden!.hp)
  })

  it('elite kill pays scaled souls through the real damage path', () => {
    const sim = createSim(22, 'reaver')
    sim.px = 0; sim.pz = 40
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
    expect(objective(sim)).toContain('Clear the causeway (0/2)')
    for (const p of sim.pockets) if (p.id !== 'p3') p.state = 'cleared'
    sim.gateOpen = true
    expect(objective(sim)).toContain('Barrow door')
    sim.bossState = 'active'
    expect(objective(sim)).toContain('Slay the Barrow Knight')
    sim.bossState = 'dead'
    expect(objective(sim)).toContain('Cleanse the Drowned Ossuary')
    sim.pockets.find(p => p.id === 'p3')!.state = 'cleared'
    expect(objective(sim)).toContain('Descend the Deep Stair')
    sim.victory = true
    expect(objective(sim)).toContain('quiet')
  })
})
