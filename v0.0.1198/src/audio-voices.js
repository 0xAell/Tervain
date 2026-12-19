import { pluckedString } from './audio-strings.js'

// Sine partials, ordered from the fundamental upwards. The low strings
// carry the third harmonic so the tune still reads on small speakers.
const partials = {
  viol: [1, 0.57, 0.48, 0.18, 0.12, 0.097, 0.04, 0.039, 0.02],
  bow: [1, 0.39, 0.23, 0.115, 0.065, 0.04, 0.015],
  fiddle: [1, 0.46, 0.48, 0.23, 0.15, 0.095, 0.035, 0.06, 0.016, 0.032, 0.013],
  whistle: [1, 0.098, 0.067, 0.022, 0.013, 0.003, 0.005],
  reed: [1, 0.12, 0.33, 0.053, 0.067, 0.012],
  glass: [1, 0.21, 0.025, 0.075],
}
export const hz = (key) => 440 * 2 ** ((key - 69) / 12)

export function gainNode(ctx, target, value) {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(target)
  return node
}

export function place(ctx, target, pan) {
  if (!pan || !ctx.createStereoPanner) return target
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  p.connect(target)
  return p
}

// A brief attack and zero-valued endpoint keep even short contacts click-free.
export function strike(param, t, peak, duration, attack = 0.004) {
  param.setValueAtTime(0, t)
  param.linearRampToValueAtTime(peak, t + attack)
  param.exponentialRampToValueAtTime(0.001 * peak, t + duration * 0.94)
  param.linearRampToValueAtTime(0, t + duration)
}

// One room for all instruments. Predelay puts the player close, and the
// early wall reflections have a darker, diffuse tail on either side.
function room(ctx, dry, random) {
  const verb = ctx.createConvolver()
  const ir = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 1.9), ctx.sampleRate)
  for (const side of [0, 1]) {
    const data = ir.getChannelData(side)
    let lp = 0
    let energy = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate - 0.034
      if (t <= 0) continue
      lp += (0.38 - 0.16 * t) * (2 * random() - 1 - lp)
      data[i] = lp * Math.min(1, 20 * t) * Math.exp(-3.7 * t)
      energy += data[i] ** 2
    }
    const k = 0.42 / Math.sqrt(energy)
    for (let i = 0; i < data.length; i++) data[i] *= k
    for (const [delay, gain] of [
      [0.021, 0.18],
      [0.039, -0.13],
      [0.071, 0.085],
    ]) {
      data[Math.round(ctx.sampleRate * delay * (side ? 1.14 : 1))] = gain
    }
  }
  verb.normalize = false
  verb.buffer = ir
  dry.connect(verb)
  return verb
}

export class Ensemble {
  constructor(ctx, output, random, noise) {
    this.ctx = ctx
    this.random = random
    this.strings = new Map()
    this.noise = noise
    this.waves = {}
    for (const [name, values] of Object.entries(partials)) {
      this.waves[name] = ctx.createPeriodicWave(
        new Float32Array(values.length + 1),
        new Float32Array([0, ...values]),
      )
    }
    this.bus = gainNode(ctx, output, 1)
    room(ctx, this.bus, random).connect(gainNode(ctx, output, 0.47))
  }

  // The fingerboard needs only one short recording per minor third. These
  // are synthesized lazily, never loaded from disk or the network.
  pluck(kind, key, level, t, duration, output) {
    const nearest = Math.round(key / 3) * 3
    const id = kind + nearest
    if (!this.strings.has(id)) {
      this.strings.set(id, pluckedString(this.ctx, hz(nearest), kind === 'harp', this.random))
    }
    const source = this.ctx.createBufferSource()
    source.buffer = this.strings.get(id)
    source.playbackRate.value = hz(key) / hz(nearest)
    output.gain.setValueAtTime(level * 1.42, t)
    output.gain.setValueAtTime(level * 1.42, t + duration * 0.61)
    output.gain.linearRampToValueAtTime(0, t + duration)
    source.connect(output)
    source.start(t)
    source.stop(t + duration)
  }

  texture(output, t, length, frequency, gain, q) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = q
    const g = gainNode(this.ctx, output, 0)
    strike(g.gain, t, gain, length, Math.min(0.018, length * 0.15))
    src.connect(filter).connect(g)
    src.start(t, this.random() * 0.7)
    src.stop(t + length)
  }

  play({ kind, key, at, duration, level, pan }, when) {
    const ctx = this.ctx
    const t = when + at
    const end = t + duration
    const output = place(ctx, this.bus, pan)
    const g = gainNode(ctx, output, 0)
    if (kind === 'lute' || kind === 'harp') return this.pluck(kind, key, level, t, duration, g)
    const o = ctx.createOscillator()
    const a = g.gain
    const f = hz(key)
    if (kind === 'drum') {
      o.frequency.setValueAtTime(142, t)
      o.frequency.exponentialRampToValueAtTime(66, t + duration * 0.17)
      o.frequency.exponentialRampToValueAtTime(52, end)
      strike(a, t, level, duration)
      this.texture(output, t, 0.14, 1200, level * 1.24, 0.62)
      o.connect(g)
    } else {
      o.setPeriodicWave(this.waves[kind])
      o.frequency.value = f
      const volume = level * Math.min(1.18, (330 / f) ** 0.26)
      if (kind === 'glass') {
        o.connect(g)
        strike(a, t, volume, duration, 0.007)
      } else {
        const pad = kind === 'bow'
        const low = kind === 'viol'
        const attack = Math.min(duration * 0.29, pad ? 0.41 : low ? 0.13 : 0.059)
        const release = Math.min(duration * 0.32, pad ? 0.62 : low ? 0.29 : 0.13)
        a.setValueAtTime(0, t)
        a.linearRampToValueAtTime(volume * 0.84, t + attack)
        a.linearRampToValueAtTime(volume, t + duration * 0.45)
        a.linearRampToValueAtTime(volume * 0.76, end - release)
        a.linearRampToValueAtTime(0, end)
        // Small bow or breath pickup. Vibrato blooms only on held notes.
        o.detune.setValueAtTime(pad ? 3 : low ? -3 : -17, t)
        o.detune.linearRampToValueAtTime(pad ? 3 : low ? -2 : 0, t + attack)
        const depth = pad ? 3.5 : low ? 5 : kind === 'fiddle' ? 14 : 9
        const rate = low ? 4.2 : 5.08 + Math.sin(t * 1.7) * 0.27
        for (let s = attack + 0.07; s < duration; s += 0.04) {
          const cents = Math.sin(s * rate * Math.PI * 2) * depth * Math.min(1, s * 2.7)
          o.detune.linearRampToValueAtTime(cents, t + s)
        }
        o.connect(g)
        if (kind === 'whistle' || kind === 'fiddle') {
          this.texture(output, t, Math.min(0.41, duration), f * 3.4, 0.52 * volume, 1.2)
        }
        if (kind === 'fiddle' || pad || low) {
          const partner = ctx.createOscillator()
          partner.setPeriodicWave(this.waves.bow)
          partner.frequency.value = f * (pad ? 0.9952 : 1.0041)
          partner.connect(gainNode(ctx, g, 0.32))
          partner.start(t + 0.008)
          partner.stop(end)
        }
      }
    }
    o.start(t)
    o.stop(end + 0.005)
  }
}
