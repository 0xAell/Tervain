// Turn-based combat: the turn order, the action economy and the hotbar that spends it, health bars that trail the
// damage taken, unit and target frames, floating numbers and the combat log. The rules at the top are pure.

import { animate, clamp, flip, h, reducedMotion, BOUNCE, SNAP } from './core.js';
import { icon } from './icons.js';
import { percent } from './dice.js';

/* ---------- Rules ---------- */

const SIDE_ORDER = { party: 0, ally: 1, enemy: 2 };

/** Initiative order: highest first; ties go to the higher dexterity, then the party, then by name. */
export function orderTurns(units) {
  return [...units].sort(
    (a, b) =>
      b.initiative - a.initiative ||
      (b.dex ?? 0) - (a.dex ?? 0) ||
      (SIDE_ORDER[a.side] ?? 3) - (SIDE_ORDER[b.side] ?? 3) ||
      a.name.localeCompare(b.name),
  );
}

/** The same order, starting from the unit with `id` and skipping the fallen. */
export function turnsFrom(order, id) {
  const at = Math.max(0, order.findIndex((u) => u.id === id));
  return [...order.slice(at), ...order.slice(0, at)].filter((u) => u.hp > 0 || u.id === id);
}

/** A fresh turn's resources. Movement is in metres. */
export function createEconomy({ action = 1, bonus = 1, reaction = 1, move = 9 } = {}) {
  return { action, bonus, reaction, move, max: { action, bonus, reaction, move } };
}

const asCost = (cost) => (!cost ? {} : typeof cost === 'string' ? { [cost]: 1 } : cost);

/** Whether `economy` can pay `cost`: 'action', 'bonus', 'reaction', or a record such as { action: 1, move: 3 }. */
export const canAfford = (economy, cost) => Object.entries(asCost(cost)).every(([k, n]) => (economy[k] ?? 0) + 1e-9 >= n);

/** The economy after paying `cost`, or null when it cannot be paid. The economy given is left as it was. */
export function spend(economy, cost) {
  if (!canAfford(economy, cost)) return null;
  const next = { ...economy };
  for (const [k, n] of Object.entries(asCost(cost))) next[k] = Math.max(0, Math.round((economy[k] - n) * 1000) / 1000);
  return next;
}

/** Everything back to full at the start of a turn. */
export const refresh = (economy) => ({ ...economy, ...economy.max });

/** What a health bar shows: the share of health left, the share with temporary health, the text and a state. */
export function hpView(hp, max, temp = 0) {
  const fill = max > 0 ? clamp(hp / max, 0, 1) : 0;
  const state = hp <= 0 ? 'down' : fill <= 0.25 ? 'critical' : fill <= 0.6 ? 'wounded' : 'healthy';
  return {
    fill,
    temp: temp > 0 && max > 0 ? clamp((Math.max(0, hp) + temp) / max, 0, 1) : 0,
    text: `${Math.max(0, hp)} / ${max}`,
    state,
  };
}

/** 4.5 m, 9 m. */
export const metres = (m) => `${Math.round(m * 10) / 10} m`;

const COST_NAMES = { action: 'Action', bonus: 'Bonus action', reaction: 'Reaction' };

/** "Action", "Bonus action · 3 m", for a tooltip. */
export function costText(cost) {
  return Object.entries(asCost(cost))
    .map(([k, n]) => (k === 'move' ? metres(n) : COST_NAMES[k] + (n > 1 ? ` ×${n}` : '')))
    .join(' · ');
}

/* ---------- Portraits and health ---------- */

/** A round portrait: an image, or initials on the unit's colour, ringed by its side. */
export function portrait(unit, size) {
  return h(
    'div',
    {
      class: 'g-portrait',
      'data-side': unit.side,
      'aria-hidden': 'true',
      style: { '--g-hue': unit.hue ?? '#5b6f6a', ...(size ? { '--g-size': `${size}px` } : {}) },
    },
    unit.image ? h('img', { src: unit.image, alt: '' }) : (unit.initials ?? unit.name.slice(0, 1)),
  );
}

/**
 * A health bar. Damage drops the bar at once and a pale trail follows it down; healing shows the gain first and
 * fills up to it. Temporary health is the striped part past the bar.
 */
export class HealthBar {
  constructor({ hp, max, temp = 0, side = 'party', label = 'Health', text = true }) {
    this.ghost = h('i', { class: 'g-hp__ghost' });
    this.tempBar = h('i', { class: 'g-hp__temp' });
    this.fill = h('i', { class: 'g-hp__fill' });
    this.bar = h('div', { class: 'g-hp', 'data-side': side, role: 'meter', 'aria-label': label, 'aria-valuemin': '0' }, this.ghost, this.tempBar, this.fill);
    this.number = h('b');
    this.of = h('span');
    this.tempText = h('span', { class: 'g-temp' });
    this.el = h(
      'div',
      { class: 'g-health' },
      text ? h('div', { class: 'g-hp-row' }, h('span', { text: 'HP' }), h('span', {}, this.number, this.of, ' ', this.tempText)) : null,
      this.bar,
    );
    this.max = max;
    this.temp = temp;
    this.hp = hp;
    this.#paint(hp, false);
  }

  set(hp, { max = this.max, temp = this.temp } = {}) {
    const healing = hp > this.hp;
    const changed = hp !== this.hp;
    this.max = max;
    this.temp = temp;
    this.hp = hp;
    this.#paint(hp, healing);
    if (changed) animate(this.number, [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { spring: SNAP });
  }

  #paint(hp, healing) {
    const view = hpView(hp, this.max, this.temp);
    clearTimeout(this.healTimer);
    this.bar.toggleAttribute('data-healing', healing);
    if (healing) this.healTimer = setTimeout(() => this.bar.removeAttribute('data-healing'), 1000);
    this.bar.dataset.state = view.state;
    this.bar.setAttribute('aria-valuemax', String(this.max));
    this.bar.setAttribute('aria-valuenow', String(Math.max(0, hp)));
    this.bar.setAttribute('aria-valuetext', view.text + (this.temp ? `, ${this.temp} temporary` : ''));
    this.fill.style.setProperty('--v', view.fill);
    this.ghost.style.setProperty('--v', view.fill);
    this.tempBar.style.setProperty('--v', view.temp);
    this.number.style.display = 'inline-block';
    this.number.textContent = String(Math.max(0, hp));
    this.of.textContent = ` / ${this.max}`;
    this.tempText.textContent = this.temp ? `+${this.temp}` : '';
  }
}

/* ---------- Unit and target frames ---------- */

function conditionChip(c, tooltip) {
  const chip = h(
    'span',
    { class: 'g-cond', 'data-tone': c.tone ?? null, 'data-id': c.id, tabindex: tooltip ? '0' : null, 'aria-label': c.name },
    icon(c.icon ?? 'spark'),
    c.turns ? h('span', { class: 'g-cond__turns', text: String(c.turns) }) : null,
  );
  tooltip?.attach(chip, () => ({ title: c.name, meta: c.turns ? `${c.turns} ${c.turns === 1 ? 'turn' : 'turns'} left` : null, body: c.detail }));
  return chip;
}

function syncConditions(box, list = [], tooltip) {
  const want = new Set(list.map((c) => c.id));
  for (const chip of [...box.children]) if (!want.has(chip.dataset.id)) chip.remove();
  for (const c of list) {
    const old = box.querySelector(`[data-id="${CSS.escape(c.id)}"]`);
    if (!old) box.append(conditionChip(c, tooltip));
    else {
      const turns = old.querySelector('.g-cond__turns');
      if (turns) turns.textContent = String(c.turns);
    }
  }
}

/** A party member's frame: portrait, name, health and conditions. */
export class UnitFrame {
  constructor(unit, { tooltip } = {}) {
    this.tooltip = tooltip;
    this.health = new HealthBar({ hp: unit.hp, max: unit.max, temp: unit.temp, side: unit.side, label: `${unit.name}, health` });
    this.conditions = h('div', { class: 'g-conds' });
    this.el = h(
      'article',
      { class: 'g-unit g-glass g-sheen g-ui', 'data-side': unit.side, 'aria-label': unit.name },
      portrait(unit),
      h('div', {}, h('div', { class: 'g-unit__name', text: unit.name }), unit.sub ? h('div', { class: 'g-unit__sub', text: unit.sub }) : null, this.health.el, this.conditions),
    );
    this.update(unit);
  }

  update(unit) {
    this.health.set(unit.hp, { max: unit.max, temp: unit.temp ?? 0 });
    syncConditions(this.conditions, unit.conditions, this.tooltip);
    this.el.toggleAttribute('data-down', unit.hp <= 0);
  }

  setActive(on) {
    if (on) this.el.setAttribute('aria-current', 'true');
    else this.el.removeAttribute('aria-current');
  }
}

/** The selected enemy: name, armour, health, conditions, and the chance to hit with the action under the pointer. */
export class TargetFrame {
  constructor({ tooltip } = {}) {
    this.tooltip = tooltip;
    this.name = h('div', { class: 'g-target__name' });
    this.sub = h('div', { class: 'g-target__sub' });
    this.ac = h('span');
    this.hit = h('div', { class: 'g-target__hit', 'aria-live': 'polite' });
    this.conditions = h('div', { class: 'g-conds' });
    this.face = h('div');
    this.el = h(
      'section',
      { class: 'g-target g-glass g-ui', 'aria-label': 'Target', hidden: true },
      h(
        'div',
        { class: 'g-target__head' },
        this.face,
        h('div', {}, this.name, this.sub),
        h('div', { class: 'g-target__ac', title: 'Armour class' }, icon('shield'), this.ac),
      ),
    );
    this.health = null;
  }

  show(unit) {
    const same = this.unit?.id === unit.id && !this.el.hidden;
    this.unit = unit;
    this.name.textContent = unit.name;
    this.sub.textContent = unit.sub ?? '';
    this.ac.textContent = String(unit.ac ?? '');
    this.face.replaceChildren(portrait(unit, 34));
    if (!same || !this.health) {
      this.health?.el.remove();
      this.health = new HealthBar({ hp: unit.hp, max: unit.max, temp: unit.temp, side: unit.side, label: `${unit.name}, health` });
      this.el.append(this.health.el, this.hit, this.conditions);
    } else this.health.set(unit.hp, { max: unit.max, temp: unit.temp ?? 0 });
    syncConditions(this.conditions, unit.conditions, this.tooltip);
    this.el.hidden = false;
  }

  /** Shows the chance to hit (0 to 1), or clears it with null. */
  setHit(p, label = 'to hit') {
    this.hit.textContent = p == null ? '' : `${percent(p)} ${label}`;
  }

  hide() {
    this.el.hidden = true;
    this.unit = null;
  }
}

/* ---------- Turn order ---------- */

/** The initiative strip. set() takes the units in the order they act, from the one acting now. */
export class TurnOrder {
  /** `onPick(unit)`, when given, makes each portrait a control: a click or Enter picks that unit (as a target). */
  constructor({ tooltip, onPick } = {}) {
    this.tooltip = tooltip;
    this.onPick = onPick;
    this.roundNumber = h('b', { text: '1' });
    this.round = h('li', { class: 'g-turns__round' }, 'Round', this.roundNumber);
    this.el = h('ol', { class: 'g-turns g-glass g-pill g-ui', 'aria-label': 'Turn order', 'data-pickable': Boolean(onPick) }, this.round);
    this.items = new Map();
    this.units = new Map();
    if (onPick) {
      const pick = (item) => item && this.units.get(item.dataset.id) && onPick(this.units.get(item.dataset.id));
      this.el.addEventListener('click', (e) => pick(e.target.closest('.g-turn')));
      this.el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        pick(e.target.closest('.g-turn'));
      });
    }
  }

  /** Rings the unit picked as the target, or none. */
  mark(id) {
    for (const [key, item] of this.items) item.toggleAttribute('data-picked', key === id);
  }

  set(order, { round = 1 } = {}) {
    if (this.roundNumber.textContent !== String(round)) {
      this.roundNumber.textContent = String(round);
      animate(this.roundNumber, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { spring: BOUNCE });
    }
    flip([...this.items.values()], () => {
      const keep = new Set(order.map((u) => u.id));
      for (const [id, item] of this.items) {
        if (!keep.has(id)) {
          item.remove();
          this.items.delete(id);
        }
      }
      order.forEach((unit, i) => {
        this.units.set(unit.id, unit);
        let item = this.items.get(unit.id);
        if (!item) {
          item = h('li', { class: 'g-turn', 'data-side': unit.side, 'data-id': unit.id, tabindex: this.onPick ? '0' : '-1' }, portrait(unit), h('span', { class: 'g-turn__hp' }, h('i')));
          this.tooltip?.attach(item, () => {
            const u = this.units.get(unit.id);
            return u && { title: u.name, meta: u.sub, stats: [['Health', hpView(u.hp, u.max).text], ['Initiative', String(u.initiative)]] };
          });
          this.items.set(unit.id, item);
        }
        item.querySelector('.g-turn__hp i').style.setProperty('--v', hpView(unit.hp, unit.max).fill);
        item.toggleAttribute('data-down', unit.hp <= 0);
        item.setAttribute('aria-label', `${unit.name}${i === 0 ? ', acting now' : ''}`);
        if (i === 0) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
        this.el.append(item);
      });
    });
  }
}

/* ---------- Action economy and hotbar ---------- */

/** The pips for action, bonus action and reaction, and the movement left this turn. */
export class EconomyView {
  constructor(economy) {
    this.pips = {};
    const pipBox = h('div', { class: 'g-pips' });
    for (const kind of ['action', 'bonus', 'reaction']) {
      const points = h('span', { class: 'g-pip__points' });
      const label = { action: 'Action', bonus: 'Bonus', reaction: 'Reaction' }[kind];
      this.pips[kind] = { el: h('span', { class: 'g-pip', 'data-kind': kind, title: label }, points, h('span', { class: 'g-pip__label', text: label })), points };
      pipBox.append(this.pips[kind].el);
    }
    this.left = h('i', { class: 'g-move__left' });
    this.after = h('i', { class: 'g-move__after' });
    this.moveText = h('b');
    this.moveBar = h('span', { class: 'g-move__bar', role: 'meter', 'aria-label': 'Movement left', 'aria-valuemin': '0' }, this.left, this.after);
    this.el = h('div', { class: 'g-economy g-glass g-pill' }, pipBox, h('span', { class: 'g-move' }, h('span', { class: 'g-pip__label', text: 'Move' }), this.moveBar, this.moveText));
    this.set(economy);
  }

  set(economy) {
    this.economy = economy;
    for (const [kind, pip] of Object.entries(this.pips)) {
      const max = economy.max[kind];
      while (pip.points.children.length < max) pip.points.append(h('i'));
      while (pip.points.children.length > max) pip.points.lastChild.remove();
      [...pip.points.children].forEach((point, i) => point.toggleAttribute('data-spent', i >= economy[kind]));
      pip.el.toggleAttribute('data-empty', economy[kind] < 1);
      pip.el.hidden = max === 0;
    }
    this.preview(null);
  }

  /** Marks what `cost` would spend: the pips pulse and the movement it uses shows warm. */
  preview(cost) {
    const c = asCost(cost);
    const e = this.economy;
    for (const [kind, pip] of Object.entries(this.pips)) {
      const points = [...pip.points.children];
      points.forEach((p) => p.removeAttribute('data-preview'));
      if (c[kind] && e[kind] >= c[kind]) for (let i = e[kind] - c[kind]; i < e[kind]; i++) points[i]?.toggleAttribute('data-preview', true);
    }
    const after = Math.max(0, e.move - (c.move ?? 0));
    this.left.style.setProperty('--v', e.max.move ? Math.min(1, e.move / e.max.move) : 0);
    this.after.style.setProperty('--v', e.max.move ? Math.min(1, after / e.max.move) : 0);
    this.moveText.textContent = metres(after);
    this.moveText.toggleAttribute('data-preview', Boolean(c.move));
    this.moveBar.setAttribute('aria-valuemax', String(e.max.move));
    this.moveBar.setAttribute('aria-valuenow', String(e.move));
  }
}

/**
 * The hotbar: the economy above a tray of actions and End turn. Each action is { id, name, icon, cost, key, group,
 * uses, cooldown, meta, detail, stats }. Hovering or focusing one previews its cost and calls onPreview(action);
 * using one calls onUse(action). bindKeys() lets the number keys use actions and `endKey` end the turn.
 */
export class ActionBar {
  constructor({ actions, economy, onUse, onEndTurn, onPreview, tooltip, endKey = 'Enter' }) {
    Object.assign(this, { onUse, onEndTurn, onPreview, tooltip, endKey });
    this.economy = new EconomyView(economy);
    this.tray = h('div', { class: 'g-actions g-glass g-sheen', role: 'toolbar', 'aria-label': 'Actions' });
    this.end = h(
      'button',
      { type: 'button', class: 'g-btn g-btn--primary g-endturn', 'aria-keyshortcuts': endKey },
      h('span', { text: 'End turn' }),
      h('kbd', { class: 'g-kbd', text: endKey === ' ' ? 'Space' : endKey }),
    );
    this.end.addEventListener('click', () => this.onEndTurn?.());
    this.el = h('div', { class: 'g-hotbar g-ui' }, this.economy.el, this.tray);
    this.tray.addEventListener('keydown', (e) => this.#arrows(e));
    this.setActions(actions);
  }

  setActions(actions) {
    this.actions = actions;
    this.slots = new Map();
    const parts = [];
    let group = actions[0]?.group;
    for (const action of actions) {
      if (action.group !== group) parts.push(h('span', { class: 'g-actions__sep', 'aria-hidden': 'true' }));
      group = action.group;
      const slot = this.#slot(action);
      this.slots.set(action.id, slot);
      parts.push(slot);
    }
    parts.push(h('span', { class: 'g-actions__sep', 'aria-hidden': 'true' }), this.end);
    this.tray.replaceChildren(...parts);
    this.update(this.economy.economy);
  }

  #slot(action) {
    const cost = asCost(action.cost);
    const kind = ['action', 'bonus', 'reaction'].find((k) => cost[k]);
    const slot = h(
      'button',
      { type: 'button', class: 'g-slot', 'data-cost': kind ?? null, 'aria-label': action.name, 'aria-keyshortcuts': action.key ?? null, tabindex: '-1' },
      icon(action.icon ?? 'spark'),
      action.key ? h('span', { class: 'g-slot__key', 'aria-hidden': 'true', text: action.key }) : null,
      kind ? h('span', { class: 'g-slot__cost', 'aria-hidden': 'true' }) : null,
      h('span', { class: 'g-slot__count', 'aria-hidden': 'true' }),
      h('span', { class: 'g-slot__cd', 'aria-hidden': 'true' }),
    );
    const enter = () => {
      this.economy.preview(action.cost);
      this.onPreview?.(action);
    };
    const exit = () => {
      this.economy.preview(null);
      this.onPreview?.(null);
    };
    slot.addEventListener('pointerenter', enter);
    slot.addEventListener('focus', enter);
    slot.addEventListener('pointerleave', exit);
    slot.addEventListener('blur', exit);
    slot.addEventListener('click', () => this.use(action.id));
    this.tooltip?.attach(slot, () => ({
      title: action.name,
      badge: action.key ? h('kbd', { class: 'g-kbd', text: action.key }) : null,
      meta: [costText(action.cost), action.meta].filter(Boolean).join(' · '),
      body: action.detail,
      stats: action.stats,
    }), { anchor: this.el });
    return slot;
  }

  /** Why an action cannot be used now, or null. */
  blocked(action) {
    if (action.cooldown > 0) return `${action.cooldown} ${action.cooldown === 1 ? 'turn' : 'turns'} to recover`;
    if (action.uses === 0) return 'None left';
    if (!canAfford(this.economy.economy, action.cost)) return 'Not enough this turn';
    return null;
  }

  update(economy) {
    this.economy.set(economy);
    let focusable = null;
    for (const action of this.actions) {
      const slot = this.slots.get(action.id);
      const why = this.blocked(action);
      slot.setAttribute('aria-disabled', String(Boolean(why)));
      slot.setAttribute('aria-description', why ?? '');
      const cd = slot.querySelector('.g-slot__cd');
      cd.style.setProperty('--cd', action.cooldown > 0 && action.cooldownMax ? action.cooldown / action.cooldownMax : 0);
      cd.textContent = action.cooldown > 0 ? String(action.cooldown) : '';
      slot.querySelector('.g-slot__count').textContent = action.uses != null ? String(action.uses) : '';
      if (!why && !focusable) focusable = slot;
    }
    for (const slot of this.slots.values()) slot.tabIndex = -1;
    (focusable ?? this.slots.values().next().value)?.setAttribute('tabindex', '0');
  }

  /** Uses an action if it can be used: a press on the slot, then onUse. */
  use(id) {
    const action = this.actions.find((a) => a.id === id);
    const slot = this.slots.get(id);
    if (!action || !slot) return;
    if (this.blocked(action)) {
      animate(slot, [{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 240, easing: 'ease-in-out' });
      return;
    }
    this.onUse?.(action);
  }

  /** Marks the action being aimed (aria-pressed), or none. */
  select(id) {
    for (const [key, slot] of this.slots) slot.setAttribute('aria-pressed', String(key === id));
  }

  bindKeys(target = document) {
    const keys = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target.closest?.('input, textarea, [contenteditable], [aria-modal="true"]')) return;
      const action = this.actions.find((a) => a.key === e.key);
      if (action) {
        e.preventDefault();
        this.use(action.id);
      } else if (e.key === this.endKey && !e.target.closest?.('button')) {
        e.preventDefault();
        this.onEndTurn?.();
      }
    };
    target.addEventListener('keydown', keys);
    return () => target.removeEventListener('keydown', keys);
  }

  #arrows(e) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const items = [...this.slots.values(), this.end];
    const at = items.indexOf(document.activeElement);
    if (at < 0) return;
    e.preventDefault();
    items[(at + step + items.length) % items.length].focus();
  }
}

/* ---------- Floating numbers ---------- */

/** Numbers that rise from where something was hit: damage, healing, misses and criticals. Nodes are reused. */
export class FloatLayer {
  constructor(parent = document.body) {
    this.el = h('div', { class: 'g-float g-ui', 'aria-hidden': 'true' });
    this.pool = [];
    parent.append(this.el);
  }

  /** Shows `text` rising from (x, y) in viewport pixels. `kind`: 'damage', 'heal', 'miss' or 'crit'. */
  pop({ x, y, text, kind = 'damage', label }) {
    const node = this.pool.pop() ?? h('div', { class: 'g-float__n' });
    node.dataset.kind = kind;
    node.replaceChildren(label ? h('small', { text: label }) : '', text);
    this.el.append(node);
    const crit = kind === 'crit';
    const drift = (Math.random() - 0.5) * 28;
    const at = (dx, dy, s) => `translate(${x + dx}px, ${y + dy}px) translate(-50%, -50%) scale(${s})`;
    const frames = reducedMotion()
      ? [{ transform: at(0, -20, 1), opacity: 0 }, { transform: at(0, -20, 1), opacity: 1, offset: 0.15 }, { transform: at(0, -20, 1), opacity: 1, offset: 0.7 }, { transform: at(0, -20, 1), opacity: 0 }]
      : [
          { transform: at(0, 0, 0.4), opacity: 0 },
          { transform: at(0, -16, crit ? 1.35 : 1.1), opacity: 1, offset: 0.14 },
          { transform: at(drift * 0.4, -30, 1), opacity: 1, offset: 0.55 },
          { transform: at(drift, -58, 0.94), opacity: 0 },
        ];
    const run = node.animate(frames, { duration: crit ? 1500 : 1150, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
    run.finished
      .catch(() => {})
      .then(() => {
        node.remove();
        if (this.pool.length < 16) this.pool.push(node);
      });
  }
}

/* ---------- Combat log ---------- */

/**
 * The record of a fight. add() takes parts: plain text, or { text, strong, tone, roll } where `roll` is a
 * small grey note such as "15 vs AC 14". Folds to its heading.
 */
export class CombatLog {
  constructor({ title = 'Combat log', max = 60 } = {}) {
    this.max = max;
    this.list = h('ol', { class: 'g-log__list', role: 'log', 'aria-label': title });
    this.head = h('button', { type: 'button', class: 'g-log__head', 'aria-expanded': 'true' }, h('span', { text: title }), icon('down'));
    this.head.addEventListener('click', () => this.toggle());
    this.el = h('section', { class: 'g-log g-glass g-ui' }, this.head, this.list);
    this.list.addEventListener('scroll', () => this.list.toggleAttribute('data-scrolled', this.list.scrollTop > 2), { passive: true });
  }

  add(...parts) {
    const item = h(
      'li',
      {},
      parts.map((p) =>
        typeof p === 'string'
          ? p
          : p.roll
            ? h('span', { class: 'g-log__roll', text: p.roll })
            : h(p.strong ? 'b' : 'span', { 'data-tone': p.tone ?? null, text: p.text }),
      ),
    );
    this.list.append(item);
    while (this.list.children.length > this.max) this.list.firstElementChild.remove();
    requestAnimationFrame(() => this.list.scrollTo({ top: this.list.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' }));
    return item;
  }

  toggle(open = this.el.hasAttribute('data-collapsed')) {
    this.el.toggleAttribute('data-collapsed', !open);
    this.head.setAttribute('aria-expanded', String(open));
  }
}
