/**
 * BG3-inspired Animated Liquid Glass D20 Skill Check Modal.
 * Features a sculpted SVG icosahedron inside a refractive glass orb, interactive bonus
 * modifier chips (+1d4 Spring Guidance, Advantage), smooth tumble animation, and crit glow.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import { resolveD20Check } from './core.js';
import { createD20Graphic } from './icons.js';
import { el } from './surface.js';

function formatSigned(n) {
  return n >= 0 ? `+${n}` : String(n);
}

const OUTCOME_LABELS = {
  'crit-success': 'Critical Success · Natural 20',
  success: 'Check Succeeded',
  failure: 'Check Failed',
  'crit-failure': 'Critical Failure · Natural 1',
};

export function createDiceRoller({ parent = document.body, rng = Math.random } = {}) {
  let activeBackdrop = null;

  function openCheck({
    skill = 'Persuasion',
    dc = 13,
    mode = 'normal',
    modifiers = [],
    optionalBonuses = [],
    onComplete,
    onCancel,
    instant = false,
  } = {}) {
    close();

    let rollMode = mode;
    let rolledResult = null;
    let rolling = false;
    const enabledOptional = new Set(optionalBonuses.filter((b) => b.defaultEnabled).map((b) => b.id));

    const eyebrow = el('div', { className: 'lg-eyebrow' }, 'Ability Check');
    const title = el('h3', { className: 'lg-dice-title' }, `${skill} Check`);
    const dcPill = el(
      'div',
      { className: 'lg-dc-pill' },
      `Target DC ${dc}`,
      rollMode !== 'normal' ? ` · ${rollMode === 'advantage' ? 'Advantage' : 'Disadvantage'}` : '',
    );

    const d20Graphic = createD20Graphic();
    const d20Value = el('span', { className: 'lg-d20-value' }, '20');
    const stage = el(
      'button',
      {
        type: 'button',
        className: 'lg-d20-stage',
        'aria-label': `Roll d20 for ${skill} check against DC ${dc}`,
        onClick: () => runRoll(),
      },
      d20Graphic,
      d20Value,
    );

    const modRow = el('div', { className: 'lg-mod-chips' });
    for (const m of modifiers) {
      modRow.append(el('span', { className: 'lg-mod-chip' }, `${formatSigned(m.value)} ${m.label}`));
    }
    for (const opt of optionalBonuses) {
      const btn = el(
        'button',
        {
          type: 'button',
          className: 'lg-mod-chip lg-mod-chip--toggle',
          'aria-pressed': String(enabledOptional.has(opt.id)),
          onClick: () => {
            if (rolledResult || rolling) return;
            if (enabledOptional.has(opt.id)) enabledOptional.delete(opt.id);
            else enabledOptional.add(opt.id);
            btn.setAttribute('aria-pressed', String(enabledOptional.has(opt.id)));
          },
        },
        `+1d${opt.sides} ${opt.label}`,
      );
      modRow.append(btn);
    }

    const resultLine = el('div', { className: 'lg-dice-result', 'aria-live': 'polite' }, 'Click the die to roll');

    const primaryBtn = el(
      'button',
      {
        type: 'button',
        className: 'lg-btn lg-btn--gold lg-sheen',
        onClick: () => {
          if (rolledResult) {
            const res = rolledResult;
            close();
            onComplete?.(res);
          } else {
            runRoll();
          }
        },
      },
      'Roll d20',
    );

    const cancelBtn = el(
      'button',
      {
        type: 'button',
        className: 'lg-btn lg-sheen',
        onClick: () => {
          close();
          onCancel?.();
        },
      },
      'Back',
    );

    const actions = el('div', { className: 'lg-mini-row', style: 'width:100%' }, cancelBtn, primaryBtn);
    const card = el(
      'div',
      {
        className: 'lg-surface lg-surface--strong lg-sheen lg-dice-card',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': `${skill} skill check`,
      },
      eyebrow,
      title,
      dcPill,
      stage,
      modRow,
      resultLine,
      actions,
    );

    const backdrop = el('div', { className: 'lg-dice-backdrop' }, card);
    parent.append(backdrop);
    activeBackdrop = backdrop;

    function finishRoll(res) {
      rolling = false;
      rolledResult = res;
      stage.classList.remove('is-rolling');
      stage.dataset.outcome = res.outcome;
      d20Value.textContent = String(res.total);

      const flatMod = (res.modifiers ?? []).reduce((s, m) => s + (Number(m.value) || 0), 0);
      const bonusBreakdown = res.rolledBonuses.map((b) => `+${b.value} ${b.label}`).join(' ');
      const rollNote =
        res.rolls.length === 2 ? `d20(${res.rolls[0]}, ${res.rolls[1]} -> ${res.natural})` : `d20(${res.natural})`;
      const flatText = flatMod !== 0 ? ` ${formatSigned(flatMod)}` : '';
      const bonusText = bonusBreakdown ? ` ${bonusBreakdown}` : '';
      resultLine.textContent = `${OUTCOME_LABELS[res.outcome]} · ${rollNote}${flatText}${bonusText} = ${res.total}`;

      primaryBtn.textContent = res.passed ? 'Continue (Success)' : 'Continue';
      cancelBtn.hidden = true;
    }

    function runRoll() {
      if (rolling || rolledResult) return;
      const bonusDice = optionalBonuses.filter((b) => enabledOptional.has(b.id));
      const res = resolveD20Check({ dc, mode: rollMode, modifiers, bonusDice, rng });
      if (instant) {
        finishRoll(res);
        return;
      }

      rolling = true;
      primaryBtn.disabled = true;
      stage.classList.add('is-rolling');
      resultLine.textContent = 'Rolling…';

      let ticks = 0;
      const flicker = setInterval(() => {
        ticks += 1;
        d20Value.textContent = String(Math.floor(rng() * 20) + 1);
        if (ticks >= 9) {
          clearInterval(flicker);
          primaryBtn.disabled = false;
          finishRoll(res);
        }
      }, 65);
    }

    return { rollNow: runRoll, close };
  }

  function close() {
    if (activeBackdrop) {
      activeBackdrop.remove();
      activeBackdrop = null;
    }
  }

  return { openCheck, close, isOpen: () => Boolean(activeBackdrop) };
}
