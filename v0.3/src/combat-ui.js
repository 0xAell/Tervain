import './combat-ui.css';
import { residents } from './resident-writing.js';

const commands = [
  ['attack', 'Attack', 'F', 'offense', 'Spend an action to make a melee weapon attack within 5 ft.'],
  ['dash', 'Dash', '2', 'movement', 'Spend an action to gain extra movement equal to your speed.'],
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

const spells = [
  ['sacred-flame', 'Sacred Flame', 'canSacredFlame', 'magic',
    'Action · Cantrip · 60 ft · DC 12 Dexterity save or 1d8 radiant'],
  ['guiding-bolt', 'Guiding Bolt', 'canGuidingBolt', 'magic',
    'Action · Level 1 · 120 ft · +4 attack, 4d6 radiant. The next attack against the target has advantage before your next turn ends.'],
  ['cure-wounds', 'Cure Wounds', 'canCureWounds', 'recovery',
    'Action · Level 1 · Self · Heal 1d8 + 2 HP'],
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

function createSpellMenu(act) {
  const menu = element('details', 'combat-spells');
  menu.id = 'combat-spells';
  menu.name = 'combat-overlay';
  const toggle = element('summary', '');
  toggle.dataset.actionTone = 'magic';
  toggle.append(combatIcon('spellbook'), element('span', '', 'Spells'));
  const list = element('div', 'combat-spell-list');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Combat spells');
  const slots = element('p', 'combat-spell-slots');
  const buttons = spells.map(([action, title, availability, tone, help]) => {
    const button = element('button', 'combat-spell-action');
    button.type = 'button';
    button.dataset.combatAction = action;
    button.dataset.actionTone = tone;
    const label = element('strong', '', title);
    const description = element('span', '', help);
    label.id = action + '-title';
    description.id = action + '-description';
    button.setAttribute('aria-labelledby', label.id);
    button.setAttribute('aria-describedby', description.id);
    const text = element('span', 'combat-spell-text');
    text.append(label, description);
    button.append(combatIcon(action), text);
    button.addEventListener('click', () => {
      menu.open = false;
      act(action);
    });
    return { button, availability };
  });
  list.append(...buttons.map(({ button }) => button), slots);
  menu.append(toggle, list);
  menu.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || !menu.open) return;
    event.preventDefault();
    event.stopPropagation();
    menu.open = false;
    toggle.focus({ preventScroll: true });
  });

  return { menu, slots, buttons };
}

function contextFor(encounter, playerTurn) {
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
  if (hint) return hint;
  if (encounter.grappled) return 'Grappled · movement is 0 ft.';
  if (encounter.holding) return `Holding ${enemy.name}. Release between steps for free.`;
  if (player.prone) return 'Prone · standing costs 15 ft of movement.';
  if (!player.action) return 'Action spent.';
  if (!canAttack && (encounter.canSacredFlame || encounter.canGuidingBolt))
    return 'Cast from here or move into melee.';
  if (!canAttack) return 'Move within 5 ft to attack.';
  return `${enemy.name} is within melee reach.`;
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
  const log = element('details', 'combat-history');
  log.id = 'combat-log';
  log.name = 'combat-overlay';
  const logToggle = element('summary', '');
  logToggle.dataset.actionTone = 'record';
  logToggle.setAttribute('aria-label', 'Combat log');
  logToggle.append(combatIcon('combat-log'), element('span', '', 'Combat log'));
  const history = element('ol', 'combat-log-entries');
  log.append(logToggle, history);
  tools.append(spellMenu.menu, log);

  const turnState = element('div', 'combat-turn-state');
  const turnLabel = element('strong', 'combat-turn-label');
  turnLabel.setAttribute('aria-live', 'polite');
  const movement = element('span', 'combat-resource combat-movement');
  const actionStatus = element('span', 'combat-resource');
  const reactionStatus = element('span', 'combat-resource');
  turnState.append(turnLabel, movement, actionStatus, reactionStatus);

  const actionBar = element('div', 'combat-actions');
  actionBar.id = 'combat-actions';
  actionBar.setAttribute('role', 'group');
  actionBar.setAttribute('aria-label', 'Turn actions');
  const actions = Object.fromEntries(commands.map((command) =>
    [command[0], createAction(...command, act)]));
  actions.end = createAction('end', 'End turn', 'Enter', 'turn', 'Let the next combatant take a turn.',
    (action) => act(panel.dataset.phase === 'victory' ? 'continue' : action), 'end-turn');
  actions.end.button.classList.add('combat-primary');
  actions.retry = createAction('retry', 'Retry encounter', '', 'turn', 'Return to the encounter checkpoint.', act);
  actions.retry.button.classList.add('combat-primary');
  actionBar.append(...Object.values(actions).map(({ button }) => button));

  const grappleBar = element('div', 'combat-grapple-actions');
  grappleBar.setAttribute('role', 'group');
  grappleBar.setAttribute('aria-label', 'Grappling and nonlethal actions');
  const grappleActions = grappleCommands.map(([action, label, available, tone, help, icon]) => ({
    button: createAction(action, label, '', tone, help, act, icon).button,
    available,
  }));
  grappleBar.hidden = true;
  grappleBar.append(...grappleActions.map(({ button }) => button));

  const notes = element('div', 'combat-notes');
  const context = element('p', 'combat-context');
  context.id = 'combat-context';
  const latest = element('p', 'combat-latest');
  latest.id = 'combat-latest';
  latest.setAttribute('role', 'status');
  latest.setAttribute('aria-live', 'polite');
  notes.append(context, latest);
  dock.append(tools, grappleBar, turnState, actionBar, notes);
  panel.append(initiative, dock);
  root.append(panel);

  let previousOrder = '';
  let previousLog = '';
  let latestEvent = '';
  let voiceCaptionTimer;

  function setVoiceCaption(text) {
    clearTimeout(voiceCaptionTimer);
    voiceCaptionTimer = undefined;
    write(latest, text || latestEvent);
    if (text) voiceCaptionTimer = setTimeout(() => setVoiceCaption(''), 4500);
  }

  function update(encounter) {
    const visible = !!encounter && encounter.phase !== 'inactive';
    panel.hidden = !visible;
    root.classList.toggle('turn-combat-active', visible);
    if (!visible) {
      log.open = false;
      spellMenu.menu.open = false;
      if (voiceCaptionTimer) setVoiceCaption('');
      return;
    }

    const { phase, turn, round, player, enemy, canAttack, moving } = encounter;
    panel.dataset.phase = phase;
    const active = phase === 'active';
    if (!active && voiceCaptionTimer) setVoiceCaption('');
    const playerTurn = active && turn === 'player';
    const canAct = playerTurn && player.hp > 0 && !moving;
    spellMenu.menu.hidden = !active || encounter.maxSpellSlots == null;
    if (spellMenu.menu.hidden) spellMenu.menu.open = false;
    else {
      for (const { button, availability } of spellMenu.buttons) button.disabled = !encounter[availability];
      write(spellMenu.slots, `Level 1 slots · ${encounter.spellSlots} / ${encounter.maxSpellSlots}`);
    }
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
      write(movement, `Move ${player.remainingFeet} ft`);
      write(actionStatus, player.action ? 'Action ready' : 'Action spent');
      write(reactionStatus, player.reaction ? 'Reaction ready' : 'Reaction spent');
      actionStatus.classList.toggle('is-spent', !player.action);
      reactionStatus.classList.toggle('is-spent', !player.reaction);
    }

    for (const [action] of commands) {
      const button = actions[action].button;
      button.hidden = !active || (action === 'stand' && !player.prone);
      button.disabled = !canAct || (action === 'stand' ? player.remainingFeet < 15
        : !player.action || (action === 'attack' && !canAttack));
    }
    for (const { button, available } of grappleActions) {
      button.hidden = !active || !encounter[available];
      button.disabled = moving;
    }
    grappleBar.hidden = grappleActions.every(({ button }) => button.hidden);
    actionBar.classList.toggle('has-stand', !actions.stand.button.hidden);
    actionBar.classList.toggle('is-outcome', !active);
    actions.end.button.hidden = phase === 'defeat';
    actions.end.button.disabled = active && (!playerTurn || moving);
    write(actions.end.label, phase === 'victory' ? 'Continue' : 'End turn');
    const endIcon = combatIconSource(phase === 'victory' ? 'exit' : 'end-turn');
    if (actions.end.icon.getAttribute('src') !== endIcon) actions.end.icon.src = endIcon;
    actions.end.button.title = phase === 'victory' ? 'Return to exploring the Vale.' : 'Let the next combatant take a turn.';
    actions.retry.button.hidden = phase !== 'defeat';
    write(context, contextFor(encounter, playerTurn));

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
        event.target.closest('#combat-spells') ||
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

  return { update, handleKey, setVoiceCaption };
}
