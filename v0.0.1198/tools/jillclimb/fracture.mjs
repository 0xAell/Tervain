// Pin the geometric inputs once on the host. Fork only the motion curve.
// Each continuation replays the same chip's landing from its midair checkpoint.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { asScript, replay } from './engine.mjs'
import { OreBurst, oreStone } from '../../src/view/ore.js'
import { fragmentPose } from '../../src/sim/fracture.js'

const source = asScript(readFileSync(new URL('../../src/sim/fracture.js', import.meta.url), 'utf8'))
const burst = new OreBurst(oreStone(), (x, z) => x * 0.23 + z * 0.06)
burst.strike({ x: 0, y: 0, z: 0, kind: 'ore' })

function track(p, start, end) {
  const rows = []
  for (let i = start; i <= end; i++) {
    const { x, y, z, spin, size } = fragmentPose(p, i / 100)
    rows.push([x, y, z, spin, size].map((v) => Math.round(v * 100000) || 0))
  }
  return rows
}
const check = replay({
  setup: [source, 'let piece; const track = ' + track.toString()],
  branches: burst.pieces.map((p, i) => ({
    name: 'piece ' + i,
    expr: 'piece=' + JSON.stringify(p) + ', track(piece,0,38)',
    then: 'track(piece,39,140)',
  })),
})
assert.equal(check.rows.length, 36)
for (const [i, row] of check.rows.entries()) {
  const p = burst.pieces[i]
  assert.deepEqual(row.value, track(p, 0, 38))
  assert.deepEqual(row.next, track(p, 39, 140))
  assert.equal(row.next.at(-1)[4], 0)
}
console.log(
  JSON.stringify({
    engine: check.engineHash,
    plan: check.planHash,
    wedges: new Set(burst.pieces.map((p) => p.group)).size,
    chips: check.rows.length,
    samples: 141 * check.rows.length,
  }),
)
