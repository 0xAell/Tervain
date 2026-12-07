import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rollText } from '../src/check-result.js';

test('advantage shows the kept die in the equation and both original rolls', () => {
  assert.equal(rollText({ roll: 6, otherRoll: 15, modifier: 2, total: 17, dc: 13, success: true, skill: 'Persuasion' }),
    'Persuasion · d20 15 + 2 = 17 · Advantage (rolled 6 and 15) · DC 13 · Success');
});

test('an opposed tie explains that the defender holds', () => {
  assert.equal(rollText({ roll: 18, modifier: 0, total: 18, opposedRoll: 15, opposedModifier: 3, dc: 18,
    success: false, skill: 'Deception' }, 'Mara Venn'),
    'Deception · d20 18 + 0 = 18 · vs Mara Venn’s d20 15 + 3 = 18 · Tie · Defender holds');
});

test('a Charm Person saving throw belongs to the target', () => {
  const save = { roll: 9, modifier: 2, total: 11, dc: 12, success: false, skill: 'Wisdom save', targetRoll: true };
  assert.equal(rollText(save, 'Mara Venn'), 'Mara Venn’s Wisdom save · d20 9 + 2 = 11 · DC 12 · Charmed');
  assert.match(rollText({ ...save, roll: 10, total: 12, success: true }, 'Mara Venn'), /DC 12 · Resisted$/);
});
