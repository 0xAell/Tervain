import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { mallow, sailor, ray } from '../src/life.js'

test('Mallow swims with phase-lagged fore/hind flipper strokes, rudder turn, and reduced-motion stillness', () => {
  const shell = new T.Group()
  const swim = mallow(shell)
  // shell children: [carapaceMesh, headGroup, finFL, finBL, finFR, finBR]
  const head = shell.children[1]
  const finForeL = shell.children[2]
  const finHindL = shell.children[3]

  swim(1.2, 14, 0.85, false)
  assert.notEqual(finForeL.rotation.z, finHindL.rotation.z, 'fore and hind flippers swim with phase lag')
  assert.notEqual(finForeL.rotation.x, 0, 'fore flippers feather hydrofoil pitch during stroke')
  assert.ok(Math.abs(head.rotation.y) > 0.01, 'head tracks turn direction')

  swim(2.4, 14, 0.85, true)
  assert.equal(finForeL.rotation.x, 0)
  assert.equal(head.rotation.x, 0)
  assert.equal(head.rotation.y, 0)
})

test('sailor articulates left and right arms across walk, dash, fishing, greeting, and reduced motion', () => {
  const parent = new T.Group()
  const hero = sailor(parent, -1)
  const { body } = hero
  const [armL, armR] = hero.arms

  hero.pose(0.5, 0.6, true, false)
  assert.ok(armL.rotation.x * armR.rotation.x < 0, 'walking swings left and right arms in opposite phase')

  hero.pose(0.5, 0.6, true, true)
  assert.ok(armL.rotation.x > 0.5 && armR.rotation.x > 0.5, 'dashing sweeps both arms back')

  hero.pose(1.0, 0, false, false, { fishing: true, splash: true })
  assert.ok(armR.rotation.x < -0.6, 'fishing extends casting arm forward')

  const villager = sailor(parent, 2)
  const [, vArmR] = villager.arms
  villager.pose(1.1, 0, false, false, { greeting: true })
  assert.ok(vArmR.rotation.x < -1.3, 'islander raises arm in greeting wave')

  hero.pose(1.5, 0.8, true, true, { reduced: true })
  assert.equal(armL.rotation.x, 0)
  assert.equal(body.position.y, 0)
})

test('diving rays undulate articulated pectoral wings by encounter phase and dispose cleanly', () => {
  const actor = ray(true)
  const wingL = actor.root.children[1]
  const wingR = actor.root.children[2]

  actor.pose(0.7, 'aim', 1, false)
  assert.ok(Math.abs(wingL.rotation.z + wingR.rotation.z) < 1e-6, 'wings beat symmetrically across body')
  assert.notEqual(wingL.rotation.z, 0)

  actor.pose(0.7, 'dive', 1, true)
  assert.equal(wingL.rotation.z, 0)
  assert.equal(actor.root.rotation.x, 0)
  actor.dispose()
})
