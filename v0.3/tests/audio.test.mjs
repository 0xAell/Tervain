import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { fieldSfx } from '../src/sfx-manifest.js';
import { residentReactionVoice, residentVoice, travelerChoiceVoice, voiceCatalog } from '../src/voice-lines.js';
import { residents } from '../src/resident-writing.js';

test('the interactive cast has distinct speech for reactive lines and spoken player choices', () => {
  const spokenChoices = [
    'advice', 'history', 'backstory', 'check', 'persuade', 'deceive', 'flirt',
    'company', 'return-property', 'apologize', 'charm',
  ];
  for (const [site, writing] of Object.entries(residents)) {
    for (const [id, caption] of Object.entries(writing.violence)) {
      const reaction = residentReactionVoice(site, id);
      assert.match(reaction?.clip, new RegExp('-reaction-' + id + '$'));
      const spoken = Array.from(caption.matchAll(/“([^”]+)”/g), ([, line]) => line);
      assert.equal(reaction.text, spoken.length ? spoken.join(' ') : caption);
    }
    assert.notEqual(residentReactionVoice(site, 'assault-witnessed').clip, residentVoice(site, 'assault-witnessed').clip);
    for (const id of spokenChoices) {
      const choice = travelerChoiceVoice(site, id);
      assert.equal(choice?.speaker, 'Traveler');
      assert.ok(choice.text.trim());
    }
    assert.match(travelerChoiceVoice(site, 'advice', { crossingOpen: true }).clip, /-advice-after$/);
    assert.match(travelerChoiceVoice(site, 'return-property', { threatened: true }).clip, /-return-property-under-threat$/);
    for (const id of ['back', 'leave', 'steal', 'grapple', 'fight']) {
      assert.equal(travelerChoiceVoice(site, id), undefined);
    }
  }
});

test('each authored voice and effect ships as local audio with matching provenance', async () => {
  const root = new URL('../public/audio/', import.meta.url);
  const ledger = JSON.parse(await readFile(new URL('reed-crossing-provenance.json', root), 'utf8'));
  const ambient = JSON.parse(await readFile(new URL('living-voices.json', root), 'utf8')).recordings;
  const wildlife = JSON.parse(await readFile(new URL('living/provenance.json', root), 'utf8')).recordings;
  const expected = [
    ...voiceCatalog.map(({ clip, text }) => [`voices/${clip}.m4a`, text, 'dialogue']),
    ...Object.values(fieldSfx).map(({ file, prompt }) => [`sfx/${file}`, prompt, 'effect']),
  ];
  const authored = new Map(expected.map(([file, line, kind]) => [file, { line, kind }]));
  assert.equal(authored.size, expected.length, 'Audio IDs must be unique');
  assert.deepEqual(ledger.recordings.map(({ file }) => file).sort(), [...authored.keys()].sort());
  const supplied = (await Promise.all(['sfx', 'voices'].map(async (directory) =>
    (await readdir(new URL(directory + '/', root))).map((name) => directory + '/' + name)))).flat().sort();
  assert.deepEqual(supplied, [...authored.keys(), ...ambient.map(({ file }) => file)].sort());

  for (const recording of ledger.recordings) {
    const { file, kind, text, prompt, durationSeconds, releaseSha256, sourceSha256 } = recording;
    assert.deepEqual({ line: text ?? prompt, kind }, authored.get(file), file);
    assert.match(sourceSha256, /^[a-f0-9]{64}$/);
    assert.ok(durationSeconds > 0.08 && durationSeconds < (kind === 'effect' ? 3 : 16), file);
    const bytes = await readFile(new URL(file, root));
    assert.equal(bytes.toString('ascii', 4, 8), 'ftyp', file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), releaseSha256, file);
  }
  assert.deepEqual((await readdir(new URL('living/', root))).filter(file => file.endsWith('.m4a')).sort(),
    wildlife.map(({ file }) => file).sort());
  assert.ok(ambient.length >= 19);
  assert.equal(new Set(ambient.map(({ clip }) => clip)).size, ambient.length);
  for (const recording of ambient) {
    assert.equal(recording.file, `voices/${recording.clip}.m4a`);
    assert.ok(recording.text.trim() && recording.durationSeconds > 0.2 && recording.durationSeconds < 10);
  }
  for (const [entries, prefix] of [[ambient, ''], [wildlife, 'living/']]) {
    for (const { file, releaseSha256, sourceSha256 } of entries) {
      assert.match(sourceSha256, /^[a-f0-9]{64}$/);
      const bytes = await readFile(new URL(prefix + file, root));
      assert.equal(bytes.toString('ascii', 4, 8), 'ftyp', file);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), releaseSha256, file);
    }
  }
});

test('spoken dialogue ducks the score while combat and victory schedule separate cues', async () => {
  const { ValeMusic } = await import('../src/living-audio.js');
  const levels = [];
  const notes = [];
  const gain = { setTargetAtTime: level => levels.push(level) };
  const music = Object.assign(Object.create(ValeMusic.prototype), {
    playing: true,
    mode: 'dawn',
    sources: new Map(),
    ctx: { currentTime: 8 },
    next: 12,
    score: { gain },
    beds: [{ level: { gain } }, { level: { gain } }],
    note: (...note) => notes.push(note),
  });

  music.update({ hour: 8 });
  music.update({ hour: 8, dialogue: true });
  assert.ok(levels[3] < levels[0]);
  assert.equal(notes.length, 0);

  const stopped = [];
  music.sources.set({ stop: at => stopped.push(at) }, { at: 10, end: 11 });
  music.update({ hour: 22, encounter: true });
  music.update({ hour: 22, encounter: true, dialogue: true });
  assert.deepEqual(stopped, [8]);
  assert.equal(levels.at(-2), 0, 'combat keeps the daytime nature bed silent at night');
  assert.ok(levels.at(-1) > 0);
  assert.ok(music.next < 8.6, 'the fight score replaces the queued exploration bar');

  assert.equal(notes.length, 2);
  assert.ok(notes.every(([, start]) => start < 8.2));

  music.resolveEncounter();
  assert.equal(notes.length, 6);
  const cadence = notes.slice(2);
  assert.ok(cadence.every(([pitch, start], i) => i === 0 ||
    (pitch > cadence[i - 1][0] && start > cadence[i - 1][1])));
  music.playing = false;
  music.resolveEncounter();
  assert.equal(notes.length, 6);
});

test('resuming an ongoing fight continues its score without another entrance cue', async () => {
  const { ValeMusic } = await import('../src/living-audio.js');
  const notes = [];
  const stopped = [];
  const gain = { setTargetAtTime() {} };
  const bed = { level: { gain }, media: { play: async () => {}, pause() {} } };
  const music = Object.assign(Object.create(ValeMusic.prototype), {
    playing: true, mode: 'combat', phase: 'combat', phraseBar: 1,
    ctx: { currentTime: 8 }, score: { gain }, beds: [bed, bed],
    sources: new Map([[{ stop: at => stopped.push(at) }, { at: 8.05, end: 9 }]]),
    note: (...note) => notes.push(note),
  });

  music.stop();
  assert.deepEqual(stopped, [8]);
  music.start();
  music.update({ hour: 22, encounter: true });
  assert.equal(music.phase, 'combat');
  assert.equal(music.phraseBar, 2);
  assert.equal(notes.length, 6, 'one regular combat bar with no additional entrance notes');
  assert.equal(notes[0][1], 8.065);
});

test('village footsteps vary their recordings and keep their place in the stereo field', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const hits = [];
  const earth = {}, wood = {};
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 1 }, playing: true, muted: false, localCues: 0, localFootsteps: 0,
    localCueTimes: new Map(), recordings: new Map([['step-earth', earth], ['step-wood', wood]]),
    playSample: (buffer, options) => hits.push({ buffer, ...options }),
  });
  assert.equal(audio.playWorldCue('step-earth', { distance: 3, pan: -.3 }), true);
  assert.equal(audio.playWorldCue('step-wood', { distance: 3, pan: .3 }), false);
  audio.ctx.currentTime += .3;
  assert.equal(audio.playWorldCue('step-wood', { distance: 3, pan: .3 }), true);
  assert.deepEqual(hits.map(hit => hit.buffer), [earth, wood]);
  assert.deepEqual(hits.map(hit => hit.pan), [-.3, .3]);
  assert.equal(audio.worldAudio.footsteps, 2);
  assert.notEqual(hits[0].rate, hits[1].rate);
});

test('foreground speech ducks existing ambience and returns to combat before exploration', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const changes = [];
  const gain = bus => ({ gain: { setTargetAtTime: (level, time, ramp) => changes.push([bus, level, time, ramp]) } });
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 10 }, worldGain: gain('world'), ambience: gain('river'),
    gain: gain('effects'), waterEffects: gain('splash'),
    music: { setFocus: focus => changes.push(['nature', focus]), update() {} },
  });
  audio.updateLivingAudio({ encounter: true });
  audio.voice = {};
  audio.updateFocusMix();
  audio.updateFocusMix();
  audio.voice = null;
  audio.updateFocusMix();
  audio.updateLivingAudio({ encounter: false });
  assert.deepEqual(changes.filter(([bus]) => bus === 'nature').map(([, focus]) => focus),
    ['combat', 'speech', 'combat', 'exploration']);
  assert.deepEqual(changes.filter(([bus]) => bus === 'world').map(([, level]) => level), [.24, .16, .24, .58]);
  assert.deepEqual(changes.filter(([bus]) => bus === 'river').map(([, level]) => level), [.76, .46, .76, 1]);
  assert.deepEqual(changes.filter(([bus]) => bus === 'effects').map(([, level]) => level), [.22, .16, .22, .22]);
  const splash = changes.filter(([bus]) => bus === 'splash');
  assert.deepEqual(splash.map(([, level]) => level), [1, .60, 1, 1]);
  assert.ok(splash[1][3] < splash[2][3], 'speech takes priority quickly and releases gently');
});

test('quarry and herb trades use distinct contact foley on the world bus', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const hits = [];
  const stone = {}, herbs = {}, worldGain = {};
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 1 }, playing: true, muted: false, localCues: 0, worldGain,
    localCueTimes: new Map(), recordings: new Map([['pickup-stone', stone], ['pickup-reed', herbs]]),
    playSample: (buffer, options) => hits.push({ buffer, ...options }),
  });
  assert.ok(audio.playWorldCue('trade-stone', { distance: 2, delay: .62 }));
  audio.ctx.currentTime += 1;
  assert.ok(audio.playWorldCue('trade-herbs', { distance: 2 }));
  assert.deepEqual(hits.map(hit => [hit.buffer, hit.bus, hit.delay]), [[stone, worldGain, .62], [herbs, worldGain, 0]]);
});

test('footstep cues follow authored plants through midpoint, wrap and idle', async () => {
  const { sampleFootContact } = await import('../src/models.js');
  const gait = { action: { time: .43, getClip: () => ({ duration: 1 }) } };
  sampleFootContact(gait, true);
  assert.equal(gait.footContact, null);
  gait.action.time = .51;
  sampleFootContact(gait, true);
  assert.equal(gait.footContact, 1);
  sampleFootContact(gait, true);
  assert.equal(gait.footContact, null);
  gait.action.time = .01;
  sampleFootContact(gait, true);
  assert.equal(gait.footContact, 0);
  sampleFootContact(gait, false);
  assert.equal(gait.footContact, null);
  sampleFootContact(gait, true);
  assert.equal(gait.footContact, null);
});

test('wading steps put the ripple on the planted boot and leave idle water quiet', async () => {
  const { Group, Scene } = await import('three');
  const { Wading, wadingUniforms } = await import('../src/wading.js');
  const hero = new Group();
  for (const [side, x] of [['L', -.16], ['R', .16]]) {
    const foot = new Group();
    foot.name = 'Foot' + side;
    foot.position.x = x;
    hero.add(foot);
  }
  const uniforms = wadingUniforms();
  const wading = new Wading(new Scene(), { WaterDepth: () => .3, RiverCenter: z => z / 2 }, hero,
    { material: { uniforms } }, { matches: true });
  const state = { x: 0, z: 0, speed: 2, facing: 0, waterDepth: .3 };
  assert.equal(wading.frame(state, 1 / 60, true)?.kind, 'enter');
  const gait = { animate() {}, plantedFoot: 1, footContact: null };
  assert.equal(wading.frame({ ...state, z: .45 }, 1 / 60, true, gait), null);
  gait.footContact = 1;
  const left = wading.frame({ ...state, z: .48 }, 1 / 60, true, gait);
  assert.equal(left.kind, 'step');
  assert.equal(left.x, -.16);
  gait.plantedFoot = gait.footContact = 0;
  assert.equal(wading.frame({ ...state, z: .51 }, 1 / 60, true, gait).x, .16);
  assert.equal(wading.frame({ ...state, z: .51, speed: 0 }, 1 / 60, true, gait), null);
  assert.equal(wading.snapshot.steps, 2);
  const initial = uniforms.wadeRipples.value[2].clone();
  for (let frame = 0; frame < 25; frame++)
    assert.equal(wading.frame({ ...state, z: .51, speed: 0 }, 1 / 60, true, gait), null);
  const ripple = uniforms.wadeRipples.value[2];
  assert.ok(ripple.x > initial.x && ripple.y > initial.y);
  assert.ok(Math.abs((ripple.x - initial.x) / (ripple.y - initial.y) - .5) < .001);
  assert.ok(uniforms.wader.value.z < 0 && uniforms.wader.value.w < 0, 'the wake trails downstream at rest');
});

test('gathering contact has distinct short, bounded sounds without a hard edge', async () => {
  const { gatherContactSound } = await import('../src/woodcut-effects.js');
  const profiles = ['pine', 'timber', 'stone', 'copper', 'rush', 'nettle', 'herb-crush', 'cloth-wrap', 'reed-twist', 'rope-pull'];
  const fingerprints = new Set();
  for (const material of profiles) {
    const contact = gatherContactSound(material, 48000);
    assert.equal(contact.length, 8640);
    assert.equal(Math.abs(contact[0]), 0);
    assert.ok(Math.abs(contact.at(-1)) < .001);
    const peak = Math.max(...contact.map(Math.abs));
    assert.ok(peak > .04 && peak < .6, material);
    fingerprints.add(createHash('sha256').update(Buffer.from(contact.buffer)).digest('hex'));
  }
  assert.equal(fingerprints.size, profiles.length);
  assert.equal(gatherContactSound('unknown', 48000), null);
});

test('voice cache shares in-flight recording loads and evicts the oldest unused take', async (t) => {
  const { Soundscape } = await import('../src/sound.js');
  const calls = [];
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    voiceLoads: new Map(), voiceBuffers: new Map(),
    ctx: { decodeAudioData: async bytes => ({ bytes }) },
    playing: true, muted: true,
  });
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url.pathname);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  });
  const previousDocument = globalThis.document;
  globalThis.document = { baseURI: 'https://example.test/tervain/' };
  t.after(() => { globalThis.document = previousDocument; });
  audio.warmVoice('silent');
  assert.deepEqual(calls, []);
  audio.muted = false;
  audio.warmVoice('mara');
  const first = audio.loadVoice('mara');
  assert.equal(first, audio.loadVoice('mara'));
  assert.equal(calls.length, 1);
  await first;
  for (let i = 0; i < 23; i++) await audio.loadVoice('take-' + i);
  assert.equal(audio.voiceBuffers.size, 24);
  await audio.loadVoice('mara');
  await audio.loadVoice('new');
  assert.ok(audio.voiceBuffers.has('mara'));
  assert.ok(!audio.voiceBuffers.has('take-0'));
  assert.equal(audio.voiceLoads.size, 0);
});

test('a nearby line follows its speaker as the listener moves and stops out of range', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const ramps = [];
  let position = { distance: 2, pan: 0 };
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 1 }, playing: true, muted: false, localVoiceStarts: 0,
    loadVoice: async () => ({ duration: 4 }),
    playSample(_buffer, options) {
      assert.equal(options.spatial, true);
      assert.equal(options.pan, 0);
      return {
        source: { addEventListener() {}, stop: () => ramps.push('stop') },
        level: { gain: { setTargetAtTime: gain => ramps.push(gain) } },
        stereo: { pan: { setTargetAtTime: pan => ramps.push(pan) } },
      };
    },
  });
  assert.ok(await audio.worldBark('mara', () => position));
  position = { distance: 6, pan: -.45 };
  audio.trackWorldBark();
  assert.ok(ramps[0] > 0 && ramps[0] < .69);
  assert.equal(ramps[1], -.45);
  audio.ctx.currentTime += .1;
  position = { distance: 14, pan: -.6 };
  audio.trackWorldBark();
  assert.deepEqual(ramps.slice(-2), [0, 'stop']);
  assert.equal(audio.localVoice, null);
});

test('quick shoreline contacts blend and leave room for the first dry footfall', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const hits = [];
  const water = {};
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 1 }, playing: true, muted: false, wadeCount: 0, footsteps: 0,
    lastWadeAt: -Infinity,
    wadeBuffers: new Map(['enter', 'exit'].map(kind => [kind, { gain: .2, buffer: water }])),
    playSample: (buffer, options) => hits.push({ buffer, ...options }),
    playRecording: (_key, options) => { hits.push(options); return true; },
  });
  const dryStep = () => audio.footfall({ speed: 4.55, room: -1 }, { footContact: 0 }, false, () => 'earth');
  audio.wade('enter');
  audio.ctx.currentTime = 1.06;
  audio.wade('exit');
  audio.ctx.currentTime = 1.10;
  dryStep();
  audio.ctx.currentTime = 1.5;
  dryStep();
  audio.wade('enter');
  assert.ok(hits[1].gain < hits[0].gain * .6);
  assert.ok(hits[2].gain < hits[3].gain * .8);
  assert.equal(hits[3].gain, 1);
  assert.equal(hits[4].gain, hits[0].gain);
});

test('river ambience loses brightness with distance while splash effects keep their own mix', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const ramp = (values) => ({ setTargetAtTime: (value, time, fade) => values.push([value, time, fade]) });
  const levels = [], cutoffs = [], splashes = [];
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 10 },
    shore: { gain: ramp(levels) }, riverFilter: { frequency: ramp(cutoffs) },
    waterEffects: { gain: ramp(splashes) }, softenWorld: { frequency: ramp([]) },
    exteriorLeak: { gain: ramp([]) }, music: { setShelter() {} }, stopWorldBark() {},
  });
  audio.setExteriorAcoustics(18, false);
  audio.setExteriorAcoustics(0, false);
  audio.setExteriorAcoustics(0, false);
  audio.setExteriorAcoustics(0, true);
  assert.ok(levels[0][0] < levels[1][0]);
  assert.ok(cutoffs[0][0] < cutoffs[1][0]);
  assert.deepEqual(cutoffs.slice(1), [[1650, 10, .26], [520, 10, .26]]);
  assert.deepEqual(splashes, []);
});

test('river ambience uses one sample-aligned loop and resumes its place after muting', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const starts = [];
  let stops = 0;
  const ctx = {
    currentTime: 10,
    createBufferSource: () => ({
      connect() {},
      start: (time, offset) => starts.push([time, offset]),
      stop: () => { stops++; },
      disconnect() {},
    }),
  };
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx, riverBuffer: { duration: 24.04 }, playing: true, muted: true,
  });
  audio.resumeRiver();
  assert.equal(starts.length, 0);
  audio.muted = false;
  audio.resumeRiver();
  audio.resumeRiver();
  assert.deepEqual(starts, [[10, 0]]);
  assert.equal(audio.riverSource.loop, true);
  assert.equal(audio.riverSource.loopEnd, 24);
  ctx.currentTime = 37;
  audio.pauseRiver();
  audio.pauseRiver();
  assert.equal(stops, 1);
  ctx.currentTime = 40;
  audio.resumeRiver();
  assert.deepEqual(starts, [[10, 0], [40, 3]]);
});

test('outdoor footsteps do not swallow market and wildlife cues, and shelter gates new cues', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const hits = [];
  const foot = {}, trade = {}, frog = {};
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 1 }, playing: true, muted: false, localCues: 0, localFootsteps: 0,
    localCueTimes: new Map(), recordings: new Map([['step-earth', foot], ['store', trade]]),
    localRecordings: new Map([['frog', Promise.resolve(frog)]]),
    playSample: (buffer, options) => hits.push({ buffer, ...options }),
  });
  assert.equal(audio.playWorldCue('step-earth', { distance: 3, pan: -.3 }), true);
  assert.equal(audio.playWorldCue('trade', { distance: 4, pan: .1, delay: .62 }), true);
  assert.equal(audio.playWorldCue('frog', { distance: 2, pan: .5 }), true);
  await Promise.resolve();
  assert.deepEqual(hits.map(hit => hit.buffer), [foot, trade, frog]);
  assert.equal(hits[1].delay, .62);
  audio.ctx.currentTime += .24;
  assert.equal(audio.playWorldCue('step-earth', { distance: 3 }), true);
  assert.equal(audio.playWorldCue('frog', { distance: 2 }), false);
  audio.ctx.currentTime += 4;
  audio.sheltered = true;
  assert.equal(audio.playWorldCue('trade', { distance: 2 }), false);
  assert.equal(audio.playWorldCue('step-earth', { distance: 2 }), false);
  assert.equal(hits.length, 4);
});

test('a delayed wildlife recording uses the current listener position and drops out of range calls', async () => {
  const { Soundscape } = await import('../src/sound.js');
  const hits = [];
  const frog = {};
  const audio = Object.assign(Object.create(Soundscape.prototype), {
    ctx: { currentTime: 1 }, playing: true, muted: false, localCues: 0,
    localCueTimes: new Map(), localRecordings: new Map([['frog', Promise.resolve(frog)]]),
    playSample: (buffer, options) => hits.push({ buffer, ...options }),
  });
  let listener = { distance: 2, pan: -.5 };
  const call = () => audio.playWorldCue('frog', { ...listener, range: 10, locate: () => listener });
  assert.equal(call(), true);
  listener = { distance: 8, pan: .75 };
  await Promise.resolve();
  assert.equal(hits.length, 1);
  assert.equal(hits[0].pan, .75);
  assert.ok(hits[0].gain < .25);
  audio.ctx.currentTime = 5;
  assert.equal(call(), true);
  listener = { distance: 11, pan: .9 };
  await Promise.resolve();
  assert.equal(hits.length, 1);
});
