// Stage directions run under the same pinned guest as the Millrest replay.
// Only the small, reviewed native/guest comparison is shipped to the browser.
import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
import { asScript, call, replay } from './engine.mjs'
import { readTake, sampleCue } from '../../src/sim/direction.js'

const src = (path) => new URL('../../src/' + path, import.meta.url)
const builtIn = src('data/last-turn.json')
const target = src('data/wells-replay.json')
const [option, file, extra] = process.argv.slice(2)
if (![undefined, '--write', '--file'].includes(option) || Boolean(file) !== (option === '--file') || extra)
  throw Error('Use take.mjs [--write | --file take.json]')
const input = file || builtIn
const info = statSync(input)
assert.ok(info.isFile() && info.size <= 65536, 'Expected a scene up to 64 KiB')
const actors = JSON.parse(readFileSync(src('data/world.json')))
  .npcs.filter((n) => !n.captain)
  .map((n) => n.id)
const take = readTake(readFileSync(input, 'utf8'), actors)
function angles(cue, still) {
  return Array.from({ length: 17 }, (_, k) => {
    const v = sampleCue(cue, (cue.seconds * k) / 16, still)
    return [Math.round(v.turn * 100000), Math.round(v.distance * 100000)]
  })
}
const branches = take.cues.flatMap((cue, i) =>
  [false, true].map((still) => ({
    name: (still ? 'held ' : 'move ') + i,
    expr: call(angles, cue, still),
    then: call(angles, cue, true),
  })),
)
const report = replay({ setup: [asScript(readFileSync(src('sim/direction.js'), 'utf8'))], branches })
for (const [i, row] of report.rows.entries()) {
  const cue = take.cues[Math.floor(i / 2)]
  assert.deepEqual(row.value, angles(cue, !!(i % 2)))
  assert.deepEqual(row.next, angles(cue, true))
  assert.ok(row.next.every(([a, d]) => a === row.next[0][0] && d === row.next[0][1]))
}
if (!file) {
  const run = JSON.parse(
    execFileSync(process.execPath, [fileURLToPath(new URL('replay.mjs', import.meta.url))], {
      encoding: 'utf8',
      timeout: 105000,
    }),
  )
  const { engineHash, planHash, days, results } = run
  assert.equal(engineHash, report.engineHash)
  assert.equal(run.policy.candidate, false)
  const bytes = JSON.stringify({ engineHash, planHash, days, results }, null, 2) + '\n'
  if (option === '--write') writeFileSync(target, bytes)
  else assert.equal(readFileSync(target, 'utf8'), bytes, 'Review the mill results before updating the scene.')
}
console.log(
  JSON.stringify({
    engine: report.engineHash,
    plan: report.planHash,
    shots: take.cues.length,
    branches: branches.length,
    samples: 17 * branches.length,
    checkedWages: !file,
  }),
)
