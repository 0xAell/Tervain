import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { median, spring } from '../ui/core.js';
import { abilityMod, chance, formatMod, mulberry32, parseDice, resolveCheck, roll, rollDice } from '../ui/dice.js';
import { choiceView, INTENTS, wordStep, words } from '../ui/dialogue.js';
import { canAfford, costText, createEconomy, hpView, metres, orderTurns, refresh, spend, turnsFrom } from '../ui/combat.js';
import { ICONS } from '../ui/icons.js';

// The glass kit's rules: dice and checks, the action economy, turn order, health and the dialogue's reading of
// data/game/dialogue.json. The parts that draw are checked in the gallery (ui/gallery.html).

const fixed = (...faces) => {
  let i = 0;
  return () => (faces[i++ % faces.length] - 1) / 20 + 1e-9;
};

test('a seeded generator replays exactly and stays in range', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const run = Array.from({ length: 2000 }, () => a());
  assert.deepEqual(run.slice(0, 50), Array.from({ length: 50 }, () => b()));
  assert.ok(run.every((x) => x >= 0 && x < 1));
  const faces = new Set(Array.from({ length: 4000 }, () => roll(20, a)));
  assert.equal(faces.size, 20);
  assert.ok([...faces].every((f) => Number.isInteger(f) && f >= 1 && f <= 20));
});

test('checks: natural 20 and 1, advantage, disadvantage', () => {
  assert.equal(resolveCheck({ dc: 30, bonus: 0, rng: fixed(20) }).outcome, 'critical');
  assert.equal(resolveCheck({ dc: 2, bonus: 10, rng: fixed(1) }).outcome, 'fumble');
  const hit = resolveCheck({ dc: 15, bonus: 3, rng: fixed(12) });
  assert.deepEqual([hit.kept, hit.total, hit.success, hit.outcome], [12, 15, true, 'success']);
  assert.equal(resolveCheck({ dc: 16, bonus: 3, rng: fixed(12) }).outcome, 'failure');
  const adv = resolveCheck({ dc: 10, advantage: 1, rng: fixed(4, 17) });
  assert.deepEqual([adv.rolls, adv.kept, adv.keptIndex], [[4, 17], 17, 1]);
  const dis = resolveCheck({ dc: 10, advantage: -1, rng: fixed(4, 17) });
  assert.deepEqual([dis.kept, dis.keptIndex, dis.success], [4, 0, false]);
});

test('the chance of success is exact against every face', () => {
  for (const advantage of [-1, 0, 1]) {
    for (const bonus of [-3, 0, 5, 12]) {
      for (const dc of [1, 5, 10, 15, 20, 25, 30]) {
        let wins = 0;
        let total = 0;
        for (let a = 1; a <= 20; a++) {
          for (let b = 1; b <= (advantage ? 20 : 1); b++) {
            wins += resolveCheck({ dc, bonus, advantage, rng: fixed(a, b) }).success ? 1 : 0;
            total++;
          }
        }
        assert.ok(Math.abs(chance({ dc, bonus, advantage }) - wins / total) < 1e-12, `dc ${dc} bonus ${bonus} adv ${advantage}`);
      }
    }
  }
  assert.equal(chance({ dc: 40, bonus: 0 }), 0.05);
  assert.equal(chance({ dc: 0, bonus: 0 }), 0.95);
});

test('dice expressions and damage', () => {
  assert.deepEqual(parseDice('2d6+3'), { count: 2, sides: 6, bonus: 3 });
  assert.deepEqual(parseDice('d4 - 1'), { count: 1, sides: 4, bonus: -1 });
  assert.deepEqual(parseDice('1d8'), { count: 1, sides: 8, bonus: 0 });
  assert.deepEqual(parseDice('5'), { count: 0, sides: 0, bonus: 5 });
  assert.throws(() => parseDice('two swords'));
  const hit = rollDice('2d6+3', { rng: fixed(20) });
  assert.deepEqual([hit.rolls, hit.total], [[6, 6], 15]);
  const crit = rollDice('1d8+3', { rng: fixed(20), critical: true });
  assert.deepEqual([crit.rolls.length, crit.total], [2, 19]);
  assert.equal(rollDice('1d4-6', { rng: fixed(1) }).total, 0);
  assert.equal(formatMod(3), '+3');
  assert.equal(formatMod(0), '+0');
  assert.equal(formatMod(-2), '−2');
  assert.deepEqual([8, 10, 11, 16, 20].map(abilityMod), [-1, 0, 0, 3, 5]);
});

test('the action economy is paid and refreshed without changing the old one', () => {
  const start = createEconomy({ move: 9 });
  assert.ok(canAfford(start, 'action'));
  const swung = spend(start, 'action');
  assert.equal(start.action, 1);
  assert.equal(swung.action, 0);
  assert.equal(spend(swung, 'action'), null);
  const walked = spend(swung, { move: 4.5, bonus: 1 });
  assert.deepEqual([walked.move, walked.bonus], [4.5, 0]);
  assert.equal(spend(walked, { move: 4.6 }), null);
  assert.ok(canAfford(walked, { move: 4.5 }));
  assert.ok(canAfford(walked, null));
  assert.deepEqual(refresh(walked), start);
  assert.equal(costText({ bonus: 1, move: 3 }), 'Bonus action · 3 m');
  assert.equal(costText('reaction'), 'Reaction');
  assert.equal(metres(4.25), '4.3 m');
});

test('turn order: initiative, then dexterity, then the party, then the name', () => {
  const units = [
    { id: 'a', name: 'Archer', side: 'enemy', initiative: 14, dex: 3, hp: 5 },
    { id: 'w', name: 'Wanderer', side: 'party', initiative: 14, dex: 3, hp: 5 },
    { id: 't', name: 'Torren', side: 'party', initiative: 14, dex: 1, hp: 5 },
    { id: 'd', name: 'Deserter', side: 'enemy', initiative: 19, dex: 0, hp: 0 },
    { id: 'b', name: 'Bruiser', side: 'enemy', initiative: 14, dex: 3, hp: 5 },
  ];
  const order = orderTurns(units);
  assert.deepEqual(order.map((u) => u.id), ['d', 'w', 'a', 'b', 't']);
  assert.deepEqual(units.map((u) => u.id), ['a', 'w', 't', 'd', 'b']);
  assert.deepEqual(turnsFrom(order, 'b').map((u) => u.id), ['b', 't', 'w', 'a']);
});

test('health bars clamp and name their state', () => {
  assert.deepEqual(hpView(44, 44), { fill: 1, temp: 0, text: '44 / 44', state: 'healthy' });
  assert.equal(hpView(20, 44).state, 'wounded');
  assert.equal(hpView(11, 44).state, 'critical');
  assert.deepEqual(hpView(-6, 44), { fill: 0, temp: 0, text: '0 / 44', state: 'down' });
  assert.equal(hpView(30, 40, 5).temp, 35 / 40);
  assert.equal(hpView(38, 40, 9).temp, 1);
  assert.equal(hpView(5, 0).fill, 0);
});

test('replies read the intents of the dialogue data', () => {
  const data = JSON.parse(readFileSync(new URL('../../data/game/dialogue.json', import.meta.url), 'utf8'));
  const used = new Set(data.nodes.flatMap((n) => (n.choices ?? []).map((c) => c.intent)));
  for (const intent of used) assert.ok(intent in INTENTS, `intent ${intent} has a reading`);
  assert.deepEqual(choiceView({ text: 'Goodbye.', intent: 'leave', next: 'end' }), {
    text: 'Goodbye.', tag: null, tone: 'quiet', check: null, locked: false, reason: null, seen: false, ends: true,
  });
  const persuade = choiceView({ text: 'Would you stand for it?', intent: 'persuade', check: { skill: 'Persuasion', dc: 14 } });
  assert.deepEqual([persuade.tag, persuade.tone, persuade.check], ['Persuasion', 'gold', { label: 'Persuasion', dc: 14 }]);
  const locked = choiceView({ text: 'That was Rillford?', intent: 'ask', locked: true });
  assert.deepEqual([locked.locked, locked.reason, locked.tag], [true, 'Not yet', null]);
  assert.equal(choiceView({ text: 'x', intent: 'accuse' }).tone, 'danger');
});

test('lines split into words that give the line back, at a pace that suits their length', () => {
  const line = 'Every household is down to a bucket a day.  The mill is idle.';
  assert.equal(words(line).join(''), line);
  assert.equal(words(line).length, 13);
  assert.deepEqual(words('   '), []);
  assert.equal(wordStep(5), 26);
  assert.equal(wordStep(500), 12);
  assert.ok(wordStep(80) > 12 && wordStep(80) < 26);
});

test('springs settle on 1 and overshoot only when under-damped', () => {
  const values = (s) => s.easing.slice(7, -1).split(', ').map(Number);
  const soft = spring({ stiffness: 240, damping: 22 });
  assert.match(soft.easing, /^linear\(0, .*, 1\)$/);
  assert.ok(Math.max(...values(soft)) > 1.02);
  assert.ok(soft.duration > 300 && soft.duration < 800);
  const firm = spring({ stiffness: 300, damping: 2 * Math.sqrt(300) });
  assert.ok(Math.max(...values(firm)) <= 1);
  assert.ok(values(firm).every((v, i, all) => i === 0 || v >= all[i - 1]));
  assert.equal(median([16, 17, 40, 16, 15]), 16);
  assert.equal(median([10, 20]), 15);
  assert.equal(median([]), 0);
});

test('every icon is a well-formed path', () => {
  for (const [name, spec] of Object.entries(ICONS)) {
    assert.match(spec.d, /^M[\d\s.,MmLlHhVvCcSsQqTtAaZz-]+$/, name);
  }
});

