import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { Bestiary } from '../src/sim/creatures.js'
import data from '../src/data/world.json' with { type: 'json' }
import story from '../src/data/chronicle.json' with { type: 'json' }
const W = new World(data, story)
function setup() {
  const g = new Game(W),
    b = new Bestiary(W, g),
    p = g.p
  const z = W.zones.find((z) => !W.creatureTypes[z.type].flying),
    [x, v] = z.spawns[0]
  Object.assign(p, { x, z: v - 1.73, y: W.terrain.height(x, v - 1.73), yaw: 0 })
  b.update(0.01, { blocking: false })
  const c = b.live.get(z.id + ':0')
  b.live.clear()
  b.live.set(c.key, c)
  assert.ok(c.wind > 0)
  const step = (t, blocking = false) => {
    for (let i = 0; i < t; i++) b.update(0.01, { blocking })
  }
  return { g, p, b, c, step }
}
test('a late guard catches one committed blow and opens one strong counter', () => {
  const { g, p, b, c, step } = setup()
  const hp = p.hp,
    sp = p.sp
  step(26)
  step(17, true)
  assert.equal(p.hp, hp)
  assert.equal(p.sp, sp - 5)
  assert.ok(c.open > 0.7)
  assert.ok(g.events.some((e) => e.type === 'parry'))
  const [hit] = b.strike(4)
  assert.ok(hit.counter && hit.n >= 6)
  assert.equal(c.open, 0)
  const [light] = b.strike(3)
  assert.ok(!light.counter)
})
test('ordinary guard, exhausted guard and wrong-facing guard remain distinct', () => {
  for (const variant of ['hold', 'tired', 'back']) {
    const { g, p, c, step } = setup()
    if (variant === 'back') p.yaw = Math.PI
    if (variant === 'tired') p.sp = 0
    const hp = p.hp
    step(43, true)
    const result = g.events.find((e) => e.type === 'hurt')
    assert.equal(result.blocked, variant === 'hold', variant)
    assert.equal(hp - p.hp, variant === 'hold' ? Math.round(c.def.damage * 0.5) : c.def.damage)
  }
})
test('a sidestep or a retreat beats a committed strike, which cannot pause and follow', () => {
  for (const variant of ['side', 'far']) {
    const { p, c, step } = setup(),
      hp = p.hp
    step(20)
    if (variant === 'side') {
      p.x = c.x + 1.87
      p.z = c.z
    } else p.z = c.z - 4
    step(24)
    assert.equal(p.hp, hp)
    assert.ok(c.cd > 0.7)
    assert.equal(c.wind, 0)
    p.x = c.x
    p.z = c.z - 1.6
    step(21)
    assert.equal(p.hp, hp)
  }
})
