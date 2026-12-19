import { test } from 'node:test'
import assert from 'node:assert/strict'
import map from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { planRounds, watchAt, residentTopics } from '../src/sim/neighbours.js'

const W = new World(map, story)
const rounds = planRounds(W)
test('every keeper can count on a day crew and a night watch', () => {
  assert.equal(rounds.size, W.residents.length)
  assert.equal(new Set([...rounds.values()].map((q) => q.name)).size, rounds.size)
  for (const t of W.towns) {
    const locals = [...rounds.values()].filter((q) => q.town === t.id)
    for (const hour of [0, 6.5, 12, 17.75, 20, 23.5])
      assert.ok(
        locals.some((q) => watchAt(q, hour)),
        t.id + ' empty at ' + hour,
      )
  }
})
test('each walk has a continuous path clear of solid scenery', () => {
  const solid = new Set()
  for (const q of rounds.values()) {
    assert.ok(q.legs.length >= 4, q.name + ' needs a route')
    assert.deepEqual(q.legs[0].from, q.legs.at(-1).to)
    for (let i = 0; i < q.legs.length; i++) {
      const { from, to, start, end, speed } = q.legs[i]
      if (i) assert.deepEqual(q.legs[i - 1].to, from)
      assert.ok(start < end && end <= q.length)
      assert.ok(speed >= 0 && speed < 2.1)
      if (!speed) continue
      const key = [from.id, to.id].sort().join(',') + q.town
      if (solid.has(key)) continue
      solid.add(key)
      const n = Math.ceil(((end - start) * speed) / 0.23)
      for (let j = 0; j <= n; j++) {
        const x = from.x + ((to.x - from.x) * j) / n,
          z = from.z + ((to.z - from.z) * j) / n
        const safe = W.resolve(x, z, 0.33)
        assert.ok(Math.hypot(safe.x - x, safe.z - z) < 0.01, q.name + ' meets an obstacle ' + x + ' ' + z)
        if (j % 12 === 0) assert.ok(W.groundAt(x, z) > 0, q.name + ' entered the sea')
      }
    }
  }
})
test('walking home, reloading and waiting through midnight agree on the same positions', () => {
  const q = [...rounds.values()].find((v) => v.night && v.town === 'wellcross')
  const t = (q.begin + (q.legs[0].start + q.legs[0].end) * 0.5) / 60
  const a = watchAt(q, t)
  assert.ok(a.speed > 0.8)
  assert.ok(Math.abs(watchAt(q, t + 24).x - a.x) < 1e-8)
  assert.ok(watchAt(q, 0))
  assert.deepEqual(watchAt(planRounds(W).get(q.id), t), a)
  assert.equal(watchAt(q, 12), null)
})
test('news follows repairs, the actual water ruling and the local trade', () => {
  const g = new Game(W)
  const resident = [...rounds.values()].find((q) => q.town === 'millrest')
  const news = () =>
    residentTopics(g, resident)
      .map((x) => x.answer)
      .join(' ')
  assert.match(news(), /Willa/)
  const before = news()
  g.s.post.helped.millrest = true
  g.s.flags.wells_turn = true
  assert.notEqual(before, news())
  assert.ok(news().includes(g.post.mill().rule))
  assert.ok(news().includes('4 coins'))
  g.s.quests.side_mill_wheel = { state: 'done' }
  assert.ok(news().includes('8 coins'))
})

test('no two people in a town share a resting place, even at shift change', () => {
  for (const t of W.towns) {
    const points = []
    for (const round of rounds.values())
      if (round.town === t.id) {
        for (const leg of round.legs) {
          if (leg.speed || points.includes(leg.from)) continue
          for (const other of points) assert.ok(Math.hypot(other.x - leg.from.x, other.z - leg.from.z) > 1.25)
          points.push(leg.from)
        }
      }
  }
})
