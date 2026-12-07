const tau = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

// Original phrases in D Dorian. The night leaves more space than the market.
const phrases = {
  dawn: { tempo: 70, chords: [[50, 57, 62, 65], [48, 55, 60, 64], [47, 55, 59, 62], [50, 57, 62, 64]],
    melody: [[69, 72, 74], [67, 69], [65, 67, 64], [62]] },
  day: { tempo: 83, chords: [[50, 57, 62, 65], [55, 62, 67, 71], [48, 55, 60, 64], [50, 57, 62, 69]],
    melody: [[69, 74, 72], [71, 74, 76], [72, 69, 67], [65, 64, 62]] },
  dusk: { tempo: 66, chords: [[53, 60, 65, 69], [48, 55, 60, 67], [55, 62, 67, 71], [50, 57, 62, 65]],
    melody: [[69, 65, 64], [67, 64], [71, 69, 67], [65, 62]] },
  night: { tempo: 56, chords: [[50, 57, 62, 65], [53, 60, 65, 72], [48, 55, 60, 64], [50, 57, 62, 69]],
    melody: [[69], [], [67, 64], [62]] },
  coast: { tempo: 62, chords: [[50, 57, 62, 69], [53, 60, 65, 72], [48, 55, 62, 67], [50, 57, 64, 69]],
    melody: [[69, 74], [72], [67, 64], []] },
  combat: { tempo: 108, chords: [[50, 57, 62, 65], [50, 57, 62, 67], [48, 55, 60, 65], [50, 57, 62, 69]],
    melody: [[62, 65, 69], [67, 65, 62], [60, 64, 67], [69, 65]] },
};

export function valeMusicMode(hour) {
  const daylight = ((hour % 24) + 24) % 24;
  return daylight < 5.5 || daylight >= 20.5 ? 'night' : daylight < 8 ? 'dawn' : daylight < 17.5 ? 'day' : 'dusk';
}

export class ValeMusic {
  constructor(ctx, master) {
    this.ctx = ctx;
    this.score = ctx.createGain();
    this.score.gain.value = 0;
    this.score.connect(master);
    this.nature = ctx.createGain();
    this.nature.gain.value = 1;
    const soften = ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 2200;
    soften.Q.value = 0.35;
    this.natureFocus = ctx.createGain();
    this.nature.connect(soften).connect(this.natureFocus).connect(master);
    this.wave = ctx.createPeriodicWave(Float32Array.of(0, 0, 0, 0, 0), Float32Array.of(0, 1, .27, .14, .055));
    this.sources = new Map();
    this.beds = ['forest-day', 'forest-night'].map((id) => {
      const media = new Audio();
      media.preload = 'none';
      media.loop = true;
      media.src = new URL(`audio/living/${id}.m4a`, document.baseURI).href;
      const level = ctx.createGain();
      level.gain.value = 0;
      ctx.createMediaElementSource(media).connect(level).connect(this.nature);
      return { media, level };
    });
    this.phraseBar = 0;
    this.notes = 0;
    this.mode = 'dawn';
  }

  start() {
    clearTimeout(this.bedPause);
    if (this.playing) return;
    this.playing = true;
    this.mix = null;
    this.next = this.ctx.currentTime + .065;
    for (const { media } of this.beds) void media.play().catch(() => {});
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    const t = this.ctx.currentTime;
    this.score.gain.setTargetAtTime(0, t, .04);
    for (const [note, voice] of this.sources) {
      // Cancel unplayed notes so a quick resume cannot bring back the previous bar.
      voice.end = Math.min(voice.end, voice.at > t ? t : t + .15);
      note.stop(voice.end);
    }
    this.bedPause = setTimeout(() => {
      if (!this.playing) for (const { media } of this.beds) media.pause();
    }, 165);
  }

  note(midi, at, length, velocity, soft = false, cue = false) {
    const osc = this.ctx.createOscillator(), env = this.ctx.createGain();
    if (soft) osc.type = 'sine';
    else osc.setPeriodicWave(this.wave);
    osc.frequency.value = pitch(midi);
    env.gain.setValueAtTime(.0001, at);
    env.gain.exponentialRampToValueAtTime(velocity, at + (soft ? .10 : .017));
    env.gain.exponentialRampToValueAtTime(Math.max(.0003, velocity * (soft ? .46 : .16)), at + length * .55);
    env.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(env).connect(this.score);
    const end = at + length + .03;
    this.sources.set(osc, { env, at, end, cue });
    osc.onended = () => {
      this.sources.delete(osc);
      osc.disconnect();
      env.disconnect();
    };
    osc.start(at);
    osc.stop(end);
    this.notes++;
  }

  fadePhrase(now) {
    for (const [note, voice] of this.sources) {
      if (voice.cue || voice.end <= now) continue;
      if (voice.at > now) {
        voice.end = now;
      } else {
        const gain = voice.env.gain;
        if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
        else gain.cancelScheduledValues(now);
        gain.setTargetAtTime(.0001, now, .045);
        voice.end = Math.min(voice.end, now + .22);
      }
      note.stop(voice.end);
    }
  }

  setShelter(sheltered) {
    this.nature.gain.setTargetAtTime(sheltered ? .12 : 1, this.ctx.currentTime, .28);
  }

  setFocus(focus) {
    this.natureFocus.gain.setTargetAtTime(focus === 'speech' ? .34 : focus === 'combat' ? .42 : 1,
      this.ctx.currentTime, focus === 'exploration' ? .28 : .085);
  }

  resolveEncounter() {
    if (!this.playing) return;
    const now = this.ctx.currentTime;
    const root = phrases[this.mode].chords[0][0];
    for (const [index, interval] of [0, 7, 12, 16].entries())
      this.note(root + 12 + interval, now + .08 + index * .11, 1.35 - index * .12, .078, index === 0, true);
  }

  update({ hour, activity = 0, encounter = false, dialogue = false, indoors = false, coastal = false }) {
    if (!this.playing || !Number.isFinite(hour)) return;
    const now = this.ctx.currentTime;
    const daylight = valeMusicMode(hour);
    const phase = encounter ? 'combat' : coastal && daylight !== 'night' ? 'coast' : daylight;
    const busy = Math.round(clamp(Number.isFinite(activity) ? activity : 0, 0, 1) * 4) / 4;
    const mix = `${phase}|${daylight}|${busy}|${dialogue}|${indoors}|${coastal}`;
    if (phase !== this.phase) {
      const entering = encounter && this.phase !== 'combat';
      const leaving = this.phase === 'combat' && !encounter;
      if (entering || leaving) {
        this.fadePhrase(now);
        this.next = now + (entering ? .56 : 1.1);
        this.phraseBar = 0;
      }
      this.phase = phase;
      if (entering) {
        const root = phrases.combat.chords[0][0];
        this.note(root - 12, now + .015, .92, .12, true);
        this.note(root - 5, now + .17, .76, .075, true);
      }
    }
    if (mix !== this.mix) {
      this.mix = mix;
      this.score.gain.setTargetAtTime((encounter ? .34 : indoors ? .36 : .44 + busy * .10) * (dialogue ? .47 : 1), now, dialogue || encounter ? .16 : .62);
      this.beds[0].level.gain.setTargetAtTime(coastal || daylight === 'night' ? 0 : .63 - busy * .22, now, .86);
      this.beds[1].level.gain.setTargetAtTime(!coastal && daylight === 'night' ? .62 : 0, now, .86);
    }
    if (this.next < now) this.next = now + .035;
    if (this.next > now + .48) return;
    const { tempo, chords, melody } = phrases[phase];
    const beat = 60 / tempo, bar = this.phraseBar++ % chords.length, chord = chords[bar];
    const at = this.next;
    this.mode = phase;
    this.note(chord[0] - 12, at, beat * (encounter ? 1.85 : 3.9), encounter ? .085 : .071, true);
    if (encounter) this.note(chord[0] - 12, at + beat * 2, beat * 1.85, .072, true);
    const arpeggio = phase === 'night' || phase === 'coast'
      ? [[1, .75], [2, 2.55]]
      : encounter
        ? [[1, .5], [2, 1.5], [1, 2.5], [3, 3.5]]
        : [[1, .1], [2, .65], [3, 1.32], [2, 2.2], [1, 3.18]];
    for (const [interval, time] of arpeggio)
      this.note(chord[interval], at + beat * time, beat * (encounter ? .95 : 1.8), .073 - interval * .007);
    if (!encounter) for (const [i, note] of melody[bar].entries())
      this.note(note, at + beat * (.51 + i * 1.12), beat * (phase === 'night' || phase === 'coast' ? 2.8 : 1.44), .052);
    this.next += beat * 4;
  }

  get state() { return { mode: this.mode, notes: this.notes, playing: !!this.playing }; }
}

export const livingRecordings = Object.freeze({
  cat: 'cat', dog: 'dog', frog: 'frog', bird: 'songbird', songbird: 'songbird', smallbird: 'smallbird', owl: 'owl',
});
export const livingFoley = Object.freeze({
  'step-earth': 'step-earth', 'step-wood': 'step-wood', 'step-grass': 'step-grass', 'step-stone': 'step-stone',
  step: 'step-earth', trade: 'store', purchase: 'store', basket: 'pickup-wood', goods: 'store', harvest: 'pickup-reed',
  load: 'pickup-wood', cart: 'build', door: 'place', work: 'craft', hunt: 'store',
  'trade-stone': 'pickup-stone', 'trade-herbs': 'pickup-reed',
});

// Small nearby rustles give tiny creatures a scale without an exaggerated call.
export function livingRustle(kind, rate) {
  const profiles = { mouse: [.18, 0.18, 1320], rat: [.26, .26, 980], squirrel: [.32, .25, 1650],
    turtle: [.29, .16, 490], worm: [.15, .07, 410], rabbit: [.28, .20, 730], birds: [.23, .19, 1480] };
  const profile = profiles[kind];
  if (!profile) return null;
  const [duration, level, cutoff] = profile;
  const result = new Float32Array(Math.ceil(duration * rate));
  const lowPass = 1 - Math.exp(-tau * cutoff / rate);
  let seed = 21191, filtered = 0;
  for (let i = 0; i < result.length; i++) {
    const t = i / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    filtered += (seed / 2147483648 - 1 - filtered) * lowPass;
    const pulse = .48 + .52 * Math.sin(tau * t * 13) ** 2;
    result[i] = filtered * pulse * level * Math.min(1, t / .028, (duration - t) / .06) * Math.exp(-5 * t);
  }
  return result;
}
