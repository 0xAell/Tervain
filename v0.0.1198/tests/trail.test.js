import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { Game } from '../src/sim/game.js'
import { readTake } from '../src/sim/direction.js'
import {
  newTrail,
  readTrail,
  changeOrder,
  analyse,
  replies,
  choose,
  guide,
  entrances,
} from '../src/sim/trail.js'

const data = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const world = new World(data('world'), data('chronicle'))
const cast = world.npcs.filter((n) => !n.captain).map((n) => n.id)
const fresh = () => newTrail(data('last-turn'), true)
const read = (value) => readTrail(JSON.stringify(value), cast)

test('the sample distinguishes a cut, a line in place and a convergence of both', () => {
  const cup = read(data('seventh-cup'))
  const { paths, ends } = analyse(cup.steps)
  assert.deepEqual({ paths, ends }, { paths: 8, ends: [8, 9] })
  assert.deepEqual(entrances(cup, 0), { incoming: [], walking: true, continuing: false })
  assert.deepEqual(entrances(cup, 1), { incoming: [0], walking: false, continuing: true })
  assert.deepEqual(entrances(cup, 2), { incoming: [0, 1], walking: true, continuing: false })
  assert.deepEqual(entrances(cup, 8), { incoming: [5, 6], walking: true, continuing: true })
})

test('the wells can be heard in two ways without changing the saved journey or Blender take', () => {
  const game = new Game(world),
    before = game.serialize()
  const story = read(fresh())
  assert.deepEqual(readTake(JSON.stringify(story.take), cast), data('last-turn'))
  assert.deepEqual(analyse(story.steps), { paths: 2, ends: [4, 5], visits: [1, 1, 1, 1, 1] })
  for (const account of [0, 1]) {
    const path = guide(story.steps)
    assert.equal(path.shot, 1)
    choose(path, story.steps, 0)
    assert.equal(path.shot, 2)
    const fork = JSON.parse(JSON.stringify(path))
    assert.equal(replies(story.steps, path.shot).length, 2)
    choose(path, story.steps, account)
    assert.equal(path.shot, account === 0 ? 3 : 5)
    if (!account) choose(path, story.steps, 0)
    choose(path, story.steps, 0)
    assert.deepEqual(path.visited, account === 0 ? [1, 2, 3, 4] : [1, 2, 5])
    assert.equal(path.shot, 0)
    assert.throws(() => choose(path, story.steps, 0))
    assert.equal(fork.shot, 2)
    assert.throws(() => choose(fork, story.steps, 2))
    assert.equal(fork.shot, 2)
  }
  assert.equal(game.serialize(), before)
})

test('a linear take stays linear on import, including a one-line scene', () => {
  const { take } = fresh()
  for (const n of [1, 2, 5]) {
    const simple = read({ ...take, cues: take.cues.slice(0, n) })
    assert.deepEqual(analyse(simple.steps), { paths: 1, ends: [n], visits: Array(n).fill(1) })
  }
})
test('forward-only totals cover a large branching route without enumerating every path', () => {
  const cue = fresh().take.cues[0]
  const story = newTrail({
    format: 'tidebound.take/1',
    title: 'Many roads',
    cues: Array.from({ length: 32 }, () => ({ ...cue })),
  })
  for (let i = 0; i < 31; i++)
    story.steps[i].choices = [
      { label: 'Call', to: i + 2 },
      { label: 'Carry on', to: i === 30 ? 0 : i + 3 },
    ]
  const result = analyse(read(story).steps)
  assert.equal(result.paths, 3524578)
  assert.deepEqual(result.ends, [31, 32])
})
test('rejects foreign keys, executable fields, invalid destinations and unreachable cues', () => {
  for (const damage of [
    (s) => (s.power = 3),
    (s) => s.steps.pop(),
    (s) => (s.take.progress = {}),
    (s) => (s.steps[1].choices = null),
    (s) => (s.steps[1].approach = 3),
    (s) => (s.steps[0].approach = -1),
    (s) => (s.steps[0].approach = 0.2),
    (s) => (s.steps[1].choices[1].to = 3),
    (s) => (s.steps[1].choices[0].to = 2),
    (s) => (s.steps[1].choices[0].to = 1),
    (s) => (s.steps[1].choices[1].to = 100),
    (s) => (s.steps[1].choices[0].to = '4'),
    (s) => (s.steps[1].choices[1].to = 0),
    (s) => (s.steps[1].choices[1].command = 'add coins'),
    (s) => (s.steps[1].choices[0].label = ' '),
    (s) => (s.steps[1].choices[0].label = 'x'.repeat(49)),
    (s) => (s.steps[1].choices[0].label = s.steps[1].choices[1].label),
    (s) => s.steps[1].choices.push({ label: 'More', to: 0 }),
    (s) => (s.steps[0].choices = [{ to: 5, label: 'Skip all' }]),
  ]) {
    const story = fresh()
    damage(story)
    assert.throws(() => read(story), String(damage))
  }
  assert.throws(() => readTrail('船'.repeat(22000), cast), /64 KiB/)
  assert.throws(() => readTrail('{}', cast), /Tidebound take/)
})
test('authored links follow their destinations and a removed target cannot redirect silently', () => {
  const story = fresh()
  const goal = story.take.cues[4],
    choices = story.steps[1].choices
  changeOrder(story, 2, 'duplicate')
  assert.equal(story.steps.length, 6)
  assert.equal(choices[1].to, 6)
  assert.equal(story.take.cues[choices[1].to - 1], goal)
  assert.notEqual(story.take.cues[2], story.take.cues[3])
  changeOrder(story, 5, 'earlier')
  assert.equal(choices[1].to, 5)
  assert.equal(story.take.cues[4], goal)
  changeOrder(story, 4, 'remove')
  assert.equal(choices[1].to, -1)
  assert.throws(() => read(story), /shot 2/i)
})

test('every cast member and pier arrival stands at the same height as the player on that spot', () => {
  for (const n of world.npcs.filter((n) => !n.captain)) {
    assert.ok(Math.abs(n.y - world.groundAt(n.x, n.z)) < 0.001, n.id + ' is buried or floating')
  }
  for (const plan of Object.values(world.plans)) {
    if (!plan.surfaces.some((s) => s.kind === 'pier')) continue
    const p = world.spawnPoint(plan.surfaces.find((s) => s.kind === 'pier').owner, 'pier')
    assert.ok(Math.abs(p.y - world.groundAt(p.x, p.z)) < 0.001)
  }
})
