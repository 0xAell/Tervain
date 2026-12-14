import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'

const data = JSON.parse(readFileSync(new URL('../src/data/world.json', import.meta.url)))
const chronicle = JSON.parse(readFileSync(new URL('../src/data/chronicle.json', import.meta.url)))
const world = new World(data, chronicle)

function assertDry({ x, y, z }, label) {
  assert.ok(world.groundAt(x, z, y) >= world.terrain.waterLevel(x, z), `${label} is under water`)
}

test('chart landings stay on dry ground in the selected town after the controller settles', () => {
  for (const town of world.towns) {
    const game = new Game(world)
    const controller = new Controller(world, game)
    const spawn = world.spawnPoint(town.id, town.dock ? 'pier' : 'plaza')
    assertDry(spawn, town.id)
    Object.assign(game.p, spawn)
    const poses = controller.vesselPoses(game.s.t)
    for (let i = 0; i < 20; i++) controller.update(0.05, { x: 0, y: 0 }, { x: 0, z: 1 }, poses)
    const location = world.locate(game.p.x, game.p.z)
    assert.equal(location.town?.id, town.id)
    assert.equal(location.realm?.id, town.realm)
    assert.equal(controller.swimming, false, town.id)
    assert.equal(controller.grounded, true, town.id)
    assert.equal(game.s.onboard, null, town.id)
  }
})

test('townspeople, workstations and gathering spots stand above the local water level', () => {
  for (const npc of world.npcs) if (!npc.captain) assertDry(npc, npc.id)
  for (const station of world.stations) assertDry(station, station.kind)
  for (const node of world.nodes) assertDry(node, node.id)
})
