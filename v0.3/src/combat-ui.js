import './combat-ui.css';
import { residents } from './resident-writing.js';

const commands = [
  ['attack', 'Attack', 'F', 'offense', 'Spend an action to attack the opponent in an adjacent hex.'],
  ['dash', 'Dash', '2', 'movement', 'Spend an action to add your speed to this turn’s movement.'],
  ['disengage', 'Disengage', '3', 'movement', 'Spend an action to avoid provoking opportunity attacks for the rest of the turn.'],
  ['dodge', 'Dodge', '4', 'defense', 'Spend an action to make attacks you can see harder to land until your next turn.'],
  ['stand', 'Stand', '5', 'movement', 'Spend half your movement speed to stand from prone.'],
];

const grappleCommands = [
  ['grapple', 'Grapple', 'canGrapple', 'control', 'Spend your action to try to hold this opponent.'],
  ['release', 'Release', 'holding', 'control', 'Release your hold for free.'],
  ['escape', 'Break free', 'canEscape', 'defense', 'Spend your action to try to escape the hold.', 'break-free'],
  ['subdue', 'Subdue', 'canSubdue', 'control', 'Make a melee attack. A finishing blow leaves them unconscious.'],
];

const shortcuts = {
  KeyF: 'attack',
  Digit1: 'attack',
  Digit2: 'dash',
  Digit3: 'disengage',
  Digit4: 'dodge',
  Digit5: 'stand',
  Enter: 'end',
};

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function combatIconSource(name) {
  return import.meta.env.BASE_URL + 'icons/' + name + '.png';
}

function combatIcon(name) {
  const image = element('img', 'combat-icon');
  image.src = combatIconSource(name);
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  image.draggable = false;
  return image;
}

function write(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function initiativeEntry(side) {
  const item = element('li', 'combat-actor');
  item.dataset.combatant = side;
  const initiative = element('span', 'combat-actor-initiative');
  const body = element('div', 'combat-actor-body');
  const name = element('strong', 'combat-actor-name');
  const stats = element('span', 'combat-actor-stats');
  const hp = element('meter', 'combat-actor-health');
  hp.min = 0;
  body.append(name, stats, hp);
  item.append(initiative, body);
  return { item, initiative, name, stats, hp };
}

function updateActor(entry, actor, active) {
  const values = [actor.name, actor.initiative, actor.hp, actor.maxHp, actor.ac, active].join('|');
  if (entry.values === values) return;
  entry.values = values;
  write(entry.name, actor.name);
  write(entry.initiative, String(actor.initiative));
  entry.initiative.setAttribute('aria-label', `Initiative ${actor.initiative}`);
  write(entry.stats, `HP ${actor.hp} / ${actor.maxHp} · AC ${actor.ac}`);
  entry.hp.max = actor.maxHp;
  entry.hp.value = actor.hp;
  entry.hp.setAttribute('aria-label', `${actor.name} health`);
  entry.item.classList.toggle('is-active', active);
  if (active) entry.item.setAttribute('aria-current', 'true');
  else entry.item.removeAttribute('aria-current');
}

function createAction(action, title, key, tone, help, run, iconName = action) {
  const button = element('button', 'combat-command');
  button.type = 'button';
  button.dataset.combatAction = action;
  button.dataset.actionTone = tone;
  button.title = help;
  if (key) button.setAttribute('aria-keyshortcuts', key);
  const label = element('span', '', title);
  const icon = combatIcon(iconName);
  button.append(icon, label);
  if (key) {
    const shortcut = element('kbd', '', key === 'Enter' ? '↵' : key);
    shortcut.setAttribute('aria-hidden', 'true');
    button.append(shortcut);
  }
  button.addEventListener('click', () => run(action));
  return { button, label, icon };
}

function disclosure(id, label, tone, icon, command = false) {
  const menu = element('details', id);
  menu.id = id;
  menu.name = 'combat-overlay';
  const toggle = element('summary', command ? 'combat-command' : '');
  toggle.dataset.actionTone = tone;
  toggle.append(combatIcon(icon), element('span', '', label));
  menu.append(toggle);
  menu.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || !menu.open) return;
    event.preventDefault();
    event.stopPropagation();
    menu.open = false;
    toggle.focus({ preventScroll: true });
  });
  return { menu, toggle };
}

function createSpellMenu(act) {
  const { menu } = disclosure('combat-spells', 'Spells', 'magic', 'spellbook', true);
  const list = element('div', 'combat-spell-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Combat spells');
  const slots = element('p', 'combat-spell-slots');
  const buttons = new Map();

  function addSpell(spell) {
    const { id: action, name: title, target } = spell;
    const button = element('button', 'combat-spell-action');
    button.type = 'button';
    button.dataset.combatAction = action;
    button.dataset.actionTone = target === 'self' ? 'recovery' : 'magic';
    const label = element('strong', '', title);
    const description = element('span', '');
    const reason = element('span', 'combat-spell-reason');
    label.id = action + '-title';
    description.id = action + '-description';
    reason.id = action + '-reason';
    button.setAttribute('aria-labelledby', label.id);
    button.setAttribute('aria-describedby', `${description.id} ${reason.id}`);
    const text = element('span', 'combat-spell-text');
    text.append(label, description, reason);
    button.append(combatIcon(action), text);
    button.addEventListener('click', () => {
      menu.open = false;
      act(action);
    });
    const row = { button, description, reason };
    buttons.set(action, row);
    list.insertBefore(button, slots);
    return row;
  }

  function update({ spells, spellSlots, maxSpellSlots, enemy, targetRangeHexes }) {
    for (const spell of spells) {
      const { button, description, reason } = buttons.get(spell.id) ?? addSpell(spell);
      const cost = spell.level === 0 ? 'Cantrip' : '1 level 1 slot';
      const range = spell.target === 'self' ? 'Self' : `Within ${spell.rangeHexes} hexes`;
      write(description, `1 action · ${cost} · ${range}. ${spell.summary}`);
      button.disabled = !spell.available;
      reason.hidden = !spell.reason;
      write(reason, spell.reason || '');
    }
    const distance = `${targetRangeHexes} ${targetRangeHexes === 1 ? 'hex' : 'hexes'} away`;
    write(slots, `Level 1 slots ${spellSlots} / ${maxSpellSlots} · ${enemy.name} ${distance}`);
  }

  list.append(slots);
  menu.append(list);
  return { menu, update };
}

function contextFor(encounter, playerTurn, move) {
  const { phase, enemy, player, canAttack, moving, hint } = encounter;
  if (phase === 'victory') {
    const writing = residents[encounter.residentSite];
    const outcome = enemy.stable ? 'unconscious' : enemy.dead ? 'dead' : '';
    return writing?.responses[outcome] ?? `${enemy.name} defeated.`;
  }
  if (phase === 'defeat') return player.stable ? 'The traveler is stable at 0 HP.' : 'The traveler fell.';
  if (player.hp === 0) {
    if (player.stable) return 'Stable at 0 HP.';
    return `Death saves · ${player.deathSuccesses ?? 0} succeeded, ${player.deathFailures ?? 0} failed.`;
  }
  if (!playerTurn) return `${enemy.name} is taking a turn.`;
  if (moving) return 'Moving…';
  if (move) return `Move ${move.hexes} ${move.hexes === 1 ? 'hex' : 'hexes'} · ${player.remainingHexes - move.hexes} left`;
  if (hint) return hint;
  if (encounter.grappled) return 'Grappled. Use Tactics to break free.';
  if (encounter.holding) return `Holding ${enemy.name}. Release between steps for free.`;
  if (player.prone) return `Prone. Stand for ${encounter.standHexes} movement.`;
  if (!player.action) return player.remainingHexes > 0 ? 'You can still move before ending your turn.' : 'End your turn.';
  if (!canAttack && (encounter.canSacredFlame || encounter.canGuidingBolt))
    return 'Cast from here or step into melee reach.';
  if (!canAttack) return 'Move to a hex beside your opponent to attack.';
  return '';
}

export function createCombatUI(root, { act }) {
  const panel = element('section', 'turn-combat');
  panel.id = 'turn-combat';
  panel.setAttribute('aria-label', 'Turn-based combat');
  panel.hidden = true;

  const initiative = element('div', 'combat-initiative');
  initiative.id = 'combat-initiative';
  const roundLabel = element('span', 'combat-round');
  const order = element('ol', 'combat-order');
  order.setAttribute('aria-label', 'Initiative order');
  const actors = { player: initiativeEntry('player'), enemy: initiativeEntry('enemy') };
  initiative.append(roundLabel, order);

  const dock = element('div', 'combat-dock');
  const tools = element('div', 'combat-tools');
  const spellMenu = createSpellMenu(act);
  const { menu: log, toggle: logToggle } = disclosure('combat-log', 'Combat log', 'record', 'combat-log');
  logToggle.setAttribute('aria-label', 'Combat log');
  const history = element('ol', 'combat-log-entries');
  log.append(history);
  tools.append(log);

  const turnState = element('div', 'combat-turn-state');
  const turnLabel = element('strong', 'combat-turn-label');
  turnLabel.setAttribute('aria-live', 'polite');
  const movement = element('span', 'combat-resource combat-movement');
  const actionStatus = element('span', 'combat-resource');
  const reactionStatus = element('span', 'combat-resource');
  turnState.append(turnLabel, movement, actionStatus);

  const actionBar = element('div', 'combat-actions');
  actionBar.id = 'combat-actions';
  actionBar.setAttribute('role', 'group');
  actionBar.setAttribute('aria-label', 'Turn actions');
  const { menu: tactics, toggle: tacticsToggle } = disclosure('combat-tactics', 'Tactics', 'movement', 'options', true);
  const tacticList = element('div', 'combat-tactic-list');
  tacticList.setAttribute('role', 'group');
  tacticList.setAttribute('aria-label', 'Combat tactics');
  const useTactic = (action) => { tactics.open = false; act(action); };
  const actions = Object.fromEntries(commands.map((command) =>
    [command[0], createAction(...command, command[0] === 'attack' ? act : useTactic)]));
  actions.end = createAction('end', 'End turn', 'Enter', 'turn', 'Let the next combatant take a turn.',
    (action) => act(panel.dataset.phase === 'victory' ? 'continue' : action), 'end-turn');
  actions.end.button.classList.add('combat-primary');
  actions.retry = createAction('retry', 'Retry encounter', '', 'turn', 'Return to the encounter checkpoint.', act);
  actions.retry.button.classList.add('combat-primary');
  const grappleActions = grappleCommands.map(([action, label, available, tone, help, icon]) => ({
    button: createAction(action, label, '', tone, help, useTactic, icon).button,
    available,
  }));
  tacticList.append(...commands.slice(1).map(([id]) => actions[id].button),
    ...grappleActions.map(({ button }) => button), reactionStatus);
  tactics.append(tacticList);
  actionBar.append(actions.attack.button, spellMenu.menu, tactics, actions.end.button, actions.retry.button);

  const notes = element('div', 'combat-notes');
  const context = element('p', 'combat-context');
  context.id = 'combat-context';
  const latest = element('p', 'combat-latest');
  latest.id = 'combat-latest';
  latest.setAttribute('role', 'status');
  latest.setAttribute('aria-live', 'polite');
  notes.append(context, latest);
  dock.append(tools, turnState, actionBar, notes);
  panel.append(initiative, dock);
  root.append(panel);

  let previousOrder = '';
  let previousLog = '';
  let latestEvent = '';
  let voiceCaptionTimer;
  let displayed;
  let preview;

  function updateContext() {
    if (!displayed) return;
    const playerTurn = displayed.phase === 'active' && displayed.turn === 'player';
    const move = preview && playerTurn && displayed.cells.find(({ q, r }) => q === preview.q && r === preview.r);
    write(context, contextFor(displayed, playerTurn, move));
  }

  function previewMove(hex) {
    if (hex?.q === preview?.q && hex?.r === preview?.r) return;
    preview = hex;
    updateContext();
  }

  function setVoiceCaption(text) {
    clearTimeout(voiceCaptionTimer);
    voiceCaptionTimer = undefined;
    write(latest, text || latestEvent);
    if (text) voiceCaptionTimer = setTimeout(() => setVoiceCaption(''), 4500);
  }

  function update(encounter) {
    displayed = encounter;
    const visible = !!encounter && encounter.phase !== 'inactive';
    panel.hidden = !visible;
    root.classList.toggle('turn-combat-active', visible);
    if (!visible) {
      log.open = false;
      spellMenu.menu.open = false;
      tactics.open = false;
      preview = null;
      if (voiceCaptionTimer) setVoiceCaption('');
      return;
    }

    const { phase, turn, round, player, enemy, canAttack, moving } = encounter;
    panel.dataset.phase = phase;
    const active = phase === 'active';
    if (!active && voiceCaptionTimer) setVoiceCaption('');
    const playerTurn = active && turn === 'player';
    const canAct = playerTurn && player.hp > 0 && !moving;
    spellMenu.menu.hidden = !active || !encounter.spells?.length;
    if (spellMenu.menu.hidden) spellMenu.menu.open = false;
    else spellMenu.update(encounter);
    const orderKey = encounter.order.join(',');
    if (orderKey !== previousOrder) {
      order.replaceChildren(...encounter.order.map((side) => actors[side].item));
      previousOrder = orderKey;
    }
    updateActor(actors.player, player, playerTurn);
    updateActor(actors.enemy, enemy, active && turn === 'enemy');
    write(roundLabel, `Round ${round}`);
    write(turnLabel, playerTurn ? 'Your turn' : active ? 'Enemy turn' : 'Combat ended');
    for (const slot of [movement, actionStatus, reactionStatus]) slot.hidden = !active;
    if (active) {
      const hexes = player.remainingHexes;
      write(movement, `${hexes} ${hexes === 1 ? 'hex' : 'hexes'} left`);
      write(actionStatus, player.action ? 'Action ready' : 'Action spent');
      write(reactionStatus, player.reaction ? 'Reaction ready' : 'Reaction spent');
      actionStatus.classList.toggle('is-spent', !player.action);
      reactionStatus.classList.toggle('is-spent', !player.reaction);
    }

    for (const [action] of commands) {
      const button = actions[action].button;
      button.hidden = !active || (action === 'stand' && !player.prone);
      button.disabled = !canAct || (action === 'stand' ? player.remainingHexes < encounter.standHexes
        : !player.action || (action === 'attack' && !canAttack) ||
          (encounter.grappled && (action === 'dash' || action === 'dodge')));
    }
    for (const { button, available } of grappleActions) {
      button.hidden = !active || !encounter[available];
      button.disabled = moving;
    }
    tactics.hidden = !active;
    if (!active) tactics.open = false;
    tacticsToggle.dataset.actionTone = encounter.grappled || player.prone ? 'defense' : 'movement';
    actionBar.classList.toggle('is-outcome', !active);
    actions.end.button.hidden = phase === 'defeat';
    actions.end.button.disabled = active && (!playerTurn || moving);
    write(actions.end.label, phase === 'victory' ? 'Continue' : 'End turn');
    const endIcon = combatIconSource(phase === 'victory' ? 'exit' : 'end-turn');
    if (actions.end.icon.getAttribute('src') !== endIcon) actions.end.icon.src = endIcon;
    actions.end.button.title = phase === 'victory' ? 'Return to exploring the Vale.' : 'Let the next combatant take a turn.';
    actions.retry.button.hidden = phase !== 'defeat';
    updateContext();

    const entries = (encounter.log ?? []).map((event) => typeof event === 'string' ? event : event.message);
    const oath = enemy.name === 'Barrow sentinel'
      ? '“At flood, bar the eastern span. Admit no cart until the bell.” The sentinel still serves its watch.' : '';
    const logKey = [oath, ...entries].join('\n');
    log.hidden = !oath && entries.length === 0;
    if (logKey !== previousLog) {
      const recent = entries.slice(-12).reverse();
      if (oath) recent.unshift(oath);
      history.replaceChildren(...recent.map((line) => element('li', '', line)));
      latestEvent = entries.at(-1) ?? '';
      if (!voiceCaptionTimer) write(latest, latestEvent);
      previousLog = logKey;
    }
  }

  function handleKey(event) {
    if (panel.hidden || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return false;
    if (event.target instanceof HTMLElement && (event.target.isContentEditable ||
        event.target.matches('input, textarea, select') ||
        event.target.closest('#combat-spells, #combat-tactics, #combat-log') ||
        (event.code === 'Enter' && event.target.closest('button, summary, a')))) return false;
    const action = shortcuts[event.code];
    if (!action) return false;
    if (!event.repeat) {
      const button = actions[action].button;
      if (!button.hidden && !button.disabled) button.click();
    }
    event.preventDefault();
    return true;
  }

  return { update, handleKey, setVoiceCaption, previewMove };
}
