/**
 * Collapsible Liquid Glass Combat & Roll Ledger + Floating Damage/Heal World Popups.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import { createIcon } from './icons.js';
import { el } from './surface.js';

export function createCombatLog({ initiallyOpen = false, maxEntries = 24 } = {}) {
  const wrap = el('aside', { className: 'lg-log-wrap', 'aria-label': 'Combat and roll log' });
  let open = initiallyOpen;

  const toggleBtn = el(
    'button',
    {
      type: 'button',
      className: 'lg-btn lg-sheen',
      'aria-expanded': String(open),
      onClick: () => setOpen(!open),
    },
    createIcon('log'),
    el('span', {}, 'Roll Log'),
  );

  const panel = el('div', {
    className: 'lg-surface lg-surface--strong lg-log-panel',
    role: 'log',
    'aria-live': 'polite',
    hidden: !open,
  });

  wrap.append(panel, toggleBtn);

  function setOpen(next) {
    open = Boolean(next);
    panel.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
  }

  function addEntry({ text, detail = '', tone = 'info' }) {
    const entry = el(
      'div',
      { className: 'lg-log-entry', dataset: { tone } },
      text,
      detail ? el('small', {}, detail) : null,
    );
    panel.prepend(entry);
    while (panel.childElementCount > maxEntries) panel.lastElementChild?.remove();
  }

  return { element: wrap, addEntry, setOpen, isOpen: () => open };
}

/** Spawn a smooth GPU-animated floating combat number / status tag at viewport coordinates. */
export function spawnCombatFloat({ x, y, text, tone = 'damage', parent = document.body }) {
  const node = el('div', { className: 'lg-combat-float', dataset: { tone } }, text);
  node.style.left = `${Math.round(x)}px`;
  node.style.top = `${Math.round(y)}px`;
  parent.append(node);
  setTimeout(() => node.remove(), 1180);
  return node;
}
