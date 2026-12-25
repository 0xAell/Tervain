import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { SignalKite } from '../src/view/signal-kite.js'
import { advance, flight, poseAt } from '../src/sim/kite.js'

test('turns keep the wingtips in frame and the two ribbons pinned to the sail', () => {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(51, 1, 0.08, 1000)
  const kite = new SignalKite({ scene }, { hd: 37, x: 120, z: -41, y: 1, yaw: 1.7 }, new THREE.Texture())
  const props = [kite.line, kite.canopy, ...kite.streams.map((r) => r.mesh)]
  let disposed = 0
  for (const object of props) {
    for (const item of [object.geometry, object.material, object.material.map])
      item?.addEventListener('dispose', () => disposed++)
  }
  const sample = new THREE.Vector3()
  for (const [w, h] of [
    [1200, 760],
    [390, 840],
    [667, 375],
    [880, 800],
    [1366, 768],
    [320, 600],
  ]) {
    for (const fixed of [true, false]) {
      const f = flight('wellcross')
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      let initial
      for (let i = 0; i < 320; i++) {
        // Include slow frames, travel to each corner, and turn at full line.
        const dt = i % 11 === 0 ? 0.075 : 1 / 30
        advance(f, dt, i % 140 < 70 ? 1 : -1, i % 270 < 135 ? 1 : -1, false)
        kite.draw(f, poseAt(f), dt, camera, false, fixed, 0.3, w, h)
        scene.updateMatrixWorld()
        camera.updateMatrixWorld()
        if (fixed) {
          const matrix = camera.matrixWorld.toArray()
          if (!initial) initial = matrix
          else assert.deepEqual(matrix, initial)
        }
        const pos = kite.canopy.geometry.attributes.position
        for (let j = 0; j < pos.count; j += 13)
          for (const idx of [j, j + 12]) {
            sample.fromBufferAttribute(pos, idx).applyMatrix4(kite.canopy.matrixWorld).project(camera)
            assert.ok(
              Math.abs(sample.x) < 1 && Math.abs(sample.y) < 1 && Math.abs(sample.z) < 1,
              'Wing out of frame at ' + w + 'x' + h + ' tick ' + f.tick,
            )
          }
        for (const r of kite.streams) {
          const head = sample
            .fromBufferAttribute(pos, (24 + 19 * r.side) * 13)
            .applyMatrix4(kite.canopy.matrix)
          assert.ok(head.distanceTo(r.nodes[0]) < 1e-5)
          for (let i = 1; i < r.nodes.length; i++) {
            const span = r.nodes[i].distanceTo(r.nodes[i - 1])
            assert.ok(Math.abs(span - r.length) < 1e-6)
          }
        }
      }
    }
  }
  kite.close()
  assert.equal(disposed, 9)
  assert.equal(scene.children.length, 0)
})
