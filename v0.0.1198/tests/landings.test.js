import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import * as THREE from 'three'
import { Rig } from '../src/view/camera.js'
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

test('a runner arriving at a market anchor stands beside the merchant, even after restoring an overlap', () => {
  for (const n of world.npcs.filter((n) => !n.captain)) {
    const g = new Game(world),
      ctl = new Controller(world, g)
    Object.assign(g.p, { x: n.x, z: n.z, y: n.y })
    ctl.update(0.05, { x: 0, y: 0 }, { x: 0, z: 1 }, ctl.vesselPoses(0))
    assert.ok(Math.hypot(g.p.x - n.x, g.p.z - n.z) > 0.74, n.id)
    assertDry(g.p, n.id)
    const r = world.resolve(g.p.x, g.p.z, 0.42)
    assert.ok(Math.hypot(r.x - g.p.x, r.z - g.p.z) < 0.01, n.id + ' wall')
  }
})

test('the camera lifts clear of the runner against the Hoarhaven market stall', () => {
  const target = world.spawnPoint('hoarhaven', 'market')
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.25, 30000),
    rig = new Rig(camera, world)
  rig.yaw = 1.1
  rig.pitch = 0.24
  rig.want = 7
  for (let i = 0; i < 60; i++) rig.update(1 / 60, target)
  assert.ok(camera.position.y > target.y + 3.2, 'close-up should look down from above the shoulders')
  const r = world.resolve(camera.position.x, camera.position.z, 0.09)
  assert.ok(
    Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 0.001,
    'camera must stop before stall',
  )
  rig.yaw += Math.PI
  rig.update(1 / 60, target)
  assert.ok(rig.boom < 1.7, 'smooth release')
  for (let i = 0; i < 80; i++) rig.update(1 / 60, target)
  assert.ok(rig.boom > 3.2, 'returns to normal')
})

test('the customs walk leads straight from the packet past Teodor into the square', () => {
  const game = new Game(world),
    runner = new Controller(world, game),
    p = game.p
  const fwd = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) }
  const start = { ...p },
    a = world.plans.wellcross.props.find((o) => o.kind === 'well')
  assert.equal(world.plans.wellcross.orchard.length, 8)
  for (let i = 0; i < 32 * 30; i++) {
    runner.update(1 / 30, { x: 0, y: 1 }, fwd, runner.vesselPoses(i / 30))
    assert.ok(Math.abs((p.x - start.x) * fwd.z - (p.z - start.z) * fwd.x) < 0.01)
    assert.ok(!runner.swimming)
  }
  assert.ok(Math.hypot(a.x - p.x, a.z - p.z) < 2.7)
})

test('every named town character can be approached face to face', () => {
  for (const n of world.npcs.filter((n) => n.named && !n.captain)) {
    for (const d of [0, 2.35]) {
      const point = world.resolve(n.x + Math.sin(n.yaw) * d, n.z + Math.cos(n.yaw) * d, 0.42, {})
      const gap = Math.hypot(point.x - n.x, point.z - n.z)
      assert.ok(Math.abs(gap - d) < 0.27, n.name + ' blocked by scenery at ' + d + ' m')
      assert.ok(Math.abs(world.groundAt(point.x, point.z, n.y) - n.y) < 2, n.name + ' on wrong floor')
    }
  }
})

test('a pier keeps a walker dry without forcing a swimmer down onto the seabed', () => {
  const pier = world.plans.wellcross.surfaces.find((s) => s.kind === 'pier')
  const x = pier.x + 24 * Math.sin(pier.yaw),
    z = pier.z + 24 * Math.cos(pier.yaw)
  const water = world.terrain.waterLevel(x, z)
  assert.ok(world.terrain.height(x, z) < water - 3)
  for (const afloat of [true, false]) {
    const game = new Game(world)
    const ctl = new Controller(world, game)
    const y = afloat ? water - 1.25 : pier.y
    Object.assign(game.p, { x, z, y })
    for (let i = 0; i < 30; i++) ctl.update(0.05, { x: 0, y: 0 }, { x: 0, z: 1 }, [])
    assert.equal(ctl.swimming, afloat)
    assert.ok(Math.abs(game.p.y - y) < 0.08)
  }
})

// The direct line from the Brightsail's landing to Amaru passes a corner
// of the hull at Halcyra. The corner is not the open boarding ramp.
test('walk from the Sunward landing into Halcyra without stepping back aboard', () => {
  const g = new Game(world),
    runner = new Controller(world, g)
  const landing = world.network.landings.find((l) => l.id === 'sunward:halcyra')
  g.s.t = 7323.14
  const poses = runner.vesselPoses(g.s.t)
  const barge = poses.find((v) => v.route === landing.route && v.at === landing.from)
  assert.ok(barge)
  Object.assign(g.p, { x: landing.x, z: landing.z, y: landing.y })
  const angle = barge.yaw - Math.PI / 4
  const fwd = { x: Math.sin(angle), z: Math.cos(angle) }
  for (let i = 0; i < 80; i++) {
    runner.update(1 / 30, { x: 0, y: 1 }, fwd, poses)
    assert.equal(g.s.onboard, null, 'walking past the bow must not activate boarding')
  }
  assert.ok(Math.hypot(g.p.x - landing.x, g.p.z - landing.z) > 10)
})

test('a sprint along the harbour rail slides, a swimmer can climb out, and inland shortcuts fail', () => {
  for (const pier of world.surfaces.filter((s) => s.kind === 'pier')) {
    const g = new Game(world),
      ctl = new Controller(world, g)
    const a = Math.cos(pier.yaw),
      b = Math.sin(pier.yaw)
    // Past the last stack of cargo, on the seaward apron.
    const x = pier.x + (pier.hd - 21) * b,
      z = pier.z + (pier.hd - 21) * a
    Object.assign(g.p, { x, y: pier.y, z })
    assert.ok(world.terrain.waterLevel(x, z) > world.terrain.height(x, z))
    const fwd = { x: a * 0.8 + b * 0.6, z: -b * 0.8 + a * 0.6 }
    for (let i = 0; i < 60; i++) ctl.update(1 / 30, { x: 0, y: 1, sprint: true }, fwd, [])
    assert.equal(ctl.swimming, false, pier.owner)
    assert.ok(Math.hypot(g.p.x - x, g.p.z - z) > 8, 'longitudinal motion should continue')
    assert.equal(world.surfaceAt(g.p.x, g.p.z)?.kind, 'pier')
    assert.equal(ctl.climbLine(), false)
    Object.assign(g.p, { x, y: -1.25, z })
    ctl.update(1 / 30, { x: 0, y: 0 }, fwd, [])
    assert.equal(ctl.swimming, true)
    assert.ok(ctl.climbLine(), pier.owner)
    assert.equal(ctl.swimming, false)
    assert.equal(g.p.y, pier.y)
    assert.equal(world.surfaceAt(g.p.x, g.p.z)?.kind, 'pier')
    Object.assign(g.p, { x: x + a * 14, y: -1.25, z: z - b * 14 })
    ctl.swimming = true
    assert.equal(ctl.climbLine(), false)
  }
})
