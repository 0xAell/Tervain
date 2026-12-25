// Run both fixtures, or verify an exported scene or route before writing
// a single checked expression track for the Blender example.
import { strict as assert } from 'node:assert'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { scoreLine, phraseAt, lineKeys } from '../../src/sim/speech.js'
import { readTrail } from '../../src/sim/trail.js'
import { asScript, call, replay } from './engine.mjs'

const args = process.argv.slice(2)
assert(
  !args.length ||
    ([2, 6].includes(args.length) &&
      args[0] === '--file' &&
      (args.length === 2 || (args[2] === '--shot' && args[4] === '--out'))),
  'Use speech.mjs [--file story.json [--shot 1 --out new-keys.json]]',
)
const src = (part) => new URL('../../src/' + part, import.meta.url)
const cast = JSON.parse(readFileSync(src('data/world.json'), 'utf8'))
  .npcs.filter((n) => !n.captain)
  .map((n) => n.id)
const inputs = args.length ? [args[1]] : [src('data/last-turn.json'), src('data/seventh-cup.json')]
const cues = inputs.flatMap((file) => {
  const info = statSync(file)
  assert(info.isFile() && info.size <= 65536, 'Choose a JSON file up to 64 KiB')
  return readTrail(readFileSync(file, 'utf8'), cast).take.cues
})
const selected = args.length === 6 ? Number(args[3]) : null
if (selected !== null) {
  assert(
    Number.isInteger(selected) && selected >= 1 && selected <= cues.length,
    'Choose a shot number from the strip',
  )
  assert(args[5].endsWith('.json'), 'Choose a new .json output file')
}
const source = asScript(readFileSync(src('sim/speech.js'), 'utf8'))
function read(c) {
  current = scoreLine(c)
  return lineKeys(current)
}
function seek(track) {
  return [1, 0, 0.6, 0.3].map((progress) => {
    const { jaw, eyes, brows } = phraseAt(track, progress * track.seconds)
    return [jaw, eyes, brows].map((value) => Math.round(value * 10000) || 0)
  })
}
let frames = 0,
  engine
const plans = []
const baked = []
// Independent takes need no shared state. Bound each worker and do not
// increase fuel for a longer script.
for (let i = 0; i < cues.length; i += 4) {
  const batch = cues.slice(i, i + 4)
  const report = replay({
    setup: [source, 'let current=null', String(seek)],
    branches: batch.map((cue, k) => ({
      name: 'line ' + (k + i + 1),
      expr: call(read, cue),
      then: 'seek(current)',
    })),
  })
  engine = report.engineHash
  plans.push(report.planHash)
  for (const [k, row] of report.rows.entries()) {
    const track = scoreLine(batch[k])
    assert.deepEqual(row.value, lineKeys(track))
    assert.deepEqual(row.next, seek(track))
    baked.push(row.value)
    frames += row.value.frames.length
  }
}
if (selected !== null) writeFileSync(args[5], JSON.stringify(baked[selected - 1]) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ engine, plans, lines: cues.length, frames, restoredSeeks: cues.length * 4 }))
