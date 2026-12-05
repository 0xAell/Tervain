// The first displacement is low and rounded. Short droplets and filtered spray follow it.
function waterImpact(ctx) {
  const rate = ctx.sampleRate,
    duration = 0.5;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration), rate);
  const wave = buffer.getChannelData(0);
  const cutoff = 1 - Math.exp(-6400 / rate),
    lowCutoff = 1 - Math.exp(-900 / rate);
  const droplets = [
    [0.052, 380, 0.18],
    [0.107, 550, 0.12],
    [0.193, 690, 0.07],
  ];
  let seed = 31399,
    noise = 0,
    low = 0;
  for (let i = 0; i < wave.length; i++) {
    const t = i / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    noise += (seed / 2147483648 - 1 - noise) * cutoff;
    low += (noise - low) * lowCutoff;
    let sample =
      0.64 *
      Math.sin(2 * Math.PI * (91 * t + (38 * (1 - Math.exp(-12 * t))) / 12)) *
      Math.exp(-18 * t);
    sample += 1.1 * (noise - low) * Math.exp(-11 * t);
    for (const [at, pitch, level] of droplets) {
      const d = t - at;
      if (d >= 0)
        sample +=
          level *
          Math.sin(2 * Math.PI * (pitch * d + 210 * d * d)) *
          (1 - Math.exp(-240 * d)) *
          Math.exp(-30 * d);
    }
    wave[i] = sample * Math.min(1, t / 0.006) * Math.min(1, (duration - t) / 0.03);
  }
  return buffer;
}

export class Soundscape {
  constructor() {
    this.splashCount = 0;
    let muted = false;
    try {
      muted = localStorage.getItem('tervain:0.3:muted') === '1';
    } catch {}
    this.muted = muted || new URLSearchParams(location.search).get('mute') === '1';
  }
  start() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.gain = this.ctx.createGain();
      this.gain.connect(this.ctx.destination);
      this.loops = ['audio/river.m4a', 'audio/water.mp3'].map((url, i) => {
        const m = new Audio();
        m.preload = 'none';
        m.src = new URL(url, document.baseURI).href;
        m.loop = true;
        m.volume = i ? 0.19 : 0.33;
        return m;
      });
    }
    this.playing = true;
    this.sync();
  }
  sync() {
    if (!this.ctx) return;
    this.gain.gain.value = this.muted ? 0 : 0.22;
    if (this.playing && !this.muted) this.splashBuffer ??= waterImpact(this.ctx);
    for (const m of this.loops) {
      if (this.playing && !this.muted) {
        void this.ctx.resume().catch(() => {});
        void m.play().catch(() => {});
      } else m.pause();
    }
  }
  pause() {
    this.playing = false;
    this.sync();
  }
  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('tervain:0.3:muted', this.muted ? '1' : '0');
    } catch {}
    this.sync();
  }
  splash(distance, pan) {
    if (!this.ctx || this.muted || !this.playing || distance >= 13) return;
    const source = this.ctx.createBufferSource(),
      level = this.ctx.createGain(),
      stereo = this.ctx.createStereoPanner();
    source.buffer = this.splashBuffer;
    level.gain.value = 0.85 * (1 - distance / 13) ** 2;
    stereo.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    source.connect(level).connect(stereo).connect(this.gain);
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      stereo.disconnect();
    };
    source.start();
    this.splashCount++;
  }
  cue(type) {
    if (!this.ctx || this.muted || !this.playing) return;
    const notes = {
      wood: [120, 81],
      rush: [510, 710],
      craft: [195, 300, 415],
      build: [128, 190, 286],
      bell: [196, 392, 492, 588, 820],
      hit: [124, 60],
      hurt: [86, 55],
      defeat: [310, 246, 390],
      roll: [117, 88],
      swing: [175, 112],
      warn: [113],
    }[type];
    if (!notes) return;
    notes.forEach((freq, i) => {
      const ctx = this.ctx,
        t = ctx.currentTime + (type === 'bell' ? 0 : i * 0.045),
        duration = type === 'bell' ? 2.8 - i * 0.32 : 0.14 + i * 0.05;
      const osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.type = type === 'bell' || type === 'craft' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      if (type !== 'bell') osc.frequency.exponentialRampToValueAtTime(freq * 0.66, t + duration);
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(0.46 / (i + 1), t + 0.009);
      env.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(env).connect(this.gain);
      osc.start(t);
      osc.stop(t + duration + 0.03);
      osc.onended = () => {
        osc.disconnect();
        env.disconnect();
      };
    });
  }
}
