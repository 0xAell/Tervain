import './wilderness.css';
import { WildernessScene } from './wilderness-scene.js';
import { WildernessInterior } from './wilderness-interior.js';
import { RoadDialogue, RoadJournal } from './wilderness-journey-ui.js';
import { WildernessMap, axial, hexDistance } from './wilderness-map.js';
import { Soundscape } from './sound.js';

const $ = id => document.getElementById(id);
const world = $('world');
const title = $('title');
const seedField = $('seed');
const params = new URLSearchParams(location.search);
const sandbox = params.get('sandbox') === '1';
const storageKey = ['tervain:wilderness', import.meta.env.MODE === 'preview' ? 'preview' : null, sandbox ? 1 : 2].filter(Boolean).join(':');
const activeView = () => state?.interior ? interior : scene;
const exteriorView = () => outsideView || !!(state?.interior && state.trade?.dialogue);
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
let api, scene, interior, state, atlas, drawer, selection, hover, placement, inspection, pointer;
let lastInterior, lastContact, lastExterior, outsideView = false, cabinFoot = 0, refitBeat = 0;
let running = false, mapExpanded = false, wholeRiver = false, lastFrame = 0, lastHud = 0, lastSave = 0, lastNotice, noticeUntil = 0;
let paintKey, stockKey, targetKey, activeActions = [], footDistance = 0, stride = 0, workBeat = 0, shoreHex;
let hearthKey, marketPulse = 0;
const nearbyMerchants = new Map();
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
    const exchange = kind === 'deposit' || kind === 'withdraw' || kind.startsWith('trade-buy-') || kind.startsWith('trade-sell-');
    sound.cue(exchange ? 'store' : 'ui');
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
  if (drawer) journal.toggle(false);
  paint(true);
}
function setMap(expanded) {
  mapExpanded = expanded;
  if (!expanded) wholeRiver = false;
  if (expanded && drawer) setDrawer(null);
  if (expanded) journal.toggle(false);
  $('map-card').classList.toggle('expanded', expanded);
  $('map-toggle').setAttribute('aria-pressed', String(expanded));
  $('map-title').textContent = expanded ? wholeRiver ? 'River chart' : 'Trail map' : 'Nearby';
  $('map-extent').hidden = !expanded || (atlas?.course?.length ?? 0) <= 1;
  $('map-extent').textContent = wholeRiver ? 'Local map' : 'Whole river';
  atlas?.sync(state, expanded, wholeRiver);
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
  dialogue.close();
  journal.toggle(false);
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
  if (!save || !api.Load(save)) (sandbox ? api.NewSandbox : api.New)(seed);
  seenChunks.clear();
  scene.reset();
  interior.reset();
  lastInterior = lastContact = lastExterior = null;
  outsideView = false;
  journal.toggle(false);
  state = JSON.parse(api.State());
  atlas.setCourse(api.SeaChart());
  lastNotice = state.noticeSeq;
  selection = null;
  hover = null;
  placement = null;
  inspection = null;
  shoreHex = null;
  hearthKey = null;
  marketPulse = 0;
  nearbyMerchants.clear();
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
  if (dialogue.active) return null;
  if (state.interior) return cabinTarget();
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
  if (siteTypes.includes(selection?.type)) {
    const { type, cell } = selection;
    const site = lookupSite(cell, type);
    if (!site) return null;
    if (type === 'stop') return { title: site.name, icon: 'storage', detail: site.description,
      actions: [defaultAction('Speak to the clerk', () => visitTradeStop(site), 'store')] };
    if (type === 'offshore') return { title: site.name, icon: 'inspect', detail: site.detail,
      actions: [defaultAction('Examine', () => action('offshore-use', site.q, site.r))] };
    const actionName = type === 'town' ? 'town-use' : type === 'crew' ? 'talk-crew' : 'survey';
    const verb = type === 'town' ? (site.kind === 'reeve' || site.kind === 'stockyard' || site.kind === 'wainwright' ? 'Speak' : 'Use station')
      : type === 'crew' ? 'Speak' : 'Investigate';
    return { title: site.name, icon: type === 'wonder' ? 'inspect' : type === 'crew' ? 'talk' : 'craft',
      detail: site.description ?? site.activity ?? site.detail, actions: [defaultAction(verb, () => action(actionName, site.q, site.r))] };
  }
  if (selection?.type === 'caravan') {
    const mode = wagon.mode;
    if (mode === 'unbuilt') {
      const yard = state.town.sites.find(site => site.id === 'yard');
      return { title: 'Travel home', icon: 'build', detail: 'Commission your cabin and draft team at Greybank’s caravan yard.',
        actions: [defaultAction('Visit the yard', () => action('town-use', yard.q, yard.r))] };
    }
    const controls = [];
    if (!state.accessCargo) controls.push(defaultAction('Walk to caravan', () => approachCaravan(at)));
    else {
      if (state.voyage && mode !== 'hitched') controls.push(defaultAction('Enter cabin', () => action('board')));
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
    return { title: state.voyage ? 'Your travel home' : 'Travel caravan', icon: 'camp', detail, actions: controls };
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

const cabinLabels = {
  door: ['Rear hatch', 'exit'], helm: ['Helm', 'movement'], chart: ['Chart table', 'grid'],
  galley: ['Galley', 'lantern'], bunk: ['Your bunk', 'camp'], chest: ['Cargo chest', 'inventory'],
  bench: ['Tool bench', 'craft'],
};
const dialogue = new RoadDialogue(action, () => world.focus({ preventScroll: true }));
const journal = new RoadJournal(action, stop => visitTradeStop(stop), island => visitIsland(island));
const siteTypes = ['town', 'crew', 'wonder', 'stop', 'offshore'];

function lookupSite(cell, type) {
  if (!cell) return null;
  const sets = {
    town: state.town?.sites,
    crew: state.crew?.people.filter(person => person.present || state.interior && person.hired),
    wonder: state.crew?.wonders,
    stop: state.trade?.stops,
    offshore: state.offshore?.sites,
  };
  const id = type === 'stop' ? cell.stop : type === 'offshore' ? cell.offshoreSite : null;
  return sets[type]?.find(site => id ? site.id === id : site.q === cell.q && site.r === cell.r);
}

function tradeAtBerth() {
  if (!state.interior || state.voyage?.moving || state.voyage?.refitProgress != null) return null;
  const ship = state.voyage.form === 'ship';
  return state.trade?.stops.find(stop => ship
    ? stop.waterQ === state.q && stop.waterR === state.r
    : hexDistance(state, stop) <= 2);
}

function visitTradeStop(stop) {
  if (!state.interior || tradeAtBerth()?.id === stop.id) return action('trade-open', stop.q, stop.r);
  const ship = state.voyage.form === 'ship';
  const [q, r] = ship ? [stop.waterQ, stop.waterR] : [stop.berthQ ?? stop.road.at(-2), stop.berthR ?? stop.road.at(-1)];
  if (q == null || r == null) {
    showNotice('This stop has no mooring. Bring the road cabin or visit on foot.', true);
    return false;
  }
  return action('vessel-plot', q, r);
}

function islandAtBerth(island) {
  return state.interior && !state.voyage.moving && state.voyage.form === 'ship' &&
    state.q === island.waterQ && state.r === island.waterR;
}

function visitIsland(island) {
  if (islandAtBerth(island)) return action('interior-door');
  if (state.interior) {
    if (state.voyage.form === 'ship') return action('vessel-plot', island.waterQ, island.waterR);
    showNotice('Take the ship to reach this island.', true);
    return false;
  }
  if (hexDistance(state, island) < 16) return action('move', island.berthQ, island.berthR);
  showNotice('Board your ship to chart a course to the island.', true);
  return false;
}

function offshoreGuidance() {
  const offshore = state.offshore;
  if (!offshore || offshore.stage === 'available' || offshore.stage === 'complete') return null;
  if (offshore.target === 'beaconfall') {
    const beacon = state.trade?.stops.find(stop => stop.id === 'beaconfall');
    if (beacon && (state.interior || hexDistance(state, beacon) <= 8)) {
      const docked = state.interior ? tradeAtBerth()?.id === beacon.id : true;
      return [offshore.title, offshore.detail, docked ? 'Speak to Nera' : 'Chart to Beaconfall', () => visitTradeStop(beacon)];
    }
  } else {
    const site = offshore.sites.find(site => site.id === offshore.target);
    const island = offshore.islands.find(island => island.id === site?.island);
    if (island && state.interior && state.voyage.form === 'ship') {
      return [offshore.title, offshore.detail, islandAtBerth(island) ? 'Go ashore' : 'Chart to ' + island.name,
        () => visitIsland(island)];
    }
    if (site && island && hexDistance(state, island) <= 16) {
      return [offshore.title, offshore.detail, 'Investigate', () => action('offshore-use', site.q, site.r)];
    }
  }
  if (state.interior) return null;
  return [offshore.title, offshore.detail, state.accessCargo ? 'Board ship' : 'Find home',
    () => state.accessCargo ? action('board') : setSelection('caravan')];
}

function cabinTarget() {
  const voyage = state.voyage;
  const fixture = selection?.type === 'fixture' ? selection.fixture : state.interior.contact;
  if (selection?.type === 'cabin-crew') {
    const person = state.crew.people.find(person => person.id === selection.id);
    if (person) return { title: person.name, icon: 'talk', detail: person.role,
      actions: [defaultAction('Speak', () => action('talk-crew', person.q, person.r))] };
  }
  if (!fixture || !cabinLabels[fixture]) {
    if (!voyage?.moving && voyage?.refitProgress == null) return null;
    return { title: voyage.form === 'ship' ? 'Under sail' : 'On the road', icon: 'movement',
      detail: voyage.refitProgress == null ? voyage.pilot + ' is steering. You can move about the cabin.' : 'Your crew is changing the rig.',
      actions: voyage.moving ? [defaultAction('Halt the crew', () => action('vessel-stop'))] : [] };
  }
  const [title, icon] = cabinLabels[fixture];
  const controls = [];
  let detail = '';
  if (fixture === 'helm' || fixture === 'chart') {
    detail = voyage.pilot ? voyage.pilot + (voyage.moving ? ' is following your course.' : ' is ready for a destination.')
      : 'Hire a pilot to take the rig out.';
    if (fixture === 'chart' && state.offshore?.soundingLead) detail += ' The keeper’s sounding lead is hung here.';
    if (state.interior.contact === fixture) {
      if (voyage.pilot) controls.push(defaultAction('Open chart', () => setMap(true)));
      const stop = tradeAtBerth();
      if (stop) controls.push(defaultAction('Trade with ' + stop.name, () => visitTradeStop(stop), 'store'));
      if (voyage.moving) controls.push(defaultAction('Halt', () => action('vessel-stop')));
      if (voyage.canRefit) controls.push(defaultAction(voyage.form === 'ship' ? 'Rig for the road' : 'Rig for the river', () => action('refit'), 'build'));
      if (voyage.form === 'ship' && !voyage.moving) controls.push(defaultAction('Fish', () => action('fish')));
    }
  } else if (fixture === 'galley') {
    detail = `${voyage.fish} fish · ${state.pack[2]} reeds for fuel · ${voyage.meals} hot meals`;
    if (state.interior.contact === fixture) {
      controls.push(defaultAction('Cook a fish', () => action('cabin-cook'), 'build'));
      if (voyage.meals) controls.push(defaultAction('Eat a meal', () => action('cabin-eat')));
    }
  } else if (fixture === 'bunk') {
    detail = voyage.rested ? 'You’re rested. Your next field jobs will go a little faster.' : 'Sleep here while moored or under way.';
  } else if (fixture === 'chest') {
    detail = 'Your stores travel with you through every refit.';
    if (state.interior.contact === fixture) controls.push(defaultAction('Open cargo', () => setDrawer('pack'), 'store'));
  } else if (fixture === 'bench') {
    detail = state.toolLevel < 2 ? 'Upgrade with 2 timber and 2 stone from your pack.' : 'Your field tools are already refitted.';
    if (state.interior.contact === fixture && state.toolLevel < 2)
      controls.push(defaultAction('Refit tools', () => action('cabin-tools'), 'build'));
  } else {
    detail = voyage.canDisembark ? 'Step down to a clear bank.' : 'Moor beside a clear bank to disembark.';
  }
  if (!controls.length && (state.interior.contact !== fixture || fixture === 'door' || fixture === 'bunk'))
    controls.push(defaultAction(fixture === 'door' ? 'Disembark' : fixture === 'bunk' ? 'Sleep' : 'Walk here',
      () => action('interior-' + fixture)));
  return { title, icon, detail, actions: controls };
}

function selectInterior(hit, quick = false) {
  if (!hit) return;
  if (hit.crew) {
    const person = state.crew.people.find(person => person.id === hit.crew);
    if (!person) return;
    selection = { type: 'cabin-crew', id: person.id };
    action('talk-crew', person.q, person.r);
  } else if (hit.fixture) {
    selection = { type: 'fixture', fixture: hit.fixture };
    action('interior-' + hit.fixture);
  } else {
    selection = null;
    const error = api.InteriorWalk(hit.x, hit.z);
    if (error) showNotice(error, true);
  }
  if (quick) paint(true);
}

function roadGuidance() {
  const { town, voyage, interior: room, crew } = state;
  if (!town) return null;
  const target = town.sites.find(site => site.id === town.target) ?? crew?.people.find(person => person.id === town.target);
  const ship = voyage?.form === 'ship';
  const call = (title, detail, label, run) => [title, detail, label, run];
  if (!town.caravanReady || !voyage?.pilot) {
    const verb = target && town.sites.some(site => site.id === target.id) ? 'town-use' : 'talk-crew';
    return call(town.objective, town.detail, target ? 'Follow lead' : null,
      target ? () => action(verb, target.q, target.r) : null);
  }
  if (voyage.refitProgress != null) {
    const changes = ship ? ['Mooring the hull and rigging the cradle', 'Fitting axles and the cabin’s road frame', 'Harnessing Juniper and Flint']
      : ['Securing the team and cargo', 'Lowering the hull ribs and cabin panels', 'Setting the mast and checking the lashings'];
    return call('Changing the rig', changes[Math.min(2, Math.floor(voyage.refitProgress * 3))],
      outsideView ? 'Return to cabin' : 'Watch the refit', () => $('build-toggle').click());
  }
  if (voyage.moving) {
    const title = voyage.destinationName ? `Under way to ${voyage.destinationName}` : ship ? 'Under sail' : 'Under way';
    const distance = voyage.remainingHexes < 10 ? voyage.remainingHexes : 5 * Math.ceil(voyage.remainingHexes / 5);
    return call(title, `${voyage.pilot} is steering. ${distance} ${distance === 1 ? 'hex' : 'hexes'} along the charted course.`);
  }
  const offshore = offshoreGuidance();
  if (offshore) return offshore;
  if (!room) return call('Board your travel home', 'Your pilot is ready to take orders from the chart table.',
    'Find home', () => state.accessCargo ? action('board') : setSelection('caravan'));
  if (!ship && voyage.canRefit) return call('Ready to launch', 'The crew can turn this home into a river ship.',
    'Rig for the river', () => action('refit'));
  if (!ship) {
    if (hexDistance(state, { q: voyage.launchQ, r: voyage.launchR }) > 80)
      return call('Choose the next road leg', 'Select a clear land hex. To sail again, bring the cabin beside deep water.',
        'Open trail map', () => setMap(true));
    const helm = room.contact === 'helm' || room.contact === 'chart';
    return call('Set a course for Firstwater Slip', 'Meet the river at a launchable bank.',
      helm ? 'Plot course' : 'Walk to chart', helm ? () => action('vessel-go', voyage.launchQ, voyage.launchR) :
        () => { selection = { type: 'fixture', fixture: 'chart' }; action('interior-chart'); });
  }
  const contract = state.trade?.contract;
  const contractStop = state.trade?.stops.find(stop => stop.id === contract?.target);
  if (contractStop && contract.stage !== 'complete' && contract.stage !== 'available') {
    if (contract.stage === 'lighting') return call(contract.title, contract.detail);
    const docked = tradeAtBerth()?.id === contractStop.id;
    return call(contract.title, contract.detail,
      docked ? 'Speak to the clerk' : 'Chart to ' + contractStop.name, () => visitTradeStop(contractStop));
  }
  if (contract?.stage === 'complete' && contractStop && hexDistance(state, contractStop) <= 5) {
    const docked = tradeAtBerth()?.id === contractStop.id;
    return call(contract.title,
      contract.paymentDue > 0 ? 'Collect the remaining pay from Nera when your purse has room.' :
        state.offshore?.stage === 'available' ? 'Nera wants to tell you what the fishing crews saw beyond the bar.' :
          'Trade with the fishing crews or take the ship beyond the bar.',
      docked ? 'Visit sea market' : 'Chart to ' + contractStop.name, () => visitTradeStop(contractStop));
  }
  const firstLanding = state.trade?.stops.find(stop => stop.id === 'alderreach');
  if (contract?.stage === 'available' && firstLanding && !state.trade.supplied.includes(firstLanding.id)) {
    const docked = tradeAtBerth()?.id === firstLanding.id;
    return call(docked ? 'Bring supplies to the landing' : 'Sail to Alderreach',
      docked ? 'Speak to the clerk. Posted orders pay for materials they can use.' :
        'The quay needs supplies. Follow the river to the charted mooring.',
      docked ? 'Speak to the clerk' : 'Chart to Alderreach', () => visitTradeStop(firstLanding));
  }
  if (contractStop && contract.stage === 'available') {
    const docked = tradeAtBerth()?.id === contractStop.id;
    return call(contract.title, contract.detail,
      docked ? 'Speak to the clerk' : 'Chart to Alderreach', () => visitTradeStop(contractStop));
  }
  return call('Follow the old ferry road', 'Bring the rescue route to light by speaking with the crew and surveying the trail markers.',
    'Read trail notes', () => { if (drawer) setDrawer(null); if (mapExpanded) setMap(false); journal.toggle(true); });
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
  const contract = state.trade?.contract;
  const sig = JSON.stringify([drawer, state.pack, state.cargo, state.stackLimit, state.accessCargo, placement?.id, contract?.freight]);
  if (sig === stockKey) return;
  stockKey = sig;
  const paintRows = (rows, counts) => rows.forEach(({ count, transfer }, i) => {
    count.textContent = counts[i];
    transfer.disabled = !state.accessCargo || counts[i] <= 0;
  });
  const used = counts => counts.reduce((sum, count) => sum + Math.ceil(count / state.stackLimit), 0);
  $('pack-use').textContent = `${used(state.pack)} / ${state.packPockets} pockets`;
  $('cargo-use').textContent = `${used(state.cargo) + (contract?.cargoPocketsUsed ?? 0)} / ${state.cargoPockets} pockets`;
  const manifest = $('contract-cargo');
  manifest.hidden = !contract?.freight?.length;
  if (!manifest.hidden) {
    const heading = document.createElement('h3');
    heading.textContent = 'Shore freight';
    const list = document.createElement('ul');
    for (const item of contract.freight) {
      const row = document.createElement('li');
      row.textContent = `${item.count} × ${item.name}`;
      list.append(row);
    }
    manifest.replaceChildren(heading, list);
  }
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
  const island = state.offshore?.islands.find(island => island.known && hexDistance(state, island) <= 10);
  const region = island?.name ?? terrainNames[tile?.biome] ?? 'The Long Road';
  const hasMaterials = state.pack.some(Boolean) || state.cargo.some(Boolean) || state.placements.length;
  const camped = state.caravan.mode === 'camp';
  const guide = roadGuidance() ?? (!hasMaterials ? ['Gather your first supplies', 'Select timber, stone, or reeds and choose Gather.']
    : !state.placements.length && !camped ? ['Set up for the trail', 'Build a campfire or make camp with your caravan.']
    : !camped && state.caravan.mode === 'hitched' ? ['Follow the Long Road', 'Pick a hex on the trail map and take your supplies with you.']
    : ['Explore at your own pace', 'Pack your camp and hitch the caravan when you’re ready to move.']);
  const signature = [region, state.q, state.r, state.caravan.mode, distance, ...guide.slice(0, 3), state.voyage?.form, !!state.interior, outsideView].join('/');
  const go = $('guide-go');
  go.hidden = !guide[2];
  go.onclick = guide[3] ?? null;
  if (signature !== paintKey) {
    paintKey = signature;
    $('region').textContent = state.interior ? (state.voyage.form === 'ship' ? island ? 'Aboard at ' + island.name : 'Aboard the ship' : 'Inside the road cabin') : state.town && Math.max(Math.abs(state.q), Math.abs(state.r)) < 12 ? 'Greybank' : region;
    $('hex').textContent = `${state.q}, ${state.r}`;
    $('wagon-mode').textContent = state.voyage ? (state.voyage.form === 'ship' ? 'River ship' : 'Travel home')
      : ({ hitched: 'Caravan · Following', parked: 'Caravan · Parked', camp: 'Caravan · Camp', unbuilt: 'Caravan yard' })[state.caravan.mode];
    $('wagon-distance').textContent = state.caravan.mode === 'unbuilt' ? 'Commission your own' : state.voyage?.moving ? 'Under way' : state.interior ? 'Aboard' : distance <= 2 ? 'Within reach' : distance + ' hexes away';
    $('guide-title').textContent = guide[0];
    go.textContent = guide[2] ?? '';
    $('build-toggle').setAttribute('title', state.interior ? 'Look outside (B)' : 'Build on nearby hexes (B)');
    $('build-toggle').querySelector('span').textContent = state.interior ? (outsideView ? 'Cabin' : 'Outside') : 'Build';
    $('guide-detail').textContent = guide[1];
  }
  const dutyProgress = state.interior?.progress ?? 0;
  const cabinProgress = state.voyage?.refitProgress ?? (dutyProgress > 0 ? dutyProgress : null);
  const contract = state.trade?.contract;
  const beaconfall = contract?.stage === 'lighting'
    ? state.trade.stops.find(stop => stop.id === 'beaconfall') : null;
  const fittingBeacon = beaconfall != null && hexDistance(state, beaconfall) <= 8;
  const work = state.work ?? (cabinProgress != null ? { kind: 'cabin-duty', progress: cabinProgress } :
    fittingBeacon ? { kind: 'fitting-beacon', progress: contract.progress ?? 0 } : null);
  $('work').hidden = !work;
  $('work-cancel').hidden = work?.kind === 'fitting-beacon';
  if (work) {
    $('work-name').textContent = work.kind === 'fitting-beacon' ? 'Fitting the harbor light' : work.kind === 'cabin-duty' ? state.voyage?.refitProgress != null ? 'Crew refitting the vessel' : 'Working aboard' :
      work.kind.startsWith('craft-') ? state.town?.recipes.find(recipe => recipe.id === work.kind)?.name : work.kind === 'town-build' ? 'Assembling the road cabin' :
      work.kind === 'town-use' ? 'Opening station' : work.kind === 'gather' ? 'Gathering' : work.kind === 'upgrade-tools' ? 'Upgrading tools' :
      work.kind === 'rest' ? 'Resting' : 'Building ' + (recipes.find(recipe => 'build-' + recipe.id === work.kind)?.name.toLowerCase() ?? '');
    $('work-progress').value = work.progress;
  }
  paintStock();
  dialogue.sync(state);
  paintTarget();
  if (force || journal.opened) journal.sync(state);
  if (force || performance.now() - lastHud >= 190) {
    atlas.sync(state, mapExpanded, wholeRiver);
    lastHud = performance.now();
  }
}
function choose(cell, quick = false) {
  if (!cell) return;
  if (state.interior) { selectInterior(cell, quick); return; }
  if (placement) { place(cell); return; }
  const siteType = siteTypes.find(type => lookupSite(cell, type));
  if (siteType) {
    setSelection(siteType, cell);
    if (quick) activeActions[0]?.run();
    return;
  }
  const wagon = axial(state.caravan.x, state.caravan.z);
  const tile = scene.getCell(cell.q, cell.r);
  if (state.caravan.mode !== 'unbuilt' && wagon.q === cell.q && wagon.r === cell.r) setSelection('caravan');
  else if (tile?.resource || state.placements.some(p => p.q === cell.q && p.r === cell.r) || (tile?.biome ?? 8) === 0) setSelection('cell', cell);
  else {
    setSelection(null);
    action('move', cell.q, cell.r);
    return;
  }
  if (quick) activeActions[0]?.run();
}
function useNearby() {
  if (dialogue.active) return;
  if (activeActions.length) { activeActions[0].run(); return; }
  if (state.interior) {
    if (hover?.fixture || hover?.crew) selectInterior(hover);
    return;
  }
  if (hover && !placement) {
    const tile = scene.getCell(hover.q, hover.r);
    const occupied = state.placements.some(p => p.q === hover.q && p.r === hover.r);
    if (hexDistance(hover, axial(state.caravan.x, state.caravan.z)) === 0 && state.caravan.mode !== 'unbuilt' || tile?.resource > 0 || occupied || siteTypes.some(type => lookupSite(hover, type))) {
      choose(hover, true);
      return;
    }
  }
  const closeEvidence = state.offshore?.sites.find(site => hexDistance(state, site) <= 1);
  if (closeEvidence) { choose(closeEvidence, true); return; }
  if (state.accessCargo) {
    setSelection('caravan');
    return;
  }
  const nearbySite = [...state.town?.sites ?? [], ...state.crew?.people.filter(person => person.present) ?? [], ...state.trade?.stops ?? []]
    .find(site => hexDistance(state, site) <= 1);
  if (nearbySite) { choose(nearbySite, true); return; }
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
  const coastal = state.trade?.stops.some(stop => stop.id === 'beaconfall' && hexDistance(state, stop) < 28) ||
    state.offshore?.islands.some(island => hexDistance(state, island) < 36);
  const hour = state.hour ?? 8;
  if (state.interior) {
    const ship = state.voyage.form === 'ship';
    const sheltered = !outsideView;
    sound.setExteriorAcoustics(ship ? 1 : 35, sheltered, ship && coastal);
    sound.updateLivingAudio({ hour, coastal: ship && coastal, activity: state.voyage.moving ? .26 : .08, indoors: sheltered });
    if (outsideView) playMarketAudio(dt);
    shoreHex = null;
    hearthKey = null;
    sound.setHearth({ distance: Math.hypot(state.interior.x + .85, state.interior.z + .9), strength: .42, pan: -.12 });
    if (before.interior) cabinFoot += Math.min(.27, Math.hypot(state.interior.x - before.interior.x, state.interior.z - before.interior.z));
    if (cabinFoot > .47) {
      cabinFoot = 0;
      sound.footfall({ ...state.interior, room: 0 }, { footContact: stride++ % 2 }, false, () => 'wood');
    }
    if (state.voyage.refitProgress != null) {
      refitBeat -= dt;
      if (refitBeat <= 0) {
        sound.buildContact(state.voyage.refitProgress > .6 ? 'hammer-stone' : 'hammer-wood', .08);
        refitBeat = .72;
      }
    } else refitBeat = 0;
    return;
  }
  const tile = scene.getCell(state.q, state.r);
  const wet = tile?.biome === 1;
  if (state.q !== shoreHex?.q || state.r !== shoreHex?.r) {
    shoreHex = { q: state.q, r: state.r };
    let distance = 40;
    for (let dq = -5; dq <= 5; dq++) for (let dr = -5; dr <= 5; dr++) {
      const cell = scene.getCell(state.q + dq, state.r + dr);
      if (cell?.biome < 2) distance = Math.min(distance, hexDistance(state, cell));
    }
    sound.setExteriorAcoustics(distance, false, coastal);
  }
  const nearbyMarket = state.trade?.stops.some(stop => hexDistance(state, stop) <= 5);
  sound.updateLivingAudio({ hour, coastal, activity: nearbyMarket ? .56 : .12 });
  playMarketAudio(dt);
  const refuge = state.offshore?.hearthLit && state.offshore.sites.find(site => site.kind === 'hearth');
  const nextHearthKey = `${state.q}:${state.r}:${state.placements.length}:${!!refuge}`;
  if (nextHearthKey !== hearthKey) {
    hearthKey = nextHearthKey;
    let nearest = refuge ? Math.min(5, hexDistance(state, refuge)) : 5;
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
function playMarketAudio(dt) {
  marketPulse -= dt;
  if (marketPulse > 0) return;
  marketPulse = .29;
  const bearing = scene.cameraBearing;
  for (const person of state.trade?.merchants ?? []) {
    const dx = person.x - state.x, dz = person.z - state.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 9) {
      nearbyMerchants.delete(person.id);
      continue;
    }
    const pan = (dx * Math.cos(bearing) - dz * Math.sin(bearing)) / 10;
    const prior = nearbyMerchants.get(person.id);
    let step = prior?.step ?? 0;
    if (person.moving && prior) step += Math.hypot(person.x - prior.x, person.z - prior.z);
    else step = 0;
    if (step >= .48 && sound.playWorldCue('step-wood', { distance, pan, gain: .62, range: 9 })) step %= .48;
    const arriving = person.activity === 'Unloading at berth' && prior?.activity !== person.activity;
    const cargoSound = arriving || prior?.cargoSound;
    const playedCargo = cargoSound && sound.playWorldCue('load', { distance, pan, gain: .58, range: 9 });
    nearbyMerchants.set(person.id, { x: person.x, z: person.z, step: Math.min(.64, step), activity: person.activity,
      cargoSound: !playedCargo && cargoSound && person.activity === 'Unloading at berth' });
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
    const [x, z] = activeView().direction(right, down);
    const before = state;
    api.Tick(dt, x, z);
    state = loadState();
    if (!!state.interior !== lastInterior) {
      lastInterior = !!state.interior;
      outsideView = false;
      cabinFoot = 0;
      shoreHex = hearthKey = null;
      hover = selection = null;
      if (state.interior) interior.reset();
      if (drawer) setDrawer(null);
      if (mapExpanded) setMap(false);
    }
    if (state.interior?.contact !== lastContact) {
      lastContact = state.interior?.contact;
      if (lastContact === 'chest' && drawer !== 'pack') setDrawer('pack');
    }
    updateAudio(dt, before);
    if (now - lastSave > 2500) { writeSave(); lastSave = now; }
    if (now >= noticeUntil) $('notice').hidden = true;
    scene.hover = hover;
    interior.hover = hover;
    interior.selected = selection?.fixture ?? null;
    scene.selected = selection?.type === 'caravan' ? axial(state.caravan.x, state.caravan.z) : selection?.cell ?? null;
    scene.placement = placement && hover ? { ...hover, recipe: placement.id,
      valid: !inspectPlacement(hover) && placement.cost.every((cost, i) => state.pack[i] >= cost) } : null;
    paint();
  }
  const exterior = exteriorView();
  if (exterior && !lastExterior) scene.firstFrame = true;
  lastExterior = exterior;
  (exterior ? scene : activeView()).render(state, dt);
}

$('pack-toggle').onclick = () => setDrawer('pack');
$('build-toggle').onclick = () => {
  if (!state.interior) { setDrawer('build'); return; }
  outsideView = !outsideView;
  hover = null;
  paint(true);
};
$('drawer-close').onclick = () => setDrawer(drawer);
$('map-toggle').onclick = () => setMap(!mapExpanded);
$('map-extent').onclick = () => { wholeRiver = !wholeRiver; setMap(true); };
$('sound-toggle').onclick = toggleSound;
$('caravan-toggle').onclick = () => state.interior ? selectInterior({ fixture: 'chart' }) : setSelection(selection?.type === 'caravan' ? null : 'caravan');
$('menu-toggle').onclick = openMenu;
$('work-cancel').onclick = () => state.interior ? action('cabin-cancel') : action('cancel');
$('map-caravan-route').onclick = () => {
  if (state.interior) { setMap(false); selectInterior({ fixture: 'chart' }); return; }
  setSelection('caravan');
  if (state.accessCargo) setMap(false);
  else approachCaravan(axial(state.caravan.x, state.caravan.z));
};
$('atlas').onclick = event => {
  if (!mapExpanded) { setMap(true); return; }
  const tile = atlas.pick(event);
  if (!tile) { showNotice('Select a named harbor on the river chart.'); return; }
  if (tile.island) {
    const island = state.offshore?.islands.find(island => island.id === tile.island);
    if (island && visitIsland(island)) setMap(false);
    return;
  }
  if (state.interior) {
    const stop = lookupSite(tile, 'stop');
    if (stop ? visitTradeStop(stop) : action('vessel-plot', tile.q, tile.r)) setMap(false);
    return;
  }
  if (state.caravan.mode !== 'unbuilt' && hexDistance(tile, axial(state.caravan.x, state.caravan.z)) === 0) { $('map-caravan-route').click(); return; }
  if (siteTypes.some(type => lookupSite(tile, type))) {
    setMap(false);
    choose(tile, true);
  } else if (action('move', tile.q, tile.r)) setMap(false);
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
  if (dialogue.active && !travelKeys.has(event.code) && event.code !== 'Escape' && event.code !== 'KeyM') return;
  if (travelKeys.has(event.code) && (!event.code.startsWith('Arrow') || document.activeElement === world)) {
    if (dialogue.active) dialogue.close();
    if (outsideView) outsideView = false;
    keys.add(event.code);
    event.preventDefault();
    return;
  }
  if (event.repeat) return;
  const commands = {
    KeyF: useNearby, KeyI: () => setDrawer('pack'), KeyB: () => $('build-toggle').click(), KeyM: toggleSound,
    KeyG: () => setMap(!mapExpanded), KeyJ: () => $('journal-toggle').click(),
    Equal: () => (exteriorView() ? scene : activeView()).zoom(-130), Minus: () => (exteriorView() ? scene : activeView()).zoom(130),
    Escape: () => {
      if (dialogue.active) dialogue.close();
      else if (journal.opened) journal.toggle(false);
      else if (outsideView) outsideView = false;
      else if (placement) { placement = null; paint(true); }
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
  (exteriorView() ? scene : activeView()).zoom(event.deltaY);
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
    if (span > 0 && pinchSpan > 0) (exteriorView() ? scene : activeView()).zoom(Math.log(pinchSpan / span) * 650);
    pinchSpan = span;
    return;
  }
  if (pointer?.id === event.pointerId && (pointer.button !== 0 || touches.size)) {
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (pointer.dragged || Math.hypot(dx, dy) > 4) {
      pointer.dragged = true;
      pointer.x = event.clientX; pointer.y = event.clientY;
      (exteriorView() ? scene : activeView()).orbit(dx, dy);
      return;
    }
  }
  hover = exteriorView() ? null : activeView().pick(event.clientX, event.clientY);
});
function endPointer(event, canceled) {
  const wasPinch = pinchOccurred;
  touches.delete(event.pointerId);
  if (!touches.size) { pinchOccurred = false; pinchSpan = 0; }
  if (pointer?.id !== event.pointerId) return;
  const gesture = pointer;
  pointer = null;
  if (!running || canceled || wasPinch || gesture.dragged || gesture.button === 1 || exteriorView()) return;
  hover = exteriorView() ? null : activeView().pick(event.clientX, event.clientY);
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
  interior = new WildernessInterior(world, scene.renderer);
  atlas = new WildernessMap($('atlas'), mapCell);
  const saved = validSeed(readStorage(storageKey));
  const seed = validSeed(params.get('seed')) ?? saved ?? 17392026;
  seedField.value = seed;
  (sandbox ? api.NewSandbox : api.New)(seed);
  state = JSON.parse(api.State());
  $('start').disabled = false;
  $('continue').hidden = !saved || !readStorage(`${storageKey}:${saved}`);
  $('boot-status').textContent = '';
  if (params.get('qa') === '1') {
    window.tervainWildernessQA = {
      get state() { return state; },
      get running() { return running; },
      pick: (x, y) => activeView().pick(x, y),
      project: (q, r, lift) => activeView().project(q, r, lift),
      cell: (q, r) => scene.getCell(q, r),
    };
  }
  requestAnimationFrame(frame);
}
boot().catch(error => {
  console.error(error);
  $('boot-status').textContent = 'The wilderness could not load. Reload to try again.';
});
