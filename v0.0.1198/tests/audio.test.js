import test from 'node:test'
import assert from 'node:assert/strict'
import { Sound } from '../src/audio.js'
import { arrange, BAR, MEASURES, PUZZLE } from '../src/audio-score.js'
import { hz } from '../src/audio-voices.js'
import { pluckedString } from '../src/audio-strings.js'

test('starting with no browser and playing cues before activation are silent', () => {
  const sound = new Sound()
  sound.start()
  sound.ambience({})
  sound.duck(true)
  sound.step('grass')
  sound.note(1)
  sound.swing()
  sound.hit(true)
  sound.block()
  sound.bell()
  sound.chime()
  sound.click()
  assert.equal(sound.ctx, null)
  sound.setVolume('music', -1)
  sound.setVolume('world', 2)
  sound.setVolume('master', NaN)
  sound.setVolume('other', 1)
  assert.deepEqual(sound.vol, { master: 0.8, music: 0, world: 1 })
})

test('the six realms carry distinct variations and bounded voices across four verses', () => {
  const parts = new Set()
  for (const biome of ['heartland', 'fjord', 'ember', 'highland', 'desert', 'fen', 'sea', 'isle']) {
    parts.add(JSON.stringify(arrange(4, { biome })))
    for (let i = 0; i < MEASURES * 4; i++) {
      for (const env of [{ biome }, { biome, night: true }, { biome, combat: true }]) {
        const events = arrange(i, env)
        assert.ok(events.length <= 24)
        for (const { kind, at, level, duration, key, pan } of events) {
          assert.ok(at >= 0 && at < BAR && level > 0 && level < 0.25)
          assert.ok(duration > 0.04 && duration < 5 && Math.abs(pan) <= 1)
          if (kind !== 'drum') assert.ok(hz(key) >= 45 && hz(key) < 1000)
        }
      }
    }
  }
  assert.equal(parts.size, 8)
  assert.deepEqual(arrange(0), arrange(MEASURES * 4))
  assert.ok(arrange(13, { combat: true }).some((n) => n.kind === 'drum'))
  assert.equal(
    arrange(13, { night: true }).some((n) => n.kind === 'drum'),
    false,
  )
})

test('the score sleeps when paused or muted and does not replay a backlog', () => {
  const sound = new Sound()
  const played = []
  sound.ctx = { state: 'suspended', currentTime: 900 }
  sound.ensemble = { play: (note, time) => played.push(note.at + time) }
  sound.bar = 0
  sound.nextNote = 1
  sound.score({})
  sound.ctx.state = 'running'
  sound.vol.music = 0
  sound.score({})
  assert.equal(played.length, 0)
  sound.vol.music = 0.5
  sound.score({})
  sound.score({})
  assert.equal(sound.bar, 1)
  assert.ok(played.length > 0 && played.length < arrange(0).length)
  assert.ok(played.every((t) => t >= 900 && t <= 900.18))
  for (let i = 1; i <= 58; i++) {
    sound.ctx.currentTime = 900 + i / 30
    sound.score({})
  }
  assert.equal(played.length, arrange(0).length)
  assert.ok(played.every((t, i) => i === 0 || t >= played[i - 1]))
})

test('the low, middle and high bells use world volume even in quiet dialogue', () => {
  const sound = new Sound()
  sound.duck(true)
  sound.ctx = { state: 'running' }
  sound.vol.music = 0
  const heard = []
  sound.ping = (frequency) => heard.push(frequency)
  for (const index of [0, 1, 2, 3, -1, 0.5]) sound.note(index)
  assert.deepEqual(
    heard.filter((_, i) => i % 3 === 0),
    PUZZLE.map(hz),
  )
  assert.deepEqual(PUZZLE, [74, 77, 81])
  sound.vol.world = 0
  sound.note(0)
  sound.chime('level')
  sound.vol.master = 0
  sound.vol.world = 1
  sound.note(1)
  assert.equal(heard.length, 9)
})

test('dialogue fades the score and weather once per transition and preserves effects levels', () => {
  const sound = new Sound()
  const changes = []
  const bus = { gain: { setTargetAtTime: (level, time, tau) => changes.push({ level, time, tau }) } }
  sound.ctx = { currentTime: 10 }
  sound.scoreBus = sound.weather = bus
  sound.duck(true)
  sound.duck(true)
  assert.equal(changes.length, 2)
  assert.ok(changes.every(({ level, tau }) => level > 0 && level < 1 && tau > 0))
  sound.ctx.currentTime = 12
  sound.duck(false)
  assert.equal(changes.length, 4)
  assert.ok(
    changes.slice(2).every(({ level, time, tau }) => level === 1 && time === 12 && tau > changes[0].tau),
  )
  assert.deepEqual(sound.vol, { master: 0.8, music: 0.5, world: 0.8 })
})

test('plucked strings open and close at zero and decay without clipping', () => {
  const context = {
    createBuffer(_, frames) {
      const samples = new Float32Array(frames)
      return { getChannelData: () => samples }
    },
  }
  for (const harp of [false, true]) {
    const wave = pluckedString(context, hz(57), harp, () => 0.52).getChannelData(0)
    assert.ok(wave[0] === 0 && wave.at(-1) === 0)
    assert.ok(wave.every((sample) => Number.isFinite(sample) && Math.abs(sample) <= 1))
    const energy = (samples) => samples.reduce((sum, sample) => sum + sample * sample, 0)
    const attack = energy(wave.subarray(0, 2400))
    assert.ok(attack > 1 && energy(wave.subarray(-2400)) < attack * 0.01)
  }
})
