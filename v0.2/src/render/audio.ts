// WebAudio SFX + music — $0 procedural synths as the always-on baseline, upgraded
// opportunistically with sourced CC0 samples (public/audio/, see PROVENANCE.md) once
// they are fetched+decoded after the first user gesture. Unlocks on first user gesture.
import type { SimEvent } from '../sim/sim'

export type MusicState = 'off' | 'explore' | 'boss'

const AUDIO_BASE = `${import.meta.env.BASE_URL}audio/`
const BED_BASE_GAIN = 0.18       // ambient bed sits under SFX (master ~0.55)
const BED_WRAP_CROSSFADE = 2.5   // s — masks the seam in non-seamless source recordings
const MUSIC_STATE_CROSSFADE = 1.5 // s — explore <-> boss transition

// Trimmed loop excerpts (110s / 90s @128kbps) — the full 423s/300s recordings decoded
// to ~278MB of PCM across both beds; the excerpts cap worst-case at ~70MB and beds are
// demand-decoded (explore on first need, boss prewarmed at gate-open), never while muted.
const BED_FILES: Record<'explore' | 'boss', string> = {
  explore: 'ambient/explore-loop.mp3',
  boss: 'ambient/boss-loop.mp3',
}

// Sample categories, each an alternation pool (>1 file = round-robin + pitch jitter).
const SAMPLE_FILES: Record<string, string[]> = {
  swordSwing: ['sfx/sword-swing-1.ogg', 'sfx/sword-swing-2.ogg'],
  swordImpact: ['sfx/sword-impact-1.ogg', 'sfx/sword-impact-2.ogg'],
  magicCast: ['sfx/magic-cast-1.ogg', 'sfx/magic-cast-2.ogg'],
  magicCastHeavy: ['sfx/magic-cast-heavy.ogg'],
  boneRattleDeath: ['sfx/bone-rattle-1.ogg'],
  boneRattleHurt: ['sfx/bone-rattle-2.ogg'],
}

/** One music bed: two alternating voices crossfaded into each other ~BED_WRAP_CROSSFADE
 *  seconds before the buffer ends, so a non-seamless recording's hard end/start seam is
 *  masked under the blend instead of played as an audible cut. */
class BedLoop {
  private bus: GainNode
  private voices: [GainNode, GainNode]
  private buffer: AudioBuffer | null = null
  private running = false
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(private ctx: AudioContext, dest: AudioNode) {
    this.bus = ctx.createGain()
    this.bus.gain.value = 0
    this.bus.connect(dest)
    this.voices = [ctx.createGain(), ctx.createGain()]
    this.voices[0].connect(this.bus)
    this.voices[1].connect(this.bus)
  }

  get gainNode(): GainNode { return this.bus }

  setBuffer(buf: AudioBuffer): void {
    this.buffer = buf
    if (this.running) this.playVoice(0, this.ctx.currentTime)
  }

  start(): void {
    if (this.running || !this.buffer) return
    this.running = true
    this.playVoice(0, this.ctx.currentTime)
  }

  stop(): void {
    this.running = false
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null }
  }

  private playVoice(idx: 0 | 1, when: number): void {
    if (!this.running || !this.buffer) return
    const buf = this.buffer
    const dur = buf.duration
    const fade = Math.min(BED_WRAP_CROSSFADE, dur / 2.2)
    const startAt = Math.max(when, this.ctx.currentTime)

    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.connect(this.voices[idx])

    const g = this.voices[idx].gain
    g.cancelScheduledValues(startAt)
    g.setValueAtTime(0, startAt)
    g.linearRampToValueAtTime(1, startAt + fade)
    const fadeOutAt = startAt + dur - fade
    if (fadeOutAt > startAt + fade) g.setValueAtTime(1, fadeOutAt)
    g.linearRampToValueAtTime(0, startAt + dur)

    src.start(startAt)
    src.stop(startAt + dur + 0.05)

    const nextIdx: 0 | 1 = idx === 0 ? 1 : 0
    const nextStart = startAt + dur - fade
    const delayMs = Math.max(0, (nextStart - this.ctx.currentTime) * 1000 - 250)
    this.timer = setTimeout(() => this.playVoice(nextIdx, nextStart), delayMs)
  }
}

export class Sfx {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private windGain: GainNode | null = null
  muted = false

  // sourced-sample layer (lazy-loaded post-gesture; absent = silent no-op fallback to synth)
  private samples = new Map<string, AudioBuffer[]>()
  private altIndex = new Map<string, number>()
  private samplesLoaded = 0
  private assetsRequested = false

  // music
  private bedMaster: GainNode | null = null
  private exploreBed: BedLoop | null = null
  private bossBed: BedLoop | null = null
  private musicState: MusicState = 'off'

  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.55
    this.master.connect(this.ctx.destination)
    this.startWind()

    this.bedMaster = this.ctx.createGain()
    this.bedMaster.gain.value = this.muted ? 0 : BED_BASE_GAIN
    this.bedMaster.connect(this.ctx.destination)
    this.exploreBed = new BedLoop(this.ctx, this.bedMaster)
    this.bossBed = new BedLoop(this.ctx, this.bedMaster)

    this.loadAssets()
    // music state may have been set before the first gesture created the context —
    // apply it now so the wanted bed actually gets decoded/started
    if (this.musicState !== 'off') this.applyMusicState()
  }

  setMuted(m: boolean): void {
    this.muted = m
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05)
    if (this.bedMaster && this.ctx) this.bedMaster.gain.setTargetAtTime(m ? 0 : BED_BASE_GAIN, this.ctx.currentTime, 0.05)
    // beds are never decoded while muted — catch up now if music is wanted
    if (!m && this.musicState !== 'off') this.ensureBed(this.musicState)
  }

  /** Decode the boss bed ahead of the fight (called on gateOpen) so the explore→boss
   *  crossfade doesn't wait on a fetch+decode. No-op while muted or already requested. */
  prewarmBossBed(): void { this.ensureBed('boss') }

  /** Boss encounter vs. exploration ambience. Crossfades over ~1.5s; safe to call every
   *  frame (no-ops if state is unchanged) and safe to call before unlock() (applied once
   *  the context/beds exist). */
  setMusicState(state: MusicState): void {
    if (state === this.musicState) return
    this.musicState = state
    this.applyMusicState()
  }

  private applyMusicState(): void {
    if (!this.ctx || !this.exploreBed || !this.bossBed) return
    const t = this.ctx.currentTime
    const wantExplore = this.musicState === 'explore' ? 1 : 0
    const wantBoss = this.musicState === 'boss' ? 1 : 0
    if (wantExplore > 0) { this.ensureBed('explore'); this.exploreBed.start() }
    if (wantBoss > 0) { this.ensureBed('boss'); this.bossBed.start() }
    this.exploreBed.gainNode.gain.cancelScheduledValues(t)
    this.exploreBed.gainNode.gain.setValueAtTime(this.exploreBed.gainNode.gain.value, t)
    this.exploreBed.gainNode.gain.linearRampToValueAtTime(wantExplore, t + MUSIC_STATE_CROSSFADE)
    this.bossBed.gainNode.gain.cancelScheduledValues(t)
    this.bossBed.gainNode.gain.setValueAtTime(this.bossBed.gainNode.gain.value, t)
    this.bossBed.gainNode.gain.linearRampToValueAtTime(wantBoss, t + MUSIC_STATE_CROSSFADE)
  }

  /** Debug/QA hook — see window.__hmA in main.ts. */
  debugState(): { bed: MusicState; bedGain: number; samplesLoaded: number; contextState: string; bedsRequested: string[] } {
    return {
      bed: this.musicState,
      bedGain: this.bedMaster ? this.bedMaster.gain.value : 0,
      samplesLoaded: this.samplesLoaded,
      contextState: this.ctx ? this.ctx.state : 'closed',
      bedsRequested: [...this.bedRequested],
    }
  }

  private decode = async (url: string): Promise<AudioBuffer | null> => {
    if (!this.ctx) return null
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const arr = await res.arrayBuffer()
      return await this.ctx.decodeAudioData(arr)
    } catch (err) {
      console.warn(`[audio] failed to load ${url}, keeping synth fallback:`, err)
      return null
    }
  }

  /** Demand-decode one bed. PCM is the expensive part (~39MB explore / ~32MB boss), so
   *  nothing is decoded until the bed is actually wanted, and never while muted (setMuted
   *  re-triggers on unmute). Requested at most once per bed. */
  private bedRequested = new Set<'explore' | 'boss'>()
  private ensureBed(state: 'explore' | 'boss'): void {
    if (this.muted || !this.ctx || this.bedRequested.has(state)) return
    this.bedRequested.add(state)
    void this.decode(AUDIO_BASE + BED_FILES[state]).then((buf) => {
      if (!buf) return
      this.samplesLoaded++
      const bed = state === 'explore' ? this.exploreBed : this.bossBed
      bed?.setBuffer(buf)
      // if this state became the desired one while decoding, apply it now
      if (this.musicState === state) this.applyMusicState()
    })
  }

  private loadAssets(): void {
    if (this.assetsRequested || !this.ctx) return
    this.assetsRequested = true

    for (const [category, files] of Object.entries(SAMPLE_FILES)) {
      for (const file of files) {
        void this.decode(AUDIO_BASE + file).then((buf) => {
          if (!buf) return
          this.samplesLoaded++
          const arr = this.samples.get(category) ?? []
          arr.push(buf)
          this.samples.set(category, arr)
        })
      }
    }
  }

  /** Plays one sample from a category (round-robin alternation + small pitch jitter).
   *  Returns false if the category has no loaded buffers yet, so callers can fall back
   *  to the procedural synth. */
  private playSample(category: string, gain: number, rateJitter = 0.04): boolean {
    if (!this.ctx || !this.master) return false
    const bufs = this.samples.get(category)
    if (!bufs || bufs.length === 0) return false
    const idx = (this.altIndex.get(category) ?? 0) % bufs.length
    this.altIndex.set(category, idx + 1)
    const buf = bufs[idx]!
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * rateJitter
    const g = this.ctx.createGain()
    g.gain.value = gain
    src.connect(g).connect(this.master)
    src.start()
    return true
  }

  private startWind(): void {
    if (!this.ctx || !this.master) return
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.02 * white) / 1.02
      d[i] = last * 3
    }
    const src = this.ctx.createBufferSource()
    src.buffer = buf; src.loop = true
    const filt = this.ctx.createBiquadFilter()
    filt.type = 'bandpass'; filt.frequency.value = 320; filt.Q.value = 0.6
    this.windGain = this.ctx.createGain()
    this.windGain.gain.value = 0.05
    src.connect(filt).connect(this.windGain).connect(this.master)
    src.start()
    // slow swell
    const lfo = this.ctx.createOscillator()
    const lfoGain = this.ctx.createGain()
    lfo.frequency.value = 0.07; lfoGain.gain.value = 0.025
    lfo.connect(lfoGain).connect(this.windGain.gain)
    lfo.start()
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, sweepTo?: number): void {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (sweepTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(g).connect(this.master)
    o.start(t); o.stop(t + dur + 0.02)
  }

  private noise(dur: number, vol: number, freq: number, q = 1): void {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const filt = this.ctx.createBiquadFilter()
    filt.type = 'bandpass'; filt.frequency.value = freq; filt.Q.value = q
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + dur)
    src.connect(filt).connect(g).connect(this.master)
    src.start(t)
  }

  onEvents(events: SimEvent[]): void {
    if (!this.ctx) return
    for (const ev of events) {
      switch (ev.t) {
        case 'swing':
          if (!this.playSample('swordSwing', 0.5)) this.noise(0.14, 0.5, 1600, 0.8)
          break
        case 'bolt':
          if (!this.playSample('magicCast', 0.32)) this.tone(880, 0.16, 'sine', 0.28, 220)
          break
        case 'ebolt':
          if (!this.playSample('magicCast', 0.22)) this.tone(340, 0.22, 'square', 0.14, 120)
          break
        case 'volley':
          if (!this.playSample('magicCastHeavy', 0.4)) { this.tone(340, 0.3, 'square', 0.2, 90); this.noise(0.25, 0.2, 700) }
          break
        case 'hit':
          if (!this.playSample('swordImpact', 0.45)) { this.noise(0.1, 0.5, 420, 1.6); this.tone(180, 0.1, 'triangle', 0.3, 90) }
          // every Hollowmere enemy is a skeleton (Skeleton_Minion/Mage/Warrior) — layer a
          // quiet bone-rattle "hurt" reaction under the metal impact on every connect.
          this.playSample('boneRattleHurt', 0.14, 0.08)
          break
        case 'playerHit': this.tone(140, 0.25, 'sawtooth', 0.4, 60); this.noise(0.18, 0.4, 300); break
        case 'projHit': this.noise(0.08, 0.25, 900); break
        case 'slam': this.tone(90, 0.5, 'sine', 0.7, 34); this.noise(0.4, 0.5, 180, 0.8); break
        case 'rush': this.noise(0.3, 0.32, 980, 0.8); this.tone(120, 0.4, 'sawtooth', 0.24, 55); break
        case 'parryStart': this.tone(760, 0.12, 'sine', 0.12, 980); break
        case 'parry': this.tone(1320, 0.18, 'square', 0.28, 660); this.noise(0.08, 0.38, 2600, 1.8); break
        case 'reflect': this.tone(880, 0.2, 'triangle', 0.22, 1760); break
        case 'dodge': this.noise(0.12, 0.3, 2400, 0.7); break
        case 'sip': this.tone(520, 0.3, 'sine', 0.15, 700); break
        case 'flask': this.tone(700, 0.25, 'sine', 0.25, 1050); break
        case 'kill':
          this.tone(240, 0.35, 'triangle', 0.3, 60)
          this.playSample('boneRattleDeath', 0.4, 0.08)
          break
        case 'levelup': { let f = 440; for (let i = 0; i < 4; i++) { setTimeout(() => this.tone(f * Math.pow(1.335, i), 0.22, 'sine', 0.25), i * 90) } break }
        case 'shrine': this.tone(1046, 0.8, 'sine', 0.25); this.tone(523, 1.1, 'sine', 0.2); break
        case 'aggro': this.tone(110, 0.3, 'sawtooth', 0.12, 70); break
        case 'bossSpawn': this.tone(70, 1.2, 'sawtooth', 0.5, 45); this.noise(0.9, 0.4, 140, 0.7); break
        case 'bossPhase': this.tone(60, 1, 'sawtooth', 0.5, 100); break
        case 'gateOpen': this.noise(1.1, 0.4, 220, 0.5); this.tone(80, 1, 'triangle', 0.3, 50); break
        case 'arenaLock': this.noise(0.7, 0.25, 260, 0.5); this.tone(150, 0.8, 'sine', 0.22, 48); break
        case 'death': this.tone(220, 1.4, 'sine', 0.4, 55); break
        // boss falls but the slice continues — heavy toll + low resolution, not the victory fanfare
        case 'bossDown': { this.noise(1.2, 0.35, 160, 0.6); const notes = [392, 311, 262]; notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.9, 'sine', 0.24), i * 220)); break }
        case 'zone2': this.tone(180, 1.4, 'triangle', 0.2, 90); this.noise(0.8, 0.2, 240, 0.5); break
        case 'victory': { const notes = [523, 659, 784, 1046]; notes.forEach((n, i) => setTimeout(() => this.tone(n, 0.7, 'sine', 0.22), i * 160)); break }
      }
    }
  }
}
