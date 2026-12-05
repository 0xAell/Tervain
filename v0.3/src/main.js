import { unpackState } from './state.js';
import { Models } from './models.js';
import { ValeScene } from './scene.js';
import { Soundscape } from './sound.js';
import { fieldPack } from './field-pack.js';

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
const waterLevel = el('water-level'),
  waterValue = el('water-value');
waterLevel.value = String(Math.round(sound.waterLevel * 100));
waterValue.value = waterLevel.value + '%';
waterLevel.addEventListener('input', () => {
  sound.setWater(waterLevel.valueAsNumber / 100);
  waterValue.value = waterLevel.value + '%';
});
let core,
  view,
  models,
  state,
  field,
  world,
  playing = false,
  paused = false,
  last = 0,
  saveAt = 0,
  hideAt = 0;
const keys = new Set(),
  actionNames = [
    'Gather timber',
    'Cut river rushes',
    'Braid ferry rope',
    'Repair crossing',
    'Ring the bell',
    'Talk to Torren',
    'Talk to Mara Venn',
  ];
const controls = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]);
let lastHud = '';
function message(text) {
  if (!text) return;
  el('status').textContent = text;
  hideAt = performance.now() + 3700;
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
  field.reset();
  sound.pause();
  el('hud').hidden = true;
  el('title').hidden = false;
  el('start').disabled = false;
  const has = !!readSave();
  el('start').textContent = has ? 'Continue' : 'New Journey';
  el('new').hidden = !has;
}
function start(fresh = false) {
  core.Start(fresh ? '' : readSave());
  playing = true;
  paused = false;
  keys.clear();
  lastHud = '';
  state = unpackState(core.State());
  refreshWorld(true);
  el('status').textContent = '';
  el('title').hidden = true;
  el('hud').hidden = false;
  sound.start();
  syncSound();
  view.arrive(state);
  el('world').focus({ preventScroll: true });
  save();
  refreshHud();
}
function refreshHud() {
  const sig = [
    state.timber,
    state.rush,
    state.rope,
    state.built,
    state.bell,
    state.health,
    state.guardHealth,
    state.near,
    state.nearNode,
    state.nearPlacement,
    world?.revision,
    state.objective,
  ].join(',');
  if (sig !== lastHud) {
    const site = state.objective;
    el('objective-text').textContent = core.Objective();
    el('objective').disabled = site < 0;
    el('hearts').replaceChildren(
      ...[0, 1, 2].map((i) => {
        const b = document.createElement('i');
        if (i >= state.health) b.className = 'spent';
        return b;
      }),
    );
    el('hearts').setAttribute('aria-label', state.health + ' of 3 health');
    const near = state.near;
    const node = nearResource();
    const structure = nearStructure();
    const examined = [
      state.timber || state.built,
      state.rush || state.rope || state.built,
      state.rope || state.built,
      state.built,
      state.bell,
    ];
    el('use').hidden = field.placing || (near < 0 && !node && !structure);
    el('use').textContent =
      near < 0
        ? node ? 'Gather ' + node.name : structure ? 'Use ' + structure.name : ''
        : examined[near]
          ? [
              'Inspect timber',
              'Inspect rushes',
              'Inspect workbench',
              'Inspect crossing',
              'Inspect bell',
            ][near]
          : actionNames[near];
    lastHud = sig;
  }
  el('work').hidden = state.work < 0;
  if (state.work >= 0) el('work').value = state.workFraction;
}
function nearResource() {
  return world?.nodes.find(({ id, remaining }) => id === state.nearNode && remaining > 0);
}
function nearStructure() {
  return world?.placements.find(({ id }) => id === state.nearPlacement);
}
let worldContext;
function refreshWorld(force = false) {
  const context = [state.worldRevision, state.near, state.nearPlacement].join(',');
  if (!force && context === worldContext) return;
  worldContext = context;
  world = JSON.parse(core.World());
  view.syncWorld(world);
  field.update(world, state);
}
function interact() {
  const node = nearResource();
  const structure = nearStructure();
  if (state.near >= 0) core.Act();
  else if (node) core.VisitNode(node.id);
  else if (structure) {
    core.VisitPlacement(structure.id);
    field.openStructure(structure.id);
  } else core.Act();
}
function syncSound() {
  el('sound').textContent = sound.muted ? 'Muted' : 'Sound';
  el('sound').setAttribute('aria-label', sound.muted ? 'Enable sound' : 'Mute sound');
}
function pause() {
  if (!playing || paused) return;
  paused = true;
  keys.clear();
  field.reset();
  save();
  sound.pause();
  el('journal').textContent = core.Objective();
  el('menu').showModal();
  el('resume').focus();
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
  start(true);
};
el('keep').onclick = () => el('restart').close();
el('pause').onclick = pause;
el('resume').onclick = resume;
el('menu').addEventListener('cancel', (e) => {
  e.preventDefault();
  resume();
});
el('to-title').onclick = () => {
  el('menu').close();
  showTitle();
};
el('sound').onclick = () => {
  sound.toggle();
  syncSound();
};
el('use').onclick = interact;
el('strike').onclick = () => core.Attack();
el('roll').onclick = () => core.Dodge();
el('objective').onclick = () => {
  if (state.objective >= 0) core.Visit(state.objective);
};
addEventListener('keydown', (e) => {
  if (!playing || paused || e.altKey || e.ctrlKey || e.metaKey) return;
  if (controls.has(e.code)) {
    e.preventDefault();
    keys.add(e.code);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!field.escape()) pause();
    return;
  }
  if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
  const act = {
    KeyE: interact,
    KeyF: () => core.Attack(),
    KeyI: () => field.toggle('craft'),
    KeyB: () => field.toggle('place'),
    KeyG: () => field.toggleGrid(),
    KeyR: () => field.turn(),
    Space: () => core.Dodge(),
    KeyM: () => {
      sound.toggle();
      syncSound();
    },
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
let pointer;
el('world').addEventListener('pointerdown', (e) => {
  if (!playing || paused || pointer || e.button !== 0) return;
  pointer = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    bearing: view.bearing,
    tilt: view.tilt,
    drag: false,
  };
  el('world').setPointerCapture(e.pointerId);
});
el('world').addEventListener('pointermove', (e) => {
  if (playing && !paused && !pointer && e.pointerType !== 'touch') {
    field.hover(e.clientX, e.clientY);
  }
  if (!pointer || pointer.id !== e.pointerId) return;
  const dx = e.clientX - pointer.x;
  if (Math.hypot(dx, e.clientY - pointer.y) > 7) pointer.drag = true;
  if (pointer.drag) {
    view.bearing = pointer.bearing - dx * 0.007;
    view.tilt = Math.max(0.34, Math.min(1.18, pointer.tilt + (e.clientY - pointer.y) * 0.0037));
  }
});
el('world').addEventListener('pointerup', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const click = !pointer.drag;
  pointer = null;
  if (!click || !playing || paused) return;
  if (field.pick(e.clientX, e.clientY)) return;
  const hit = view.pick(e.clientX, e.clientY);
  if (!hit) return;
  if (hit.guard) {
    if (Math.hypot(state.x - state.guardX, state.z - state.guardZ) < 2.65) core.Attack();
    else core.Go(state.guardX, state.guardZ);
  } else if (hit.site !== undefined) core.Visit(hit.site);
  else if (hit.nodeId !== undefined) core.VisitNode(hit.nodeId);
  else if (hit.placementId !== undefined) {
    core.VisitPlacement(hit.placementId);
    const structure = world.placements.find(({ id }) => id === hit.placementId);
    if (structure) field.openStructure(structure.id);
  }
  else if (core.Go(hit.x, hit.z)) view.cursorAt(hit.x, hit.z);
});
el('world').addEventListener('lostpointercapture', () => {
  pointer = null;
});
el('world').addEventListener(
  'wheel',
  (e) => {
    if (!playing || paused) return;
    e.preventDefault();
    view.zoom = Math.max(0.7, Math.min(1.55, view.zoom * Math.exp(e.deltaY * 0.001)));
  },
  { passive: false },
);
function frame(now) {
  const dt = Math.min((now - (last || now)) / 1000, 0.12);
  last = now;
  if (playing && !paused) {
    const x =
      +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft'));
    const z =
      +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'));
    const a = view.cameraBearing;
    core.Tick(
      dt,
      x * Math.cos(a) + z * Math.sin(a),
      -x * Math.sin(a) + z * Math.cos(a),
      keys.has('ShiftLeft') || keys.has('ShiftRight'),
    );
    state = unpackState(core.State());
    refreshWorld();
    refreshHud();
    if (now - (view.lastWaterMix ?? -500) > 200) {
      sound.riverDistance(core.Bank(state.x, state.z));
      view.lastWaterMix = now;
    }
    for (let s = core.Notice(); s; s = core.Notice()) {
      const i = s.indexOf('|');
      if (s.startsWith('talk|')) {
        const speaker = view.residents.get(state.near);
        if (speaker) speaker.userData.talkUntil = view.t + 1.32;
      }
      sound.cue(s.slice(0, i));
      message(s.slice(i + 1));
    }
    if (hideAt && now > hideAt) {
      el('status').textContent = '';
      hideAt = 0;
    }
    if (now - saveAt > 1800 && state.dirty) {
      save();
      saveAt = now;
    }
  }
  if (!paused && view.frame(state, dt, playing) && playing) {
    const dx = view.river.landed.x - state.x,
      dz = view.river.landed.y - state.z;
    const right = dx * Math.cos(view.cameraBearing) - dz * Math.sin(view.cameraBearing);
    sound.splash(Math.hypot(dx, dz), right / 7);
  }
  requestAnimationFrame(frame);
}
async function open() {
  const runtimeUrl = new URL('runtime/dotnet.js', document.baseURI).href;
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
  field = fieldPack(core, view, () => el('world').focus({ preventScroll: true }));
  refreshWorld(true);
  showTitle();
  syncSound();
  if (new URLSearchParams(location.search).has('qa')) {
    window.tervainQA = {
      version: core.Version(),
      get state() {
        return { ...state };
      },
      get world() { return world; },
      tilePlacement(recipe, x, z, rotation = 0) {
        return JSON.parse(core.CheckPlacement(recipe, x, z, rotation));
      },
      projectWorld(x, z, lift = 0.5) {
        return view.worldToScreen(x, z, lift);
      },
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
          waterLevel: sound.waterLevel,
          streams: (sound.loops ?? []).map((m) => ({ ready: m.readyState, paused: m.paused })),
        };
      },
      project(i) {
        const v = view.siteWorld[i].clone();
        v.y += 0.5;
        v.project(view.camera);
        return [(v.x + 1) * innerWidth * 0.5, (1 - v.y) * innerHeight * 0.5];
      },
    };
  }
  requestAnimationFrame(frame);
}
open().catch((error) => {
  console.error('The Vale could not open.', error);
  el('start').textContent = 'Reload the Vale';
  el('start').disabled = false;
  el('start').onclick = () => location.reload();
  document.querySelector('.opening').textContent =
    'The 3D scene could not open. Check that WebGL and WebAssembly are enabled, then reload.';
});
