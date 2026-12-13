/**
 * Widescreen Letterbox Cinematic Director for Tervain 0.0.3.
 * Combines Risen 1's widescreen 2.35:1 dialogue/story letterbox framing,
 * Risen 3's sunlit maritime horizon sweep, and Witcher 3 Remastered's
 * bottom-right location/time title cards and layered aerial perspective.
 */

import { REALM_BY_ID } from './six-realms.js';

export const CINEMATIC_CATALOG = [
  { id: 'prologue-shattered-crown', title: 'Prologue · The Shattered Crown', category: 'Story' },
  { id: 'voyage-ship', title: 'Sea-Galleon Crossing', category: 'Voyage' },
  { id: 'voyage-airship', title: 'Sky-Barge Ascent', category: 'Voyage' },
  { id: 'arrival-ward-basin', title: 'Act I · The Ward-Basin', category: 'Continent' },
  { id: 'arrival-khorin-reach', title: 'Act II · Khorin Old Harbor', category: 'Continent' },
  { id: 'arrival-mainland', title: 'Act III · The Mainland', category: 'Continent' },
  { id: 'arrival-caldera-isle', title: 'Act IV · Caldera Isle', category: 'Continent' },
  { id: 'arrival-pale-archipelago', title: 'Act V · The Pale Archipelagos', category: 'Continent' },
  { id: 'arrival-rift-isles', title: 'Act VI · The Rift Isles', category: 'Continent' },
  { id: 'ward-basin-finale', title: 'The Dome Breaks', category: 'Milestone' },
  { id: 'bridge-voyage-seal', title: 'Steel Across the Strait', category: 'Milestone' },
  { id: 'six-realms-finale', title: 'Grand Finale · The Six-Realm Concord', category: 'Finale' },
];

export function buildCinematicScript(id, context = {}) {
  const fromRealm = REALM_BY_ID.get(context.fromRealmId);
  const toRealm = REALM_BY_ID.get(context.toRealmId);
  const vesselName = context.vesselName ?? (id === 'voyage-airship' ? 'Cloudspire' : 'HMS Bellwether');

  if (id === 'voyage-ship') {
    const dest = toRealm ?? REALM_BY_ID.get('khorin-reach');
    const origin = fromRealm ?? REALM_BY_ID.get('mainland');
    return {
      id,
      theme: 'ship',
      realmId: dest.id,
      title: `Sea Passage · ${vesselName}`,
      locationCard: `${dest.name.toUpperCase()} · ${dest.portName.toUpperCase()}`,
      timeCard: `OUTWARD FROM ${origin.portName.toUpperCase()}`,
      beats: [
        {
          speaker: 'Quartermaster’s Bell',
          text: `Lines cast clear of ${origin.portName}. ${vesselName} catches the outer swell under ochre-banded canvas.`,
          duration: 3.4,
        },
        {
          speaker: 'Lookout at the Crosstrees',
          text: `Landfall ahead — ${dest.name}, ${dest.subtitle}. All hands stand to the capstan as the harbor lanterns come abeam.`,
          duration: 3.6,
        },
      ],
    };
  }

  if (id === 'voyage-airship') {
    const dest = toRealm ?? REALM_BY_ID.get('caldera-isle');
    const origin = fromRealm ?? REALM_BY_ID.get('mainland');
    return {
      id,
      theme: 'airship',
      realmId: dest.id,
      title: `Sky-Barge Crossing · ${vesselName}`,
      locationCard: `${dest.name.toUpperCase()} · ${dest.skyPortName.toUpperCase()}`,
      timeCard: `HIGH-WIND CORRIDOR FROM ${origin.skyPortName.toUpperCase()}`,
      beats: [
        {
          speaker: 'Helm-Mate',
          text: `Mooring hawser slipped at ${origin.skyPortName}. ${vesselName} climbs above the valley mist into the upper trade-stream.`,
          duration: 3.4,
        },
        {
          speaker: 'Wind-Navigator',
          text: `Lowering ballast for ${dest.skyPortName}. Beneath the clouds, ${dest.name} opens across the horizon.`,
          duration: 3.6,
        },
      ],
    };
  }

  const presets = {
    'prologue-shattered-crown': {
      theme: 'panorama',
      realmId: 'mainland',
      title: 'The Chronicle of the Six Realms',
      locationCard: 'THE KNOWN SEA · SIX SHORES',
      timeCard: 'AFTER THE FALL OF THE DOME',
      beats: [
        {
          speaker: 'The Chronicler',
          text: 'First broke the storm-dome of the Ward-Basin, waking the Ash-Wyrms above Khorin Old Harbor.',
          duration: 3.8,
        },
        {
          speaker: 'The Chronicler',
          text: 'Then the Mainland burned between three crowns until the sky-gods fell silent — and from the dark sea rose Caldera’s fire and the Leviathan’s tide.',
          duration: 4.2,
        },
        {
          speaker: 'The Chronicler',
          text: 'Now violet rifts tear the eastern horizon. Six continents share one fate, bound only by the ships and sky-barges brave enough to sail between them.',
          duration: 4.2,
        },
      ],
    },
    'arrival-ward-basin': {
      theme: 'dome',
      realmId: 'ward-basin',
      title: 'Act I · The Ward-Basin',
      locationCard: 'THE WARD-BASIN · STORM-COVE LANDING',
      timeCard: 'VALLEY OF THE FRACTURED DOME',
      beats: [
        {
          speaker: 'Foreman Darek',
          text: 'Look up through the pine smoke. Even broken, the old Dome leaves blue sparks hanging in the rain.',
          duration: 3.5,
        },
        {
          speaker: 'Foreman Darek',
          text: 'Three camps split the shafts here — Iron Keep, Mire-Reed, and Free Shafts. Pick your footing before night falls.',
          duration: 3.8,
        },
      ],
    },
    'arrival-khorin-reach': {
      theme: 'harbor',
      realmId: 'khorin-reach',
      title: 'Act II · Khorin Reach',
      locationCard: 'KHORIN REACH · OLD HARBOR',
      timeCard: 'HARBOR OF THE WYRM-SIGN',
      beats: [
        {
          speaker: 'Harbormaster Halden',
          text: 'Paladins hold the inner quay, mercenaries hold the farm roads, and the Ash-Wyrms circle the northern pass.',
          duration: 3.6,
        },
        {
          speaker: 'Harbormaster Halden',
          text: 'Every keel that leaves this harbor carries news south to Bellwether Vale.',
          duration: 3.4,
        },
      ],
    },
    'arrival-mainland': {
      theme: 'vale',
      realmId: 'mainland',
      title: 'Act III · The Mainland',
      locationCard: 'BELLWETHER VALE · WESTBANK CROSSING',
      timeCard: 'THE THREE CROWNS WAR',
      beats: [
        {
          speaker: 'Reeve Elowen',
          text: 'Westbank’s bridge lies broken, Rimeward’s snow-forges answer the Orc clans, and Saltward guards its southern wells.',
          duration: 3.8,
        },
        {
          speaker: 'Reeve Elowen',
          text: 'Stand with the river towns, earn standing across the ridges, and the whole Mainland will hear the bell again.',
          duration: 3.6,
        },
      ],
    },
    'arrival-caldera-isle': {
      theme: 'volcano',
      realmId: 'caldera-isle',
      title: 'Act IV · Caldera Isle',
      locationCard: 'CALDERA ISLE · AMBER CLIFFS',
      timeCard: 'SILENCE OF THE GODS',
      beats: [
        {
          speaker: 'Prior Casten',
          text: 'When the Mainland’s sky-gods ceased to answer prayer, this mountain broke the sea-floor in a single night.',
          duration: 3.8,
        },
        {
          speaker: 'Prior Casten',
          text: 'Embers drift over the monastery tiles. Below us, the Fire-Colossus tests its stone chains.',
          duration: 3.6,
        },
      ],
    },
    'arrival-pale-archipelago': {
      theme: 'archipelago',
      realmId: 'pale-archipelago',
      title: 'Act V · The Pale Archipelagos',
      locationCard: 'PALE ARCHIPELAGOS · SALT-COVE',
      timeCard: 'THE DARK WATERS',
      beats: [
        {
          speaker: 'Captain Maren Red-Sail',
          text: 'Turquoise shallows, white coral, and black powder — until the Abyssal Leviathan drags a galleon under.',
          duration: 3.6,
        },
        {
          speaker: 'Tide-Weaver Omana',
          text: 'Four Tidal Relics sleep on these reefs. Unite the crews, and the southern currents will open again.',
          duration: 3.6,
        },
      ],
    },
    'arrival-rift-isles': {
      theme: 'rift',
      realmId: 'rift-isles',
      title: 'Act VI · The Rift Isles',
      locationCard: 'THE RIFT ISLES · ASTRAL SKY-SPIRE',
      timeCard: 'THE SOUL-TIDE CONVERGENCE',
      beats: [
        {
          speaker: 'Warden-Captain Ilian',
          text: 'Every broken ward from the western seas washes up here as twilight fog and hollow shadow.',
          duration: 3.6,
        },
        {
          speaker: 'Runesmith Vael',
          text: 'Keep the silver lanterns burning. When the six fleets answer the signal, the Rift will close for good.',
          duration: 3.8,
        },
      ],
    },
    'ward-basin-finale': {
      theme: 'dome',
      realmId: 'ward-basin',
      title: 'The Dome Breaks',
      locationCard: 'THE WARD-BASIN · DEEP GALLERY',
      timeCard: 'THE SKY OPENS',
      beats: [
        {
          speaker: 'The Chronicler',
          text: 'Beneath the flooded shaft, the false altar cracks in two. Above the crags, the runic storm-dome dissolves into clear rain.',
          duration: 4.0,
        },
        {
          speaker: 'Foreman Darek',
          text: 'The basin is free — and what slept beneath it has already carried its smoke toward Khorin Reach.',
          duration: 3.8,
        },
      ],
    },
    'bridge-voyage-seal': {
      theme: 'harbor',
      realmId: 'khorin-reach',
      title: 'Steel Across the Strait',
      locationCard: 'KHORIN REACH · HEARTH-FLAME FORGE',
      timeCard: 'BRIDGE I COMPLETE',
      beats: [
        {
          speaker: 'Archivist Soren',
          text: 'A shard from the Ward-Basin quenched in Khorin sea-water. For the first time in a generation, two shores forge one blade.',
          duration: 4.0,
        },
      ],
    },
    'six-realms-finale': {
      theme: 'finale',
      realmId: 'mainland',
      title: 'The Six-Realm Concord',
      locationCard: 'THE KNOWN SEA · CONVERGENCE OF SIX SHORES',
      timeCard: 'DAWN OVER BELLWETHER VALE',
      beats: [
        {
          speaker: 'The Chronicler',
          text: 'From Storm-Cove and Khorin Harbor, from Westbank Wharf, Caldera Peak, and Salt-Cove, every sail and sky-barge answers the bell.',
          duration: 4.2,
        },
        {
          speaker: 'The Chronicler',
          text: 'The Rift seals behind a ring of six lanterns. The sea-lanes run clear, the sky-winds steady, and the chronicle of Tervain enters a new age.',
          duration: 4.5,
        },
      ],
    },
  };

  return { id, ...(presets[id] ?? presets['prologue-shattered-crown']) };
}

function drawLayeredPanorama(ctx, w, h, t, script, reduced) {
  const realm = REALM_BY_ID.get(script.realmId) ?? REALM_BY_ID.get('mainland');
  const atm = realm.atmosphere;
  const drift = reduced ? 0 : t;

  // Sky vertical gradient calibrated to realm atmosphere
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  skyGrad.addColorStop(0, atm.sky);
  skyGrad.addColorStop(0.65, atm.mist);
  skyGrad.addColorStop(1, atm.sun);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Anisotropic golden / atmospheric sun disc & horizon glow (Witcher 3 / Gothic 3 B04)
  const sunX = w * (0.68 - Math.sin(drift * 0.08) * 0.03);
  const sunY = h * (script.theme === 'airship' ? 0.34 : 0.44);
  const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, w * 0.32);
  halo.addColorStop(0, atm.sun);
  halo.addColorStop(0.35, `${atm.sun}66`);
  halo.addColorStop(1, 'transparent');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Drifting volumetric cloud bands
  ctx.fillStyle = `${atm.cloudTint}55`;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * w * 0.24 + drift * (8 + i * 2.5)) % (w + 220)) - 110;
    const cy = h * (0.14 + (i % 3) * 0.1);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 85 + (i % 3) * 32, 16 + (i % 2) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three aerial-perspective mountain / island ridge planes (Witcher 3 multi-ridge depth)
  const drawRidge = (baseY, amp, freq, phase, color, parallax) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 14) {
      const nx = x / w;
      const y = baseY - Math.sin(nx * freq + phase + drift * parallax) * amp
        - Math.sin(nx * freq * 2.3 + phase * 1.7) * (amp * 0.35);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };

  if (script.theme !== 'airship') {
    drawRidge(h * 0.60, h * 0.11, 5.2, 0.8, `${atm.mist}bb`, 0.02);
    drawRidge(h * 0.67, h * 0.09, 6.8, 2.3, realm.palette.ridge, 0.04);
  } else {
    drawRidge(h * 0.78, h * 0.07, 4.4, 1.1, `${atm.mist}aa`, 0.05);
  }

  // Special realm landmarks
  if (script.theme === 'dome') {
    ctx.save();
    ctx.strokeStyle = '#99d2ff88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.42, h * 0.75, h * 0.56, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();
  } else if (script.theme === 'volcano') {
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.54, 4, w * 0.5, h * 0.54, h * 0.35);
    glow.addColorStop(0, '#ff8833cc');
    glow.addColorStop(0.5, '#d4482044');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  } else if (script.theme === 'rift' || script.theme === 'finale') {
    ctx.save();
    ctx.strokeStyle = script.theme === 'finale' ? '#f5d98acc' : '#c699ffaa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(w * 0.52, h * 0.36, 48, 92, 0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sea surface or cloud sea
  if (script.theme === 'airship') {
    // Cloud deck below the Sky-Barge
    const cloudDeck = ctx.createLinearGradient(0, h * 0.66, 0, h);
    cloudDeck.addColorStop(0, `${atm.cloudTint}cc`);
    cloudDeck.addColorStop(1, `${atm.sky}ee`);
    ctx.fillStyle = cloudDeck;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);

    // Animated Wind Sky-Barge silhouette gliding right
    const bx = w * 0.32 + Math.sin(drift * 0.35) * 28 + drift * 12;
    const wrappedBx = ((bx % (w + 180)) + (w + 180)) % (w + 180) - 90;
    const by = h * 0.44 + Math.sin(drift * 1.4) * 5;
    ctx.save();
    ctx.translate(wrappedBx, by);
    // Dirigible balloon envelope
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.ellipse(0, -18, 54, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9c7d48';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Tail fin & rigging
    ctx.fillStyle = '#c89b52';
    ctx.beginPath();
    ctx.moveTo(-48, -18);
    ctx.lineTo(-68, -32);
    ctx.lineTo(-62, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3b2e22';
    ctx.beginPath();
    ctx.moveTo(-26, -1);
    ctx.lineTo(-18, 16);
    ctx.moveTo(26, -1);
    ctx.lineTo(18, 16);
    ctx.stroke();
    // Timber gondola hull & warm cabin lantern
    ctx.fillStyle = '#4f3827';
    ctx.beginPath();
    ctx.moveTo(-24, 15);
    ctx.lineTo(28, 15);
    ctx.lineTo(20, 26);
    ctx.lineTo(-20, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd57a';
    ctx.beginPath();
    ctx.arc(8, 20, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Ocean / river water plane
    const seaY = h * 0.66;
    const seaGrad = ctx.createLinearGradient(0, seaY, 0, h);
    seaGrad.addColorStop(0, atm.waterFlow);
    seaGrad.addColorStop(1, atm.waterDeep);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaY, w, h - seaY);

    // Shimmering wave highlights
    ctx.strokeStyle = `${atm.sun}55`;
    ctx.lineWidth = 1.5;
    for (let row = 0; row < 8; row++) {
      const y = seaY + 10 + row * ((h - seaY) / 8.5);
      const sx = sunX + Math.sin(drift * 1.4 + row * 1.3) * 28;
      const span = 24 + row * 11;
      ctx.beginPath();
      ctx.moveTo(sx - span, y);
      ctx.lineTo(sx + span, y);
      ctx.stroke();
    }

    // Sailing Caravel / Fleet silhouette on maritime & finale scenes
    if (script.theme === 'ship' || script.theme === 'harbor' || script.theme === 'archipelago' || script.theme === 'finale') {
      const count = script.theme === 'finale' ? 3 : 1;
      for (let s = 0; s < count; s++) {
        const sx = ((w * (0.28 + s * 0.22) + drift * (14 - s * 2)) % (w + 140)) - 70;
        const sy = seaY + 18 + s * 16 + Math.sin(drift * 1.8 + s) * 2.5;
        const sc = 1 - s * 0.22;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(sc, sc);
        ctx.rotate(Math.sin(drift * 1.3 + s) * 0.03);
        // Hull
        ctx.fillStyle = '#2d2018';
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.lineTo(38, -3);
        ctx.lineTo(28, 12);
        ctx.lineTo(-26, 12);
        ctx.closePath();
        ctx.fill();
        // Masts & billowing square sails
        ctx.strokeStyle = '#3b2b1e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(-6, -54);
        ctx.moveTo(14, 0);
        ctx.lineTo(14, -42);
        ctx.stroke();
        ctx.fillStyle = '#efe4c8';
        ctx.beginPath();
        ctx.moveTo(-6, -48);
        ctx.quadraticCurveTo(10, -34, -4, -14);
        ctx.lineTo(-22, -16);
        ctx.quadraticCurveTo(-12, -32, -20, -46);
        ctx.closePath();
        ctx.fill();
        // Tervain ochre sail band
        ctx.fillStyle = '#d49a45';
        ctx.fillRect(-16, -34, 15, 5);
        // Stern lantern
        ctx.fillStyle = '#ffd57a';
        ctx.beginPath();
        ctx.arc(-28, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Biome atmospheric particulates (embers, sea-mist, ash, rift-motes, golden pollen)
  if (!reduced) {
    ctx.fillStyle = atm.moteColor;
    for (let i = 0; i < 24; i++) {
      const px = ((i * 73.7 + drift * (18 + (i % 5) * 6)) % w + w) % w;
      const dir = atm.moteKind === 'embers' || atm.moteKind === 'rift-motes' ? -1 : 1;
      const py = (((i * 41.3 + dir * drift * (12 + (i % 4) * 5)) % h) + h) % h;
      ctx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(drift * 2.4 + i));
      ctx.beginPath();
      ctx.arc(px, py, 1.4 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Subtle cinematic vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.65);
  vig.addColorStop(0, 'transparent');
  vig.addColorStop(1, 'rgba(8, 12, 15, 0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

export function createCinematicDirector(root, { onComplete, onCue } = {}) {
  const overlay = document.createElement('section');
  overlay.id = 'cinematic-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Story cinematic');
  overlay.hidden = true;

  overlay.innerHTML = `
    <div class="cinematic-bar cinematic-bar-top">
      <span class="cinematic-title"></span>
      <div class="cinematic-controls">
        <button type="button" class="cinematic-next">Next beat</button>
        <button type="button" class="cinematic-skip">Skip <kbd>Esc</kbd></button>
      </div>
    </div>
    <div class="cinematic-stage">
      <canvas class="cinematic-canvas" aria-hidden="true"></canvas>
      <div class="cinematic-location-card">
        <strong class="cinematic-loc-main"></strong>
        <span class="cinematic-loc-sub"></span>
      </div>
    </div>
    <div class="cinematic-bar cinematic-bar-bottom">
      <div class="cinematic-caption">
        <strong class="cinematic-speaker"></strong>
        <p class="cinematic-text"></p>
      </div>
      <div class="cinematic-progress" aria-hidden="true"><span></span></div>
    </div>
  `;
  root.append(overlay);

  const canvas = overlay.querySelector('.cinematic-canvas');
  const ctx = canvas.getContext('2d');
  const titleEl = overlay.querySelector('.cinematic-title');
  const locMainEl = overlay.querySelector('.cinematic-loc-main');
  const locSubEl = overlay.querySelector('.cinematic-loc-sub');
  const speakerEl = overlay.querySelector('.cinematic-speaker');
  const textEl = overlay.querySelector('.cinematic-text');
  const progressBar = overlay.querySelector('.cinematic-progress span');
  const nextBtn = overlay.querySelector('.cinematic-next');
  const skipBtn = overlay.querySelector('.cinematic-skip');
  const reducedQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  let activeScript = null;
  let beatIdx = 0;
  let beatElapsed = 0;
  let totalElapsed = 0;
  let pendingDone = null;

  function renderBeat() {
    if (!activeScript) return;
    const beat = activeScript.beats[beatIdx];
    titleEl.textContent = activeScript.title;
    locMainEl.textContent = activeScript.locationCard;
    locSubEl.textContent = activeScript.timeCard;
    speakerEl.textContent = beat?.speaker ?? '';
    textEl.textContent = beat?.text ?? '';
    nextBtn.textContent = beatIdx < activeScript.beats.length - 1 ? 'Next beat' : 'Continue';
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || 960));
    const h = Math.max(160, Math.round(rect.height || 400));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function finish() {
    const finished = activeScript;
    const cb = pendingDone;
    activeScript = null;
    pendingDone = null;
    overlay.hidden = true;
    cb?.(finished);
    onComplete?.(finished);
  }

  function advance() {
    if (!activeScript) return;
    if (beatIdx + 1 < activeScript.beats.length) {
      beatIdx += 1;
      beatElapsed = 0;
      renderBeat();
    } else {
      finish();
    }
  }

  nextBtn.addEventListener('click', advance);
  skipBtn.addEventListener('click', finish);

  return {
    get active() {
      return activeScript !== null;
    },
    get current() {
      return activeScript;
    },
    play(id, context = {}, done = null) {
      activeScript = buildCinematicScript(id, context);
      beatIdx = 0;
      beatElapsed = 0;
      totalElapsed = 0;
      pendingDone = done;
      overlay.hidden = false;
      renderBeat();
      resizeCanvas();
      if (ctx) drawLayeredPanorama(ctx, canvas.width, canvas.height, 0, activeScript, reducedQuery.matches);
      onCue?.(activeScript.theme === 'ship' || activeScript.theme === 'airship' ? 'bell' : 'ui');
      skipBtn.focus({ preventScroll: true });
      return activeScript;
    },
    skip() {
      if (activeScript) finish();
    },
    advance,
    update(dt) {
      if (!activeScript) return;
      const step = Math.min(0.1, Math.max(0, dt || 0));
      totalElapsed += step;
      beatElapsed += step;
      const beat = activeScript.beats[beatIdx];
      const dur = beat?.duration ?? 3.6;
      const totalDur = activeScript.beats.reduce((s, b) => s + (b.duration ?? 3.6), 0);
      progressBar.style.width = `${Math.min(100, (totalElapsed / Math.max(0.1, totalDur)) * 100)}%`;
      resizeCanvas();
      if (ctx) drawLayeredPanorama(ctx, canvas.width, canvas.height, totalElapsed, activeScript, reducedQuery.matches);
      if (beatElapsed >= dur) {
        advance();
      }
    },
  };
}
