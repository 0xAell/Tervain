import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { MootHall } from '../src/view/moot.js'
import { stones, posts, meetingState } from '../src/sim/moot.js'

const data = (file) => JSON.parse(readFileSync(new URL('../src/data/' + file + '.json', import.meta.url)))
const world = new World(data('world'), data('chronicle'))

test('the player can walk to the Charter table but cannot cross a standing stone', () => {
  const { x, z } = world.objectById.moot_stone
  for (const p of [...stones, ...posts.map((x) => ({ x, z: 0 })), { x: 0, z: 0 }]) {
    const r = world.resolve(x + p.x, z + p.z, 0.42, {})
    assert.ok(Math.hypot(r.x - x - p.x, r.z - z - p.z) > 0.7)
  }
  for (let d = 21; d >= 1.6; d -= 0.1) {
    const r = world.resolve(x, z + d, 0.42, {})
    assert.ok(Math.hypot(r.x - x, r.z - z - d) < 0.01)
  }
})
test('six seals and the seventh chair depend on their own decisions and verses', () => {
  const g = new Game(world)
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true })
  const hall = new MootHall(world, { solid: mat, craft: mat, glow: mat })
  hall.update(g, 0)
  assert.equal(hall.stones.length, 7)
  assert.ok(hall.stones.every((s) => !s.token.visible))
  assert.ok(hall.choices.every((c) => !c.group.visible))
  for (const stone of stones.slice(0, 6)) {
    assert.equal(g.quest('main_' + stone.seal).realm, stone.realm)
    g.s.quests['main_' + stone.seal] = { state: 'done' }
    for (let i = 0; i < 3; i++) g.post.s.lines[stone.realm + ':' + i] = 'line'
    assert.deepEqual(meetingState(g, stone), { signed: true, notes: [true, true, true] })
  }
  hall.update(g, 1)
  assert.equal(hall.stones.filter((s) => s.token.visible).length, 6)
  assert.ok(hall.stones.every((s) => s.notes.every((n) => n.visible)))
  for (const [i, key] of ['common', 'written', 'amended'].entries()) {
    g.s.flags = { [key]: true }
    g.s.quests.main_moot = { state: 'done' }
    hall.update(g, 2 + i)
    assert.deepEqual(
      hall.choices.filter((c) => c.group.visible).map((c) => c.key),
      [key],
    )
    assert.equal(hall.stones[6].token.visible, key === 'common')
  }
  let vertices = 0
  hall.root.traverse((o) => {
    const p = o.geometry?.attributes.position
    if (p) {
      vertices += p.count
      assert.ok(p.array.every(Number.isFinite), o.name + ' has invalid vertices')
    }
  })
  assert.ok(vertices > 1000 && vertices < 200000, 'Moot Isle scenery has ' + vertices + ' vertices')
})
