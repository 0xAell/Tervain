import { actionIcon } from './action-icons.js';

const byId = (id) => document.getElementById(id);

export function lootDescription(loot) {
  const quantities = items => items.map(({ count, name }) => `${count} ${name}`).join(', ');
  const contents = quantities(loot.items);
  const total = loot.items.reduce((sum, item) => sum + item.count, 0);
  if (loot.takeable === 0) return `${contents}. Pack full.`;
  if (loot.takeable === total) return `${contents}.`;
  return `${contents}. ${loot.takeable} of ${total} fit in your pack. Take ${quantities(loot.takeableItems)} and leave the rest.`;
}

export function targetKey(hit) {
  if (hit?.doorId !== undefined) return 'door:' + hit.doorId;
  if (hit?.lootId !== undefined) return 'loot:' + hit.lootId;
  if (hit?.roomAction) return 'room:' + hit.roomAction;
  if (hit?.livingId) return 'person:' + hit.livingId;
  if (hit?.site !== undefined) return 'site:' + hit.site;
  if (hit?.nodeId !== undefined) return 'node:' + hit.nodeId;
  if (hit?.placementId !== undefined) return 'placement:' + hit.placementId;
  if (hit?.guard) return 'guard';
  return null;
}

export function projectMaterials(structure, inventory) {
  return structure.cost.map(({ id, name, count }) => {
    const delivered = structure.delivered.find((item) => item.id === id)?.count ?? 0;
    const available = inventory.find((item) => item.id === id)?.count ?? 0;
    return { name, total: count, delivered, missing: Math.max(0, count - delivered), available };
  });
}

function cue(action, tone, icon) {
  return { action, tone, icon };
}

const inspect = cue('Inspect', 'insight', 'inspect');
const talk = cue('Talk', 'conversation', 'talk');
const townCues = {
  7: ['insight', 'inspect'],
  8: ['storage', 'inventory'],
  9: ['build', 'lantern'],
  10: ['record', 'objective'],
  11: ['build', 'craft'],
};

const campaignCues = {
  talk: ['conversation', 'talk'],
  dialogue: ['conversation', 'talk'],
  repair: ['build', 'build'],
  timber: ['gather', 'timber'],
  stone: ['gather', 'stone'],
  reeds: ['gather', 'reeds'],
  sign: ['record', 'objective'],
  journal: ['record', 'camp'],
  shrine: ['record', 'camp'],
  market: ['storage', 'inventory'],
  bell: ['record', 'bell'],
  inventory: ['storage', 'inventory'],
};

const resources = {
  pine: cue('Chop timber', 'gather', 'timber'),
  timber: cue('Gather timber', 'gather', 'timber'),
  copper: cue('Mine copper', 'gather', 'ore'),
  stone: cue('Gather stone', 'gather', 'stone'),
  rush: cue('Cut rushes', 'gather', 'reeds'),
  nettle: cue('Gather herbs', 'gather', 'reeds'),
};

export function resourceCue(node) {
  if (node.stage === 'stump') return cue('Uproot stump', 'gather', 'timber');
  return resources[node.slot] ?? cue('Gather', 'gather', 'inventory');
}

const structures = {
  crate: cue('Open storage', 'storage', 'storage'),
  bench: cue('Use workbench', 'craft', 'craft'),
  campfire: cue('Short rest', 'recovery', 'camp'),
  fence: cue('Manage fence', 'build', 'build'),
};

export function structureCue(slot) {
  return structures[slot] ?? inspect;
}

export function projectStatus(structure, inventory) {
  const materials = projectMaterials(structure, inventory);
  const missing = materials.filter(item => item.missing > 0);
  const canBuild = structure.workDone < structure.workFunded;
  const canSupplyAndBuild = structure.workDone < structure.workWithPack;
  const action = canBuild ? cue('Build', 'build', 'build')
    : canSupplyAndBuild ? cue('Supply and build', 'build', 'build')
    : cue('Add materials', 'build', 'inventory');
  const work = 'Work ' + structure.workDone + ' / ' + structure.workRequired;
  const supplies = missing.length ? 'Needs ' + missing.map(item => item.missing + ' ' + item.name).join(' · ')
    : 'All materials delivered';
  return {
    materials, detail: work + ' · ' + supplies,
    ...action,
    disabled: !canBuild && !missing.some(item => item.available > 0),
  };
}

export function campfireCooking(world) {
  const recipe = world?.recipes.find(({ id }) => id === 'roast-rabbit');
  if (!recipe || (!recipe.batch && !world.inventory.some(({ id, count }) => id === 'rabbit' && count > 0))) return null;
  return {
    ...cue(recipe.batch ? 'Resume cooking' : 'Roast rabbit', 'craft', 'craft'),
    disabled: !recipe.canMake,
    detail: recipe.block || (recipe.approaching ? 'Walking to a campfire.' : recipe.working ? 'Cooking now.' : ''),
    cookAtCampfire: true,
  };
}

export function resourceDetail(node) {
  if (node.block) return node.block;
  return `Next harvest: ${node.yield} ${node.output.toLowerCase()}`;
}

export function describeTarget(hit, state, world, siteName, activity = () => '', townSites = [], benchRestriction = '') {
  if (!targetKey(hit)) return null;
  if (hit.guard) {
    if (!state.built || state.guardHealth <= 0) return null;
    const close = Math.hypot(state.x - state.guardX, state.z - state.guardZ) < 2.1;
    return {
      name: 'Barrow sentinel',
      detail: 'A trained guard in mail. The flood post records how to end his watch.',
      ...(close ? cue('Strike', 'offense', 'attack') : cue('Approach', 'movement', 'movement')),
    };
  }
  if (hit.nodeId !== undefined) {
    const node = world.nodes.find(({ id }) => id === hit.nodeId);
    if (!node || node.stage === 'cleared') return null;
    return {
      name: node.name,
      detail: resourceDetail(node),
      ...resourceCue(node),
      disabled: !!node.block,
      previewDetails: node.remaining === 0 && (node.slot === 'rush' || node.slot === 'nettle'),
      ...(node.stage !== 'stump' && { meter: [node.remaining, node.capacity] }),
    };
  }
  if (hit.placementId !== undefined) {
    const structure = world.placements.find(({ id }) => id === hit.placementId);
    if (!structure) return null;
    if (structure.project) {
      const status = projectStatus(structure, world.inventory);
      return {
        name: structure.name + ' plan',
        detail: status.detail,
        action: status.action, tone: status.tone, icon: status.icon, disabled: status.disabled,
        meter: [structure.workDone, structure.workRequired],
        meterLabel: 'Completed construction work',
      };
    }
    const count = structure.stored.reduce((total, item) => total + item.count, 0);
    return {
      name: structure.name,
      detail: structure.slot === 'crate' ? (count ? count + (count === 1 ? ' item stored' : ' items stored') : 'Empty')
        : '',
      ...structureCue(structure.slot),
    };
  }
  const site = hit.site;
  if (site === 3 && !state.built) {
    const missing = [state.timber <= 0 && '1 timber', !state.rope && '1 braided rope'].filter(Boolean);
    return {
      name: siteName(site),
      detail: missing.length ? `Bring ${missing.join(' and ')}.` : 'Uses 1 timber and 1 braided rope.',
      ...cue('Repair crossing', 'build', 'build'),
      disabled: missing.length > 0,
    };
  }
  if (site === 2 && benchRestriction) {
    return { name: siteName(site), detail: benchRestriction, ...cue('Workbench closed', 'craft', 'craft'), disabled: true };
  }
  const landmark = townSites.find((entry) => entry.site === site);
  if (landmark) {
    const [tone, icon] = townCues[site] ?? campaignCues[landmark.slot] ?? ['insight', 'inspect'];
    return { name: landmark.name, detail: landmark.detail, ...cue(landmark.action, tone, icon), disabled: !landmark.enabled,
      restitutionQuote: landmark.restitutionQuote };
  }
  const detail = site === 5 || site === 6 ? activity(site) : '';
  const action = [
    state.timber || state.built ? inspect : resources.timber,
    state.rush || state.rope || state.built ? inspect : resources.rush,
    state.objective === 2 ? cue('Braid ferry rope', 'craft', 'rope') : cue('Open recipes', 'craft', 'craft'),
    inspect,
    state.bell ? inspect : cue('Ring the bell', 'record', 'bell'),
    talk,
    talk,
  ][site];
  if (!action) return null;
  return { name: siteName(site), detail, ...(['Unconscious', 'Dead'].includes(detail) ? inspect : action) };
}

export function showTarget(info, shortcut = false) {
  const panel = byId('target');
  panel.hidden = !info;
  if (!info) return;
  byId('target-name').textContent = info.name;
  const detail = byId('target-detail');
  detail.textContent = info.detail;
  detail.hidden = !info.detail;
  const action = byId('target-action');
  action.dataset.actionTone = info.tone;
  action.hidden = !info.action;
  action.replaceChildren(actionIcon(info.icon), info.action);
  if (shortcut) {
    const key = document.createElement('kbd');
    key.setAttribute('aria-hidden', 'true');
    key.textContent = 'F';
    action.append(key);
    action.setAttribute('aria-keyshortcuts', 'F E');
  } else action.removeAttribute('aria-keyshortcuts');
  action.disabled = !!info.disabled;
  const secondary = byId('target-secondary');
  secondary.hidden = !info.secondary;
  if (info.secondary) {
    secondary.dataset.actionTone = info.secondary.tone;
    secondary.disabled = !!info.secondary.disabled;
    secondary.title = info.secondary.detail ?? '';
    secondary.replaceChildren(actionIcon(info.secondary.icon), info.secondary.action);
  } else secondary.replaceChildren();
  action.parentElement.hidden = !info.action && !info.secondary;
  const meter = byId('target-meter');
  meter.hidden = !info.meter;
  if (info.meter) {
    meter.setAttribute('aria-label', info.meterLabel ?? 'Target remaining');
    meter.max = info.meter[1];
    meter.value = info.meter[0];
  }
}

export function chooseNearby(hits, describe, selected, hovered, objective) {
  const choices = [];
  for (const hit of hits) {
    const info = describe(hit);
    if (info?.action && !info.disabled && info.action !== 'Inspect') choices.push({ hit, info, key: targetKey(hit) });
  }
  return choices.find(({ key }) => key === targetKey(selected)) ??
    choices.find(({ key }) => key === targetKey(hovered)) ??
    choices.find(({ key }) => key === targetKey(objective)) ?? choices[0];
}

export function nearbyChoice(snapshot, describe, selected, hovered, objective) {
  const kinds = ['site', 'nodeId', 'placementId'];
  const hits = [];
  for (let i = 0; i < snapshot.length; i += 2) hits.push({ [kinds[snapshot[i]]]: snapshot[i + 1] });
  return chooseNearby(hits, describe, selected, hovered, objective);
}

export function showNearby(info) {
  const prompt = byId('nearby-action');
  prompt.hidden = !info;
  if (!info) return;
  prompt.dataset.actionTone = info.tone;
  byId('nearby-icon').replaceChildren(actionIcon(info.icon));
  byId('nearby-verb').textContent = info.action;
  byId('nearby-name').textContent = info.name;
  const detail = byId('nearby-detail');
  detail.hidden = !info.previewDetails;
  detail.textContent = info.previewDetails ? info.detail : '';
}

let hoverWidth, hoverHeight, hoverViewport, hoverSignature;

export function showHover(info, pointer) {
  const label = byId('target-hover');
  const hidden = !info || !pointer;
  const title = info?.previewDetails ? `${info.name} · ${info.action}` : info?.name;
  const detail = info?.previewDetails ? info.detail : '';
  const signature = `${title}|${detail}`;
  const measure = !hidden && (label.hidden || hoverSignature !== signature || hoverViewport !== innerWidth);
  label.hidden = hidden;
  if (hidden) return;
  if (measure) {
    label.querySelector('strong').textContent = title;
    const facts = label.querySelector('small');
    facts.hidden = !detail;
    facts.textContent = detail;
    hoverSignature = signature;
    hoverWidth = label.offsetWidth;
    hoverHeight = label.offsetHeight;
    hoverViewport = innerWidth;
  }
  label.style.left = Math.min(innerWidth - hoverWidth - 8, pointer.x + 13) + 'px';
  label.style.top = Math.max(8, pointer.y - hoverHeight - 8) + 'px';
}
