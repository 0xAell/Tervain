import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data/world.json' with { type: 'json' }
import chronicle from '../src/data/chronicle.json' with { type: 'json' }
import { MeshStandardMaterial, Box3 } from 'three'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'
import { outpost } from '../src/view/relics.js'
import { salvaged } from '../src/sim/relics.js'
const W = new World(data, chronicle)

test('the runner can reach both chests from the open end of the nave or hold', () => {
  for (const site of Object.values(W.outposts)) {
    const g = new Game(W),
      runner = new Controller(W, g)
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
    ]) {
      const from = site.point(47 * dx, 47 * dz)
      const target = site.point(0, 0)
      Object.assign(g.p, from, { y: W.groundAt(from.x, from.z) })
      const fwd = { x: (target.x - from.x) / 47, z: (target.z - from.z) / 47 }
      for (let i = 0; i < 680; i++) {
        runner.update(1 / 60, { x: 0, y: 1 }, fwd, [])
      }
      const d = Math.hypot(g.p.x - target.x, g.p.z - target.z)
      assert.ok(d < 3 && d > 0.86, site.o.id + ' ' + dz + ' stopped ' + d)
      assert.ok(Math.abs(g.p.y - site.o.y) < 0.5)
      assert.equal(runner.swimming, false)
    }
  }
})

test('the ribs and pillars keep their footing outside the original spawns and resources', () => {
  for (const site of Object.values(W.outposts)) {
    assert.ok(site.blocks.length >= 18)
    for (const b of site.blocks) {
      const r = W.resolve(b.x, b.z, 0.42)
      assert.ok(Math.hypot(r.x - b.x, r.z - b.z) > 0.54)
    }
    for (const node of [...W.nodes, ...W.zones.flatMap((z) => z.spawns.map(([x, z]) => ({ x, z })))]) {
      if (Math.hypot(site.o.x - node.x, site.o.z - node.z) > 50) continue
      const p = W.resolve(node.x, node.z, 0.69)
      assert.equal(p.x, node.x)
      assert.equal(p.z, node.z)
    }
  }
})

test('the hinged cover follows the actual quest step, including loading directly into a cleared site', () => {
  const m = new MeshStandardMaterial(),
    mats = { solid: m, craft: m, glow: m, cloth: m }
  for (const [id, quest, step] of [
    ['archive_chest', 'main_oases', 2],
    ['wreck_chest', 'side_lost_net', 0],
  ]) {
    const g = new Game(W),
      site = W.outposts[id],
      root = outpost(site, mats)
    const lid = root.getObjectByName('Hinged cover')
    const q = (g.s.quests[quest] = { state: 'active', step })
    let triangles = 0,
      draws = 0
    root.traverse((o) => {
      if (!o.isMesh) return
      draws++
      triangles += o.geometry.attributes.position.count / 3
      for (const attr of Object.values(o.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    })
    assert.ok(draws <= 10)
    assert.ok(triangles < 52000)
    const box = new Box3().setFromObject(root)
    assert.ok(box.max.y > site.o.y + 14)
    root.userData.update(g, 1)
    assert.ok(!salvaged(g, id))
    assert.ok(Math.abs(lid.rotation.x) < 1e-5)
    q.step++
    root.userData.update(g, 1.35)
    assert.ok(lid.rotation.x < -0.4 && lid.rotation.x > -1.4)
    root.userData.update(g, 2)
    assert.ok(lid.rotation.x < -1.75)
    q.state = 'done'
    const copy = outpost(site, mats)
    copy.userData.update(g, 0)
    assert.equal(copy.getObjectByName('Hinged cover').rotation.x, lid.rotation.x)
    const fresh = new Game(W)
    root.userData.update(fresh, 0)
    assert.ok(Math.abs(lid.rotation.x) < 0.001)
  }
})
