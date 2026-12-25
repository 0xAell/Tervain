import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { FrameTrail, readTake, sampleCue, locate, duration, delivery, frameAt } from '../src/sim/direction.js'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Figure } from '../src/view/figures.js'
import { Rig } from '../src/view/camera.js'
const data = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const w = new World(data('world'), data('chronicle'))
const take = data('last-turn')
const cast = w.npcs.filter((n) => !n.captain).map((n) => n.id)
const first = take.cues[0]

test('directions round-trip without bringing executable code or save fields into rehearsal', () => {
  assert.deepEqual(readTake(JSON.stringify(take), cast), take)
  assert.throws(() => readTake('界'.repeat(22000), cast), /64 KiB/)
  for (const change of [
    { seconds: 0 },
    { fov: 120 },
    { actor: 'missing' },
    { jaw: -9 },
    { line: {} },
    { line: ' ' },
    { flags: { wells_free: true } },
    { arc: 1e20 },
    { angle: null },
  ]) {
    assert.throws(() => readTake(JSON.stringify({ ...take, cues: [{ ...first, ...change }] }), cast))
  }
  for (const invalid of [
    { ...take, cues: [] },
    { ...take, cues: Array(33).fill(first) },
    { ...take, format: 'save' },
    { ...take, action: 'start' },
  ])
    assert.throws(() => readTake(JSON.stringify(invalid), cast))
  assert.throws(() => readTake(' '.repeat(65537), cast))
})
test('a cut owns its first frame, a held camera freezes travel while the captions continue', () => {
  const total = duration(take)
  assert.equal(locate(take, -1).index, 0)
  assert.equal(locate(take, first.seconds).index, 1)
  assert.equal(locate(take, total + 10).elapsed, take.cues.at(-1).seconds)
  const cue = { ...first, arc: 45, push: 0.5 }
  assert.notDeepEqual(sampleCue(cue, 0), sampleCue(cue, first.seconds))
  assert.deepEqual(sampleCue(cue, 0, true), sampleCue(cue, first.seconds, true))
  assert.equal(sampleCue(cue, 0).distance, first.distance)
  assert.equal(sampleCue(cue, first.seconds).distance, first.distance * 0.5)
})
test('camera, route and actors can be rehearsed out of order without advancing the game', () => {
  const game = new Game(w),
    before = game.serialize()
  for (const cue of [...take.cues].reverse()) {
    const n = w.npcs.find((n) => n.id === cue.actor)
    const a = frameAt(w, n, cue, 0.1)
    frameAt(w, n, cue, cue.seconds)
    assert.deepEqual(frameAt(w, n, cue, 0.1), a)
    assert.ok([...a.pos, ...a.look].every(Number.isFinite))
    assert.ok(a.pos[1] > w.terrain.height(a.pos[0], a.pos[2]))
    assert.ok(a.look[1] > n.y + 1.3)
  }
  assert.equal(game.serialize(), before)
})
test('brows, eyelids, jaw and listening pose are independent and do not affect the other rig', () => {
  const a = new Figure(w.npcs[0].look),
    b = new Figure(w.npcs[0].look)
  a.animate(0.1, 0, { performance: { brows: 1, eyes: 0.28, jaw: 1 }, talk: true })
  b.animate(0.1, 0, {})
  assert.ok(a.joints.brow0.position.y > b.joints.brow0.position.y)
  assert.ok(a.joints.brow1.position.y > b.joints.brow1.position.y)
  assert.ok(a.joints.lids.scale.y < b.joints.lids.scale.y)
  assert.ok(a.joints.chin.rotation.x > b.joints.chin.rotation.x)
  assert.ok(delivery(take, first.actor, first.line).brows === first.brows)
  assert.equal(delivery(take, first.actor, 'another line'), null)
  a.animate(0.1, 0, {})
  assert.equal(a.joints.brow0.position.y, b.joints.brow0.position.y)
})
test('six surface contacts at most, with gaps for decks and no stale wake after travel', () => {
  const t = new FrameTrail()
  const p = { x: 1, y: -1, z: 2 }
  assert.equal(t.update(0.05, p, 0, false, true), false)
  assert.equal(t.update(0.05, p, 0, true, false), true)
  for (let i = 0; i < 60; i++) {
    p.x += 0.12
    t.update(0.05, p, 0, true, false)
  }
  assert.equal(t.marks.length, 6)
  assert.ok(t.marks.every((m) => m.strength > 0))
  p.x += 150
  t.update(0.05, p, 0, false, true)
  assert.ok(t.marks.every((m) => m.strength === 0))
  t.update(0.05, p, 0, true, false)
  for (let i = 0; i < 55; i++) t.update(0.05, p, -1000, false, false)
  assert.ok(t.marks.every((m) => m.strength === 0))
})
test('a wet runner recovers to neutral and dry steps cannot trigger the gesture', () => {
  const a = new Figure(w.npcs[0].look)
  a.animate(0.04, 0, { grounded: true })
  assert.equal(a.dryOff, 0)
  for (let i = 0; i < 15; i++) a.animate(0.04, 2, { swim: true })
  a.animate(0.04, 0, { grounded: true })
  assert.ok(a.dryOff > 0)
  for (let i = 0; i < 50; i++) a.animate(0.04, 0, { grounded: true })
  assert.equal(a.dryOff, 0)
})
test('reduced motion suppresses shake, fixes the establishing frame and still finishes once', () => {
  const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.25, 30000)
  const r = new Rig(cam, w)
  r.reduced = true
  const p = new Game(w).p
  r.shake = 0.2
  r.update(0.01, p)
  assert.equal(r.shake, 0)
  let count = 0
  r.playShot(
    [
      { t: 0, pos: [1, 3, 4], look: [0, 0, 0] },
      { t: 2, pos: [2, 4, 6], look: [1, 2, 3] },
    ],
    () => count++,
  )
  r.update(0.1, p)
  const start = cam.position.clone()
  r.update(1, p)
  assert.deepEqual(cam.position, start)
  r.skip()
  r.update(0.1, p)
  r.update(0.1, p)
  assert.equal(count, 1)
})
