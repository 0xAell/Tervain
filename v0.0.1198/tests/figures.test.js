import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { Figure, Beast } from '../src/view/figures.js'

const world = JSON.parse(readFileSync(new URL('../src/data/world.json', import.meta.url)))
const runner = { outfit: 'runner', hair: '#5a3a24', build: 'plain', seed: 3 }
const hero = () => new Figure(runner, { sword: true })

function bounds(actor) {
  actor.root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(actor.root, true)
  assert.ok([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite))
  return box
}

function verifyRig(actor, triangleLimit) {
  const mesh = actor.body
  assert.ok(mesh.isSkinnedMesh)
  assert.equal(mesh.geometry.groups.length, 0)
  const meshes = []
  actor.root.traverse((o) => {
    if (o.isMesh) meshes.push(o)
  })
  assert.equal(meshes.length, actor.blade ? 2 : 1)
  assert.ok(mesh.geometry.index.count / 3 < triangleLimit)
  const { skinWeight, skinIndex, position, color, uv } = mesh.geometry.attributes
  assert.equal(color.count, position.count)
  assert.equal(uv.count, position.count)
  assert.equal(skinIndex.count, position.count)
  assert.equal(skinWeight.count, position.count)
  const bones = mesh.skeleton.bones
  assert.equal(new Set(bones.map((b) => b.name)).size, bones.length)
  for (let i = 0; i < position.count; i++) {
    assert.ok(skinIndex.getX(i) < bones.length && skinIndex.getY(i) < bones.length)
    assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-6)
  }
  for (const i of mesh.geometry.index.array) assert.ok(i < position.count)
}

test('the runner and every occupation have one bound costume and fit the dialogue camera', () => {
  const jobs = new Map(world.npcs.map((npc) => [npc.look.outfit, npc.look]))
  jobs.set('runner', runner)
  for (const look of jobs.values()) {
    const person = new Figure(look, { sword: ['runner', 'warden', 'soldier'].includes(look.outfit) })
    verifyRig(person, 6200)
    const b = bounds(person)
    assert.ok(b.max.y > 1.63 && b.max.y < 2.07, look.outfit)
    assert.ok(Math.abs(b.min.y) < 0.013, look.outfit)
    let open = 0,
      bent = 0
    for (let i = 0; i < 24; i++) {
      person.animate(0.1, 0, { talk: true })
      open = Math.max(open, person.joints.chin.rotation.x)
      bent = Math.max(bent, -person.elbows[0].rotation.x)
    }
    assert.ok(open > 0.052 && bent > 0.8, look.outfit)
  }
})

test('matching appearances share a bind pose, never the moving bones or their GPU resources', () => {
  const a = hero(),
    b = hero()
  assert.equal(a.body.geometry, b.body.geometry)
  assert.equal(a.body.material, b.body.material)
  assert.equal(a.blade.geometry, b.blade.geometry)
  assert.notEqual(a.body.skeleton, b.body.skeleton)
  assert.notEqual(a.joints.head, b.joints.head)
  const pose = b.joints.head.quaternion.clone()
  a.animate(0.5, 8.2)
  assert.ok(pose.equals(b.joints.head.quaternion))
  assert.ok(!pose.equals(a.joints.head.quaternion))
  const scene = new THREE.Scene()
  scene.add(a.root, b.root)
  a.body.skeleton.computeBoneTexture()
  b.body.skeleton.computeBoneTexture()
  scene.remove(a.root)
  assert.equal(a.body.skeleton.boneTexture, null)
  assert.ok(b.body.skeleton.boneTexture.isTexture)
  a.dispose()
  scene.remove(b.root)
})

test('walking maintains ground contact, sprinting adds flight and the scarf trails the stride', () => {
  const f = hero()
  const home = new THREE.Vector3(-8757, 12, 1244)
  f.root.position.copy(home)
  f.root.rotation.y = 0.73
  const idle = f.joints.scarf.rotation.x
  for (const speed of [1.35, 1.9, 5.1, 8.2]) {
    f.animate(1, speed)
    let low = Infinity,
      high = -Infinity,
      bend = 0
    for (let i = 0; i < 80; i++) {
      f.animate(1 / 60, speed)
      f.root.updateMatrixWorld(true)
      let contact = Infinity
      for (const ankle of f.ankles) {
        for (const z of [-0.085, 0.193]) {
          const sole = ankle.localToWorld(new THREE.Vector3(0, -0.084, z))
          contact = Math.min(contact, sole.y - home.y)
        }
      }
      low = Math.min(low, contact)
      high = Math.max(high, contact)
      bend = Math.max(bend, f.knees[0].rotation.x)
      assert.ok(f.blade.localToWorld(new THREE.Vector3(0, 0.98, 0)).y > home.y)
    }
    assert.ok(low > -0.005 && low < 0.005)
    if (speed < 2) assert.ok(high < 0.005)
    else {
      assert.ok(high > 0.02)
      assert.ok(bend > 1.3)
      assert.ok(f.joints.scarf.rotation.x > idle + 0.24)
    }
    assert.ok(f.root.position.equals(home))
    assert.equal(f.root.rotation.y, 0.73)
  }
})

test('the cut crosses the target as damage resolves, then recovers into guard', () => {
  const f = hero()
  const tip = (swing) => {
    f.animate(1 / 60, 0, { swing })
    return f.blade.localToWorld(new THREE.Vector3(0, 0.98, 0))
  }
  const start = tip(1),
    raised = tip(0.71),
    impact = tip(0.55),
    through = tip(0.44),
    rest = tip(0)
  assert.ok(raised.y > 2.3)
  assert.ok(impact.z > 1.65 && impact.y > 0.9 && impact.y < 1.6)
  assert.ok(raised.x > 0 && through.x < 0)
  assert.ok(start.distanceTo(rest) < 0.03)
  f.animate(0.5, 0, { guard: true })
  assert.ok(f.blade.localToWorld(new THREE.Vector3(0, 0.98, 0)).y > 1.65)
  f.animate(0.5, 2.4, { swim: true, grounded: false })
  assert.equal(f.blade.visible, false)
  assert.ok(f.joints.pelvis.rotation.x > 0.8)
  assert.ok(f.joints.head.getWorldPosition(new THREE.Vector3()).y > 1.25)
  f.animate(0.5, 5.1, { grounded: false, vy: 4 })
  assert.ok(f.blade.visible)
  assert.ok(bounds(f).min.y > 0.02)
  f.animate(1 / 60, 0, { grounded: true })
  assert.ok(f.landing > 0.5)
})

test('every creature has one reusable skin, a wind-up, a forward lunge and a terminal pose', () => {
  for (const def of Object.values(world.creatures)) {
    const b = new Beast(def),
      other = new Beast(def)
    b.phase = 0.16
    b.time = 0.84
    verifyRig(b, 3000)
    assert.equal(b.body.geometry, other.body.geometry)
    assert.notEqual(b.joints.spine, other.joints.spine)
    b.animate(0.125, { state: 'idle', speed: 0 })
    if (!def.flying) assert.ok(Math.abs(bounds(b).min.y) < 0.03, def.name)
    b.animate(0.125, { state: 'chase', speed: def.speed })
    const stride = bounds(b)
    assert.ok(stride.max.y > stride.min.y + 0.32)
    b.animate(0.04, { state: 'attack', speed: 0, wind: 0.126 })
    assert.ok(b.joints.spine.position.z < -0.09)
    b.animate(0.04, { state: 'attack', speed: 0, wind: 0, cd: 1.4 })
    assert.ok(b.joints.spine.position.z > 0.23)
    b.animate(0.04, { state: 'dead', speed: 0, dead: 1, fly: def.flying ? 6 : 0 })
    assert.ok(b.root.visible)
    if (def.flying) assert.ok(b.inner.position.y < -5.5)
    b.animate(0.04, { state: 'dead', speed: 0, dead: 8.1 })
    assert.equal(b.root.visible, false)
  }
})

test('the harrier folds at the wrist and neighbouring carapace limbs alternate', () => {
  const bird = new Beast(world.creatures.cliff_harrier)
  bird.time = 0
  bird.animate(0.092, { state: 'chase', speed: 9 })
  assert.ok(bird.wings[1].rotation.z > 0.76)
  assert.ok(Math.abs(bird.wings[0].rotation.z + bird.wings[1].rotation.z) < 1e-6)
  assert.notEqual(bird.wrists[0].rotation.z, bird.wings[0].rotation.z)
  for (const def of [world.creatures.dune_stalker, world.creatures.shore_crab, world.creatures.fen_lurker]) {
    const b = new Beast(def)
    b.phase = 0
    b.time = 0.62
    for (let i = 0; i < 36; i++) {
      b.animate(1 / 36, { state: 'chase', speed: def.speed })
      assert.ok(bounds(b).min.y > -0.06, def.name)
    }
    assert.ok(b.legs[0].rotation.y * b.legs[2].rotation.y < 0)
  }
})

test('footfalls follow the actual cadence at both frame rates and stop in the air and water', () => {
  for (const [speed, expected] of [
    [1.9, 12],
    [5.1, 16],
    [8.2, 20],
  ]) {
    for (const rate of [30, 60]) {
      const f = hero()
      let count = 0
      for (let frame = 0; frame < rate * 5; frame++) {
        f.animate(1 / rate, speed)
        if (f.footstep) count++
      }
      assert.ok(Math.abs(count - expected) <= 1)
      for (const state of [{ grounded: false, vy: 3 }, { swim: true }]) {
        for (let i = 0; i < rate; i++) {
          f.animate(1 / rate, speed, state)
          assert.equal(f.footstep, false)
        }
      }
    }
  }
})

test('town stance, six equipped weapons and guard all use the runner rig', () => {
  const f = new Figure(runner, { sword: true, scabbard: true })
  const shapes = new Set()
  for (const weapon of [
    'worn_blade',
    'arming_sword',
    'fjord_longsword',
    'halcyran_sabre',
    'ember_blade',
    'skysteel_sabre',
  ]) {
    f.animate(0.45, 2, { weapon, peaceful: true })
    assert.equal(f.blade.visible, false)
    assert.equal(f.sheath.visible, true)
    assert.ok(f.sheath.localToWorld(new THREE.Vector3(0, 1, 0)).y > 0.13)
    f.animate(0.1, 0, { weapon, guard: true })
    assert.equal(f.blade.visible, true)
    assert.equal(f.sheath.visible, false)
    shapes.add(f.blade.geometry)
  }
  assert.equal(shapes.size, 6)
})
