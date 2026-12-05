import './dialogue-panel.css';

const residents = {
  5: {
    history: 'I learned this crossing when the ferry took a day’s wages to run. After the bridge went up, the boat stayed. Some seasons you need both.',
    historyChoice: 'How long have you tended this crossing?',
    check: {
      skill: 'Persuasion', icon: 'persuasion', modifier: 2, dc: 12,
      choice: 'Tell me what you know about the sentinel.',
      success: 'Give the sentinel a wide berth. If you have to leave the reach of its blade, disengage first. There is no shame in keeping your feet.',
      failure: 'I know currents and ropes. You will have to judge that blade for yourself.',
    },
  },
  6: {
    history: 'Each cart belongs to a different household. I keep one ledger so the village knows which barns still have enough to share.',
    historyChoice: 'Who is waiting for the grain?',
    check: {
      skill: 'Insight', icon: 'insight', modifier: 1, dc: 12,
      choice: 'Study what Mara leaves unsaid.',
      success: 'Mara keeps a finger on the smallest entry in her ledger. “The miller’s boy is meant to cross with them. If you ring the bell, he’ll know the road is safe.”',
      failure: 'Mara closes the ledger. “Let me know when it’s safe to send the carts.”',
    },
  },
};

function signed(value) {
  return value < 0 ? '− ' + Math.abs(value) : '+ ' + value;
}

function dialogueIcon(name) {
  const icon = document.createElement('img');
  icon.className = 'vale-dialogue-icon';
  icon.src = import.meta.env.BASE_URL + 'icons/' + name + '.png';
  icon.alt = '';
  icon.setAttribute('aria-hidden', 'true');
  return icon;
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
  return { roll, modifier, dc, total, success };
}

export function createDialoguePanel(root, { onLeave, onChoose, onRoll } = {}) {
  const panel = document.createElement('dialog');
  panel.id = 'dialogue-panel';
  panel.className = 'vale-dialogue';
  panel.setAttribute('aria-labelledby', 'dialogue-speaker');
  panel.setAttribute('aria-describedby', 'dialogue-line');
  panel.innerHTML = `
    <h2 id="dialogue-speaker"></h2>
    <div class="vale-dialogue-response" aria-live="polite" aria-atomic="true">
      <p id="dialogue-check" hidden></p>
      <p id="dialogue-line"></p>
    </div>
    <div class="vale-dialogue-choices" role="group" aria-label="Dialogue choices"></div>
  `;
  root.append(panel);

  const heading = panel.querySelector('h2');
  const line = panel.querySelector('#dialogue-line');
  const check = panel.querySelector('#dialogue-check');
  const checkText = document.createElement('span');
  check.append(dialogueIcon('d20'), checkText);
  const choices = panel.querySelector('.vale-dialogue-choices');
  let current;

  function render() {
    const { spoken, response, result, waiting } = current;
    line.textContent = spoken ?? response;
    check.hidden = !result && !waiting;
    if (result) {
      const { roll, modifier, total, dc, success } = result;
      checkText.textContent = `d20 ${roll} ${signed(modifier)} = ${total} · DC ${dc} · ${success ? 'Success' : 'Failure'}`;
      check.dataset.outcome = success ? 'success' : 'failure';
    } else {
      checkText.textContent = waiting ? 'Rolling…' : '';
      delete check.dataset.outcome;
    }
    const rollButton = choices.querySelector('[data-dialogue-choice="check"]');
    if (rollButton) rollButton.disabled = waiting;
  }

  function close() {
    current = undefined;
    if (panel.open) panel.close();
  }

  function leave() {
    close();
    onLeave?.();
  }

  async function choose(id) {
    if (!current) return;
    if (id === 'leave') { leave(); return; }
    if (current.waiting) return;

    const turn = current;
    const { site, writing } = turn;
    onChoose?.({ site, id });
    if (current !== turn) return;
    turn.spoken = undefined;
    turn.result = undefined;
    if (id === 'advice' || id === 'history') {
      turn.response = id === 'advice' ? turn.guidance : writing.history;
      render();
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
  }

  function button(id, text, skill) {
    const option = document.createElement('button');
    option.type = 'button';
    option.dataset.dialogueChoice = id;
    if (skill) {
      const tag = document.createElement('strong');
      tag.className = 'vale-dialogue-skill';
      tag.append(dialogueIcon(skill.icon ?? 'd20'), `${skill.skill} ${signed(skill.modifier).replace(' ', '')} · DC ${skill.dc}`);
      option.append(tag);
    }
    option.append(text);
    option.addEventListener('click', () => { void choose(id); });
    return option;
  }

  panel.addEventListener('cancel', (event) => {
    event.preventDefault();
    leave();
  });

  return {
    open({ site, speaker, guidance, checkResult }) {
      const writing = residents[site];
      current = { site, guidance, writing, response: guidance, resolved: checkResult ? readRoll(checkResult) : null };
      heading.textContent = speaker;
      choices.replaceChildren();
      if (writing) {
        choices.append(button('history', writing.historyChoice));
        if (onRoll) choices.append(button('check', writing.check.choice, writing.check));
        choices.append(button('advice', 'What should I do next?'));
      }
      choices.append(button('leave', 'Leave'));
      render();
      if (!panel.open) panel.showModal();
      choices.querySelector('button')?.focus({ preventScroll: true });
    },
    setSpoken(text) {
      if (!current) return;
      current.spoken = text ?? undefined;
      render();
    },
    close,
    get active() { return panel.open; },
  };
}
