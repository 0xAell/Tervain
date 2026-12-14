import './action-colors.css';
import './cinematics.css';
import { version } from '../package.json';
import { actionIcon } from './action-icons.js';
import { unpackState } from './state.js';
import { Models } from './models.js';
import { ValeScene } from './scene.js';
import { Soundscape } from './sound.js';
import { sentinelVoice, voiceByClip } from './voice-lines.js';
import { createCampaignPanel } from './campaign-panel.js';
import { createStoryReader } from './story-reader.js';
import { fieldPack } from './field-pack.js';
import { describeTarget, nearbyChoice, showHover, showNearby, showTarget, targetKey } from './target-ui.js';
import { createCombatUI } from './combat-ui.js';
import { createEnemyAssessment } from './enemy-assessment.js';
import { createDialoguePanel } from './dialogue-panel.js';
import { createGuidance } from './guidance.js';
import { showTownJournal, trackedObjective } from './town-journal.js';
import { createMarketPanel } from './market-panel.js';
import { livingLine } from './living-voices.js';
import { villagerReply, neighborExchange } from './living-dialogue.js';
import { createLivingBubbles } from './living-bubbles.js';
import { createCombatNumbers } from './combat-feedback.js';
import { createPickupFeed } from './pickup-feed.js';
import { computeValeStanding, standingChanges } from './reputation.js';
import { SixRealmsChronicle } from './six-realms.js';
import { WorldTransit } from './world-transit.js';
import { createCinematicDirector } from './cinematics.js';
import { createWorldAtlas } from './world-atlas.js';
import { REALM_STATIONS } from './world-vessels.js';

const el = (id) => document.getElementById(id);
const saveKey = 'tervain:0.3:reed-crossing:1';
const readSave = () => {
  try {
    return localStorage.getItem(saveKey) ?? '';
  } catch {
    return '';
  }
};
const sound = new Soundscape();
let core,
  view,
  models,
  state,
  field,
  world,
  town,
  guidance,
  combatUI,
  enemyAssessment,
  dialoguePanel,
  campaignPanel,
  storyReader,
  marketPanel,
  livingBubbles,
  combatNumbers,
  pickupFeed,
  chronicle,
  transit,
  cinematics,
  worldAtlas,
  encounter = null,
  combatStamp,
  playing = false,
  paused = false,
  last = 0,
  saveAt = 0,
  hideAt = 0;
let selected, hovered, mouse, conversation, dialogueSite = -1, lastHover = 0, lastTarget = '';
const keys = new Set();
const travelKeys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
]);
const sprintKeys = new Set(['ShiftLeft', 'ShiftRight']);
const legacyCombatCues = new Set(['swing', 'hit', 'hurt', 'defeat']);
const combatManeuvers = new Set(['dash', 'dodge', 'disengage', 'stand']);
let lastHud = '', lastObjective = '', lastWork = -1;
let packOpened = false;
let townContext, trackedJob, benchRestriction = '';
let nearby, nearbySignature = '', nextNearby = 0;
let life, lifePollAt = 0, heardLivingAt = 0, nextLivingStep = 0, nextWildlifeCue = 0;
let lastLivingId, lastLivingClip, pendingListener, pendingRealmStation;
let lastPillUpdate = 0;
let nextNeighborChatAt = 0, lastExchangePair = '', pendingExchangeReply = null;
let hitFlashUntil = 0;
let lastStanding = null, standingToastTimer = 0;
const lastInventoryCounts = new Map();
const seenLivingEvents = new Set();
let storyCaptionUntil = 0;
let storyLead = null;
let pointer;
// BitCraftPublic 2b54b028, PlayerActionController_Internals.cs. See licenses/README.md.
const primaryHoldMs = 300;
const workCues = {
  0: ['Gathering timber', 'gather'],
  1: ['Cutting rushes', 'gather'],
  2: ['Braiding rope', 'craft'],
  3: ['Repairing the crossing', 'build'],
  4: ['Ringing the bell', 'record'],
  7: ['Gathering', 'gather'],
  8: ['Crafting', 'craft'],
  10: ['Building', 'build'],
  11: ['Uprooting the stump', 'gather'],
};
const noticeCues = {
  grapple: ['control', 'grapple'],
  wood: ['gather', 'timber'], rush: ['gather', 'reeds'], herb: ['gather', 'reeds'],
  stone: ['gather', 'stone'], copper: ['gather', 'ore'], 'tree-fall': ['gather', 'timber'],
  'stump-pull': ['gather', 'timber'], craft: ['craft', 'craft'], build: ['build', 'build'],
  place: ['build', 'build'], store: ['storage', 'inventory'], rest: ['recovery', 'hit-points'],
  hint: ['insight', 'inspect'], fate: ['record', 'camp'], recover: ['recovery', 'hit-points'],
};
function showStatus(text, duration = 0, type) {
  const status = el('status');
  const cue = text && noticeCues[type];
  status.dataset.actionTone = cue?.[0] ?? 'neutral';
  status.replaceChildren();
  if (text) {
    if (cue) status.append(actionIcon(cue[1]));
    const label = document.createElement('span');
    label.textContent = text;
    status.append(label);
  }
  hideAt = duration ? performance.now() + duration : 0;
}
function message(text, type) {
  if (!text) return;
  finishConversation();
  showStatus(text, 3200, type);
}
function finishConversation() {
  if (!conversation) return;
  const { actor, phase } = conversation;
  conversation = null;
  sound.stopVoice();
  if (actor && phase === 'speaking') actor.userData.talkUntil = view.t;
}
function closeDialogue() {
  finishConversation();
  dialoguePanel?.close();
  dialogueSite = -1;
  if (view) view.dialogueFocus = null;
}
function gesture(actor) {
  if (actor) actor.userData.talkUntil = view.t + 1.32;
}
function playDialogueVoice(line, next = null) {
  finishConversation();
  if (!line) return;
  const actor = line.site === -2 ? view.hero : view.residents.get(line.site) ?? view.townSites.get(line.site)?.actor;
  if (sound.muted) {
    gesture(actor);
    return;
  }
  const turn = {
    actor,
    phase: 'pending',
    next,
    deadline: performance.now() + 3600,
  };
  conversation = turn;
  void sound.speak(line.clip, line.speaker, line.text, turn.deadline).then((started) => {
    if (conversation !== turn) return;
    gesture(actor);
    if (started) turn.phase = 'speaking';
    else completeVoice(turn);
  });
}
function completeVoice(turn) {
  if (conversation !== turn) return;
  finishConversation();
  if (turn.next) playDialogueVoice(turn.next);
}
function clearStoryCaption() {
  storyCaptionUntil = 0;
  el('story-caption').hidden = true;
}
function showStoryCue(clip) {
  const line = voiceByClip(clip);
  if (!line) return;
  const caption = el('story-caption');
  const lead = storyLead;
  storyLead = null;
  caption.firstElementChild.textContent = lead ? lead.speaker + ' · ' : line.speaker + ' · ';
  caption.lastElementChild.textContent = lead ? lead.text + '\n' + line.speaker + ' · ' + line.text : line.text;
  caption.hidden = false;
  const length = line.text.length + (lead?.text.length ?? 0);
  storyCaptionUntil = performance.now() + Math.max(4300, 1100 + length * 47);
  playDialogueVoice(lead ?? line, lead ? line : null);
}
function openWriting(id, inWorld = false) {
  if (!storyReader.open(id)) return;
  view.bellNight = inWorld && id.startsWith('coda-bell-');
  campaignPanel.close();
  closeDialogue();
  clearStoryCaption();
  clearHover();
  field.close();
  keys.clear();
  pointer = undefined;
  core.ReleaseMovement();
}

function openCampaign(site) {
  const scene = JSON.parse(core.CampaignScene(site));
  if (!scene) return;
  closeDialogue();
  clearStoryCaption();
  clearTarget();
  field.close();
  keys.clear();
  core.ReleaseMovement();
  campaignPanel.open(scene);
}
function dialogue(notice) {
  campaignPanel?.close();
  clearStoryCaption();
  const [caption, site] = notice.split('|');
  const colon = caption.indexOf(':');
  const guidance = caption.slice(colon + 1).trimStart();
  const speaker = caption.slice(0, colon);
  field.close();
  keys.clear();
  clearHover();
  showStatus('');
  dialogueSite = Number(site);
  core.ReleaseMovement();
  view.dialogueFocus = view.residents.get(dialogueSite);
  dialoguePanel.open({ site: dialogueSite, speaker, guidance });
  refreshNearby(performance.now(), true);
}
function updateConversation(now) {
  if (!conversation) return;
  if (conversation.phase === 'pending' && now >= conversation.deadline) {
    gesture(conversation.actor);
    completeVoice(conversation);
  } else if (conversation.phase === 'speaking' && !sound.speaking) completeVoice(conversation);
}
function save() {
  if (!playing || !core) return;
  try {
    localStorage.setItem(saveKey, core.Save());
  } catch {
    message('Browser storage is unavailable on this device.');
  }
}
function showTitle() {
  if (playing) save();
  playing = false;
  paused = false;
  keys.clear();
  pointer = undefined;
  field.reset();
  clearTarget();
  campaignPanel?.close();
  storyReader?.close();
  clearStoryCaption();
  closeDialogue();
  encounter = null;
  combatUI?.update(null);
  view?.clearCombatEffects();
  sound.pause();
  el('hud').hidden = true;
  el('title').hidden = false;
  el('start').disabled = false;
  const has = !!readSave();
  el('start-label').textContent = has ? 'Continue' : 'New Journey';
  el('new').hidden = !has;
}
function start(fresh = false) {
  enemyAssessment.forget();
  marketPanel.close();
  campaignPanel.close();
  storyReader.close();
  worldAtlas?.close();
  cinematics?.skip();
  clearStoryCaption();
  closeDialogue();
  core.Start(fresh ? '' : readSave());
  playing = true;
  paused = false;
  keys.clear();
  lastHud = '';
  packOpened = false;
  trackedJob = undefined;
  combatStamp = undefined;
  clearTarget();
  state = unpackState(core.State());
  seenLivingEvents.clear();
  lastLivingId = lastLivingClip = pendingListener = pendingRealmStation = undefined;
  pendingExchangeReply = null;
  lastExchangePair = '';
  livingBubbles?.clear();
  combatNumbers?.clear();
  pickupFeed?.clear();
  lastInventoryCounts.clear();
  hitFlashUntil = 0;
  heardLivingAt = performance.now() + 4200;
  nextNeighborChatAt = performance.now() + 9500;
  refreshLiving(true, true);
  view.syncResidents(core.Residents());
  refreshWorld(true);
  refreshTown(true);
  showStatus('');
  el('title').hidden = true;
  el('hud').hidden = false;
  sound.start();
  syncSound();
  view.arrive(state);
  el('world').focus({ preventScroll: true });
  save();
  refreshHud();
  refreshCombat({ restored: true });
}
function worldSoundAt(point) {
  const dx = point.x - state.x, dz = point.z - state.z;
  return {
    distance: Math.hypot(dx, dz),
    pan: Math.max(-1, Math.min(1, (dx * Math.cos(view.cameraBearing) - dz * Math.sin(view.cameraBearing)) / 7)),
  };
}

function sayLiving(person, now, subtitle = false, event) {
  if (subtitle) view.livingCast.greet(person.actor.id, state, 3.6);
  const line = livingLine(person.actor, event, lastLivingClip, life);
  const reply = subtitle ? villagerReply(person.actor, life, state) : '';
  const spoken = line?.text || reply;
  const detail = [person.actor.activity, person.actor.condition].filter(Boolean).join(' · ');
  if (spoken && state.room < 0) {
    const ms = Math.min(5400, Math.max(3400, (line?.durationSeconds ?? 4.2) * 1000));
    livingBubbles?.show(person.actor.id, person.actor.name, spoken, ms);
  }
  if (subtitle) showStatus(`${person.actor.name} · ${spoken || detail || person.actor.background}`, 5200);
  if (!line) {
    if (subtitle) person.barkTime = Math.max(person.barkTime ?? 0, 2.5);
    return;
  }
  lastLivingId = person.actor.id;
  lastLivingClip = line.clip;
  heardLivingAt = now + (subtitle ? 12500 : 15000);
  person.barkTime = Math.min(3.2, line.durationSeconds);
  void sound.worldBark(line.clip, worldSoundAt(person.group.position));
}

function refreshLiving(force = false, fresh = false) {
  const now = performance.now();
  if (!force && now < lifePollAt) return;
  lifePollAt = now + 290;
  life = JSON.parse(core.LivingVale());
  view.livingCast.update(life, fresh || state.room >= 0);
  view.equipSupporter(life.supporter?.id);
  view.townSites.get(34)?.setStock(life.goods, life.commonLoafReserved);
  view.syncOvenFire(life.fuel);
  marketPanel?.update(life);
  const occurrences = new Map();
  for (const event of life.events) {
    const fields = [event.hour, event.kind, event.actor, event.good, event.text].join('|');
    const count = (occurrences.get(fields) ?? 0) + 1;
    occurrences.set(fields, count);
    const key = `${fields}|${count}`;
    if (seenLivingEvents.has(key)) continue;
    seenLivingEvents.add(key);
    if (fresh || life.hours - event.hour > .048) continue;
    view.livingCast.moveWare(event, life, state, view.river.reduced.matches);
    const speaker = view.livingCast.people.get(event.kind === 'purchase' || event.kind === 'barter' ? 'trader' : event.actor);
    if (event.good && ['delivery', 'purchase', 'barter'].includes(event.kind) && life.marketOpen && state.room < 0 &&
        !dialoguePanel.active && !campaignPanel.active) {
      const location = { x: life.marketX, z: life.marketZ };
      sound.playWorldCue('trade', { ...worldSoundAt(location), gain: .72 });
      const dist = worldSoundAt(location).distance;
      if (speaker?.group.visible && dist < 9.5) {
        if (now >= heardLivingAt && livingLine(speaker.actor, event, '', life))
          sayLiving(speaker, now, false, event);
        else if (!marketPanel.active && livingBubbles && livingBubbles.count < 2) {
          const shout = villagerReply(speaker.actor, life, state);
          if (shout) livingBubbles.show(speaker.actor.id, speaker.actor.name, shout, 3800);
        }
      }
    }
  }
  while (seenLivingEvents.size > 96) seenLivingEvents.delete(seenLivingEvents.values().next().value);
}

function updateLifeAudio(now) {
  if (!life) return;
  if (state.room >= 0) {
    sound.updateLivingAudio({ hour: life.hour, activity: 0, encounter: false, indoors: true });
    view.wildlife.drainCues();
    return;
  }
  const neighbors = view.livingCast.visibleEntries().map((person) => ({
    person, distance: worldSoundAt(person.group.position).distance,
  })).filter(({ distance }) => distance < 10).sort((a, b) => a.distance - b.distance);
  sound.updateLivingAudio({ hour: life.hour, activity: Math.min(.8, neighbors.length / 7), encounter: !!encounter });
  const wildlife = view.wildlife.drainCues();
  if (!canInteractNearby()) return;
  for (const animal of wildlife) if (now >= nextWildlifeCue) {
    const pos = worldSoundAt(animal);
    if (pos.distance < 10) {
      sound.playWorldCue(animal.kind, { ...pos, gain: .84 });
      nextWildlifeCue = now + 3100;
    }
  }
  let footfall;
  for (const { person, distance } of neighbors) {
    const step = Math.floor(person.strideDistance / (.58 * person.rig.scale.x));
    if (!footfall && person.walking && step > person.lastAudibleStep && distance < 5.3) footfall = person;
    person.lastAudibleStep = step;
  }
  if (footfall && now >= nextLivingStep) {
    sound.playWorldCue('step-earth', { ...worldSoundAt(footfall.position), gain: .46 });
    nextLivingStep = now + 230;
  }
  if (pendingListener) {
    const person = view.livingCast.people.get(pendingListener);
    if (!person?.group.visible || targetKey(selected) !== 'person:' + pendingListener) pendingListener = undefined;
    else if (worldSoundAt(person.group.position).distance <= 2.2) {
      pendingListener = undefined;
      core.ReleaseMovement();
      sayLiving(person, now, true);
    } else if (state.planned === 0) pendingListener = undefined;
  }
  if (pendingExchangeReply && now >= pendingExchangeReply.at) {
    const { id, name, text } = pendingExchangeReply;
    pendingExchangeReply = null;
    const replyPerson = view.livingCast.people.get(id);
    if (replyPerson?.group.visible && worldSoundAt(replyPerson.group.position).distance < 11) {
      replyPerson.barkTime = Math.max(replyPerson.barkTime ?? 0, 2.2);
      livingBubbles?.show(id, name, text, 4200);
    }
  }
  if (!pendingExchangeReply && now >= nextNeighborChatAt && livingBubbles && livingBubbles.count === 0) {
    const awake = neighbors.filter(({ person, distance }) =>
      distance < 10.5 && !person.walking && !/sleeping|fever|ill in bed/i.test(person.actor.activity));
    outer: for (let i = 0; i < awake.length; i++) {
      for (let j = i + 1; j < awake.length; j++) {
        const a = awake[i].person, b = awake[j].person;
        if (Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) > 2.2) continue;
        const pairKey = [a.actor.id, b.actor.id].sort().join('+');
        if (pairKey === lastExchangePair) continue;
        const lines = neighborExchange(a.actor, b.actor, life, state);
        if (!lines) continue;
        const [[first, firstText], [second, secondText]] = lines;
        const firstEntry = view.livingCast.people.get(first.id);
        if (firstEntry) firstEntry.barkTime = Math.max(firstEntry.barkTime ?? 0, 2.2);
        livingBubbles.show(first.id, first.name, firstText, 4000);
        pendingExchangeReply = { id: second.id, name: second.name, text: secondText, at: now + 2300 };
        lastExchangePair = pairKey;
        nextNeighborChatAt = now + 22000;
        break outer;
      }
    }
  }
  if (sound.muted || sound.speaking || now < heardLivingAt || keys.has('ShiftLeft') || keys.has('ShiftRight')) return;
  const near = neighbors.find(({ person, distance }) => distance < 8 && person.actor.id !== lastLivingId &&
    livingLine(person.actor, undefined, '', life));
  if (near) sayLiving(near.person, now);
}

function openMarket() {
  closeDialogue();
  campaignPanel.close();
  storyReader.close();
  worldAtlas?.close();
  cinematics?.skip();
  clearStoryCaption();
  livingBubbles?.clear();
  combatNumbers?.clear();
  pickupFeed?.clear();
  lastInventoryCounts.clear();
  hitFlashUntil = 0;
  pendingExchangeReply = null;
  clearTarget();
  field.close();
  keys.clear();
  pointer = undefined;
  core.ReleaseMovement();
  refreshLiving(true);
  marketPanel.open(life);
}

function refreshHud() {
  const objective = trackedObjective(town, trackedJob);
  const site = objective?.site ?? state.objective;
  const title = objective?.title ?? core.Objective();
  const objectiveKey = `${site}|${title}`;
  if (objectiveKey !== lastObjective) {
    if (lastObjective && site >= 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      el('objective').animate([{ filter: 'brightness(1.45)' }, { filter: 'brightness(1)' }], { duration: 550 });
    lastObjective = objectiveKey;
  }
  const sig = [
    state.health,
    site,
    title,
  ].join(',');
  if (sig !== lastHud) {
    el('objective-text').textContent = title;
    el('objective').disabled = site < 0;
    el('objective').parentElement.hidden = site < 0;
    el('hearts').parentElement.hidden = state.health === 12;
    el('hearts').textContent = `${state.health} / 12 HP`;
    lastHud = sig;
  }
  if (state.work !== lastWork) {
    lastWork = state.work;
    const card = el('work-card');
    card.hidden = state.work < 0;
    if (!card.hidden) {
      const [label, tone] = workCues[state.work] ?? ['Working', 'neutral'];
      el('work-label').textContent = label;
      card.dataset.actionTone = tone;
    }
  }
  if (state.work >= 0) el('work').value = state.workFraction;
}
function refreshCombat({ restored = false } = {}) {
  if (combatStamp === state.combatRevision) return;
  combatStamp = state.combatRevision;
  const previous = encounter;
  encounter = JSON.parse(core.Encounter());
  view.setCombatArea(encounter?.cells ?? []);
  if (!restored && encounter) {
    const lastEffect = previous?.effects?.at(-1)?.id ?? 0;
    const point = encounter.residentSite >= 0
      ? view.residents.get(encounter.residentSite)?.position
      : { x: state.guardX, z: state.guardZ };
    const dx = (point?.x ?? state.x) - state.x, dz = (point?.z ?? state.z) - state.z;
    const pan = (dx * Math.cos(view.cameraBearing) - dz * Math.sin(view.cameraBearing)) / 6;
    const gain = 1 / (1 + Math.hypot(dx, dz) / 15);
    let lastHit;
    for (const effect of encounter.effects) {
      if (effect.id <= lastEffect) continue;
      view.playCombatEffect(effect, state, encounter);
      const targetPos = effect.target === 'player'
        ? { x: state.x, z: state.z }
        : { x: point?.x ?? state.guardX, z: point?.z ?? state.guardZ };
      if (effect.kind === 'cure-wounds') {
        combatNumbers?.spawn({ ...targetPos, text: effect.amount ? `+${effect.amount} HP` : '+HP', tone: 'heal' });
      } else if (!effect.hit) {
        combatNumbers?.spawn({ ...targetPos, text: 'MISS', tone: 'miss', durationMs: 900 });
      } else {
        const label = effect.critical
          ? (effect.amount ? `CRIT -${effect.amount}!` : 'CRIT!')
          : (effect.amount ? `-${effect.amount}` : 'HIT');
        combatNumbers?.spawn({ ...targetPos, text: label, tone: effect.critical ? 'crit' : 'damage', critical: !!effect.critical });
        if (effect.target === 'player') hitFlashUntil = performance.now() + 340;
      }
      const audibleAt = effect.hit ? effect.target : effect.actor;
      const near = audibleAt === 'player';
      if (Number.isFinite(effect.originX) && Number.isFinite(effect.originZ)) {
        const shot = worldSoundAt({ x: effect.originX, z: effect.originZ });
        sound.combatEffect(effect.kind, effect.hit, effect.critical, shot.pan, 1 / (1 + shot.distance / 15));
      } else sound.combatEffect(effect.kind, effect.hit, effect.critical, near ? 0 : pan, near ? 1 : gain);
      if (effect.hit && effect.target === 'enemy') lastHit = effect.kind;
    }
    if (encounter.enemy.hp <= 0 && (previous?.enemy.hp > 0 || (!previous && lastHit))) {
      const delay = { 'sacred-flame': 0.42, 'guiding-bolt': 0.48 }[lastHit] ?? 0.22;
      sound.cue('defeat', { pan, delay });
      sound.victorySting();
    }
  }
  if (encounter?.phase === 'active' && (restored || previous?.phase !== 'active')) sound.warmCombat();
  if (encounter?.phase === 'active' && previous?.phase !== 'active') {
    field.reset();
    campaignPanel.close();
    storyReader.close();
    clearStoryCaption();
    closeDialogue();
    clearTarget();
    const foe = currentOpponent();
    if (foe && enemyAssessment.hasCover(foe)) selectTarget(foe);
    keys.clear();
    showStatus('');
  }
  combatUI.update(encounter, !!victoryLoot());
}
function victoryLoot() {
  if (encounter?.phase !== 'victory') return null;
  return view.loot.get(encounter.residentSite >= 0 ? encounter.residentSite : 4);
}
let lootStamp;
function refreshLoot(force = false) {
  const stamp = `${state.worldRevision}:${state.room}`;
  if (!force && stamp === lootStamp) return;
  lootStamp = stamp;
  view.syncLoot(JSON.parse(core.Loot()));
}
function showStandingToast(text, positive = true) {
  const toast = el('reputation-toast');
  if (!toast) return;
  toast.textContent = text;
  toast.dataset.positive = positive ? 'true' : 'false';
  toast.hidden = false;
  clearTimeout(standingToastTimer);
  standingToastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3400);
}
function syncTorchButton() {
  const btn = el('torch-toggle');
  const label = el('torch-label');
  if (!btn || !label || !view?.torch) return;
  const lit = view.torch.lit;
  btn.setAttribute('aria-pressed', String(lit));
  label.textContent = lit ? 'Douse torch' : 'Light torch';
}
function toggleTorch() {
  if (!view?.torch) return;
  const lit = view.torch.toggle();
  syncTorchButton();
  sound.cue(lit ? 'craft' : 'ui');
  showStatus(lit ? 'Pine-resin torch lit' : 'Torch doused', 1800, 'recover');
}
function refreshTown(force = false) {
  const signature = [state.worldRevision, state.objective, state.guardHealth > 0, state.health, state.combatRevision].join(',');
  if (!force && signature === townContext) return;
  townContext = signature;
  town = JSON.parse(core.Town());
  view.syncTown(town);
  const nextStanding = computeValeStanding(town, state);
  chronicle?.syncMainlandStanding(nextStanding);
  if (!force && playing && lastStanding) {
    for (const change of standingChanges(lastStanding, nextStanding)) {
      const sign = change.delta > 0 ? '+' : '';
      showStandingToast(`${change.name} ${sign}${change.delta}% · ${change.tier}`, change.delta > 0);
    }
  }
  lastStanding = nextStanding;
}
let worldContext;
function refreshWorld(force = false) {
  refreshLoot(force);
  const context = [state.worldRevision, state.near, state.nearPlacement, state.heldResident, state.health, state.combatRevision].join(',');
  if (!force && context === worldContext) return;
  worldContext = context;
  world = JSON.parse(core.World());
  if (!force && playing && pickupFeed) {
    for (const item of world.inventory ?? []) {
      const prev = lastInventoryCounts.get(item.id) ?? 0;
      if (item.count > prev) pickupFeed.push({ id: item.id, name: item.name, delta: item.count - prev });
    }
  }
  lastInventoryCounts.clear();
  for (const item of world.inventory ?? []) lastInventoryCounts.set(item.id, item.count);
  benchRestriction = core.BenchRestriction();
  view.syncWorld(world, force);
  field.update(world, state);
}
const roomActions = [
  { roomAction: 'leave', name: 'Door', action: 'Leave', tone: 'movement', icon: 'exit', x: 0, z: 2.13, radius: .63, lift: .74 },
  { roomAction: 'short-rest', name: 'Bench', action: 'Short rest', tone: 'recovery', icon: 'camp', x: -1.9, z: -1.65, radius: .63, lift: .45 },
  { roomAction: 'long-rest', name: 'Bed', action: 'Long rest', tone: 'recovery', icon: 'camp', x: 1.9, z: -1.65, radius: .63, lift: .40 },
];
function targetInfo(hit) {
  if (hit?.doorId !== undefined) {
    const door = view.doors[hit.doorId];
    return door && state.room < 0 && (door.id === 0 || state.built)
      ? { name: door.name, action: 'Enter', tone: 'movement', icon: 'enter' } : null;
  }
  if (hit?.lootId !== undefined) {
    const loot = view.loot.get(hit.lootId);
    return loot && { name: loot.name, detail: loot.items.map(item => `${item.count} ${item.name}`).join(' · '),
      action: 'Loot', tone: 'storage', icon: 'inventory' };
  }
  if (hit?.roomAction) {
    if (state.room < 0) return null;
    const action = roomActions.find(entry => entry.roomAction === hit.roomAction);
    if (hit.roomAction === 'short-rest') {
      const ready = core.CanShortRest();
      const dice = core.RestHitDice();
      return { ...action, disabled: !ready, detail: ready ? '1 hour · Spend a Hit Die' : dice ? 'No healing needed' : 'No Hit Dice left' };
    }
    if (hit.roomAction === 'long-rest') {
      const ready = core.CanLongRest();
      return { ...action, disabled: !ready, detail: ready ? '8 hours · Restore health and spells' : 'One long rest per day' };
    }
    return action;
  }
  if (hit?.livingId) {
    const entry = view.livingCast.people.get(hit.livingId);
    if (!entry?.group.visible) return null;
    const actor = entry.actor;
    if (actor.id === 'trader' && life?.marketOpen) {
      return { name: actor.name, detail: `${actor.role} · ${actor.activity}`, action: 'Trade', tone: 'storage', icon: 'inventory' };
    }
    return { name: actor.name, detail: `${actor.role} · ${actor.activity}`, action: 'Talk', tone: 'conversation', icon: 'talk' };
  }
  if (hit?.realmStation && REALM_STATIONS[hit.realmStation]) {
    const realm = chronicle?.currentRealm;
    if (hit.realmStation === 'realm-envoy') {
      const envoy = realm?.envoy;
      return {
        name: envoy?.name ?? 'Shore Envoy',
        detail: `${envoy?.title ?? 'Chronicle Envoy'} · ${realm?.name ?? 'Bellwether Vale'}`,
        action: 'Talk',
        tone: 'conversation',
        icon: 'talk',
      };
    }
    const isAir = hit.realmStation === 'sky-mast';
    const sched = transit?.scheduleForRealm(realm?.id ?? 'mainland') ?? [];
    const vessel = sched.find((v) => v.kind === (isAir ? 'airship' : 'ship'));
    if (vessel?.canBoardNow) {
      const dest = vessel.destinationName.replace('The Mainland · ', '');
      return {
        name: `${vessel.name} (${isAir ? 'Moored' : 'Docked'})`,
        detail: `Boarding for ${dest} · Departs in ${Math.ceil(vessel.secondsUntilDeparture)}s`,
        action: `Board → ${dest}`,
        tone: 'movement',
        icon: 'enter',
      };
    }
    return {
      name: isAir ? (realm?.skyPortName ?? 'Sky-Barge Mast') : (realm?.portName ?? 'Sea-Wharf Landing'),
      detail: vessel
        ? `${vessel.name} arrives in ${Math.ceil(vessel.waitSeconds)}s`
        : 'Inspect Six-Realms fleet schedule',
      action: isAir ? 'Sky-barge schedule' : 'Harbor schedule',
      tone: 'record',
      icon: 'objective',
    };
  }
  if (hit?.guard && town?.campaign?.sentinelReleased) return null;
  return describeTarget(hit, state, world, (site) => core.SiteName(site), (site) => core.ResidentActivity(site), town?.sites, benchRestriction);
}
function currentOpponent() {
  return view.focusAnchor(encounter.residentSite >= 0 ? { site: encounter.residentSite } : { guard: true });
}
function combatTarget(hit) {
  return encounter?.residentSite >= 0 ? hit?.site === encounter.residentSite : hit?.guard;
}
function clearTarget() {
  enemyAssessment?.hide();
  combatUI?.markInspected(false);
  pendingListener = undefined;
  pendingRealmStation = undefined;
  selected = hovered = mouse = undefined;
  view?.setFocus(null);
  view?.setFocus(null, { selected: true });
  view?.setNearby(null);
  nearby = undefined;
  nextNearby = 0;
  nearbySignature = '';
  showNearby(null);
  showHover(null);
  showTarget(null);
  lastTarget = '';
}
function selectTarget(hit) {
  selected = hit;
  view.setFocus(hit, { selected: true });
  refreshNearby(performance.now(), true);
  refreshTarget();
}
function canInteractNearby() {
  return playing && !paused && !encounter && !dialoguePanel?.active && !campaignPanel?.active && !storyReader?.active && !marketPanel?.active && !worldAtlas?.active && !cinematics?.active && !field.opened && !field.placing &&
    state.work < 0;
}
function currentNearbyChoice() {
  if (state.heldResident >= 0) {
    const hit = { site: state.heldResident };
    return { hit, key: targetKey(hit), info: { name: core.SiteName(hit.site), action: 'Release hold', tone: 'control', icon: 'grapple' } };
  }
  let local;
  if (state.room >= 0) {
    const action = roomActions[core.NearRoomAction()];
    if (action) local = { ...action, kind: 'room-action', id: 'room:' + state.room + ':' + action.roomAction };
  } else {
    const body = core.NearLoot();
    const door = core.NearDoor();
    if (body >= 0) local = { lootId: body };
    else if (door >= 0) local = { doorId: door };
  }
  if (local) {
    const info = targetInfo(local);
    if (info?.action && !info.disabled) return { hit: local, info, key: targetKey(local) };
  }
  if (state.room >= 0) return null;
  const standardNearby = nearbyChoice(core.Nearby(), targetInfo, selected, hovered, trackedObjective(town, trackedJob)?.site);
  if (standardNearby) return standardNearby;
  for (const st of Object.values(REALM_STATIONS)) {
    if (Math.hypot(state.x - st.x, state.z - st.z) <= st.reach) {
      const hit = { realmStation: st.id };
      const info = targetInfo(hit);
      if (info?.action && !info.disabled) return { hit, info, key: targetKey(hit) };
    }
  }
  return null;
}
function refreshNearby(now, force = false) {
  if (!canInteractNearby()) {
    nearby = undefined;
    nextNearby = 0;
  } else if (force || now >= nextNearby) {
    nearby = currentNearbyChoice();
    nextNearby = now + 85;
  }
  const info = nearby && targetInfo(selected);
  const shown = state.heldResident < 0 && info?.action && !info.disabled ? null : nearby?.info;
  const signature = shown ? `${nearby.key}|${shown.action}|${shown.name}` : '';
  if (signature !== nearbySignature) {
    nearbySignature = signature;
    view.setNearby(shown ? nearby.hit : null);
    showNearby(shown);
  }
}
function refreshTarget() {
  const info = targetInfo(selected);
  if (!info && selected) {
    selected = undefined;
    view.setFocus(null, { selected: true });
  }
  const shown = canInteractNearby() && state.heldResident < 0 ? info : null;
  const fighting = encounter?.phase === 'active';
  enemyAssessment?.update(selected, fighting, fighting ? combatUI.inspectionHost : shown ? el('target') : null);
  combatUI?.markInspected(fighting && enemyAssessment.visible && combatTarget(selected));
  const shortcut = !!shown?.action && !shown.disabled;
  const signature = shown ? `${JSON.stringify(shown)}|${shortcut}` : '';
  if (signature !== lastTarget) {
    lastTarget = signature;
    showTarget(shown, shortcut);
  }
}
function interactNearby() {
  if (!canInteractNearby()) return false;
  if (state.heldResident >= 0) return core.ReleaseResidentHold();
  const choice = currentNearbyChoice();
  if (!choice) return false;
  useTarget(choice.hit, choice.info);
  if (!field.opened) el('world').focus({ preventScroll: true });
  return true;
}
function interact() {
  if (encounter) {
    if (combatTarget(selected)) core.CombatAction('attack');
    return;
  }
  if (!canInteractNearby()) return;
  if (state.heldResident >= 0) { core.ReleaseResidentHold(); return; }
  if (!selected) {
    if (!interactNearby()) core.Act();
    return;
  }
  const info = targetInfo(selected);
  if (info?.action && !info.disabled) useTarget(selected, info);
  else interactNearby();
}
function activateRealmStation(stationId) {
  const realm = chronicle?.currentRealm;
  if (!realm || !worldAtlas) return;
  closeDialogue();
  campaignPanel?.close();
  marketPanel?.close();
  field?.close();
  keys.clear();
  core?.ReleaseMovement();
  if (stationId === 'realm-envoy') {
    view?.vessels?.talkEnvoy(2.8, view.t);
    sound.cue('ui');
    worldAtlas.open('continent', realm.id, { parley: true });
    el('atlas-toggle')?.setAttribute('aria-expanded', 'true');
    return;
  }
  const isAir = stationId === 'sky-mast';
  const sched = transit?.scheduleForRealm(realm.id) ?? [];
  const vessel = sched.find((v) => v.kind === (isAir ? 'airship' : 'ship'));
  if (vessel?.canBoardNow) {
    const boarded = transit.board(vessel.id, realm.id);
    if (boarded.ok) {
      handleVesselBoarding(boarded);
      return;
    }
  }
  sound.cue('ui');
  worldAtlas.open('transit', realm.id);
  el('atlas-toggle')?.setAttribute('aria-expanded', 'true');
}

function handleVesselBoarding({ vessel, fromRealmId, toRealmId, kind }) {
  el('atlas-toggle')?.setAttribute('aria-expanded', 'false');
  const arrived = chronicle.arriveAtRealm(toRealmId, vessel.id);
  if (arrived?.realm) {
    applyActiveRealm(arrived.realm);
    showStandingToast(`Arrived at ${arrived.realm.name} aboard ${vessel.name}`, true);
  }
  cinematics.play(kind === 'airship' ? 'voyage-airship' : 'voyage-ship', {
    vesselName: vessel.name,
    fromRealmId,
    toRealmId,
  });
}

function applyActiveRealm(realm) {
  if (!realm) return;
  view?.setRealmAtmosphere(realm.atmosphere);
  view?.vessels?.setRealm(realm.id, chronicle?.snapshot());
  sound.setRealm(realm.musicMode ?? realm.id);
}

function useTarget(hit, info) {
  if (pointer) {
    pointer.checkHold = false;
    pointer.steering = false;
  }
  if (hit.realmStation && REALM_STATIONS[hit.realmStation]) {
    const st = REALM_STATIONS[hit.realmStation];
    const dist = Math.hypot(state.x - st.x, state.z - st.z);
    if (dist <= st.reach) activateRealmStation(st.id);
    else if (core.Go(st.approachX, st.approachZ)) pendingRealmStation = st.id;
    return;
  }
  if (hit.doorId !== undefined) core.VisitDoor(hit.doorId);
  else if (hit.lootId !== undefined) core.VisitLoot(hit.lootId);
  else if (hit.roomAction) core.UseRoomAction(roomActions.findIndex(entry => entry.roomAction === hit.roomAction));
  else if (hit.livingId) {
    if (hit.livingId === 'trader' && life?.marketOpen) {
      core.Visit(34);
      return;
    }
    const person = view.livingCast.people.get(hit.livingId);
    if (!person?.group.visible) return;
    const { x, z } = person.group.position;
    const distance = Math.hypot(state.x - x, state.z - z);
    if (distance <= 2.2) sayLiving(person, performance.now(), true);
    else if (core.Go(x + (state.x - x) / distance, z + (state.z - z) / distance)) pendingListener = hit.livingId;
  } else if (hit.guard) {
    if (info.action === 'Strike') core.Attack();
    else core.Go(state.guardX, state.guardZ);
  } else if (hit.site !== undefined) {
    core.Visit(hit.site);
  } else if (hit.nodeId !== undefined) {
    core.HarvestNode(hit.nodeId);
  } else if (hit.placementId !== undefined) {
    core.VisitPlacement(hit.placementId);
  }
}
function openWorkplace(id) {
  clearTarget();
  keys.clear();
  core.ReleaseMovement();
  if (id === undefined) field.open('craft');
  else field.openStructure(id);
}
function syncSound() {
  el('sound-label').textContent = sound.muted ? 'Enable sound' : 'Mute sound';
  el('sound-icon').src = `${import.meta.env.BASE_URL}icons/${sound.muted ? 'mute' : 'sound'}.png`;
  el('sound').setAttribute('aria-pressed', String(sound.muted));
}
function toggleSound() {
  sound.toggle();
  if (sound.muted) finishConversation();
  syncSound();
}
function pause() {
  if (!playing || paused) return;
  marketPanel.close();
  paused = true;
  keys.clear();
  pointer = undefined;
  core.ReleaseMovement();
  field.reset();
  clearTarget();
  save();
  campaignPanel.close();
  storyReader.close();
  worldAtlas?.close();
  cinematics?.skip();
  clearStoryCaption();
  closeDialogue();
  sound.pause();
  el('journal').textContent = core.Objective();
  el('journal-time').textContent = core.ResidentClock();
  syncTorchButton();
  showTownJournal(town, trackedJob, trackTownJob, openWriting, life?.actors, state);
  el('long-rest').hidden = !core.CanLongRest();
  el('short-rest').hidden = !core.CanShortRest();
  el('menu').showModal();
  el('resume').focus();
}
function trackTownJob(id) {
  trackedJob = trackedJob === id ? undefined : id;
  showTownJournal(town, trackedJob, trackTownJob, openWriting, life?.actors, state);
  refreshHud();
}
function resume() {
  if (!playing) return;
  el('menu').close();
  paused = false;
  last = performance.now();
  sound.start();
  el('world').focus();
}
el('start').onclick = () => start();
el('new').onclick = () => el('restart').showModal();
el('confirm').onclick = () => {
  el('restart').close();
  chronicle?.reset();
  if (chronicle) applyActiveRealm(chronicle.currentRealm);
  start(true);
};
el('keep').onclick = () => el('restart').close();
el('pause').onclick = pause;
el('resume').onclick = resume;
function finishRest(rest) {
  if (!rest()) return;
  save();
  resume();
}
el('short-rest').onclick = () => finishRest(() => core.ShortRest());
el('long-rest').onclick = () => finishRest(() => core.LongRest());
el('menu').addEventListener('cancel', (e) => {
  e.preventDefault();
  resume();
});
el('to-title').onclick = () => {
  el('menu').close();
  showTitle();
};
el('sound').onclick = toggleSound;
if (el('torch-toggle')) el('torch-toggle').onclick = toggleTorch;
function toggleWorldAtlas() {
  if (!worldAtlas || cinematics?.active) return;
  closeDialogue();
  campaignPanel?.close();
  marketPanel?.close();
  field?.close();
  keys.clear();
  core?.ReleaseMovement();
  worldAtlas.toggle();
  el('atlas-toggle')?.setAttribute('aria-expanded', String(worldAtlas.active));
}
function openCharacterLedger() {
  if (!worldAtlas || cinematics?.active) return;
  closeDialogue();
  campaignPanel?.close();
  marketPanel?.close();
  field?.close();
  keys.clear();
  core?.ReleaseMovement();
  if (worldAtlas.active) worldAtlas.close();
  else worldAtlas.open('character');
  el('atlas-toggle')?.setAttribute('aria-expanded', String(worldAtlas.active));
}
if (el('atlas-toggle')) el('atlas-toggle').onclick = toggleWorldAtlas;
if (el('journal-atlas')) {
  el('journal-atlas').onclick = () => {
    resume();
    toggleWorldAtlas();
  };
}
el('target-action').onclick = interact;
el('nearby-action').onclick = interactNearby;
el('target-close').onclick = () => { clearTarget(); el('world').focus(); };
el('objective').onclick = () => {
  const site = trackedObjective(town, trackedJob)?.site ?? state.objective;
  if (site >= 0) {
    closeDialogue();
    campaignPanel.close();
    clearTarget();
    core.Visit(site);
  }
};
el('pack-toggle').addEventListener('click', () => {
  closeDialogue();
  campaignPanel.close();
  worldAtlas?.close();
}, { capture: true });
addEventListener('keydown', (e) => {
  if (!playing || paused || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target instanceof HTMLSelectElement && e.target.closest('#enemy-assessment')) return;
  if (cinematics?.active) {
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      cinematics.skip();
    } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      e.preventDefault();
      cinematics.advance();
    } else if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      toggleSound();
    }
    return;
  }
  if (worldAtlas?.active) {
    if ((e.code === 'Escape' || e.code === 'KeyN' || e.code === 'KeyC') && !e.repeat) {
      e.preventDefault();
      toggleWorldAtlas();
    } else if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      toggleSound();
    }
    return;
  }
  if (marketPanel?.active) {
    if (e.code === 'Escape') { e.preventDefault(); marketPanel.close(); }
    else if (e.code === 'KeyM' && !e.repeat) toggleSound();
    return;
  }
  if (storyReader?.active) {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) storyReader.close();
    } else if (e.code === 'KeyM' && !e.repeat) toggleSound();
    return;
  }
  if (campaignPanel?.active) {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) campaignPanel.close();
      return;
    }
    if (e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) toggleSound();
      return;
    }
    if (travelKeys.has(e.code) || e.code === 'KeyI' || e.code === 'KeyB') campaignPanel.close();
    else return;
  }
  if (dialoguePanel?.active) {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) dialoguePanel.escape();
      return;
    }
    if (e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) toggleSound();
      return;
    }
    if (travelKeys.has(e.code) || e.code === 'KeyI' || e.code === 'KeyB') {
      closeDialogue();
      el('world').focus({ preventScroll: true });
    } else if (!sprintKeys.has(e.code)) return;
  }
  const zoomKey = { Minus: 1.2, NumpadSubtract: 1.2, Equal: 1 / 1.2, NumpadAdd: 1 / 1.2 }[e.code];
  if (zoomKey || e.code === 'Digit0' || e.code === 'Numpad0') {
    e.preventDefault();
    view.setZoom(zoomKey ? view.zoom * zoomKey : 1);
    return;
  }
  if (encounter) {
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      if (enemyAssessment.visible) { clearTarget(); el('world').focus({ preventScroll: true }); }
      else pause();
    }
    else if (e.code === 'KeyM' && !e.repeat) { e.preventDefault(); toggleSound(); }
    else combatUI.handleKey(e);
    return;
  }
  if (travelKeys.has(e.code) || sprintKeys.has(e.code)) {
    e.preventDefault();
    keys.add(e.code);
    if (pointer && travelKeys.has(e.code)) {
      pointer.checkHold = false;
      pointer.steering = false;
    }
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    if (field.escape()) return;
    if (state.heldResident >= 0 && core.ReleaseResidentHold()) return;
    if (core.CancelAction()) { clearTarget(); return; }
    if (selected) clearTarget();
    else pause();
    return;
  }
  if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
  const act = {
    KeyE: interact,
    KeyF: interact,
    KeyQ: () => {
      if (!mouse || field.placing) return;
      const hit = view.pick(mouse.x, mouse.y);
      if (targetKey(hit)) selectTarget(hit);
      else clearTarget();
    },
    KeyI: () => field.toggle('craft'),
    KeyB: () => { if (state.room < 0 && state.heldResident < 0) field.toggle('place'); },
    KeyN: toggleWorldAtlas,
    KeyC: openCharacterLedger,
    KeyG: () => field.toggleGrid(),
    KeyT: toggleTorch,
    KeyR: () => field.turn(),
    Space: () => core.Dodge(),
    KeyM: toggleSound,
  }[e.code];
  if (act) {
    e.preventDefault();
    act();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  if (playing) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) pause();
});
addEventListener('pagehide', save);
const canvas = el('world');
function travelInput() {
  return [
    +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')),
    +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp')),
  ];
}
function clearHover() {
  mouse = hovered = undefined;
  view?.setFocus(null);
  combatUI?.previewMove(null);
  showHover(null);
  canvas.style.cursor = '';
}
function refreshHover(now, force = false) {
  if (!mouse || pointer || field.placing || (!force && now - lastHover < 90)) return;
  lastHover = now;
  const hit = view.pick(mouse.x, mouse.y);
  const canSelect = encounter ? combatTarget(hit) || (encounter.phase === 'active' && enemyAssessment.canSelectHelper(hit)) : !!targetKey(hit);
  const next = canSelect && targetKey(hit) !== targetKey(selected) ? hit : null;
  if (targetKey(next) !== targetKey(hovered)) {
    hovered = next;
    view.setFocus(hovered);
  }
  const move = encounter?.phase === 'active' && hit && !targetKey(hit) &&
    encounter.cells.find((cell) => cell.q === hit.q && cell.r === hit.r);
  canvas.style.cursor = canSelect || move ? 'pointer' : '';
  combatUI.previewMove(move || null);
  showHover(encounter ? null : targetInfo(hovered), mouse);
}
function pointHover(event, force = false) {
  if (event.pointerType === 'touch' || field.placing) return;
  mouse = { x: event.clientX, y: event.clientY };
  refreshHover(performance.now(), force);
}
function canSteerPointer() {
  return !encounter && !dialoguePanel.active && !campaignPanel.active && !storyReader.active &&
    !marketPanel.active && !worldAtlas?.active && !cinematics?.active && !field.opened && !field.placing;
}
function footSurface({ x, z, built, room }) {
  if (room >= 0) return 'wood';
  if (built && x >= -2.9 && x <= 6.3 && Math.abs(z) <= 1.03) return 'wood';
  const bank = core.Bank(x, z);
  const track = Math.abs(z - (0.45 * Math.sin(x * 0.57) + 0.55));
  const pavedApproach = (x >= -16 && x <= -3.05) || (x >= 6.55 && x <= 13.3);
  if (pavedApproach && bank > 1.05 && track <= 0.52) return 'stone';
  return bank < 1.42 || track < 0.74 ? 'earth' : 'grass';
}
el('world').addEventListener('pointerdown', (e) => {
  if (!playing || paused || (e.button !== 0 && e.button !== 1)) return;
  if (pointer) {
    if (e.pointerType === 'touch' && pointer.touch && (!pointer.pinch || pointer.pinch.size === 1)) {
      pointer.pinch ??= new Map([[pointer.id, { x: pointer.clientX, y: pointer.clientY }]]);
      pointer.pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pointer.consumed = true;
      pointer.checkHold = false;
      canvas.setPointerCapture(e.pointerId);
      clearHover();
    }
    return;
  }
  const cameraOnly = e.button === 1;
  if (cameraOnly) e.preventDefault();
  const mousePress = !cameraOnly && e.pointerType === 'mouse';
  // Capture what the player touched before camera easing can move it out from under a held pointer.
  const press = !cameraOnly && !field.placing ? view.pick(e.clientX, e.clientY) : undefined;
  const checkHold = mousePress && canSteerPointer() && !travelInput().some(Boolean);
  // BitCraft starts an open-ground click on the press. An active job or water click
  // still waits for release because primary drag can mean camera orbit here.
  const groundPress = checkHold && state.planned === 0 && state.work < 0 && press?.kind === 'ground' && !press.water;
  pointer = {
    id: e.pointerId,
    touch: e.pointerType === 'touch',
    x: e.clientX,
    y: e.clientY,
    clientX: e.clientX,
    clientY: e.clientY,
    pressedAt: performance.now(),
    press,
    groundPress,
    checkHold,
    steering: false,
    consumed: cameraOnly,
    cameraOnly,
    bearing: view.bearing,
    tilt: view.tilt,
    drag: false,
  };
  el('world').setPointerCapture(e.pointerId);
  if (groundPress) {
    clearTarget();
    core.Go(press.x, press.z);
  }
});
el('world').addEventListener('pointermove', (e) => {
  if (playing && !paused && !pointer && e.pointerType !== 'touch') {
    field.hover(e.clientX, e.clientY);
    pointHover(e);
  }
  if (pointer?.pinch) {
    const finger = pointer.pinch.get(e.pointerId);
    if (finger && pointer.pinch.size === 2) {
      const [a, b] = pointer.pinch.values();
      const before = Math.hypot(a.x - b.x, a.y - b.y);
      finger.x = e.clientX;
      finger.y = e.clientY;
      const after = Math.hypot(a.x - b.x, a.y - b.y);
      if (before > 8 && after > 8) view.setZoom(view.zoom * before / after);
    } else if (finger) {
      finger.x = e.clientX;
      finger.y = e.clientY;
    }
    return;
  }
  if (!pointer || pointer.id !== e.pointerId) return;
  pointer.clientX = e.clientX;
  pointer.clientY = e.clientY;
  if (pointer.consumed && !pointer.cameraOnly) return;
  const dx = e.clientX - pointer.x;
  if (!pointer.drag && Math.hypot(dx, e.clientY - pointer.y) > 7) {
    pointer.drag = true;
    pointer.checkHold = false;
    if (pointer.groundPress) core.CancelAction();
    clearHover();
  }
  if (pointer.drag) {
    view.bearing = pointer.bearing - dx * 0.007;
    view.tilt = Math.max(0.34, Math.min(1.18, pointer.tilt + (e.clientY - pointer.y) * 0.0037));
  }
});
function releasePinch(id) {
  if (!pointer?.pinch) return false;
  pointer.pinch.delete(id);
  if (!pointer.pinch.size) pointer = undefined;
  return true;
}
el('world').addEventListener('pointerup', (e) => {
  if (releasePinch(e.pointerId)) return;
  if (!pointer || pointer.id !== e.pointerId) return;
  const gesture = pointer;
  pointer = undefined;
  if (!playing || paused) return;
  const click = !gesture.drag && !gesture.consumed;
  if (document.elementFromPoint(e.clientX, e.clientY) !== canvas) {
    if (click && gesture.groundPress) core.CancelAction();
    clearHover();
    return;
  }
  if (click && !gesture.groundPress && !field.pick(e.clientX, e.clientY)) usePointer(e, false, gesture.press);
  pointHover(e, true);
});
function usePointer(event, act, press) {
  if (marketPanel.active) marketPanel.close();
  if (dialoguePanel?.active) closeDialogue();
  if (campaignPanel.active) campaignPanel.close();
  field.close();
  const hit = press === undefined ? view.pick(event.clientX, event.clientY) : press;
  if (hit?.lootId !== undefined && encounter?.phase === 'victory') {
    core.VisitLoot(hit.lootId);
    return;
  }
  if (encounter) {
    if (encounter.phase === 'active' && (combatTarget(hit) || enemyAssessment.canSelectHelper(hit))) {
      selectTarget(hit);
      if (act && combatTarget(hit)) core.CombatAction('attack');
    } else if (hit && !targetKey(hit) && encounter.phase === 'active') core.Go(hit.x, hit.z);
    return;
  }
  // BitCraft's WASD controls downgrade peaceful quick actions to selection while moving.
  const manual = travelInput().some(Boolean);
  if (state.heldResident >= 0) {
    if (!manual && hit?.kind === 'ground') { clearTarget(); core.Go(hit.x, hit.z); }
    else if (!manual && act && hit?.site === state.heldResident) core.ReleaseResidentHold();
    return;
  }
  if (targetKey(hit)) {
    selectTarget(hit);
    const immediate = hit.doorId !== undefined || hit.lootId !== undefined || hit.roomAction;
    if ((act || immediate) && (!manual || hit.guard)) {
      const info = targetInfo(hit);
      if (info?.action && !info.disabled) useTarget(hit, info);
    }
    return;
  }
  if (manual) return;
  clearTarget();
  if (hit) core.Go(hit.x, hit.z);
}
canvas.addEventListener('contextmenu', (e) => {
  if (!playing || paused) return;
  e.preventDefault();
  if (!field.placing && !pointer?.pinch && !pointer?.drag && !pointer?.cameraOnly) {
    usePointer(e, true);
    pointHover(e, true);
  }
});
canvas.addEventListener('pointerleave', clearHover);
function releasePointer(event) {
  if (releasePinch(event.pointerId)) return;
  if (pointer?.id !== event.pointerId) return;
  if (pointer.groundPress && !pointer.consumed && !pointer.drag) core.CancelAction();
  pointer = undefined;
}
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('lostpointercapture', releasePointer);
el('world').addEventListener(
  'wheel',
  (e) => {
    if (!playing || paused) return;
    e.preventDefault();
    const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
    view.setZoom(view.zoom * Math.exp(e.deltaY * units * (e.ctrlKey ? .009 : .0016)));
  },
  { passive: false },
);
function steerPointer(now) {
  if (!pointer || !canSteerPointer()) return null;
  if (pointer.checkHold && now - pointer.pressedAt >= primaryHoldMs) {
    pointer.checkHold = false;
    if (pointer.press?.kind === 'ground') {
      pointer.steering = pointer.consumed = true;
      core.CancelAction();
      clearTarget();
      clearHover();
    }
  }
  return pointer.steering ? view.holdDirection(pointer.clientX, pointer.clientY, state) : null;
}
function frame(now) {
  const dt = Math.min((now - (last || now)) / 1000, 0.12);
  last = now;
  if (playing && !paused) {
    const [x, z] = travelInput();
    const a = view.cameraBearing;
    const steering = x || z ? null : steerPointer(now);
    if (dialoguePanel.active) {
      core.TalkTime(dt, dialogueSite);
      dialoguePanel.sync(now);
    } else if (campaignPanel.active || storyReader.active || marketPanel.active || worldAtlas?.active || cinematics?.active) core.Tick(dt, 0, 0, false);
    else core.Tick(
      dt,
      steering?.[0] ?? x * Math.cos(a) + z * Math.sin(a),
      steering?.[1] ?? -x * Math.sin(a) + z * Math.cos(a),
      keys.has('ShiftLeft') || keys.has('ShiftRight'),
    );
    const room = state.room;
    state = unpackState(core.State());
    if (room !== state.room) {
      clearTarget();
      livingBubbles?.clear();
  combatNumbers?.clear();
  pickupFeed?.clear();
  lastInventoryCounts.clear();
  hitFlashUntil = 0;
      pendingExchangeReply = null;
      field.reset();
      keys.clear();
      view.syncRoom(state, true);
    }
    view.syncResidents(core.Residents());
    refreshLoot();
    refreshCombat();
    refreshWorld();
    refreshTown();
    refreshLiving();
    field.checkReach();
    if (field.opened && !packOpened) sound.cue('ui');
    packOpened = field.opened;
    refreshHud();
    if (field.placing) {
      if (hovered || mouse) clearHover();
    } else refreshHover(now);
    refreshNearby(now);
    refreshTarget();
    if (now - (view.lastWaterMix ?? -500) > 200) {
      sound.riverDistance(state.room >= 0 ? 12 : core.Bank(state.x, state.z));
      view.lastWaterMix = now;
    }
    for (let s = core.Notice(); s; s = core.Notice()) {
      const i = s.indexOf('|');
      const type = s.slice(0, i), text = s.slice(i + 1);
      if (type === 'talk') dialogue(text);
      else if (type === 'story') showStoryCue(text);
      else if (type === 'reading') openWriting(text, true);
      else if (type === 'life-bell-echo') sound.cue('bell', { delay: 0.68 });
      else if (type === 'council') openCampaign(Number(text));
      else if (type === 'market') openMarket();
      else if (type === 'recipes') openWorkplace();
      else if (type === 'structure') openWorkplace(Number(text));
      else if (type === 'warn' && encounter?.residentSite < 0) {
        sound.cue(type);
        combatUI.setVoiceCaption(`${sentinelVoice.speaker}: “${sentinelVoice.text}”`);
        playDialogueVoice(sentinelVoice);
      }
      else {
        if (!encounter || !legacyCombatCues.has(type)) sound.cue(type);
        message(text, type);
      }
    }
    el('world-interaction').hidden = !!encounter || dialoguePanel.active || campaignPanel.active || storyReader.active || marketPanel.active || worldAtlas?.active || cinematics?.active || field.placing;
    transit?.tick(dt);
    if (pendingRealmStation) {
      const st = REALM_STATIONS[pendingRealmStation];
      if (!st || targetKey(selected) !== 'realm:' + pendingRealmStation) {
        pendingRealmStation = undefined;
      } else if (Math.hypot(state.x - st.x, state.z - st.z) <= st.reach) {
        const id = pendingRealmStation;
        pendingRealmStation = undefined;
        core.ReleaseMovement();
        activateRealmStation(id);
      } else if (state.planned === 0) {
        pendingRealmStation = undefined;
      }
    }
    worldAtlas?.update(now);
    cinematics?.update(dt);
    if (now - lastPillUpdate > 650) {
      lastPillUpdate = now;
      const pill = el('realm-transit-pill');
      if (pill && chronicle && transit) {
        const hidePill = !playing || paused || state.room >= 0 || !!encounter || dialoguePanel.active ||
          campaignPanel.active || storyReader.active || marketPanel.active || worldAtlas?.active || cinematics?.active;
        pill.hidden = hidePill;
        if (!hidePill) {
          const realm = chronicle.currentRealm;
          const sched = transit.scheduleForRealm(realm.id);
          const nextV = sched[0];
          pill.dataset.boarding = String(Boolean(nextV?.canBoardNow));
          el('realm-pill-name').textContent = realm.name.replace('The Mainland · ', '');
          el('realm-pill-eta').textContent = nextV
            ? (nextV.canBoardNow
              ? `${nextV.name} boarding (${Math.ceil(nextV.secondsUntilDeparture)}s)`
              : `${nextV.name} in ${Math.ceil(nextV.waitSeconds)}s`)
            : realm.act;
        }
      }
    }
    updateConversation(now);
    if (storyCaptionUntil && now >= storyCaptionUntil) clearStoryCaption();
    if (hideAt && now > hideAt) {
      showStatus('');
    }
    if (now - saveAt > 1800 && state.dirty) {
      save();
      saveAt = now;
    }
  }
  const objective = trackedObjective(town, trackedJob);
  if (!paused) {
    const visibleState = objective && objective.site !== state.objective ? { ...state, objective: objective.site } : state;
    const landed = view.frame(visibleState, dt, playing, encounter, life?.hours, transit);
    if (playing) updateLifeAudio(now);
    if (playing && landed) {
      const dx = view.river.landed.x - state.x,
        dz = view.river.landed.y - state.z;
      const right = dx * Math.cos(view.cameraBearing) - dz * Math.sin(view.cameraBearing);
      sound.splash(Math.hypot(dx, dz), right / 7);
    }
    if (playing && view.wadingEvent) {
      const { kind, energy } = view.wadingEvent;
      sound.wade(kind, energy);
    }
    if (playing) sound.footfall(state, view.hero.userData, view.wading.wet || !!view.wadingEvent, footSurface);
  }
  livingBubbles?.update(now, {
    visible: playing && !paused && state.room < 0 && !encounter && !dialoguePanel.active &&
      !campaignPanel.active && !storyReader.active && !marketPanel.active && !worldAtlas?.active && !cinematics?.active && !field.opened,
    view,
    positions: (id) => {
      const entry = view.livingCast.people.get(id);
      return entry?.group.visible ? entry.position : null;
    },
  });
  combatNumbers?.update(now, {
    visible: playing && !paused && state.room < 0,
    view,
    reduced: view.river.reduced.matches,
  });
  pickupFeed?.update(now);
  const hud = el('hud');
  if (hud) {
    hud.dataset.hitFlash = String(playing && now < hitFlashUntil && !view.river.reduced.matches);
    hud.dataset.lowHealth = String(playing && state.health > 0 && state.health <= 4);
  }
  guidance.update(state, {
    enabled: playing && state.room < 0,
    busy: !!encounter || paused || dialoguePanel.active || campaignPanel.active || storyReader.active || marketPanel.active || worldAtlas?.active || cinematics?.active || field.opened || field.placing,
    objective: objective?.site >= 0 ? { site: objective.site, label: objective.title } : null,
    landmarks: town?.sites,
    hours: life?.hours,
  });
  requestAnimationFrame(frame);
}
async function open() {
  const runtimeUrl = new URL(`runtime/dotnet.js?v=${version}`, document.baseURI).href;
  const [{ dotnet }, response] = await Promise.all([
    import(/* @vite-ignore */ runtimeUrl),
    fetch(new URL('models.json', document.baseURI)),
  ]);
  if (!response.ok) throw Error('The model catalogue could not load.');
  models = new Models(await response.json());
  const [runtime] = await Promise.all([dotnet.create(), models.load()]);
  const assembly = await runtime.getAssemblyExports('Tervain.Client.dll');
  core = assembly.Tervain.Bridge;
  core.Start('');
  state = unpackState(core.State());
  view = new ValeScene(el('world'), core, models);
  guidance = createGuidance(el('hud'), { core, view });
  livingBubbles = createLivingBubbles(el('hud'));
  combatNumbers = createCombatNumbers(el('hud'));
  pickupFeed = createPickupFeed(el('hud'));
  field = fieldPack(core, view, () => el('world').focus({ preventScroll: true }));
  enemyAssessment = createEnemyAssessment(core, (action) => {
    if (action !== 'signal') sound.cue('dice');
    save();
  });
  combatUI = createCombatUI(el('hud'), { onInspectEnemy() {
    if (encounter?.phase !== 'active') return;
    if (enemyAssessment.visible && combatTarget(selected)) { clearTarget(); return; }
    const hit = currentOpponent();
    if (!hit) return;
    selectTarget(hit);
  }, act: (action) => {
    if (action === 'loot') {
      const body = victoryLoot();
      if (body) core.VisitLoot(body.id);
      return;
    }
    if (!core.CombatAction(action)) return;
    if (combatManeuvers.has(action)) sound.cue(action);
    el('world').focus({ preventScroll: true });
  } });
  dialoguePanel = createDialoguePanel(el('hud'), {
    onLeave() { closeDialogue(); el('world').focus({ preventScroll: true }); },
    onChoose() { finishConversation(); },
    onSpeak: playDialogueVoice,
    onRoll({ site }) { return JSON.parse(core.RollDialogue(site)); },
    getResidentState(site) { return JSON.parse(core.ReadResidentSocial(site)); },
    onResidentAction({ site, id }) {
      const result = JSON.parse(core.ChooseResidentAction(site, id));
      if (result?.roll) sound.cue('dice');
      if (result?.code === 'property-taken' || result?.code === 'theft-caught') sound.cue('pickpocket');
      if (result?.code === 'property-returned') sound.cue('store');
      if (id === 'charm' && result?.roll) {
        view.playCharm(site, state, result.code === 'charm-applied');
        sound.cue('charm');
      }
      save();
      return result;
    },
  });
  campaignPanel = createCampaignPanel(el('hud'), {
    choose(site, id, lead) {
      if (!core.CampaignChoice(site, id)) return false;
      storyLead = voiceByClip(lead);
      save();
      return true;
    },
    speak: playDialogueVoice,
    onClose() {
      finishConversation();
      el('world').focus({ preventScroll: true });
    },
  });
  marketPanel = createMarketPanel(el('hud'), {
    barter(good) {
      core.Barter(good);
      state = unpackState(core.State());
      refreshLiving(true);
      save();
    },
    wait() {
      if (!core.WaitAtMarket()) return;
      state = unpackState(core.State());
      refreshLiving(true);
      save();
    },
    onClose() { if (!paused) el('world').focus({ preventScroll: true }); },
  });
  storyReader = createStoryReader(el('hud'), {
    onClose() {
      view.bellNight = false;
      if (!paused) el('world').focus({ preventScroll: true });
    },
  });
  chronicle = new SixRealmsChronicle();
  transit = new WorldTransit();
  applyActiveRealm(chronicle.currentRealm);
  cinematics = createCinematicDirector(el('hud'), {
    onCue(kind) { sound.cue(kind); },
    onScoreCue(theme) { sound.playVoyageCadence(theme); },
    onComplete(script) {
      if (script?.id) chronicle.markCinematicSeen(script.id);
      if (!paused) el('world').focus({ preventScroll: true });
    },
  });
  worldAtlas = createWorldAtlas(el('hud'), {
    chronicle,
    transit,
    onBoardVessel: handleVesselBoarding,
    onTeleportTown(town, realm) {
      el('atlas-toggle')?.setAttribute('aria-expanded', 'false');
      const landing = town.spawn3D;
      if (!playing || paused || encounter || !landing || !core.TryAtlasLanding(landing.x, landing.z)) {
        showStandingToast('Landing unavailable. Finish your encounter, release any hold and try from outside.', false);
        return;
      }
      clearTarget();
      keys.clear();
      state = unpackState(core.State());
      view.arrive(state);
      save();
      const res = chronicle.teleportToTown(town.id);
      if (res.ok) {
        applyActiveRealm(res.realm);
        sound.cue('craft');
        showStandingToast(`Shared landing for ${town.name} · ${realm.name.replace('The Mainland · ', '')} (${realm.gameTitle})`, true);
      }
    },
    onPlayCinematic(id, context) {
      el('atlas-toggle')?.setAttribute('aria-expanded', 'false');
      cinematics.play(id, context);
    },
    onQuestResolved(result) {
      view?.vessels?.syncConcord(chronicle.snapshot());
      if (result?.quest) {
        const rollSuffix = result.roll ? ` · ${result.roll.summary}` : '';
        showStandingToast(`${result.quest.title}${rollSuffix}`, true);
      }
    },
    onPerkLearned(res) {
      if (res?.perk) {
        sound.cue('craft');
        showStandingToast(`Mastery Learned: ${res.perk.name}`, true);
      }
    },
    onAttributeTrained(res) {
      if (res?.attr) {
        sound.cue('craft');
        showStandingToast(`${res.attr.short} trained to +${res.nextValue}`, true);
      }
    },
    onClose() {
      el('atlas-toggle')?.setAttribute('aria-expanded', 'false');
      if (!paused) el('world').focus({ preventScroll: true });
    },
  });
  refreshWorld(true);
  refreshTown(true);
  showTitle();
  syncSound();
  if (new URLSearchParams(location.search).has('qa')) {
    window.tervainQA = {
      version: core.Version(),
      get state() {
        return { ...state };
      },
      get world() { return world; },
      get living() { return life; },
      get livingPositions() {
        return view.livingCast.visibleEntries().map(({ actor, group, radius }) => ({
          id: actor.id, x: group.position.x, z: group.position.z, radius,
        }));
      },
      get doors() { return view.doors.map(({ marker, ...door }) => door); },
      get loot() { return JSON.parse(core.Loot()); },
      get rest() { return { short: core.CanShortRest(), long: core.CanLongRest(), hitDice: core.RestHitDice() }; },
      get wildlife() { return view.wildlife.snapshot; },
      get worldAudio() { return sound.worldAudio; },
      get nightBlend() { return view.water.material.uniforms.dusk.value; },
      get torch() { return view.torch.state; },
      get standing() { return computeValeStanding(town, state); },
      get sixRealms() {
        return {
          snapshot: () => chronicle.snapshot(),
          vessels: () => transit.vessels(),
          scheduleForRealm: (id) => transit.scheduleForRealm(id),
          openAtlas: (tab, realmId) => {
            worldAtlas.open(tab, realmId);
            el('atlas-toggle')?.setAttribute('aria-expanded', 'true');
          },
          closeAtlas: () => worldAtlas.close(),
          waitForArrival: (realmId, routeId) => transit.waitForArrival(realmId ?? chronicle.currentRealm.id, routeId),
          board: (routeId) => {
            const res = transit.board(routeId, chronicle.currentRealm.id);
            if (res.ok) {
              chronicle.arriveAtRealm(res.toRealmId, res.vessel.id);
              applyActiveRealm(chronicle.currentRealm);
            }
            return res;
          },
          stations: REALM_STATIONS,
          learnPerk: (perkId) => chronicle.learnPerk(perkId),
          trainAttribute: (attrId) => chronicle.trainAttribute(attrId),
          teleportToTown: (townId) => {
            const res = chronicle.teleportToTown(townId);
            if (res.ok) applyActiveRealm(res.realm);
            return res;
          },
          playCinematic: (id, ctx) => cinematics.play(id, ctx),
          skipCinematic: () => cinematics.skip(),
          resolveQuest: (questId, choiceId) => chronicle.resolveQuest(questId, choiceId),
        };
      },
      get town() { return town; },
      get nearby() { return nearby?.key ?? null; },
      get guide() { return trackedObjective(town, trackedJob); },
      get encounter() { return encounter; },
      get enemySupport() { return enemyAssessment.current; },
      get residents() { return Array.from(core.Residents()); },
      residentSocial(site) { return JSON.parse(core.ReadResidentSocial(site)); },
      get clock() { return core.ResidentClock(); },
      get combatEffects() { return view.combatEffects.snapshot; },
      get selected() { return targetKey(selected); },
      tilePlacement(recipe, x, z, rotation = 0) {
        return JSON.parse(core.CheckPlacement(recipe, x, z, rotation));
      },
      projectWorld(x, z, lift = 0.5) {
        return view.worldToScreen(x, z, lift);
      },
      projectWater(x, z) { return view.waterToScreen(x, z); },
      waterAt(x, z) { return core.WaterDepth(x, z, !!state.built); },
      riverCenter(z) { return core.RiverCenter(z); },
      get wading() { return view.wading.snapshot; },
      get destination() { return view.destination; },
      get lighting() { return view.lighting.snapshot; },
      pick(x, y) { return view.pick(x, y); },
      get playing() {
        return playing;
      },
      get paused() {
        return paused;
      },
      get assets() {
        return [
          ...new Set(
            models.objects
              .filter((o) => o.userData.source === 'catalogue')
              .map((o) => o.userData.slot),
          ),
        ];
      },
      get loadedAssets() { return [...models.templates.keys()]; },
      get cast() {
        return [view.hero, ...view.residents.values(), view.guard].map((o) => ({
          slot: o.userData.slot,
          pose: o.userData.pose,
          clip: o.userData.action?.getClip().name,
        }));
      },
      get failedModels() {
        return models.failures;
      },
      get draws() {
        return view.renderer.info.render.calls;
      },
      get zoom() { return view.zoom; },
      get cameraTilt() {
        return view.cameraTilt;
      },
      get river() {
        const fish = view.river.trout.position,
          wake = view.water.material.uniforms.swimmer.value;
        return {
          fish: [fish.x, fish.y, fish.z],
          wake: [wake.x, wake.y],
        };
      },
      get audio() {
        return {
          muted: sound.muted,
          splashCount: sound.splashCount,
          wadeCount: sound.wadeCount,
          voice: sound.voiceState,
          effects: sound.effectState,
          streams: (sound.loops ?? []).map((m) => ({ ready: m.readyState, paused: m.paused })),
        };
      },
      project(i, lift = 0.5) {
        const v = view.siteWorld[i].clone();
        v.y += lift;
        v.project(view.camera);
        return [(v.x + 1) * innerWidth * 0.5, (1 - v.y) * innerHeight * 0.5];
      },
    };
  }
  requestAnimationFrame(frame);
}
open().catch((error) => {
  console.error('The Vale could not open.', error);
  el('start-label').textContent = 'Reload the Vale';
  el('start').disabled = false;
  el('start').onclick = () => location.reload();
  document.querySelector('.opening').textContent =
    'The 3D scene could not open. Check that WebGL and WebAssembly are enabled, then reload.';
});
