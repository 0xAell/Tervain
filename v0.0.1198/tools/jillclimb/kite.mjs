// Fork an actual pier launch after a two-second manual turn. Compare the
// recovered line with native physics, then replay the assist from that exact
// mid-flight snapshot. No clock, graphics, controller or user save enters it.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { asScript, replay } from './engine.mjs'
import { flight, advance, poseAt } from '../../src/sim/kite.js'
import { World } from '../../src/sim/world.js'

const source = (name) => readFileSync(new URL('../../src/' + name, import.meta.url), 'utf8')
const world = new World(JSON.parse(source('data/world.json')), JSON.parse(source('data/chronicle.json')))
const ports = Object.values(world.plans).flatMap((p) =>
  p.surfaces.filter((s) => s.kind === 'pier').map((s) => s.owner),
)
assert.equal(ports.length, 7)

function follow(line, side) {
  const poses = []
  const trim = side === 0
  for (let i = 0; i < (trim ? 180 : 40); i++) {
    advance(line, 0.05, side, i < 20 ? side : -side, trim)
    if (i % 2 === 1 || line.index === 3) {
      const p = poseAt(line)
      const values = [p.x, p.y, p.z, p.yaw, p.pitch, p.roll, line.vx, line.vy]
      poses.push([line.tick, line.index, line.hold, ...values.map((x) => Math.round(x * 10000) + 0)])
    }
    if (line.index === 3) break
  }
  return poses
}
const inputs = ports.flatMap((port) => [-1, 1].map((side) => ({ port, side })))
// Keep each worker well within the same fuel and wall-clock limits as the studio.
const reports = [inputs.slice(0, 7), inputs.slice(7)].map((batch) =>
  replay({
    setup: [asScript(source('sim/kite.js')), String(follow), 'let line=null'],
    branches: batch.map(({ port, side }) => ({
      name: port + (side < 0 ? ' port' : ' starboard'),
      expr: '(line=flight(' + JSON.stringify(port) + '),follow(line,' + side + '))',
      then: 'follow(line,0)',
    })),
  }),
)
const rows = reports.flatMap((report) => report.rows)
let poses = 0
const ticks = []
for (const [i, { port, side }] of inputs.entries()) {
  const line = flight(port)
  const { value, next } = rows[i]
  assert.deepEqual(value, follow(line, side))
  assert.ok(Math.sign(line.x) === side)
  assert.deepEqual(next, follow(line, 0))
  assert.equal(line.index, 3)
  ticks.push(line.tick)
  poses += value.length + next.length
}
console.log(
  JSON.stringify({
    engine: reports[0].engineHash,
    plans: reports.map((report) => report.planHash),
    ports: ports.length,
    branches: inputs.length,
    poses,
    ticks,
  }),
)
