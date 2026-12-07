import { actionIcon } from './action-icons.js';
import { rollText } from './check-result.js';
import './enemy-assessment.css';

export function enemyAt(hit) {
  if (hit?.guard) return 'sentinel';
  return hit?.site === 5 ? 'torren' : hit?.site === 6 ? 'mara' : null;
}

export function helperAt(hit) {
  if (hit?.site === 5) return 'torren';
  return ['guard', 'hunter'].includes(hit?.livingId) ? hit.livingId : null;
}

function node(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}

function line(el, text) {
  if (el.textContent !== text) el.textContent = text;
  el.hidden = !text;
}

function helperRank(person) {
  if (person.available) return 0;
  if (person.willing && !person.roll) return person.present ? 1 : 2;
  return 3;
}

function recommended(first, second) {
  return helperRank(first) - helperRank(second) ||
    (first.distanceHexes ?? Infinity) - (second.distanceHexes ?? Infinity);
}

export function createEnemyAssessment(core, onCheck) {
  const panel = node('section', 'enemy-assessment');
  panel.id = 'enemy-assessment';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Enemy insight and allies');
  const heading = node('strong', 'assessment-heading');
  const position = node('p', 'assessment-reason');
  const insightRoll = node('p', 'assessment-roll');
  const clue = node('p', 'assessment-clue');
  const helperRoll = node('p', 'assessment-roll');
  insightRoll.setAttribute('aria-live', 'polite');
  helperRoll.setAttribute('aria-live', 'polite');
  const detail = node('p', 'assessment-reason');
  detail.id = 'assessment-action-detail';
  const checks = node('details', 'assessment-checks');
  const checksLabel = node('summary', '');
  checksLabel.textContent = 'Earlier checks';
  checks.append(checksLabel);
  const actions = node('div', 'assessment-actions');
  const helpers = node('select', 'assessment-helper');
  helpers.id = 'rally-helper';
  helpers.setAttribute('aria-label', 'Choose who to ask for help');
  const submit = node('button', 'assessment-action');
  submit.type = 'button';
  submit.setAttribute('aria-describedby', detail.id);
  const label = node('span', '');
  actions.append(helpers, submit);
  panel.append(heading, position, insightRoll, clue, helperRoll, actions, detail, checks);
  let context, nextRead = 0, lastKey = '', knownEnemy, showing, selectedHelper, sourceKey;
  let optionsKey, buttonKind;

  function action(kind, text, available, tone, icon) {
    submit.hidden = !kind;
    if (!kind) return;
    if (kind !== buttonKind) {
      submit.dataset.threatAction = kind;
      submit.dataset.actionTone = tone;
      submit.replaceChildren(actionIcon(icon), label);
      buttonKind = kind;
    }
    line(label, text);
    submit.disabled = !available;
  }

  function draw() {
    if (!showing) return;
    const { view, helperId, combat } = showing;
    const options = view.helpers ?? [];
    const asking = !!view.insight?.success && !view.ally && !view.shotText;
    const canChoose = asking && !helperId && options.length > 1;
    helpers.hidden = !canChoose;
    const newKey = options.map(person => person.id + person.name).join('|');
    if (canChoose && optionsKey !== newKey) {
      helpers.replaceChildren(...options.map(person => new Option(person.name, person.id)));
      optionsKey = newKey;
    }
    const helper = options.find(person => person.id === (helperId ?? selectedHelper)) ??
      [...options].sort(recommended)[0];
    if (canChoose && helper) helpers.value = helper.id;
    const against = helperId ? 'Against ' + view.name : combat ? view.name : '';
    line(heading, against);
    if (combat && !helperId) {
      const hexes = combat.targetRangeHexes;
      const conditions = [
        combat.enemy.prone && 'Prone',
        combat.enemy.grappled && 'Grappled',
      ].filter(Boolean);
      line(position, [`${hexes} ${hexes === 1 ? 'hex' : 'hexes'} away`,
        combat.targetVisible ? 'Clear line of sight' : 'Line of sight blocked', ...conditions].join(' · '));
    } else line(position, '');
    line(insightRoll, view.insight && !helperId ? rollText({ ...view.insight, skill: 'Insight' }) : '');
    line(clue, helperId ? '' : view.clue || '');
    const persuasion = view.ally?.id ? options.find(person => person.id === view.ally.id)?.roll : helper?.roll;
    line(helperRoll, persuasion ? rollText({ ...persuasion, skill: 'Persuasion' }) : '');
    const compact = !!combat && !!view.insight && (!!view.ally || !!view.shotText);
    checks.hidden = !compact;
    for (const item of [insightRoll, clue, helperRoll]) {
      if (compact && item.parentNode !== checks) checks.append(item);
      else if (!compact && item.parentNode !== panel) panel.insertBefore(item, actions);
    }
    const cost = combat ? 'Uses your action.' : '';
    if (!view.insight) {
      action('insight', 'Read intent · Insight DC ' + view.insightDc, view.canInsight, 'insight', 'insight');
      line(detail, view.insightReason || cost);
    } else if (view.shotText || view.ally) {
      const following = view.ally?.stage === 'following';
      if (following && combat) {
        action('signal', 'Signal ' + view.ally.name, view.canSignal, 'influence', 'company');
      } else action(null);
      const pledged = following ? view.ally.name + ' has agreed to cover you. Signal during combat.' :
        view.ally ? view.ally.name + ' has stood down and is returning to their routine.' : '';
      line(detail, view.shotText || (following && combat ? view.signalReason || view.shotPreview : pledged));
    } else if (asking && helper) {
      const firstName = helper.name.split(' ')[0];
      if (helper.canApproach) action('approach', 'Walk to ' + firstName, true, 'movement', 'objective');
      else action('rally', 'Ask ' + firstName + ' · Persuasion DC ' + helper.dc,
        helper.available, 'influence', 'persuasion');
      const approach = helper.present && helper.willing && !helper.roll && !helper.available && helper.location
        ? helper.location + (helper.distanceHexes != null ? ' · ' + helper.distanceHexes + (helper.distanceHexes === 1 ? ' hex away' : ' hexes away') : '') : '';
      line(detail, [approach || helper.role, helper.reason || cost].filter(Boolean).join(' · '));
    } else {
      action(null);
      line(detail, asking ? 'No willing witnesses are nearby.' : view.insightReason || '');
    }
  }

  function read(id) {
    return id ? JSON.parse(core.EnemySupport(id)) : null;
  }

  function update(hit, combat, host, force = false) {
    const foe = enemyAt(hit), friend = helperAt(hit);
    if (!host || (!foe && !friend)) { hide(); return; }
    const key = [foe, friend, !!combat].join('|');
    const now = performance.now();
    if (!force && key === lastKey && now < nextRead) return;
    const changed = key !== lastKey;
    lastKey = key;
    nextRead = now + 300;
    let view = read(foe);
    let helperId = null;
    if (!view && friend) {
      // Restore an earlier reading when the player reaches a witness or resumes a save.
      let reading = read(knownEnemy);
      if (changed && !reading?.insight?.success) {
        reading = ['sentinel', 'torren', 'mara'].filter(id => id !== foe && id !== knownEnemy)
          .map(read).find(entry => entry?.insight?.success && entry.helpers.some(h => h.id === friend));
      }
      if (reading?.insight?.success && reading.helpers.some(h => h.id === friend)) {
        view = reading;
        helperId = friend;
      }
    }
    if (!view) { panel.hidden = true; showing = null; return; }
    if (view.insight?.success) knownEnemy = view.target;
    if (sourceKey !== view.target) { selectedHelper = null; sourceKey = view.target; checks.open = false; }
    if (panel.parentElement !== host) host.append(panel);
    showing = { view, helperId, combat };
    context = { hit, combat, host };
    panel.hidden = false;
    draw();
  }

  function hide() {
    if (!panel.hidden) panel.hidden = true;
    lastKey = '';
    showing = null;
  }

  helpers.addEventListener('change', () => { selectedHelper = helpers.value; draw(); });
  submit.addEventListener('click', () => {
    if (!showing || submit.disabled || submit.hidden) return;
    const { view, helperId } = showing;
    let rolled;
    if (buttonKind === 'insight') rolled = core.TryEnemyInsight(view.target);
    else if (buttonKind === 'rally' || buttonKind === 'approach') {
      const person = helperId ?? (helpers.hidden ? view.helpers[0]?.id : helpers.value);
      if (person) {
        selectedHelper = person;
        if (buttonKind === 'approach') core.ApproachVolunteer(view.target, person);
        else rolled = core.TryRallyHelper(view.target, person);
      }
    } else rolled = core.SignalHelper(view.target);
    if (rolled) onCheck(buttonKind);
    const { hit, combat, host } = context;
    update(hit, combat, host, true);
  });

  return {
    update, hide,
    forget() { hide(); knownEnemy = selectedHelper = sourceKey = null; },
    hasCover(hit) { return read(enemyAt(hit))?.ally?.stage === 'following'; },
    get visible() { return !panel.hidden; },
    get current() { return showing?.view ?? null; },
    canSelectHelper(hit) { return !!helperAt(hit) && !!knownEnemy; },
  };
}
