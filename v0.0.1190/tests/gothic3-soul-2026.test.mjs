import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { daylight, dressSurface, heroOcclude } from '../src/art.js';
import { HandheldTorch } from '../src/handheld-torch.js';
import { ValeMusic } from '../src/living-audio.js';
import { computeValeStanding, standingChanges, standingTier } from '../src/reputation.js';
import { makeTownDressing, makeTownSite } from '../src/town-scene.js';

test('handheld torch lights, trails opposite movement velocity, stows during two-handed work, and respects reduced motion', () => {
  const scene = new T.Scene();
  const hero = new T.Group();
  const hand = new T.Object3D();
  hand.name = 'Hand.L';
  hand.position.set(-0.32, 0.95, 0.14);
  hero.add(hand);
  scene.add(hero);

  const reduced = { matches: false };
  const torch = new HandheldTorch(scene, hero, reduced, false);
  assert.equal(torch.state.lit, false);
  assert.equal(torch.state.active, false);

  assert.equal(torch.toggle(), true);
  torch.frame(1.2, 0.1, { speed: 4.2, facing: 0, gatherTool: -1, roll: 0, health: 12 }, { playing: true, indoors: false, dusk: 0.75 });
  assert.equal(torch.state.lit, true);
  assert.equal(torch.state.active, true);
  assert.ok(torch.light.intensity > 1.5, 'lit torch emits warm practical point light');
  assert.ok(torch.flamePivot.rotation.x < -0.05, 'moving forward along +Z trails flame tip backward (-Z)');
  assert.ok(torch.sparks.some((s) => s.mesh.visible), 'active torch emits rising ember sparks');

  // Two-handed gathering stows the torch temporarily without forgetting lit state.
  torch.frame(1.4, 0.25, { speed: 0, facing: 0, gatherTool: 0, roll: 0, health: 12 }, { playing: true, indoors: false, dusk: 0.75 });
  assert.equal(torch.state.lit, true);
  assert.equal(torch.state.active, false);
  assert.equal(torch.holder.visible, false);

  // Reduced motion disables ember particles and stabilizes flame flicker.
  reduced.matches = true;
  torch.frame(1.6, 0.25, { speed: 3.5, facing: 0, gatherTool: -1, roll: 0, health: 12 }, { playing: true, indoors: false, dusk: 0.75 });
  assert.equal(torch.state.active, true);
  assert.ok(torch.sparks.every((s) => !s.mesh.visible));
  assert.equal(torch.flamePivot.rotation.x, 0);
});

test('settlement and regional standing reflects deeds, regional expeditions, and witness complaints', () => {
  const arrivalTown = {
    jobs: [
      { id: 'lost-dispatch', status: 'available' },
      { id: 'landing-marker', status: 'available' },
      { id: 'stalled-wagon', status: 'available' },
      { id: 'grain-road', status: 'waiting' },
    ],
    campaign: { seals: 0, allocation: '', sentinelReleased: false, witnesses: [] },
    fate: { concerns: [] },
  };
  const start = computeValeStanding(arrivalTown, { objective: 7, built: false, bell: 0 });
  assert.equal(start.westbank, 12);
  assert.equal(start.entries[0].tier, 'Wary Outsider');
  assert.equal(start.entries[1].unlocked, false);

  const helpedTown = {
    jobs: [
      { id: 'lost-dispatch', status: 'complete' },
      { id: 'landing-marker', status: 'complete' },
      { id: 'stalled-wagon', status: 'complete' },
      { id: 'grain-road', status: 'complete' },
      { id: 'carters-drill', status: 'complete' },
      { id: 'alder', status: 'complete' },
    ],
    campaign: {
      seals: 5,
      allocation: 'rotation',
      ending: 'still-water',
      sentinelReleased: true,
      witnesses: [
        'Alder Basin · 85% standing',
        'Rimeward Heights · 75% standing',
        'Saltward Expanse · 85% standing',
      ],
    },
    fate: { concerns: [] },
  };
  const trusted = computeValeStanding(helpedTown, { objective: 20, built: true, bell: 1 });
  assert.equal(trusted.westbank, 100);
  assert.equal(trusted.entries[0].tier, 'Sworn Witness');
  assert.ok(trusted.entries.every((e) => e.unlocked && e.score >= 85));

  const deltas = standingChanges(start, trusted);
  assert.ok(deltas.some((d) => d.id === 'westbank' && d.delta > 50));

  const complaintTown = {
    ...helpedTown,
    jobs: [...helpedTown.jobs, { id: 'westbank-justice', status: 'active', detail: 'Compensate household with two stone.' }],
  };
  const underComplaint = computeValeStanding(complaintTown, { objective: 20, built: true, bell: 1 });
  assert.equal(underComplaint.underComplaint, true);
  assert.equal(underComplaint.entries[0].tier, 'Under Complaint');
  assert.equal(standingTier(80, { lifeTaken: true }), 'Blood on the Record');
});

test('camera-to-hero Bayer cutaway shader and drifting sky-dome cloud uniforms compile cleanly', () => {
  const leafMat = dressSurface(new T.MeshStandardMaterial({ name: 'Vale_LeafOak' }), false, true);
  assert.equal(leafMat.customProgramCacheKey(), 'vale-plain-cut');
  const mockShader = {
    uniforms: {},
    vertexShader: 'void main() {\n#include <begin_vertex>\n}',
    fragmentShader: 'void main() {\n#include <clipping_planes_fragment>\n#include <color_fragment>\n}',
  };
  leafMat.onBeforeCompile(mockShader);
  assert.equal(mockShader.uniforms.heroOcclude, heroOcclude);
  assert.match(mockShader.fragmentShader, /heroOcclude/);
  assert.match(mockShader.fragmentShader, /bayer/);

  const scene = new T.Scene();
  scene.background = new T.Color('#8bb2c4');
  scene.fog = new T.Fog('#b8ced4', 0, 126);
  const atmos = daylight(scene, { toneMapping: 0, toneMappingExposure: 1 });
  atmos.setTime(42.5);
  assert.equal(atmos.skyDome.material.uniforms.time.value, 42.5);
  assert.match(atmos.skyDome.material.fragmentShader, /skyNoise/);
  assert.match(atmos.skyDome.material.fragmentShader, /horizonBand/);
});

test('diegetic Gothic 3 town workstations expose whetstone stand and suspended street cauldron', () => {
  const wagonSite = makeTownSite(11);
  const yardTools = wagonSite.batches[3];
  assert.equal(yardTools.visible, false, 'whetstone stand waits until the stalled wagon is freed');
  wagonSite.update({ jobs: [{ id: 'stalled-wagon', status: 'complete' }] });
  assert.equal(yardTools.visible, true, 'freeing the wagon deploys the carters’ sandstone whetstone stand');

  const hearth = makeTownDressing('camp-hearth');
  let meshCount = 0;
  hearth.traverse((o) => { if (o.isMesh) meshCount++; });
  assert.ok(meshCount >= 18, 'camp-hearth includes stone ring, tripod iron legs, and suspended street cauldron');
});

test('chamber-folk ValeMusic schedules cello, lute, and flute voices cleanly across solar and combat modes', () => {
  const created = [];
  const param = () => ({
    value: 1,
    setValueAtTime(v) { this.value = v; },
    setTargetAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
  });
  const node = () => ({
    gain: param(),
    frequency: param(),
    Q: param(),
    connect(dest) { return dest; },
    disconnect() {},
  });
  const ctx = {
    currentTime: 10,
    createGain: node,
    createBiquadFilter: node,
    createPeriodicWave: () => ({}),
    createMediaElementSource: node,
    createOscillator() {
      const osc = {
        ...node(),
        type: 'sine',
        setPeriodicWave(w) { this.wave = w; },
        start(t) { this.started = t; created.push(this); },
        stop(t) { this.stopped = t; },
      };
      return osc;
    },
  };
  const savedAudio = globalThis.Audio;
  const savedDoc = globalThis.document;
  globalThis.Audio = class { play() { return Promise.resolve(); } pause() {} };
  globalThis.document = { baseURI: 'http://127.0.0.1:4173/' };
  try {
    const music = new ValeMusic(ctx, node());
    music.start();
    music.update({ hour: 9.5, activity: 0.4, encounter: false, indoors: false });
    assert.equal(music.state.mode, 'day');
    assert.ok(music.state.notes >= 8, 'day phrase schedules cello root+fifth, lute arpeggio, and flute melody');
    ctx.currentTime += 5;
    music.update({ hour: 9.5, activity: 0.4, encounter: true, indoors: false });
    assert.equal(music.state.mode, 'combat');
    music.stop();
    assert.equal(music.state.playing, false);
  } finally {
    globalThis.Audio = savedAudio;
    globalThis.document = savedDoc;
  }
});
