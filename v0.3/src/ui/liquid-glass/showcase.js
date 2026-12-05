/**
 * Interactive Workbench Showcase for Tervain 0.3 Apple Liquid Glass UI Kit.
 * Lets contributors test DnD/BG3 combat, branching Bellwether Vale dialogue, D20 checks,
 * hover tooltips, and optical translucency across Daytime Vale & Nocturnal Grotto backdrops.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

import {
  advanceInitiative,
  applyShortRest,
  attachLiquidSheen,
  createActionDock,
  createCombatLog,
  createDialoguePanel,
  createDialogueState,
  createDiceRoller,
  createIcon,
  createInitiativeRail,
  createInitiativeState,
  createSegmentedTabs,
  createTargetCard,
  createToastStack,
  createTooltipController,
  createTurnEconomy,
  el,
  getDialogueNode,
  resolveD20Check,
  rollDamage,
  selectDialogueChoice,
  spawnCombatFloat,
  spendAbility,
  startNextTurnEconomy,
} from './index.js';

const SCENES = {
  day: {
    label: 'Rillford · Day',
    bg: './docs/rillford-hex.webp',
    size: '112%',
    pos: 'center 84%',
  },
  grotto: {
    label: 'Grotto · Night',
    bg: './assets/models/previews/05-grotto-hero-diorama.webp',
    size: '114%',
    pos: 'center 56%',
  },
};

const ABILITIES = [
  {
    id: 'warden-slash',
    category: 'combat',
    name: 'Warden Slash',
    shortLabel: 'Slash',
    icon: 'sword',
    cost: { action: 1 },
    range: '1.8 m',
    damage: { count: 1, sides: 8, bonus: 3, type: 'Slashing' },
    attackBonus: 5,
    description: 'A disciplined longsword cut against an adjacent foe. Scales with Strength or Finesse.',
  },
  {
    id: 'cleave-arc',
    category: 'combat',
    name: 'Sluice Cleave',
    shortLabel: 'Cleave',
    icon: 'hammer',
    cost: { action: 1 },
    cooldown: 2,
    range: '2.2 m cone',
    damage: { count: 2, sides: 6, bonus: 3, type: 'Slashing' },
    attackBonus: 4,
    description: 'Wide sweeping arc that punishes grouped enemies and staggers braced targets.',
  },
  {
    id: 'yew-shot',
    category: 'combat',
    name: 'Longbow Volley',
    shortLabel: 'Volley',
    icon: 'bow',
    cost: { action: 1 },
    range: '14 m',
    damage: { count: 1, sides: 8, bonus: 2, type: 'Piercing' },
    attackBonus: 5,
    description: 'High-arcing shaft with crisp line-of-sight bonus from elevated hexes.',
  },
  {
    id: 'shield-brace',
    category: 'combat',
    name: 'Templar Brace',
    shortLabel: 'Brace',
    icon: 'shield',
    cost: { bonusAction: 1 },
    cooldown: 2,
    range: 'Self',
    selfBuff: { name: 'Braced', turns: 1, tone: 'buff', detail: '+2 Armor Class until start of next turn.' },
    description: 'Set your stance behind iron and timber, gaining +2 AC and advantage against shoves.',
  },
  {
    id: 'quick-step',
    category: 'combat',
    name: 'Ford Step',
    shortLabel: 'Dash',
    icon: 'dash',
    cost: { bonusAction: 1 },
    range: 'Self',
    bonusMovement: 4.5,
    description: 'Vault across slick cobbles or shallow river water, adding +4.5 m movement this turn.',
  },
  {
    id: 'lantern-flare',
    category: 'combat',
    name: 'Lantern Flare',
    shortLabel: 'Flare',
    icon: 'lantern',
    cost: { reaction: 1 },
    range: '6 m',
    debuff: { name: 'Dazzled', turns: 1, tone: 'debuff', detail: 'Disadvantage on next attack roll.' },
    description: 'Flash your brass spring-lantern to impose Disadvantage on an enemy strike.',
  },
  // Rites tab
  {
    id: 'spring-mend',
    category: 'rites',
    name: 'Rite of Clear Water',
    shortLabel: 'Mend',
    icon: 'springRite',
    cost: { action: 1, riteSlots: 1 },
    range: '6 m',
    heal: { count: 2, sides: 6, bonus: 4 },
    description: 'Channel wellspring cadence to mend wounds and wash away poison or soot.',
  },
  {
    id: 'rill-surge',
    category: 'rites',
    name: 'Wellspring Surge',
    shortLabel: 'Surge',
    icon: 'spark',
    cost: { action: 1, riteSlots: 1 },
    cooldown: 2,
    range: '10 m',
    damage: { count: 2, sides: 8, bonus: 3, type: 'Cold' },
    attackBonus: 6,
    debuff: { name: 'Chilled', turns: 2, tone: 'debuff', detail: 'Movement halved; vulnerable to bludgeoning.' },
    description: 'Call a pressurized jet of subterranean springwater that chills and pushes back foes.',
  },
  {
    id: 'accord-ward',
    category: 'rites',
    name: 'Accord Blessing',
    shortLabel: 'Bless',
    icon: 'scroll',
    cost: { bonusAction: 1, riteSlots: 1 },
    range: 'Self',
    selfBuff: { name: 'Blessed', turns: 3, tone: 'buff', detail: 'Add +1d4 to attack rolls and saving throws.' },
    description: 'Invoke the Accord of the Wells, granting +1d4 to rolls for 3 turns.',
  },
  // Pack tab
  {
    id: 'field-poultice',
    category: 'pack',
    name: 'Nettle Poultice',
    shortLabel: 'Poultice',
    icon: 'potion',
    cost: { bonusAction: 1 },
    cooldown: 3,
    range: 'Self',
    heal: { count: 1, sides: 8, bonus: 3 },
    description: 'Bitter riverbank herbal salve prepared at the Rillford workbench.',
  },
  {
    id: 'torch-pitch',
    category: 'pack',
    name: 'Pitch Flask',
    shortLabel: 'Pitch',
    icon: 'camp',
    cost: { action: 1 },
    cooldown: 3,
    range: '8 m',
    damage: { count: 2, sides: 4, bonus: 2, type: 'Fire' },
    attackBonus: 4,
    debuff: { name: 'Burning', turns: 2, tone: 'debuff', detail: 'Takes 1d4 Fire damage at turn start.' },
    description: 'Ignites spores and wet timber on impact in a 2 m splash.',
  },
];

const DIALOGUE_GRAPH = {
  mara_opening: {
    speaker: 'Mara Venn',
    monogram: 'MV',
    role: 'Rillford Elected Reeve · Hearth League',
    voiceDuration: 'Voice · 2.4s',
    line: 'Three grain carts sit stranded on my ledger, and Darin’s quarry crew is still tapping the side channel. If we force the broken sluice gate now, the whole millrace could collapse.',
    choices: [
      {
        text: '“Show me the unrecorded side diversion you authorized. We can draft a witnessed rotation that keeps both the mill and quarry alive.”',
        check: {
          skill: 'Persuasion',
          dc: 13,
          mode: 'normal',
          modifiers: [
            { label: 'Charisma', value: 2 },
            { label: 'Proficiency', value: 2 },
          ],
          optionalBonuses: [{ id: 'guidance', label: 'Spring Guidance', sides: 4, defaultEnabled: true }],
          onSuccess: 'mara_persuaded',
          onFailure: 'mara_guarded',
        },
      },
      {
        text: '“The spring’s cadence feels fractured upstream. Let Sister Edda’s waterkeeping notes guide the brace repair first.”',
        check: {
          skill: 'Nature',
          dc: 11,
          mode: 'advantage',
          tone: 'rite',
          modifiers: [
            { label: 'Wisdom', value: 3 },
            { label: 'Waykeeper', value: 2 },
          ],
          optionalBonuses: [{ id: 'guidance', label: 'Spring Guidance', sides: 4, defaultEnabled: false }],
          onSuccess: 'edda_intervenes',
          onFailure: 'mara_guarded',
        },
      },
      {
        text: '“We will clear the Barrow Sentinel guarding the eastern bell first, then settle the allocation.”',
        tag: 'Enter Combat',
        tagTone: 'combat',
        triggerCombat: true,
      },
    ],
  },
  mara_persuaded: {
    speaker: 'Mara Venn',
    monogram: 'MV',
    role: 'Rillford Elected Reeve · Trust Gained',
    voiceDuration: 'Voice · 1.9s',
    line: '…You noticed the fresh chisel marks on the south culvert. Take my seal to Ila Rusk at the sluice. If the quarry signs a witnessed rotation, Rillford will share the dry-season shift.',
    choices: [
      { text: '“I will witness the rotation ledger myself.”', tag: 'Quest Updated', next: 'mara_opening' },
      { text: 'Return to tactical combat preview.', tag: 'Combat Mode', triggerCombat: true },
    ],
  },
  edda_intervenes: {
    speaker: 'Sister Edda Sorn',
    monogram: 'ES',
    role: 'Templar Spring Waterkeeper',
    voiceDuration: 'Voice · 2.1s',
    line: 'The Accord was never meant to starve a village to preserve a stone. Bring clear timber and Ila’s brace—together we can steady the basin without breaking the spring’s presence.',
    choices: [
      { text: '“Lead the rite at the catchment basin.”', tag: 'Accord +1', next: 'mara_opening' },
      { text: 'Switch to tactical combat view.', tag: 'Combat Mode', triggerCombat: true },
    ],
  },
  mara_guarded: {
    speaker: 'Mara Venn',
    monogram: 'MV',
    role: 'Rillford Elected Reeve · Skeptical',
    voiceDuration: 'Voice · 1.6s',
    line: 'Careful, stranger. Plenty of Marcher stewards have arrived quoting the Accord while taking our grain. Bring proof from the sluice before asking Rillford to surrender more flow.',
    choices: [
      { text: '“Fair enough—let me inspect the damaged gate and return.”', next: 'mara_opening' },
      { text: 'Switch to tactical combat view.', tag: 'Combat Mode', triggerCombat: true },
    ],
  },
};

function bootShowcase() {
  const params = new URLSearchParams(window.location.search);
  let activeMode = params.get('mode') || 'combat';
  let activeScene = params.get('scene') === 'grotto' ? 'grotto' : 'day';

  const stage = document.getElementById('stage');
  const app = document.getElementById('app');

  // Deterministic seed option (?seed=42) for reproducible screenshot/test captures
  let seedVal = Number(params.get('seed')) || 0;
  const rng = seedVal
    ? () => {
        seedVal = (seedVal * 1664525 + 1013904223) >>> 0;
        return seedVal / 0x100000000;
      }
    : Math.random;

  attachLiquidSheen(document);
  const tooltip = createTooltipController(document.body);
  const toasts = createToastStack(document.body);
  const diceRoller = createDiceRoller({ parent: document.body, rng });

  // Initial Combat State
  let initState = createInitiativeState([
    {
      id: 'hero',
      name: 'Waykeeper',
      monogram: 'WK',
      faction: 'ally',
      initiative: 18,
      dex: 14,
      hp: 38,
      maxHp: 42,
      ac: 15,
      conditions: [{ name: 'Blessed', turns: 3, tone: 'buff', detail: '+1d4 to attacks & saving throws' }],
    },
    {
      id: 'sentinel',
      name: 'Barrow Sentinel',
      subtitle: 'Ruin Construct · Level 4',
      monogram: 'BS',
      faction: 'hostile',
      initiative: 15,
      dex: 11,
      hp: 46,
      maxHp: 58,
      ac: 14,
      hitChance: 75,
      distance: '2.1 m',
      conditions: [{ name: 'Chilled', turns: 2, tone: 'debuff', detail: 'Movement halved' }],
      traits: ['Resist: Piercing', 'Vuln: Bludgeoning'],
    },
    {
      id: 'mara',
      name: 'Mara Venn',
      subtitle: 'Ally · Rillford Reeve',
      monogram: 'MV',
      faction: 'ally',
      initiative: 13,
      dex: 12,
      hp: 24,
      maxHp: 24,
      ac: 13,
      conditions: [],
      traits: ['Inspire Ally'],
    },
    {
      id: 'brute',
      name: 'Spore Brute',
      subtitle: 'Under-Spring Myconid · Level 5',
      monogram: 'SB',
      faction: 'hostile',
      initiative: 9,
      dex: 9,
      hp: 64,
      maxHp: 64,
      ac: 13,
      hitChance: 80,
      distance: '6.4 m',
      conditions: [],
      traits: ['Spore Cloud', 'Vuln: Fire'],
    },
  ]);

  let selectedTargetId = activeScene === 'grotto' ? 'brute' : 'sentinel';
  let economy = createTurnEconomy({ riteSlots: 2, maxRiteSlots: 2 });
  let dialogueSession = createDialogueState(DIALOGUE_GRAPH, 'mara_opening');

  const getHero = () => initState.combatants.find((c) => c.id === 'hero');
  const getTarget = () => initState.combatants.find((c) => c.id === selectedTargetId) ?? initState.combatants[1];

  // --- Top Bar Controls ---
  const brandPill = el(
    'div',
    { className: 'lg-pill lg-sheen lg-interactive' },
    createIcon('spark'),
    el('span', { className: 'lg-sig' }, 'Tervain 0.3 · Liquid Glass UI · Crafted with Neon 4'),
  );

  const modeTabs = createSegmentedTabs({
    items: [
      { id: 'combat', label: 'Combat' },
      { id: 'dialogue', label: 'Dialogue' },
      { id: 'dice', label: 'D20 Check' },
    ],
    activeId: activeMode,
    ariaLabel: 'UI Preview Mode',
    onChange: (mode) => setMode(mode),
  });
  modeTabs.element.classList.add('lg-interactive');

  const sceneBtn = el(
    'button',
    {
      type: 'button',
      className: 'lg-btn lg-sheen lg-interactive',
      onClick: () => setScene(activeScene === 'day' ? 'grotto' : 'day'),
    },
    createIcon('eye'),
    el('span', {}, SCENES[activeScene].label),
  );

  const glassToggleBtn = el(
    'button',
    {
      type: 'button',
      className: 'lg-btn lg-sheen lg-interactive',
      'aria-pressed': 'false',
      title: 'Toggle reduced transparency accessibility mode',
      onClick: () => {
        const next = document.body.classList.toggle('lg-reduced-transparency');
        glassToggleBtn.setAttribute('aria-pressed', String(next));
        toasts.push(next ? 'Reduced Transparency: On' : 'Liquid Glass Refraction: On');
      },
    },
    el('span', {}, 'Glass'),
  );

  // --- Core Game UI Widgets ---
  const initRail = createInitiativeRail({
    state: initState,
    onSelect: (unit) => {
      if (unit.faction === 'hostile') {
        selectedTargetId = unit.id;
        targetCard.render(unit);
        toasts.push(`Targeted ${unit.name}`);
      }
    },
    onHover: (unit, evt) => {
      if (!unit) return tooltip.hide();
      tooltip.show(
        {
          eyebrow: unit.faction === 'hostile' ? 'Hostile Combatant' : 'Party Member',
          title: unit.name,
          badge: `Init ${unit.initiative}`,
          stats: [
            { label: `HP ${unit.hp}/${unit.maxHp}` },
            { label: `AC ${unit.ac}` },
          ],
          body: unit.subtitle ?? 'Click a hostile portrait to focus your target.',
        },
        evt,
      );
    },
  });
  initRail.element.classList.add('lg-interactive');

  const targetCard = createTargetCard({
    onExamine: (t) => toasts.push(`${t.name}: AC ${t.ac} · ${t.traits?.join(', ') || 'No resistances'}`),
  });
  targetCard.element.classList.add('lg-interactive');

  const combatLog = createCombatLog({ initiallyOpen: params.get('log') === 'open' });
  combatLog.element.classList.add('lg-corner-log');
  combatLog.addEntry({
    text: 'Initiative rolled — Bellwether Crossing encounter begins.',
    detail: 'Waykeeper (18) acts first · Round 1',
    tone: 'info',
  });

  const actionDock = createActionDock({
    hero: getHero(),
    economy,
    categories: [
      { id: 'combat', label: 'Combat' },
      { id: 'rites', label: 'Rites' },
      { id: 'pack', label: 'Pack' },
    ],
    abilities: ABILITIES,
    onUseAbility: (ab) => executeAbility(ab),
    onEndTurn: () => handleEndTurn(),
    onShortRest: () => {
      economy = applyShortRest(economy);
      const hero = getHero();
      hero.hp = Math.min(hero.maxHp, hero.hp + 8);
      syncCombatUI();
      combatLog.addEntry({ text: 'Short Rest taken — +8 HP and +1 Rite Slot restored.', tone: 'heal' });
      toasts.push('Short Rest · +8 HP & +1 Rite Slot');
    },
    onHoverAbility: (ab, check, evt) => {
      if (!ab) return tooltip.hide();
      const stats = [];
      if (ab.damage) stats.push({ label: `${ab.damage.count}d${ab.damage.sides}+${ab.damage.bonus} ${ab.damage.type}`, tone: 'debuff' });
      if (ab.heal) stats.push({ label: `Heal ${ab.heal.count}d${ab.heal.sides}+${ab.heal.bonus}`, tone: 'buff' });
      if (ab.range) stats.push({ label: `Range ${ab.range}` });
      if (ab.cost?.riteSlots) stats.push({ label: `${ab.cost.riteSlots} Rite Slot`, tone: 'rite' });
      const costName = ab.cost?.bonusAction ? 'Bonus Action' : ab.cost?.reaction ? 'Reaction' : 'Action';
      tooltip.show(
        {
          eyebrow: costName,
          title: ab.name,
          badge: ab.cooldown ? `${ab.cooldown}t CD` : null,
          stats,
          body: ab.description,
          footerLeft: check.ok ? 'Ready to cast' : check.reason,
          footerRight: ab.attackBonus ? `+${ab.attackBonus} to hit` : '',
        },
        evt,
      );
    },
    onHoverCondition: (cond, evt) => {
      if (!cond) return tooltip.hide();
      tooltip.show({ eyebrow: 'Status Condition', title: cond.name, body: cond.detail }, evt);
    },
  });
  actionDock.element.classList.add('lg-interactive');

  const dialoguePanel = createDialoguePanel({
    onChoose: (idx, choice) => {
      if (choice.triggerCombat) {
        setMode('combat');
        toasts.push('Entered Tactical Combat');
        return;
      }
      if (choice.check) {
        diceRoller.openCheck({
          skill: choice.check.skill,
          dc: choice.check.dc,
          mode: choice.check.mode,
          modifiers: choice.check.modifiers,
          optionalBonuses: choice.check.optionalBonuses ?? [],
          onComplete: (res) => {
            dialogueSession = selectDialogueChoice(dialogueSession, idx, res);
            dialoguePanel.render(getDialogueNode(dialogueSession));
            combatLog.addEntry({
              text: `${choice.check.skill} Check: ${res.passed ? 'Passed' : 'Failed'} (${res.total} vs DC ${res.dc})`,
              detail: `d20=${res.natural} + mod ${res.modifierTotal}`,
              tone: res.passed ? 'success' : 'damage',
            });
          },
        });
        return;
      }
      dialogueSession = selectDialogueChoice(dialogueSession, idx);
      dialoguePanel.render(getDialogueNode(dialogueSession));
    },
  });
  dialoguePanel.element.classList.add('lg-interactive');

  // --- Layout Assembly ---
  const topLeft = el('div', { className: 'lg-top-left' }, brandPill);
  const topCenter = el('div', { className: 'lg-top-center' }, initRail.element, targetCard.element);
  const topRight = el('div', { className: 'lg-top-right' }, modeTabs.element, sceneBtn, glassToggleBtn);
  const topBar = el('header', { className: 'lg-top-bar' }, topLeft, topCenter, topRight);
  const bottomBar = el('div', { className: 'lg-bottom-bar' }, actionDock.element, dialoguePanel.element);

  app.append(topBar, bottomBar, combatLog.element);

  function syncCombatUI() {
    initRail.render(initState);
    targetCard.render(getTarget());
    actionDock.update({ hero: getHero(), economy });
  }

  function executeAbility(ab) {
    const res = spendAbility(economy, ab);
    if (!res.spent) {
      toasts.push(res.reason);
      return;
    }
    economy = res.economy;
    const hero = getHero();
    const target = getTarget();
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.44;

    if (ab.damage && target) {
      const atk = resolveD20Check({
        dc: target.ac,
        modifiers: [{ label: 'Attack', value: ab.attackBonus ?? 4 }],
        rng,
      });
      if (atk.passed) {
        const dmg = rollDamage({ ...ab.damage, crit: atk.outcome === 'crit-success', rng });
        target.hp = Math.max(0, target.hp - dmg.total);
        if (ab.debuff && !target.conditions.some((c) => c.name === ab.debuff.name)) {
          target.conditions.push({ ...ab.debuff });
        }
        spawnCombatFloat({
          x: cx,
          y: cy,
          text: dmg.crit ? `CRIT! -${dmg.total} ${ab.damage.type}` : `-${dmg.total} ${ab.damage.type}`,
          tone: dmg.crit ? 'crit' : 'damage',
        });
        combatLog.addEntry({
          text: `${hero.name} hits ${target.name} with ${ab.name} for ${dmg.total} ${ab.damage.type}.`,
          detail: `Roll ${atk.total} (d20:${atk.natural} + ${atk.modifierTotal}) vs AC ${target.ac}`,
          tone: ab.category === 'rites' ? 'rite' : 'damage',
        });
      } else {
        spawnCombatFloat({ x: cx, y: cy, text: 'MISS', tone: 'info' });
        combatLog.addEntry({
          text: `${hero.name} misses ${target.name} with ${ab.name}.`,
          detail: `Roll ${atk.total} (d20:${atk.natural} + ${atk.modifierTotal}) vs AC ${target.ac}`,
          tone: 'info',
        });
      }
    } else if (ab.heal) {
      const healed = rollDamage({ ...ab.heal, rng });
      hero.hp = Math.min(hero.maxHp, hero.hp + healed.total);
      spawnCombatFloat({ x: cx - 80, y: cy + 20, text: `+${healed.total} HP`, tone: 'heal' });
      combatLog.addEntry({
        text: `${hero.name} casts ${ab.name}, restoring ${healed.total} HP.`,
        tone: 'heal',
      });
    } else if (ab.selfBuff) {
      if (!hero.conditions.some((c) => c.name === ab.selfBuff.name)) hero.conditions.push({ ...ab.selfBuff });
      spawnCombatFloat({ x: cx - 60, y: cy + 20, text: ab.selfBuff.name.toUpperCase(), tone: 'heal' });
      combatLog.addEntry({ text: `${hero.name} gains ${ab.selfBuff.name}.`, detail: ab.selfBuff.detail, tone: 'success' });
    } else if (ab.bonusMovement) {
      economy = { ...economy, movement: Number((economy.movement + ab.bonusMovement).toFixed(1)) };
      spawnCombatFloat({ x: cx, y: cy + 30, text: `+${ab.bonusMovement}m Move`, tone: 'heal' });
      combatLog.addEntry({ text: `${hero.name} surges forward (+${ab.bonusMovement}m movement).`, tone: 'info' });
    } else if (ab.debuff && target) {
      target.conditions.push({ ...ab.debuff });
      spawnCombatFloat({ x: cx, y: cy, text: ab.debuff.name.toUpperCase(), tone: 'damage' });
      combatLog.addEntry({ text: `${target.name} is ${ab.debuff.name}!`, detail: ab.debuff.detail, tone: 'rite' });
    }

    syncCombatUI();
  }

  function handleEndTurn() {
    initState = advanceInitiative(initState);
    const active = initState.combatants[initState.activeIndex];
    if (active.id === 'hero') {
      economy = startNextTurnEconomy(economy);
      toasts.push(`Round ${initState.round} · Your Turn`);
    } else {
      toasts.push(`Round ${initState.round} · ${active.name}'s Turn`);
      combatLog.addEntry({
        text: `Round ${initState.round}: ${active.name} repositions on the hex grid.`,
        tone: active.faction === 'hostile' ? 'damage' : 'info',
      });
    }
    syncCombatUI();
  }

  function setScene(sceneKey) {
    activeScene = SCENES[sceneKey] ? sceneKey : 'day';
    const sc = SCENES[activeScene];
    stage.style.backgroundImage = `url('${sc.bg}')`;
    stage.style.backgroundSize = sc.size ?? 'cover';
    stage.style.backgroundPosition = sc.pos ?? 'center';
    sceneBtn.lastElementChild.textContent = sc.label;
    selectedTargetId = activeScene === 'grotto' ? 'brute' : 'sentinel';
    syncCombatUI();
  }

  function setMode(mode) {
    activeMode = mode;
    modeTabs.setActive(mode, false);
    tooltip.hide();
    diceRoller.close();

    const inCombat = mode === 'combat';
    initRail.element.hidden = !inCombat;
    targetCard.element.hidden = !inCombat;
    actionDock.element.hidden = !inCombat;
    dialoguePanel.element.hidden = inCombat;

    if (mode === 'dialogue') {
      dialoguePanel.render(getDialogueNode(dialogueSession));
    } else if (mode === 'dice') {
      dialoguePanel.render(getDialogueNode(dialogueSession));
      const check = DIALOGUE_GRAPH.mara_opening.choices[0].check;
      const modal = diceRoller.openCheck({
        skill: check.skill,
        dc: check.dc,
        mode: 'advantage',
        modifiers: check.modifiers,
        optionalBonuses: check.optionalBonuses,
        instant: params.get('rolled') === '1',
        onComplete: (res) => {
          toasts.push(`${check.skill}: ${res.total} (${res.passed ? 'Success' : 'Failed'})`);
          setMode('dialogue');
        },
        onCancel: () => setMode('dialogue'),
      });
      if (params.get('rolled') === '1') modal.rollNow();
    } else {
      syncCombatUI();
    }
  }

  // Keyboard shortcuts (1-6 abilities / 1-4 dialogue choices, Space = End Turn)
  window.addEventListener('keydown', (e) => {
    if (diceRoller.isOpen()) return;
    if (e.key >= '1' && e.key <= '6') {
      const idx = Number(e.key) - 1;
      if (activeMode === 'combat') actionDock.triggerHotkey(idx);
      else if (activeMode === 'dialogue') dialoguePanel.triggerChoiceKey(idx);
    } else if (e.code === 'Space' && activeMode === 'combat') {
      e.preventDefault();
      handleEndTurn();
    }
  });

  setScene(activeScene);
  setMode(activeMode);

  // Optional showcase query (?tip=1) to pin a tooltip on the first ability slot for visual audit captures
  if (params.get('tip') === '1' && activeMode === 'combat') {
    requestAnimationFrame(() => {
      const slot = actionDock.element.querySelector('.lg-slot');
      if (slot) {
        const rect = slot.getBoundingClientRect();
        tooltip.show(
          {
            eyebrow: 'Action · Rite',
            title: 'Wellspring Surge',
            badge: '2t CD',
            stats: [
              { label: '2d8+3 Cold', tone: 'debuff' },
              { label: 'Range 10 m' },
              { label: '1 Rite Slot', tone: 'rite' },
            ],
            body: 'Call a pressurized jet of subterranean springwater that chills and pushes back foes.',
            footerLeft: 'Ready to cast',
            footerRight: '+6 to hit · 85%',
          },
          { clientX: rect.left + rect.width * 0.5, clientY: rect.top - 10 },
        );
      }
    });
  }
}

bootShowcase();
