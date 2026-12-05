// Checks and dice. The rules are pure functions with an injectable random source, so a seeded run replays exactly;
// DiceRoll is the card that shows one check being rolled.

import { animate, announce, h, reducedMotion, uid, BOUNCE } from './core.js';
import { button } from './controls.js';

/** A small seeded generator: mulberry32(seed)() returns a number in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One die of `sides`, from 1 to sides. */
export const roll = (sides, rng = Math.random) => 1 + Math.floor(rng() * sides);

/** The modifier of an ability score: 10 and 11 give +0, 16 gives +3. */
export const abilityMod = (score) => Math.floor((score - 10) / 2);

/** +3, +0, or −2 with a true minus sign. */
export const formatMod = (n) => (n < 0 ? `−${-n}` : `+${n}`);

export const percent = (p) => `${Math.round(p * 100)}%`;

/**
 * A d20 check against `dc`. `advantage` is 1 (roll two, keep the higher), -1 (keep the lower) or 0. A natural 20
 * always succeeds and a natural 1 always fails, as in the checks of the game this kit is drawn for.
 */
export function resolveCheck({ dc, bonus = 0, advantage = 0, rng = Math.random, critOn = 20 }) {
  const rolls = [roll(20, rng)];
  if (advantage) rolls.push(roll(20, rng));
  const kept = advantage > 0 ? Math.max(...rolls) : advantage < 0 ? Math.min(...rolls) : rolls[0];
  const total = kept + bonus;
  const critical = kept >= critOn;
  const fumble = kept === 1;
  const success = critical || (!fumble && total >= dc);
  const outcome = critical ? 'critical' : fumble ? 'fumble' : success ? 'success' : 'failure';
  return { rolls, kept, keptIndex: rolls.indexOf(kept), bonus, total, dc, success, critical, fumble, outcome };
}

/** The exact chance that resolveCheck succeeds with these numbers. */
export function chance({ dc, bonus = 0, advantage = 0, critOn = 20 }) {
  let faces = 0;
  for (let f = 1; f <= 20; f++) if (f >= critOn || (f !== 1 && f + bonus >= dc)) faces++;
  const p = faces / 20;
  return advantage > 0 ? 1 - (1 - p) ** 2 : advantage < 0 ? p * p : p;
}

/** Parses "2d6+3", "1d8", "d4-1" or "5" into { count, sides, bonus }. */
export function parseDice(text) {
  const m = /^\s*(?:(\d*)d(\d+))?\s*([+-]\s*\d+)?\s*$/i.exec(text);
  if (!m || (!m[2] && !m[3])) {
    const flat = Number(text);
    if (Number.isInteger(flat)) return { count: 0, sides: 0, bonus: flat };
    throw new Error(`Not a dice expression: ${text}`);
  }
  return { count: m[2] ? Number(m[1] || 1) : 0, sides: Number(m[2] ?? 0), bonus: Number((m[3] ?? '0').replace(/\s/g, '')) };
}

/** Rolls a dice expression; a critical hit rolls the dice twice over and adds the bonus once. */
export function rollDice(text, { rng = Math.random, critical = false } = {}) {
  const { count, sides, bonus } = parseDice(text);
  const rolls = Array.from({ length: critical ? count * 2 : count }, () => roll(sides, rng));
  const total = Math.max(0, rolls.reduce((sum, r) => sum + r, 0) + bonus);
  return { rolls, bonus, total };
}

/** The verdict a check shows. */
export const VERDICTS = {
  critical: { text: 'Critical success', tone: 'gold' },
  success: { text: 'Success', tone: 'pine' },
  failure: { text: 'Failure', tone: 'danger' },
  fumble: { text: 'Critical failure', tone: 'danger' },
};

// The d20 drawn as ten lit facets of an icosahedron seen face on, in a 100-unit box.
const POINTS = { T: [50, 4], TR: [90, 27], BR: [90, 73], B: [50, 96], BL: [10, 73], TL: [10, 27], A: [50, 28], C: [73, 67], D: [27, 67] };
const FACETS = [
  ['T', 'TL', 'A', 92],
  ['T', 'TR', 'A', 80],
  ['TL', 'A', 'D', 86],
  ['TR', 'C', 'A', 70],
  ['A', 'C', 'D', 100],
  ['BL', 'TL', 'D', 74],
  ['TR', 'BR', 'C', 60],
  ['B', 'BL', 'D', 64],
  ['BR', 'B', 'C', 54],
  ['C', 'B', 'D', 70],
];

function d20() {
  const spin = h('svg:g', { class: 'g-die__spin' });
  for (const [a, b, c, k] of FACETS) {
    spin.append(
      h('svg:polygon', {
        class: 'g-die__facet',
        points: [a, b, c].map((p) => POINTS[p].join(',')).join(' '),
        style: { '--k': `${k}%` },
      }),
    );
  }
  return { svg: h('svg:svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, spin), spin };
}

function die() {
  const { svg, spin } = d20();
  const face = h('span', { class: 'g-die__face', text: '20' });
  const el = h('div', { class: 'g-die' }, svg, h('span', { class: 'g-dice__burst' }), face);
  return { el, spin, face };
}

/**
 * The card for one check. `mods` are [{ label, value }] added to the roll. open() resolves with the result of
 * resolveCheck once the player has seen it and continued. Enter rolls, then Enter (or Escape) continues.
 */
export class DiceRoll {
  constructor({ title, kind = 'Ability check', dc, mods = [], advantage = 0, rng = Math.random, parent = document.body }) {
    Object.assign(this, { title, kind, dc, mods, advantage, rng, parent });
    this.bonus = mods.reduce((sum, m) => sum + m.value, 0);
  }

  open() {
    const titleId = uid('dice');
    const dice = Array.from({ length: this.advantage ? 2 : 1 }, die);
    if (this.advantage) for (const d of dice) d.el.style.setProperty('--g-die', '96px');
    const result = h('div', { class: 'g-dice__result', 'aria-live': 'polite' });
    const action = button({ label: 'Roll', tone: 'primary', size: 'lg', key: 'Enter' });
    const mods = this.mods.map((m) => h('span', { class: 'g-chip', text: `${formatMod(m.value)} ${m.label}` }));
    if (this.advantage) {
      mods.push(h('span', { class: 'g-chip', 'data-tone': this.advantage > 0 ? 'pine' : 'danger', text: this.advantage > 0 ? 'Advantage' : 'Disadvantage' }));
    }
    const card = h(
      'div',
      { class: 'g-dice__card g-glass g-glass--dense' },
      h('div', { class: 'g-dice__kind', text: this.kind }),
      h('div', { class: 'g-dice__title', id: titleId, text: this.title }),
      h('div', { class: 'g-dice__dc' }, 'Difficulty', h('b', { text: String(this.dc) })),
      h('div', { class: 'g-dice__dice' }, dice.map((d) => d.el)),
      h('div', { class: 'g-dice__mods' }, mods),
      result,
      action,
    );
    const overlay = h('div', { class: 'g-dice g-ui', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, h('div', { class: 'g-dice__scrim' }), card);
    const back = document.activeElement;
    this.parent.append(overlay);
    action.focus({ preventScroll: true });

    return new Promise((resolve) => {
      let outcome = null;
      const close = () => {
        overlay.removeEventListener('keydown', keys);
        overlay.classList.add('g-leaving');
        setTimeout(() => overlay.remove(), 260);
        back?.focus?.({ preventScroll: true });
        resolve(outcome);
      };
      const keys = (e) => {
        if (e.key === 'Escape' && outcome) close();
        if (e.key === 'Tab') {
          e.preventDefault();
          action.focus();
        }
      };
      overlay.addEventListener('keydown', keys);
      action.addEventListener('click', async () => {
        if (outcome) return close();
        action.disabled = true;
        outcome = resolveCheck({ dc: this.dc, bonus: this.bonus, advantage: this.advantage, rng: this.rng });
        await Promise.all(dice.map((d, i) => tumble(d, outcome.rolls[i], i * 110)));
        this.#reveal(outcome, dice, result);
        action.querySelector('span').textContent = 'Continue';
        action.disabled = false;
        action.focus({ preventScroll: true });
      });
    });
  }

  #reveal(outcome, dice, result) {
    dice.forEach((d, i) => {
      d.el.dataset.outcome = outcome.outcome;
      if (dice.length > 1 && i !== outcome.keptIndex) d.el.toggleAttribute('data-dropped', true);
    });
    const verdict = VERDICTS[outcome.outcome];
    const sum = `${outcome.kept} ${formatMod(outcome.bonus).replace(/^([+−])/, '$1 ')} = ${outcome.total} against ${outcome.dc}`;
    result.replaceChildren(
      h('div', {}, h('div', { class: 'g-dice__verdict', 'data-tone': verdict.tone, text: verdict.text }), h('div', { class: 'g-dice__sum', text: sum })),
    );
    announce(`${verdict.text}. ${sum}.`);
  }
}

/** Spins one die, flickering through faces, and lands it on `value`. */
function tumble(d, value, delay) {
  if (reducedMotion()) {
    d.face.textContent = String(value);
    return animate(d.face, [{ opacity: 0 }, { opacity: 1 }]);
  }
  const duration = 980;
  d.spin.animate(
    [
      { transform: 'rotate(0deg) scale(1)' },
      { transform: 'rotate(430deg) scale(0.84)', offset: 0.55 },
      { transform: 'rotate(720deg) scale(1)' },
    ],
    { duration, delay, easing: 'cubic-bezier(.2,.75,.25,1)' },
  );
  d.face.animate([{ opacity: 1 }, { opacity: 0.55, offset: 0.2 }, { opacity: 0.55, offset: 0.75 }, { opacity: 1 }], { duration, delay });
  return new Promise((done) => {
    let t = delay;
    let gap = 45;
    while (t < delay + duration - 140) {
      setTimeout(() => (d.face.textContent = String(roll(20))), t);
      t += gap;
      gap *= 1.16;
    }
    setTimeout(() => {
      d.face.textContent = String(value);
      animate(d.el, [{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { spring: BOUNCE }).then(done);
    }, delay + duration);
  });
}
