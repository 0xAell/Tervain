// The score is clocked in audio time. A change of tide reharmonizes the same
// tune, so the player's bell can sit inside the music without restarting it.
const freq = (n) => 440 * 2 ** ((n - 69) / 12)
const song = [
  [50, 57, 62, 66, 69, 76],
  [45, 52, 61, 64, 69, 71],
  [47, 54, 59, 62, 66, 73],
  [43, 50, 59, 62, 66, 69],
  [50, 54, 57, 64, 69, 74],
  [42, 49, 57, 61, 66, 69],
  [43, 50, 57, 59, 62, 69],
  [45, 52, 59, 62, 64, 69],
]
const melody = [
  0, 0, 74, 76, 78, 0, 81, 0, 0, 0, 76, 0, 73, 74, 76, 0, 0, 71, 73, 0, 74, 0, 71, 0, 69, 0, 0, 0, 0, 0, 0, 0,
  0, 78, 76, 74, 69, 0, 66, 0, 0, 69, 71, 73, 0, 0, 69, 0, 71, 74, 0, 76, 78, 0, 79, 78, 76, 0, 69, 0, 0, 0,
  0, 0,
]
const tune = (n, minor) => freq(n - (minor && [1, 6, 11].includes(n % 12) ? 1 : 0))

export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled
    this.beat = 0
    this.mode = 'sun'
  }
  start() {
    if (!this.enabled || !window.AudioContext) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return
    }
    const c = (this.ctx = new AudioContext())
    const master = (this.master = c.createGain())
    master.gain.value = 0.33
    const lowpass = c.createBiquadFilter()
    lowpass.frequency.value = 4600
    const limit = c.createDynamicsCompressor()
    limit.threshold.value = -17
    limit.ratio.value = 5
    limit.attack.value = 0.01
    limit.release.value = 0.24
    master.connect(lowpass).connect(limit).connect(c.destination)
    this.bus = c.createGain()
    this.bus.connect(master)
    const verb = c.createConvolver(),
      ir = c.createBuffer(2, c.sampleRate * 2, c.sampleRate)
    for (let j = 0; j < 2; j++) {
      const ch = ir.getChannelData(j)
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length) ** 3
    }
    verb.buffer = ir
    const wet = c.createGain()
    wet.gain.value = 0.23
    this.bus.connect(verb).connect(wet).connect(master)
    const buf = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)),
      samples = buf.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const wash = c.createBufferSource()
    wash.buffer = buf
    wash.loop = true
    const wave = c.createBiquadFilter()
    wave.type = 'bandpass'
    wave.frequency.value = 393
    wave.Q.value = 0.54
    this.wind = c.createGain()
    this.wind.gain.value = 0.042
    wash.connect(wave).connect(this.wind).connect(master)
    wash.start()
    this.next = c.currentTime + 0.02
  }
  toggle() {
    this.enabled = !this.enabled
    if (this.enabled) this.start()
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? 0.33 : 0, this.ctx.currentTime, 0.045)
  }
  tone(f, volume, life, delay = 0, attack = 0.01, type = 'sine', end = 0) {
    const c = this.ctx,
      t = c.currentTime + delay
    const o = c.createOscillator(),
      a = c.createGain()
    o.type = type
    o.frequency.value = f
    if (end) {
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(end, t + life * 0.84)
    }
    a.gain.setValueAtTime(0.00001, t)
    a.gain.linearRampToValueAtTime(volume, t + attack)
    a.gain.exponentialRampToValueAtTime(0.00001, t + life)
    o.connect(a).connect(this.bus)
    o.start(t)
    o.stop(t + life + 0.02)
  }
  air(f, volume, life, delay = 0) {
    const c = this.ctx,
      t = c.currentTime + delay
    const o = c.createBufferSource(),
      a = c.createGain(),
      filter = c.createBiquadFilter()
    o.buffer = this.noise
    filter.frequency.value = f
    filter.Q.value = 0.31
    a.gain.setValueAtTime(0.0001, t)
    a.gain.linearRampToValueAtTime(volume, t + life * 0.12)
    a.gain.exponentialRampToValueAtTime(0.00001, t + life)
    o.connect(filter).connect(a).connect(this.master)
    o.start(t, Math.random())
    o.stop(t + life + 0.01)
  }
  pluck(f, v, d = 0, l = 1.51) {
    this.tone(f, v, l, d, 0.014)
    this.tone(f * 2.005, v * 0.26, l * 0.62, d, 0.005)
    this.tone(f * 3, v * 0.083, 0.34, d, 0.004)
  }
  sfx(name, n = 0) {
    if (!this.enabled || !this.ctx) return
    const f = freq([62, 66, 69, 74, 78, 81][n % 6])
    switch (name) {
      case 'bell':
      case 'pulse': {
        const root = name === 'pulse' ? 220 : n ? 146.83 : 196
        for (const [m, a] of [
          [1, 0.31],
          [2, 0.14],
          [2.994, 0.07],
          [4.19, 0.039],
          [5.44, 0.017],
        ])
          this.tone(root * m, a, (name === 'pulse' ? 1.3 : 5.4) / Math.sqrt(m), 0, 0.022)
        this.air(390, 0.16, 1.73)
        break
      }
      case 'end':
      case 'join':
      case 'build':
        ;[50, 57, 62, 66, 69, 74, 81].forEach((nn, j) => this.pluck(freq(nn), 0.18, 0.095 * j, 2.54))
        if (name === 'build') for (let j = 0; j < 3; j++) this.air(700, 0.3, 0.18, j * 0.083)
        break
      case 'cat':
        this.tone(589, 0.13, 0.36, 0, 0.052, 'sine', 712)
        this.tone(712, 0.12, 0.43, 0.18, 0.03, 'sine', 425)
        break
      case 'cast':
      case 'splash':
      case 'land':
      case 'rush':
        this.air(name === 'rush' ? 1100 : 735, 0.24, 0.79)
        if (name === 'splash' || name === 'land') this.tone(236, 0.11, 0.3, 0.01, 0.018, 'sine', 749)
        break
      case 'talk':
        this.pluck(f / 2, 0.13)
        this.pluck(f * 0.75, 0.092, 0.105)
        break
      case 'chime':
      case 'hit':
      case 'find':
        this.pluck(f, 0.144)
        this.pluck(f * 1.5, 0.086, 0.074)
        break
      case 'note':
        this.pluck(freq([62, 66, 71][n]), 0.288, 0, 2.48)
        break
      case 'step':
      case 'wood':
      case 'wade':
        this.air(name === 'step' ? 445 : 942, name === 'wade' ? 0.13 : 0.064, 0.23)
        this.tone(122 + Math.random() * 26, 0.058, 0.16, 0, 0.016, 'sine', 75)
        break
      case 'aim':
        this.tone(238, 0.12, 0.71, 0, 0.166, 'triangle', 443)
        break
      case 'danger':
        this.tone(149, 0.24, 1.9, 0, 0.15, 'triangle', 83)
        break
      case 'wrong':
      case 'hurt':
        this.air(363, 0.26, 0.46)
        this.tone(137, 0.29, 0.62, 0, 0.02, 'triangle', 52)
        break
      default:
        this.pluck(625, 0.062, 0, 0.29)
    }
  }
  tick(g, title, paused) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return
    const c = this.ctx
    const level = (g.ship ? 0.057 : 0.024) + g.speed * 0.003
    this.wind.gain.setTargetAtTime(level * (0.86 + 0.12 * Math.sin(c.currentTime)), c.currentTime, 0.17)
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.04
    const battle = !!g.battle,
      minor = g.s.ebb || battle
    while (this.next < c.currentTime + 0.2) {
      const i = this.beat++ % 128,
        j = i % 8
      const chord = song[Math.floor(i / 8) % 8]
      const delay = Math.max(0, this.next - c.currentTime)
      const gain = paused ? 0.37 : title ? 0.72 : 0.95
      if (!j) {
        for (const k of [0, 2, 3])
          this.tone(tune(chord[k] - 12, minor), gain * (k ? 0.038 : 0.103), 4.52, delay, 0.38, 'triangle')
        this.pluck(tune(chord[0], minor), 0.16 * gain, delay, 3.2)
      }
      if (j % 2 || battle) {
        const key = chord[[1, 2, 3, 4, 1, 3, 5, 2][j]]
        this.pluck(tune(key, minor), gain * (battle ? 0.123 : 0.073), delay, 1.49)
      }
      if (i < 64 && melody[i] && !battle) {
        const f = tune(melody[i], minor)
        this.tone(f, 0.078 * gain, 1.87, delay, 0.107)
        this.tone(f * 1.003, 0.036 * gain, 1.34, delay, 0.13)
      }
      if (battle && j % 2 === 0) this.tone(121, 0.19, 0.46, delay, 0.009, 'sine', 45)
      if (!battle && i % 32 === 28) this.tone(917, 0.031, 0.67, delay, 0.19, 'sine', 538)
      this.next += battle ? 0.228 : minor ? 0.443 : 0.386
    }
  }
}
