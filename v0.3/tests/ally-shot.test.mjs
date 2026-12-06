import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene, Vector3 } from 'three';
import { CombatEffects } from '../src/combat-effects.js';
import { renderCombatEffect } from '../src/combat-sound.js';

test('covering shots leave their ally, land on the attack result, and respect reduced motion', () => {
  const motion = { matches: false };
  const effects = new CombatEffects(new Scene(), motion);
  const from = new Vector3(-4, .5, 2), to = new Vector3(3, 1, -2);
  for (const kind of ['ally-bow', 'ally-sling']) {
    effects.play({ kind, hit: true, critical: false }, from, to);
    const slot = effects.slots.find(fx => fx.group.visible);
    effects.frame(.12);
    assert.ok(slot.projectile.visible);
    assert.equal(slot.projectile.position.x, from.x);
    assert.equal(slot.projectile.position.z, from.z);
    effects.frame(.28);
    assert.equal(slot.projectile.visible, false);
    assert.ok(slot.ring.visible && slot.particles.count > 0);
    assert.equal(slot.ring.position.x, to.x);
    effects.frame(.4);
  }
  motion.matches = true;
  effects.play({ kind: 'ally-bow', hit: false, critical: false }, from, to);
  const miss = effects.slots.find(fx => fx.group.visible);
  effects.frame(.18);
  assert.ok(miss.ring.visible && !miss.projectile.visible && miss.particles.count === 0);
  assert.ok(miss.end.distanceTo(to) > .5);
});

test('a missed covering shot plays its release without the impact', () => {
  const rate = 24000;
  for (const kind of ['ally-bow', 'ally-sling']) {
    const miss = renderCombatEffect(kind, false, false, rate);
    const hit = renderCombatEffect(kind, true, false, rate);
    assert.ok(miss.some(value => Math.abs(value) > .015));
    assert.ok(miss.length < rate * .4);
    assert.ok(hit.subarray(Math.round(rate * .4)).some(value => Math.abs(value) > .02));
    assert.ok(hit.every(value => Number.isFinite(value) && Math.abs(value) < .53));
  }
});
