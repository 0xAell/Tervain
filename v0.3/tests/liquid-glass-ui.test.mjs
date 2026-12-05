/**
 * Pure Node unit tests for Tervain 0.3 Liquid Glass DnD/BG3 UI rules & state machines.
 * Run with: node --test v0.3/tests/liquid-glass-ui.test.mjs
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceInitiative,
  applyShortRest,
  canUseAbility,
  clampTooltipPosition,
  createDialogueState,
  createInitiativeState,
  createTurnEconomy,
  getDialogueNode,
  resolveD20Check,
  rollDamage,
  selectDialogueChoice,
  spendAbility,
  startNextTurnEconomy,
} from '../src/ui/liquid-glass/core.js';

function seqRng(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('resolveD20Check handles Advantage, Disadvantage, bonus dice, and natural crits', () => {
  // Advantage picks higher of (4, 15) = 15 + 3 + 1d4(3) = 21 >= DC 18 -> success
  const adv = resolveD20Check({
    dc: 18,
    mode: 'advantage',
    modifiers: [{ label: 'Charisma', value: 3 }],
    bonusDice: [{ label: 'Guidance', sides: 4 }],
    rng: seqRng([0.16, 0.72, 0.6]),
  });
  assert.deepEqual(adv.rolls, [4, 15]);
  assert.equal(adv.natural, 15);
  assert.equal(adv.rolledBonuses[0].value, 3);
  assert.equal(adv.total, 21);
  assert.equal(adv.passed, true);
  assert.equal(adv.outcome, 'success');

  // Natural 20 always critically succeeds even against impossible DC
  const nat20 = resolveD20Check({ dc: 30, rng: seqRng([0.99]) });
  assert.equal(nat20.natural, 20);
  assert.equal(nat20.outcome, 'crit-success');
  assert.equal(nat20.passed, true);

  // Natural 1 always critically fails even with high modifiers
  const nat1 = resolveD20Check({ dc: 5, modifiers: [{ label: 'Prof', value: 12 }], rng: seqRng([0.0]) });
  assert.equal(nat1.natural, 1);
  assert.equal(nat1.outcome, 'crit-failure');
  assert.equal(nat1.passed, false);

  // Critical damage doubles dice count
  const critDmg = rollDamage({ count: 2, sides: 6, bonus: 3, crit: true, rng: seqRng([0.5]) });
  assert.equal(critDmg.rolls.length, 4);
  assert.equal(critDmg.total, 4 * 4 + 3);
});

test('turn action economy enforces resource costs, cooldown ticks, and short rests', () => {
  const rite = { id: 'rill-surge', cost: { action: 1, riteSlots: 1 }, cooldown: 2 };
  const slash = { id: 'slash', cost: { action: 1 } };
  const brace = { id: 'brace', cost: { bonusAction: 1 } };

  let econ = createTurnEconomy({ riteSlots: 1, maxRiteSlots: 2 });
  assert.equal(canUseAbility(econ, rite).ok, true);

  const r1 = spendAbility(econ, rite);
  assert.equal(r1.spent, true);
  econ = r1.economy;
  assert.equal(econ.action, 0);
  assert.equal(econ.riteSlots, 0);
  assert.equal(econ.cooldowns['rill-surge'], 2);

  // Second action blocked; bonus action still available
  assert.equal(canUseAbility(econ, slash).ok, false);
  assert.equal(canUseAbility(econ, brace).ok, true);
  econ = spendAbility(econ, brace).economy;
  assert.equal(econ.bonusAction, 0);

  // Next turn restores Action/Bonus/Movement and decrements cooldown (2 -> 1), rite slot stays spent
  econ = startNextTurnEconomy(econ);
  assert.equal(econ.action, 1);
  assert.equal(econ.bonusAction, 1);
  assert.equal(econ.riteSlots, 0);
  assert.equal(econ.cooldowns['rill-surge'], 1);

  // Short Rest restores 1 rite slot and clears cooldowns
  econ = applyShortRest(econ);
  assert.equal(econ.riteSlots, 1);
  assert.equal(econ.cooldowns['rill-surge'], undefined);
});

test('initiative tracker sorts by initiative/dex, advances rounds, and skips downed units', () => {
  let init = createInitiativeState([
    { id: 'brute', name: 'Spore Brute', initiative: 10, dex: 8, hp: 50, maxHp: 50 },
    { id: 'hero', name: 'Waykeeper', initiative: 15, dex: 14, hp: 30, maxHp: 30 },
    { id: 'sentinel', name: 'Sentinel', initiative: 15, dex: 10, hp: 0, maxHp: 40 },
  ]);
  assert.deepEqual(
    init.combatants.map((c) => c.id),
    ['hero', 'sentinel', 'brute'],
  );
  assert.equal(init.round, 1);
  assert.equal(init.activeIndex, 0);

  // Advancing skips downed sentinel (hp 0) straight to brute
  init = advanceInitiative(init);
  assert.equal(init.combatants[init.activeIndex].id, 'brute');
  assert.equal(init.round, 1);

  // Next advance wraps cleanly to Round 2 -> hero
  init = advanceInitiative(init);
  assert.equal(init.combatants[init.activeIndex].id, 'hero');
  assert.equal(init.round, 2);
});

test('branching dialogue graph resolves skill checks and flags cleanly', () => {
  const graph = {
    start: {
      speaker: 'Mara Venn',
      line: 'The sluice is broken.',
      choices: [
        {
          text: 'Negotiate a rotation.',
          check: { skill: 'Persuasion', dc: 13, onSuccess: 'win', onFailure: 'lose', successFlag: 'maraTrust' },
        },
      ],
    },
    win: { speaker: 'Mara Venn', line: 'Agreed.', choices: [] },
    lose: { speaker: 'Mara Venn', line: 'Not yet.', choices: [] },
  };

  const session = createDialogueState(graph, 'start');
  const passed = selectDialogueChoice(session, 0, { passed: true });
  assert.equal(getDialogueNode(passed).line, 'Agreed.');
  assert.equal(passed.flags.maraTrust, true);

  const failed = selectDialogueChoice(session, 0, { passed: false });
  assert.equal(getDialogueNode(failed).line, 'Not yet.');
  assert.equal(failed.flags.maraTrust, undefined);
});

test('clampTooltipPosition keeps tooltips inside viewport bounds', () => {
  const nearRightEdge = clampTooltipPosition(1270, 50, 290, 150, 1280, 720, 12);
  assert.ok(nearRightEdge.x >= 12 && nearRightEdge.x + 290 <= 1280 - 12);
  assert.ok(nearRightEdge.y >= 12 && nearRightEdge.y + 150 <= 720 - 12);
});
