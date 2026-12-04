export class Soundscape {
  constructor() {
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
