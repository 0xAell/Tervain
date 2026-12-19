import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { woodland, SPECIES } from '../src/view/woodland.js'
import { freighthouse } from '../src/view/freighthouse.js'
import { Kit } from '../src/view/kit.js'
import { GOODS } from '../src/data/houses.js'

test('both detail levels of each tree stay rooted and retain the crown silhouette', () => {
  for (const kind of SPECIES) {
    const near = woodland(kind, true),
      far = woodland(kind, false)
    for (const g of [near, far]) {
      g.computeBoundingBox()
      assert.ok(g.boundingBox.min.y < 0, kind + ' must sit in the soil')
      assert.equal(g.attributes.color.count, g.attributes.position.count)
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), kind)
    }
    const a = near.boundingBox.getSize(new THREE.Vector3()),
      b = far.boundingBox.getSize(new THREE.Vector3())
    assert.ok(Math.abs(a.y - b.y) < a.y * 0.17, kind + ' has a height discontinuity')
    assert.ok(Math.abs(a.x - b.x) < a.x * 0.31, kind + ' has a width discontinuity')
    assert.ok(far.attributes.position.count < near.attributes.position.count, kind)
    assert.ok(far.attributes.position.count <= 3 * 340, kind + ' distant geometry budget')
    assert.ok(near.attributes.position.count <= 3 * 2200, kind + ' street geometry budget')
  }
})

test('every export has its own physical display and the counter stays clear at eye height', () => {
  const counts = new Set()
  for (const kind of Object.keys(GOODS)) {
    const k = new Kit()
    freighthouse(k, 0xab3826, kind)
    const group = k.build({ solid: {}, cloth: {}, craft: {}, glow: {} })
    let n = 0
    for (const mesh of group.children) {
      const p = mesh.geometry.attributes.position
      n += p.count
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        assert.ok(Number.isFinite(x + y + z))
        if (z > 0 && Math.abs(x) < 0.4) assert.ok(y < 1.46 || y > 1.94, 'keeper sight line')
      }
    }
    counts.add(n)
  }
  assert.ok(counts.size >= 5)
})
