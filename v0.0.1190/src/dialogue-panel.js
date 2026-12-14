import './dialogue-panel.css';
import { actionIcon } from './action-icons.js';
import { portraitMoodFromState, portraitSvg } from './portraits.js';
import { residents, residentTopics, residentViolence } from './resident-writing.js';
import { residentGuidanceVoice, residentReactionVoice, residentVoice, travelerChoiceVoice } from './voice-lines.js';

const responses = {
  'not-available': 'That approach is no longer available.',
  'out-of-reach': 'Move closer before trying that.',
  'no-spell-slots': 'You have no first-level spell slots left.',
  'combat-active': 'Finish the encounter before you speak again.',
  'already-resolved': 'You’ve already taken that approach.',
};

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
  'back-topic': ['neutral', 'back'],
  'confirm-action': ['neutral', 'options'],
  leave: ['neutral', 'exit'],
};

const approachLabel = {
  persuade: 'Persuasion', deceive: 'Deception', flirt: 'Flirt', charm: 'Charm Person',
  steal: 'Sleight of Hand', grapple: 'Athletics', fight: 'Fight',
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

export function rollText(result) {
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
    <header class="vale-dialogue-header">
      <div class="vale-dialogue-identity">
        <span class="vale-portrait" aria-hidden="true"></span>
        <h2 id="dialogue-speaker"></h2>
      </div>
      <p class="vale-resident-state" hidden></p>
    </header>
    <div class="vale-dialogue-response" aria-live="polite" aria-atomic="true">
      <div class="vale-dialogue-exchange">
        <p class="vale-player-spoken" hidden><strong>You</strong> <span id="dialogue-player-line"></span></p>
        <p id="dialogue-line"></p>
      </div>
      <p id="dialogue-check" hidden></p>
    </div>
    <div class="vale-dialogue-choices" role="group" aria-label="Dialogue choices"></div>
    <div class="vale-dialogue-choices vale-dialogue-confirm" role="group" aria-label="Confirm action" hidden></div>
    <div class="vale-dialogue-navigation">
      <div class="vale-dialogue-topics" role="group" aria-label="Conversation topics"></div>
    </div>
  `;
  root.append(panel);

  const heading = panel.querySelector('h2');
  const portrait = panel.querySelector('.vale-portrait');
  const responsePanel = panel.querySelector('.vale-dialogue-exchange');
  const line = panel.querySelector('#dialogue-line');
  const playerCaption = panel.querySelector('#dialogue-player-line');
  const check = panel.querySelector('#dialogue-check');
  const checkText = document.createElement('span');
  check.append(actionIcon('d20'), checkText);
  const choices = panel.querySelector('.vale-dialogue-choices');
  const confirmation = panel.querySelector('.vale-dialogue-confirm');
  const navigation = panel.querySelector('.vale-dialogue-navigation');
  const topicList = panel.querySelector('.vale-dialogue-topics');
  const residentStatus = panel.querySelector('.vale-resident-state');
  let current, choicesKey;

  function topicView() {
    const { writing, state, path } = current;
    const { main, topics } = writing ? residentTopics(writing, state, { hasCheck: !!onRoll }) : { main: [], topics: [] };
    let view = { choices: main, topics };
    let depth = 0;
    for (const id of path) {
      const topic = view.topics?.find((entry) => entry.id === id);
      if (!topic) break;
      view = topic;
      depth++;
    }
    path.length = depth;
    return view;
  }

  function optionLabel(id, { writing, state }) {
    if (id === 'advice') {
      return (state?.crossingOpen ? writing.afterAdviceChoice : writing.adviceChoice) ?? 'What should I do next?';
    }
    if (id === 'history') return writing.historyChoice;
    if (id === 'backstory') return writing.backstoryChoice;
    if (id === 'check') return writing.check.choice;
    if (id === 'return-property' && residentViolence(state)) return writing.violenceRestitutionChoice;
    return writing.choices[id] ?? approachLabel[id];
  }

  function availableButtons() {
    return [...panel.querySelectorAll('button:enabled')].filter(button => !button.closest('[hidden]'));
  }

  function focusChoice(id, kind = 'choice') {
    const options = availableButtons();
    const key = kind === 'topic' ? 'dialogueTopic' : 'dialogueChoice';
    const target = (id && options.find(option => option.dataset[key] === id)) ?? options[0];
    target?.focus({ preventScroll: true });
  }

  function renderChoices() {
    const view = topicView();
    const topics = view.topics ?? [];
    const options = view.choices.map((id) => [id, optionLabel(id, current)]);
    const key = JSON.stringify([current.path, options, topics.map(({ id, label, tone, icon }) => [id, label, tone, icon])]);
    if (choicesKey !== key) {
      choicesKey = key;
      choices.setAttribute('aria-label', view.label ?? 'Dialogue choices');
      const questions = options.map(([id, text]) => button(id, text, id === 'check' ? current.writing.check : undefined));
      choices.replaceChildren(...questions);
      topicList.replaceChildren(...topics.map(topicButton));
    }
    choices.hidden = !!current.pending || options.length === 0;
    topicList.hidden = !!current.pending || topics.length === 0;
    for (const option of [...choices.children, ...topicList.children]) option.disabled = !!current.waiting;
    backTopic.hidden = !!current.pending || current.path.length === 0;
    backTopic.disabled = !!current.waiting;
  }

  function render() {
    const { response, result, waiting, pending, state, writing, playerLine } = current;
    const caption = pending ? writing.confirm[pending] : response;
    const playerText = pending ? '' : playerLine?.text ?? '';
    playerCaption.parentElement.hidden = !playerText;
    if (playerCaption.textContent !== playerText) playerCaption.textContent = playerText;
    if (line.textContent !== caption) {
      line.textContent = caption;
      responsePanel.scrollTop = 0;
    }
    panel.classList.toggle('confirming', !!pending);
    confirmation.hidden = !pending;
    check.hidden = !!pending || (!result && !waiting);
    const breakdown = result ? rollText(result) : waiting ? 'Rolling…' : '';
    if (checkText.textContent !== breakdown) checkText.textContent = breakdown;
    if (result) {
      const favored = result.targetRoll ? !result.resisted : result.success;
      check.dataset.outcome = favored ? 'success' : 'failure';
      if (result !== current.presentedRoll) {
        current.presentedRoll = result;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          check.animate([{ opacity: 0.35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 210, easing: 'ease-out' });
        }
      }
    } else {
      delete check.dataset.outcome;
      current.presentedRoll = undefined;
    }
    const status = state?.status === 'well' ? (residentViolence(state) ? '' : state.charmed ? 'Charmed' :
      state.knowsCharmed ? 'Remembers being charmed' : state.disposition === 'neutral' ? '' : state.disposition) : state?.status;
    residentStatus.hidden = !status;
    if (residentStatus.textContent !== (status ?? '')) residentStatus.textContent = status ?? '';
    renderChoices();
  }

  function close() {
    current = undefined;
    if (panel.open) panel.close();
  }

  function leave() {
    close();
    onLeave?.();
  }

  function choiceVoice({ site, state }, id) {
    return travelerChoiceVoice(site, id, {
      crossingOpen: state?.crossingOpen,
      threatened: !!residentViolence(state),
    });
  }

  function deliverReply(turn, playerLine, reply) {
    turn.playerLine = playerLine;
    render();
    if (playerLine) onSpeak?.(playerLine, reply);
    else onSpeak?.(reply);
  }

  async function residentAction(turn, id) {
    const playerLine = choiceVoice(turn, id);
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
    const roll = readRoll(outcome?.roll);
    turn.waiting = false;
    turn.state = outcome?.state ?? turn.state;
    turn.result = roll && { ...roll, resisted: outcome.code === 'charm-resisted' };
    const written = turn.writing.violence[outcome?.code];
    turn.response = written ?? turn.writing.responses[outcome?.code] ?? responses[outcome?.code] ??
      'The conversation has paused. Try speaking again nearby.';
    const reply = written ? residentReactionVoice(turn.site, outcome?.code) : residentVoice(turn.site, outcome?.code);
    deliverReply(turn, playerLine, reply);
    if (panel.contains(document.activeElement) || document.activeElement === document.body) focusChoice(id);
  }

  function cancelConfirmation() {
    const id = current.pending;
    current.pending = undefined;
    render();
    focusChoice(id);
  }

  function returnToTopic() {
    const previous = current.path.pop();
    render();
    focusChoice(previous, 'topic');
  }

  function escape() {
    if (!current) return false;
    if (current.pending) cancelConfirmation();
    else if (current.path.length && !current.waiting) returnToTopic();
    else leave();
    return true;
  }

  async function choose(id) {
    if (!current) return;
    if (id === 'leave') { leave(); return; }
    if (current.waiting) return;
    if (id === 'back') { cancelConfirmation(); return; }
    if (id === 'back-topic') { returnToTopic(); return; }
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
    turn.playerLine = undefined;
    if (id === 'advice' || id === 'history' || id === 'backstory') {
      turn.response = id === 'advice' ? turn.guidance : writing[id];
      const reply = id === 'advice' ? residentGuidanceVoice(site, turn.guidance) : residentVoice(site, id);
      deliverReply(turn, choiceVoice(turn, id), reply);
      return;
    }
    if (id !== 'check') {
      if (!turn.state?.actions?.includes(id)) return;
      if (writing.confirm[id] && id !== 'charm') {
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
    const reply = turn.result && residentVoice(site, turn.result.success ? 'check-success' : 'check-failure');
    deliverReply(turn, choiceVoice(turn, id), reply);
    if (document.activeElement === document.body) focusChoice(id);
  }

  function button(id, text, skill) {
    const option = document.createElement('button');
    option.type = 'button';
    option.dataset.dialogueChoice = id;
    if (id === 'advice') option.classList.add('vale-dialogue-guide');
    const label = document.createElement('span');
    label.className = 'vale-dialogue-option-label';
    const tagText = skill?.skill ?? (id === 'charm' ? '1 spell slot' : approachLabel[id]);
    if (tagText && tagText !== text) {
      const tag = document.createElement('strong');
      tag.className = 'vale-dialogue-skill';
      tag.textContent = tagText;
      label.append(tag, ' ');
    }
    label.append(text);
    option.append(label);
    const cue = skill ? [skill.icon === 'insight' ? 'insight' : 'influence', skill.icon ?? 'd20'] : actionCues[id];
    applyActionCue(option, cue);
    option.addEventListener('click', () => { void choose(id); });
    return option;
  }

  function topicButton({ id, label, tone, icon }) {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'vale-dialogue-topic';
    option.dataset.dialogueTopic = id;
    const text = document.createElement('span');
    text.textContent = label;
    option.append(text);
    applyActionCue(option, [tone, icon]);
    option.addEventListener('click', () => {
      current.path.push(id);
      render();
      focusChoice();
    });
    return option;
  }

  const back = button('back', 'Back');
  const confirm = button('confirm-action', 'Confirm');
  const backTopic = button('back-topic', 'Back');
  const leaveButton = button('leave', 'Leave');
  confirmation.append(back, confirm);
  navigation.prepend(backTopic);
  navigation.append(leaveButton);
  panel.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!direction) return;
    const options = availableButtons();
    const index = options.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    options[(index + direction + options.length) % options.length].focus();
  });

  return {
    open({ site, speaker, guidance, checkResult }) {
      const writing = residents[site];
      const state = writing && onResidentAction ? getResidentState?.(site) : null;
      const greeting = residentViolence(state) ?? (state?.claimExposed ? 'claim-exposed' :
        state?.knowsCharmed ? 'charm-remembered' : state?.charmed ? 'charm-active' : state?.status);
      const responseKey = writing?.responses[state?.status] ? state.status : greeting;
      const written = writing?.violence[responseKey];
      const reaction = written ?? writing?.responses[responseKey];
      const hostile = writing && state?.disposition === 'hostile';
      const response = reaction ?? (hostile ? writing.hostile : guidance);
      current = { site, guidance, writing, state, response, path: [], resolved: checkResult ? readRoll(checkResult) : null };
      heading.textContent = speaker;
      portrait.innerHTML = portraitSvg(speaker, portraitMoodFromState(state));
      choicesKey = undefined;
      render();
      if (!panel.open) panel.show();
      focusChoice();
      const reply = written ? residentReactionVoice(site, responseKey) :
        reaction || hostile ? residentVoice(site, reaction ? responseKey : 'hostile') : residentGuidanceVoice(site, guidance);
      onSpeak?.(reply);
    },
    sync(now) {
      if (!current?.state || current.waiting || now < (current.syncAt ?? 0)) return;
      current.syncAt = now + 500;
      const state = getResidentState?.(current.site);
      if (!state) return;
      const prior = current.state;
      current.state = state;
      const violence = residentViolence(state);
      const event = violence ? (violence !== residentViolence(prior) ? violence : null) :
        !prior.claimExposed && state.claimExposed ? 'claim-exposed' :
        !prior.knowsCharmed && state.knowsCharmed ? 'charm-remembered' : null;
      const written = current.writing.violence[event];
      if (event) {
        current.response = written ?? current.writing.responses[event];
        current.result = undefined;
        current.pending = undefined;
        current.playerLine = undefined;
      }
      if (current.pending && !state.actions.includes(current.pending)) current.pending = undefined;
      const focused = document.activeElement;
      const focusedHere = panel.contains(focused);
      render();
      if (focusedHere && (!focused.isConnected || focused.closest('[hidden]')))
        focusChoice(focused.dataset.dialogueChoice ?? focused.dataset.dialogueTopic, focused.dataset.dialogueTopic ? 'topic' : 'choice');
      if (event) onSpeak?.(written ? residentReactionVoice(current.site, event) : residentVoice(current.site, event));
    },
    close,
    escape,
    get active() { return panel.open; },
  };
}
