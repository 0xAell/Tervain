// Sound, made in the browser: wind and surf, footsteps, blades, ship bells, and a slow score per realm.
const SCALES = {
  heartland: [0, 2, 4, 7, 9],
  fjord: [0, 2, 3, 7, 8],
  ember: [0, 1, 4, 5, 7],
  highland: [0, 2, 5, 7, 9],
  desert: [0, 1, 4, 5, 7, 8],
  fen: [0, 3, 5, 7, 10],
  isle: [0, 2, 4, 7, 11],
  sea: [0, 2, 4, 7, 9],
}
const ROOT = { heartland: 50, fjord: 45, ember: 43, highland: 52, desert: 47, fen: 44, isle: 48, sea: 46 }
const midi = (n) => 440 * 2 ** ((n - 69) / 12)

export class Sound {
  constructor() {
    this.ctx = null
    this.vol = { master: 0.8, music: 0.5, world: 0.8 }
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume()
      return
    }
    const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)())
    this.master = C.createGain()
    this.master.gain.value = this.vol.master
    const comp = C.createDynamicsCompressor()
    this.master.connect(comp)
    comp.connect(C.destination)
    this.music = C.createGain()
    this.music.gain.value = this.vol.music * 0.35
    this.music.connect(this.master)
    this.fx = C.createGain()
    this.fx.gain.value = this.vol.world
    this.fx.connect(this.master)
    // Shared noise.
    const len = C.sampleRate * 2
    const buf = C.createBuffer(1, len, C.sampleRate)
    const d = buf.getChannelData(0)
    let b = 0
    for (let i = 0; i < len; i++) {
      b = 0.97 * b + 0.03 * (Math.random() * 2 - 1)
      d[i] = b * 3.5 + (Math.random() * 2 - 1) * 0.15
    }
    this.noise = buf
    this.wind = this.bed(400, 0.0)
    this.surf = this.bed(700, 0.0)
    this.rumble = this.bed(90, 0.0)
    // A soft hall for the score.
    this.verb = C.createConvolver()
    const ir = C.createBuffer(2, C.sampleRate * 3, C.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch)
      for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3)
    }
    this.verb.buffer = ir
    const wet = C.createGain()
    wet.gain.value = 0.55
    this.verb.connect(wet)
    wet.connect(this.music)
    this.nextNote = C.currentTime + 1
    this.bar = 0
  }

  bed(freq, gain) {
    const C = this.ctx
    const src = C.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const f = C.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = freq
    const g = C.createGain()
    g.gain.value = gain
    src.connect(f)
    f.connect(g)
    g.connect(this.fx)
    src.start()
    return { f, g }
  }

  setVolume(k, v) {
    this.vol[k] = v
    if (!this.ctx) return
    if (k === 'master') this.master.gain.value = v
    if (k === 'music') this.music.gain.value = v * 0.35
    if (k === 'world') this.fx.gain.value = v
  }

  // Each frame: what is around the listener.
  ambience(env) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const gust = 0.5 + 0.5 * Math.sin(t * 0.3) * Math.sin(t * 0.13)
    this.wind.g.gain.setTargetAtTime(0.02 + env.height * 0.00012 + gust * 0.03 + (env.sky ? 0.08 : 0), t, 0.5)
    this.wind.f.frequency.setTargetAtTime(300 + gust * 500 + (env.sky ? 400 : 0), t, 0.5)
    this.surf.g.gain.setTargetAtTime(env.shore * (0.06 + 0.05 * Math.sin(t * 0.7)), t, 0.4)
    this.rumble.g.gain.setTargetAtTime(env.ember ? 0.12 : 0, t, 1)
    this.score(env)
  }

  score(env) {
    const C = this.ctx
    const scale = SCALES[env.biome] || SCALES.heartland
    const root = ROOT[env.biome] || 48
    while (this.nextNote < C.currentTime + 0.5) {
      const when = this.nextNote
      const beat = this.bar % 8
      if (beat === 0) {
        // A chord every bar of eight, low and long.
        const deg = [0, 3, 4, 2][Math.floor(this.bar / 8) % 4]
        for (const k of [0, 2, 4]) this.tone(midi(root - 12 + scale[(deg + k) % scale.length] + (deg + k >= scale.length ? 12 : 0)), when, 7, 0.05, 'triangle')
      }
      if (Math.random() < (env.night ? 0.25 : 0.4) && !env.combat) {
        const n = scale[Math.floor(Math.random() * scale.length)] + 12 * (1 + Math.floor(Math.random() * 2))
        this.tone(midi(root + n), when, 2.2, 0.035, env.biome === 'desert' ? 'sawtooth' : 'sine', true)
      }
      if (env.combat && beat % 2 === 0) this.drum(when, beat === 0 ? 0.5 : 0.25)
      this.nextNote += env.combat ? 0.35 : 0.9
      this.bar++
    }
  }

  tone(f, when, dur, gain, type = 'sine', pluck = false) {
    const C = this.ctx
    const o = C.createOscillator()
    o.type = type
    o.frequency.value = f
    const g = C.createGain()
    const lp = C.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = type === 'sawtooth' ? 1400 : 2400
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(gain, when + (pluck ? 0.02 : dur * 0.3))
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    o.connect(lp)
    lp.connect(g)
    g.connect(this.music)
    g.connect(this.verb)
    o.start(when)
    o.stop(when + dur + 0.1)
  }

  drum(when, gain) {
    const C = this.ctx
    const o = C.createOscillator()
    o.frequency.setValueAtTime(110, when)
    o.frequency.exponentialRampToValueAtTime(40, when + 0.25)
    const g = C.createGain()
    g.gain.setValueAtTime(gain, when)
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.3)
    o.connect(g)
    g.connect(this.music)
    o.start(when)
    o.stop(when + 0.35)
  }

  burst(freq, dur, gain, q = 1, sweep = 0, type = 'bandpass') {
    if (!this.ctx) return
    const C = this.ctx
    const t = C.currentTime
    const s = C.createBufferSource()
    s.buffer = this.noise
    s.playbackRate.value = 1 + Math.random() * 0.2
    const f = C.createBiquadFilter()
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(freq, t)
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur)
    const g = C.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    s.connect(f)
    f.connect(g)
    g.connect(this.fx)
    s.start(t, Math.random() * 1.5)
    s.stop(t + dur + 0.05)
  }

  step(surface) {
    const f = { wood: 900, stone: 1800, sand: 500, grass: 700, water: 400 }[surface] || 700
    this.burst(f, 0.09, surface === 'water' ? 0.25 : 0.14, 1.2)
  }
  swing() {
    this.burst(800, 0.22, 0.25, 2, 3)
  }
  hit(big) {
    this.burst(220, 0.18, big ? 0.6 : 0.4, 0.8, 0.5, 'lowpass')
  }
  block() {
    this.burst(2600, 0.15, 0.35, 8)
  }
  bell(far = 0) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    for (const [r, a] of [[1, 0.2], [2.76, 0.1], [5.4, 0.05], [8.93, 0.03]]) {
      const o = this.ctx.createOscillator()
      o.frequency.value = 392 * r
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(a * (1 - far), t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5 / r ** 0.3)
      o.connect(g)
      g.connect(this.fx)
      o.start(t)
      o.stop(t + 4)
    }
  }
  chime(kind = 'quest') {
    if (!this.ctx) return
    const notes = kind === 'level' ? [60, 64, 67, 72, 76] : kind === 'done' ? [67, 72, 76, 79] : kind === 'item' ? [76, 83] : [64, 67, 71]
    notes.forEach((n, i) => this.tone(midi(n), this.ctx.currentTime + i * 0.11, 1.4, 0.07, 'triangle', true))
  }
  click() {
    this.burst(3000, 0.04, 0.08, 4)
  }
}
