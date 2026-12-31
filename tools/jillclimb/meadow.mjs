// Compare the actual contact and recoil rules at the seam of two fields.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { asScript, replay } from '../../v0.0.1198/tools/jillclimb/engine.mjs'
import { brush, touch, bendAt } from '../../src/isometric/stemWake.ts'

const source = asScript(
  stripTypeScriptTypes(readFileSync(new URL('../../src/isometric/stemWake.ts', import.meta.url), 'utf8')),
)
const roots = [
  [-0.15, 63.6],
  [0.15, 64.4],
  [1.24, 63.6],
  [1.24, 64.4],
  [1.4, 65.6],
  [-0.25, 62.1],
  [2.3, 66.3],
]
const rates = [24, 30, 60, 90, 120, 144]
const paths = [
  ['walk', 5, 0, false],
  ['ride', 9, 0, true],
  ['turn', 0, 5, false],
  ['stop', 0, 0, false],
  ['reverse', -5, 0, false],
  ['jump-cut', 60, 0, false],
]

function start() {
  return { from: { x: -2.5, z: 64, mounted: false, time: 0 }, stems: roots.map(() => null) }
}
function travel(state, hz, vx, vz, mounted) {
  const origin = state.from,
    frames = []
  for (let tick = 1; tick <= hz / 2; tick++) {
    const t = tick / hz
    const foot = { x: origin.x + vx * t, z: origin.z + vz * t, time: origin.time + t, mounted }
    const sweep = brush(state.from, foot)
    if (sweep) {
      for (let i = 0; i < roots.length; i++) {
        const hit = touch(roots[i][0], roots[i][1], sweep)
        if (hit) state.stems[i] = hit
      }
    }
    frames.push(state.stems.map((stem) => Math.round(100000 * bendAt(stem, foot.time)) + 0))
    state.from = foot
  }
  return frames
}
function settle(state, hz) {
  return travel(state, hz, 0, 0, false).concat(travel(state, hz, 0, 0, false))
}

const digests = []
let samples = 0,
  engine
for (const hz of rates) {
  const run = replay({
    setup: [
      source,
      'const roots=' + JSON.stringify(roots),
      String(start),
      String(travel),
      String(settle),
      'const trail=start(); travel(trail,' + hz + ',5,0,false); void 0',
    ],
    branches: paths.map(([name, vx, vz, ride]) => ({
      name,
      expr: 'travel(trail,' + [hz, vx, vz, ride].join(',') + ')',
      then: 'settle(trail,' + hz + ')',
    })),
  })
  engine = run.engineHash
  digests.push(run.planHash)
  for (const [i, [name, vx, vz, ride]] of paths.entries()) {
    const expected = start()
    travel(expected, hz, 5, 0, false)
    const { value, next } = run.rows[i]
    assert.deepEqual(value, travel(expected, hz, vx, vz, ride), name + ' @ ' + hz)
    assert.deepEqual(next, settle(expected, hz), name + ' recovery @ ' + hz)
    assert.ok(next.at(-1).every((n) => n === 0))
    // Turning south presses the second root to the other side of the new path.
    assert.ok(
      value[0][0] > 0 && (name === 'turn' ? value[0][1] > 0 : value[0][1] < 0),
      name + ' entry @ ' + hz,
    )
    if (name === 'ride') assert.ok(value.some((row) => row[4] !== 0))
    if (name === 'walk') assert.ok(value.every((row) => row[4] === 0))
    samples += (value.length + next.length) * roots.length
  }
  assert.deepEqual(
    run.rows[3].value,
    run.rows[5].value,
    'moving the camera or teleporting must leave no trail',
  )
}
console.log(JSON.stringify({ engine, plans: digests, rates, branches: paths.length * rates.length, samples }))
