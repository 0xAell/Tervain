/**
 * Pure, framework-free tactical RPG UI state & D&D/BG3 rules helpers for Tervain 0.3.
 * Zero DOM dependencies so every mechanic is deterministic and testable under Node `node --test`.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

/** Roll an integer in [1, sides] using an injectable RNG in [0, 1). */
export function rollDie(sides, rng = Math.random) {
  const n = Math.floor(rng() * sides) + 1;
  return Math.max(1, Math.min(sides, n));
}

/**
 * Resolve a D&D/BG3-style d20 check with Advantage/Disadvantage, static modifiers,
 * optional bonus dice (e.g. Spring Guidance +1d4), and natural 20 / natural 1 rules.
 */
export function resolveD20Check({
  dc = 12,
  mode = 'normal',
  modifiers = [],
  bonusDice = [],
  rng = Math.random,
} = {}) {
  const r1 = rollDie(20, rng);
  const r2 = mode === 'normal' ? null : rollDie(20, rng);
  const natural =
    mode === 'advantage'
      ? Math.max(r1, r2)
      : mode === 'disadvantage'
        ? Math.min(r1, r2)
        : r1;

  const flatMod = modifiers.reduce((sum, m) => sum + (Number(m.value) || 0), 0);
  const rolledBonuses = bonusDice.map((b) => {
    const sides = Number(b.sides) || 4;
    const value = rollDie(sides, rng);
    return { label: b.label, sides, value };
  });
  const bonusTotal = rolledBonuses.reduce((sum, b) => sum + b.value, 0);
  const total = natural + flatMod + bonusTotal;

  let outcome;
  if (natural === 20) outcome = 'crit-success';
  else if (natural === 1) outcome = 'crit-failure';
  else outcome = total >= dc ? 'success' : 'failure';

  return {
    dc,
    mode,
    rolls: r2 === null ? [r1] : [r1, r2],
    natural,
    modifiers,
    rolledBonuses,
    modifierTotal: flatMod + bonusTotal,
    total,
    passed: outcome === 'success' || outcome === 'crit-success',
    outcome,
  };
}

/** Roll damage dice expression like `{ count: 2, sides: 6, bonus: 3, crit: false }`. */
export function rollDamage({ count = 1, sides = 6, bonus = 0, crit = false, rng = Math.random } = {}) {
  const diceCount = crit ? count * 2 : count;
  const rolls = [];
  for (let i = 0; i < diceCount; i++) rolls.push(rollDie(sides, rng));
  const total = Math.max(1, rolls.reduce((a, b) => a + b, 0) + bonus);
  return { rolls, bonus, crit, total };
}

/** Create a fresh tactical combatant action-economy state. */
export function createTurnEconomy({
  action = 1,
  bonusAction = 1,
  reaction = 1,
  riteSlots = 2,
  maxRiteSlots = 2,
  movement = 9.0,
  maxMovement = 9.0,
  cooldowns = {},
} = {}) {
  return {
    action,
    bonusAction,
    reaction,
    riteSlots,
    maxRiteSlots,
    movement,
    maxMovement,
    cooldowns: { ...cooldowns },
  };
}

/** Check whether a combatant can currently trigger an ability given economy & cooldowns. */
export function canUseAbility(economy, ability) {
  const cd = economy.cooldowns[ability.id] ?? 0;
  if (cd > 0) return { ok: false, reason: `Recharging (${cd}t)` };
  const cost = ability.cost ?? {};
  if ((cost.action ?? 0) > economy.action) return { ok: false, reason: 'No Action left' };
  if ((cost.bonusAction ?? 0) > economy.bonusAction) return { ok: false, reason: 'No Bonus Action left' };
  if ((cost.reaction ?? 0) > economy.reaction) return { ok: false, reason: 'No Reaction left' };
  if ((cost.riteSlots ?? 0) > economy.riteSlots) return { ok: false, reason: 'No Rite Slot left' };
  if ((cost.movement ?? 0) > economy.movement + 1e-6) return { ok: false, reason: 'Not enough movement' };
  return { ok: true, reason: '' };
}

/** Immutably spend ability resources and register any per-turn cooldown. */
export function spendAbility(economy, ability) {
  const check = canUseAbility(economy, ability);
  if (!check.ok) return { economy, spent: false, reason: check.reason };
  const cost = ability.cost ?? {};
  const nextCooldowns = { ...economy.cooldowns };
  if (ability.cooldown > 0) nextCooldowns[ability.id] = ability.cooldown;
  return {
    spent: true,
    reason: '',
    economy: {
      ...economy,
      action: economy.action - (cost.action ?? 0),
      bonusAction: economy.bonusAction - (cost.bonusAction ?? 0),
      reaction: economy.reaction - (cost.reaction ?? 0),
      riteSlots: economy.riteSlots - (cost.riteSlots ?? 0),
      movement: Math.max(0, Number((economy.movement - (cost.movement ?? 0)).toFixed(2))),
      cooldowns: nextCooldowns,
    },
  };
}

/** Refresh turn resources at start of a new turn and tick down ability cooldowns. */
export function startNextTurnEconomy(economy) {
  const nextCooldowns = {};
  for (const [id, turns] of Object.entries(economy.cooldowns)) {
    if (turns > 1) nextCooldowns[id] = turns - 1;
  }
  return {
    ...economy,
    action: 1,
    bonusAction: 1,
    reaction: 1,
    movement: economy.maxMovement,
    cooldowns: nextCooldowns,
  };
}

/** Short Rest restores 1 rite slot and clears cooldowns without changing turn structure. */
export function applyShortRest(economy) {
  return {
    ...economy,
    action: 1,
    bonusAction: 1,
    reaction: 1,
    movement: economy.maxMovement,
    riteSlots: Math.min(economy.maxRiteSlots, economy.riteSlots + 1),
    cooldowns: {},
  };
}

/**
 * Deterministic Turn-Order Initiative Tracker (BG3-style sorted rail).
 */
export function createInitiativeState(combatants = []) {
  const order = [...combatants]
    .map((c) => ({ ...c, conditions: [...(c.conditions ?? [])] }))
    .sort((a, b) => (b.initiative - a.initiative) || ((b.dex ?? 0) - (a.dex ?? 0)));
  return {
    round: 1,
    activeIndex: 0,
    combatants: order,
  };
}

export function advanceInitiative(state) {
  const n = state.combatants.length;
  if (!n) return state;
  let idx = state.activeIndex;
  let round = state.round;
  for (let step = 0; step < n; step++) {
    idx += 1;
    if (idx >= n) {
      idx = 0;
      round += 1;
    }
    if (state.combatants[idx].hp > 0) {
      return { ...state, round, activeIndex: idx };
    }
  }
  return state;
}

/**
 * Pure branching dialogue session supporting skill checks and consequence flags.
 */
export function createDialogueState(graph, startId) {
  return {
    graph,
    currentId: startId,
    history: [startId],
    flags: {},
  };
}

export function getDialogueNode(session) {
  return session.graph[session.currentId] ?? null;
}

export function selectDialogueChoice(session, choiceIndex, checkResult = null) {
  const node = getDialogueNode(session);
  if (!node || !node.choices?.[choiceIndex]) return session;
  const choice = node.choices[choiceIndex];
  const flags = { ...session.flags, ...(choice.setsFlags ?? {}) };
  let nextId = choice.next ?? null;
  if (choice.check) {
    const passed = Boolean(checkResult?.passed);
    nextId = passed ? choice.check.onSuccess : choice.check.onFailure;
    if (passed && choice.check.successFlag) flags[choice.check.successFlag] = true;
    if (!passed && choice.check.failureFlag) flags[choice.check.failureFlag] = true;
  }
  return {
    ...session,
    currentId: nextId,
    history: nextId ? [...session.history, nextId] : session.history,
    flags,
  };
}

/** Clamp floating tooltip coordinates smoothly inside the viewport with margin. */
export function clampTooltipPosition(anchorX, anchorY, tipWidth, tipHeight, viewW, viewH, margin = 12) {
  const gap = 14;
  let x = anchorX + gap;
  let y = anchorY - tipHeight - gap;
  if (x + tipWidth > viewW - margin) x = Math.max(margin, anchorX - tipWidth - gap);
  if (y < margin) y = Math.min(viewH - tipHeight - margin, anchorY + gap);
  x = Math.max(margin, Math.min(viewW - tipWidth - margin, x));
  y = Math.max(margin, Math.min(viewH - tipHeight - margin, y));
  return { x: Math.round(x), y: Math.round(y) };
}
