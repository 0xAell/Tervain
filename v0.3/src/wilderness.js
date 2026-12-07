import './wilderness.css';
import { WildernessScene } from './wilderness-scene.js';
import { WildernessMap, axial, hexDistance } from './wilderness-map.js';
import { Soundscape } from './sound.js';

const $ = id => document.getElementById(id);
const world = $('world');
const title = $('title');
const seedField = $('seed');
const params = new URLSearchParams(location.search);
const storageKey = import.meta.env.MODE === 'preview' ? 'tervain:wilderness:preview:1' : 'tervain:wilderness:1';
const terrainNames = ['Deep water', 'Shallows', 'Meadow', 'Pinewood', 'Highlands', 'Reedbank', 'Ochrewood', 'Moor', 'Map edge'];
const terrainIcons = ['movement', 'movement', 'movement', 'timber', 'stone', 'reeds', 'timber', 'movement', 'grid'];
const resources = [
  { name: 'Timber', node: 'Standing timber', icon: 'timber', sound: 'wood', material: 'pine' },
  { name: 'Stone', node: 'Stone outcrop', icon: 'stone', sound: 'stone', material: 'stone' },
  { name: 'Reeds', node: 'River reeds', icon: 'reeds', sound: 'rush', material: 'rush' },
];
const recipes = [
  { id: 'campfire', name: 'Campfire', icon: 'lantern', cost: [2, 2, 0], detail: 'Rest and listen to the fire.' },
  { id: 'workbench', name: 'Workbench', icon: 'craft', cost: [4, 2, 0], detail: 'Upgrade your gathering tools.' },
  { id: 'shelter', name: 'Trail shelter', icon: 'camp', cost: [4, 2, 3], detail: 'Leave a dry place to rest on the route.' },
];
const travelKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const keys = new Set();
const touches = new Map();
const seenChunks = new Map();
const sound = new Soundscape({ preloadDialogue: false });
const iconPath = icon => `./icons/${icon}.png`;
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] % 2147483647 + 1;
let api, scene, state, atlas, drawer, selection, hover, placement, inspection, pointer;
let running = false, mapExpanded = false, lastFrame = 0, lastHud = 0, lastSave = 0, lastNotice, noticeUntil = 0;
let paintKey, stockKey, targetKey, activeActions = [], footDistance = 0, stride = 0, workBeat = 0, shoreHex;
let hearthKey;
let pinchSpan, pinchOccurred = false, touched = false;

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function validSeed(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= 2147483647 ? number : null;
}
function writeSave() {
  if (!running || !state) return;
  try {
    localStorage.setItem(`${storageKey}:${state.seed}`, api.Save());
    localStorage.setItem(storageKey, String(state.seed));
  } catch {
    showNotice('This browser could not save the journey.', true);
  }
}
function loadState() {
  const next = JSON.parse(api.State());
  if (next.noticeSeq !== lastNotice) {
    lastNotice = next.noticeSeq;
    if (next.notice) showNotice(next.notice);
  }
  return next;
}
function showNotice(text, error = false) {
  const notice = $('notice');
  notice.textContent = text;
  notice.dataset.kind = error ? 'error' : 'event';
  notice.hidden = false;
  noticeUntil = performance.now() + (error ? 4100 : 2900);
}
function mapCell(q, r) {
  const cq = Math.floor(q / 16), cr = Math.floor(r / 16);
  const key = `${cq}:${cr}`;
  let cells = seenChunks.get(key);
  if (!cells) {
    cells = api.Chunk(cq, cr);
    if (seenChunks.size >= 96) seenChunks.delete(seenChunks.keys().next().value);
    seenChunks.set(key, cells);
  }
  const index = ((r - cr * 16) * 16 + q - cq * 16) * 3;
  return { biome: cells[index + 1] };
}
function createIcon(name) {
  const image = document.createElement('img');
  image.src = iconPath(name);
  image.alt = '';
  return image;
}
function formatCost(cost, pack) {
  return cost.flatMap((count, index) => count ? [`${pack ? pack[index] + '/' : ''}${count} ${resources[index].name.toLowerCase()}`] : []).join(' · ');
}
function action(kind, q = 0, r = 0) {
  if (!running) return false;
  const error = api.Action(kind, q, r);
  if (error) {
    showNotice(error, true);
    return false;
  }
  state = loadState();
  if (kind !== 'move' && kind !== 'gather') {
    sound.cue(kind === 'deposit' || kind === 'withdraw' ? 'store' : 'ui');
    writeSave();
  }
  paint(true);
  return true;
}
function setSelection(type, cell = null) {
  selection = type ? { type, cell } : null;
  targetKey = null;
  paint(true);
}
function setDrawer(next) {
  drawer = drawer === next ? null : next;
  if (drawer !== 'build') placement = null;
  $('drawer').hidden = !drawer;
  $('pack-view').hidden = drawer !== 'pack';
  $('build-view').hidden = drawer !== 'build';
  $('drawer-title').textContent = drawer === 'pack' ? 'Pack & cargo' : 'Build';
  $('pack-toggle').setAttribute('aria-pressed', String(drawer === 'pack'));
  $('build-toggle').setAttribute('aria-pressed', String(drawer === 'build'));
  if (drawer && mapExpanded) setMap(false);
  paint(true);
}
function setMap(expanded) {
  mapExpanded = expanded;
  if (expanded && drawer) setDrawer(null);
  $('map-card').classList.toggle('expanded', expanded);
  $('map-toggle').setAttribute('aria-pressed', String(expanded));
  $('map-title').textContent = expanded ? 'Trail map' : 'Nearby';
  atlas?.sync(state, expanded);
}
function updateSoundButton() {
  $('sound-toggle').setAttribute('aria-pressed', String(!sound.muted));
  $('sound-toggle').querySelector('img').src = iconPath(sound.muted ? 'mute' : 'sound');
  $('sound-toggle').setAttribute('aria-label', sound.muted ? 'Unmute sound' : 'Mute sound');
}
function toggleSound() {
  sound.toggle();
  if (!sound.muted) {
    shoreHex = null;
    hearthKey = null;
    startSound();
  }
  updateSoundButton();
}
function startSound() {
  if (sound.muted || !window.AudioContext) return;
  try { sound.start(); } catch { /* The wilderness remains playable on devices without Web Audio. */ }
}
function openMenu() {
  writeSave();
  running = false;
  keys.clear();
  sound.pause();
  $('hud').hidden = true;
  title.show();
  $('continue').hidden = false;
  $('continue').focus({ preventScroll: true });
}
function start(seed) {
  if (!api || !seed) return;
  const save = readStorage(`${storageKey}:${seed}`);
  if (!save || !api.Load(save)) api.New(seed);
  seenChunks.clear();
  scene.reset();
  state = JSON.parse(api.State());
  lastNotice = state.noticeSeq;
  selection = null;
  hover = null;
  placement = null;
  inspection = null;
  shoreHex = null;
  hearthKey = null;
  footDistance = 0;
  workBeat = 0;
  lastFrame = 0;
  paintKey = null;
  stockKey = null;
  targetKey = null;
  $('notice').hidden = true;
  title.close();
  $('hud').hidden = false;
  running = true;
  setDrawer(null);
  setMap(false);
  startSound();
  updateSoundButton();
  world.focus({ preventScroll: true });
  writeSave();
}
function defaultAction(label, run, tone = 'use') {
  return { label, run, tone };
}
function currentTarget() {
  const wagon = state.caravan;
  const at = axial(wagon.x, wagon.z);
  if (placement) {
    const cell = hover ?? selection?.cell;
    const block = cell ? inspectPlacement(cell) : 'Point to a hex near you.';
    const affordable = placement.cost.every((amount, index) => state.pack[index] >= amount);
    return {
      title: placement.name, icon: placement.icon, detail: block || (affordable ? formatCost(placement.cost) : 'Gather the missing materials.'),
      actions: cell && !block && affordable ? [defaultAction('Build here', () => place(cell), 'build')] : [],
    };
  }
  if (selection?.type === 'caravan') {
    const mode = wagon.mode;
    const controls = [];
    if (!state.accessCargo) controls.push(defaultAction('Walk to caravan', () => approachCaravan(at)));
    else {
      if (mode === 'hitched') controls.push(defaultAction('Park', () => action('park')));
      if (mode === 'parked') {
        controls.push(defaultAction('Hitch', () => action('hitch')));
        if (!wagon.block) controls.push(defaultAction('Make camp', () => action('unpack'), 'build'));
      }
      if (mode === 'camp') {
        controls.push(defaultAction('Pack camp', () => action('pack'), 'build'));
        controls.push(defaultAction('Rest', () => action('rest', at.q, at.r)));
        if (state.toolLevel < 2) controls.push(defaultAction('Upgrade tools · 2 timber, 2 stone', () => action('upgrade-tools', at.q, at.r), 'build'));
      }
      controls.push(defaultAction('Cargo', () => setDrawer('pack'), 'store'));
    }
    const detail = !state.accessCargo ? `${hexDistance(at, state)} hexes away. Cargo stays with the caravan.`
      : mode === 'hitched' ? 'Follows behind you. Park before making camp.'
      : mode === 'camp' ? 'Camp is set. Rest, upgrade tools, or move supplies.'
      : wagon.block || 'Ready to hitch or set up camp.';
    return { title: 'Travel caravan', icon: 'camp', detail, actions: controls };
  }
  if (selection?.type !== 'cell') return null;
  const cell = selection.cell;
  const tile = scene.getCell(cell.q, cell.r);
  if (!tile) return null;
  const built = state.placements.find(p => p.q === cell.q && p.r === cell.r);
  if (built) {
    const recipe = recipes.find(entry => entry.id === built.kind);
    if (!recipe) return null;
    const operation = built.kind === 'workbench'
      ? defaultAction('Upgrade tools', () => action('upgrade-tools', cell.q, cell.r), 'build')
      : defaultAction('Rest', () => action('rest', cell.q, cell.r));
    return { title: recipe.name, icon: recipe.icon, detail: built.kind === 'workbench' ? `Tool level ${state.toolLevel} · ${state.toolLevel < 2 ? '2 timber · 2 stone to upgrade' : 'Tools are upgraded'}` : recipe.detail,
      actions: built.kind === 'workbench' && state.toolLevel >= 2 ? [] : [operation] };
  }
  if (tile.resource) {
    const item = resources[Math.abs(tile.resource) - 1];
    return {
      title: item.node, icon: item.icon,
      detail: tile.resource > 0 ? `${terrainNames[tile.biome]} · Gather ${item.name.toLowerCase()}` : 'Depleted · replenishes with time',
      actions: tile.resource > 0 ? [defaultAction('Gather', () => action('gather', cell.q, cell.r))] : [],
    };
  }
  return { title: terrainNames[tile.biome], icon: terrainIcons[tile.biome],
    detail: tile.biome < 1 || tile.biome === 8 ? 'Impassable' : tile.biome === 1 ? 'Wade here. Caravan travel is slower.' : `Hex ${cell.q}, ${cell.r}`, actions: [] };
}

function paintTarget() {
  const target = currentTarget();
  $('target').hidden = !target;
  activeActions = target?.actions ?? [];
  const next = target ? JSON.stringify([target.title, target.detail, target.actions.map(a => a.label)]) : null;
  if (!target || next === targetKey) return;
  targetKey = next;
  $('target-icon').src = iconPath(target.icon);
  $('target-name').textContent = target.title;
  $('target-detail').textContent = target.detail;
  $('target-actions').replaceChildren(...target.actions.map(({ label, tone }, index) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.dataset.tone = tone;
    button.onclick = () => activeActions[index]?.run();
    if (index === 0) {
      const key = document.createElement('span');
      key.textContent = 'F';
      key.setAttribute('aria-hidden', 'true');
      button.append(key);
    }
    return button;
  }));
}
function createStockRows(kind, container) {
  return resources.map((item, index) => {
    const row = document.createElement('div');
    const name = document.createElement('span');
    const count = document.createElement('span');
    const transfer = document.createElement('button');
    name.textContent = item.name;
    count.className = 'count';
    transfer.textContent = kind === 'deposit' ? 'Stow' : 'Take';
    transfer.title = kind === 'deposit' ? 'Move to caravan cargo' : 'Move to your pack';
    transfer.setAttribute('aria-label', `${transfer.textContent} ${item.name}`);
    transfer.onclick = () => action(kind, index + 1, 0);
    row.append(createIcon(item.icon), name, count, transfer);
    container.append(row);
    return { count, transfer };
  });
}
const packRows = createStockRows('deposit', $('pack-items'));
const cargoRows = createStockRows('withdraw', $('cargo-items'));
const recipeRows = recipes.map(recipe => {
  const button = document.createElement('button');
  button.dataset.recipe = recipe.id;
  button.setAttribute('aria-pressed', 'false');
  const text = document.createElement('span');
  const name = document.createElement('b');
  const description = document.createElement('small');
  name.textContent = recipe.name;
  description.textContent = recipe.detail;
  text.append(name, description);
  button.append(createIcon(recipe.icon), text);
  button.onclick = () => {
    placement = placement === recipe ? null : recipe;
    selection = null;
    inspection = null;
    paint(true);
  };
  $('recipes').append(button);
  return { button, description, recipe };
});
function paintStock() {
  if (!drawer) return;
  const sig = JSON.stringify([drawer, state.pack, state.cargo, state.stackLimit, state.accessCargo, placement?.id]);
  if (sig === stockKey) return;
  stockKey = sig;
  const paintRows = (rows, counts) => rows.forEach(({ count, transfer }, i) => {
    count.textContent = counts[i];
    transfer.disabled = !state.accessCargo || counts[i] <= 0;
  });
  const used = counts => counts.reduce((sum, count) => sum + Math.ceil(count / state.stackLimit), 0);
  $('pack-use').textContent = `${used(state.pack)} / ${state.packPockets} pockets`;
  $('cargo-use').textContent = `${used(state.cargo)} / ${state.cargoPockets} pockets`;
  $('cargo-note').textContent = state.accessCargo ? '' : 'Walk up to the caravan to transfer goods.';
  paintRows(packRows, state.pack);
  paintRows(cargoRows, state.cargo);
  for (const { button, description, recipe } of recipeRows) {
    button.setAttribute('aria-pressed', String(placement === recipe));
    description.textContent = `${formatCost(recipe.cost, state.pack)} · ${recipe.detail}`;
  }
}
function inspectPlacement(cell) {
  const key = [cell.q, cell.r, state.q, state.r, state.terrainRevision].join(',');
  if (inspection?.key !== key) inspection = { key, block: JSON.parse(api.Inspect(cell.q, cell.r)).buildBlock };
  return inspection.block;
}
function place(cell) {
  if (!placement) return;
  if (action('build-' + placement.id, cell.q, cell.r)) setDrawer(null);
}
function approachCaravan(at) {
  if (state.accessCargo) return;
  const options = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]]
    .map(([q, r]) => ({ q: at.q + q, r: at.r + r }))
    .sort((a, b) => hexDistance(state, a) - hexDistance(state, b));
  for (const tile of options) {
    const info = JSON.parse(api.Inspect(tile.q, tile.r));
    if (info.biome === 0 || info.biome === 8 || info.placement || info.resource === 1 || info.resource === 2) continue;
    if (action('move', tile.q, tile.r)) {
      if (mapExpanded) setMap(false);
      return;
    }
  }
  showNotice('No clear route from here. Move closer and try again.', true);
}
function paint(force = false) {
  if (!state || !running) return;
  const wagon = axial(state.caravan.x, state.caravan.z);
  const distance = hexDistance(state, wagon);
  const tile = scene.getCell(state.q, state.r);
  const region = terrainNames[tile?.biome] ?? 'The Long Road';
  const hasMaterials = state.pack.some(Boolean) || state.cargo.some(Boolean) || state.placements.length;
  const camped = state.caravan.mode === 'camp';
  const guide = !hasMaterials ? ['Gather your first supplies', 'Select timber, stone, or reeds and choose Gather.']
    : !state.placements.length && !camped ? ['Set up for the trail', 'Build a campfire or make camp with your caravan.']
    : !camped && state.caravan.mode === 'hitched' ? ['Follow the Long Road', 'Pick a hex on the trail map and take your supplies with you.']
    : ['Explore at your own pace', 'Pack your camp and hitch the caravan when you’re ready to move.'];
  const signature = [region, state.q, state.r, state.caravan.mode, distance, guide[0]].join('/');
  if (signature !== paintKey) {
    paintKey = signature;
    $('region').textContent = region;
    $('hex').textContent = `${state.q}, ${state.r}`;
    $('wagon-mode').textContent = ({ hitched: 'Caravan · Following', parked: 'Caravan · Parked', camp: 'Caravan · Camp' })[state.caravan.mode];
    $('wagon-distance').textContent = distance <= 2 ? 'Within reach' : distance + ' hexes away';
    $('guide-title').textContent = guide[0];
    $('guide-detail').textContent = guide[1];
  }
  const work = state.work;
  $('work').hidden = !work;
  if (work) {
    $('work-name').textContent = work.kind === 'gather' ? 'Gathering' : work.kind === 'upgrade-tools' ? 'Upgrading tools' :
      work.kind === 'rest' ? 'Resting' : 'Building ' + (recipes.find(recipe => 'build-' + recipe.id === work.kind)?.name.toLowerCase() ?? '');
    $('work-progress').value = work.progress;
  }
  paintStock();
  paintTarget();
  if (force || performance.now() - lastHud >= 190) {
    atlas.sync(state, mapExpanded);
    lastHud = performance.now();
  }
}
function choose(cell, quick = false) {
  if (!cell) return;
  if (placement) { place(cell); return; }
  const wagon = axial(state.caravan.x, state.caravan.z);
  const tile = scene.getCell(cell.q, cell.r);
  if (wagon.q === cell.q && wagon.r === cell.r) setSelection('caravan');
  else if (tile?.resource || state.placements.some(p => p.q === cell.q && p.r === cell.r) || (tile?.biome ?? 8) === 0) setSelection('cell', cell);
  else {
    setSelection(null);
    action('move', cell.q, cell.r);
    return;
  }
  if (quick) activeActions[0]?.run();
}
function useNearby() {
  if (activeActions.length) { activeActions[0].run(); return; }
  if (hover && !placement) {
    const tile = scene.getCell(hover.q, hover.r);
    const occupied = state.placements.some(p => p.q === hover.q && p.r === hover.r);
    if (hexDistance(hover, axial(state.caravan.x, state.caravan.z)) === 0 || tile?.resource > 0 || occupied) {
      choose(hover, true);
      return;
    }
  }
  if (state.accessCargo) {
    setSelection('caravan');
    return;
  }
  let nearby;
  let closest = 3;
  for (let dq = -2; dq <= 2; dq++) for (let dr = -2; dr <= 2; dr++) {
    const tile = scene.getCell(state.q + dq, state.r + dr);
    const dist = tile && hexDistance(state, tile);
    if (tile?.resource > 0 && dist < closest) { nearby = tile; closest = dist; }
  }
  if (nearby) choose(nearby, true);
  else showNotice('Select something in the world to interact.');
}
function updateAudio(dt, before) {
  if (!sound.ctx || sound.muted) return;
  const tile = scene.getCell(state.q, state.r);
  const wet = tile?.biome === 1;
  if (state.q !== shoreHex?.q || state.r !== shoreHex?.r) {
    shoreHex = { q: state.q, r: state.r };
    let distance = 40;
    for (let dq = -5; dq <= 5; dq++) for (let dr = -5; dr <= 5; dr++) {
      const cell = scene.getCell(state.q + dq, state.r + dr);
      if (cell?.biome < 2) distance = Math.min(distance, hexDistance(state, cell));
    }
    sound.setExteriorAcoustics(distance, false);
    sound.updateLivingAudio({ hour: 11, activity: .12 });
  }
  const nextHearthKey = `${state.q}:${state.r}:${state.placements.length}`;
  if (nextHearthKey !== hearthKey) {
    hearthKey = nextHearthKey;
    let nearest = 5;
    for (const fire of state.placements) {
      if (fire.kind === 'campfire') nearest = Math.min(nearest, hexDistance(state, fire));
    }
    sound.setHearth(nearest < 5 ? { distance: nearest, pan: 0 } : null);
  }
  const wasWet = before.q !== state.q || before.r !== state.r
    ? scene.getCell(before.q, before.r)?.biome === 1 : wet;
  if (wasWet !== wet && state.speed > .15) {
    sound.wade(wet ? 'enter' : 'exit', .52, 0);
    footDistance = 0;
  }
  footDistance += Math.min(.3, Math.hypot(state.x - before.x, state.z - before.z));
  if (footDistance >= (wet ? .64 : .55)) {
    footDistance = 0;
    if (wet) sound.wade('step', .55, stride++ % 2 ? .08 : -.08);
    else sound.footfall(state, { footContact: stride++ % 2 }, false, () => tile?.biome === 4 ? 'earth' : 'grass');
  }
  if (state.work) {
    workBeat -= dt;
    if (workBeat <= 0) {
      const job = state.work;
      const at = scene.getCell(job.q, job.r);
      const item = resources[(at?.resource ?? 0) - 1];
      if (job.kind === 'gather' && item) sound.gatherContact(item.material, 0);
      else if (job.kind.startsWith('build-') || job.kind === 'upgrade-tools') sound.buildContact('hammer-wood', 0);
      workBeat = .63;
    }
  } else {
    workBeat = 0;
    if (before.work?.kind === 'gather') {
      const index = state.pack.findIndex((count, i) => count > before.pack[i]);
      if (index >= 0) sound.cue(resources[index].sound);
    }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!state) return;
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .09) : 0;
  lastFrame = now;
  if (running && dt > 0) {
    const right = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const down = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
    const [x, z] = scene.direction(right, down);
    const before = state;
    api.Tick(dt, x, z);
    state = loadState();
    updateAudio(dt, before);
    if (now - lastSave > 2500) { writeSave(); lastSave = now; }
    if (now >= noticeUntil) $('notice').hidden = true;
    scene.hover = hover;
    scene.selected = selection?.type === 'caravan' ? axial(state.caravan.x, state.caravan.z) : selection?.cell ?? null;
    scene.placement = placement && hover ? { ...hover, recipe: placement.id,
      valid: !inspectPlacement(hover) && placement.cost.every((cost, i) => state.pack[i] >= cost) } : null;
    paint();
  }
  scene.render(state, dt);
}

$('pack-toggle').onclick = () => setDrawer('pack');
$('build-toggle').onclick = () => setDrawer('build');
$('drawer-close').onclick = () => setDrawer(drawer);
$('map-toggle').onclick = () => setMap(!mapExpanded);
$('sound-toggle').onclick = toggleSound;
$('caravan-toggle').onclick = () => setSelection(selection?.type === 'caravan' ? null : 'caravan');
$('menu-toggle').onclick = openMenu;
$('work-cancel').onclick = () => action('cancel');
$('map-caravan-route').onclick = () => {
  setSelection('caravan');
  if (state.accessCargo) setMap(false);
  else approachCaravan(axial(state.caravan.x, state.caravan.z));
};
$('atlas').onclick = event => {
  if (!mapExpanded) { setMap(true); return; }
  const tile = atlas.pick(event);
  if (hexDistance(tile, axial(state.caravan.x, state.caravan.z)) === 0) { $('map-caravan-route').click(); return; }
  if (action('move', tile.q, tile.r)) setMap(false);
};
$('randomize').onclick = () => { seedField.value = newSeed(); };
$('journey').onsubmit = event => { event.preventDefault(); start(validSeed(seedField.value)); };
$('continue').onclick = () => start(validSeed(readStorage(storageKey)));
window.addEventListener('pagehide', writeSave);
window.addEventListener('blur', () => { keys.clear(); writeSave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); writeSave(); } });
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('keydown', event => {
  if (!running || event.altKey || event.ctrlKey || event.metaKey) return;
  if (travelKeys.has(event.code) && (!event.code.startsWith('Arrow') || document.activeElement === world)) {
    keys.add(event.code);
    event.preventDefault();
    return;
  }
  if (event.repeat) return;
  const commands = {
    KeyF: useNearby, KeyI: () => setDrawer('pack'), KeyB: () => setDrawer('build'), KeyM: toggleSound,
    KeyG: () => setMap(!mapExpanded),
    Equal: () => scene.zoom(-130), Minus: () => scene.zoom(130),
    Escape: () => {
      if (placement) { placement = null; paint(true); }
      else if (drawer) setDrawer(drawer);
      else if (mapExpanded) setMap(false);
      else if (selection) setSelection(null);
      else openMenu();
    },
  };
  if (commands[event.code]) { event.preventDefault(); commands[event.code](); }
});
world.oncontextmenu = event => event.preventDefault();
world.addEventListener('wheel', event => {
  if (!running) return;
  event.preventDefault();
  scene.zoom(event.deltaY);
}, { passive: false });
world.addEventListener('pointerdown', event => {
  if (!running || ![0, 1, 2].includes(event.button)) return;
  if (event.pointerType === 'touch') {
    if (!touched) { touched = true; $('controls').textContent = 'Tap to travel · Drag to orbit · Pinch to zoom'; }
    touches.set(event.pointerId, [event.clientX, event.clientY]);
    if (touches.size === 2) {
      const [a, b] = touches.values();
      pinchSpan = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pinchOccurred = true;
    }
  }
  world.setPointerCapture(event.pointerId);
  world.focus({ preventScroll: true });
  if (!pointer) pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, button: event.button, dragged: false };
});
world.addEventListener('pointermove', event => {
  if (!running) return;
  if (touches.has(event.pointerId)) touches.set(event.pointerId, [event.clientX, event.clientY]);
  if (touches.size >= 2) {
    const [a, b] = touches.values();
    const span = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (span > 0 && pinchSpan > 0) scene.zoom(Math.log(pinchSpan / span) * 650);
    pinchSpan = span;
    return;
  }
  if (pointer?.id === event.pointerId && (pointer.button !== 0 || touches.size)) {
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (pointer.dragged || Math.hypot(dx, dy) > 4) {
      pointer.dragged = true;
      pointer.x = event.clientX; pointer.y = event.clientY;
      scene.orbit(dx, dy);
      return;
    }
  }
  hover = scene.pick(event.clientX, event.clientY);
});
function endPointer(event, canceled) {
  const wasPinch = pinchOccurred;
  touches.delete(event.pointerId);
  if (!touches.size) { pinchOccurred = false; pinchSpan = 0; }
  if (pointer?.id !== event.pointerId) return;
  const gesture = pointer;
  pointer = null;
  if (!running || canceled || wasPinch || gesture.dragged || gesture.button === 1) return;
  hover = scene.pick(event.clientX, event.clientY);
  choose(hover, gesture.button === 2);
}
world.addEventListener('pointerup', event => endPointer(event, false));
world.addEventListener('pointercancel', event => endPointer(event, true));
world.addEventListener('lostpointercapture', event => endPointer(event, true));
world.addEventListener('pointerleave', () => { if (!pointer) hover = null; });

async function boot() {
  const here = new URL('runtime/dotnet.js', document.baseURI);
  const revision = document.querySelector('meta[name="tervain-source-revision"]')?.content;
  if (revision) here.searchParams.set('v', revision.slice(0, 12));
  const { dotnet } = await import(/* @vite-ignore */ here.href);
  const runtime = await dotnet.create();
  const { Tervain } = await runtime.getAssemblyExports('Tervain.Client.dll');
  api = Tervain.WildernessBridge;
  scene = new WildernessScene(world, (q, r) => api.Chunk(q, r));
  atlas = new WildernessMap($('atlas'), mapCell);
  const saved = validSeed(readStorage(storageKey));
  const seed = validSeed(params.get('seed')) ?? saved ?? 17392026;
  seedField.value = seed;
  api.New(seed);
  state = JSON.parse(api.State());
  $('start').disabled = false;
  $('continue').hidden = !saved || !readStorage(`${storageKey}:${saved}`);
  $('boot-status').textContent = '';
  if (params.get('qa') === '1') {
    window.tervainWildernessQA = {
      get state() { return state; },
      get running() { return running; },
      pick: (x, y) => scene.pick(x, y),
      project: (q, r, lift) => scene.project(q, r, lift),
      cell: (q, r) => scene.getCell(q, r),
    };
  }
  requestAnimationFrame(frame);
}
boot().catch(error => {
  console.error(error);
  $('boot-status').textContent = 'The wilderness could not load. Reload to try again.';
});
