import { test } from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
import { World } from '../src/sim/world.js'
import { parcel, plotPoint, planting } from '../src/sim/holdings.js'
import { Landscape, CELL, BIOME } from '../src/sim/landscape.js'
import { Meadow } from '../src/view/meadow.js'
import { Flora } from '../src/view/flora.js'
import { Scene } from 'three'

const W = new World(data, story)
const T = W.terrain
const fields = W.landscape

test('the upper valley meets the hills without a vertical seam and preserves all 22 working veins', () => {
  const R = W.realmById.rillmarch
  const [x, z] = R.river.pts[0]
  for (let n = 0; n < 144; n++) {
    const a = (Math.PI * n) / 72
    const sample = (d) => T.height(x + Math.sin(a) * d, z + Math.cos(a) * d)
    assert.ok(Math.abs(sample(430.5) - sample(429.5)) < 2.1, 'spike at sample ' + n)
  }
  const ores = W.nodes.filter((n) => n.realm === 'rillmarch' && n.kind === 'ore')
  assert.equal(ores.length, 22)
  assert.deepEqual(
    ores.map((n) => [n.x, n.z]),
    R.veins,
  )
  for (const n of ores) assert.equal(n.y, T.height(n.x, n.z))
})

test('the sheared field map is reversible at the corners of each field, including negative coordinates', () => {
  for (let i = -126; i < -36; i += 3)
    for (let j = -126; j < 44; j += 2) {
      for (const [u, v] of [
        [0.001, 0.99],
        [0.45, 0.27],
        [0.999, 0.001],
      ]) {
        const p = plotPoint(i, j, u, v)
        const q = parcel(p.x, p.z)
        assert.equal(q.i, i)
        assert.equal(q.j, j)
        assert.ok(Math.abs(q.u / 79 - u) < 1e-8)
        assert.ok(Math.abs(q.v / 53 - v) < 1e-8)
      }
    }
})

test('field boundaries, orchards, hay and old trees stream reproducibly from either direction', () => {
  const reverse = new Landscape(W)
  const kinds = new Set()
  const seen = new Set()
  for (let i = -79; i <= -72; i++) for (let j = 3; j <= 10; j++) fields.cell(i, j)
  for (let i = -72; i >= -79; i--)
    for (let j = 10; j >= 3; j--) {
      const cell = fields.cell(i, j)
      assert.deepEqual(reverse.cell(i, j), cell)
      for (const p of cell.plants) {
        kinds.add(p.kind)
        assert.equal(Math.floor(p.x / CELL), i)
        assert.equal(Math.floor(p.z / CELL), j)
        const k = p.x + ',' + p.z
        assert.ok(!seen.has(k), 'two plants in the same place')
        seen.add(k)
        const s = T.sample(p.x, p.z, {})
        assert.ok(s.road <= 0.02 && s.h > s.water)
        assert.ok(s.h - p.y < 0.16 && s.h >= p.y)
      }
    }
  for (const kind of ['oak', 'birch', 'hedge', 'orchard', 'sheaf']) assert.ok(kinds.has(kind), kind)
})

test('all gathering sites, stops and road centrelines remain clear of solid vegetation and boulders', () => {
  const clear = (x, z, label) => {
    const pos = fields.resolve(x, z, 0.59, {})
    assert.ok(Math.hypot(x - pos.x, z - pos.z) < 0.001, label)
  }
  for (const p of [...W.sites, ...W.nodes, ...W.objects, ...W.loreStones]) clear(p.x, p.z, p.id)
  for (const r of W.realms)
    for (const road of r.roads)
      for (const [i, [x, z]] of road.pts.entries()) {
        const [ax, az] = road.pts[i - 1] ?? [x, z]
        const steps = Math.max(1, Math.ceil(Math.hypot(x - ax, z - az)))
        for (let k = 1; k <= steps; k++)
          clear(ax + ((x - ax) * k) / steps, az + ((z - az) * k) / steps, road.from + '-' + road.to)
      }
  assert.ok(fields.cells.size <= 600)
})

test('the player and camera stop at solid trunks even before the renderer visits a patch', () => {
  let count = 0
  for (let i = -78; i <= -73; i++)
    for (let j = 4; j <= 10; j++) {
      const cell = fields.cell(i, j)
      for (const q of cell.solid) {
        const p = cell.plants.find((p) => p.x === q.x && p.z === q.z)
        assert.ok(p)
        for (const radius of [0.42, 0.11]) {
          const resolved = W.resolve(p.x, p.z, radius)
          assert.ok(Math.hypot(resolved.x - q.x, resolved.z - q.z) >= q.r + radius - 0.0001, p.kind)
        }
        count++
      }
    }
  assert.ok(count > 100)
})

test('the same fields are planted in grass and terrain, with bounded geometry at all settings', () => {
  const scene = new Scene()
  const f = new Flora(W, scene, { flora: 380, grass: 0, pixel: 0.75 })
  assert.ok(f.meadow instanceof Meadow)
  const p = { x: -9552, z: 921 }
  const crops = new Set()
  for (let i = -975; i <= -947; i += 3)
    for (let j = 76; j < 102; j += 3) {
      for (const t of f.meadow.cell(i, j)) {
        const s = T.sample(t.x, t.z, {})
        assert.equal(s.h, t.y)
        if (t.index !== 2) continue
        const plot = {}
        crops.add(planting(s, t.x, t.z, Math.hypot(t.dx, t.dz), plot))
        assert.ok(plot.cover > 0.42)
      }
    }
  assert.deepEqual([...crops], [1])
  for (const q of [
    { flora: 380, grass: 0, pixel: 0.75 },
    { flora: 620, grass: 1, pixel: 1 },
    { flora: 900, grass: 1, pixel: 1.5 },
  ]) {
    f.setQuality(q)
    f.update(p, true)
    assert.equal(f.meadow.meshes.length, 3)
    const visible = f.meadow.meshes.reduce((n, m) => n + m.count, 0)
    assert.ok(visible > 400 && visible < 15000)
    for (const mesh of scene.children) {
      assert.ok(mesh.count < mesh.instanceMatrix.count, mesh.name || 'flora')
      assert.ok(mesh.geometry.attributes.position.count <= 3 * 2600)
      for (const attr of [mesh.geometry.attributes.position, mesh.instanceColor, mesh.instanceMatrix]) {
        assert.ok(attr.array.every(Number.isFinite))
      }
    }
    for (const k of Object.keys(f.meshes)) {
      assert.ok(f.meshes[k].far.geometry.attributes.position.count <= 3 * 360, k)
    }
  }
  assert.equal(BIOME.length, 7)
})
