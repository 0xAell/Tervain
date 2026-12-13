/**
 * Rich Contextual Liquid Glass Tooltip Controller & BG3/BitCraft Target Examine Card.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import { clampTooltipPosition } from './core.js';
import { createIcon } from './icons.js';
import { el } from './surface.js';

/** Floating viewport-clamped Liquid Glass tooltip supporting abilities, entities, and conditions. */
export function createTooltipController(parent = document.body) {
  const tip = el('aside', {
    className: 'lg-surface lg-surface--strong lg-tooltip',
    role: 'tooltip',
    'aria-hidden': 'true',
  });
  parent.append(tip);

  function show(content, anchor) {
    if (!content) {
      hide();
      return;
    }
    tip.replaceChildren();

    const headLeft = el(
      'div',
      {},
      content.eyebrow ? el('div', { className: 'lg-eyebrow' }, content.eyebrow) : null,
      el('h4', { className: 'lg-tooltip-title' }, content.title),
    );
    const head = el(
      'div',
      { className: 'lg-tooltip-head' },
      headLeft,
      content.badge ? el('span', { className: 'lg-chip lg-chip--rite' }, content.badge) : null,
    );
    tip.append(head);

    if (content.stats?.length) {
      const statsRow = el(
        'div',
        { className: 'lg-tooltip-stats' },
        content.stats.map((s) =>
          el('span', { className: `lg-chip${s.tone ? ` lg-chip--${s.tone}` : ''}` }, s.label),
        ),
      );
      tip.append(statsRow);
    }

    if (content.body) {
      tip.append(el('p', { className: 'lg-tooltip-body' }, content.body));
    }

    if (content.footerLeft || content.footerRight) {
      tip.append(
        el(
          'div',
          { className: 'lg-tooltip-foot' },
          el('span', {}, content.footerLeft ?? ''),
          el('span', {}, content.footerRight ?? ''),
        ),
      );
    }

    tip.setAttribute('aria-hidden', 'false');
    tip.classList.add('is-visible');

    const rect = tip.getBoundingClientRect();
    const ax = anchor?.clientX ?? anchor?.x ?? window.innerWidth * 0.5;
    const ay = anchor?.clientY ?? anchor?.y ?? window.innerHeight * 0.5;
    const pos = clampTooltipPosition(ax, ay, rect.width || 280, rect.height || 140, window.innerWidth, window.innerHeight);
    tip.style.left = `${pos.x}px`;
    tip.style.top = `${pos.y}px`;
  }

  function hide() {
    tip.classList.remove('is-visible');
    tip.setAttribute('aria-hidden', 'true');
  }

  return { element: tip, show, hide, destroy: () => tip.remove() };
}

/** Top-center BG3 Examine / BitCraft Target Frame in Liquid Glass. */
export function createTargetCard({ onExamine } = {}) {
  const card = el('section', {
    className: 'lg-surface lg-sheen lg-target-card',
    'aria-label': 'Selected target',
    hidden: true,
  });

  function render(target) {
    card.hidden = !target;
    if (!target) return;
    card.replaceChildren();

    const ratio = Math.max(0, Math.min(1, target.hp / Math.max(1, target.maxHp)));
    const titleWrap = el(
      'div',
      {},
      el('div', { className: 'lg-eyebrow' }, target.subtitle ?? (target.faction === 'hostile' ? 'Hostile' : 'Target')),
      el('h3', { className: 'lg-target-title' }, target.name),
    );

    const acBadge = el('span', { className: 'lg-ac-badge', title: `Armor Class ${target.ac}` }, createIcon('shield'), `AC ${target.ac}`);
    const top = el('div', { className: 'lg-target-top' }, titleWrap, acBadge);

    const hpFill = el('div', { className: 'lg-meter-fill lg-meter-fill--hp' });
    hpFill.style.transform = `scaleX(${ratio})`;
    const hpMeter = el('div', { className: 'lg-meter' }, hpFill);

    const hpLine = el(
      'div',
      { className: 'lg-hp-readout' },
      el('span', {}, `HP ${target.hp} / ${target.maxHp}`),
      el('span', {}, target.hitChance ? `Hit ${target.hitChance}%` : target.distance ?? ''),
    );

    const chips = el(
      'div',
      { className: 'lg-chip-row' },
      (target.conditions ?? []).map((c) =>
        el('span', { className: `lg-chip lg-chip--${c.tone ?? 'debuff'}` }, `${c.name}${c.turns ? ` · ${c.turns}t` : ''}`),
      ),
      (target.traits ?? []).map((t) => el('span', { className: 'lg-chip' }, t)),
    );

    card.append(top, hpMeter, hpLine);
    if (chips.childElementCount > 0) card.append(chips);

    if (onExamine) {
      card.style.cursor = 'pointer';
      card.onclick = () => onExamine(target);
    }
  }

  return { element: card, render };
}
