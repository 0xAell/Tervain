import './dialogue-panel.css';
import { actionIcon } from './action-icons.js';
import { residents } from './resident-writing.js';
import { residentGuidanceVoice, residentVoice } from './voice-lines.js';

const responses = {
  'not-available': 'That approach is no longer available.',
  'out-of-reach': 'Move closer before trying that.',
  'no-spell-slots': 'You have no first-level spell slots left.',
  'combat-active': 'Finish the encounter before you speak again.',
  'already-resolved': 'You’ve already taken that approach.',
};

const residentGroups = [
  ['Talk further', ['conversation', 'talk'], ['backstory', 'persuade', 'deceive', 'flirt', 'company', 'apologize']],
  ['Other actions', ['neutral', 'options'], ['charm', 'steal', 'return-property', 'grapple', 'fight']],
];

const actionCues = {
  history: ['conversation', 'history'],
  advice: ['conversation', 'talk'],
  backstory: ['conversation', 'inspect'],
  persuade: ['influence', 'persuasion'],
  deceive: ['deception', 'deceive'],
  flirt: ['romance', 'flirt'],
  company: ['romance', 'company'],
  apologize: ['recovery', 'apology'],
  charm: ['magic', 'charm'],
  steal: ['theft', 'steal'],
  'return-property': ['recovery', 'return-property'],
  grapple: ['control', 'grapple'],
  fight: ['offense', 'attack'],
  back: ['neutral', 'back'],
  'confirm-action': ['neutral', 'options'],
  leave: ['neutral', 'exit'],
};

const approachLabel = {
  persuade: 'Persuasion', deceive: 'Deception', flirt: 'Flirt', charm: 'Charm Person',
  steal: 'Sleight of Hand', grapple: 'Grapple', fight: 'Fight',
};

function signed(value) {
  return value < 0 ? '− ' + Math.abs(value) : '+ ' + value;
}

function applyActionCue(control, [tone, glyph]) {
  const oldIcon = control.querySelector('.action-icon');
  const icon = actionIcon(glyph);
  control.dataset.actionTone = tone;
  if (oldIcon) oldIcon.replaceWith(icon);
  else control.prepend(icon);
}

function readRoll(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return null; }
  }
  if (!value) return null;
  const { modifier, dc, total, success } = value;
  const roll = value.roll ?? value.natural;
  if (!Number.isInteger(roll) || roll < 1 || roll > 20 || !Number.isInteger(modifier) ||
      !Number.isInteger(dc) || !Number.isInteger(total) || typeof success !== 'boolean') return null;
  return { ...value, roll, modifier, dc, total, success };
}

function rollText(result) {
  const { roll, modifier, total, dc, success, skill, otherRoll, opposedRoll, opposedModifier, targetRoll } = result;
  const dice = Number.isInteger(otherRoll) ? `${roll} / ${otherRoll}` : roll;
  const target = Number.isInteger(opposedRoll) ? `vs d20 ${opposedRoll} ${signed(opposedModifier ?? 0)} = ${dc}` : `DC ${dc}`;
  const prefix = skill && result.action !== 'check' ? `${skill} · ` : '';
  const outcome = targetRoll ? (result.resisted ? 'Resisted' : 'Charmed') : (success ? 'Success' : 'Failure');
  return `${prefix}d20 ${dice} ${signed(modifier)} = ${total} · ${target} · ${outcome}`;
}

export function createDialoguePanel(root, { onLeave, onChoose, onSpeak, onRoll, onResidentAction, getResidentState } = {}) {
  const panel = document.createElement('dialog');
  panel.id = 'dialogue-panel';
  panel.className = 'vale-dialogue';
  panel.setAttribute('aria-labelledby', 'dialogue-speaker');
  panel.setAttribute('aria-describedby', 'dialogue-line');
  panel.innerHTML = `
    <h2 id="dialogue-speaker"></h2>
    <p class="vale-resident-state" hidden></p>
    <div class="vale-dialogue-response" aria-live="polite" aria-atomic="true">
      <p id="dialogue-check" hidden></p>
      <p id="dialogue-line"></p>
    </div>
    <div class="vale-dialogue-choices" role="group" aria-label="Dialogue choices"></div>
    <div class="vale-dialogue-choices vale-dialogue-confirm" role="group" aria-label="Confirm action" hidden></div>
  `;
  root.append(panel);

  const heading = panel.querySelector('h2');
  const line = panel.querySelector('#dialogue-line');
  const check = panel.querySelector('#dialogue-check');
  const checkText = document.createElement('span');
  check.append(actionIcon('d20'), checkText);
  const choices = panel.querySelector('.vale-dialogue-choices');
  const confirmation = panel.querySelector('.vale-dialogue-confirm');
  const residentStatus = panel.querySelector('.vale-resident-state');
  const optionGroups = [];
  const residentOptions = [];
  let current;

  function render() {
    const { response, result, waiting, pending, state, writing } = current;
    const caption = pending ? writing.confirm[pending] : response;
    if (line.textContent !== caption) line.textContent = caption;
    choices.hidden = !!pending;
    confirmation.hidden = !pending;
    check.hidden = !!pending || (!result && !waiting);
    const breakdown = result ? rollText(result) : waiting ? 'Rolling…' : '';
    if (checkText.textContent !== breakdown) checkText.textContent = breakdown;
    if (result) {
      const favored = result.targetRoll ? !result.resisted : result.success;
      check.dataset.outcome = favored ? 'success' : 'failure';
    } else {
      delete check.dataset.outcome;
    }
    const status = state?.status === 'well' ? (state.charmed ? 'Charmed' :
      state.knowsCharmed ? 'Remembers being charmed' : state.disposition === 'neutral' ? '' : state.disposition) : state?.status;
    residentStatus.hidden = !status;
    residentStatus.textContent = status ?? '';
    for (const option of choices.querySelectorAll('button')) {
      option.disabled = !!waiting && option.dataset.dialogueChoice !== 'leave';
    }
    const checkOption = choices.querySelector('[data-dialogue-choice="check"]');
    if (checkOption) checkOption.hidden = !!state && !state.actions?.includes('check');
    const history = choices.querySelector('[data-dialogue-choice="history"]');
    if (history) history.hidden = state?.disposition === 'hostile';
    for (const option of residentOptions) {
      const id = option.dataset.dialogueChoice;
      option.hidden = id === 'backstory' ? state?.status !== 'well' || state.disposition === 'hostile' : !state?.actions?.includes(id);
    }
    for (const group of optionGroups) group.hidden = !group.querySelector('button:not([hidden])');
  }

  function close() {
    current = undefined;
    if (panel.open) panel.close();
  }

  function leave() {
    close();
    onLeave?.();
  }

  async function residentAction(turn, id) {
    turn.waiting = true;
    render();
    let outcome;
    try {
      outcome = await onResidentAction({ site: turn.site, id });
    } catch {
      outcome = null;
    }
    if (current !== turn) return;
    if (outcome?.close) { leave(); return; }
    const source = document.activeElement;
    const roll = readRoll(outcome?.roll);
    turn.waiting = false;
    turn.state = outcome?.state ?? turn.state;
    turn.result = roll && { ...roll, resisted: outcome.code === 'charm-resisted' };
    turn.response = turn.writing.responses[outcome?.code] ?? responses[outcome?.code] ??
      'The conversation has paused. Try speaking again nearby.';
    render();
    onSpeak?.(residentVoice(turn.site, outcome?.code));
    if (source?.hidden || source === document.body) {
      const group = residentOptions.find((option) => option.dataset.dialogueChoice === id)?.closest('details');
      (group && !group.hidden ? group.querySelector('summary') : choices.querySelector('button:not([hidden])'))?.focus({ preventScroll: true });
    }
  }

  function cancelConfirmation() {
    const id = current.pending;
    current.pending = undefined;
    render();
    residentOptions.find((option) => option.dataset.dialogueChoice === id)?.focus({ preventScroll: true });
  }

  async function choose(id) {
    if (!current) return;
    if (id === 'leave') { leave(); return; }
    if (current.waiting) return;
    if (id === 'back') { cancelConfirmation(); return; }
    if (id === 'confirm-action') {
      const action = current.pending;
      if (!action) return;
      current.pending = undefined;
      await residentAction(current, action);
      return;
    }

    const turn = current;
    const { site, writing } = turn;
    onChoose?.({ site, id });
    if (current !== turn) return;
    turn.result = undefined;
    if (id === 'advice' || id === 'history' || id === 'backstory') {
      turn.response = id === 'advice' ? turn.guidance : writing[id];
      render();
      onSpeak?.(id === 'advice' ? residentGuidanceVoice(site, turn.guidance) : residentVoice(site, id));
      return;
    }
    if (id !== 'check') {
      if (!turn.state?.actions?.includes(id)) return;
      if (writing.confirm[id]) {
        turn.pending = id;
        applyActionCue(confirm, actionCues[id]);
        confirm.querySelector('.vale-dialogue-option-label').textContent = approachLabel[id];
        render();
        back.focus({ preventScroll: true });
      } else await residentAction(turn, id);
      return;
    }

    const { skill, modifier, dc, success, failure } = writing.check;
    if (!turn.resolved) {
      turn.waiting = true;
      render();
      try {
        turn.resolved = readRoll(await onRoll?.({ site, skill, modifier, dc }));
      } catch {
        turn.resolved = null;
      }
      if (current !== turn) return;
      turn.waiting = false;
    }
    turn.result = turn.resolved;
    turn.response = turn.result ? (turn.result.success ? success : failure) : 'The conversation has paused. Try speaking again nearby.';
    render();
    if (turn.result) onSpeak?.(residentVoice(site, turn.result.success ? 'check-success' : 'check-failure'));
  }

  function button(id, text, skill) {
    const option = document.createElement('button');
    option.type = 'button';
    option.dataset.dialogueChoice = id;
    const label = document.createElement('span');
    label.className = 'vale-dialogue-option-label';
    if (skill) {
      const tag = document.createElement('strong');
      tag.className = 'vale-dialogue-skill';
      tag.textContent = `${skill.skill} ${signed(skill.modifier).replace(' ', '')} · DC ${skill.dc}`;
      label.append(tag, ' ');
    } else if (approachLabel[id] && id !== 'charm') {
      const tag = document.createElement('strong');
      tag.className = 'vale-dialogue-skill';
      tag.textContent = approachLabel[id];
      label.append(tag, ' ');
    }
    label.append(text);
    option.append(label);
    const cue = skill ? [skill.icon === 'insight' ? 'insight' : 'influence', skill.icon ?? 'd20'] : actionCues[id];
    applyActionCue(option, cue);
    option.addEventListener('click', () => { void choose(id); });
    return option;
  }

  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || (!event.repeat && !current?.pending)) return;
    event.preventDefault();
    if (!event.repeat) cancelConfirmation();
  });
  panel.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (current?.pending) cancelConfirmation();
    else leave();
  });
  const back = button('back', 'Back');
  const confirm = button('confirm-action', 'Confirm');
  confirmation.append(back, confirm);

  return {
    open({ site, speaker, guidance, checkResult }) {
      const writing = residents[site];
      const state = writing && onResidentAction ? getResidentState?.(site) : null;
      const greeting = state?.claimExposed ? 'claim-exposed' : state?.knowsCharmed ? 'charm-remembered' :
        state?.witnessedAssault ? 'assault-witnessed' : state?.charmed ? 'charm-active' : state?.status;
      const responseKey = writing?.responses[state?.status] ? state.status : greeting;
      const reaction = writing?.responses[responseKey];
      const hostile = writing && state?.disposition === 'hostile';
      const response = reaction ?? (hostile ? writing.hostile : guidance);
      current = { site, guidance, writing, state, response, resolved: checkResult ? readRoll(checkResult) : null };
      heading.textContent = speaker;
      choices.replaceChildren();
      optionGroups.length = 0;
      residentOptions.length = 0;
      if (writing && (!state || state.status === 'well')) {
        choices.append(button('history', writing.historyChoice));
        if (onRoll) choices.append(button('check', writing.check.choice, writing.check));
        choices.append(button('advice', 'What should I do next?'));
        if (state) {
          for (const [title, cue, ids] of residentGroups) {
            const group = document.createElement('details');
            group.className = 'vale-dialogue-group';
            group.name = 'resident-options';
            const summary = document.createElement('summary');
            const label = document.createElement('span');
            label.textContent = title;
            summary.append(label);
            applyActionCue(summary, cue);
            group.append(summary);
            for (const id of ids) {
              const option = button(id, id === 'backstory' ? writing.backstoryChoice : writing.choices[id] ?? approachLabel[id]);
              group.append(option);
              residentOptions.push(option);
            }
            choices.append(group);
            optionGroups.push(group);
          }
        }
      }
      choices.append(button('leave', 'Leave'));
      render();
      if (!panel.open) panel.showModal();
      choices.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
      onSpeak?.(reaction || hostile ? residentVoice(site, reaction ? responseKey : 'hostile') : residentGuidanceVoice(site, guidance));
    },
    sync(now) {
      if (!current?.state || current.waiting || now < (current.syncAt ?? 0)) return;
      current.syncAt = now + 500;
      const state = getResidentState?.(current.site);
      if (!state) return;
      const prior = current.state;
      current.state = state;
      const event = !prior.claimExposed && state.claimExposed ? 'claim-exposed' :
        !prior.knowsCharmed && state.knowsCharmed ? 'charm-remembered' : null;
      if (event) {
        current.response = current.writing.responses[event];
        current.result = undefined;
        current.pending = undefined;
      }
      if (current.pending && !state.actions.includes(current.pending)) current.pending = undefined;
      if (event || state.actions.join() !== prior.actions.join()) {
        const focused = document.activeElement;
        render();
        if (focused?.closest('[hidden]')) choices.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
      }
      if (event) onSpeak?.(residentVoice(current.site, event));
    },
    close,
    get active() { return panel.open; },
  };
}
