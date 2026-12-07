import { voiceLines } from './voice-lines.js';
import { storagePrefix } from './storage.js';
import { combatRecording, renderCombatEffect, renderFootfall } from './combat-sound.js';
import { fieldSfx } from './sfx-manifest.js';
import { gatherContactSound, woodcutSound } from './woodcut-effects.js';
import { ValeMusic, livingFoley, livingRecordings, livingRustle } from './living-audio.js';

const sfxAliases = {
  wood: 'pickup-wood', rush: 'pickup-reed', herb: 'pickup-reed', stone: 'pickup-stone', copper: 'pickup-stone',
  defeat: 'opponent-down', roll: 'roll', swing: 'blade-swing', hit: 'blade-hit', hurt: 'blade-hit',
  warn: 'encounter-ready', recover: 'rest',
};
const startingRecordings = ['step-grass', 'step-earth', 'door-enter', 'door-leave', 'ui', 'pickup-wood', 'pickup-reed', 'store', 'pickup-stone', 'encounter-ready'];
const combatRecordings = [
  'blade-hit', 'blade-swing', 'cure-wounds', 'sacred-flame-hit', 'guiding-bolt-hit',
  'sacred-flame-miss', 'guiding-bolt-miss', 'grapple-hold', 'grapple-slip', 'escape-free',
  'escape-held', 'blade-critical', 'opponent-down', 'encounter-ready',
];
const voiceCacheLimit = 24;
const recordingPriority = [...startingRecordings, ...combatRecordings, ...Object.keys(fieldSfx)];
// The impact takes peak about 20 and 30 ms in. Place their crests at the visual contacts.
const spellImpactDelay = { 'sacred-flame': 0.27, 'guiding-bolt': 0.32 };
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const barkRange = 13;
const barkGain = (distance) => .69 * (1 - clamp(distance, 0, barkRange) / barkRange) ** 2;
const stereoPan = (pan) => clamp(Number.isFinite(pan) ? pan : 0, -.65, .65);

// The first displacement is low and rounded. Short droplets and filtered spray follow it.
function waterImpact(ctx) {
  const rate = ctx.sampleRate,
    duration = 0.5;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration), rate);
  const wave = buffer.getChannelData(0);
  const cutoff = 1 - Math.exp(-3000 / rate),
    lowCutoff = 1 - Math.exp(-900 / rate);
  const droplets = [
    [0.07, 198, 0.07],
    [0.14, 249, 0.045],
    [0.22, 287, 0.022],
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
      0.4 *
      Math.sin(2 * Math.PI * (91 * t + (38 * (1 - Math.exp(-12 * t))) / 12)) *
      Math.exp(-18 * t);
    sample += 0.44 * (noise - low) * Math.exp(-11 * t);
    for (const [at, pitch, level] of droplets) {
      const d = t - at;
      if (d >= 0)
        sample +=
          level *
          Math.sin(2 * Math.PI * (pitch * d + 210 * d * d)) *
          (1 - Math.exp(-240 * d)) *
          Math.exp(-30 * d);
    }
    wave[i] = sample * Math.min(1, t / 0.025) * Math.min(1, (duration - t) / 0.03);
  }
  return buffer;
}

const wadeProfiles = {
  enter: { duration: 0.36, decay: 12, pull: 0.73, gain: 0.26, seed: 19081 },
  step: { duration: 0.28, decay: 17, pull: 0.68, gain: 0.22, seed: 38053 },
  exit: { duration: 0.23, decay: 22, pull: 1, gain: 0.15, seed: 55331 },
};

// A submerged boot pushes a short, low wash. The second wash is water draining off it.
function wadeImpact(ctx, { duration, decay, pull, seed }) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration), rate);
  const samples = buffer.getChannelData(0);
  const lowPass = (frequency) => 1 - Math.exp((-2 * Math.PI * frequency) / rate);
  const washCutoff = lowPass(510),
    grainCutoff = lowPass(1120),
    bodyCutoff = lowPass(110),
    softCutoff = lowPass(920);
  let wash = 0,
    grain = 0,
    body = 0,
    softened = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    wash += (noise - wash) * washCutoff;
    grain += (wash - grain) * grainCutoff;
    body += (grain - body) * bodyCutoff;

    const push = (1 - Math.exp(-110 * t)) * Math.exp(-decay * t);
    const d = Math.max(0, t - 0.037);
    const drain = (1 - Math.exp(-76 * d)) * Math.exp(-21 * d);
    const dip = Math.sin(2 * Math.PI * (97 * t + (39 * (1 - Math.exp(-21 * t))) / 21));
    const sample =
      (1.7 * (grain - 0.7 * body) + 0.12 * dip) * push + pull * (wash - grain) * drain;
    softened += (sample - softened) * softCutoff;
    samples[i] = softened * Math.min(1, t / 0.012, Math.max(0, (duration - t) / 0.04));
  }
  return buffer;
}

function hearthBuffer(ctx) {
  const rate = ctx.sampleRate, seconds = 8;
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate);
  const wave = buffer.getChannelData(0);
  const lowCut = 1 - Math.exp(-2 * Math.PI * 180 / rate);
  const popCut = 1 - Math.exp(-2 * Math.PI * 1050 / rate);
  const pops = [[.47,.36], [1.31,.25], [1.54,.17], [2.44,.32], [3.27,.20], [4.60,.29],
    [5.10,.17], [5.94,.27], [6.74,.20], [7.14,.34]];
  let low = 0, soft = 0, seed = 613, pop = 0, envelope = 0;
  const decay = Math.exp(-31 / rate);
  for (let i = 0; i < wave.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += (noise - low) * lowCut;
    soft += (noise - soft) * popCut;
    if (pop < pops.length && t >= pops[pop][0]) envelope += pops[pop++][1];
    envelope *= decay;
    const edge = Math.min(1, t * 15, (seconds - t) * 15);
    wave[i] = edge * (low * .22 + (soft - low * .6) * envelope);
  }
  return buffer;
}

export class Soundscape {
  constructor({ preloadDialogue = true } = {}) {
    this.preloadDialogue = preloadDialogue;
    this.splashCount = 0;
    this.lastWadeAt = -Infinity;
    this.wadeCount = 0;
    this.combatBuffers = new Map();
    this.recordings = new Map();
    this.recordingQueue = [];
    this.recordingLoads = 0;
    this.recordedEffects = 0;
    this.synthesizedEffects = 0;
    this.footsteps = 0;
    this.gatherContacts = 0;
    this.craftContacts = 0;
    this.buildContacts = 0;
    this.oneShots = new Set();
    this.voiceBuffers = new Map();
    this.voiceLoads = new Map();
    this.voiceStarts = 0;
    this.localRecordings = new Map();
    this.localRustles = new Map();
    this.localCueTimes = new Map();
    this.localCues = 0;
    this.marketContacts = 0;
    this.localFootsteps = 0;
    this.localVoiceStarts = 0;
    let muted = false;
    try {
      muted = localStorage.getItem(storagePrefix + 'muted') === '1';
    } catch {}
    this.muted = muted || new URLSearchParams(location.search).get('mute') === '1';
  }
  start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);
      this.gain = ctx.createGain();
      this.gain.gain.value = 0.22;
      this.gain.connect(this.master);
      const filter = this.riverFilter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 750;
      filter.Q.value = 0.55;
      const shelf = ctx.createBiquadFilter();
      shelf.type = 'highshelf';
      shelf.frequency.value = 1350;
      shelf.gain.value = -6;
      this.waterGain = ctx.createGain();
      this.waterGain.gain.value = 0.41;
      this.waterGain.connect(shelf).connect(this.master);
      this.waterEffects = ctx.createGain();
      const splashFilter = ctx.createBiquadFilter();
      splashFilter.type = 'lowpass';
      splashFilter.frequency.value = 1650;
      splashFilter.Q.value = .55;
      this.waterEffects.connect(splashFilter).connect(this.waterGain);
      this.shore = ctx.createGain();
      this.shore.gain.value = 0;
      this.ambience = ctx.createGain();
      const riverLevel = ctx.createGain();
      riverLevel.gain.value = .76;
      this.shore.connect(this.ambience).connect(riverLevel).connect(filter).connect(this.waterGain);
      this.dialogue = ctx.createGain();
      this.dialogue.gain.value = 0.46;
      this.dialogue.connect(this.master);
      this.worldGain = ctx.createGain();
      this.worldGain.gain.value = .58;
      const softenWorld = this.softenWorld = ctx.createBiquadFilter();
      softenWorld.type = 'lowpass';
      softenWorld.frequency.value = 3800;
      softenWorld.Q.value = .42;
      this.exteriorLeak = ctx.createGain();
      this.worldGain.connect(softenWorld).connect(this.exteriorLeak).connect(this.master);
      this.interiorFoley = Object.fromEntries([
        ['wood', .018, .12, 1250],
        ['stone', .029, .20, 1950],
      ].map(([material, arrival, amount, cutoff]) => {
        const direct = ctx.createGain();
        const reflection = ctx.createDelay(.05);
        reflection.delayTime.value = arrival;
        const damp = ctx.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.value = cutoff;
        const level = ctx.createGain();
        level.gain.value = amount;
        direct.connect(this.gain);
        direct.connect(reflection).connect(damp).connect(level).connect(this.gain);
        return [material, direct];
      }));
      this.music = new ValeMusic(ctx, this.master);
      this.splashBuffer = waterImpact(ctx);
      this.wadeBuffers = new Map(
        Object.entries(wadeProfiles).map(([kind, profile]) => [
          kind,
          { gain: profile.gain, buffer: wadeImpact(ctx, profile) },
        ]),
      );
    }
    this.playing = true;
    this.updateFocusMix();
    this.sync();
  }
  resumeRiver() {
    if (!this.playing || this.muted || this.riverSource) return;
    if (!this.riverBuffer) {
      if (!this.riverLoad) {
        const url = new URL('audio/ferry-current.m4a', document.baseURI);
        this.riverLoad = fetch(url).then(response => {
          if (!response.ok) throw Error('River ambience unavailable');
          return response.arrayBuffer();
        }).then(bytes => this.ctx.decodeAudioData(bytes)).then(buffer => {
          this.riverBuffer = buffer;
          this.resumeRiver();
        }).catch(() => {}).finally(() => { this.riverLoad = null; });
      }
      return;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = this.riverBuffer;
    source.loop = true;
    // The source is rendered as a 24-second cycle. Exclude any AAC padding.
    source.loopEnd = Math.min(24, source.buffer.duration);
    source.connect(this.shore);
    this.riverStartedAt = this.ctx.currentTime;
    source.start(this.riverStartedAt, this.riverOffset ?? 0);
    this.riverSource = source;
  }
  pauseRiver() {
    const source = this.riverSource;
    if (!source) return;
    const elapsed = this.ctx.currentTime - this.riverStartedAt;
    this.riverOffset = ((this.riverOffset ?? 0) + elapsed) % source.loopEnd;
    source.stop();
    source.disconnect();
    this.riverSource = null;
  }
  setExteriorAcoustics(distance, sheltered, coastal = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (sheltered !== this.sheltered) {
      this.sheltered = sheltered;
      this.softenWorld.frequency.setTargetAtTime(sheltered ? 880 : 3800, now, .075);
      this.exteriorLeak.gain.setTargetAtTime(sheltered ? .19 : 1, now, .095);
      this.music.setShelter(sheltered);
      if (sheltered) this.stopWorldBark();
    }
    const proximity = Math.exp(-Math.max(0, distance) / 7);
    const shoreLevel = sheltered ? coastal ? .13 : .095 : coastal ? .05 + .62 * proximity : .06 + .94 * proximity;
    const cutoff = sheltered ? (coastal ? 420 : 520) : coastal ? 510 + 510 * shoreLevel : 700 + 950 * shoreLevel;
    if (Math.abs((this.shoreLevel ?? -1) - shoreLevel) >= .012) {
      this.shoreLevel = shoreLevel;
      this.shore.gain.setTargetAtTime(shoreLevel, now, .26);
    }
    if (Math.abs((this.riverCutoff ?? 0) - cutoff) >= 15) {
      this.riverCutoff = cutoff;
      this.riverFilter.frequency.setTargetAtTime(cutoff, now, .26);
    }
  }
  setHearth(position) {
    const { ctx } = this;
    if (!ctx) return;
    const level = position && this.playing && !this.muted
      ? .48 * (position.strength ?? 1) * Math.exp(-position.distance / 2.45) : 0;
    if (level > 0 && !this.hearth) {
      const source = ctx.createBufferSource();
      source.buffer = this.embers ??= hearthBuffer(ctx);
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const pan = ctx.createStereoPanner();
      source.connect(pan).connect(gain).connect(this.gain);
      source.start();
      this.hearth = { source, pan, gain, level: 0 };
    }
    const hearth = this.hearth;
    if (!hearth) return;
    if (level > 0) {
      clearTimeout(this.hearthFade);
      hearth.level = level;
      hearth.gain.gain.setTargetAtTime(level, ctx.currentTime, .10);
      hearth.pan.pan.setTargetAtTime(stereoPan(position.pan * 2.5), ctx.currentTime, .10);
    } else if (hearth.level > 0) {
      hearth.level = 0;
      hearth.gain.gain.setTargetAtTime(0, ctx.currentTime, .055);
      this.hearthFade = setTimeout(() => {
        if (this.hearth !== hearth || hearth.level > 0) return;
        hearth.source.stop();
        hearth.source.disconnect();
        hearth.pan.disconnect();
        hearth.gain.disconnect();
        this.hearth = null;
      }, 270);
    }
  }

  sync() {
    if (!this.ctx) return;
    clearTimeout(this.fadeTimer);
    const audible = this.playing && !this.muted;
    this.master.gain.setTargetAtTime(
      audible ? 0.84 : 0,
      this.ctx.currentTime,
      audible ? 0.075 : 0.022,
    );
    if (audible) {
      void this.ctx.resume().catch(() => {});
      this.resumeRiver();
      this.warmEffects(recordingPriority);
      if (this.preloadDialogue && !this.openingVoicesWarmed) {
        this.openingVoicesWarmed = true;
        for (const clip of Object.keys(voiceLines)) this.warmVoice(clip);
      }
      this.music.start();
    } else {
      this.music.stop();
      this.setHearth(null);
      this.stopWorldBark();
      for (const source of this.oneShots) source.stop(this.ctx.currentTime + 0.03);
      this.oneShots.clear();
      this.stopVoice();
      this.fadeTimer = setTimeout(() => {
        if (!this.playing || this.muted) this.pauseRiver();
      }, 120);
    }
  }
  pause() {
    this.playing = false;
    this.sync();
  }
  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(storagePrefix + 'muted', this.muted ? '1' : '0');
    } catch {}
    this.sync();
  }
  warmVoice(clip) {
    if (clip && this.ctx && this.playing && !this.muted) void this.loadVoice(clip).catch(() => {});
  }
  loadVoice(clip) {
    const cached = this.voiceBuffers.get(clip);
    if (cached) {
      this.voiceBuffers.delete(clip);
      this.voiceBuffers.set(clip, cached);
      return Promise.resolve(cached);
    }
    if (!this.voiceLoads.has(clip)) {
      const url = new URL(`audio/voices/${clip}.m4a`, document.baseURI);
      const pending = fetch(url).then((response) => {
        if (!response.ok) throw Error('Dialogue recording unavailable');
        return response.arrayBuffer();
      }).then((bytes) => this.ctx.decodeAudioData(bytes)).then((buffer) => {
        this.voiceBuffers.set(clip, buffer);
        if (this.voiceBuffers.size > voiceCacheLimit)
          this.voiceBuffers.delete(this.voiceBuffers.keys().next().value);
        return buffer;
      }).finally(() => this.voiceLoads.delete(clip));
      this.voiceLoads.set(clip, pending);
    }
    return this.voiceLoads.get(clip);
  }
  async speak(clip, speaker, text, deadline) {
    if (!this.ctx || !this.playing || this.muted) return false;
    if (this.voiceRequest?.clip === clip || this.voice?.clip === clip) return false;
    this.stopVoice();
    this.stopWorldBark();
    const request = { clip, speaker, text };
    this.voiceRequest = request;
    try {
      const buffer = await this.loadVoice(clip);
      if (this.voiceRequest !== request) return false;
      this.voiceRequest = null;
      if (performance.now() >= deadline) return false;
      const ctx = this.ctx, now = ctx.currentTime;
      const start = Math.max(now + 0.040, this.voiceReadyAt ?? 0);
      const source = ctx.createBufferSource(), envelope = ctx.createGain();
      source.buffer = buffer;
      envelope.gain.value = 0;
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(1, start + 0.034);
      source.connect(envelope).connect(this.dialogue);
      const voice = { ...request, source, envelope };
      source.onended = () => {
        source.disconnect();
        envelope.disconnect();
        if (this.voice !== voice) return;
        this.voice = null;
        this.updateFocusMix();
      };
      source.start(start);
      this.voice = voice;
      this.updateFocusMix();
      this.voiceStarts++;
      return true;
    } catch {
      if (this.voiceRequest === request) this.voiceRequest = null;
      return false;
    }
  }
  stopVoice() {
    this.voiceRequest = null;
    if (!this.voice) return;
    const { source, envelope } = this.voice;
    const now = this.ctx.currentTime;
    envelope.gain.cancelScheduledValues(now);
    envelope.gain.setTargetAtTime(0, now, 0.009);
    source.stop(now + 0.04);
    this.voiceReadyAt = now + 0.045;
    this.voice = null;
    this.updateFocusMix();
  }
  get speaking() { return !!this.voice; }
  get worldSpeaking() { return !!this.localVoice || !!this.localVoiceRequest; }
  get voiceState() {
    const { speaker = null, text = null, clip = null } = this.voice ?? {};
    return { starts: this.voiceStarts, active: this.speaking, speaker, text, clip };
  }
  get effectState() {
    return {
      recorded: this.recordedEffects, synthesized: this.synthesizedEffects, footsteps: this.footsteps,
      gatherContacts: this.gatherContacts, gatherMaterial: this.gatherMaterial ?? null,
      craftContacts: this.craftContacts, craftMaterial: this.craftMaterial ?? null,
      buildContacts: this.buildContacts, buildMaterial: this.buildMaterial ?? null,
      loot: this.lootContacts ?? 0, door: this.doorEffect ?? null, provision: this.provisionEffect ?? null,
      last: this.lastEffect ?? null, loaded: [...this.recordings.values()].filter(Boolean).length,
    };
  }
  warmCombat() {
    this.warmEffects(combatRecordings);
  }
  warmEffects(keys) {
    if (!this.ctx || this.muted || !this.playing) return;
    for (const key of keys) {
      if (!fieldSfx[key] || this.recordings.has(key)) continue;
      this.recordings.set(key, null);
      this.recordingQueue.push(key);
    }
    while (this.recordingLoads < 3 && this.recordingQueue.length) {
      const key = this.recordingQueue.shift();
      const url = new URL('audio/sfx/' + fieldSfx[key].file, document.baseURI);
      this.recordingLoads++;
      void fetch(url)
        .then((response) => {
          if (!response.ok) throw Error('Field recording unavailable');
          return response.arrayBuffer();
        })
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .then((buffer) => this.recordings.set(key, buffer))
        .catch(() => {})
        .finally(() => {
          this.recordingLoads--;
          this.warmEffects([]);
        });
    }
  }
  playSample(buffer, { gain = 1, pan = 0, rate = 1, delay = 0, bus = this.gain, spatial = false } = {}) {
    const ctx = this.ctx;
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    level.gain.value = gain;
    source.connect(level);
    const stereo = spatial || pan ? ctx.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value = stereoPan(pan);
      level.connect(stereo).connect(bus);
    } else level.connect(bus);
    this.oneShots.add(source);
    source.onended = () => {
      this.oneShots.delete(source);
      source.disconnect();
      level.disconnect();
      stereo?.disconnect();
    };
    source.start(ctx.currentTime + delay);
    return { source, level, stereo };
  }
  playRecording(key, options = {}) {
    const buffer = this.recordings.get(key);
    if (!buffer) {
      this.warmEffects([key]);
      return false;
    }
    const vary = key.startsWith('step-') || key.startsWith('pickup-');
    const rate = options.rate ?? (vary ? 0.94 + ((this.recordedEffects * 37) % 13) * 0.01 : 1);
    this.playSample(buffer, { ...options, rate, gain: fieldSfx[key].gain * (options.gain ?? 1) });
    this.recordedEffects++;
    this.lastEffect = key;
    return true;
  }
  resolveEncounter() {
    this.music?.resolveEncounter();
  }
  updateFocusMix() {
    if (!this.ctx) return;
    const focus = this.voice ? 'speech' : this.inEncounter ? 'combat' : 'exploration';
    if (focus === this.audioFocus) return;
    this.audioFocus = focus;
    const now = this.ctx.currentTime;
    const speech = focus === 'speech';
    const combat = focus === 'combat';
    const fade = speech ? .032 : .24;
    this.worldGain.gain.setTargetAtTime(speech ? .16 : combat ? .24 : .58, now, fade);
    this.ambience.gain.setTargetAtTime(speech ? .46 : combat ? .76 : 1, now, fade);
    this.gain.gain.setTargetAtTime(speech ? .16 : .22, now, fade);
    this.waterEffects.gain.setTargetAtTime(speech ? .60 : 1, now, fade);
    this.music.setFocus(focus);
  }
  updateLivingAudio(environment) {
    this.inEncounter = !!environment.encounter;
    this.updateFocusMix();
    this.music?.update({ ...environment, dialogue: !!this.voice });
  }
  get worldAudio() {
    return { ...this.music?.state, cues: this.localCues, barks: this.localVoiceStarts,
      sheltered: this.sheltered, shoreLevel: this.shoreLevel, riverCutoff: this.riverCutoff, footsteps: this.localFootsteps,
      marketContacts: this.marketContacts, focus: this.audioFocus, hearthLevel: this.hearth?.level ?? 0,
      hearthPlaying: !!this.hearth };
  }
  worldAudible(distance, range) {
    return this.ctx && this.playing && !this.muted && !this.sheltered && Number.isFinite(distance) && distance < range;
  }
  // Market and wildlife playback is independent of quest voice and player action QA counters.
  playWorldCue(kind, { distance = 0, pan = 0, gain = 1, delay = 0, range = 15, locate } = {}) {
    if (!this.worldAudible(distance, range) || gain <= 0) return false;
    const now = this.ctx.currentTime;
    const foley = Object.hasOwn(livingFoley, kind) ? livingFoley[kind] : null;
    const recording = Object.hasOwn(livingRecordings, kind) ? livingRecordings[kind] : null;
    const footstep = foley?.startsWith('step-');
    const cooldown = footstep ? .23 : foley ? .85 : 3;
    // Locomotion, trade and wildlife can share a scene without silencing one another.
    const lane = footstep ? 'footsteps' : foley ? 'contacts' : 'wildlife';
    if (now < Math.max(this.localCueTimes.get(lane) ?? 0, this.localCueTimes.get(kind) ?? 0)) return false;
    const play = (buffer) => {
      const position = locate?.() ?? { distance, pan };
      if (!buffer || !this.worldAudible(position.distance, range)) return false;
      this.playSample(buffer, {
        gain: clamp(gain, 0, 1) * (1 - clamp(position.distance, 0, 15) / 15) ** 2 * (foley ? .31 : .88),
        pan: Number.isFinite(position.pan) ? position.pan : 0,
        bus: this.worldGain,
        delay,
        rate: footstep ? .95 + (this.localCues * 7 % 11) * .01 : 1,
      });
      this.localCues++;
      if (footstep) this.localFootsteps++;
      if (kind === 'trade' || kind.startsWith('trade-')) this.marketContacts++;
      return true;
    };
    if (foley) {
      const buffer = this.recordings.get(foley);
      if (!buffer) {
        this.warmEffects([foley]);
        return false;
      }
      if (!play(buffer)) return false;
    } else if (recording) {
      if (!this.localRecordings.has(recording)) {
        const url = new URL(`audio/living/${recording}.m4a`, document.baseURI);
        this.localRecordings.set(recording, fetch(url)
          .then((response) => response.ok ? response.arrayBuffer() : null)
          .then((bytes) => bytes ? this.ctx.decodeAudioData(bytes) : null)
          .catch(() => null));
      }
      void this.localRecordings.get(recording).then((buffer) => {
        if (this.ctx.currentTime - now < .72) play(buffer);
      });
    } else {
      if (!this.localRustles.has(kind)) {
        const samples = livingRustle(kind, this.ctx.sampleRate);
        if (!samples) return false;
        const buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
        buffer.copyToChannel(samples, 0);
        this.localRustles.set(kind, buffer);
      }
      play(this.localRustles.get(kind));
    }
    this.localCueTimes.set(kind, now + cooldown);
    this.localCueTimes.set(lane, now + (footstep ? .23 : foley ? .18 : .9));
    return true;
  }
  stopWorldBark() {
    this.localVoiceRequest = null;
    if (!this.localVoice) return;
    const { source, level } = this.localVoice;
    const now = this.ctx.currentTime;
    level.gain.setTargetAtTime(0, now, .035);
    source.stop(now + .15);
    this.localVoice = null;
  }
  trackWorldBark(indoors = false) {
    if (indoors) {
      if (this.localVoice || this.localVoiceRequest) this.stopWorldBark();
      return;
    }
    const voice = this.localVoice;
    if (!voice || this.ctx.currentTime < voice.nextMix) return;
    const position = voice.locate();
    if (!this.worldAudible(position?.distance, barkRange)) {
      this.stopWorldBark();
      return;
    }
    const now = this.ctx.currentTime;
    voice.nextMix = now + .040;
    voice.level.gain.setTargetAtTime(barkGain(position.distance), now, .065);
    voice.stereo.pan.setTargetAtTime(stereoPan(position.pan), now, .065);
  }
  async worldBark(clip, locate, { prompted = false, exchange = false } = {}) {
    if (!this.worldAudible(locate()?.distance, barkRange) || typeof clip !== 'string' ||
        !/^[a-z0-9][a-z0-9-]{0,69}$/.test(clip) || this.voice || this.voiceRequest) return false;
    const now = this.ctx.currentTime;
    if (!prompted && (this.worldSpeaking || (!exchange && now < (this.nextWorldBark ?? 0)))) return false;
    if (prompted) this.stopWorldBark();
    const request = { clip };
    this.localVoiceRequest = request;
    this.nextWorldBark = now + 2.3;
    try {
      const buffer = await this.loadVoice(clip);
      if (this.localVoiceRequest !== request || this.ctx.currentTime - now > 1.5 ||
          this.voice || this.voiceRequest) return false;
      const position = locate();
      if (!this.worldAudible(position?.distance, barkRange)) return false;
      this.stopWorldBark();
      const selection = this.playSample(buffer, {
        bus: this.worldGain, pan: stereoPan(position.pan), spatial: true, gain: barkGain(position.distance),
      });
      this.localVoice = { ...selection, locate, nextMix: 0 };
      this.localVoiceStarts++;
      this.nextWorldBark = this.ctx.currentTime + Math.max(3.6, buffer.duration + 1.15);
      const voice = this.localVoice;
      selection.source.addEventListener('ended', () => {
        if (this.localVoice === voice) this.localVoice = null;
      }, { once: true });
      return true;
    } catch {
      return false;
    } finally {
      if (this.localVoiceRequest === request) this.localVoiceRequest = null;
    }
  }
  footfall(state, gait, wet, surfaceAt) {
    const planted = gait.footContact;
    if (!this.ctx || this.muted || !this.playing || wet || state.speed < 0.30 || planted == null) return;
    const material = surfaceAt(state);
    const key = 'step-' + material;
    const variation = [1, 0.94, 1.035, 0.977, 1.06][this.footsteps++ % 5];
    const sinceWater = this.ctx.currentTime - this.lastWadeAt;
    const shoreContact = 0.64 + 0.36 * clamp(sinceWater / .22, 0, 1);
    const options = {
      gain: clamp(state.speed / 4.55, 0.54, 1) * shoreContact, rate: variation, pan: planted ? -0.075 : 0.075,
      bus: state.room >= 0 ? this.interiorFoley[material] : this.gain,
    };
    if (this.playRecording(key, options)) return;
    let buffer = this.combatBuffers.get(key);
    if (!buffer) {
      const samples = renderFootfall(material, this.ctx.sampleRate);
      buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      this.combatBuffers.set(key, buffer);
    }
    this.playSample(buffer, { ...options, gain: options.gain * 0.54 });
    this.synthesizedEffects++;
    this.lastEffect = key;
  }
  splash(distance, pan) {
    if (!this.ctx || this.muted || !this.playing || distance >= 13) return;
    this.playSample(this.splashBuffer, {
      gain: 0.26 * (1 - distance / 13) ** 2,
      pan,
      bus: this.waterEffects,
    });
    this.splashCount++;
  }
  wade(kind, energy = 1, pan = 0) {
    if (!this.ctx || this.muted || !this.playing) return;
    const effect = this.wadeBuffers.get(kind);
    if (!effect || !Number.isFinite(energy)) return;
    const now = this.ctx.currentTime;
    const spacing = clamp((now - this.lastWadeAt) / .24, 0, 1);
    // A fast reversal at the waterline shares the previous boot wash.
    const separation = .38 + .62 * spacing;
    const force = clamp(energy, 0, 1);
    const variation = [0.97, 1.035, 0.945, 1.07][this.wadeCount % 4];
    this.playSample(effect.buffer, {
      gain: effect.gain * (0.46 + 0.54 * force) * separation,
      rate: variation * (1.02 - 0.07 * force),
      pan: clamp(pan, -.12, .12),
      bus: this.waterEffects,
    });
    this.lastWadeAt = now;
    this.wadeCount++;
  }
  combatEffect(kind, hit = true, critical = false, pan = 0, gain = 1) {
    if (!this.ctx || this.muted || !this.playing) return false;
    const recording = combatRecording(kind, hit, critical);
    const impactDelay = hit && spellImpactDelay[kind];
    if (impactDelay) {
      const launch = combatRecording(kind, false, false);
      if (this.recordings.get(launch) && this.recordings.get(recording)) {
        this.playRecording(launch, { pan, gain: gain * 0.52 });
        this.playRecording(recording, { pan, gain, delay: impactDelay });
        return true;
      }
    } else if (recording && this.playRecording(recording, { pan, gain })) return true;

    const { ctx } = this;
    const key = kind + (hit ? (critical ? ':critical' : ':hit') : ':miss');
    let buffer = this.combatBuffers.get(key);
    if (!buffer) {
      const samples = renderCombatEffect(kind, hit, critical, ctx.sampleRate);
      if (!samples) return false;
      buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      this.combatBuffers.set(key, buffer);
    }

    this.playSample(buffer, { pan, gain });
    this.synthesizedEffects++;
    this.lastEffect = recording ?? kind;
    return true;
  }
  materialContactBuffer(material) {
    const key = 'material-' + material;
    let buffer = this.combatBuffers.get(key);
    if (!buffer) {
      const samples = gatherContactSound(material, this.ctx.sampleRate);
      if (!samples) return null;
      buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      this.combatBuffers.set(key, buffer);
    }
    return buffer;
  }
  gatherContact(material, pan) {
    if (!this.ctx || this.muted || !this.playing) return false;
    const buffer = this.materialContactBuffer(material);
    if (!buffer) return false;
    const rate = [.97, 1.025, 1, .955][this.gatherContacts % 4];
    this.playSample(buffer, { pan, rate });
    this.gatherContacts++;
    this.gatherMaterial = material;
    return true;
  }
  doorTransition(room, entering) {
    if (!this.ctx || this.muted || !this.playing) return;
    const key = entering ? 'door-enter' : 'door-leave';
    const floor = room === 2 ? 'stone' : 'wood';
    const bus = this.interiorFoley[floor];
    const rate = [.92, 1.04, .97][room] ?? 1;
    const recorded = this.playRecording(key, { bus, rate, gain: entering ? .80 : .69 });
    if (!recorded) {
      const latch = this.materialContactBuffer('door-latch');
      const board = this.materialContactBuffer('door-board');
      this.playSample(latch, { gain: .41, rate, bus, delay: entering ? 0 : .12 });
      this.playSample(board, { gain: .56, rate, bus, delay: entering ? .055 : 0 });
      this.synthesizedEffects++;
      this.lastEffect = key;
    }
    this.doorEffect = { key, room, floor, recorded };
  }

  buildContact(material, pan) {
    if (!this.ctx || this.muted || !this.playing) return;
    const buffer = this.materialContactBuffer(material);
    if (!buffer) return;
    const rate = [1, .965, 1.035][this.buildContacts % 3];
    this.playSample(buffer, { gain: .62, pan, rate });
    this.buildContacts++;
    this.buildMaterial = material;
  }
  lootContact(pan) {
    if (!this.ctx || this.muted || !this.playing) return;
    const loot = this.materialContactBuffer('loot-satchel');
    this.playSample(loot, { gain: .65, pan });
    this.playSample(loot, { gain: .27, pan, rate: .83, delay: .09 });
    this.lootContacts = (this.lootContacts ?? 0) + 1;
  }

  provisionContact(item, floor) {
    if (!this.ctx || this.muted || !this.playing) return;
    const kind = { bread: 'bread-tear', 'roast-rabbit': 'roast-bite', dressing: 'cloth-wrap' }[item];
    const buffer = this.materialContactBuffer(kind);
    if (!buffer) return;
    const bus = this.interiorFoley?.[floor] ?? this.gain;
    this.playSample(buffer, { gain: .63, bus });
    this.playSample(buffer, { gain: .30, bus, rate: .86, delay: .12 });
    this.provisionEffect = kind;
  }

  craftContact(material, floor) {
    if (!this.ctx || this.muted || !this.playing) return false;
    const buffer = this.materialContactBuffer(material);
    if (!buffer) return false;
    this.playSample(buffer, { gain: .68, bus: this.interiorFoley?.[floor] ?? this.gain });
    this.craftContacts++;
    this.craftMaterial = material;
    return true;
  }
  cue(type, { pan = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted || !this.playing) return;
    if (type === 'tree-fall' || type === 'stump-pull') {
      const { ctx } = this;
      let buffer = this.combatBuffers.get(type);
      if (!buffer) {
        const samples = woodcutSound(type, ctx.sampleRate);
        buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        buffer.copyToChannel(samples, 0);
        this.combatBuffers.set(type, buffer);
      }
      this.playSample(buffer, { gain: type === 'tree-fall' ? 0.88 : 0.72, pan, delay });
      this.synthesizedEffects++;
      this.lastEffect = type;
      return;
    }
    if (type === 'warn') this.warmCombat();
    if (this.playRecording(sfxAliases[type] ?? type, { pan, delay })) return;
    const notes = {
      wood: [120, 81],
      rush: [390, 510],
      stone: [143, 98],
      copper: [274, 196],
      herb: [325, 442],
      charm: [294, 370, 440],
      craft: [195, 300, 415],
      build: [128, 190, 286],
      place: [141, 95, 186],
      store: [171, 134],
      rest: [206, 256, 309],
      fate: [146.83, 196, 293.66],
      bell: [196, 392, 492, 588, 820],
      hit: [124, 60],
      hurt: [86, 55],
      defeat: [310, 246, 390],
      roll: [117, 88],
      dash: [147, 98],
      dodge: [122, 96],
      disengage: [132, 106],
      stand: [120, 98],
      recover: [206, 256, 309],
      swing: [175, 112],
      warn: [113],
      ui: [205],
      dice: [165, 230, 124],
      pickpocket: [120, 169],
    }[type];
    if (!notes) return;
    this.synthesizedEffects++;
    this.lastEffect = sfxAliases[type] ?? type;
    const priority = type === 'ui' || type === 'fate' ? 0.35 : type === 'dice' || type === 'pickpocket' ? 0.55 : 1;
    const peak = priority * (type === 'charm' ? 0.22 : 0.46);
    notes.forEach((freq, i) => {
      const ctx = this.ctx,
        t = ctx.currentTime + delay + (type === 'bell' ? 0 : i * 0.045),
        duration = type === 'bell' ? 2.8 - i * 0.32 : 0.14 + i * 0.05;
      const osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.type = ['bell', 'craft', 'rush', 'herb', 'copper', 'rest', 'charm'].includes(type) ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      if (type !== 'bell') osc.frequency.exponentialRampToValueAtTime(freq * 0.66, t + duration);
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(peak / (i + 1), t + 0.009);
      env.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(env).connect(this.gain);
      this.oneShots.add(osc);
      osc.start(t);
      osc.stop(t + duration + 0.03);
      osc.onended = () => {
        this.oneShots.delete(osc);
        osc.disconnect();
        env.disconnect();
      };
    });
  }
}
