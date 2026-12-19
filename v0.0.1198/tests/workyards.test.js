import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { workyard } from '../src/view/workyards.js'
import { yardPoint, usedArtifact } from '../src/sim/workyards.js'
import { Sound } from '../src/audio.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
const W = new World(data, story)
const mats = Object.fromEntries(['solid', 'glow', 'craft', 'cloth', 'glass'].map((id) => [id, {}]))
const view = (id) => workyard(W.objectById[id], mats)
test('all five instruments have an unobstructed approach and a clear conversation with the keeper', () => {
  assert.equal(W.yards.length, 5)
  for (const o of W.yards) {
    const d = (p) => Math.hypot(o.x - p.x, o.z - p.z)
    for (let v = 2.3; v <= 10; v += 0.2) {
      const spot = yardPoint(o, 0, v)
      const boom = W.resolve(spot.x, spot.z, 0.25)
      assert.ok(Math.hypot(boom.x - spot.x, boom.z - spot.z) < 0.005, o.id + ' camera at ' + v)
    }
    const keeper = W.npcs.find((p) => d(p) < 7)
    assert.ok(keeper && d(keeper) > 2.75, o.id)
    for (const spot of [keeper, yardPoint(o, 0, 2.3), yardPoint(o, 0, 2.9)]) {
      const f = W.resolve(spot.x, spot.z, 0.42)
      assert.ok(Math.hypot(f.x - spot.x, f.z - spot.z) < 0.001, o.id + ' blocked')
      assert.ok(Math.abs(W.groundAt(spot.x, spot.z) - o.y) < 0.18)
    }
    assert.equal(Math.abs(d(W.resolve(o.x, o.z, 0.42))) > 0.05, o.kind !== 'bells')
    if (o.kind === 'bells')
      for (const s of [-1, 1]) {
        const p = yardPoint(o, 4.7 * s, 0)
        assert.ok(d(W.resolve(p.x, p.z, 0.42)) > 4.8 || Math.abs(d(W.resolve(p.x, p.z, 0.42)) - 4.7) > 0.68)
      }
  }
})
test('take the same glass from the nest to the five bells, then reload the lit gallery', () => {
  let g = new Game(W)
  g.startQuest('main_winds')
  const lens = view('windglass_lens'),
    bells = view('bell_gallery')
  const visible = () => {
    lens.userData.update(g, 0.13)
    bells.userData.update(g, 0.13)
    return [lens, bells].map((x) => x.getObjectByName('windglass').visible)
  }
  const q = (g.s.quests.main_winds = { state: 'active', step: 2, count: 0, used: [] })
  assert.deepEqual(visible(), [true, false])
  assert.ok(g.useObject('windglass_lens').ok)
  assert.equal(q.step, 3)
  assert.deepEqual(visible(), [false, false])
  assert.equal(g.count('windglass'), 1)
  assert.ok(g.useObject('bell_gallery', 0).ok)
  assert.deepEqual(visible(), [false, true])
  assert.equal(g.count('windglass'), 0)
  g = new Game(W, structuredClone(g.s))
  assert.deepEqual(visible(), [false, true])
  const angle = bells.getObjectByName('bell-2').rotation.z
  bells.userData.update(g, 0.59)
  assert.notEqual(bells.getObjectByName('bell-2').rotation.z, angle)
})
test('all working batches remain finite and lights follow the right save', () => {
  const g = new Game(W)
  for (const o of [...W.yards, ...W.objects.filter((t) => t.kind === 'lantern')]) {
    const item = workyard(o, mats)
    const rot = item.rotation.y
    assert.equal(usedArtifact(g, o), false)
    for (const t of [0, 0.37, 0.78, 1.316, 8593.67]) {
      item.userData.update(g, t)
      item.updateMatrixWorld()
      item.traverse((node) => {
        assert.ok(node.matrixWorld.elements.every(Number.isFinite))
        if (t === 0 && node.geometry) assert.ok(node.geometry.attributes.position.array.every(Number.isFinite))
      })
      assert.equal(rot, item.rotation.y)
    }
    if (['beacon', 'lantern'].includes(o.kind)) {
      const fire = item.getObjectByName('fire')
      assert.equal(fire.visible, false)
      g.s.flags['lit:' + o.id] = true
      item.userData.update(g, 4.3)
      assert.equal(fire.visible, true)
      item.userData.update(new Game(W), 4.4)
      assert.equal(fire.visible, false)
    }
    item.traverse((n) => n.geometry?.dispose())
  }
})
test('local instrument sounds respect volume and keep positive frequency sweeps', () => {
  const sound = new Sound(),
    cues = []
  sound.burst = (f, d, g, q, s) => {
    assert.ok(!s || s > 0)
    cues.push(f)
  }
  sound.ping = (f) => {
    assert.ok(f > 0)
    cues.push(f)
  }
  for (const o of W.yards) sound.instrument(o.kind)
  assert.equal(cues.length, 0)
  sound.ctx = { state: 'running' }
  for (const o of W.yards) {
    const n = cues.length
    sound.instrument(o.kind)
    assert.ok(cues.length > n)
  }
  sound.vol.world = 0
  const n = cues.length
  for (const o of W.yards) sound.instrument(o.kind)
  assert.equal(cues.length, n)
})
