import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { scoreLine, phraseAt, lineKeys } from '../src/sim/speech.js'
import { Figure } from '../src/view/figures.js'

const load = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const lines = [...load('last-turn').cues, ...load('seventh-cup').take.cues]
const cue = { ...lines[0], line: 'Open, then close.', seconds: 4.5 }

test('line timing can be scrubbed backwards and baked at 24 fps without saving dialogue text', () => {
  for (const c of lines) {
    const before = JSON.stringify(c)
    const track = scoreLine(c),
      data = lineKeys(track)
    assert.deepEqual(Object.keys(data).sort(), ['format', 'fps', 'frames'])
    assert.equal(data.format, 'tervain.face/1')
    assert.equal(data.fps, 24)
    assert.equal(data.frames.length, Math.ceil(c.seconds * 24) + 1)
    assert.equal(data.frames[0][2], 0)
    assert.equal(data.frames.at(-1)[2], 0)
    let peak = 0
    for (let i = data.frames.length - 1; i >= 0; i--) {
      const { brows, eyes, jaw, beat } = phraseAt(track, i / 24)
      const row = data.frames[i]
      assert.equal(row.length, 3)
      assert.ok(row.every(Number.isInteger))
      assert.ok(brows >= -1 && brows <= 1 && jaw >= 0 && jaw <= c.jaw && eyes >= 0 && eyes <= c.eyes)
      assert.ok(beat >= 0 && beat <= 1)
      assert.deepEqual(
        row,
        [brows, eyes, jaw].map((v) => Math.round(v * 10000) || 0),
      )
      peak = Math.max(peak, jaw)
    }
    assert.ok(peak > c.jaw * 0.65, c.line)
    assert.deepEqual(phraseAt(track, 1000), phraseAt(track, c.seconds))
    assert.equal(JSON.stringify(c), before)
  }
})

test('mouth rests on commas, the lips close for m and the blink leaves the jaw independent', () => {
  const c = { ...cue, seconds: 5 }
  const track = (text) => scoreLine({ ...c, line: text })
  for (const words of ['ah, ah', 'ah. ah', 'ah… ah', 'ah — ah']) {
    assert.equal(phraseAt(track(words), 2.5).jaw, 0)
  }
  for (const words of ['...', 'm', 'b', 'p', '?!'])
    assert(lineKeys(track(words)).frames.every((row) => row[2] === 0))
  assert(lineKeys(track('Семь огней')).frames.some((row) => row[2] > 0))
  const keys = lineKeys(track('First gate. Second gate.')).frames
  const silent = lineKeys(scoreLine({ ...c, line: 'First gate. Second gate.', jaw: 0 })).frames
  assert(keys.some((row) => row[1] < 3000))
  assert.deepEqual(
    keys.map(([a, b]) => [a, b, 0]),
    silent,
  )
})

test('the three-dimensional figure follows the exact face sample, including the last closed mouth', () => {
  const look = load('world').npcs.find((n) => n.id === cue.actor).look
  const performer = new Figure(look),
    track = scoreLine(cue)
  let peak = 0
  for (let i = 0; i <= cue.seconds * 24; i++) {
    const face = phraseAt(track, i / 24)
    performer.time = i / 24
    performer.talk = 1
    performer.animate(0, 0, { talk: true, speech: face })
    assert.equal(performer.joints.lids.scale.y, face.eyes)
    assert.equal(performer.joints.chin.rotation.x, face.jaw * 0.165)
    assert.equal(performer.joints.brow0.position.y, 0.146 + face.brows * 0.012)
    peak = Math.max(peak, performer.joints.chin.rotation.x)
  }
  assert.equal(performer.joints.chin.rotation.x, 0)
  assert(peak > 0.06)
})

test('short, long, multilingual and symbol-heavy lines remain bounded', () => {
  for (const line of ['', 'A', 'x'.repeat(240), 'L’île. ¿Volvemos?', '波の音', '🍊'.repeat(120), '\n ?  …']) {
    for (const seconds of [1, 1.1, 17.9, 18]) {
      const keys = lineKeys(scoreLine({ ...cue, line, seconds }))
      assert(keys.frames.length <= 433)
      assert(keys.frames.every((row) => row.every(Number.isFinite)))
      assert.equal(keys.frames.at(-1)[2], 0)
    }
  }
})

test('authored and ambient lines share the timebase without using the world clock', async () => {
  const { scoreCaption } = await import('../src/sim/speech.js')
  assert.deepEqual(scoreCaption(cue.line, cue), scoreLine(cue))
  assert.equal(scoreCaption('Hi.').seconds, 1.8)
  assert.equal(scoreCaption('hello'.repeat(80)).seconds, 18)
  const talk = scoreCaption('Have you seen the Northern Packet?')
  assert(phraseAt(talk, 500).jaw === 0)
  assert(lineKeys(talk).frames.some((row) => row[2] > 0.3 * 10000))
})
