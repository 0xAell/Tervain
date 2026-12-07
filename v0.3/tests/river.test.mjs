import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { RiverLife } from '../src/river-life.js';
import { riverTrout } from '../src/river-models.js';
import { Wading, wadingUniforms } from '../src/wading.js';

test('a breaching trout lands where its rings and spray begin', () => {
  const media = { matches: false };
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => media;
  try {
    const core = {
      RiverCenter: (z) => 1.5 + Math.sin(z * 0.13),
      Bank(x, z) {
        return Math.abs(x - this.RiverCenter(z)) - 2.5;
      },
      Height: () => 0.1,
      Dressing: (_seed, count) => new Float32Array(count).fill(0.4),
    };
    const models = { make: () => riverTrout() };
    const water = {
      material: {
        uniforms: { swimmer: { value: new T.Vector4() }, splash: { value: new T.Vector4() } },
      },
    };
    const scene = new T.Scene(),
      river = new RiverLife(scene, core, models, water);
    let landings = 0,
      sprayFrames = 0,
      peak = -Infinity;
    for (let frame = 0; frame < 14 * 60; frame++) {
      if (river.frame(frame / 60, 1 / 60, 700)) landings++;
      const { x, y, z } = river.trout.position,
        wake = water.material.uniforms.swimmer.value;
      assert.ok(core.Bank(x, z) < 0);
      assert.ok(Math.hypot(wake.x - x, wake.y - z) < 0.001);
      peak = Math.max(peak, y);
      if (river.drops.visible) {
        if (!sprayFrames) {
          const hit = water.material.uniforms.splash.value;
          assert.ok(Math.hypot(hit.x - x, hit.y - z) < 0.04 && hit.z < 0.02);
        }
        sprayFrames++;
      }
    }
    assert.ok(peak > 0.25 && sprayFrames > 0 && sprayFrames < 50);
    assert.equal(landings, 1);
    media.matches = true;
    for (let frame = 0; frame < 14 * 60; frame++) {
      river.frame(frame / 60, 1 / 60, 700);
      assert.ok(river.trout.position.y < 0);
      assert.equal(river.drops.visible, false);
    }
  } finally {
    if (original) globalThis.matchMedia = original;
    else delete globalThis.matchMedia;
  }
});

test('a wading reversal steers the wake without shortening its axis', () => {
  const uniforms = wadingUniforms();
  const water = { material: { uniforms } };
  const core = { WaterDepth: () => .3, RiverCenter: () => 0 };
  const wading = new Wading(new T.Scene(), core, new T.Group(), water, { matches: false });
  const state = { x: 0, z: 0, speed: 1, waterDepth: .3, facing: Math.PI };
  wading.reset(state);
  for (let i = 0; i < 30; i++) {
    state.z -= 1 / 60;
    wading.frame(state, 1 / 60, true);
  }
  assert.ok(uniforms.wader.value.w < -.99);
  for (let i = 0; i < 30; i++) {
    state.z += 1 / 60;
    wading.frame(state, 1 / 60, true);
    const { z, w } = uniforms.wader.value;
    assert.ok(Math.abs(Math.hypot(z, w) - 1) < 1e-8);
    if (i === 0) assert.ok(w < -.7, 'the first frame does not snap the wake around');
  }
  assert.ok(uniforms.wader.value.w > .99);
});
