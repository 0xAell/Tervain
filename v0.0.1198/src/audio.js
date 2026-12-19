import { arrange, BAR, PUZZLE } from './audio-score.js'
import { Ensemble, gainNode, hz, place, strike } from './audio-voices.js'

const unit = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)
const cues = { level: [50, 57, 62, 65, 69], done: [57, 62, 65, 74], item: [69, 74], quest: [62, 64, 69] }
const surfaces = {
  // Sole friction, contact duration, resonating surface.
  wood: [890, 0.105, 172],
  stone: [1760, 0.082, 307],
  sand: [530, 0.21, 0],
  grass: [1050, 0.16, 0],
  water: [690, 0.26, 0],
}

function noiseBuffer(ctx, random) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const x = buf.getChannelData(0)
  let slow = 0
  for (let i = 0; i < x.length; i++) {
    const white = 2 * random() - 1
    slow += 0.08 * (white - slow)
    x[i] = (slow * 1.5 + white * 0.11) * Math.min(1, i / 96, (x.length - i - 1) / 96)
  }
  return buf
}

export class Sound {
  constructor() {
    this.ctx = null
    this.vol = { master: 0.8, music: 0.5, world: 0.8 }
    this.talking = false
    this.seed = 29761
    this.pending = []
  }

  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  // Called by the New/Continue gesture. A denied or unavailable audio device
  // must never prevent an otherwise playable voyage from starting.
  start() {
    const w = globalThis.window
    const Audio = w?.AudioContext || w?.webkitAudioContext
    if (!Audio || w.navigator?.userActivation?.isActive === false) return
    if (!this.ctx || this.ctx.state === 'closed') {
      try {
        this.connect(new Audio())
      } catch {
        this.ctx?.close?.().catch(() => {})
        this.ctx = null
        return
      }
      const retry = () => {
        if (this.ctx?.state === 'suspended' || this.ctx?.state === 'interrupted') this.start()
      }
      this.listeners?.abort()
      this.listeners = new AbortController()
      const options = { signal: this.listeners.signal, passive: true, capture: true }
      for (const name of ['keydown', 'pointerdown', 'touchend']) w.addEventListener(name, retry, options)
      w.document.addEventListener(
        'visibilitychange',
        () => {
          this.hidden = w.document.hidden
          this.volume('master')
        },
        options,
      )
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  // The same graph can be connected to an OfflineAudioContext for mixing.
  connect(ctx) {
    this.ctx = ctx
    this.hidden = false
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -9
    limiter.knee.value = 8
    limiter.ratio.value = 5
    limiter.attack.value = 0.003
    limiter.release.value = 0.18
    limiter.connect(ctx.destination)
    this.master = gainNode(ctx, limiter, unit(this.vol.master))
    this.music = gainNode(ctx, this.master, unit(this.vol.music))
    this.fx = gainNode(ctx, this.master, unit(this.vol.world))
    this.scoreBus = gainNode(ctx, this.music, this.talking ? 0.31 : 1)
    this.weather = gainNode(ctx, this.fx, this.talking ? 0.56 : 1)
    this.noise = noiseBuffer(ctx, () => this.random())
    this.ensemble = new Ensemble(ctx, this.scoreBus, () => this.random(), this.noise)
    this.wind = this.bed(540, 0, -0.26, 0.83)
    this.surf = this.bed(1100, 0, 0.28, 1.09)
    this.rumble = this.bed(106, 0, -0.05, 0.57)
    this.pending.length = 0
    this.nextNote = ctx.currentTime + 0.165
    this.nextWeather = 0
    this.nextCall = ctx.currentTime + 3.1
    this.nextHarbour = ctx.currentTime + 7.5
    this.bar = 0
    this.foot = 0
  }

  bed(freq, gain, pan = 0, rate = 1) {
    const c = this.ctx
    const src = c.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    src.playbackRate.value = rate
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = freq
    f.Q.value = 0.25
    const g = gainNode(c, place(c, this.weather, pan), gain)
    src.connect(f).connect(g)
    src.start(0, this.random() * 2)
    return { f, g }
  }

  volume(k) {
    if (!this.ctx) return
    const param = (k === 'world' ? this.fx : this[k]).gain
    const t = this.ctx.currentTime
    param.cancelScheduledValues(t)
    param.setTargetAtTime(this.hidden && k === 'master' ? 0 : this.vol[k], t, 0.014)
  }

  setVolume(k, value) {
    if (!['master', 'music', 'world'].includes(k) || !Number.isFinite(value)) return
    this.vol[k] = unit(value)
    this.volume(k)
  }

  duck(talking) {
    if (this.talking === !!talking) return
    this.talking = !!talking
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const tau = talking ? 0.085 : 0.37
    this.scoreBus.gain.setTargetAtTime(talking ? 0.31 : 1, t, tau)
    this.weather.gain.setTargetAtTime(talking ? 0.56 : 1, t, tau)
  }

  audible(bus = 'world') {
    return this.ctx?.state === 'running' && !this.hidden && this.vol.master > 0 && this.vol[bus] > 0
  }

  // The game calls this every frame. Update the three beds at most ten
  // times a second, with the audio clock handling the swells in between.
  ambience(env) {
    if (this.ctx?.state !== 'running' || this.hidden || !this.vol.master) return
    const t = this.ctx.currentTime
    if (this.vol.music) this.score(env)
    if (!this.vol.world || t < this.nextWeather) return
    this.nextWeather = t + 0.1
    const gust = 0.5 + 0.5 * Math.sin(t * 0.71) * Math.sin(0.31 * t + 1.6)
    const coast = env.biome === 'sea' ? 1 : unit(env.shore)
    const sky = env.sky ? 1 : 0
    const altitude = unit(env.height / 330)
    this.wind.g.gain.setTargetAtTime(0.027 + 0.036 * gust + 0.058 * altitude + 0.057 * sky, t, 0.72)
    this.wind.f.frequency.setTargetAtTime(340 + 560 * gust + 330 * sky, t, 0.55)
    const wave = 0.5 + 0.5 * Math.sin(0.91 * t + Math.sin(t * 0.29))
    this.surf.g.gain.setTargetAtTime(coast * (0.031 + 0.082 * wave) * (1 - 0.85 * sky), t, 0.48)
    this.surf.f.frequency.setTargetAtTime(450 + 1510 * wave, t, 0.5)
    this.rumble.g.gain.setTargetAtTime(env.ember ? 0.15 : 0.02 * coast, t, 0.9)
    if (t > this.nextCall && !env.combat && !env.night && !this.talking) {
      if (!env.ember && !env.sky) this.bird(coast > 0.22)
      this.nextCall = t + 10 + this.random() * 17
    }
    if (t > this.nextHarbour && coast > 0.3 && !env.sky && !env.combat && !this.talking) {
      this.bell(0.91)
      this.nextHarbour = t + 28 + 27 * this.random()
    }
  }

  score(env) {
    if (!this.audible('music')) return
    const now = this.ctx.currentTime
    // Construct voices close to their cue, spreading the first string
    // synthesis over several frames. Skip missed cues after a long pause.
    const horizon = now + 0.18
    if (this.nextNote < now - 0.04) {
      this.pending.length = 0
      this.nextNote = now + 0.165
    }
    if (this.nextNote <= horizon) {
      for (const note of arrange(this.bar++, env)) {
        note.at += this.nextNote
        this.pending.push(note)
      }
      this.pending.sort((a, b) => a.at - b.at)
      this.nextNote += BAR
    }
    while (this.pending[0]?.at <= horizon) {
      const note = this.pending.shift()
      if (note.at >= now - 0.04) this.ensemble.play(note, 0)
    }
  }

  tone(f, when, dur, gain, type = 'sine', pluck = false) {
    if (!this.audible('music')) return
    const c = this.ctx
    const o = c.createOscillator()
    o.frequency.value = f
    o.type = type
    const g = gainNode(c, this.ensemble.bus, 0)
    strike(g.gain, when, gain, dur, pluck ? 0.005 : dur * 0.22)
    o.connect(g)
    o.start(when)
    o.stop(when + dur)
  }

  drum(when, gain) {
    if (this.audible('music'))
      this.ensemble.play({ kind: 'drum', key: 0, at: 0, duration: 0.38, level: gain, pan: 0 }, when)
  }

  burst(freq, dur, gain, q = 1, sweep = 0, type = 'bandpass', pan = 0, delay = 0) {
    if (!this.audible()) return
    const c = this.ctx
    const t = c.currentTime + delay
    const src = c.createBufferSource()
    src.buffer = this.noise
    src.playbackRate.value = 0.87 + this.random() * 0.25
    const f = c.createBiquadFilter()
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(freq, t)
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur)
    const g = gainNode(c, place(c, this.fx, pan), 0)
    strike(g.gain, t, gain, dur, Math.min(0.025, dur * 0.14))
    src.connect(f).connect(g)
    src.start(t, this.random() * 1.8)
    src.stop(t + dur)
  }

  ping(f, gain, dur, delay = 0, pan = 0, end = f) {
    const c = this.ctx
    const t = c.currentTime + delay
    const o = c.createOscillator()
    const g = gainNode(c, place(c, this.fx, pan), 0)
    o.frequency.setValueAtTime(f, t)
    if (end !== f) o.frequency.exponentialRampToValueAtTime(end, t + dur * 0.7)
    strike(g.gain, t, gain, dur)
    o.connect(g)
    o.start(t)
    o.stop(t + dur)
  }

  bird(gull) {
    const c = this.ctx
    const pan = this.random() * 1.4 - 0.7
    const f = (gull ? 810 : 1630) * (0.91 + this.random() * 0.16)
    for (let j = 0; j < (gull ? 2 : 3); j++) {
      const t = c.currentTime + j * (gull ? 0.43 : 0.16)
      const d = gull ? 0.37 : 0.125
      const o = c.createOscillator()
      const g = gainNode(c, place(c, this.weather, pan + 0.04 * j), 0)
      o.setPeriodicWave(this.ensemble.waves.whistle)
      o.frequency.setValueAtTime(f * (0.85 + 0.06 * j), t)
      o.frequency.linearRampToValueAtTime(f * (1.15 - 0.04 * j), t + d * 0.3)
      o.frequency.exponentialRampToValueAtTime(f * (gull ? 0.7 : 1.29), t + d)
      strike(g.gain, t, 0.014 / (1 + 0.35 * j), d, d * 0.23)
      o.connect(g)
      o.start(t)
      o.stop(t + d)
    }
  }

  step(surface) {
    if (!this.audible()) return
    const [freq, duration, body] = surfaces[surface] || surfaces.grass
    const side = ++this.foot % 2 ? 0.13 : -0.13
    const rate = 0.91 + this.random() * 0.18
    this.burst(freq * rate, duration, 0.34, 0.7, surface === 'water' ? 2.2 : 0.65, 'bandpass', side)
    if (body) this.ping(body * rate, 0.056, 0.12, 0, side, body * 0.71)
    if (surface === 'water') this.burst(1500, 0.18, 0.18, 0.8, 0.48, 'bandpass', -side, 0.087)
  }

  swing() {
    this.burst(510, 0.31, 0.42, 1.2, 4.7, 'bandpass', -0.18)
  }
  hit(big) {
    if (!this.audible()) return
    this.burst(760, 0.18, big ? 0.65 : 0.42, 0.62, 0.34)
    this.ping(166, big ? 0.23 : 0.14, 0.23, 0, 0.08, 49)
  }
  block() {
    if (!this.audible()) return
    this.burst(2300, 0.09, 0.39)
    this.ping(965, 0.069, 0.38)
    this.ping(1538, 0.033, 0.31)
  }
  // Short, local replies from the quest instruments. Dialogue ducks
  // the strings, but these sound with the thing the player just used.
  instrument(kind) {
    if (!this.audible()) return
    if (kind === 'anvil') {
      for (const t of [0, 0.36, 0.91]) {
        this.burst(2700, 0.077, 0.15, 1, 0, 'highpass', 0.07, t)
        this.ping(166, 0.15, 0.11, t, 0.07, 63)
        this.ping(912, 0.08, 0.78, t)
        this.ping(2174, 0.028, 0.4, t)
      }
    } else if (kind === 'still') {
      this.burst(2700, 1.48, 0.064, 1, 0.56)
      for (let i = 0; i < 7; i++) this.ping(427 + 30 * i, 0.049, 0.169, 0.125 * i, -0.2, 820 + i * 37)
    } else if (kind === 'beacon' || kind === 'lantern') this.burst(252, 0.86, 0.2, 1.2, 2.67)
    else if (kind === 'bells' || kind === 'lens') {
      const notes = kind === 'lens' ? [659, 988, 1175] : [294, 370, 440, 659, 587]
      notes.forEach((f, i) => {
        const t = i * (kind === 'lens' ? 0.124 : 0.27), pan = i * 0.16 - 0.32
        this.ping(f, 0.093, 2.74, t, pan)
        this.ping(f * 2.012, 0.045, 1.36, t, pan)
        this.ping(f * 3.803, 0.023, 0.68, t, pan)
      })
    }
  }

  bell(far = 0) {
    if (!this.audible() || far >= 1) return
    const level = (1 - unit(far)) * 0.118
    for (const [r, a] of [
      [0.5, 0.47],
      [1, 1],
      [1.19, 0.27],
      [2.02, 0.36],
      [2.78, 0.17],
      [4.13, 0.05],
    ]) {
      this.ping(440 * r, level * a, 3.7 / r ** 0.44, 0, -0.27)
    }
  }
  // Puzzle sounds and rewards bypass the score and its dialogue fader.
  note(index) {
    if (!this.audible() || !Number.isInteger(index) || !PUZZLE[index]) return
    const f = hz(PUZZLE[index])
    this.ping(f, 0.122, 1.52)
    this.ping(f * 2.003, 0.044, 0.69)
    this.ping(f * 3.94, 0.015, 0.24)
  }
  chime(kind = 'quest') {
    if (!this.audible()) return
    const keys = cues[kind] || cues.quest
    keys.forEach((key, i) => {
      this.ping(hz(key), 0.075, 1.15, i * 0.114, -0.18 + 0.09 * i)
      this.ping(hz(key) * 2, 0.019, 0.48, i * 0.114, 0.12)
    })
  }
  click() {
    if (!this.audible()) return
    this.burst(1850, 0.042, 0.105, 1.3)
    this.ping(625, 0.026, 0.061, 0, 0, 425)
  }
}
