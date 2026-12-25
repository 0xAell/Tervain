// Node 24. Feed identical, unit-length stick movements to the game's actual
// TS and C++ rules. Only inert input and pure movement code enter Jillclimb.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { asScript, replay } from '../../v0.0.1198/tools/jillclimb/engine.mjs'
import { RIDE, MOUNT_STAMINA, isGalloping, mountStaminaStep, steerMount } from '../../src/core/rules/reins.ts'

const [flag, destination, extra] = process.argv.slice(2)
if (flag !== undefined && (flag !== '--preview' || !destination || extra))
  throw Error('Usage: reins.mjs [--preview path.html]')
const root = fileURLToPath(new URL('../../', import.meta.url))
const source = asScript(stripTypeScriptTypes(readFileSync(join(root, 'src/core/rules/reins.ts'), 'utf8')))
const exported = JSON.parse(readFileSync(join(root, 'data/game/tuning.json'), 'utf8')).riding
assert.deepEqual(RIDE, exported.ride)
assert.deepEqual(MOUNT_STAMINA, exported.stamina)
const headings = [30, 60, 120]
const forward = [0, 1, 1, 1],
  reverse = [0, -1, 1, 1],
  brake = [0, 0, 0, 0],
  back = [0, -1, 1, 0]
const side = (rad) => [Math.sin(rad), Math.cos(rad), 1, 1]
const east = side(Math.PI / 2)
const before = [forward, forward]
const choices = [
  ['Reverse at speed', [reverse, reverse, reverse, reverse]],
  ['Bias 0.001 rad east', [side(Math.PI - 0.001), reverse, reverse, reverse]],
  ['Bias 0.001 rad west', [side(0.001 - Math.PI), reverse, reverse, reverse]],
  ['Stop, then back up', [brake, back, back, brake]],
  ['Wide bend', [east, east, forward, forward]],
  ['Switchback', [side(-1.2), side(1.2), side(-0.9), forward]],
]

function start() {
  return { x: 0, z: 0, speed: 0, yaw: 0, meter: MOUNT_STAMINA.max }
}
function drive(rider, hz, leg) {
  const frames = []
  const dt = 1 / hz
  for (const [dx, dz, push, run] of leg) {
    for (let tick = 0; tick < hz; tick++) {
      const next = steerMount(rider, dx, dz, push, !!run, dt)
      const s = Math.sin(next.yaw),
        c = Math.cos(next.yaw)
      rider.yaw = next.yaw
      rider.speed = next.speed
      rider.x += s * next.speed * dt
      rider.z += c * next.speed * dt
      rider.meter = mountStaminaStep(rider.meter, isGalloping(!!run, next.speed), dt)
      frames.push([rider.x, rider.z, rider.speed, s, c, next.turn, rider.meter])
    }
  }
  return frames
}
function sample(frames) {
  return frames.map((frame) => frame.map((v) => Math.round(v * 10000) + 0))
}
function nativePort() {
  const folder = mkdtempSync(join(tmpdir(), 'tervain-reins-'))
  const exe = join(folder, 'ride')
  const seed = 'unreal/Source/Tervain/'
  try {
    execFileSync(
      'c++',
      [
        '-std=c++20',
        '-Wall',
        '-Wextra',
        '-Werror',
        '-I',
        'tests/tools/unreal-standin',
        '-I',
        seed + 'Public',
        seed + 'Private/Rules/TervainRidingRules.cpp',
        'tools/jillclimb/reins.cpp',
        '-o',
        exe,
      ],
      { cwd: root, timeout: 60000 },
    )
    const r = exported.ride,
      s = exported.stamina
    const lines = [
      [
        r.walk,
        r.run,
        r.back,
        r.accel,
        r.brake,
        r.turnStill,
        r.turnRun,
        r.backCone,
        s.max,
        s.drain,
        s.recover,
      ],
    ]
    for (const hz of headings) for (const [, commands] of choices) lines.push([hz], ...before, ...commands)
    return execFileSync(exe, [], {
      input: lines.map((l) => l.join(' ')).join('\n') + '\n',
      encoding: 'utf8',
      timeout: 12000,
      maxBuffer: 4 * 1024 * 1024,
    })
      .trim()
      .split('\n')
      .map((l) => l.split(' ').map(Number))
  } finally {
    rmSync(folder, { force: true, recursive: true })
  }
}

const cpp = nativePort(),
  tables = [],
  plans = []
let cursor = 0,
  maxError = 0,
  maxSpeed = 0,
  replayed = 0,
  engine
for (const hz of headings) {
  const setup = [
    source,
    String(start),
    String(drive),
    String(sample),
    'const hz=' + hz + ';const rider=start(); drive(rider,hz,' + JSON.stringify(before) + '); void 0',
  ]
  const branches = choices.map(([name, moves]) => ({
    name,
    expr: 'sample(drive(rider,hz,' + JSON.stringify(moves.slice(0, 2)) + '))',
    then: 'sample(drive(rider,hz,' + JSON.stringify(moves.slice(2)) + '))',
  }))
  const report = replay({ setup, branches })
  engine = report.engineHash
  plans.push(report.planHash)
  for (const [i, [name, moves]] of choices.entries()) {
    const r = start(),
      approach = drive(r, hz, before),
      trip = drive(r, hz, moves)
    const { value, next } = report.rows[i]
    assert.deepEqual(value.concat(next), sample(trip), name + ' · native / guest drift')
    replayed += trip.length
    const frames = approach.concat(trip)
    const history = []
    for (const [frame, ref] of frames.entries()) {
      const row = cpp[cursor++]
      assert.ok(row?.length === ref.length && row.every(Number.isFinite))
      const position = Math.hypot(ref[0] - row[0], ref[1] - row[1])
      const speed = Math.abs(ref[2] - row[2])
      const facing = Math.hypot(ref[3] - row[3], ref[4] - row[4])
      const turn = Math.abs(ref[5] - row[5]),
        energy = Math.abs(ref[6] - row[6])
      maxError = Math.max(maxError, position)
      maxSpeed = Math.max(maxSpeed, speed)
      assert.ok(
        position < 0.001 && speed < 0.0001 && facing < 0.0001 && turn < 0.001 && energy < 0.002,
        JSON.stringify({ hz, name, frame, position, speed, facing, turn, energy }),
      )
      if ((frame + 1) % (hz / 30) === 0) history.push(ref.concat(position * 1000).map((x) => +x.toFixed(5)))
    }
    assert.ok(r.meter > MOUNT_STAMINA.spent)
    if (i === 0) assert.ok(trip[0][5] > 0 && r.x > 0)
    if (i === 2) assert.ok(r.x < 0)
    if (i === 3) assert.ok(trip[hz * 2 - 1][2] < 0 && r.speed === 0)
    tables.push({ name, hz, history })
  }
}
assert.equal(cpp.length, cursor)
const metrics = {
  engine,
  plans,
  branches: tables.length,
  portFrames: cursor,
  guestFrames: replayed,
  maxErrorMm: +(maxError * 1000).toFixed(6),
  maxSpeedDelta: maxSpeed,
}
if (destination) {
  const template = readFileSync(new URL('ride.html', import.meta.url), 'utf8')
  const html = template.replace(/null\s*\/\*RUN\*\//, () =>
    JSON.stringify({ tables, metrics }).replaceAll('<', '\\u003c'),
  )
  assert.notEqual(template, html, 'Missing playback data slot')
  writeFileSync(destination, html, { flag: 'wx' })
}
console.log(JSON.stringify(metrics))
