/**
 * BG3-inspired Branching Dialogue Sheet in Apple Liquid Glass.
 * Supports speaker badges, voice waveform indicator, numbered choice hotkeys (1-9),
 * and inline D&D skill-check tags ([Persuasion · DC 13 · +4], [Waterkeeper Rite]).
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import { createIcon } from './icons.js';
import { el } from './surface.js';

function formatSigned(n) {
  return n >= 0 ? `+${n}` : String(n);
}

export function createDialoguePanel({ onChoose, onHoverChoice } = {}) {
  const root = el('section', {
    className: 'lg-surface lg-surface--strong lg-sheen lg-dialogue',
    'aria-label': 'Dialogue',
    hidden: true,
  });

  const avatar = el('div', { className: 'lg-speaker-avatar', 'aria-hidden': 'true' }, 'MV');
  const speakerName = el('div', { className: 'lg-speaker-name' }, '');
  const speakerRole = el('div', { className: 'lg-speaker-role' }, '');
  const speakerWrap = el('div', { className: 'lg-speaker' }, avatar, el('div', {}, speakerName, speakerRole));

  const voiceBadge = el(
    'div',
    { className: 'lg-voice-wave', hidden: true },
    el('i'),
    el('i'),
    el('i'),
    el('span', {}, 'Voice'),
  );
  const head = el('header', { className: 'lg-dialogue-head' }, speakerWrap, voiceBadge);

  const lineEl = el('p', { className: 'lg-dialogue-line' }, '');
  const choicesEl = el('div', { className: 'lg-choices', role: 'list' });
  root.append(head, lineEl, choicesEl);

  let currentNode = null;

  function render(node) {
    currentNode = node;
    root.hidden = !node;
    if (!node) return;

    avatar.textContent = node.monogram ?? node.speaker.slice(0, 2);
    speakerName.textContent = node.speaker;
    speakerRole.textContent = node.role ?? '';

    if (node.voiceDuration) {
      voiceBadge.hidden = false;
      voiceBadge.lastElementChild.textContent = `${node.voiceDuration}`;
    } else {
      voiceBadge.hidden = true;
    }

    lineEl.textContent = node.line;
    choicesEl.replaceChildren();

    (node.choices ?? []).forEach((choice, idx) => {
      let checkTag = null;
      if (choice.check) {
        const modSum = (choice.check.modifiers ?? []).reduce((s, m) => s + (m.value ?? 0), 0);
        const tagKind = choice.check.tone === 'rite' ? ' lg-check-tag--rite' : '';
        const advText = choice.check.mode === 'advantage' ? ' · Adv' : '';
        checkTag = el(
          'span',
          { className: `lg-check-tag${tagKind}` },
          createIcon('dice', 'lg-icon'),
          `${choice.check.skill} · DC ${choice.check.dc} (${formatSigned(modSum)}${advText})`,
        );
      } else if (choice.tag) {
        const cls = choice.tagTone ? ` lg-check-tag--${choice.tagTone}` : '';
        checkTag = el('span', { className: `lg-check-tag${cls}` }, choice.tag);
      }

      const btn = el(
        'button',
        {
          type: 'button',
          role: 'listitem',
          className: 'lg-choice lg-sheen',
          disabled: Boolean(choice.disabled),
          onClick: () => onChoose?.(idx, choice),
          onPointerenter: (e) => onHoverChoice?.(choice, e),
          onPointerleave: () => onHoverChoice?.(null, null),
        },
        el('kbd', { className: 'lg-kbd' }, String(idx + 1)),
        el('span', { className: 'lg-choice-text' }, choice.text),
        checkTag,
      );
      choicesEl.append(btn);
    });
  }

  function triggerChoiceKey(index) {
    if (!currentNode || root.hidden) return false;
    const choice = currentNode.choices?.[index];
    if (!choice || choice.disabled) return false;
    onChoose?.(index, choice);
    return true;
  }

  return { element: root, render, triggerChoiceKey };
}
