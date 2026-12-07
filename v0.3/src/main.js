import { combatContactTime } from './combat-effects.js';
import { footSurface } from './foot-surface.js';
import './action-colors.css';
import { version } from '../package.json';
import { actionIcon } from './action-icons.js';
import { buildWorkCode, unpackState } from './state.js';
import { hammerTool } from './gather-tool.js';
import { Models, fetchModelBytes } from './models.js';
import { ValeScene } from './scene.js';
import { Soundscape } from './sound.js';
import { sentinelVoice, voiceByClip } from './voice-lines.js';
import { createCampaignPanel } from './campaign-panel.js';
import { createStoryReader } from './story-reader.js';
import { fieldPack } from './field-pack.js';
import { campfireCooking, chooseNearby, describeTarget, lootDescription, nearbyTargets, showHover, showNearby, showTarget, targetKey } from './target-ui.js';
import { createCombatUI } from './combat-ui.js';
import { createEnemyAssessment } from './enemy-assessment.js';
import { createDialoguePanel } from './dialogue-panel.js';
import { createGuidance } from './guidance.js';
import { showTownJournal, trackedObjective } from './town-journal.js';
import { createMarketPanel, marketArrivalHint, marketTime } from './market-panel.js';
import { livingCaptionMs, livingExchangeLine, livingLine } from './living-voices.js';
import { villagerReply, neighborExchange } from './living-dialogue.js';
import { createLivingBubbles } from './living-bubbles.js';
import { keepTouchRoute, createCombatNumbers } from './combat-feedback.js';
import { createPickupFeed } from './pickup-feed.js';
import { storagePrefix } from './storage.js';

const el = (id) => document.getElementById(id);
const saveKey = storagePrefix + 'reed-crossing:1';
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
  encounter = null,
  combatStamp,
  pendingRiskyHex,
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
let lastHud = '', lastObjective = '', lastWork = '';
let packOpened = false;
let townContext, trackedJob, benchRestriction = '';
let nearby, nearbySignature = '', nextNearby = 0;
let life, lifePollAt = 0, heardLivingAt = 0, nextLivingStep = 0, nextWildlifeCue = 0;
let lastLivingId, lastLivingClip, pendingListener;
let nextNeighborChatAt = 0, pendingExchangeReply = null;
const neighborhoodChats = new Map();
let hitFlashAt = 0, hitFlashUntil = 0, recoveryUntil = 0;
const lastInventoryCounts = new Map();
const seenLivingEvents = new Set();
let storyCaptionUntil = 0;
let storyLead = null;
let nextStoryLine = null;
let pointer, worldReveal;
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
  [buildWorkCode]: ['Building', 'build'],
  11: ['Uprooting the stump', 'gather'],
};
const noticeCues = {
  grapple: ['control', 'grapple'],
  wood: ['gather', 'timber'], rush: ['gather', 'reeds'], herb: ['gather', 'reeds'],
  stone: ['gather', 'stone'], copper: ['gather', 'ore'], 'tree-fall': ['gather', 'timber'],
  'stump-pull': ['gather', 'timber'], craft: ['craft', 'craft'], build: ['build', 'build'],
  place: ['build', 'build'], store: ['storage', 'inventory'], loot: ['storage', 'inventory'], rest: ['recovery', 'hit-points'],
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
function playDialogueVoice(line, next = null, story = false) {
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
    story,
    deadline: performance.now() + 3600,
  };
  conversation = turn;
  void sound.speak(line.clip, line.speaker, line.text, turn.deadline).then((started) => {
    if (conversation !== turn) return;
    gesture(actor);
    if (started) turn.phase = 'speaking';
    else completeVoice(turn);
  });
  if (next) sound.warmVoice(next.clip);
}
function completeVoice(turn) {
  if (conversation !== turn) return;
  finishConversation();
  if (turn.next) playDialogueVoice(turn.next);
}
function clearStoryCaption() {
  nextStoryLine = null;
  storyCaptionUntil = 0;
  el('story-caption').hidden = true;
}
function showStoryLine(line) {
  const caption = el('story-caption');
  caption.firstElementChild.textContent = line.speaker + ' · ';
  caption.lastElementChild.textContent = line.text;
  caption.hidden = false;
  storyCaptionUntil = performance.now() + Math.max(2300, 600 + line.text.length * 43);
  playDialogueVoice(line, null, true);
}
function showStoryCue(clip) {
  const line = voiceByClip(clip);
  if (!line) return;
  const lead = storyLead;
  storyLead = null;
  nextStoryLine = lead ? line : null;
  showStoryLine(lead ?? line);
}
function advanceStoryCaption(now) {
  if (!storyCaptionUntil || now < storyCaptionUntil || conversation?.story) return;
  const next = nextStoryLine;
  if (!next) clearStoryCaption();
  else {
    nextStoryLine = null;
    showStoryLine(next);
  }
}
function openWriting(id) {
  if (!storyReader.open(id, town?.campaign.ending)) return;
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
  clearStoryCaption();
  closeDialogue();
  core.Start(fresh ? '' : readSave());
  playing = true;
  paused = false;
  keys.clear();
  lastHud = '';
  packOpened = false;
  trackedJob = undefined;
  try {
    const key = saveKey + ':tracked-job';
    if (fresh || !readSave()) localStorage.removeItem(key);
    else trackedJob = localStorage.getItem(key) || undefined;
  } catch {
    // The active lead is still available when browser storage is blocked.
  }
  combatStamp = undefined;
  clearTarget();
  state = unpackState(core.State());
  seenLivingEvents.clear();
  lastLivingId = lastLivingClip = pendingListener = undefined;
  pendingExchangeReply = null;
  neighborhoodChats.clear();
  livingBubbles?.clear();
  combatNumbers?.clear();
  pickupFeed?.clear();
  lastInventoryCounts.clear();
  hitFlashUntil = recoveryUntil = 0;
  heardLivingAt = performance.now() + 4200;
  nextNeighborChatAt = performance.now() + 9500;
  refreshLiving(true, true);
  view.syncResidents(core.Residents(), true);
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
function surfaceAt(point) { return footSurface(core, point); }

function travelerFootSurface(state) {
  const { x, z } = view.bootContact(state);
  return surfaceAt({ x, z, built: state.built, room: state.room });
}

function worldSoundAt(point) {
  const dx = point.x - state.x, dz = point.z - state.z;
  return {
    distance: Math.hypot(dx, dz),
    pan: Math.max(-1, Math.min(1, (dx * Math.cos(view.cameraBearing) - dz * Math.sin(view.cameraBearing)) / 7)),
  };
}

function nearestCampfireSound() {
  let nearest = null;
  const range = 5.5;
  for (const fire of world?.placements ?? []) {
    if (fire.project || fire.slot !== 'campfire') continue;
    const position = worldSoundAt(fire);
    if (position.distance >= (nearest?.distance ?? range)) continue;
    nearest = { ...position, strength: .78 * Math.min(1, (range - position.distance) / 1.5) };
  }
  return nearest;
}

function sayLiving(person, now, subtitle = false, event) {
  if (subtitle) view.livingCast.greet(person.actor.id, state, 3.6);
  const line = livingLine(person.actor, event, lastLivingClip, life, subtitle);
  const reply = subtitle ? villagerReply(person.actor, life, state) : '';
  const spoken = line?.text || reply;
  const detail = [person.actor.activity, person.actor.condition].filter(Boolean).join(' · ');
  const caption = spoken || detail || person.actor.background;
  const duration = livingCaptionMs(caption, line);
  if (spoken && state.room < 0) livingBubbles?.show(person.actor.id, person.actor.name, spoken, duration);
  if (subtitle) showStatus(`${person.actor.name} · ${caption}`, duration);
  if (!line) {
    if (subtitle) person.barkTime = Math.max(person.barkTime ?? 0, 2.5);
    return;
  }
  lastLivingId = person.actor.id;
  lastLivingClip = line.clip;
  heardLivingAt = now + (subtitle ? 12500 : 15000);
  person.barkTime = Math.min(3.2, line.durationSeconds);
  void sound.worldBark(line.clip, () =>
    state.room < 0 && person.group.visible ? worldSoundAt(person.group.position) : null, { prompted: subtitle });
}

function greetNeighbor(person, now, offerLoaf = false) {
  if (offerLoaf && core.OfferRuthLoaf()) {
    refreshLiving(true);
    sound.cue('store');
  }
  sayLiving(person, now, true);
}

function refreshLiving(force = false, fresh = false) {
  const now = performance.now();
  if (!force && now < lifePollAt) return;
  lifePollAt = now + 290;
  core.ObserveMarketArrivals(fresh ? '' : view.livingCast.marketArrivals());
  const previousHours = life?.hours;
  life = JSON.parse(core.LivingVale());
  const timeSkipped = previousHours !== undefined && life.hours - previousHours > .20;
  view.livingCast.update(life, fresh || state.room >= 0);
  view.equipSupporter(life.supporter?.id);
  view.townSites.get(33)?.setVigil(life.actors.some(actor => actor.id === 'priest' && actor.condition === 'In mourning'));
  view.townSites.get(11)?.setSalvageSack(life.salvageSackOnWagon);
  view.syncOven(life.ovenHot, life.ovenTrayLoaves);
  view.syncDeliverySpace(life.blockedDelivery);
  marketPanel?.update(life, state.timber);
  const occurrences = new Map();
  for (const event of life.events) {
    const fields = [event.hour, event.kind, event.actor, event.good, event.text].join('|');
    const count = (occurrences.get(fields) ?? 0) + 1;
    occurrences.set(fields, count);
    const key = `${fields}|${count}`;
    if (seenLivingEvents.has(key)) continue;
    seenLivingEvents.add(key);
    if (fresh || timeSkipped || life.hours - event.hour > .048) continue;
    const marketTransfer = event.good && ['delivery', 'purchase', 'barter', 'gift'].includes(event.kind) && life.marketOpen;
    const contact = marketTransfer ? (point) => {
      if (state.room >= 0 || dialoguePanel.active || campaignPanel.active) return;
      const cue = event.good === 'stone' ? 'trade-stone' : event.good === 'herbs' ? 'trade-herbs' : 'trade';
      sound.playWorldCue(cue, { ...worldSoundAt(point), gain: .72 });
    } : undefined;
    const animated = view.livingCast.moveWare(event, life, state, view.river.reduced.matches, contact);
    const speaker = view.livingCast.people.get(['purchase', 'barter', 'gift'].includes(event.kind) ? 'trader' : event.actor);
    if (event.kind === 'assembly-freight' && speaker?.group.visible && state.room < 0)
      sound.playWorldCue('cart', { ...worldSoundAt(speaker.position), gain: .65 });
    if (marketTransfer && state.room < 0 && !dialoguePanel.active && !campaignPanel.active) {
      const location = { x: life.marketX, z: life.marketZ };
      if (!animated) contact(location);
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

function neighborsCanTalk(a, b) {
  const range = a.actor.id === 'trader' || b.actor.id === 'trader' ? 2.55 : 2.2;
  return a.position.distanceTo(b.position) <= range;
}

function speakNeighborLine(speaker, listener, text) {
  const line = livingExchangeLine(speaker.id, text);
  const duration = line ? livingCaptionMs(text, line) : 4000;
  view.livingCast.exchange(speaker.id, listener.id, (duration + 100) / 1000);
  livingBubbles.show(speaker.id, speaker.name, text, duration);
  if (line) {
    const person = view.livingCast.people.get(speaker.id);
    void sound.worldBark(line.clip, () =>
      canInteractNearby() && state.room < 0 && person?.group.visible ? worldSoundAt(person.position) : null,
    { exchange: true });
  }
  return duration;
}

function updateLifeAudio(now) {
  if (!life) return;
  sound.trackWorldBark(state.room >= 0);
  if (state.room >= 0) {
    sound.updateLivingAudio({ hour: life.hour, activity: 0, encounter: false, indoors: true });
    view.wildlife.drainCues();
    return;
  }
  const neighbors = view.livingCast.visibleEntries().map((person) => ({
    person, distance: worldSoundAt(person.group.position).distance,
  })).filter(({ distance }) => distance < 10).sort((a, b) => a.distance - b.distance);
  sound.updateLivingAudio({ hour: life.hour, activity: Math.min(.8, neighbors.length / 7), encounter: encounter?.phase === 'active' });
  const wildlife = view.wildlife.drainCues();
  const footfall = neighbors.find(({ person, distance }) =>
    person.walking && person.rig.userData.footContact != null && distance < 5.3)?.person;
  if (footfall && !encounter && now >= nextLivingStep) {
    const { x, z } = footfall.position;
    const surface = surfaceAt({ x, z, built: state.built, room: -1 });
    if (sound.playWorldCue('step-' + surface, { ...worldSoundAt(footfall.position), gain: .46 }))
      nextLivingStep = now + 230;
  }
  if (!canInteractNearby()) return;
  if (now >= nextWildlifeCue) {
    wildlife.sort((a, b) => a.distance - b.distance);
    for (const animal of wildlife) {
      const locate = () => worldSoundAt(animal);
      if (sound.playWorldCue(animal.kind, { ...locate(), gain: .84, range: 10, locate })) {
        nextWildlifeCue = now + 3100;
        break;
      }
    }
  }
  if (pendingListener) {
    const approach = pendingListener;
    const person = view.livingCast.people.get(approach.id);
    if (!person?.group.visible || targetKey(selected) !== 'person:' + approach.id) {
      pendingListener = undefined;
      core.CancelAction();
    } else {
      const { x, z } = person.position;
      if (core.CanTalkToNeighbor(x, z)) {
        pendingListener = undefined;
        core.CancelAction();
        greetNeighbor(person, now, approach.offerLoaf);
      } else if (now >= approach.retryAt && (state.planned === 0 || Math.hypot(x - approach.x, z - approach.z) > .75)) {
        approach.retryAt = now + 350;
        if (core.ApproachNeighbor(x, z, true)) Object.assign(approach, { x, z });
        else if (state.planned === 0) {
          pendingListener = undefined;
          message("There’s no clear way to " + person.actor.name + " from here.", 'hint');
        }
      }
    }
  }
  if (pendingExchangeReply && now >= pendingExchangeReply.at && !sound.worldSpeaking) {
    const { firstId, secondId, firstText, text } = pendingExchangeReply;
    pendingExchangeReply = null;
    const first = view.livingCast.people.get(firstId);
    const second = view.livingCast.people.get(secondId);
    const stillTalking = first?.group.visible && second?.group.visible && !first.walking && !second.walking &&
      neighborsCanTalk(first, second) && worldSoundAt(second.position).distance < 11;
    if (stillTalking && !sound.speaking) {
      const lines = neighborExchange(first.actor, second.actor, life, state);
      if (lines?.[0][1] === firstText && lines[1][1] === text)
        speakNeighborLine(second.actor, first.actor, text);
    }
  }
  if (!pendingExchangeReply && now >= nextNeighborChatAt && !sound.speaking && !sound.worldSpeaking && livingBubbles && livingBubbles.count === 0) {
    const awake = neighbors.filter(({ person, distance }) =>
      distance < 10.5 && !person.walking && !/sleeping|fever|ill in bed/i.test(person.actor.activity));
    outer: for (let i = 0; i < awake.length; i++) {
      for (let j = i + 1; j < awake.length; j++) {
        const a = awake[i].person, b = awake[j].person;
        if (!neighborsCanTalk(a, b)) continue;
        const pairKey = [a.actor.id, b.actor.id].sort().join('+');
        if ((neighborhoodChats.get(pairKey) ?? 0) > now) continue;
        const lines = neighborExchange(a.actor, b.actor, life, state);
        if (!lines) continue;
        const [[first, firstText], [second, secondText]] = lines;
        const duration = speakNeighborLine(first, second, firstText);
        pendingExchangeReply = { firstId: first.id, secondId: second.id, firstText, text: secondText, at: now + duration + 100 };
        neighborhoodChats.set(pairKey, now + 95000);
        nextNeighborChatAt = now + 22000;
        break outer;
      }
    }
  }
  if (sound.muted || sound.speaking || pendingExchangeReply || livingBubbles?.count || now < heardLivingAt || keys.has('ShiftLeft') || keys.has('ShiftRight')) return;
  const near = neighbors.find(({ person, distance }) => distance < 8 && person.actor.id !== lastLivingId &&
    livingLine(person.actor, undefined, '', life));
  if (near) sayLiving(near.person, now);
}

function openMarket() {
  closeDialogue();
  campaignPanel.close();
  storyReader.close();
  clearStoryCaption();
  livingBubbles?.clear();
  pendingExchangeReply = null;
  clearTarget();
  field.close();
  keys.clear();
  pointer = undefined;
  core.ReleaseMovement();
  refreshLiving(true);
  marketPanel.open(life, state.timber);
}

function indoorObjectiveAction(objective, site, room) {
  if (room < 0 || site < 0 || objective?.craftRecipe) return null;
  return room === 2 && site === 10 ? 'ledger' : 'leave';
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
  const showRecovery = performance.now() < recoveryUntil;
  const sig = [
    state.health,
    showRecovery,
    site,
    title,
    objective?.nodeId,
    state.room,
  ].join(',');
  if (sig !== lastHud) {
    el('objective-text').textContent = title;
    const control = el('objective');
    const handCraft = objective?.craftRecipe;
    control.dataset.actionTone = handCraft ? 'craft' : 'movement';
    const roomAction = indoorObjectiveAction(objective, site, state.room);
    const continuesOutside = roomAction === 'leave';
    control.title = handCraft ? 'Braid rope where you stand' :
      continuesOutside ? 'Leave this building and continue to the objective' :
      roomAction === 'ledger' ? 'Walk to the ledger and record the crossing' :
      objective?.nodeId != null ? 'Walk to the source and harvest' : 'Walk to this objective';
    control.querySelector('img').src = `${import.meta.env.BASE_URL}icons/${handCraft ? 'craft' : continuesOutside ? 'exit' : 'objective'}.png`;
    control.disabled = site < 0;
    control.parentElement.hidden = site < 0;
    el('hearts').parentElement.hidden = state.health === 12 && !showRecovery;
    el('hearts').classList.toggle('recovered', showRecovery);
    el('hearts').textContent = `${state.health} / 12 HP`;
    lastHud = sig;
  }
  const project = state.work === buildWorkCode
    ? world?.placements.find(placement => placement.id === state.workSubject && placement.project)
    : undefined;
  const workIdentity = `${state.work}:${state.workSubject}:${project?.workFunded ?? ''}`;
  if (workIdentity !== lastWork) {
    lastWork = workIdentity;
    const card = el('work-card');
    card.hidden = state.work < 0;
    if (!card.hidden) {
      const [label, tone] = workCues[state.work] ?? ['Working', 'neutral'];
      el('work-label').textContent = core.WorkLabel() || label;
      card.dataset.actionTone = tone;
    }
    const funding = el('work-funding');
    const partial = project && project.workFunded < project.workRequired;
    funding.hidden = !partial;
    if (partial) {
      funding.textContent = `Supplies cover ${project.workFunded} of ${project.workRequired} steps`;
      card.style.setProperty('--funded-work', `${project.workFunded / project.workRequired * 100}%`);
      el('work').setAttribute('aria-describedby', 'work-funding');
    } else {
      el('work').removeAttribute('aria-describedby');
    }
  }
  if (state.work >= 0) el('work').value = state.workFraction;
}
function refreshCombat({ restored = false } = {}) {
  if (combatStamp === state.combatRevision) return;
  combatStamp = state.combatRevision;
  const previous = encounter;
  encounter = JSON.parse(core.Encounter());
  const retainedRoute = keepTouchRoute(pendingRiskyHex, previous, encounter);
  pendingRiskyHex = retainedRoute && { ...retainedRoute, tap: pendingRiskyHex.tap };
  view.setCombatArea(encounter?.cells ?? []);
  view.setCombatRoute(pendingRiskyHex, state);
  if (!restored && previous?.phase === 'active' && encounter?.phase === 'victory')
    sound.resolveEncounter();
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
      const delayMs = view.river.reduced.matches ? 0 : combatContactTime(effect.kind) * 1000;
      const number = { ...targetPos, delayMs };
      if (effect.kind === 'cure-wounds') {
        combatNumbers?.spawn({ ...number, text: `+${effect.amount ?? 0} HP`, tone: 'heal' });
      } else if (!effect.hit) {
        const text = { 'sacred-flame': 'EVADED', grapple: 'SLIPPED', escape: 'HELD' }[effect.kind] ?? 'MISS';
        combatNumbers?.spawn({ ...number, text, tone: 'miss', durationMs: 900 });
      } else if (Number.isInteger(effect.amount)) {
        const damage = effect.amount > 0 ? `−${effect.amount}` : '';
        const text = damage ? effect.critical ? `CRIT ${damage}` : damage
          : effect.target === 'player' && encounter.player.dead ? 'DEAD' : 'HIT';
        combatNumbers?.spawn({ ...number, text, tone: effect.critical ? 'crit' : 'damage', critical: effect.critical });
        if (effect.target === 'player') {
          hitFlashAt = performance.now() + delayMs;
          hitFlashUntil = hitFlashAt + 340;
        }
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
  combatUI.update(encounter, victoryLoot(), restored);
  combatUI.previewMove(pendingRiskyHex, !!pendingRiskyHex);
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
function refreshTown(force = false) {
  const signature = [state.worldRevision, state.objective, state.guardHealth > 0, state.health, state.combatRevision].join(',');
  if (!force && signature === townContext) return;
  townContext = signature;
  town = JSON.parse(core.Town());
  if (trackedJob && town.jobs.some(job => job.id === trackedJob && job.status === 'complete'))
    storeTownPin(undefined);
  view.syncTown(town);
}
let worldContext;
function refreshWorld(force = false) {
  refreshLoot(force);
  const context = [state.worldRevision, state.near, state.nearPlacement, state.heldResident, state.health, state.combatRevision, state.work, state.room].join(',');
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
  { roomAction: 'ledger', name: 'Waystation ledger', action: 'Read ledger', tone: 'record', icon: 'history' },
  { roomAction: 'bind-dressing', name: 'Herbalist’s table', action: 'Bind dressing', tone: 'gather', icon: 'craft' },
];
function restTargetInfo(info, block, longRest) {
  return { ...info, disabled: !!block, detail: block || core.RestPreview(longRest), previewDetails: true };
}

function targetInfo(hit) {
  if (hit?.doorId !== undefined) {
    const door = view.doors[hit.doorId];
    return door && state.room < 0 && (door.id === 0 || state.built)
      ? { name: door.name, action: 'Enter', tone: 'movement', icon: 'enter' } : null;
  }
  if (hit?.lootId !== undefined) {
    const loot = view.loot.get(hit.lootId);
    if (!loot) return null;
    return { name: loot.name, detail: lootDescription(loot),
      action: 'Loot', disabled: loot.takeable === 0, tone: 'storage', icon: 'inventory', previewDetails: true };
  }
  if (hit?.roomAction) {
    if (state.room < 0) return null;
    const action = roomActions.find(entry => entry.roomAction === hit.roomAction);
    if (hit.roomAction === 'ledger') {
      const report = town?.sites.find(site => site.site === 10);
      return { ...action, action: report?.enabled ? 'Record the crossing' : 'Read ledger', detail: report?.detail };
    }
    if (hit.roomAction === 'bind-dressing') {
      const recipe = world?.recipes.find(entry => entry.id === 'dressing');
      const materials = recipe?.cost.map(({ count, name }) => `${count} × ${name}`).join(' · ');
      const block = recipe?.block === 'Missing materials.' ? `Requires ${materials}.` : recipe?.block;
      const detail = recipe?.approaching ? 'Walking to the herbalist’s table.'
        : recipe?.working ? 'Binding dressing.'
        : recipe?.batch ? 'Resume with the materials already set aside.' : `${materials} · Recover up to 3 HP when applied.`;
      return { ...action, action: recipe?.batch ? 'Resume dressing' : action.action,
        disabled: !recipe?.canMake, detail: block || detail, previewDetails: true };
    }
    if (hit.roomAction === 'short-rest' || hit.roomAction === 'long-rest') {
      const longRest = hit.roomAction === 'long-rest';
      const block = longRest ? core.LongRestBlock() : core.ShortRestBlock();
      return restTargetInfo(action, block, longRest);
    }
    return action;
  }
  if (hit?.site === 34 && life && !life.marketOpen) {
    const nextDay = Math.floor(life.hour * 60) >= life.closesAt;
    return { name: 'Westbank market', action: 'Check opening hours',
      detail: `Stall closed · Opens ${nextDay ? 'tomorrow ' : 'at '}${marketTime(life.opensAt)}`,
      tone: 'record', icon: 'inspect' };
  }
  const traderServing = life?.marketOpen && life.vendorAtCounter;
  const marketTarget = hit?.site === 34 || (hit?.livingId === 'trader' && traderServing);
  if (marketTarget && life?.marketOpen && life.tradeRestriction) {
    return { name: 'Westbank market', action: 'Browse the stall',
      detail: `${life.tradeRestriction} See the Westbank notice board.`, tone: 'record', icon: 'inspect' };
  }
  if (hit?.site === 34 && life?.marketOpen && !life.vendorAtCounter) {
    return { name: 'Westbank market', action: 'Browse the stall',
      detail: marketArrivalHint, tone: 'record', icon: 'inspect' };
  }
  if (hit?.livingId) {
    const entry = view.livingCast.people.get(hit.livingId);
    if (!entry?.group.visible) return null;
    const actor = entry.actor;
    if (actor.id === 'trader' && traderServing) {
      return { name: actor.name, detail: `${actor.role} · ${actor.activity}`, action: 'Trade', tone: 'storage', icon: 'inventory' };
    }
    if (actor.id === 'wayfarer' && actor.condition === 'Hungry' &&
        world?.inventory.some(item => item.id === 'bread' && item.count > 0)) {
      return { name: actor.name, detail: 'Ruth missed the common loaf today.', action: 'Talk',
        tone: 'conversation', icon: 'talk',
        secondary: { action: 'Offer an oat loaf', tone: 'recovery', icon: 'inventory', offerLoaf: true } };
    }
    return { name: actor.name, detail: `${actor.role} · ${actor.activity}`, action: 'Talk', tone: 'conversation', icon: 'talk' };
  }
  if (hit?.guard && town?.campaign?.sentinelReleased) return null;
  const info = describeTarget(hit, state, world, (site) => core.SiteName(site), (site) => core.ResidentActivity(site), town?.sites, benchRestriction);
  if (info?.action === 'Short rest' && hit?.placementId !== undefined) {
    const block = core.CampfireRestBlock(hit.placementId);
    return { ...restTargetInfo(info, block, false), secondary: campfireCooking(world) };
  }
  return info;
}
function currentOpponent() {
  return view.focusAnchor(encounter.residentSite >= 0 ? { site: encounter.residentSite } : { guard: true });
}
function combatTarget(hit) {
  return encounter?.residentSite >= 0 ? hit?.site === encounter.residentSite : hit?.guard;
}
function clearTarget() {
  pendingRiskyHex = undefined;
  view?.setCombatRoute(null, state);
  combatUI?.previewMove(null);
  enemyAssessment?.hide();
  combatUI?.markInspected(false);
  pendingListener = undefined;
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
  if (pendingListener && hit?.livingId !== pendingListener.id) {
    pendingListener = undefined;
    core.CancelAction();
  }
  if (pendingRiskyHex) {
    pendingRiskyHex = undefined;
    view.setCombatRoute(null, state);
    combatUI?.previewMove(null);
  }
  selected = hit;
  view.setFocus(hit, { selected: true });
  refreshNearby(performance.now(), true);
  refreshTarget();
}
function canInteractNearby() {
  return playing && !paused && !encounter && !dialoguePanel?.active && !campaignPanel?.active && !storyReader?.active && !marketPanel?.active && !field.opened && !field.placing &&
    state.work < 0;
}
function currentNearbyChoice() {
  if (state.heldResident >= 0) {
    const hit = { site: state.heldResident };
    return { hit, key: targetKey(hit), info: { name: core.SiteName(hit.site), action: 'Release hold', tone: 'control', icon: 'grapple' } };
  }
  const objective = trackedObjective(town, trackedJob);
  if (state.room >= 0) {
    const targets = view.interior?.proxies.map(proxy => proxy.userData.target) ?? [];
    const hits = Array.from(core.NearbyRoomActions(), index =>
      targets.find(target => target.roomAction === roomActions[index]?.roomAction)).filter(Boolean);
    const roomAction = indoorObjectiveAction(objective, objective?.site ?? state.objective, state.room);
    return chooseNearby(hits, targetInfo, selected, hovered, roomAction ? { roomAction } : null);
  }
  const body = core.NearLoot();
  const door = core.NearDoor();
  const hits = [];
  if (body >= 0) hits.push({ lootId: body });
  if (door >= 0) hits.push({ doorId: door });
  hits.push(...nearbyTargets(core.Nearby()));

  const neighbors = [];
  for (const person of view.livingCast.visibleEntries()) {
    if (person.resting || person.actor.id === 'trader' || person.actor.id === 'bandit') continue;
    const { x, z } = person.position;
    const distance = Math.hypot(x - state.x, z - state.z);
    if (distance < 1.65 && core.CanTalkToNeighbor(x, z))
      neighbors.push({ livingId: person.actor.id, distance });
  }
  hits.push(...neighbors.sort((a, b) => a.distance - b.distance));
  const objectiveHit = objective?.doorId != null ? { doorId: objective.doorId }
    : objective?.nodeId != null ? { nodeId: objective.nodeId } : { site: objective?.site };
  return chooseNearby(hits, targetInfo, selected, hovered, objectiveHit);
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
  const shown = state.heldResident < 0 && info?.action ? null : nearby?.info;
  const signature = shown ? `${nearby.key}|${shown.action}|${shown.name}|${shown.previewDetails ? shown.detail : ''}` : '';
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
  enemyAssessment?.update(selected, fighting ? encounter : null, fighting ? combatUI.inspectionHost : shown ? el('target') : null);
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
  else if (info?.disabled && info.detail) message(info.detail, 'hint');
  else interactNearby();
}
function useTarget(hit, info) {
  if (pointer) {
    pointer.checkHold = false;
    pointer.steering = false;
  }
  if (pendingListener && hit.livingId !== pendingListener.id) {
    pendingListener = undefined;
    core.CancelAction();
  }
  if (hit.doorId !== undefined) core.VisitDoor(hit.doorId);
  else if (hit.lootId !== undefined) core.VisitLoot(hit.lootId);
  else if (hit.roomAction) core.UseRoomAction(roomActions.findIndex(entry => entry.roomAction === hit.roomAction));
  else if (hit.livingId) {
    if (hit.livingId === 'trader' && life?.marketOpen && life.vendorAtCounter) {
      core.Visit(34);
      return;
    }
    const person = view.livingCast.people.get(hit.livingId);
    if (!person?.group.visible) return;
    const { x, z } = person.position;
    if (core.CanTalkToNeighbor(x, z)) {
      pendingListener = undefined;
      core.CancelAction();
      greetNeighbor(person, performance.now(), info?.offerLoaf);
    } else if (core.ApproachNeighbor(x, z, false)) {
      pendingListener = { id: hit.livingId, x, z, offerLoaf: info?.offerLoaf, retryAt: performance.now() + 350 };
    } else {
      message("There’s no clear way to " + person.actor.name + " from here.", 'hint');
    }
  } else if (hit.guard) {
    if (info.action === 'Strike') core.Attack();
    else core.Go(state.guardX, state.guardZ);
  } else if (hit.site !== undefined) {
    if (Number.isInteger(info.restitutionQuote)) {
      core.MakeWestbankRestitution(info.restitutionQuote);
      refreshLiving(true);
    } else core.Visit(hit.site);
  } else if (hit.nodeId !== undefined) {
    core.HarvestNode(hit.nodeId);
  } else if (hit.placementId !== undefined) {
    if (info.cookAtCampfire) core.CookAtCampfire(hit.placementId);
    else core.VisitPlacement(hit.placementId);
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
  clearStoryCaption();
  closeDialogue();
  sound.pause();
  el('journal-time').textContent = core.ResidentClock();
  showCurrentTownJournal();
  const shelter = core.HasRestShelter();
  for (const [id, block, longRest] of [
    ['short-rest', core.ShortRestBlock(), false],
    ['long-rest', core.LongRestBlock(), true],
  ]) {
    const control = el(id);
    control.hidden = !shelter;
    control.disabled = !!block;
    el(id + '-detail').textContent = block || core.RestPreview(longRest);
  }
  const menu = el('menu');
  menu.showModal();
  menu.scrollTop = 0;
  el('journal-heading').focus({ preventScroll: true });
}
function storeTownPin(id) {
  trackedJob = id;
  try {
    const key = saveKey + ':tracked-job';
    if (trackedJob) localStorage.setItem(key, trackedJob);
    else localStorage.removeItem(key);
  } catch {
    // Tracking still works for the current session.
  }
}
function findableResident(id) {
  const person = view.livingCast.people.get(id);
  return state.room < 0 && id !== 'bandit' && person?.group.visible && !person.resting;
}
function showCurrentTownJournal() {
  const people = life?.actors.map(actor => ({ ...actor, canFind: findableResident(actor.id) }));
  showTownJournal(town, trackedJob, trackTownJob, openWriting, people, id => {
    if (!findableResident(id)) return;
    resume();
    const hit = { livingId: id };
    selectTarget(hit);
    useTarget(hit);
  });
}
function trackTownJob(id) {
  storeTownPin(trackedJob === id ? undefined : id);
  showCurrentTownJournal();
  refreshHud();
  if (!id) el('journal-heading').focus({ preventScroll: true });
}
el('journal-follow-main').onclick = () => trackTownJob(undefined);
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
  start(true);
};
el('keep').onclick = () => el('restart').close();
el('pause').onclick = pause;
el('resume').onclick = resume;
function revealWorld(duration, opacity) {
  worldReveal?.cancel();
  if (!view.river.reduced.matches) worldReveal = el('doorway-transition').animate(
    [{ opacity }, { opacity: 0 }], { duration, easing: 'ease-out' },
  );
}

function finishRest(rest) {
  if (rest()) resume();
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
el('target-action').onclick = interact;
el('target-secondary').onclick = () => {
  if (!canInteractNearby() || !selected) return;
  const action = targetInfo(selected)?.secondary;
  if (!action || action.disabled) return;
  useTarget(selected, action);
  el('world').focus({ preventScroll: true });
};
el('work-stop').onclick = () => {
  if (!core.CancelAction()) return;
  clearTarget();
  el('world').focus({ preventScroll: true });
};
el('nearby-action').onclick = interactNearby;
el('target-close').onclick = () => { clearTarget(); el('world').focus(); };
el('objective').onclick = () => {
  const objective = trackedObjective(town, trackedJob);
  const site = objective?.site ?? state.objective;
  if (site >= 0) {
    closeDialogue();
    campaignPanel.close();
    clearTarget();
    if (objective?.craftRecipe) {
      core.Craft(objective.craftRecipe);
      el('world').focus({ preventScroll: true });
    } else if (Number.isInteger(objective?.nodeId)) {
      core.Visit(site);
      el('world').focus({ preventScroll: true });
    } else if (Number.isInteger(objective?.doorId)) {
      core.VisitDoor(objective.doorId);
    } else if (trackedJob === 'westbank-justice') {
      core.GuideWestbankRecord();
      if (state.room < 0) selectTarget({ site });
    } else core.Visit(site);
  }
};
el('pack-toggle').addEventListener('click', () => {
  closeDialogue();
  campaignPanel.close();
}, { capture: true });
addEventListener('keydown', (e) => {
  if (!playing || paused || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target instanceof HTMLSelectElement && e.target.closest('#enemy-assessment')) return;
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
    if (e.target.id !== 'work-stop' && field.escape()) return;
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
    KeyI: () => field.toggle('items'),
    KeyB: () => { if (state.room < 0 && state.heldResident < 0) field.toggle('place'); },
    KeyG: () => field.toggleGrid(),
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
  if (!pendingRiskyHex) {
    view?.setCombatRoute(null, state);
    combatUI?.previewMove(null);
  }
  showHover(null);
  canvas.style.cursor = '';
}
function refreshHover(now, force = false) {
  if (!mouse || pointer || field.placing || (!force && now - lastHover < 90)) return;
  lastHover = now;
  pendingRiskyHex = undefined;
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
  view.setCombatRoute(move || null, state);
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
    !marketPanel.active && !field.opened && !field.placing;
}
el('world').addEventListener('pointerdown', (e) => {
  if (!playing || paused || (e.button !== 0 && e.button !== 1)) return;
  if (pointer) {
    if (e.pointerType === 'touch' && pointer.touch && (!pointer.pinch || pointer.pinch.size === 1)) {
      pointer.pinch ??= new Map([[pointer.id, { x: pointer.clientX, y: pointer.clientY }]]);
      pointer.pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = pointer.pinch.values();
      pointer.pinchSpan = Math.hypot(a.x - b.x, a.y - b.y);
      pointer.pinchZoom = view.zoom;
      pointer.consumed = true;
      pointer.checkHold = false;
      canvas.setPointerCapture(e.pointerId);
      pendingRiskyHex = undefined;
      clearHover();
    }
    return;
  }
  const cameraOnly = e.button === 1;
  if (cameraOnly) e.preventDefault();
  if (e.pointerType === 'touch') clearHover();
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
    if (!finger) return;
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (pointer.pinch.size === 2) {
      const [a, b] = pointer.pinch.values();
      const span = Math.hypot(a.x - b.x, a.y - b.y);
      if (pointer.pinchSpan >= 8) {
        // Keep the starting ratio even when the view reaches its zoom limit.
        view.setZoom(pointer.pinchZoom * pointer.pinchSpan / Math.max(8, span));
      } else if (span >= 8) {
        pointer.pinchSpan = span;
        pointer.pinchZoom = view.zoom;
      }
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
    pendingRiskyHex = undefined;
    clearHover();
  }
  if (pointer.drag) {
    view.bearing = pointer.bearing - dx * 0.007;
    view.tilt = Math.max(0.34, Math.min(1.18, pointer.tilt + (e.clientY - pointer.y) * 0.0037));
  }
});
function releasePinch(id) {
  if (!pointer?.pinch) return false;
  if (!pointer.pinch.delete(id)) return true;
  const remaining = pointer.pinch.entries().next();
  if (remaining.done) {
    pointer = undefined;
  } else {
    const [activeId, { x, y }] = remaining.value;
    // The remaining finger can orbit from here, but the gesture can no longer click.
    pointer = {
      id: activeId,
      touch: true,
      x,
      y,
      clientX: x,
      clientY: y,
      consumed: true,
      cameraOnly: true,
      bearing: view.bearing,
      tilt: view.tilt,
      drag: false,
    };
  }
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
    } else if (hit && !targetKey(hit) && encounter.phase === 'active') {
      let cell = encounter.cells.find(({ q, r }) => q === hit.q && r === hit.r);
      if (event.pointerType === 'touch') {
        const tap = { x: event.clientX, y: event.clientY };
        const previousTap = pendingRiskyHex?.tap;
        // Confirm the shown route when follow-camera easing moved the hex under the same tap.
        if (previousTap && Math.hypot(tap.x - previousTap.x, tap.y - previousTap.y) <= 5)
          cell = pendingRiskyHex;
        const sameHex = pendingRiskyHex && cell?.q === pendingRiskyHex.q && cell?.r === pendingRiskyHex.r;
        if (cell?.provokes && !sameHex) {
          pendingRiskyHex = { ...cell, tap };
          view.setCombatRoute(cell, state);
          combatUI.previewMove(cell, true);
          return;
        }
        pendingRiskyHex = undefined;
        view.setCombatRoute(null, state);
        combatUI.previewMove(null);
      }
      if (cell) core.Go(cell.x, cell.z);
    }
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
      if (Number.isInteger(info?.restitutionQuote)) core.Visit(hit.site);
      else if (info?.action && !info.disabled) useTarget(hit, info);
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
  if (e.pointerType !== 'touch' && !field.placing && !pointer?.touch && !pointer?.drag && !pointer?.cameraOnly) {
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
    if (x || z || steering) pendingListener = undefined;
    if (dialoguePanel.active) {
      if (core.TalkTime(dt, dialogueSite)) dialoguePanel.sync(now);
      else {
        closeDialogue();
        el('world').focus({ preventScroll: true });
      }
    } else if (campaignPanel.active || storyReader.active || marketPanel.active) core.Tick(dt, 0, 0, false);
    else core.Tick(
      dt,
      steering?.[0] ?? x * Math.cos(a) + z * Math.sin(a),
      steering?.[1] ?? -x * Math.sin(a) + z * Math.cos(a),
      keys.has('ShiftLeft') || keys.has('ShiftRight'),
    );
    const room = state.room;
    const gatherTool = state.gatherTool;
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
      pointer = undefined;
      view.syncRoom(state, true);
      revealWorld(230, .76);
    }
    view.syncResidents(core.Residents());
    refreshLoot();
    refreshCombat();
    refreshWorld();
    refreshTown();
    refreshLiving();
    field.checkReach(now);
    if (field.opened && !packOpened) sound.cue('ui');
    packOpened = field.opened;
    refreshHud();
    if (field.placing) {
      if (hovered || mouse) clearHover();
    } else refreshHover(now);
    refreshNearby(now);
    refreshTarget();
    if (room !== state.room || now - (view.lastWaterMix ?? -500) > 200) {
      const sheltered = state.room >= 0;
      sound.setExteriorAcoustics(sheltered ? 0 : core.Bank(state.x, state.z), sheltered);
      const hearth = view.interior?.hearth;
      sound.setHearth(sheltered ? (hearth ? worldSoundAt(hearth) : null) : nearestCampfireSound());
      if (room !== state.room) sound.doorTransition(sheltered ? state.room : room, sheltered);
      view.lastWaterMix = now;
    }
    let gatheringContact = false;
    for (let s = core.Notice(); s; s = core.Notice()) {
      const i = s.indexOf('|');
      const type = s.slice(0, i), text = s.slice(i + 1);
      if (type === 'gather-contact') {
        view.finishGather(gatherTool);
        const node = view.world.entries.get('node:' + text)?.data;
        gatheringContact = !!node && sound.gatherContact(node.slot, worldSoundAt(node).pan);
      }
      else if (type === 'build-contact') {
        const project = view.world.entries.get('placement:' + text)?.data;
        if (project) {
          const stone = project.slot === 'campfire';
          view.finishGather(hammerTool);
          view.world.impacts.burst(stone ? 'stone' : 'split', project.x, project.z);
          sound.buildContact(stone ? 'hammer-stone' : 'hammer-wood', worldSoundAt(project).pan);
        }
      }
      else if (type === 'craft-contact') sound.craftContact(text, state.room < 0 ? '' : surfaceAt(state));
      else if (type === 'loot') {
        const [x, z, result] = text.split('|', 3);
        sound.lootContact(worldSoundAt({ x: Number(x), z: Number(z) }).pan);
        message(result, 'loot');
      }
      else if (type === 'provision') {
        const split = text.indexOf('|');
        sound.provisionContact(text.slice(0, split), state.room < 0 ? '' : surfaceAt(state));
        recoveryUntil = now + 1900;
        refreshHud();
        message(text.slice(split + 1), 'recover');
      }
      else if (type === 'rest') {
        refreshLiving(true, true);
        revealWorld(580, .85);
        sound.cue('rest');
        message(text, 'rest');
        save();
        saveAt = now;
      }
      else if (type === 'restitution') {
        refreshLiving(true);
        message(text, 'hint');
      }
      else if (type === 'talk') dialogue(text);
      else if (type === 'story') showStoryCue(text);
      else if (type === 'reading') {
        if (text.startsWith('coda-bell-')) refreshLiving(true, true);
        openWriting(text);
      }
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
        if ((!gatheringContact || type === 'tree-fall') && (!encounter || !legacyCombatCues.has(type)))
          sound.cue(type);
        gatheringContact = false;
        message(text, type);
      }
    }
    el('world-interaction').hidden = !!encounter || dialoguePanel.active || campaignPanel.active || storyReader.active || marketPanel.active || field.placing;
    updateConversation(now);
    advanceStoryCaption(now);
    if (hideAt && now > hideAt) {
      showStatus('');
    }
    if (now - saveAt > 1800 && state.dirty) {
      save();
      saveAt = now;
    }
  }
  const objective = trackedObjective(town, trackedJob);
  const waitingForSource = objective && (objective.site === 0 || objective.site === 1) && objective.nodeId == null;
  const guidanceSite = objective?.craftRecipe || waitingForSource ? -1 : objective?.site ?? state.objective;
  const guideNode = objective?.nodeId != null ? view.world.entries.get('node:' + objective.nodeId) : null;
  if (!paused) {
    const objectiveRoomAction = indoorObjectiveAction(objective, objective?.site ?? state.objective, state.room);
    const visibleState = guidanceSite !== state.objective || guideNode || objectiveRoomAction
      ? { ...state, objective: guidanceSite, objectiveNode: guideNode, objectiveRoomAction }
      : state;
    const landed = view.frame(visibleState, dt, playing, encounter, life);
    if (playing) updateLifeAudio(now);
    if (playing && landed) {
      const dx = view.river.landed.x - state.x,
        dz = view.river.landed.y - state.z;
      const right = dx * Math.cos(view.cameraBearing) - dz * Math.sin(view.cameraBearing);
      sound.splash(Math.hypot(dx, dz), right / 7);
    }
    if (playing && view.wadingEvent) {
      const { kind, energy, x, z } = view.wadingEvent;
      sound.wade(kind, energy, worldSoundAt({ x, z }).pan * 2);
    }
    if (playing) sound.footfall(state, view.hero.userData, view.wading.wet || !!view.wadingEvent, travelerFootSurface);
  }
  livingBubbles?.update(now, {
    visible: playing && !paused && state.room < 0 && !encounter && !dialoguePanel.active &&
      !campaignPanel.active && !storyReader.active && !marketPanel.active && !field.opened,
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
    const hitFlash = String(playing && now >= hitFlashAt && now < hitFlashUntil && !view.river.reduced.matches);
    const lowHealth = String(playing && state.health > 0 && state.health <= 4);
    if (hud.dataset.hitFlash !== hitFlash) hud.dataset.hitFlash = hitFlash;
    if (hud.dataset.lowHealth !== lowHealth) hud.dataset.lowHealth = lowHealth;
  }
  guidance.update(state, {
    enabled: playing && state.room < 0,
    busy: !!encounter || paused || dialoguePanel.active || campaignPanel.active || storyReader.active || marketPanel.active || field.opened || field.placing,
    objective: objective && guidanceSite >= 0
      ? { site: guidanceSite, label: objective.title, point: guideNode?.group.position }
      : null,
    landmarks: town?.sites,
    hours: life?.hours,
  });
  requestAnimationFrame(frame);
}
async function open() {
  const runtimeUrl = new URL(`runtime/dotnet.js?v=${version}`, document.baseURI).href;
  const [{ dotnet }, catalogue] = await Promise.all([
    import(/* @vite-ignore */ runtimeUrl),
    fetchModelBytes(new URL('models.json', document.baseURI)),
  ]);
  if (!catalogue) throw Error('The model catalogue could not load.');
  models = new Models(JSON.parse(new TextDecoder().decode(catalogue)));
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
  combatUI = createCombatUI(el('hud'), {
    previewEnemySpell: (q, r, id) => core.PreviewEnemySpell(q, r, id),
    onInspectEnemy() {
      if (encounter?.phase !== 'active') return;
      if (enemyAssessment.visible && combatTarget(selected)) { clearTarget(); return; }
      const hit = currentOpponent();
      if (!hit) return;
      selectTarget(hit);
    },
    act: (action) => {
      if (action === 'loot') {
        const body = victoryLoot();
        if (body) core.VisitLoot(body.id);
        return;
      }
      if (!core.CombatAction(action)) return;
      if (combatManeuvers.has(action)) sound.cue(action);
      el('world').focus({ preventScroll: true });
    },
  });
  dialoguePanel = createDialoguePanel(el('hud'), {
    onLeave() { closeDialogue(); el('world').focus({ preventScroll: true }); },
    onChoose() { finishConversation(); },
    onSpeak: playDialogueVoice,
    onRoll({ site }) { return JSON.parse(core.RollDialogue(site)); },
    getResidentState(site) { return JSON.parse(core.ReadResidentSocial(site)); },
    getCrossingAdvice(site) { return core.ResidentCrossingAdvice(site); },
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
      const accepted = core.Barter(good);
      state = unpackState(core.State());
      refreshLiving(true);
      if (accepted) save();
      const text = accepted
        ? life.events.findLast(event => event.kind === 'barter' && event.actor === 'player' && event.good === good)?.text
        : life.goods.find(item => item.id === good)?.block;
      return { accepted, text: text || (accepted ? 'Trade complete.' : 'That trade is unavailable.') };
    },
    wait(untilOpen) {
      if (!core.WaitAtMarket(untilOpen)) return;
      state = unpackState(core.State());
      refreshLiving(true, true);
      save();
    },
    trackRecord() {
      storeTownPin('westbank-justice');
      refreshHud();
    },
    onClose() { if (!paused) el('world').focus({ preventScroll: true }); },
  });
  storyReader = createStoryReader(el('hud'), {
    onClose() {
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
      get salvageSackVisible() { return view.townSites.get(11)?.salvageSackVisible; },
      get deliveryMarkerVisible() { return view.deliveryMarker.visible; },
      get ovenTrayLoaves() { return view.ovenLoaves?.filter(loaf => loaf.visible).length ?? 0; },
      get ovenFireLit() { return !!view.ovenFire?.visible; },
      get vigilLit() { return !!view.townSites.get(33)?.vigilLit; },
      livingTraffic(id) {
        const person = view.livingCast.people.get(id);
        return person ? { visible: person.group.visible, dormant: person.dormant,
          walking: person.walking, x: person.position.x, z: person.position.z } : null;
      },
      get livingPositions() {
        return view.livingCast.visibleEntries().map(({ actor, group, radius }) => ({
          id: actor.id, x: group.position.x, z: group.position.z, radius,
        }));
      },
      get freightCart() {
        const entry = view.livingCast.people.get('freighter');
        return entry?.group.visible && entry.freight ? {
          sacks: entry.freight.sacks.filter(sack => sack.visible).length,
          wheelTurn: entry.freight.wheels[0].rotation.y,
          axle: entry.freight.axle,
          solid: !!entry.freight.axle && core.FreightAt(entry.freight.axle.x, entry.freight.axle.z),
        } : null;
      },
      get doors() { return view.doors.map(({ marker, ...door }) => door); },
      get loot() { return JSON.parse(core.Loot()); },
      get lootProps() { return [...view.loot.values()].filter(entry => entry.supplies.visible && entry.supplies.parent).map(entry => entry.id); },
      get rest() { return { short: core.CanShortRest(), long: core.CanLongRest(), hitDice: core.RestHitDice() }; },
      get wildlife() { return view.wildlife.snapshot; },
      get worldAudio() { return sound.worldAudio; },
      get nightBlend() { return view.water.material.uniforms.dusk.value; },
      get town() { return town; },
      get nearby() { return nearby?.key ?? null; },
      get guide() { return trackedObjective(town, trackedJob); },
      get encounter() { return encounter; },
      get enemySupport() { return enemyAssessment.current; },
      get residents() { return Array.from(core.Residents()); },
      residentPose(site) {
        const resident = view.residents.get(site);
        return resident && { tilt: resident.rotation.z, facing: resident.rotation.y, settled: !!resident.userData.settledPose };
      },
      residentSocial(site) { return JSON.parse(core.ReadResidentSocial(site)); },
      get clock() { return core.ResidentClock(); },
      get previewedCombatRoute() { return view.combatRoute.visible ? view.combatRoute.geometry.attributes.position.count : 0; },
      get combatEffects() { return view.combatEffects.snapshot; },
      get selected() { return targetKey(selected); },
      constructionOutline(id) {
        const completion = view.world.completedPlans.get('placement:' + id);
        return completion?.border.material.opacity ?? null;
      },
      worksite(id) {
        const site = view.world.entries.get('placement:' + id)?.worksite;
        if (!site) return null;
        return {
          timber: site.stock.wood.filter(prop => prop.visible).length,
          stone: site.stock.stone.filter(prop => prop.visible).length,
          rope: site.stock.rope.filter(prop => prop.visible).length,
          sleepers: site.sleepers.filter(prop => prop.visible).length,
        };
      },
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
      get dustSteps() { return view.dustSteps; },
      get destination() { return view.destination; },
      get lighting() { return view.lighting.snapshot; },
      get indoorWallOpacity() { return view.interior?.cutawayWalls.map(wall => wall.opacity) ?? []; },
      get indoorQuestMarker() {
        const { marker, interior } = view;
        return marker.visible && marker.parent === interior?.scene ? { x: marker.position.x, z: marker.position.z } : null;
      },
      get interiorHighlights() {
        return [...(view.interior?.actionObjects ?? [])].filter(([, object]) =>
          object.children.some(mesh => mesh.material?.customProgramCacheKey().endsWith('|vale-focus')),
        ).map(([action]) => action);
      },
      get interiorLighting() { return view.interior?.lighting ?? null; },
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
      resourceHeightScale(id) { return view.world.entries.get('node:' + id)?.model.scale.y; },
      get campfireEmbers() { return view.world.embers.count; },
      get roastingVisible() { return !!view.world.roastingSpit?.parent; },
      get workTool() { return view.gatherTool.current; },
      get draws() {
        return view.renderer.info.render.calls;
      },
      get zoom() { return view.zoom; },
      get hiddenTravelerMarker() { return view.hiddenTraveler.visible; },
      get cameraDistance() { return view.camera.position.distanceTo(view.target); },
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
          river: { ready: !!sound.riverBuffer, playing: !!sound.riverSource },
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
