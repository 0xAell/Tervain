import './combat-ui.css';
import { residents } from './resident-writing.js';
import { portraitSvg } from './portraits.js';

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

const effectNames = {
  attack: 'Attack',
  opportunity: 'Opportunity attack',
  'ally-bow': 'Ally’s shortbow',
  'ally-sling': 'Ally’s sling',
  'sacred-flame': 'Sacred Flame',
  'guiding-bolt': 'Guiding Bolt',
  'cure-wounds': 'Cure Wounds',
  grapple: 'Grapple',
  escape: 'Break free',
  release: 'Release',
};

function describeEffect(effect, healthChange) {
  const { kind, actor, hit, critical } = effect;
  const name = effectNames[kind];
  if (!name) return null;
  const source = actor === 'enemy' ? `Foe · ${name}` : name;
  if (!hit) {
    const result = { grapple: 'Failed', escape: 'Failed', 'sacred-flame': 'Evaded' }[kind] ?? 'Missed';
    return { text: `${source} · ${result}`, tone: 'neutral' };
  }
  if (kind === 'release' || kind === 'escape' || kind === 'grapple') {
    const result = { release: 'Released', escape: 'Escaped', grapple: 'Held' }[kind];
    return { text: `${source} · ${result}`, tone: actor === 'enemy' ? 'offense' : 'control' };
  }
  if (kind === 'cure-wounds') return { text: `${source} · ${healthChange ? `+${healthChange} HP` : 'Healed'}`, tone: 'recovery' };
  const change = healthChange ? ` · −${healthChange} HP` : '';
  return { text: `${source} · ${critical ? 'Critical hit' : 'Hit'}${change}`, tone: actor === 'enemy' ? 'offense' : 'impact' };
}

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
  const portrait = element('span', 'combat-actor-portrait');
  portrait.setAttribute('aria-hidden', 'true');
  const initiative = element('span', 'combat-actor-initiative');
  const body = element('div', 'combat-actor-body');
  const name = element('strong', 'combat-actor-name');
  const stats = element('span', 'combat-actor-stats');
  const equipment = element('span', 'combat-actor-equipment');
  const hp = element('meter', 'combat-actor-health');
  hp.min = 0;
  body.append(name, stats, equipment, hp);
  item.append(portrait, initiative, body);
  return { item, portrait, initiative, name, stats, equipment, hp };
}

function updateActor(entry, actor, active) {
  const values = [actor.name, actor.initiative, actor.hp, actor.maxHp, actor.ac, actor.equipment, actor.athletics, actor.initiativeRoll, actor.initiativeModifier, active].join('|');
  if (entry.values === values) return;
  entry.values = values;
  const side = entry.item.dataset.combatant;
  const mood = actor.hp / Math.max(1, actor.maxHp) <= 0.4 ? 'worried' : side === 'enemy' ? 'stern' : 'neutral';
  const portraitKey = `${actor.name}|${mood}`;
  if (entry.portraitKey !== portraitKey) {
    entry.portraitKey = portraitKey;
    entry.portrait.innerHTML = portraitSvg(actor.name, mood);
  }
  write(entry.name, actor.name);
  write(entry.initiative, String(actor.initiative));
  const modifier = actor.initiativeModifier;
  const initiative = Number.isInteger(actor.initiativeRoll) && Number.isInteger(modifier)
    ? `Initiative · d20 ${actor.initiativeRoll} ${modifier < 0 ? '−' : '+'} ${Math.abs(modifier)} = ${actor.initiative}`
    : `Initiative ${actor.initiative}`;
  entry.initiative.title = initiative;
  entry.initiative.setAttribute('aria-label', initiative);
  write(entry.stats, `${actor.hp}/${actor.maxHp} HP · ${actor.ac} AC`);
  entry.stats.setAttribute('aria-label', `${actor.hp} of ${actor.maxHp} hit points, armor class ${actor.ac}`);
  write(entry.equipment, actor.equipment || '');
  entry.equipment.title = actor.athletics != null ? `${actor.equipment} · Athletics ${actor.athletics >= 0 ? '+' : ''}${actor.athletics}` : '';
  entry.equipment.hidden = !actor.equipment;
  entry.hp.max = actor.maxHp;
  entry.hp.value = actor.hp;
  entry.item.style.setProperty('--health-ratio', String(actor.hp / actor.maxHp));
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
  const { menu, toggle } = disclosure('combat-spells', 'Spells', 'magic', 'spellbook', true);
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
      toggle.focus({ preventScroll: true });
      act(action);
    });
    const row = { button, description, reason };
    buttons.set(action, row);
    list.insertBefore(button, slots);
    return row;
  }

  function update({ spells, spellSlots, maxSpellSlots, targetRangeHexes }) {
    for (const spell of spells) {
      const { button, description, reason } = buttons.get(spell.id) ?? addSpell(spell);
      const cost = spell.level === 0 ? 'Cantrip' : '1 spell slot';
      const range = spell.target === 'self' ? 'Self' : `Within ${spell.rangeHexes} hexes`;
      write(description, `${cost} · ${range}. ${spell.summary}`);
      button.title = 'Costs 1 action.';
      button.disabled = !spell.available;
      reason.hidden = !spell.reason;
      write(reason, spell.reason || '');
    }
    const distance = `${targetRangeHexes} ${targetRangeHexes === 1 ? 'hex' : 'hexes'}`;
    write(slots, `Level 1 slots ${spellSlots}/${maxSpellSlots} · Target ${distance} away`);
  }

  list.append(slots);
  menu.append(list);
  return { menu, toggle, update };
}

function contextFor(encounter, playerTurn, move) {
  const { phase, enemy, player, canAttack, moving, hint } = encounter;
  if (phase === 'victory') {
    const writing = residents[encounter.residentSite];
    const outcome = enemy.stable ? 'unconscious' : enemy.dead ? 'dead' : '';
    return writing?.responses[outcome] ?? `${enemy.name} defeated.`;
  }
  if (phase === 'defeat') return player.stable ? 'You come to after four hours, still hurt.' : 'Eight hours pass before you wake on the west bank.';
  if (player.hp === 0) {
    if (player.stable) return 'Stable at 0 HP.';
    return `Death saves · ${player.deathSuccesses ?? 0} succeeded, ${player.deathFailures ?? 0} failed.`;
  }
  if (!playerTurn) return enemy.name + ' is taking a turn.';
  if (moving) return 'Moving…';
  if (move) return `Move ${move.hexes} ${move.hexes === 1 ? 'hex' : 'hexes'} · ${player.remainingHexes - move.hexes} left` +
    (move.provokes ? ' · Provokes a reaction attack' : '');
  if (hint) return hint;
  if (encounter.canWithdraw) return 'You can get away. Withdraw under Tactics.';
  if (encounter.grappled) return encounter.canEscape ? 'Grappled. Break free under Tactics.' :
    'Grappled. You need an action to break free.';
  if (encounter.holding) return `Holding ${enemy.name}. Release is free.`;
  if (player.prone) return `Prone. Stand costs ${encounter.standHexes} movement.`;
  if (!player.action) return player.remainingHexes > 0 ? 'Action spent. You can still move.' : 'Action spent. End your turn.';
  if (!canAttack) {
    const next = encounter.spells?.some(spell => spell.target === 'enemy' && spell.available)
      ? 'You can cast from here.' : encounter.cells.length ? 'Choose a highlighted hex to move.' : 'End your turn.';
    return [encounter.attackBlock, next].filter(Boolean).join(' ');
  }
  return Number.isInteger(encounter.strikeChance) ? `${encounter.strikeChance}% chance to hit with your weapon` : '';
}

export function createCombatUI(root, { act, onInspectEnemy, previewEnemySpell }) {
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
  const inspectEnemy = element('button', 'combat-inspect-enemy');
  inspectEnemy.type = 'button';
  inspectEnemy.setAttribute('aria-controls', 'enemy-assessment');
  inspectEnemy.append(combatIcon('insight'));
  inspectEnemy.addEventListener('click', onInspectEnemy);
  actors.enemy.item.append(inspectEnemy);
  initiative.append(roundLabel, order);

  const dock = element('div', 'combat-dock');
  const tools = element('div', 'combat-tools');
  const spellMenu = createSpellMenu(act);
  const { menu: log, toggle: logToggle } = disclosure('combat-log', 'Rolls', 'record', 'combat-log');
  logToggle.setAttribute('aria-label', 'Combat log');
  const history = element('ol', 'combat-log-entries');
  log.append(history);
  tools.append(log);

  const header = element('div', 'combat-header');
  const turnState = element('div', 'combat-turn-state');
  const turnLabel = element('strong', 'combat-turn-label');
  turnLabel.setAttribute('aria-live', 'polite');
  const movement = element('span', 'combat-resource combat-movement');
  const actionStatus = element('span', 'combat-resource');
  const reactionStatus = element('span', 'combat-resource');
  turnState.append(turnLabel, movement, actionStatus);
  header.append(turnState, tools);

  const actionBar = element('div', 'combat-actions');
  actionBar.id = 'combat-actions';
  actionBar.setAttribute('role', 'group');
  actionBar.setAttribute('aria-label', 'Turn actions');
  const { menu: tactics, toggle: tacticsToggle } = disclosure('combat-tactics', 'Tactics', 'movement', 'options', true);
  const tacticList = element('div', 'combat-tactic-list');
  tacticList.setAttribute('role', 'group');
  tacticList.setAttribute('aria-label', 'Combat tactics');
  const useTactic = (action) => {
    if (tactics.open) {
      tactics.open = false;
      tacticsToggle.focus({ preventScroll: true });
    }
    act(action);
  };
  const actions = Object.fromEntries(commands.map((command) =>
    [command[0], createAction(...command, command[0] === 'attack' ? act : useTactic)]));
  actions.end = createAction('end', 'End turn', 'Enter', 'turn', 'Let the next combatant take a turn.',
    (action) => {
      tactics.open = false;
      spellMenu.menu.open = false;
      act(panel.dataset.phase === 'victory' ? 'continue' : action);
    }, 'end-turn');
  actions.retry = createAction('retry', 'Get back up', '', 'recovery', 'Time passes. Your wounds and spent magic remain.', act);
  actions.loot = createAction('loot', 'Loot', 'F', 'storage', 'Walk to the body and take what fits in your pack.', act, 'inventory');
  actions.withdraw = createAction('withdraw', 'Withdraw', '', 'movement', 'Fall back to safety to leave the encounter.', useTactic, 'exit');
  actions.retry.button.classList.add('combat-emphasis');
  const grappleActions = grappleCommands.map(([action, label, available, tone, help, icon]) => ({
    button: createAction(action, label, '', tone, help, useTactic, icon).button,
    available,
  }));
  tacticList.append(...commands.slice(1).map(([id]) => actions[id].button),
    ...grappleActions.map(({ button }) => button), actions.withdraw.button, reactionStatus);
  tactics.append(tacticList);
  actionBar.append(actions.attack.button, spellMenu.menu, tactics, actions.loot.button, actions.end.button, actions.retry.button);

  const context = element('p', 'combat-context');
  context.id = 'combat-context';
  const latest = element('p', 'combat-latest');
  latest.id = 'combat-latest';
  latest.setAttribute('role', 'status');
  const spoken = element('span', 'combat-caption');
  const resultLabel = element('span', 'combat-resolution');
  latest.append(spoken, resultLabel);
  latest.hidden = true;
  initiative.append(latest);
  dock.append(header, actionBar, context);
  panel.append(initiative, dock);
  root.append(panel);

  let previousOrder = '';
  let previousLog = '';
  let resolution;
  let resolutionTimer;
  let caption = '';
  let voiceCaptionTimer;
  let displayed;
  let availableLoot;
  let preview, confirmTouch = false;

  function updateContext() {
    if (!displayed) return;
    const playerTurn = displayed.phase === 'active' && displayed.turn === 'player';
    const move = preview && playerTurn && displayed.cells.find(({ q, r }) => q === preview.q && r === preview.r);
    let hint = contextFor(displayed, playerTurn, move);
    if (move && displayed.player.action && !displayed.moving) {
      const bolt = displayed.spellSlots > 0;
      const cover = previewEnemySpell(move.q, move.r, bolt ? 'guiding-bolt' : 'sacred-flame');
      const position = cover === -2 ? 'Out of range' : cover < 0 ? 'Line of sight blocked'
        : !bolt ? 'Dexterity save, no cover bonus'
        : cover > 0 ? `Target has +${cover} AC from cover` : 'Clear shot';
      hint += ` · ${bolt ? 'Guiding Bolt' : 'Sacred Flame'} from there: ${position}`;
    }
    if (availableLoot && displayed.phase === 'victory') {
      const supplies = availableLoot.items.map(item => `${item.count} ${item.name}`).join(', ');
      const total = availableLoot.items.reduce((sum, item) => sum + item.count, 0);
      const room = availableLoot.takeable === 0 ? 'Pack full.' :
        availableLoot.takeable < total ? `${availableLoot.takeable} of ${total} fit in your pack.` : '';
      hint += ` ${supplies}. ${room}`.trimEnd();
    }
    write(context, move && confirmTouch ? hint + ' · Tap this hex again to move' : hint);
  }

  function previewMove(hex, tapAgain = false) {
    if (hex?.q === preview?.q && hex?.r === preview?.r && tapAgain === confirmTouch) return;
    preview = hex;
    confirmTouch = tapAgain;
    updateContext();
  }

  function updateLatest() {
    write(spoken, caption);
    write(resultLabel, resolution?.text || '');
    latest.dataset.resultTone = resolution?.tone || 'neutral';
    latest.hidden = !caption && !resolution;
  }

  function setVoiceCaption(text) {
    clearTimeout(voiceCaptionTimer);
    caption = text;
    updateLatest();
    voiceCaptionTimer = text ? setTimeout(() => setVoiceCaption(''), 4500) : undefined;
  }

  function showResolution(result) {
    clearTimeout(resolutionTimer);
    resolution = result;
    updateLatest();
    if (result) resolutionTimer = setTimeout(() => showResolution(null), 2600);
  }

  function update(encounter, loot = null, restored = false) {
    availableLoot = loot;
    const previous = displayed;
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
      if (resolution) showResolution(null);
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
    inspectEnemy.hidden = !active;
    inspectEnemy.setAttribute('aria-label', 'Inspect ' + enemy.name);
    inspectEnemy.title = 'Inspect ' + enemy.name;
    write(roundLabel, `Round ${round}`);
    write(turnLabel, playerTurn ? 'Your turn' : active ? 'Foe’s turn' : phase === 'victory' ? 'Victory' : 'Defeat');
    movement.hidden = actionStatus.hidden = !playerTurn || player.hp === 0;
    reactionStatus.hidden = !active;
    if (playerTurn) {
      const hexes = player.remainingHexes;
      write(movement, `${hexes} ${hexes === 1 ? 'hex' : 'hexes'} left`);
      write(actionStatus, player.action ? '1 action' : 'Action spent');
    }
    write(reactionStatus, player.reaction ? 'Reaction ready' : 'Reaction spent');

    for (const [action] of commands) {
      const button = actions[action].button;
      button.hidden = !active || (action === 'stand' && !player.prone);
      button.disabled = !canAct || (action === 'stand' ? player.remainingHexes < encounter.standHexes
        : !player.action || (action === 'attack' && !canAttack) ||
          (encounter.grappled && (action === 'dash' || action === 'dodge')));
    }
    actions.attack.button.title = encounter.attackBlock || commands[0][4];
    for (const { button, available } of grappleActions) {
      button.hidden = !active || !encounter[available];
      button.disabled = moving;
    }
    actions.withdraw.button.hidden = !playerTurn;
    actions.withdraw.button.disabled = !encounter.canWithdraw;
    actions.withdraw.button.title = encounter.residentSite < 0
      ? 'Fall back across the west end of the bridge to withdraw.'
      : 'Break free and put four hexes between you and your opponent.';
    tactics.hidden = !active;
    if (!active) tactics.open = false;
    tacticsToggle.dataset.actionTone = encounter.grappled || player.prone ? 'defense' : 'movement';
    actionBar.classList.toggle('is-outcome', !active);
    actions.end.button.hidden = phase === 'defeat';
    actions.end.button.disabled = active && (!playerTurn || moving);
    const recover = canAct && (encounter.canEscape || (player.prone && player.remainingHexes >= encounter.standHexes));
    const melee = canAct && canAttack && !recover;
    const cast = canAct && !melee && !recover && encounter.spells?.some(({ available }) => available);
    tacticsToggle.classList.toggle('combat-emphasis', recover || encounter.canWithdraw);
    actions.attack.button.classList.toggle('combat-emphasis', melee);
    spellMenu.toggle.classList.toggle('combat-emphasis', !!cast);
    actions.end.button.classList.toggle('combat-emphasis', phase === 'victory' || (canAct && !player.action));
    write(actions.end.label, phase === 'victory' ? 'Continue' : 'End turn');
    const endIcon = combatIconSource(phase === 'victory' ? 'exit' : 'end-turn');
    if (actions.end.icon.getAttribute('src') !== endIcon) actions.end.icon.src = endIcon;
    actions.end.button.title = phase === 'victory' ? 'Return to exploring the Vale.' : 'Let the next combatant take a turn.';
    actions.retry.button.hidden = phase !== 'defeat';
    actions.loot.button.hidden = phase !== 'victory' || !loot;
    actions.loot.button.disabled = loot?.takeable === 0;
    actions.loot.button.classList.toggle('combat-emphasis', !!loot?.takeable && phase === 'victory');
    if (loot?.takeable && phase === 'victory') actions.end.button.classList.remove('combat-emphasis');
    write(actions.retry.label, encounter.recoverLabel || 'Get back up');
    updateContext();

    if (active && !restored && previous?.phase !== 'active') {
      const first = encounter.order[0] === 'player' ? 'You act first.' : enemy.name + ' acts first.';
      showResolution({ text: 'Initiative · ' + first, tone: 'neutral' });
    } else if (previous?.phase === 'active') {
      const lastId = previous.effects?.at(-1)?.id ?? 0;
      const fresh = (encounter.effects ?? []).filter(({ id }) => id > lastId);
      const effect = fresh.at(-1);
      if (effect) {
        const change = fresh.length === 1 ? Math.abs(encounter[effect.target].hp - previous[effect.target].hp) : 0;
        showResolution(describeEffect(effect, change));
      }
    }

    const entries = (encounter.log ?? []).map((event) => typeof event === 'string' ? event : event.message);
    const oath = enemy.name === 'Barrow sentinel'
      ? '“At flood, bar the eastern span. Admit no cart until the bell.” The sentinel still serves its watch.' : '';
    const logKey = [oath, ...entries].join('\n');
    log.hidden = !oath && entries.length === 0;
    if (logKey !== previousLog) {
      const recent = entries.slice(-12).reverse();
      if (oath) recent.unshift(oath);
      history.replaceChildren(...recent.map((line) => element('li', '', line)));
      previousLog = logKey;
    }
  }

  function handleKey(event) {
    if (panel.hidden || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return false;
    if (event.target instanceof HTMLElement && (event.target.isContentEditable ||
        event.target.matches('input, textarea, select') ||
        event.target.closest('#combat-spells, #combat-tactics, #combat-log') ||
        (event.code === 'Enter' && event.target.closest('button, summary, a')))) return false;
    const action = event.code === 'KeyF' && displayed?.phase === 'victory' && !actions.loot.button.hidden
      ? 'loot' : shortcuts[event.code];
    if (!action) return false;
    if (!event.repeat) {
      const button = actions[action].button;
      if (!button.hidden && !button.disabled) button.click();
      else if (displayed.phase === 'active' && action === 'attack' && displayed.attackBlock)
        showResolution({ text: displayed.attackBlock, tone: 'neutral' });
    }
    event.preventDefault();
    return true;
  }

  function markInspected(inspected) {
    const expanded = String(!!inspected);
    if (inspectEnemy.getAttribute('aria-expanded') !== expanded) inspectEnemy.setAttribute('aria-expanded', expanded);
  }

  return { update, handleKey, setVoiceCaption, previewMove, inspectionHost: initiative, markInspected };
}
