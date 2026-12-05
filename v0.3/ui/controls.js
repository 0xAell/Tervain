// General parts: buttons, a segmented control, a switch, one shared tooltip and a stack of toasts.

import { flip, h, leave, uid, SNAP } from './core.js';
import { icon } from './icons.js';

/** A glass button. `tone`: 'primary', 'danger' or 'quiet'. `key` shows a key cap and sets aria-keyshortcuts. */
export function button({ label, tone, icon: name, key, size, title, onClick, ...attrs } = {}) {
  const classes = ['g-btn'];
  if (tone) classes.push(`g-btn--${tone}`);
  if (size) classes.push(`g-btn--${size}`);
  if (name && !label) classes.push('g-btn--icon');
  return h(
    'button',
    {
      type: 'button',
      class: classes.join(' '),
      'aria-label': !label ? title : null,
      'aria-keyshortcuts': key ?? null,
      on: onClick ? { click: onClick } : null,
      ...attrs,
    },
    name ? icon(name) : null,
    label ? h('span', { text: label }) : null,
    key ? h('kbd', { class: 'g-kbd', text: key }) : null,
  );
}

/** One choice from a few, with a thumb that slides between them. Arrow keys move the choice. */
export function segmented({ label, options, value, onChange }) {
  const thumb = h('span', { class: 'g-seg__thumb', 'aria-hidden': 'true' });
  const buttons = options.map((option) =>
    h('button', {
      type: 'button',
      role: 'radio',
      'aria-checked': String(option.value === value),
      tabindex: option.value === value ? '0' : '-1',
      'data-value': option.value,
      text: option.label,
    }),
  );
  const el = h('div', { class: 'g-seg g-well', role: 'radiogroup', 'aria-label': label }, thumb, buttons);
  const place = () => {
    const on = buttons.find((b) => b.getAttribute('aria-checked') === 'true');
    if (!on) return;
    el.style.setProperty('--g-seg-x', `${on.offsetLeft}px`);
    el.style.setProperty('--g-seg-w', `${on.offsetWidth}px`);
  };
  const set = (next, notify = false) => {
    for (const b of buttons) {
      const on = b.dataset.value === String(next);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    place();
    if (notify) onChange?.(next);
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) set(b.dataset.value, true);
  });
  el.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = buttons.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    const next = buttons[(at + step + buttons.length) % buttons.length];
    set(next.dataset.value, true);
    next.focus();
  });
  new ResizeObserver(place).observe(el);
  return { el, set, get value() { return buttons.find((b) => b.getAttribute('aria-checked') === 'true')?.dataset.value; } };
}

/** An on/off switch with a visible label. */
export function toggle({ label, checked = false, onChange }) {
  const id = uid('switch');
  const sw = h('button', { type: 'button', role: 'switch', class: 'g-switch', id, 'aria-checked': String(checked) });
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    onChange?.(on);
  });
  const el = h('label', { class: 'g-toggle', for: id }, h('span', { text: label }), sw);
  return { el, switch: sw };
}

/**
 * One tooltip for the whole interface. attach() a target with text, a `{ title, meta, body, stats }` record or a
 * function that returns either; it opens after a short rest on hover or at once on keyboard focus, and opens without
 * delay when moving between targets while one is showing.
 */
export class Tooltip {
  constructor(parent = document.body) {
    this.el = h('div', { class: 'g-tooltip g-glass g-glass--dense g-ui', role: 'tooltip', id: uid('tip') });
    parent.append(this.el);
    this.timer = 0;
    this.closedAt = 0;
    this.target = null;
  }

  /**
   * `anchor`, when given, is an element whose top and bottom edges the tooltip sits against instead of the
   * target's, such as the whole hotbar for one of its slots.
   */
  attach(target, content, { anchor } = {}) {
    target.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && this.#soon(target, content, anchor));
    target.addEventListener('pointerleave', () => this.hide());
    target.addEventListener('pointerdown', () => this.hide());
    target.addEventListener('focus', () => target.matches(':focus-visible') && this.show(target, content, anchor));
    target.addEventListener('blur', () => this.hide());
    return target;
  }

  #soon(target, content, anchor) {
    clearTimeout(this.timer);
    const warm = this.target || performance.now() - this.closedAt < 320;
    this.timer = setTimeout(() => this.show(target, content, anchor), warm ? 0 : 420);
  }

  show(target, content, anchor) {
    clearTimeout(this.timer);
    const value = typeof content === 'function' ? content() : content;
    if (!value || !target.isConnected) return this.hide();
    this.el.replaceChildren(...render(value));
    this.target = target;
    target.setAttribute('aria-describedby', this.el.id);
    const own = target.getBoundingClientRect();
    const edge = anchor?.getBoundingClientRect() ?? own;
    const box = { left: own.left, width: own.width, top: edge.top, bottom: edge.bottom };
    const tip = this.el.getBoundingClientRect();
    const above = box.top - tip.height - 10 > 8;
    const x = Math.min(innerWidth - tip.width - 8, Math.max(8, box.left + box.width / 2 - tip.width / 2));
    const y = above ? box.top - tip.height - 10 : box.bottom + 10;
    this.el.style.setProperty('--tx', `${Math.round(x)}px`);
    this.el.style.setProperty('--ty', `${Math.round(y)}px`);
    this.el.style.setProperty('--to', `${box.left + box.width / 2 - x}px ${above ? '100%' : '0%'}`);
    this.el.toggleAttribute('data-open', true);
  }

  hide() {
    clearTimeout(this.timer);
    if (!this.target) return;
    this.target.removeAttribute('aria-describedby');
    this.target = null;
    this.closedAt = performance.now();
    this.el.removeAttribute('data-open');
  }
}

function render(value) {
  if (typeof value === 'string') return [h('div', { class: 'g-tooltip__body', style: { 'margin-top': '0' }, text: value })];
  const parts = [];
  if (value.title) parts.push(h('div', { class: 'g-tooltip__title' }, h('span', { text: value.title }), value.badge ?? null));
  if (value.meta) parts.push(h('div', { class: 'g-tooltip__meta', text: value.meta }));
  if (value.body) parts.push(h('div', { class: 'g-tooltip__body', text: value.body }));
  for (const [label, stat] of value.stats ?? []) parts.push(h('div', { class: 'g-tooltip__stat' }, h('span', { text: label }), h('b', { text: stat })));
  return parts;
}

/** Short notices at the top of the screen: "Mara Venn approves." At most `max` at once. */
export class Toasts {
  constructor({ parent = document.body, max = 3 } = {}) {
    this.max = max;
    this.el = h('div', { class: 'g-toasts g-ui', role: 'status', 'aria-live': 'polite' });
    parent.append(this.el);
  }

  push({ text, strong, tone, icon: name = 'spark', duration = 3400 }) {
    const toast = h(
      'div',
      { class: 'g-toast g-glass g-glass--dense', 'data-tone': tone ?? null },
      h('span', { class: 'g-toast__icon', 'aria-hidden': 'true' }, icon(name)),
      h('span', {}, strong ? h('b', { text: strong }) : null, strong && text ? ' ' : null, text ?? null),
    );
    const present = () => [...this.el.children].filter((t) => !t.classList.contains('g-leaving'));
    flip(present(), () => this.el.append(toast), SNAP);
    const extra = present().slice(0, Math.max(0, present().length - this.max));
    for (const old of extra) this.#dismiss(old);
    setTimeout(() => this.#dismiss(toast), duration);
    return toast;
  }

  #dismiss(toast) {
    if (!toast.isConnected || toast.classList.contains('g-leaving')) return;
    leave(toast, (remove) => {
      const rest = [...this.el.children].filter((t) => t !== toast && !t.classList.contains('g-leaving'));
      flip(rest, remove, SNAP);
    });
  }
}

