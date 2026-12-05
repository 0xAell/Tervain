import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { RiverLife, riverLights } from '../src/river-life.js';
import { riverCap, riverTrout } from '../src/river-models.js';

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
    const models = {
      make: (key, options) => (key === 'riverTrout' ? riverTrout() : riverCap(options.variant)),
      slots: { riverCap: { height: 2.67 } },
    };
    const water = {
      material: {
        uniforms: { swimmer: { value: new T.Vector4() }, splash: { value: new T.Vector4() } },
      },
    };
    const { groves } = riverLights(core);
    const scene = new T.Scene(),
      river = new RiverLife(scene, new T.Group(), core, models, groves, water);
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
      assert.equal(river.motes.material.uniforms.time.value, 0);
    }
  } finally {
    if (original) globalThis.matchMedia = original;
    else delete globalThis.matchMedia;
  }
});
