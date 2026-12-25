// Replay one witness for every reachable reply. With converging routes this
// covers every edge without asking the interpreter to enumerate millions of paths.
import { strict as assert } from 'node:assert'
import { readFileSync, statSync } from 'node:fs'
import { asScript, replay } from './engine.mjs'
import { newTrail, readTrail, analyse, replies, guide, choose } from '../../src/sim/trail.js'
import { World } from '../../src/sim/world.js'

const source = (name) => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8')
const data = (name) => JSON.parse(source('data/' + name + '.json'))
const world = new World(data('world'), data('chronicle'))
const actors = world.npcs.filter((n) => !n.captain).map((n) => n.id)
const arg = process.argv.slice(2)
assert(!arg.length || (arg.length === 2 && arg[0] === '--trail'), 'Expected --trail path/to/route.json')
if (arg.length) {
  const file = statSync(arg[1])
  assert(file.isFile() && file.size <= 65536, 'Choose a local route file up to 64 KiB.')
}
const text = arg.length ? readFileSync(arg[1], 'utf8') : JSON.stringify(newTrail(data('last-turn'), true))
const { steps } = readTrail(text, actors)
const summary = analyse(steps)
const witness = new Map([[1, []]])
const cases = []
for (let i = 1; i <= steps.length; i++) {
  const prefix = witness.get(i)
  assert(prefix)
  for (const [reply, { to }] of replies(steps, i).entries()) {
    const inputs = [...prefix, reply]
    cases.push({ inputs, to })
    if (to && !witness.has(to)) witness.set(to, inputs)
  }
}
function follow(steps, path, inputs) {
  for (const index of inputs) choose(path, steps, index)
  return [path.shot, path.visited.slice()]
}
function finish(steps, path) {
  for (let count = 0; path.shot && count < steps.length; count++) choose(path, steps, 0)
  return [path.shot, path.visited]
}
const report = replay({
  setup: [
    asScript(source('sim/trail.js'), ['./direction.js']),
    String(follow),
    String(finish),
    'const script=JSON.parse(' + JSON.stringify(JSON.stringify(steps)) + '); const path=guide(script)',
  ],
  branches: cases.map(({ inputs }, i) => ({
    name: 'reply ' + (i + 1),
    expr: 'follow(script,path,' + JSON.stringify(inputs) + ')',
    then: 'finish(script,path)',
  })),
})
for (const [i, { value, next }] of report.rows.entries()) {
  const path = guide(steps)
  assert.deepEqual(value, follow(steps, path, cases[i].inputs))
  assert.equal(path.shot, cases[i].to)
  assert.deepEqual(next, finish(steps, path))
  assert.equal(next[0], 0)
  assert(summary.ends.includes(next[1].at(-1)))
}
console.log(
  JSON.stringify({
    engine: report.engineHash,
    plan: report.planHash,
    shots: steps.length,
    replies: cases.length,
    paths: summary.paths,
    endings: summary.ends,
  }),
)
