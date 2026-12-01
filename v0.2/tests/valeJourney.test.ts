import { describe, expect, it } from 'vitest'
import { ValeJourney } from '../src/valeJourney'
import { PICKUP_LOCATIONS, WAGON_TALLY } from '../../src/core/world/layout'
import { doorsById } from '../../src/isometric/doorways'
import { outsideReturn } from '../../src/isometric/roomTargets'

const still = { x: 0, z: 0 }
function activate(journey: ValeJourney, label: string) {
  expect(journey.interact()).toBe(true)
  const pick = journey.panel?.choices.findIndex((c) => c.label === label) ?? -1
  if (pick >= 0) journey.choose(pick)
}

describe('Bellwether Vale on the 0.2 combat clock', () => {
  it('samples actual footsteps and the water surface from externally resolved metres', () => {
    const j = new ValeJourney()
    const p = { x: j.valley.player.x, z: j.valley.player.z }
    for (let i = 0; i < 45; i++) {
      p.z += 0.085
      j.step(1 / 60, p, 0, { x: 0, z: 1 })
    }
    expect(j.valley.position.x).toBe(p.x)
    expect(j.valley.position.z).toBe(p.z)
    expect(j.valley.gait.serial).toBeGreaterThan(0)
    expect(j.valley.actors.some((a) => a.npc)).toBe(true)
    expect(j.valley.actors.some((a) => a.enemy)).toBe(false)
  })
  it('works a job at the original wagon and persists its authored receipt', () => {
    const j = new ValeJourney()
    const scrap = PICKUP_LOCATIONS.find((p) => p.id.startsWith('wreck') && p.item === 'iron_scrap')!
    j.syncExterior(scrap, 0)
    activate(j, 'Gather iron scrap')
    for (let i = 0; i < 75; i++) j.step(1 / 60, scrap, 0, still)
    expect(j.valley.game.state.inventory.iron_scrap).toBe(1)
    j.syncExterior(WAGON_TALLY, 0)
    activate(j, 'Read the wagoner’s tally')
    const deliver = j.panel!.choices.findIndex((c) => c.label.includes('four coin'))
    expect(deliver).toBeGreaterThanOrEqual(0)
    j.choose(deliver)
    const continued = new ValeJourney(JSON.parse(JSON.stringify(j.snapshot())))
    expect(continued.valley.game.state.facts.wagon_iron_paid).toBe(true)
    expect(continued.valley.game.state.inventory.coin).toBe(10)
  })
  it('retains rooms and floors on Continue and hands the exact exterior landing back to combat', () => {
    const j = new ValeJourney()
    const door = doorsById.get('house_a/front')!
    j.syncExterior(door.outside, 0)
    activate(j, 'Enter Weaver’s House')
    expect(j.valley.room?.site.id).toBe('house_a')
    j.valley.changeFloor('loft')
    const loaded = new ValeJourney(JSON.parse(JSON.stringify(j.snapshot())))
    expect(loaded.valley.room?.level).toBe('loft')
    expect(loaded.restoredPosition).toEqual(outsideReturn(door))
    loaded.valley.changeFloor('ground')
    const exit = loaded.valley.targets().find((t) => t.passage?.kind === 'outside')!
    Object.assign(loaded.valley.position, exit.at)
    activate(loaded, exit.label)
    expect(loaded.indoors).toBe(false)
    expect(loaded.takeExit()).toEqual(outsideReturn(door))
    expect(loaded.takeExit()).toBeNull()
  })
  it('presents original resident branches, persists choices and voices each speech once', () => {
    const j = new ValeJourney()
    const merchant = j.valley.actors.find((a) => a.npc === 'caravan_master')!
    j.syncExterior(merchant, 0)
    const voices: string[][] = []
    j.onStory = (keys) => voices.push(keys)
    activate(j, 'Speak with ' + merchant.name)
    expect(j.panel?.title).toBe(merchant.name)
    expect(j.panel?.body.length).toBeGreaterThan(20)
    const pick = j.panel!.choices.findIndex((c) => c.label !== 'Close' && !c.disabled)
    j.choose(pick)
    expect(voices.length).toBe(2)
    expect(new ValeJourney(j.snapshot()).valley.game.state.npcs.caravan_master.met).toBe(true)
  })
  it('connects actual ford and Cut victories to the water quest once', () => {
    const j = new ValeJourney()
    j.reconcileEncounters(true, true)
    const before = j.snapshot()
    j.reconcileEncounters(true, true)
    expect(j.snapshot()).toEqual(before)
    expect(before.defeated).toMatchObject({ ford_bandit_a: true, ford_bandit_b: true, cut_creature: true })
    expect(before.facts.ila_rescued).toBe(true)
  })
  it('falls back cleanly from a missing, corrupt or out-of-bounds world snapshot', () => {
    const j = new ValeJourney()
    expect(j.restoredPosition).toBeNull()
    expect(new ValeJourney({ bad: true }).restoredPosition).toBeNull()
    const invalid = j.snapshot()
    invalid.player.x = 100000
    expect(new ValeJourney(invalid).restoredPosition).toBeNull()
  })
})
