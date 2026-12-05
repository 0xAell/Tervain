/**
 * BG3-inspired Top Turn-Order Initiative Rail in Apple Liquid Glass.
 * Displays Round badge, sorted combatant medallions, HP micro-bars, and active turn glow.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import { el } from './surface.js';

export function createInitiativeRail({ state, onSelect, onHover } = {}) {
  const root = el('section', {
    className: 'lg-surface lg-sheen lg-initiative',
    'aria-label': 'Combat turn order',
  });

  const roundLabel = el('span', {}, 'Round');
  const roundNum = el('strong', {}, '1');
  const roundBadge = el('div', { className: 'lg-round-badge' }, roundLabel, roundNum);
  const list = el('div', { className: 'lg-init-list', role: 'list' });
  root.append(roundBadge, list);

  let currentState = state;

  function render(nextState = currentState) {
    currentState = nextState;
    roundNum.textContent = String(nextState.round);
    list.replaceChildren();

    nextState.combatants.forEach((unit, idx) => {
      const ratio = Math.max(0, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
      const active = idx === nextState.activeIndex;
      const down = unit.hp <= 0;

      const avatar = el('span', { className: 'lg-init-avatar', 'aria-hidden': 'true' }, unit.monogram ?? unit.name.slice(0, 2));
      const hpFill = el('div', { className: 'lg-init-hp-fill' });
      hpFill.style.transform = `scaleX(${ratio})`;
      const hpBar = el('div', { className: 'lg-init-hp' }, hpFill);
      const name = el('span', { className: 'lg-init-name' }, unit.name);
      const meta = el('span', { className: 'lg-init-meta' }, name, hpBar);
      const score = el('span', { className: 'lg-init-score', title: `Initiative ${unit.initiative}` }, `${unit.initiative}`);

      const card = el(
        'button',
        {
          type: 'button',
          role: 'listitem',
          className: `lg-init-card${active ? ' is-active' : ''}${down ? ' is-down' : ''}`,
          dataset: { faction: unit.faction ?? 'ally', id: unit.id },
          'aria-current': active ? 'step' : null,
          onClick: () => onSelect?.(unit),
          onPointerenter: (e) => onHover?.(unit, e),
          onPointerleave: () => onHover?.(null, null),
        },
        avatar,
        meta,
        score,
      );
      list.append(card);
    });
  }

  if (state) render(state);
  return { element: root, render };
}
