// Unobtrusive right-edge item pickup & crafting toast feed with Vale item icons.
// Non-interactive (pointer-events: none), capped at 4 visible rows, auto-fades cleanly.

import { actionIcon } from './action-icons.js';

const MAX_TOASTS = 4;
const DEFAULT_DURATION_MS = 3200;

const itemIcons = {
  wood: 'timber',
  reeds: 'reeds',
  rope: 'rope',
  stone: 'stone',
  copper: 'ore',
  herb: 'reeds',
  bread: 'hit-points',
  rabbit: 'hit-points',
  'roast-rabbit': 'hit-points',
  dressing: 'hit-points',
  cloth: 'craft',
};

export function createPickupFeed(host) {
  const list = document.createElement('div');
  list.id = 'pickup-feed';
  list.setAttribute('aria-live', 'polite');
  list.setAttribute('aria-atomic', 'false');
  host.append(list);

  const active = [];

  function remove(entry) {
    entry.el.remove();
    const idx = active.indexOf(entry);
    if (idx >= 0) active.splice(idx, 1);
  }

  function clear() {
    for (const entry of [...active]) remove(entry);
  }

  function push({ id, name, delta = 1, verb = '+' }, durationMs = DEFAULT_DURATION_MS) {
    if (!name || !delta) return;
    const now = performance.now();
    // Coalesce repeated pickups of the same item within the active toast window.
    const existing = active.find((entry) => entry.id === id && entry.verb === verb);
    if (existing) {
      existing.delta += delta;
      existing.label.textContent = `${verb}${existing.delta} ${name}`;
      existing.expiresAt = now + durationMs;
      existing.el.dataset.fading = 'false';
      return;
    }
    if (active.length >= MAX_TOASTS) remove(active[0]);
    const el = document.createElement('div');
    el.className = 'pickup-toast';
    const icon = actionIcon(itemIcons[id] ?? 'craft');
    const label = document.createElement('span');
    label.textContent = `${verb}${delta} ${name}`;
    el.append(icon, label);
    list.append(el);
    active.push({ id, name, delta, verb, el, label, expiresAt: now + durationMs });
  }

  function update(now) {
    list.hidden = active.length === 0;
    for (let i = active.length - 1; i >= 0; i--) {
      const entry = active[i];
      if (now >= entry.expiresAt) {
        remove(entry);
        continue;
      }
      entry.el.dataset.fading = String(entry.expiresAt - now < 450);
    }
  }

  return { push, clear, update, get count() { return active.length; } };
}
