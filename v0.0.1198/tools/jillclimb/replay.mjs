// Run from any directory. Only a synthetic save goes into the guest.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Game, readSave } from '../../src/sim/game.js'
import { World } from '../../src/sim/world.js'
import { asScript, call, comparePolicy, replay } from './engine.mjs'

const read = (path) => readFileSync(new URL('../../src/' + path, import.meta.url), 'utf8')
const world = new World(...['world', 'chronicle'].map((k) => JSON.parse(read('data/' + k + '.json'))))
const runner = new Game(world)
const post = world.posts.millrest
const x = post.x + Math.sin(post.yaw) * 1.9,
  z = post.z + Math.cos(post.yaw) * 1.9
Object.assign(runner.p, { x, z, y: world.groundAt(x, z) })
runner.post.s.helped.rillford = runner.post.s.helped.millrest = true
runner.s.quests.main_prologue = { state: 'done', used: [], step: world.quests.main_prologue.steps.length }
runner.s.quests.main_wells = { state: 'active', used: [], count: 0, step: 2 }
runner.s.quests.side_mill_wheel = { state: 'done', used: [], step: 0 }
assert(runner.post.canUse('millrest'))
const ref = readSave(runner.serialize(), world)
assert(ref)
const clone = (s = ref) => new Game(world, structuredClone(s))

function choose(game, rule) {
  const index = game.step('main_wells').choice.options.findIndex((o) => o.flag === rule)
  const result = game.advance('main_wells', index)
  if (!result.ok || result.picked.flag !== rule) throw new Error('Cannot choose ' + rule)
  return [game.s.standing.wardens, game.s.standing.freeholds]
}

function shifts(rule, minutes, game = g) {
  choose(game, rule)
  const out = []
  for (let d = 0; d < 21; d++) {
    const before = game.p.coin
    for (const m of minutes) {
      game.s.t = d * 1440 + m - 450
      game.post.grind()
    }
    out.push(game.p.coin - before)
  }
  return out
}
function windows(rule, game = g) {
  choose(game, rule)
  // 21 entire days starting on day 22, preserving the 3-day and weekly cycles.
  let results = ''
  for (let day = 21; day < 42; day++)
    for (let m = 0; m < 1440; m += 30) {
      game.s.t = day * 1440 + m - 450
      results += game.post.mill().available ? '1' : '0'
    }
  return results
}
function missingSignature(game = g) {
  delete game.post.s.helped.rillford
  return [game.advance('main_wells', 2).ok, game.qs('main_wells').step, !!game.s.flags.wells_turn]
}
function once(game = g) {
  const c = game.p.coin,
    t = game.s.t,
    result = game.post.grind()
  return [result.ok, game.p.coin - c, game.s.t - t]
}

// Compare actual game rules in a minimal world against fresh saves in the
// complete native world. These methods must not depend on terrain or rendering.
const posts = read('sim/posts.js')
const setup = [
  asScript(posts, ['../data/measures.js', '../data/houses.js', './noise.js']),
  asScript(read('sim/game.js'), ['../data/houses.js', '../data/measures.js', './posts.js']),
  'const world={quests:{main_wells:' +
    JSON.stringify(world.quests.main_wells) +
    '},posts:{millrest:' +
    JSON.stringify(post) +
    '},sluice:{restore(){}}}; const g=new Game(world,' +
    JSON.stringify(ref) +
    ');',
  String(choose),
]
const branches = [{ name: 'missing signature', expr: call(missingSignature) }]
const verify = [missingSignature(clone())]
assert.deepEqual(verify[0], [false, 2, false])
const schedules = ['wells_kept', 'wells_turn', 'wells_free']
const routines = [[540], [1260], [540, 1260], [691], [690], [1410], [1411]]
for (const rule of schedules) {
  branches.push({ name: rule + ' windows', expr: call(windows, rule) })
  verify.push(windows(rule, clone()))
  for (const times of routines) {
    branches.push({ name: rule + ' ' + times.join('+'), expr: call(shifts, rule, times) })
    verify.push(shifts(rule, times, clone()))
  }
}

function dayThree(rule, game = g) {
  game.s.t = 2 * 1440 + 21 * 60 - 450
  return [choose(game, rule), once(game)]
}
setup.push(String(once))
for (const rule of schedules) {
  branches.push({ name: rule + ' repeat', expr: call(dayThree, rule), then: call(once) })
  const native = clone()
  verify.push(dayThree(rule, native))
  assert.deepEqual(once(clone(native.s)), [false, 0, 0])
}

// Negative control in an isolated fork only. A second payout must be
// detectable when the daily limit is deliberately removed.
const guard = ' && this.s.millDay !== day'
assert.equal(posts.split(guard).length, 2, 'review the daily guard fixture')
const mutant = asScript(posts.replace(guard, ''), ['../data/measures.js', '../data/houses.js', './noise.js'])
branches.push({
  name: 'control without daily guard',
  expr:
    '(()=>{' +
    mutant +
    '\ng.post.mill=PostRoad.prototype.mill; return ' +
    call(dayThree, 'wells_turn') +
    '})()',
  then: call(once),
})
// Each rule has one long time sweep. Give the sweeps separate bounded workers
// so a busy laptop can check the full 21 days without relaxing guest limits.
const fuel = 10000000
const bounds = [0, 9, 17, 25, branches.length]
const batches = bounds
  .slice(1)
  .map((end, i) => replay({ setup, branches: branches.slice(bounds[i], end) }, { fuel }))
const rows = batches.flatMap((b) => b.rows)
const { engineHash, snapshotBytes, setupFuel } = batches[0]
for (const batch of batches) {
  assert.equal(batch.engineHash, engineHash)
  assert.equal(batch.setupFuel, setupFuel)
}
const evidence = {
  engineHash,
  planHash: createHash('sha256').update(JSON.stringify({ setup, branches, fuel })).digest('hex'),
  batchHashes: batches.map((b) => b.planHash),
  snapshotBytes,
  setupFuel,
  totalFuel: batches.reduce((sum, b) => sum + b.totalFuel, 0),
}
for (const [i, expected] of verify.entries()) {
  assert.deepEqual(rows[i].value, expected, rows[i].name)
  if (rows[i].next) assert.deepEqual(rows[i].next, [false, 0, 0], rows[i].name)
}
assert.deepEqual(rows.at(-1).value, rows.at(-3).value)
assert.deepEqual(rows.at(-1).next, [true, 8, 30])
const results = schedules.map((rule) => {
  const coins = (times) => rows.find((r) => r.name === rule + ' ' + times).value.reduce((a, b) => a + b, 0)
  return {
    rule,
    morning: coins('540'),
    evening: coins('1260'),
    both: coins('540+1260'),
    standing: rows.find((r) => r.name === rule + ' repeat').value[0],
  }
})
assert.deepEqual(
  results.map((r) => [r.morning, r.evening, r.both]),
  [
    [168, 0, 168],
    [168, 56, 168],
    [168, 168, 168],
  ],
)
// No future coins or standings enter the decision.
const inputs = ['wardens', 'neutral', 'freeholds'].flatMap((goal) =>
  ['morning', 'evening', 'both'].map((shift) => ({ goal, shift })),
)
function baseline({ goal }) {
  return goal === 'wardens' ? 'wells_kept' : goal === 'freeholds' ? 'wells_free' : 'wells_turn'
}
const policy = comparePolicy(inputs, schedules, baseline)
const outcomes = inputs.map(({ goal, shift }, i) => {
  const target = results.find((row) => row.rule === baseline({ goal }))
  const chosen = results.find((row) => row.rule === policy.actions[i])
  return {
    goal,
    shift,
    coins: chosen[shift],
    delta: chosen[shift] - target[shift],
    standing: chosen.standing,
  }
})
console.log(
  JSON.stringify(
    {
      ...evidence,
      project: 'Tidebound',
      days: 21,
      branches: rows.length,
      samples: 3 * 21 * 48,
      results,
      policy,
      outcomes,
      controlExtraCoins: rows.at(-1).next[1],
    },
    null,
    2,
  ),
)
