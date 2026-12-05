// The conversation panel: who speaks, their line revealed a word at a time, and numbered replies. It takes nodes in
// the shape of data/game/dialogue.json once their text keys are resolved: { speaker, text, choices: [{ text, intent,
// locked, reason, check, seen }] }.

import { animate, announce, clamp, h, leave, reducedMotion, srOnly } from './core.js';
import { icon } from './icons.js';

/** How each intent of the dialogue data reads in the reply list. Plain questions carry no tag. */
export const INTENTS = {
  ask: { label: null, tone: null },
  leave: { label: null, tone: 'quiet' },
  offer: { label: 'Offer', tone: 'pine' },
  agree: { label: 'Agree', tone: 'pine' },
  persuade: { label: 'Persuade', tone: 'gold' },
  accuse: { label: 'Accuse', tone: 'danger' },
  commit: { label: 'Commit', tone: 'gold' },
  train: { label: 'Train', tone: 'sky' },
};

/** What a reply shows: its tag and tone, whether it is locked and why, and the check it calls for. */
export function choiceView(choice) {
  const intent = INTENTS[choice.intent] ?? INTENTS.ask;
  const check = choice.check ? { label: choice.check.skill, dc: choice.check.dc } : null;
  return {
    text: choice.text,
    tag: check?.label ?? intent.label,
    tone: intent.tone ?? (check ? 'gold' : null),
    check,
    locked: Boolean(choice.locked),
    reason: choice.locked ? (choice.reason ?? 'Not yet') : null,
    seen: Boolean(choice.seen),
    ends: choice.intent === 'leave' || choice.next === 'end',
  };
}

/** A line split into words, each keeping the space after it, so the words joined give the line back. */
export const words = (text) => text.trim().match(/\S+\s*/g) ?? [];

/** How long each word waits after the one before: brisk for long lines, never sluggish for short ones. */
export const wordStep = (count) => Math.round(clamp(1500 / Math.max(1, count), 12, 26));

/**
 * The dialogue panel. say() shows a line and resolves with the reply the player picks (or null after a line
 * without replies). Number keys pick a reply, arrows move between them, and Space or a click on the line shows it
 * all at once.
 */
export class Dialogue {
  constructor({ parent = document.body } = {}) {
    this.parent = parent;
    this.el = null;
    this.keys = (e) => this.#key(e);
  }

  get open() {
    return Boolean(this.el?.isConnected);
  }

  say({ speaker, text, choices = [] }) {
    if (!this.open) this.#build();
    this.#speaker(speaker);
    const parts = words(text);
    const step = wordStep(parts.length);
    const line = h(
      'p',
      { class: 'g-line', style: { '--g-word-step': `${step}ms` } },
      srOnly(text),
      h('span', { 'aria-hidden': 'true' }, parts.map((w, i) => h('span', { class: 'g-w', style: { '--i': String(i) }, text: w }))),
    );
    this.body.replaceChildren(line);
    announce(`${speaker.name}: ${text}`);
    this.line = line;
    this.choices = choices;
    this.buttons = [];
    clearTimeout(this.revealTimer);
    return new Promise((resolve) => {
      this.resolve = resolve;
      const done = () => this.#reveal();
      line.addEventListener('click', done);
      this.revealTimer = setTimeout(done, reducedMotion() ? 0 : (parts.length - 1) * step + 300);
    });
  }

  /** Shows the whole line and the replies now. */
  finish() {
    this.#reveal();
  }

  /** Closes the panel; a line still waiting for a reply resolves with null. */
  close() {
    if (!this.open) return Promise.resolve();
    clearTimeout(this.revealTimer);
    const pending = this.resolve;
    this.resolve = null;
    pending?.(null);
    document.removeEventListener('keydown', this.keys);
    const el = this.el;
    this.el = null;
    this.speakerName = null;
    return leave(el);
  }

  #build() {
    this.name = h('div', { class: 'g-speaker__name' });
    this.title = h('div', { class: 'g-speaker__title' });
    this.portrait = h('div', { class: 'g-portrait', 'aria-hidden': 'true' });
    this.body = h('div', { class: 'g-dialogue__body' });
    this.el = h(
      'section',
      { class: 'g-dialogue g-glass g-sheen g-ui', 'aria-roledescription': 'conversation', 'aria-labelledby': 'g-dialogue-name', tabindex: '-1' },
      h('header', { class: 'g-speaker' }, this.portrait, h('div', {}, this.name, this.title)),
      this.body,
    );
    this.name.id = 'g-dialogue-name';
    this.el.style.outline = 'none';
    this.parent.append(this.el);
    this.el.focus({ preventScroll: true });
    document.addEventListener('keydown', this.keys);
  }

  #speaker({ name, title, initials, hue, side, image }) {
    this.title.textContent = title ?? '';
    this.title.hidden = !title;
    if (this.speakerName === name) return;
    const changed = this.speakerName != null;
    this.speakerName = name;
    if (changed) for (const el of [this.portrait, this.name]) animate(el, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }]);
    this.name.textContent = name;
    this.portrait.dataset.side = side ?? 'ally';
    this.portrait.style.setProperty('--g-hue', hue ?? '#5b6f6a');
    this.portrait.replaceChildren(image ? h('img', { src: image, alt: '' }) : (initials ?? name.slice(0, 1)));
  }

  #reveal() {
    if (!this.line || this.line.hasAttribute('data-revealed')) return;
    clearTimeout(this.revealTimer);
    this.line.toggleAttribute('data-revealed', true);
    if (!this.choices.length) {
      const more = h(
        'button',
        { type: 'button', class: 'g-btn g-btn--quiet g-dialogue__more', 'aria-keyshortcuts': 'Space' },
        h('span', { text: 'Continue' }),
        icon('next'),
      );
      more.addEventListener('click', () => this.#pick(null));
      this.body.append(more);
      this.buttons = [more];
      return;
    }
    const list = h('ol', { class: 'g-choices' });
    this.buttons = this.choices.map((choice, i) => {
      const view = choiceView(choice);
      const button = h(
        'button',
        {
          type: 'button',
          class: 'g-choice',
          style: { '--i': String(i) },
          'data-tone': view.tone,
          'data-seen': view.seen,
          'aria-disabled': view.locked ? 'true' : null,
          'aria-keyshortcuts': i < 9 ? String(i + 1) : null,
        },
        h('span', { class: 'g-choice__n', text: `${i + 1}.` }),
        h(
          'span',
          { class: 'g-choice__text' },
          view.tag ? h('span', { class: 'g-choice__tag', text: view.tag }) : null,
          view.text,
          view.locked ? h('span', { class: 'g-choice__why' }, icon('lock'), view.reason) : null,
        ),
        view.check
          ? h('span', { class: 'g-chip g-choice__check', 'data-tone': view.tone ?? 'gold' }, icon('d20'), `DC ${view.check.dc}`)
          : null,
      );
      button.addEventListener('click', () => !view.locked && this.#pick(choice, button));
      list.append(h('li', {}, button));
      return button;
    });
    this.body.append(list);
  }

  #pick(choice, button) {
    if (!this.resolve) return;
    const resolve = this.resolve;
    this.resolve = null;
    if (button) {
      for (const b of this.buttons) if (b !== button) b.style.opacity = '0.35';
      button.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 220, easing: 'ease-out' });
    }
    setTimeout(() => resolve(choice), button && !reducedMotion() ? 160 : 0);
  }

  #key(e) {
    if (!this.open || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, [contenteditable], [aria-modal="true"]')) return;
    const revealed = this.line?.hasAttribute('data-revealed');
    if ((e.key === ' ' || e.key === 'Enter') && !revealed) {
      e.preventDefault();
      return this.#reveal();
    }
    if (!revealed) return;
    if (e.key === ' ' && !this.choices.length) {
      e.preventDefault();
      return this.#pick(null);
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 9 && this.buttons[n - 1] && this.choices.length) {
      e.preventDefault();
      return this.buttons[n - 1].click();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && this.buttons.length) {
      e.preventDefault();
      const at = this.buttons.indexOf(document.activeElement);
      const next = at < 0 ? (step > 0 ? 0 : this.buttons.length - 1) : (at + step + this.buttons.length) % this.buttons.length;
      this.buttons[next].focus();
    }
  }
}
