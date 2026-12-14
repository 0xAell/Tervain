import { describe, expect, it } from 'vitest'
import { createSim, NULL_INPUT, step } from '../src/sim/sim'
import { fixtureAnchor } from '../src/sim/content'
import { ValeJourney } from '../src/valeJourney'
import { combatHero, enemyStamp } from '../src/render/valeCombatArt'
import type { Atlas } from '../../src/isometric/atlas'

const fakeAtlas = {
  has: (key: string) => key.endsWith('--dash') || key.includes('--sword-') || key.includes('--walk') || key.includes('--idle'),
  frameCount: () => 6,
} as unknown as Atlas

describe('Grey Strand combat animation kinetics', () => {
  it('uses dedicated dash cels and directional lean during dodge and melee swings', () => {
    const sim = createSim(20260727, 'reaver')
    const journey = new ValeJourney()
    const at = { x: sim.px, z: sim.pz }

    sim.dodgeT = 0.08
    sim.dodgeDX = 1
    sim.dodgeDZ = 0
    const dodging = combatHero(sim, journey.valley, fakeAtlas, at, true, 99, false)
    expect(dodging.key).toContain('--dash')
    expect(Math.abs(dodging.sway ?? 0)).toBeGreaterThan(0.1)

    const dodgingReduced = combatHero(sim, journey.valley, fakeAtlas, at, true, 99, true)
    expect(dodgingReduced.sway).toBeUndefined()

    sim.dodgeT = -1
    sim.atk = 'windup'
    sim.atkT = sim.cls.windup * 0.8
    const windup = combatHero(sim, journey.valley, fakeAtlas, at, false, 99, false)
    sim.atk = 'active'
    sim.atkT = sim.cls.active * 0.5
    const active = combatHero(sim, journey.valley, fakeAtlas, at, false, 99, false)
    expect((windup.sway ?? 0) * (active.sway ?? 0)).toBeLessThan(0)
  })

  it('applies enemy attack coil, hit knockback shudder, defeat landing arc, and reduced-motion stillness', () => {
    const sim = createSim(20260727, 'reaver')
    const p1 = fixtureAnchor('p1')
    sim.px = p1.x
    sim.pz = p1.z
    step(sim, NULL_INPUT)
    const foe = sim.enemies[0]!
    foe.faceX = 1
    foe.faceZ = 0
    const at = { x: foe.x, z: foe.z }

    foe.state = 'active'
    foe.t = 0.04
    foe.hurtT = 0.07
    const struck = enemyStamp(foe, sim, at, false)!
    expect(Math.abs(struck.sway ?? 0)).toBeGreaterThan(0.1)
    expect(Math.abs(struck.impact?.x ?? 0)).toBeGreaterThanOrEqual(1)

    const struckReduced = enemyStamp(foe, sim, at, true)!
    expect(struckReduced.sway).toBeUndefined()
    expect(struckReduced.impact).toBeUndefined()

    foe.state = 'dead'
    foe.t = 0.11
    const falling = enemyStamp(foe, sim, at, false)!
    expect(falling.fall).toBeGreaterThan(0.3)
    expect(falling.lift).toBeGreaterThan(0)
    expect(falling.airborne).toBe(true)

    foe.t = 0.26
    const landed = enemyStamp(foe, sim, at, false)!
    expect(landed.settleAge).toBeGreaterThan(0)
  })
})
