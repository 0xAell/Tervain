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
    this.nature.connect(soften).connect(master);
    // Chamber-folk harmonic voices calibrated to our Gothic 3 audio telemetry (~899 Hz warm centroid, -35 dB headroom):
    // 1) Plucked gut-string lute/harp wave, 2) Warm bowed cello/viola fifth sustain, 3) Breath-softened wooden alto-flute.
    this.wave = ctx.createPeriodicWave(
      Float32Array.of(0, 0, 0, 0, 0, 0),
      Float32Array.of(0, 1, .34, .18, .07, .025),
    );
    this.celloWave = ctx.createPeriodicWave(
      Float32Array.of(0, 0, 0, 0, 0, 0, 0),
      Float32Array.of(0, 1, .52, .31, .16, .08, .035),
    );
    this.fluteWave = ctx.createPeriodicWave(
      Float32Array.of(0, 0, 0, 0),
      Float32Array.of(0, 1, .14, .06),
    );
    this.celloBody = ctx.createBiquadFilter();
    this.celloBody.type = 'lowpass';
    this.celloBody.frequency.value = 940;
    this.celloBody.Q.value = 0.65;
    this.celloBody.connect(this.score);
    this.sources = new Set();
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
    this.bars = 0;
    this.notes = 0;
    this.mode = 'dawn';
    this.realmId = 'mainland';
  }

  setRealm(realmId) {
    if (typeof realmId === 'string' && realmId) {
      this.realmId = realmId;
    }
  }

  playVoyageCadence(theme = 'ship') {
    if (!this.playing) return;
    const at = this.ctx.currentTime + 0.06;
    const motifs = {
      ship: [[50, 'cello'], [57, 'lute'], [62, 'lute'], [69, 'flute']],
      airship: [[55, 'cello'], [62, 'lute'], [67, 'flute'], [74, 'flute']],
      finale: [[50, 'cello'], [57, 'cello'], [62, 'lute'], [69, 'lute'], [74, 'flute']],
      default: [[50, 'cello'], [57, 'lute'], [64, 'flute']],
    };
    const notes = motifs[theme] ?? motifs.default;
    notes.forEach(([midi, voice], idx) => {
      this.note(midi, at + idx * 0.16, 1.45 - idx * 0.12, 0.068, voice === 'cello', voice);
    });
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
    for (const note of this.sources) note.stop(t + .15);
    this.bedPause = setTimeout(() => {
      if (!this.playing) for (const { media } of this.beds) media.pause();
    }, 165);
  }

  note(midi, at, length, velocity, soft = false, voice = null) {
    const osc = this.ctx.createOscillator(), env = this.ctx.createGain();
    const timbre = voice ?? (soft ? 'cello' : 'lute');
    if (timbre === 'cello') osc.setPeriodicWave(this.celloWave);
    else if (timbre === 'flute') osc.setPeriodicWave(this.fluteWave);
    else if (soft) osc.type = 'sine';
    else osc.setPeriodicWave(this.wave);
    osc.frequency.value = pitch(midi);
    if (timbre === 'flute' && length > 0.35) {
      // Subtle wooden-flute pitch breath settling onto the note center.
      osc.frequency.setValueAtTime(pitch(midi) * 0.994, at);
      osc.frequency.exponentialRampToValueAtTime(pitch(midi), at + 0.065);
    }
    const attack = timbre === 'cello' ? .14 : timbre === 'flute' ? .075 : .013;
    const sustain = timbre === 'cello' ? .58 : timbre === 'flute' ? .52 : .14;
    env.gain.setValueAtTime(.0001, at);
    env.gain.exponentialRampToValueAtTime(velocity, at + Math.min(attack, length * .35));
    env.gain.exponentialRampToValueAtTime(Math.max(.0003, velocity * sustain), at + length * .58);
    env.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(env).connect(timbre === 'cello' ? this.celloBody : this.score);
    this.sources.add(osc);
    osc.onended = () => {
      this.sources.delete(osc);
      osc.disconnect();
      env.disconnect();
    };
    osc.start(at);
    osc.stop(at + length + .03);
    this.notes++;
  }

  playVictory() {
    if (!this.playing) return;
    const at = this.ctx.currentTime + 0.08;
    for (const [i, midi] of [62, 69, 74, 78].entries()) {
      this.note(midi, at + i * 0.11, 1.35 - i * 0.12, 0.078, i === 0);
    }
  }

  update({ hour, activity = 0, encounter = false, indoors = false }) {
    if (!this.playing || !Number.isFinite(hour)) return;
    const now = this.ctx.currentTime;
    const phase = encounter ? 'combat' : valeMusicMode(hour);
    const busy = clamp(Number.isFinite(activity) ? activity : 0, 0, 1);
    const mix = `${phase}|${Math.round(busy * 4)}|${encounter}|${indoors}`;
    if (mix !== this.mix) {
      this.mix = mix;
      this.score.gain.setTargetAtTime(encounter ? .34 : indoors ? .36 : .44 + busy * .10, now, .52);
      const outdoorScale = indoors ? 0.28 : 1;
      this.beds[0].level.gain.setTargetAtTime(phase === 'night' ? 0 : (.63 - busy * .22) * outdoorScale, now, .86);
      this.beds[1].level.gain.setTargetAtTime(phase === 'night' ? .62 * outdoorScale : 0, now, .86);
    }
    if (this.next < now) this.next = now + .035;
    if (this.next > now + .48) return;
    const realmShift = {
      mainland: 0,
      'ward-basin': -3,
      'khorin-reach': 2,
      'caldera-isle': -2,
      'pale-archipelago': 5,
      'rift-isles': -5,
    }[this.realmId] ?? 0;
    const { tempo, chords, melody } = phrases[phase];
    const tempoAdj = this.realmId === 'pale-archipelago' ? 1.07 : this.realmId === 'rift-isles' ? 0.91 : 1;
    const beat = 60 / (tempo * tempoAdj), bar = this.bars++ % chords.length;
    const chord = chords[bar].map((n) => n + realmShift);
    const barMelody = melody[bar].map((n) => n + realmShift);
    const at = this.next;
    this.mode = phase;
    // Bowed cello root + gentle open-fifth drone harmonic, plucked lute arpeggio, and wooden alto-flute motif.
    this.note(chord[0] - 12, at, beat * (encounter ? 1.85 : 3.9), encounter ? .088 : .072, true, 'cello');
    if (!encounter && phase !== 'night')
      this.note(chord[0] - 5, at + beat * .18, beat * 3.4, .034, true, 'cello');
    if (encounter) this.note(chord[0] - 12, at + beat * 2, beat * 1.85, .076, true, 'cello');
    const arpeggio = phase === 'night'
      ? [[1, .75], [2, 2.55]]
      : encounter
        ? [[1, .5], [2, 1.5], [1, 2.5], [3, 3.5]]
        : [[1, .1], [2, .65], [3, 1.32], [2, 2.2], [1, 3.18]];
    for (const [interval, time] of arpeggio)
      this.note(chord[interval], at + beat * time, beat * (encounter ? .95 : 1.8), .072 - interval * .007, false, 'lute');
    if (!encounter) for (const [i, note] of barMelody.entries())
      this.note(note, at + beat * (.51 + i * 1.12), beat * (phase === 'night' ? 2.8 : 1.48), .054, false, 'flute');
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
