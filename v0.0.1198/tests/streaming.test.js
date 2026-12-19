import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Scene } from 'three'
import { Land } from '../src/view/land.js'

// At a quadtree split the old parent must cover *all* four children until
// the last is ready, even if the cache reaches its eviction threshold.
function terrain() {
  const land = new Land({ data: { bounds: [0, 0, 4096, 4096] } }, new Scene())
  const disposed = new Set()
  land.build = (t) => {
    const mesh = new Object3D()
    mesh.geometry = { dispose: () => disposed.add(t.key) }
    t.mesh = mesh
  }
  return { land, disposed }
}

test('late in a session, a partially built sibling group survives cache pressure', () => {
  const { land, disposed } = terrain()
  land.frame = 9000
  const parent = land.tile(0, 0, 0)
  land.build(parent)
  for (let i = 0; i < 1100; i++) land.build(land.tile(6, i % 64, Math.floor(i / 64)))
  const want = [
    [1, 0, 0, 0],
    [1, 0, 1, 0],
    [1, 1, 0, 0],
    [1, 1, 1, 0],
  ]
  land.wanted = () => want
  const ready = want.slice(0, 3).map((x) => land.tile(...x))
  for (const tile of ready) land.build(tile)
  land.update({}, 0)
  assert.deepEqual(land.group.children, [parent.mesh])
  for (const tile of ready) {
    assert.ok(!disposed.has(tile.key), 'discarded an occluded tile that was still requested')
    assert.equal(land.cache.get(tile.key), tile)
  }
  land.update({}, Infinity)
  assert.equal(land.group.children.length, 4)
  for (const tile of ready) assert.equal(tile.mesh.parent, land.group)
  assert.ok(disposed.size > 0)
})

test('rapid crossings keep active leaves and release older hidden meshes', () => {
  const { land, disposed } = terrain()
  for (let n = 0; n < 12; n++) {
    const want = Array.from({ length: 400 }, (_, i) => [6, i % 64, n * 7 + Math.floor(i / 64), 0])
    land.wanted = () => want
    land.update({}, Infinity)
    assert.equal(land.group.children.length, 400)
    assert.ok(land.cache.size <= 900, 'inactive regions accumulate ' + land.cache.size + ' tiles')
    for (const [l, i, j] of want) assert.ok(!disposed.has([l, i, j].join(':')))
  }
  assert.ok(disposed.size >= 3900)
})
