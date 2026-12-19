import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Rig } from '../src/view/camera.js'
import { Kit } from '../src/view/kit.js'
import { hull, airTrim, cutSail } from '../src/view/shipyard.js'
import { DECK, beamAt, standingWidth, heightOn } from '../src/sim/deck.js'

test('planks meet the runner, from the broad gangway to the narrowing bow', () => {
  for (const [kind, d] of Object.entries(DECK)) {
    const kit = new Kit(),
      lamp = new Kit()
    hull(kit, lamp, kind, 0x4f847b)
    // Project down onto actual triangles, checking that there is no
    // top surface at the runner’s waist, even on a tilted approach.
    const material = new THREE.MeshBasicMaterial({ vertexColors: true })
    const boat = kit.build({ m: material })
    boat.updateMatrixWorld(true)
    const ray = new THREE.Raycaster()
    assert.ok(beamAt(d, d.hd) < beamAt(d, 0))
    assert.equal(standingWidth(d, 0), d.hw)
    for (let z = d.cabin + 0.33; z <= d.hd; z += 0.325) {
      for (const x of [-0.92, 0, 0.92]) {
        ray.set(new THREE.Vector3(standingWidth(d, z) * x, 1.77, z), new THREE.Vector3(0, -1, 0))
        const h = ray.intersectObject(boat)[0]?.point.y
        assert.ok(Math.abs(h) < 0.001, kind + ' plank height ' + h + ' at ' + z)
      }
    }
    const v = { y: 11, yaw: 1.07, roll: -0.04, pitch: 0.245 }
    const pt = new THREE.Vector3(1.81, 0, 5.6).applyEuler(new THREE.Euler(v.pitch, v.yaw, v.roll, 'YXZ'))
    assert.ok(Math.abs(heightOn(v, 1.81, 5.6) - 0.038 - v.y - pt.y) < 1e-6)
  }
})

test('airship fittings and bicolour furling sails bake to finite geometry', () => {
  const kit = new Kit(),
    light = new Kit()
  airTrim(kit, light, 0x1f344b)
  const sail = new Kit()
  cutSail(sail, 8.4, 7.92, new THREE.Color(0xb84321), false)
  for (const [bucket, obj] of [
    ['m', kit],
    ['g', light],
    ['m', sail],
  ]) {
    const model = obj.build({ [bucket]: new THREE.MeshBasicMaterial({ vertexColors: true }) })
    assert.equal(model.children.length, 1)
    const { color, position, normal } = model.children[0].geometry.attributes
    assert.ok(position.count > 100)
    for (const a of [position, color, normal]) assert.ok(a.array.every(Number.isFinite))
    if (obj === sail) assert.ok(new Set(color.array).size > 7)
  }
})

test('camera follows the vessel immediately on landfall and comes back to the runner ashore', () => {
  const cam = new THREE.PerspectiveCamera(55, 1.6, 0.1, 8000)
  const world = {
    network: { landings: [] },
    terrain: { sample: () => ({ h: 0, water: 0 }) },
    resolve: (x, z) => ({ x, z }),
  }
  for (const vessel of ['sky', 'sea']) {
    const rig = new Rig(cam, world)
    const pose = { route: { kind: vessel }, yaw: 3.135, x: 2500, y: 13, z: 2070 }
    const p = { x: 2501, y: 13, z: 2071, yaw: 0.71 }
    rig.update(0.016, p, { vessel, pose })
    assert.ok(rig.boom >= 30)
    const yaw = rig.yaw
    pose.yaw = -3.135
    pose.z = p.z = -7000
    rig.update(0.016, p, { vessel, pose })
    assert.ok(Math.abs(rig.yaw - yaw) < 0.02, 'shortest turn through north')
    assert.equal(rig.focus.z, -7000)
    rig.wide = false
    rig.changeBerth(pose)
    rig.update(0.016, p, { vessel, pose })
    assert.ok(rig.boom < 7)
    assert.equal(rig.focus.x, p.x)
    rig.update(0.016, p, {})
    assert.equal(rig.passage, null)
    assert.equal(rig.boom, 6.5)
  }
})
