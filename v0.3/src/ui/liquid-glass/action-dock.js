/**
 * BG3 x BitCraft Tactical Combat Action Dock in Apple Liquid Glass.
 * Combines hero radial HP portrait, DnD action/bonus/reaction/rite/movement economy,
 * Apple morphing category tabs, 6 tactile ability slots, and End Turn / Rest controls.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import { canUseAbility } from './core.js';
import { createIcon } from './icons.js';
import { createSegmentedTabs, el } from './surface.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const RING_R = 29;
const RING_C = 2 * Math.PI * RING_R;

export function createActionDock({
  hero,
  economy,
  categories,
  abilities,
  onUseAbility,
  onEndTurn,
  onShortRest,
  onHoverAbility,
  onHoverCondition,
} = {}) {
  const dock = el('section', {
    className: 'lg-surface lg-sheen lg-dock',
    'aria-label': 'Tactical combat action bar',
  });

  // --- Left Wing: Hero Portrait Orb + Vitals + Conditions ---
  const ringSvg = document.createElementNS(SVG_NS, 'svg');
  ringSvg.setAttribute('viewBox', '0 0 66 66');
  ringSvg.setAttribute('class', 'lg-portrait-ring');
  const ringTrack = document.createElementNS(SVG_NS, 'circle');
  ringTrack.setAttribute('class', 'ring-track');
  ringTrack.setAttribute('cx', '33');
  ringTrack.setAttribute('cy', '33');
  ringTrack.setAttribute('r', String(RING_R));
  const ringFill = document.createElementNS(SVG_NS, 'circle');
  ringFill.setAttribute('class', 'ring-fill');
  ringFill.setAttribute('cx', '33');
  ringFill.setAttribute('cy', '33');
  ringFill.setAttribute('r', String(RING_R));
  ringFill.setAttribute('stroke-dasharray', RING_C.toFixed(2));
  ringSvg.append(ringTrack, ringFill);

  const monogram = el('span', { className: 'lg-portrait-monogram' }, 'TR');
  const portraitOrb = el('div', { className: 'lg-portrait-orb' }, ringSvg, monogram);

  const heroName = el('div', { className: 'lg-hero-name' }, '');
  const hpText = el('span', {}, '');
  const acText = el('span', {}, '');
  const hpRow = el('div', { className: 'lg-hp-readout' }, hpText, acText);
  const condRow = el('div', { className: 'lg-chip-row' });
  const heroWing = el('div', { className: 'lg-hero-wing' }, portraitOrb, el('div', { className: 'lg-hero-vitals' }, heroName, hpRow, condRow));

  // --- Center Wing: Action Economy + Morphing Tabs + 6 Ability Slots ---
  const pipsWrap = el('div', { className: 'lg-pips', 'aria-label': 'Turn resources' });
  const moveFill = el('div', { className: 'lg-meter-fill lg-meter-fill--move' });
  const moveText = el('span', {}, '9.0m');
  const moveWrap = el('div', { className: 'lg-move-wrap', title: 'Remaining turn movement' }, el('div', { className: 'lg-meter' }, moveFill), moveText);

  let activeCat = categories?.[0]?.id ?? 'combat';
  const tabs = createSegmentedTabs({
    items: categories ?? [
      { id: 'combat', label: 'Combat' },
      { id: 'rites', label: 'Rites' },
      { id: 'pack', label: 'Pack' },
    ],
    activeId: activeCat,
    ariaLabel: 'Ability categories',
    onChange: (id) => {
      activeCat = id;
      renderSlots();
    },
  });

  const econRow = el('div', { className: 'lg-econ-row' }, pipsWrap, moveWrap, tabs.element);
  const slotGrid = el('div', { className: 'lg-slot-grid', role: 'toolbar', 'aria-label': 'Abilities' });
  const centerWing = el('div', { className: 'lg-center-wing' }, econRow, slotGrid);

  // --- Right Wing: End Turn + Short Rest ---
  const endTurnBtn = el(
    'button',
    {
      type: 'button',
      className: 'lg-btn lg-btn--gold lg-sheen lg-end-turn',
      onClick: () => onEndTurn?.(),
    },
    createIcon('hourglass'),
    el('span', {}, 'End Turn'),
  );

  const restBtn = el(
    'button',
    {
      type: 'button',
      className: 'lg-btn lg-sheen',
      title: 'Short Rest: restore 1 Rite Slot and clear cooldowns',
      onClick: () => onShortRest?.(),
    },
    createIcon('camp'),
    el('span', {}, 'Rest'),
  );

  const turnWing = el('div', { className: 'lg-turn-wing' }, endTurnBtn, el('div', { className: 'lg-mini-row' }, restBtn));
  dock.append(heroWing, centerWing, turnWing);

  let curHero = hero;
  let curEcon = economy;
  let curAbilities = abilities ?? [];
  let selectedId = null;

  function renderHero() {
    if (!curHero) return;
    monogram.textContent = curHero.monogram ?? curHero.name.slice(0, 2);
    heroName.textContent = curHero.name;
    hpText.textContent = `HP ${curHero.hp}/${curHero.maxHp}`;
    acText.textContent = `AC ${curHero.ac}`;
    const ratio = Math.max(0, Math.min(1, curHero.hp / Math.max(1, curHero.maxHp)));
    ringFill.style.strokeDashoffset = (RING_C * (1 - ratio)).toFixed(2);

    condRow.replaceChildren();
    for (const c of curHero.conditions ?? []) {
      const chip = el(
        'span',
        {
          className: `lg-chip lg-chip--${c.tone ?? 'buff'}`,
          onPointerenter: (e) => onHoverCondition?.(c, e),
          onPointerleave: () => onHoverCondition?.(null, null),
        },
        `${c.name}${c.turns ? ` · ${c.turns}t` : ''}`,
      );
      condRow.append(chip);
    }
  }

  function renderEconomy() {
    if (!curEcon) return;
    pipsWrap.replaceChildren();

    const makeGroup = (label, cls, count, max) => {
      const group = el('span', { className: 'lg-pip-group', title: `${label}: ${count}/${max}` });
      for (let i = 0; i < max; i++) {
        group.append(el('i', { className: `lg-gem ${cls}${i >= count ? ' is-spent' : ''}`, 'aria-hidden': 'true' }));
      }
      group.append(el('span', {}, label));
      return group;
    };

    pipsWrap.append(
      makeGroup('Act', 'lg-gem--action', curEcon.action, 1),
      makeGroup('Bonus', 'lg-gem--bonus', curEcon.bonusAction, 1),
      makeGroup('React', 'lg-gem--reaction', curEcon.reaction, 1),
      makeGroup('Rite', 'lg-gem--rite', curEcon.riteSlots, curEcon.maxRiteSlots),
    );

    const moveRatio = Math.max(0, Math.min(1, curEcon.movement / Math.max(0.1, curEcon.maxMovement)));
    moveFill.style.transform = `scaleX(${moveRatio})`;
    moveText.textContent = `${curEcon.movement.toFixed(1)}m`;

    const spentAll = curEcon.action <= 0 && curEcon.bonusAction <= 0;
    endTurnBtn.classList.toggle('is-ready', spentAll);
  }

  function visibleAbilities() {
    return curAbilities.filter((a) => !a.category || a.category === activeCat).slice(0, 6);
  }

  function renderSlots() {
    slotGrid.replaceChildren();
    const list = visibleAbilities();
    list.forEach((ab, idx) => {
      const check = curEcon ? canUseAbility(curEcon, ab) : { ok: true, reason: '' };
      const cd = curEcon?.cooldowns?.[ab.id] ?? 0;
      const primaryCost = ab.cost?.riteSlots
        ? 'rite'
        : ab.cost?.bonusAction
          ? 'bonusAction'
          : ab.cost?.reaction
            ? 'reaction'
            : 'action';

      const slot = el(
        'button',
        {
          type: 'button',
          className: `lg-slot lg-sheen${selectedId === ab.id ? ' is-selected' : ''}`,
          disabled: !check.ok,
          'aria-label': `${ab.name} (${idx + 1})`,
          onClick: () => {
            selectedId = ab.id;
            onUseAbility?.(ab);
          },
          onPointerenter: (e) => onHoverAbility?.(ab, check, e),
          onPointerleave: () => onHoverAbility?.(null, null, null),
        },
        el('span', { className: 'lg-slot-key' }, String(idx + 1)),
        el('span', { className: 'lg-slot-cost', dataset: { cost: primaryCost }, 'aria-hidden': 'true' }),
        createIcon(ab.icon ?? 'sword'),
        el('span', { className: 'lg-slot-label' }, ab.shortLabel ?? ab.name),
        cd > 0 ? el('span', { className: 'lg-slot-cd' }, `${cd}t`) : null,
      );
      slotGrid.append(slot);
    });
  }

  function update({ hero: nextHero, economy: nextEcon, abilities: nextAbilities } = {}) {
    if (nextHero) curHero = nextHero;
    if (nextEcon) curEcon = nextEcon;
    if (nextAbilities) curAbilities = nextAbilities;
    renderHero();
    renderEconomy();
    renderSlots();
  }

  function triggerHotkey(index) {
    const ab = visibleAbilities()[index];
    if (!ab) return false;
    const check = curEcon ? canUseAbility(curEcon, ab) : { ok: true };
    if (!check.ok) return false;
    selectedId = ab.id;
    onUseAbility?.(ab);
    return true;
  }

  update({ hero, economy, abilities });

  return {
    element: dock,
    update,
    setCategory: (id) => tabs.setActive(id, true),
    triggerHotkey,
    destroy: () => tabs.destroy(),
  };
}
