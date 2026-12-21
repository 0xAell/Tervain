import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { Game } from '../src/sim/game.js'
import { World } from '../src/sim/world.js'
import { OreBurst, oreStone } from '../src/view/ore.js'
import { fragmentPose } from '../src/sim/fracture.js'

const node = Object.freeze({ kind: 'ore', item: 'iron_ore', x: -17.7, y: 36, z: 0.37 })
const vec = (a, i) => new THREE.Vector3().fromBufferAttribute(a, i)
const geometry = () => new OreBurst(oreStone(), () => node.y)

test('the unbroken surface, colour seams and enclosed volume survive a radial subdivision', () => {
  const burst = geometry()
  burst.strike(node)
  burst.update(0)
  const { position: p, color: c } = burst.mesh.geometry.attributes
  const { position: o, color: v } = oreStone().attributes
  assert.equal(p.count, o.count * 4)
  assert.equal(new Set(burst.pieces.map((a) => a.group)).size, 12)
  let volume = 0
  let before = 0
  const triple = (a, b, c) => a.dot(b.clone().cross(c)) / 6
  const seams = new Map()
  for (let i = 0; i < o.count; i += 3) {
    const offset = i * 4
    const shell = [0, 1, 2].map((j) => vec(o, i + j))
    before += triple(...shell)
    const center = shell.reduce((sum, a) => sum.add(a), new THREE.Vector3()).multiplyScalar(0.25)
    for (let j = 0; j < 3; j++) {
      assert.ok(vec(p, offset + j).distanceTo(shell[j]) < 1e-6)
      assert.ok(vec(c, offset + j).distanceTo(vec(v, i + j)) < 1e-6)
    }
    for (let j = 0; j < 12; j++) {
      const key = vec(p, offset + j)
        .toArray()
        .map((v) => v.toFixed(4))
        .join(',')
      const rgb = vec(c, offset + j).toArray()
      if (seams.has(key)) assert.deepEqual(seams.get(key), rgb)
      seams.set(key, rgb)
    }
    for (let j = 0; j < 12; j += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => vec(p, offset + j + k))
      assert.ok(triple(a.sub(center), b.sub(center), d.sub(center)) > 0, 'every face winds outward')
      volume += triple(a, b, d)
    }
  }
  assert.ok(Math.abs(before - volume) < 1e-6)
  assert.equal(seams.size, 21)
})

test('neighbouring pieces share one impulse before breaking up and landing on a cheap ground proxy', () => {
  const burst = geometry()
  burst.strike(node)
  const [a, b] = burst.pieces.filter((a) => a.group === 0)
  const sample = (part, t) => fragmentPose(part, t)
  assert.deepEqual(sample(a, 0.1), sample(b, 0.1))
  assert.notDeepEqual(sample(a, 0.36), sample(b, 0.36))
  assert.ok(Math.abs(sample(a, 0.16).x - sample(a, 0.16 + 1e-7).x) < 1e-5)
  for (const piece of burst.pieces) {
    const p = sample(piece, 1.2)
    assert.ok(Math.abs(p.y + piece.center.y - piece.floor) < 1e-5)
    assert.ok(p.size < 1)
  }
  assert.ok(sample(a, 0.3).y > sample(a, 0).y)
})
test('the same motion at 30 and 90 Hz, bounded storage and instant reduced-motion cancellation', () => {
  const a = geometry(),
    b = geometry()
  a.strike(node)
  b.strike(node)
  const attr = a.mesh.geometry.getAttribute('position')
  for (let i = 0; i < 12; i++) a.update(1 / 30)
  for (let i = 0; i < 36; i++) b.update(1 / 90)
  assert.deepEqual(attr.array, b.mesh.geometry.getAttribute('position').array)
  a.update(2)
  assert.equal(a.mesh.visible, false)
  for (let i = 0; i < 10; i++) a.strike(node)
  assert.equal(a.mesh.geometry.getAttribute('position'), attr)
  assert.equal(a.mesh.visible, true)
  a.update(0.1, true)
  assert.equal(a.mesh.visible, false)
  a.strike(node, true)
  assert.equal(a.mesh.visible, false)
  assert.equal(a.strike({ ...node, kind: 'herb' }), false)
  assert.equal(a.mesh.visible, false)
})
test('mining awards one item and a repeated action cannot replay it', () => {
  const load = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
  const w = new World(load('world'), load('chronicle'))
  const g = new Game(w)
  const ore = w.nodes.find((n) => n.kind === 'ore')
  const before = g.count(ore.item)
  assert.ok(g.pick(ore.id))
  const save = JSON.stringify(g.s)
  const burst = geometry()
  burst.strike(ore)
  burst.update(0.32)
  assert.equal(g.pick(ore.id), false)
  assert.equal(g.count(ore.item), before + 1)
  assert.equal(JSON.stringify(g.s), save)
})
