import './solo.css';
import { SoloScene } from './solo-scene.js';
import { voyageInterface } from './solo-voyage.js';
import { Soundscape } from './sound.js';

const $ = id => document.getElementById('solo-' + id);
const canvas = $('world');
const sound = new Soundscape({ preloadDialogue: false });
const params = new URLSearchParams(location.search);
const legacySaveRoot = 'tervain:solo:1';
const isolatedPreview = import.meta.env.MODE === 'preview' || location.pathname.startsWith('/tervain-preview/');
const saveRoot = isolatedPreview ? 'tervain:solo:preview:1' : legacySaveRoot;
const defaultSeed = 17392026;
const icons = { 1: 'timber', 2: 'stone', 3: 'reeds', 4: 'stone', 5: 'ore', 6: 'camp' };
const nav = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0],
  ArrowDown: [0, 1], ArrowRight: [1, 0] };
const colours = ['#487c80', '#83aaa0', '#9db678', '#4f7c55', '#9b947b', '#a8ae6c', '#717b6c', '#223a30'];
const biomeNames = ['Deep water', 'Shallows', 'Meadow', 'Pinewood', 'High ground', 'Riverbank', 'Moor', 'Map edge'];
const gatherNames = ['','Standing timber','Fieldstone outcrop','River reeds','Clay bank','Copper seam','Wild berries'];
const stock = new Map();
const downKeys = new Set();
let api, scene, rules, state, running = false;
let chosen, hover, blueprint, drawer, pointer, chart, dragged;
let nextSave = 0, nextPaint = 0, lastFrame = 0, noticeId, noticeUntil = 0, revision;
let drawerKey, targetKey, guideKey, activeUse, workSoundAt = 0, foot = 0, lastAudioPosition;
let craftQty = 1, lastStation, previewKey, previewClear;
let leftFoot = false, deckFoot = 0, lastDeckAudio, lastRoll, travelSoundAt = 0, lastTravelCell;
const groundTools = [
  { id: 'lower', name: 'Remove soil', text: 'Cut one layer and put the soil in your pack.', ground: true },
  { id: 'raise', name: 'Add soil', text: 'Use one soil to raise the chosen hex.', ground: true },
  { id: 'level', name: 'Level ground', text: 'Move one layer toward the surrounding grade.', ground: true },
];

const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const icon = name => {
  const image = node('img');
  image.src = './icons/' + name + '.png';
  image.alt = '';
  return image;
};
function button(label, click, disabled = false) {
  const element = node('button', label);
  element.type = 'button';
  element.onclick = click;
  element.disabled = disabled;
  return element;
}
function safeRead(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function savedWorld(seed) {
  const key = saveRoot + ':' + seed;
  const data = safeRead(key);
  if (data || !isolatedPreview) return { data, key };
  // Older preview builds used the original namespace. Read their data once and
  // save it to the preview namespace without writing to the original key.
  const oldKey = legacySaveRoot + ':' + seed;
  return { data: safeRead(oldKey), key: oldKey };
}
function lastSeed() {
  return seedOf(safeRead(saveRoot + ':last')) ??
    (isolatedPreview ? seedOf(safeRead(legacySaveRoot + ':last')) : null);
}
function seedOf(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= -2147483648 && n <= 2147483647 ? n : null;
}
const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q - b.q + a.r - b.r));
const same = (a, b) => a && b && a.q === b.q && a.r === b.r;
const item = id => rules.items.find(entry => entry.id === id);
const plan = kind => rules.plans.find(entry => entry.id === kind);
const owned = id => state.pack.find(entry => entry.item === id)?.count ?? 0;
const projectAt = tile => state.placements.find(entry => same(entry, tile));
const starterAt = tile => state.sites.find(entry => same(entry, tile));
const journeyUI = voyageInterface({ state: () => state, node, button, row, action, setDrawer, item, owned, craftRows, crownText, same });

function report(text, error = false) {
  $('notice').hidden = false;
  $('notice').textContent = text;
  $('notice').dataset.error = String(error);
  noticeUntil = performance.now() + (error ? 3700 : 2850);
}
function read() {
  state = JSON.parse(api.View());
  if (revision !== state.terrainRevision) {
    revision = state.terrainRevision;
    stock.clear();
  }
  if (noticeId !== state.noticeId) {
    noticeId = state.noticeId;
    if (state.notice) report(state.notice);
  }
}
function save() {
  if (!running) return;
  try {
    const key = saveRoot + ':' + state.seed;
    localStorage.setItem(key, api.Save());
    localStorage.setItem(key + ':at', String(Date.now()));
    localStorage.setItem(saveRoot + ':last', String(state.seed));
  } catch { report('The browser could not save this settlement.', true); }
}
function tileAt(q, r) {
  const cq = Math.floor(q / 16), cr = Math.floor(r / 16);
  const key = cq + '/' + cr;
  if (!stock.has(key)) {
    if (stock.size >= 80) stock.delete(stock.keys().next().value);
    stock.set(key, api.Chunk(cq, cr));
  }
  const cells = stock.get(key), offset = ((r - cr * 16) * 16 + q - cq * 16) * 3;
  return { q, r, y: cells[offset] ?? -1, biome: cells[offset + 1] ?? 7, resource: cells[offset + 2] ?? 0 };
}
function setDrawer(next) {
  drawer = next;
  if (next !== 'build') blueprint = null;
  drawerKey = null;
  paint();
}
function action(kind, tile = state.player, id = '', amount = 1) {
  const blocked = api.Action(kind, tile.q, tile.r, String(id), amount);
  if (blocked) { report(blocked, true); return false; }
  read();
  if (['use', 'discover', 'caravan-inspect', 'caravan-use', 'crew-talk'].includes(kind) && state.station) setDrawer('station');
  if ((kind === 'caravan-enter' && state.caravan.aboard) || kind === 'caravan-leave') { chosen = hover = null; setDrawer(null); }
  if (['deposit', 'withdraw', 'supply', 'buy', 'sell', 'queue-craft', 'collect-craft', 'fill-order', 'caravan-transfer'].includes(kind)) sound.cue('store');
  if (kind !== 'move') save();
  paint();
  return true;
}

function hint() {
  const claim = state.placements.find(site => site.kind === 'claim');
  const steward = state.sites.find(site => site.kind === 'stakekeeper');
  if (state.boat?.aboard)
    return ['On the water', 'Choose a water hex to move. Land beside a low bank, or set a line in the deeper channel.',
      state.boat.canLand ? 'Step ashore' : 'Fish',
      () => state.boat.canLand ? action('disembark', state.player, 'nearest') : action('fish')];
  const adventure = journeyUI.hint();
  if (adventure) return adventure;
  if (!owned(8) && !claim)
    return ['Make your first tool', 'Gather timber and fieldstone, then carve a wooden mallet in Craft.', 'Speak to Elin', () => action('use', steward)];
  if (!claim)
    return ['Stake a homestead', 'Braid cord from reeds and choose a clear hex for a claim stake. Deliver the materials and work the stake.', 'Open plans', () => setDrawer('build')];
  if (claim.stage === 'project')
    return ['Finish the claim stake', 'Bring timber, fieldstone and cord. Supplied materials unlock the work.', 'Go to stake', () => action('use', claim)];
  if (!state.placements.some(site => site.kind === 'kiln' && site.stage === 'complete'))
    return ['Set up the homestead', 'Build a bench or kiln inside the claim. The common bench can help with your first batch of planks.',
      'Speak to Elin', () => action('use', steward)];
  return ['Work the riverland', 'Try a garden, a storage chest, or a shelter. Work copper with a flint pick.'];
}

function objectAt(hit) {
  if (!hit) return null;
  if (state.caravan.aboard && hit.kind !== 'caravan-fixture') return null;
  const voyageTarget = journeyUI.target(hit);
  if (voyageTarget) return voyageTarget;
  if (hit.kind === 'deck') return null;
  const boat = state.boat;
  if (same(hit, boat)) return { title: 'Reed punt', icon: 'movement',
    detail: boat.aboard ? 'Sail by clicking water. Fish in the deeper channel.' : 'Ready to board or pack from the dry bank.',
    controls: boat.aboard ? [['Fish', () => action('fish')], ...(boat.canLand ?
      [['Step ashore', () => action('disembark', state.player, 'nearest')]] : [])] :
      [['Board', () => action('board', boat)], ['Pack punt', () => action('recover-boat', boat)]] };
  const project = projectAt(hit);
  if (project) {
    if (project.kind === 'trail' && project.stage === 'complete') return null;
    const planned = plan(project.kind);
    if (project.stage === 'project') {
      const amounts = planned.inputs.map((input, i) => `${project.delivered[i]}/${input.count} ${item(input.item).name.toLowerCase()}`);
      return { title: planned.name, icon: 'build', detail: amounts.join(' · '),
        controls: [['Inspect project', () => action('use', hit)], ['Deliver supplies', () => action('supply', hit)],
          ['Work project', () => action('build', hit)]] };
    }
    return { title: planned.name, icon: 'build',
      detail: project.kind === 'plot' && project.harvestReady ? 'The berries are ripe.' : planned.description,
      controls: project.kind === 'claim' ? [] : [['Use ' + planned.name.toLowerCase(), () => action('use', hit)]] };
  }
  const site = starterAt(hit);
  if (site) {
    const verb = site.kind === 'stakekeeper' ? 'Speak' : site.kind === 'market' ? 'Trade' : site.kind === 'stash' ? 'Open chest' : 'Use bench';
    return { title: site.name, icon: site.kind === 'stakekeeper' ? 'talk' : site.kind === 'stash' ? 'storage' : 'craft',
      detail: site.kind === 'stakekeeper' ? 'Steward of Rillbank Commons' :
        site.kind === 'market' ? 'Commons provisioner' : 'Open to everyone in Rillbank.',
      controls: [[verb, () => action('use', hit)]] };
  }
  const tile = tileAt(hit.q, hit.r);
  if (!tile.resource) return null;
  const id = Math.abs(tile.resource);
  return { title: gatherNames[id], icon: icons[id] ?? 'inspect',
    detail: tile.resource < 0 ? 'Depleted. It will recover.' : id === 5 && !owned(10) && !owned(15) ? 'Needs a flint pick or better.' : biomeNames[tile.biome],
    controls: tile.resource > 0 ? [['Gather ' + item(id).name.toLowerCase(), () => action('gather', hit)]] : [] };
}

function paintTarget() {
  const target = objectAt(chosen ?? hover);
  activeUse = target?.controls[0]?.[1];
  const openStation = drawer === 'station';
  const talking = openStation && Boolean(state.crew.dialogue);
  const current = chosen ?? hover;
  const usingFixture = openStation && current?.kind === 'caravan-fixture' && current.fixture === state.station?.kind;
  $('target').hidden = !!blueprint || !target || talking || usingFixture;
  const key = target && JSON.stringify([target.title, target.detail, target.controls.map(control => control[0])]);
  if (!target || key === targetKey) return;
  targetKey = key;
  $('target-name').textContent = target.title;
  $('target-icon').src = './icons/' + target.icon + '.png';
  $('target-detail').textContent = target.detail;
  $('target-actions').replaceChildren(...target.controls.map(([label], i) => {
    const control = button(label, () => objectAt(chosen ?? hover)?.controls[i]?.[1]());
    if (i === 0) {
      const shortcut = node('kbd', 'F');
      shortcut.setAttribute('aria-hidden', 'true');
      control.append(shortcut);
    }
    return control;
  }));
}
function row(label, detail = '', actions = [], glyph = null) {
  const line = node('div', null, 'solo-row');
  if (glyph) line.append(icon(glyph));
  const body = node('span');
  body.append(node('strong', label));
  if (detail) body.append(node('small', detail));
  line.append(body, ...actions);
  return line;
}
function itemRows(items, holding, stash = false) {
  return items.length ? items.map(entry => {
    const data = item(entry.item);
    const controls = [];
    if (holding && [6, 17, 25].includes(entry.item))
      controls.push(button('Eat', () => action('eat', state.player, '', entry.item)));
    if (holding && entry.item === 23 && !stash) controls.push(button('Launch', () => {
      setDrawer(null);
      blueprint = { id: 'punt', name: 'Launch reed punt', vessel: true };
      report('Choose water next to your dry bank.');
      paint();
    }));
    if (stash) controls.push(button(holding ? 'Stow' : 'Take', event =>
      action(holding ? 'deposit' : 'withdraw', state.player, entry.item, event.shiftKey ? entry.count : 1)));
    return row(data.name, null, [node('strong', String(entry.count)), ...controls],
      icons[entry.item] ?? (data.kind === 'tool' ? 'craft' : 'inventory'));
  }) : [node('p', 'Empty.')];
}
function craftRows(kind, at = state.player) {
  const rows = [];
  if (state.batch) {
    const batch = state.batch;
    const recipe = rules.recipes.find(entry => entry.id === batch.id);
    if (recipe) {
      rows.push(row(recipe.name + ' · reserved batch', `${batch.progress}/${batch.required} strokes`,
        [button('Resume', () => action('craft', recipe.station === 'hand' ? state.player : batch, recipe.id, batch.count)),
          button('Cancel batch', () => action('cancel-craft'))]));
    }
  }
  const quantity = node('select');
  quantity.setAttribute('aria-label', 'Batch quantity');
  for (const amount of [1, 2, 3, 4, 5]) {
    const option = node('option', amount + ' per batch');
    option.value = String(amount);
    quantity.append(option);
  }
  quantity.value = String(craftQty);
  quantity.onchange = () => { craftQty = Number(quantity.value); drawerKey = null; paintDrawer(true); };
  rows.push(row('Batch size', '', [quantity]));
  const workshop = kind === 'hand' ? null : state.workshop;
  if (workshop?.jobs.length) {
    rows.push(node('h3', 'Workshop batches'));
    for (const task of workshop.jobs) {
      const recipe = rules.recipes.find(entry => entry.id === task.recipe);
      const detail = task.status === 'ready' ? 'Ready to collect' : task.status === 'queued' ? 'Waiting for an open slot' :
        `Ready in ${Math.ceil(task.remaining)} seconds`;
      const take = task.status === 'ready';
      const displayed = row(recipe?.name ?? item(task.output.item).name, detail,
        [button(take ? 'Collect' : 'Cancel', () => action(take ? 'collect-craft' : 'cancel-passive', at, task.id))]);
      if (task.status === 'processing') displayed.querySelector('small').dataset.workshopTimer = String(task.id);
      rows.push(displayed);
    }
  }
  for (const recipe of rules.recipes.filter(entry => entry.station === kind)) {
    const quantity = Math.min(craftQty, recipe.maxBatch);
    const inputs = recipe.inputs.map(input => `${owned(input.item)}/${input.count * quantity} ${item(input.item).name.toLowerCase()}`);
    const skill = state.skills.find(entry => entry.id === recipe.skill);
    const locked = skill.level < recipe.level;
    const detail = [inputs.join(' · '), locked ? `${skill.name} ${recipe.level} required` : null].filter(Boolean).join(' · ');
    const materialsReady = recipe.inputs.every(input => owned(input.item) >= input.count * quantity);
    const actions = [button('Craft', () => action('craft', at, recipe.id, quantity), !!state.batch || locked || !materialsReady)];
    if (workshop?.recipes.includes(recipe.id))
      actions.push(button('Queue', () => action('queue-craft', at, recipe.id + ':' + workshop.nextId, quantity),
        workshop.jobs.length >= workshop.capacity || locked || !materialsReady));
    rows.push(row(recipe.name, detail, actions, 'craft'));
  }
  return rows;
}
function crownText(count) {
  return count + (count === 1 ? ' crown' : ' crowns');
}

function marketRows() {
  const market = state.market;
  if (!market) return [];
  const content = [node('p', `${crownText(market.crowns)} in your purse. Shift-click to trade the available quantity.`)];
  for (const offer of market.lines) {
    const details = [];
    const controls = [];
    if (offer.buyPrice > 0) {
      details.push(offer.stock ? `${offer.stock} in stock · ${crownText(offer.buyPrice)} each` : 'Sold out');
      controls.push(button('Buy', event => action('buy', state.station, offer.item, event.shiftKey ? offer.buyLimit : 1), offer.buyLimit <= 0));
    }
    if (offer.sellPrice > 0) {
      details.push(offer.demand > 0 ? `Buys up to ${offer.demand} · ${crownText(offer.sellPrice)} each` : 'Order filled');
      controls.push(button('Sell', event => action('sell', state.station, offer.item, event.shiftKey ? offer.sellLimit : 1), offer.sellLimit <= 0));
    }
    content.push(row(offer.name, details.join(' · '), controls, icons[offer.item] ?? 'storage'));
  }
  if (market.receipts.length) {
    content.push(node('h3', 'Recent trade'));
    for (const entry of market.receipts.slice(-3).reverse())
      content.push(node('p', `${entry.direction === 'buy' ? 'Bought' : 'Sold'} ${entry.quantity} ${item(entry.item).name.toLowerCase()} for ${crownText(entry.total)}.`));
  }
  return content;
}

function showStation() {
  const current = state.station;
  if (!current) return [node('p', 'Walk to a station to use it.')];
  const aboard = journeyUI.stationRows(current);
  if (aboard) return aboard;
  const project = projectAt(current);
  switch (current.kind) {
    case 'stash':
    case 'storehouse':
      return [node('p', `Hold Shift when transferring to move the whole stack. ${state.storeUsed}/${state.storeCapacity} storage pockets used.`),
        ...itemRows(state.store, false, true), node('h3', 'In your pack'), ...itemRows(state.pack, true, true)];
    case 'market': return marketRows();
    case 'bench':
    case 'kiln': return craftRows(current.kind, current);
    case 'project': {
      const definition = plan(project.kind);
      return [node('p', definition.description),
        ...definition.inputs.map((input, i) => row(item(input.item).name, `${project.delivered[i]}/${input.count} delivered`)),
        row('Labor', `${project.labor}/${definition.labor} complete · ${project.funded} funded`,
          [button('Deliver supplies', () => action('supply', current)), button('Work project', () => action('build', current))])];
    }
    case 'shelter': return [node('p', 'Rest under cover and restore your stamina.'),
      button('Rest inside', () => action('rest', current)), ...craftRows('shelter', current)];
    case 'plot': return [node('p', project.harvestReady ? 'The berries are ripe.' : project.cropGrowing ? 'The seed row is still growing.' : 'Plant a pouch of berry seeds.'),
      button(project.harvestReady ? 'Harvest berries' : 'Sow berry seeds',
        () => action(project.harvestReady ? 'harvest' : 'sow', current), project.cropGrowing)];
    default: return [node('p', plan(current.kind)?.description)];
  }
}
function settings() {
  const label = node('label', 'World seed');
  const field = node('input');
  field.type = 'number';
  field.value = state.seed;
  label.append(field);
  const seedForm = node('div', null, 'solo-seed');
  seedForm.append(label, button('Enter world', () => {
    const seed = seedOf(field.value);
    if (seed == null) { report('Enter a whole-number seed.', true); return; }
    save();
    begin(seed);
  }));
  return [row('Save this world', 'Each seed keeps its own local save.', [button('Save now', () => { save(); report('Settlement saved.'); })]),
    seedForm, node('h3', 'Professions'), ...state.skills.map(skill => {
      const progress = node('progress');
      progress.max = Math.max(1, skill.next);
      progress.value = Math.min(skill.experience, progress.max);
      progress.setAttribute('aria-label', skill.name + ' experience');
      return row(skill.name + ' ' + skill.level, skill.next > 0 ? `${skill.experience}/${skill.next} XP` : 'Mastered', [progress]);
    })];
}
function paintDrawer(force = false) {
  if (drawer === 'station' && !state.station && !state.work) drawer = null;
  $('drawer').hidden = !drawer;
  $('chart').hidden = drawer !== 'map';
  for (const control of document.querySelectorAll('[data-drawer]')) control.setAttribute('aria-pressed', String(control.dataset.drawer === drawer));
  if (!drawer) return;
  const names = { pack: 'Pack', craft: 'Handcraft', build: 'Construction', map: 'Survey map', journal: 'Journal', menu: 'Settings', station: state.station?.name };
  $('drawer-title').textContent = names[drawer];
  const key = JSON.stringify([drawer, state.pack, state.store, state.batch, state.station, state.placements, state.market, state.crowns, craftQty, blueprint?.id,
    state.workshop?.jobs.map(job => [job.id, job.status]), state.workshop?.nextId,
    drawer === 'menu' ? state.skills : null,
    drawer === 'journal' ? state.crew : null, drawer === 'station' ? [
      state.crew.dialogue, state.crew.lastRoll, state.contracts?.offers,
      state.caravan.stage, state.caravan.buildRemaining > 0, state.caravan.aboard, state.caravan.mode,
      state.caravan.animals, state.caravan.firstHitch, state.caravan.secondHitch, state.caravan.storage,
      state.caravan.travelling, state.voyage.nearLanding, state.voyage.refitMode,
    ] : null]);
  if (!force && key === drawerKey) {
    for (const clock of $('drawer-body').querySelectorAll('[data-workshop-timer]')) {
      const job = state.workshop?.jobs.find(job => job.id === Number(clock.dataset.workshopTimer));
      if (!job) continue;
      const text = `Ready in ${Math.ceil(job.remaining)} seconds`;
      if (clock.textContent !== text) clock.textContent = text;
    }
    return;
  }
  drawerKey = key;
  const body = $('drawer-body');
  if (drawer === 'map') {
    body.replaceChildren(node('p', state.caravan.aboard ?
      'Choose a hex or a named landing to plot the caravan’s course.' : 'Choose a land hex to walk there.'));
    return;
  }
  let children;
  if (drawer === 'pack') children = [node('p', `${state.packUsed}/${state.packCapacity} pockets used · ${crownText(state.crowns ?? 0)}`), ...itemRows(state.pack, true)];
  if (drawer === 'craft') children = craftRows('hand');
  if (drawer === 'station') children = showStation();
  if (drawer === 'menu') children = settings();
  if (drawer === 'journal') children = journeyUI.journal();
  if (drawer === 'build') {
    const select = definition => {
      blueprint = blueprint?.id === definition.id ? null : definition;
      paint();
    };
    children = rules.plans.map(definition => row(definition.name,
      definition.inputs.map(input => input.count + ' ' + item(input.item).name.toLowerCase()).join(' · '),
      [button(blueprint?.id === definition.id ? 'Placing' : 'Place plan', () => select(definition))], 'build'));
    if (state.placements.some(site => site.kind === 'claim' && site.stage === 'complete')) {
      children.push(node('h3', 'Ground work'));
      if (owned(22)) {
        for (const tool of groundTools) children.push(row(tool.name, tool.text,
          [button(blueprint?.id === tool.id ? 'Selected' : 'Select', () => select(tool))], 'craft'));
      } else children.push(node('p', 'Make a wooden spade at a bench to work the ground within your claim.'));
    }
  }
  body.replaceChildren(...(children ?? []));
}
function paint() {
  if (!running) return;
  const [heading, detail, label, next] = hint();
  const key = [heading, detail, label].join('/');
  if (key !== guideKey) {
    guideKey = key;
    $('guide-title').textContent = heading;
    $('guide-text').textContent = detail;
    $('guide-go').textContent = label ?? '';
    $('guide-go').hidden = !label;
  }
  $('guide-go').onclick = next ?? null;
  const terrainRegion = hexDist(state.player, { q: 0, r: 0 }) < 15 ? 'Rillbank Commons' :
    biomeNames[tileAt(state.player.q, state.player.r).biome];
  $('region').textContent = state.caravan.aboard ? (state.caravan.mode === 'ship' ? 'Caravan barge' : 'Caravan wagon') : terrainRegion;
  $('stamina').value = state.stamina;
  $('work').hidden = !state.work;
  if (state.work) {
    $('work-name').textContent = state.work.name;
    $('progress').value = state.work.progress;
  }
  paintTarget();
  paintDrawer();
  if (drawer === 'map') paintMap();
}
function paintMap() {
  const map = $('chart');
  const ctx = map.getContext('2d');
  const radius = 25, scale = Math.min(map.width / 54, map.height / 48);
  const { q, r } = state.player;
  const point = (iq, ir) => [map.width / 2 + (iq - q + (ir - r) / 2) * scale, map.height / 2 + (ir - r) * scale * .866];
  const route = state.caravan.aboard ? state.caravan.route : state.route;
  const key = [q, r, state.terrainRevision, state.placements.length, route.join(','), state.caravan.aboard].join('/');
  if (chart?.key === key) return;
  chart = { key, q, r, scale };
  ctx.fillStyle = colours[7];
  ctx.fillRect(0, 0, map.width, map.height);
  for (let dr = -radius; dr <= radius; dr++) for (let dq = -radius; dq <= radius; dq++) {
    const ir = r + dr, iq = q + dq - Math.round(dr / 2);
    const [x, y] = point(iq, ir);
    ctx.fillStyle = colours[tileAt(iq, ir).biome];
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i + .5) * Math.PI / 3;
      const px = x + scale * .59 * Math.cos(angle), py = y + scale * .59 * Math.sin(angle);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.fill();
  }
  if (route.length > 1) {
    ctx.strokeStyle = '#ffe4a3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...point(q, r));
    for (let i = 0; i < route.length; i += 2) ctx.lineTo(...point(route[i], route[i + 1]));
    ctx.stroke();
  }
  for (const site of [...state.sites, ...state.placements]) {
    const [x, y] = point(site.q, site.r);
    ctx.fillStyle = site.kind === 'landing' ? '#bdecee' : site.kind === 'waymark' ? '#e2b7f0' : site.kind === 'claim' ? '#f6bc6f' : '#f3d599';
    if (site.kind === 'landing' && x > 7 && x < map.width - 70 && y > 11 && y < map.height - 8) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(site.name, x + 6, y - 4);
    }
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  ctx.fillStyle = '#fff6cd';
  ctx.beginPath();
  ctx.arc(map.width / 2, map.height / 2, 4, 0, 2 * Math.PI);
  ctx.fill();
}
function canPlace(hit) {
  if (!hit || !blueprint) return false;
  const key = [blueprint.id, hit.q, hit.r, state.player.q, state.player.r, state.terrainRevision,
    owned(21), owned(22), owned(23), state.boat?.q, state.boat?.r, state.packUsed, state.stamina >= 4].join('/');
  if (previewKey !== key) {
    previewKey = key;
    previewClear = !api.Preview(blueprint.vessel ? 'launch' : blueprint.ground ? 'grade' : 'place', hit.q, hit.r, blueprint.id);
  }
  return previewClear;
}
function pick(hit, quick = false) {
  if (!hit) { chosen = null; return; }
  if (blueprint) {
    const selected = blueprint;
    if (action(selected.vessel ? 'launch' : selected.ground ? 'grade' : 'place', hit, selected.id) && !selected.ground) {
      blueprint = null;
      setDrawer(null);
      chosen = hit;
    }
    return;
  }
  if (state.caravan.aboard) {
    if (hit.kind === 'deck') {
      chosen = null;
      if (action('caravan-walk', state.caravan, hit.deckX + '/' + hit.deckZ)) setDrawer(null);
    }
    if (hit.kind === 'caravan-fixture') {
      chosen = hit;
      action('caravan-use', state.caravan, hit.fixture);
    }
    return;
  }
  if (state.boat?.aboard && !same(hit, state.boat)) {
    chosen = null;
    action(tileAt(hit.q, hit.r).biome < 2 ? 'move' : 'disembark', hit);
    return;
  }
  const target = objectAt(hit);
  if (!target) {
    chosen = null;
    if (action('move', hit)) setDrawer(null);
    return;
  }
  const alreadySelected = same(chosen, hit);
  chosen = hit;
  if (quick || alreadySelected) target.controls[0]?.[1]();
  paint();
}

function updateSound(dt) {
  if (!sound.ctx || sound.muted) return;
  const player = state.player;
  const { caravan, voyage } = state;
  if (lastAudioPosition && !state.boat?.aboard && !caravan.aboard) {
    foot += player.speed * dt;
    if (foot > .55) {
      foot -= .55;
      const tile = tileAt(player.q, player.r);
      if (tile.biome === 1) sound.wade('step', .38);
      else sound.step(tile.biome === 4 ? 'earth' : 'grass', player.speed, leftFoot = !leftFoot);
    }
  }
  if (caravan.aboard && lastDeckAudio) {
    deckFoot += Math.hypot(voyage.deckX - lastDeckAudio.x, voyage.deckZ - lastDeckAudio.z);
    if (deckFoot > .73) {
      deckFoot %= .73;
      sound.step('wood', Math.min(2.1, voyage.deckSpeed), leftFoot = !leftFoot);
    }
  }
  lastDeckAudio = caravan.aboard ? { x: voyage.deckX, z: voyage.deckZ } : null;
  if (!same(lastAudioPosition, player)) {
    let shore = 32;
    for (let dr = -4; dr <= 4; dr++) for (let dq = -4; dq <= 4; dq++) {
      const tile = tileAt(player.q + dq, player.r + dr);
      if (tile.biome < 2) shore = Math.min(shore, hexDist(tile, player));
    }
    sound.riverDistance(shore + (caravan.aboard ? 5 : 2));
  }
  sound.updateLivingAudio({ hour: state.hour, activity: hexDist(player, { q: 0, r: 0 }) < 8 ? .45 : .12 });
  if (state.work) {
    workSoundAt -= dt;
    if (workSoundAt <= 0 && !state.work.kind.endsWith('rest')) {
      const target = tileAt(state.work.q, state.work.r);
      if (state.work.kind === 'gather') sound.cue(({ 1: 'wood', 3: 'rush', 6: 'herb' })[Math.abs(target.resource)] ?? 'stone');
      else if (state.work.kind.endsWith('fish')) sound.wade('step', .14);
      else sound.cue(state.work.kind === 'build' ? 'build' : 'craft');
      workSoundAt = .86;
    }
  } else workSoundAt = 0;
  if (lastRoll !== state.crew.lastRoll?.id) {
    if (state.crew.lastRoll?.id) sound.cue('dice');
    lastRoll = state.crew.lastRoll?.id;
  }
  if (caravan.aboard && caravan.travelling) {
    travelSoundAt -= dt;
    const cell = caravan.q + '/' + caravan.r;
    if (travelSoundAt <= 0 && (caravan.mode === 'land' || cell !== lastTravelCell)) {
      if (caravan.mode === 'ship') sound.wade('step', .18);
      else sound.step('wood', 1, leftFoot = !leftFoot);
      travelSoundAt = caravan.mode === 'ship' ? .72 : .88;
      lastTravelCell = cell;
    }
  } else {
    travelSoundAt = 0;
    lastTravelCell = null;
  }
  lastAudioPosition = player;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!state || !scene) return;
  const dt = lastFrame ? Math.min(.08, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  if (running && dt) {
    let x = 0, z = 0;
    for (const key of downKeys) { x += nav[key][0]; z += nav[key][1]; }
    const [dx, dz] = scene.direction(x, z);
    api.Tick(dt, dx, dz);
    read();
    const stationKey = state.station && [state.station.kind, state.station.q, state.station.r].join('/');
    if (!drawer && stationKey && lastStation !== stationKey && !state.work) setDrawer('station');
    lastStation = stationKey;
    if (noticeUntil < now) $('notice').hidden = true;
    if (nextPaint < now) { nextPaint = now + 115; paint(); }
    if (nextSave < now) { nextSave = now + 2500; save(); }
    updateSound(dt);
  }
  scene.hover = hover;
  scene.selected = chosen;
  scene.grid = drawer === 'build';
  scene.placement = hover && blueprint ? { ...hover, valid: canPlace(hover) } : null;
  scene.render(state, dt);
}
function begin(seed) {
  const { data, key } = savedWorld(seed);
  if (!data || !api.Load(data)) api.New(seed);
  else {
    const timestamp = Number(safeRead(key + ':at'));
    if (Number.isFinite(timestamp) && timestamp > 0) api.AdvanceOffline((Date.now() - timestamp) / 1000);
  }
  chosen = hover = blueprint = drawer = chart = null;
  drawerKey = targetKey = guideKey = previewKey = null;
  noticeId = revision = undefined;
  stock.clear();
  scene.reset();
  lastFrame = 0;
  lastStation = null;
  lastDeckAudio = lastAudioPosition = null;
  foot = deckFoot = 0;
  travelSoundAt = 0;
  lastTravelCell = null;
  read();
  lastRoll = state.crew.lastRoll?.id;
  running = true;
  $('opening').hidden = true;
  $('hud').hidden = false;
  sound.start();
  toggleSound(false);
  save();
  paint();
  canvas.focus();
}
function toggleSound(change = true) {
  if (change) sound.toggle();
  $('mute').setAttribute('aria-pressed', String(sound.muted));
  $('mute').setAttribute('aria-label', sound.muted ? 'Unmute sound' : 'Mute sound');
  $('mute').querySelector('img').src = './icons/' + (sound.muted ? 'mute' : 'sound') + '.png';
}
for (const control of document.querySelectorAll('[data-drawer]'))
  control.onclick = () => setDrawer(drawer === control.dataset.drawer ? null : control.dataset.drawer);
$('drawer-close').onclick = () => { if (state.station) action('close'); setDrawer(null); canvas.focus(); };
$('stop').onclick = () => action('stop');
$('mute').onclick = () => toggleSound();
$('chart').onclick = event => {
  if (!chart) return;
  const rect = $('chart').getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * $('chart').width - $('chart').width / 2;
  const y = (event.clientY - rect.top) / rect.height * $('chart').height - $('chart').height / 2;
  const r = Math.round(y / (chart.scale * .866)), q = Math.round(x / chart.scale - r / 2);
  const target = { q: chart.q + q, r: chart.r + r };
  const landing = state.voyage.landings.find(entry => same(entry, target) ||
    state.caravan.mode === 'ship' && entry.waterQ === target.q && entry.waterR === target.r);
  const kind = state.caravan.aboard ? 'caravan-route' :
    state.boat?.aboard && tileAt(target.q, target.r).biome >= 2 ? 'disembark' : 'move';
  if (action(kind, target, landing?.id ?? '')) setDrawer(null);
};
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => { event.preventDefault(); scene?.zoom(event.deltaY); }, { passive: false });
canvas.addEventListener('pointerdown', event => {
  if (!running) return;
  canvas.focus();
  pointer = { x: event.clientX, y: event.clientY, id: event.pointerId, button: event.button };
  dragged = false;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!running) return;
  if (pointer?.id === event.pointerId) {
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (dragged || Math.hypot(dx, dy) > 3.5) {
      dragged = true;
      if (pointer.button === 2 || event.pointerType === 'touch') scene.orbit(dx, dy);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
  }
  hover = scene.pick(event.clientX, event.clientY);
});
canvas.addEventListener('pointerup', event => {
  if (pointer?.id !== event.pointerId) return;
  const quick = pointer.button === 2;
  pointer = null;
  if (!dragged) pick(scene.pick(event.clientX, event.clientY), quick);
});
canvas.addEventListener('pointercancel', () => { pointer = null; });
canvas.addEventListener('pointerleave', () => { if (!pointer) hover = null; });
window.addEventListener('keydown', event => {
  if (!running || event.altKey || event.ctrlKey || event.metaKey || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
  if (nav[event.code]) {
    downKeys.add(event.code);
    event.preventDefault();
    return;
  }
  if (event.repeat) return;
  const handlers = { KeyF: () => {
    if (activeUse) activeUse();
    else if (state.caravan.aboard) action('caravan-use', state.caravan, 'chart');
    else if (state.boat?.aboard) action(state.boat.canLand ? 'disembark' : 'fish', state.player, 'nearest');
  }, KeyI: () => setDrawer(drawer === 'pack' ? null : 'pack'),
    KeyC: () => setDrawer(drawer === 'craft' ? null : 'craft'), KeyB: () => setDrawer(drawer === 'build' ? null : 'build'),
    KeyM: () => setDrawer(drawer === 'map' ? null : 'map'), KeyJ: () => setDrawer(drawer === 'journal' ? null : 'journal'), Escape: () => {
      if (drawer) { if (state.station) action('close'); setDrawer(null); }
      else { chosen = blueprint = null; action('stop'); }
    } };
  if (handlers[event.code]) { event.preventDefault(); handlers[event.code](); }
});
window.addEventListener('keyup', event => downKeys.delete(event.code));
window.addEventListener('blur', () => { downKeys.clear(); save(); });
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) { downKeys.clear(); save(); } });

async function boot() {
  const runtimeUrl = new URL('runtime/dotnet.js', document.baseURI);
  const revision = document.querySelector('meta[name="tervain-source-revision"]')?.content;
  if (revision) runtimeUrl.searchParams.set('v', revision.slice(0, 12));
  const { dotnet } = await import(/* @vite-ignore */ runtimeUrl.href);
  const runtime = await dotnet.create();
  const { Tervain } = await runtime.getAssemblyExports('Tervain.Client.dll');
  api = Tervain.SoloBridge;
  rules = JSON.parse(api.Rules());
  scene = new SoloScene(canvas, (q, r) => api.Chunk(q, r));
  const seed = seedOf(params.get('seed')) ?? lastSeed() ?? defaultSeed;
  const { data: existing } = savedWorld(seed);
  if (!existing || !api.Load(existing)) api.New(seed);
  read();
  $('start').disabled = false;
  $('start').textContent = existing ? 'Continue settlement' : 'Enter settlement';
  $('start').onclick = () => begin(seed);
  $('load-text').textContent = 'Your settlement saves in this browser.';
  if (params.get('qa') === '1') window.tervainSoloQA = {
    get state() { return state; },
    project: (q, r, lift) => scene.project(q, r, lift),
    projectBoat: lift => scene.projectBoat(lift),
    projectCaravan: lift => scene.projectCaravan(lift),
    projectCaravanDeck: (x, z, lift) => scene.projectCaravanDeck(x, z, lift),
    pick: (x, y) => scene.pick(x, y),
    tile: tileAt,
    preview: (kind, q, r, id) => api.Preview(kind, q, r, id),
  };
  requestAnimationFrame(frame);
}
boot().catch(error => {
  console.error(error);
  $('load-text').textContent = 'The world could not load. Refresh to try again.';
});
