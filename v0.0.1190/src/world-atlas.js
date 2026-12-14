/**
 * Interactive Six-Continent World Atlas & Full Gothic 3 Systems UI for Tervain 0.0.1190.
 * Unites:
 * - Six-Continent Sea & Sky Chart with regional sub-zones and live moving vessels,
 * - Gothic 3 Character Sheet (`C` key) with 6 Attributes, Learning Points (LP), & 12 Mastery Perks,
 * - Gothic 3 18-Faction Reputation Ledger (`0–100%`) & Six-Lantern Concord Progress,
 * - In-World 3D Envoy Parley Banner & D&D d20 + Gothic 3 Attribute Skill-Check Quests (42 quests),
 * - Live WoW-style Sea-Galleon & Sky-Barge Schedule (patched strictly in place without DOM detach),
 * - 16 Widescreen Letterbox Cinematics Gallery.
 */

import './world-atlas.css';
import {
  GOTHIC3_ATTRIBUTES,
  REALMS,
  REALM_BY_ID,
  SIX_REALMS_PERKS,
  SIX_REALMS_QUESTS,
  SIX_REALMS_TOWNS,
  TOWN_BY_ID,
  townsForRealm,
} from './six-realms.js';
import { TRANSIT_ROUTES, routeLegControlPoint } from './world-transit.js';
import { CINEMATIC_CATALOG } from './cinematics.js';
import { portraitSvg } from './portraits.js';

function drawContinent(ctx, w, h, realm, selected, current, kindled) {
  const pts = realm.polygon.map(([u, v]) => [u * w, v * h]);
  ctx.save();

  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = current ? 14 : 10;
  ctx.strokeStyle = current
    ? 'rgba(232, 198, 120, 0.36)'
    : kindled
      ? 'rgba(155, 228, 196, 0.26)'
      : 'rgba(130, 178, 180, 0.20)';
  ctx.stroke();

  const cx = realm.atlasPos.u * w;
  const cy = realm.atlasPos.v * h;
  const grad = ctx.createRadialGradient(cx, cy - 8, 6, cx, cy, w * 0.14);
  grad.addColorStop(0, realm.palette.land);
  grad.addColorStop(1, realm.palette.ridge);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle outer cartographic wave-contour ring
  ctx.save();
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(182, 224, 226, 0.18)';
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = selected ? 2.5 : 1.4;
  ctx.strokeStyle = selected ? '#f5d78c' : realm.palette.coast;
  ctx.stroke();

  if (realm.islets) {
    for (const [iu, iv, ir] of realm.islets) {
      ctx.beginPath();
      ctx.arc(iu * w, iv * h, ir * Math.min(w, h), 0, Math.PI * 2);
      ctx.fillStyle = realm.palette.land;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = realm.palette.coast;
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(24, 24, 22, 0.45)';
  ctx.lineWidth = 1.4;
  for (const [pu, pv] of realm.peaks ?? []) {
    const px = pu * w;
    const py = pv * h;
    ctx.beginPath();
    ctx.moveTo(px - 7, py + 4);
    ctx.lineTo(px, py - 5);
    ctx.lineTo(px + 7, py + 4);
    ctx.stroke();
  }

  // Regional sub-zone pins when selected or current!
  if ((selected || current) && realm.zones) {
    for (const z of realm.zones) {
      const zx = z.u * w;
      const zy = z.v * h;
      ctx.fillStyle = 'rgba(255, 244, 212, 0.85)';
      ctx.beginPath();
      ctx.arc(zx, zy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (realm.landmark === 'dome') {
    ctx.strokeStyle = 'rgba(135, 196, 245, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (realm.landmark === 'volcano') {
    ctx.fillStyle = 'rgba(255, 134, 62, 0.75)';
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (realm.landmark === 'rift') {
    ctx.strokeStyle = 'rgba(196, 152, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, current ? 6.0 : 4.4, 0, Math.PI * 2);
  ctx.fillStyle = current ? '#ffe28f' : kindled ? '#9ef0c8' : realm.palette.accent;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#141e20';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '600 9.5px system-ui, sans-serif';
  ctx.fillStyle = '#e7cf96';
  ctx.fillText(`${realm.gameTitle.toUpperCase()} · ${realm.scale?.areaKm2 ?? 2} km²`, cx, cy - 16);
  ctx.font = '600 12.5px Georgia, serif';
  ctx.fillStyle = selected || current ? '#fff6de' : '#e4dac2';
  ctx.fillText(realm.name.replace('The Mainland · ', ''), cx, cy + 20);
  if (current) {
    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#a2f0cf';
    ctx.fillText('YOU ARE HERE', cx, cy + 32);
  }
  ctx.restore();
}

function drawTownShield(ctx, x, y, town, selected, current, large = false) {
  const s = large ? 8.5 : 4.8;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.85);
  ctx.lineTo(s, -s * 0.85);
  ctx.lineTo(s, s * 0.15);
  ctx.lineTo(0, s * 1.15);
  ctx.lineTo(-s, s * 0.15);
  ctx.closePath();
  ctx.fillStyle = current ? '#9ef2c8' : selected ? '#ffe28f' : town.kind === 'capital' ? '#e8bd68' : '#d4c39a';
  ctx.fill();
  ctx.lineWidth = selected || current ? 2.0 : 1.25;
  ctx.strokeStyle = selected ? '#ffffff' : '#162022';
  ctx.stroke();
  if (large) {
    ctx.fillStyle = '#162022';
    ctx.beginPath();
    ctx.arc(0, -1, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTransitLanes(ctx, w, h, hoveredVesselId) {
  ctx.save();
  for (const route of TRANSIT_ROUTES) {
    const highlighted = hoveredVesselId === route.id;
    ctx.strokeStyle = route.kind === 'airship'
      ? (highlighted ? 'rgba(155, 226, 255, 0.92)' : 'rgba(147, 212, 240, 0.42)')
      : (highlighted ? 'rgba(246, 212, 130, 0.92)' : 'rgba(230, 194, 120, 0.42)');
    ctx.lineWidth = highlighted ? 2.4 : 1.35;
    ctx.setLineDash(route.kind === 'airship' ? [6, 5] : []);
    for (let i = 0; i < route.stops.length; i++) {
      const from = route.stops[i];
      const to = route.stops[(i + 1) % route.stops.length];
      const { a, b, cp } = routeLegControlPoint(from, to, route.curveBend);
      ctx.beginPath();
      ctx.moveTo(a.u * w, a.v * h);
      ctx.quadraticCurveTo(cp.u * w, cp.v * h, b.u * w, b.v * h);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawVesselIcon(ctx, w, h, vessel, boardable, pulse) {
  const x = vessel.u * w;
  const y = vessel.v * h;
  ctx.save();
  ctx.translate(x, y);

  if (boardable) {
    ctx.beginPath();
    ctx.arc(0, 0, 11 + pulse * 4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(150, 245, 200, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.rotate(vessel.heading);
  if (vessel.kind === 'airship') {
    ctx.fillStyle = '#f2ead4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = vessel.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = vessel.color;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#47301e';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(3, 4.5);
    ctx.lineTo(-9, 3.8);
    ctx.lineTo(-9, -3.8);
    ctx.lineTo(3, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = vessel.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fff5dc';
    ctx.fillRect(-1.5, -7, 3.5, 14);
  }
  ctx.restore();

  ctx.save();
  ctx.font = '600 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = boardable ? '#b4ffdc' : vessel.color;
  ctx.fillText(vessel.name, x, y + 16);
  ctx.restore();
}

function drawCompassRose(ctx, w, h) {
  const cx = w - 46;
  const cy = h - 46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(230, 198, 128, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(4, -5);
    ctx.lineTo(0, 0);
    ctx.lineTo(-4, -5);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#e6c278' : 'rgba(230, 198, 128, 0.35)';
    ctx.fill();
  }
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.fillStyle = '#f5dc99';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -27);
  ctx.restore();
}

function drawQuestDiamond(ctx, x, y, size, fill, stroke = '#141e20') {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.78, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.78, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawTrackedQuestRoute(ctx, w, h, snap) {
  const q = snap.trackedQuest;
  if (!q || snap.quests[q.id] === 'completed') return;
  const from = REALM_BY_ID.get(q.realm);
  const to = q.toRealm ? REALM_BY_ID.get(q.toRealm) : null;
  if (!from) return;
  const ax = from.atlasPos.u * w;
  const ay = from.atlasPos.v * h;
  if (to && to.id !== from.id) {
    const bx = to.atlasPos.u * w;
    const by = to.atlasPos.v * h;
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5 - 26;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.86)';
    ctx.lineWidth = 2.1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx, my, bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawQuestDiamond(ctx, bx, by - 26, 6.2, '#ffe082');
  } else {
    drawQuestDiamond(ctx, ax, ay - 26, 6.2, '#ffe082');
  }
}

function drawRegionalSubMap(ctx, w, h, realm, snap, schedule) {
  let minU = 1;
  let maxU = 0;
  let minV = 1;
  let maxV = 0;
  for (const [u, v] of realm.polygon) {
    minU = Math.min(minU, u);
    maxU = Math.max(maxU, u);
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }
  for (const [iu, iv, ir] of realm.islets ?? []) {
    minU = Math.min(minU, iu - ir);
    maxU = Math.max(maxU, iu + ir);
    minV = Math.min(minV, iv - ir);
    maxV = Math.max(maxV, iv + ir);
  }
  const spanU = Math.max(0.14, maxU - minU);
  const spanV = Math.max(0.14, maxV - minV);
  const scale = Math.min((w * 0.64) / spanU, (h * 0.62) / spanV);
  const midU = (minU + maxU) * 0.5;
  const midV = (minV + maxV) * 0.5;
  const mapPoint = (u, v) => [
    w * 0.5 + (u - midU) * scale,
    h * 0.52 + (v - midV) * scale,
  ];

  const pts = realm.polygon.map(([u, v]) => mapPoint(u, v));
  const [cx, cy] = mapPoint(realm.atlasPos.u, realm.atlasPos.v);

  // Outer nautical shoal contour rings
  for (const [width, alpha] of [[28, 0.14], [14, 0.24]]) {
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(154, 222, 214, ${alpha})`;
    ctx.stroke();
    ctx.restore();
  }

  // Enlarged landmass fill
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx, cy - 16, 12, cx, cy, Math.min(w, h) * 0.42);
  grad.addColorStop(0, realm.palette.land);
  grad.addColorStop(1, realm.palette.ridge);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#f5d78c';
  ctx.stroke();
  ctx.restore();

  // Islets
  for (const [iu, iv, ir] of realm.islets ?? []) {
    const [ix, iy] = mapPoint(iu, iv);
    ctx.beginPath();
    ctx.arc(ix, iy, ir * scale * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = realm.palette.land;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = realm.palette.coast;
    ctx.stroke();
  }

  // Mountain ridges
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 22, 20, 0.55)';
  ctx.lineWidth = 2.0;
  for (const [pu, pv] of realm.peaks ?? []) {
    const [px, py] = mapPoint(pu, pv);
    ctx.beginPath();
    ctx.moveTo(px - 14, py + 8);
    ctx.lineTo(px, py - 11);
    ctx.lineTo(px + 14, py + 8);
    ctx.stroke();
  }
  ctx.restore();

  // Gothic 3–style Towns & Cities with shields, standing, and regional quest diamonds
  const towns = townsForRealm(realm.id);
  const townHits = [];
  towns.forEach((town) => {
    const [tx, ty] = mapPoint(town.u, town.v);
    const isSel = town.id === snap._selectedTownId;
    const isCur = town.id === snap.currentTownId;
    drawTownShield(ctx, tx, ty, town, isSel, isCur, true);
    townHits.push({ town, x: tx, y: ty });

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillStyle = isSel || isCur ? '#fff8e3' : '#ece0c4';
    ctx.fillText(town.name, tx, ty - 14);
    const facScore = snap.standing?.[town.factionId] ?? 15;
    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillStyle = isCur ? '#9ef2c8' : '#c8d9ce';
    ctx.fillText(`${town.kind.toUpperCase()} · ${facScore}% standing`, tx, ty + 18);
    ctx.restore();

    const firstQ = town.questIds?.[0];
    if (firstQ) {
      const st = snap.quests[firstQ];
      const fill = st === 'completed' ? '#8ef0c0' : st === 'active' ? '#ffe07d' : '#d6b46c';
      drawQuestDiamond(ctx, tx + 16, ty - 2, 4.8, fill);
    }
  });

  // Harbor & Sky-Tower Mooring Callouts
  const sea = schedule.find((v) => v.kind === 'ship');
  const air = schedule.find((v) => v.kind === 'airship');
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#e7cf96';
  ctx.fillText(`${realm.gameTitle.toUpperCase()} · ${realm.name.toUpperCase()} (${realm.scale?.scaleLabel ?? ''})`, 16, h - 54);
  ctx.font = '500 10.5px system-ui, sans-serif';
  ctx.fillStyle = sea?.canBoardNow ? '#9ef2c8' : '#dfd4ba';
  ctx.fillText(
    `⚓ ${realm.portName}: ${sea ? (sea.canBoardNow ? `${sea.name} BOARDING NOW` : `${sea.name} in ${Math.ceil(sea.waitSeconds)}s`) : 'Sea lane clear'}`,
    16,
    h - 38,
  );
  if (air) {
    ctx.fillStyle = air.canBoardNow ? '#a6e4ff' : '#c6dce8';
    ctx.fillText(
      `✦ ${realm.skyPortName}: ${air.canBoardNow ? `${air.name} MOORED NOW` : `${air.name} in ${Math.ceil(air.waitSeconds)}s`}`,
      280,
      h - 38,
    );
  }
  ctx.restore();
  return townHits;
}

export function createWorldAtlas(root, {
  chronicle,
  transit,
  onBoardVessel,
  onTeleportTown,
  onPlayCinematic,
  onQuestResolved,
  onPerkLearned,
  onAttributeTrained,
  onClose,
}) {
  const modal = document.createElement('section');
  modal.id = 'world-atlas';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Six-Realms World Atlas and Gothic 3 Chronicle');
  modal.hidden = true;

  modal.innerHTML = `
    <div class="atlas-shell">
      <header class="atlas-header">
        <div class="atlas-brand">
          <span class="atlas-eyebrow">The Known Sea · Six Realms Chronicle</span>
          <h2>World Atlas, Fleet &amp; Character Ledger</h2>
        </div>
        <div class="atlas-header-meta">
          <span class="atlas-location-pill"></span>
          <button type="button" class="atlas-close" aria-label="Close world atlas">Close <kbd>Esc</kbd></button>
        </div>
      </header>
      <div class="atlas-body">
        <div class="atlas-map-pane">
          <canvas class="atlas-canvas" aria-label="Interactive six-continent map with live ships and sky-barges"></canvas>
          <button type="button" class="atlas-zoom-btn" aria-pressed="false">Zoom Region</button>
          <div class="atlas-legend">
            <span><i class="legend-sea"></i> Sea-Galleon Lanes</span>
            <span><i class="legend-air"></i> Sky-Barge Corridors</span>
            <span><i class="legend-board"></i> Boarding Now</span>
          </div>
          <div class="atlas-tooltip" hidden></div>
        </div>
        <aside class="atlas-drawer">
          <div class="atlas-tabs" role="tablist">
            <button type="button" role="tab" data-tab="continent" aria-selected="true">Continent</button>
            <button type="button" role="tab" data-tab="character" aria-selected="false">Character</button>
            <button type="button" role="tab" data-tab="transit" aria-selected="false">Ships &amp; Airships</button>
            <button type="button" role="tab" data-tab="quests" aria-selected="false">Quests</button>
            <button type="button" role="tab" data-tab="cinematics" aria-selected="false">Cinematics</button>
          </div>
          <div class="atlas-notice" role="status" aria-live="polite" hidden></div>
          <div class="atlas-panel"></div>
        </aside>
      </div>
    </div>
  `;
  root.append(modal);

  const canvas = modal.querySelector('.atlas-canvas');
  const ctx = canvas.getContext('2d');
  const zoomBtn = modal.querySelector('.atlas-zoom-btn');
  const legendEl = modal.querySelector('.atlas-legend');
  const locPill = modal.querySelector('.atlas-location-pill');
  const closeBtn = modal.querySelector('.atlas-close');
  const tooltipEl = modal.querySelector('.atlas-tooltip');
  const noticeEl = modal.querySelector('.atlas-notice');
  const panelEl = modal.querySelector('.atlas-panel');
  const tabBtns = Array.from(modal.querySelectorAll('.atlas-tabs button'));
  const reducedQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  let open = false;
  let activeTab = 'continent';
  let selectedRealmId = chronicle.currentRealm.id;
  let selectedTownId = chronicle.currentTown?.id ?? null;
  let zoomedRealm = false;
  let regionalTownHits = [];
  let envoyParley = false;
  let questFilter = 'all';
  let questRealmFilter = 'all';
  let hoveredVesselId = null;
  let noticeTimer = 0;
  let lastListRefresh = 0;

  function syncZoomButton() {
    if (!zoomBtn) return;
    const realm = REALM_BY_ID.get(selectedRealmId) ?? chronicle.currentRealm;
    const shortName = realm.name.replace('The Mainland · ', '');
    zoomBtn.setAttribute('aria-pressed', String(zoomedRealm));
    zoomBtn.textContent = zoomedRealm ? '← All Six Continents' : `Zoom Region · ${shortName}`;
    if (legendEl) legendEl.hidden = zoomedRealm;
  }

  zoomBtn?.addEventListener('click', () => {
    zoomedRealm = !zoomedRealm;
    syncZoomButton();
    drawMap();
  });

  function showNotice(text) {
    noticeEl.textContent = text;
    noticeEl.hidden = !text;
    clearTimeout(noticeTimer);
    if (text) {
      noticeTimer = setTimeout(() => {
        noticeEl.hidden = true;
      }, 4600);
    }
  }

  function setTab(next) {
    activeTab = next;
    if (next !== 'continent') envoyParley = false;
    for (const btn of tabBtns) {
      btn.setAttribute('aria-selected', String(btn.dataset.tab === activeTab));
    }
    renderDrawer();
  }

  for (const btn of tabBtns) {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  }

  function close() {
    if (!open) return;
    open = false;
    envoyParley = false;
    modal.hidden = true;
    onClose?.();
  }
  closeBtn.addEventListener('click', close);

  function attemptBoard(routeId) {
    const snap = chronicle.snapshot();
    const res = transit.board(routeId, snap.currentRealmId);
    if (!res.ok) {
      showNotice(res.reason);
      return;
    }
    close();
    onBoardVessel?.(res);
  }

  function waitAtPort(realmId, routeId = null) {
    const waited = transit.waitForArrival(realmId, routeId);
    if (waited > 0) {
      const realm = REALM_BY_ID.get(realmId);
      showNotice(`Waited ${Math.ceil(waited)}s on the pier at ${realm?.name ?? realmId} — boarding gangplank is down!`);
    } else {
      showNotice('A vessel is already moored and boarding right now.');
    }
    renderDrawer();
    drawMap();
  }

  function renderContinentTab(snap) {
    const realm = REALM_BY_ID.get(selectedRealmId) ?? snap.currentRealm;
    const standing = snap.continentStandings[realm.id];
    const isHere = snap.currentRealmId === realm.id;
    const schedule = transit.scheduleForRealm(realm.id);
    const localQuests = SIX_REALMS_QUESTS.filter(
      (q) => q.realm === realm.id || q.toRealm === realm.id,
    );

    const frag = document.createDocumentFragment();

    // In-World 3D Envoy Parley Banner (always available on current continent, highlighted when talking to 3D Envoy!)
    if (realm.envoy) {
      const envoyCard = document.createElement('div');
      envoyCard.className = 'atlas-card atlas-envoy-card';
      if (envoyParley && isHere) envoyCard.dataset.parley = 'true';
      const portrait = document.createElement('span');
      portrait.className = 'atlas-envoy-portrait';
      portrait.setAttribute('aria-hidden', 'true');
      portrait.innerHTML = portraitSvg(realm.envoy.name, 'warm');
      const copy = document.createElement('div');
      copy.className = 'atlas-envoy-copy';
      copy.innerHTML = `
        <span class="atlas-act-tag">${isHere ? '3D Shore Envoy · In Reach' : `${realm.act} Shore Envoy`}</span>
        <strong>${realm.envoy.name} · ${realm.envoy.title}</strong>
        <p>“${realm.envoy.greeting}”</p>
      `;
      envoyCard.append(portrait, copy);
      frag.append(envoyCard);
    }

    // Gothic 3 Selected Town Dossier (with lore, faction standing, trainers, services, & 1-click Teleport!)
    const realmTowns = townsForRealm(realm.id);
    const activeTown = (selectedTownId && TOWN_BY_ID.get(selectedTownId)?.realmId === realm.id)
      ? TOWN_BY_ID.get(selectedTownId)
      : realmTowns[0];
    if (activeTown) {
      const fac = realm.factions.find((f) => f.id === activeTown.factionId);
      const facScore = snap.standing?.[activeTown.factionId] ?? fac?.base ?? 15;
      const isCurrentTown = snap.currentTownId === activeTown.id;
      const dossier = document.createElement('div');
      dossier.className = 'atlas-card atlas-town-dossier';
      dossier.innerHTML = `
        <div class="atlas-realm-head">
          <div>
            <span class="atlas-act-tag">${realm.gameTitle} · ${activeTown.kind.toUpperCase()} · ${activeTown.population}</span>
            <h3>${activeTown.name}${isCurrentTown ? ' (Here)' : ''}</h3>
            <p class="atlas-subtitle">${fac?.name ?? realm.name} · ${facScore}% standing · UE5 (${activeTown.ueCoords.xM}m, ${activeTown.ueCoords.yM}m, ${activeTown.ueCoords.zM}m)</p>
          </div>
          <button type="button" class="atlas-btn-primary" data-teleport-town="${activeTown.id}">Teleport to shared landing</button>
        </div>
        <p class="atlas-summary">${activeTown.lore}</p>
        <p class="atlas-town-arch"><strong>Architecture:</strong> ${activeTown.architecture}</p>
        <div class="atlas-town-chips">
          ${activeTown.services.map((s) => `<span class="atlas-chip">${s}</span>`).join('')}
        </div>
        <small class="atlas-town-notables"><strong>Key NPCs &amp; Trainers:</strong> ${activeTown.notables.join(' · ')}</small>
      `;
      dossier.querySelector('[data-teleport-town]')?.addEventListener('click', () => {
        close();
        onTeleportTown?.(activeTown, realm);
      });
      frag.append(dossier);
    }

    // Continent header & Gothic 3 Towns/Cities Roster with instant Inspect + Teleport
    const hero = document.createElement('div');
    hero.className = 'atlas-card atlas-realm-card';
    hero.innerHTML = `
      <div class="atlas-realm-head">
        <div>
          <span class="atlas-act-tag">${realm.gameTitle} · ${realm.act} · ${realm.scale?.scaleLabel ?? ''}</span>
          <h3>${realm.name}</h3>
          <p class="atlas-subtitle">${realm.subtitle} — ${realm.climate}</p>
        </div>
        <div class="atlas-score-ring">
          <strong>${standing.score}%</strong>
          <span>${standing.tier}</span>
        </div>
      </div>
      <p class="atlas-summary">${realm.summary}</p>
      <ul class="atlas-town-roster">
        ${realmTowns.map((t) => `
          <li data-selected="${t.id === activeTown?.id}">
            <div class="atlas-town-row-info">
              <strong>${t.name}</strong>
              <span>${t.kind} · ${t.population}</span>
            </div>
            <div class="atlas-town-row-actions">
              <button type="button" class="atlas-btn-ghost" data-inspect-town="${t.id}">Info</button>
              <button type="button" class="atlas-btn-secondary" data-teleport-town="${t.id}" title="Teleport to the shared prototype landing">Teleport</button>
            </div>
          </li>
        `).join('')}
      </ul>
      <div class="atlas-realm-actions">
        <button type="button" class="atlas-btn-secondary" data-watch-realm="${realm.id}">Watch Arrival Cinematic</button>
        <button type="button" class="atlas-btn-ghost" data-open-perks>Mastery Perks (${snap.learningPoints} LP)</button>
      </div>
    `;
    for (const btn of hero.querySelectorAll('[data-inspect-town]')) {
      btn.addEventListener('click', () => {
        selectedTownId = btn.dataset.inspectTown;
        renderDrawer();
        drawMap();
      });
    }
    for (const btn of hero.querySelectorAll('[data-teleport-town]')) {
      btn.addEventListener('click', () => {
        const t = TOWN_BY_ID.get(btn.dataset.teleportTown);
        if (t) {
          close();
          onTeleportTown?.(t, realm);
        }
      });
    }
    hero.querySelector('[data-watch-realm]')?.addEventListener('click', () => {
      close();
      onPlayCinematic?.(`arrival-${realm.id}`, { toRealmId: realm.id });
    });
    hero.querySelector('[data-open-perks]')?.addEventListener('click', () => setTab('character'));
    frag.append(hero);

    // Gothic 3 Faction Standing Ledger
    const facBlock = document.createElement('div');
    facBlock.className = 'atlas-card';
    const facHead = document.createElement('h4');
    facHead.textContent = 'Faction Standing (0–100%)';
    facBlock.append(facHead);
    const facList = document.createElement('ul');
    facList.className = 'atlas-standing-list';
    for (const f of standing.factions) {
      const li = document.createElement('li');
      li.innerHTML = `
        <div class="atlas-standing-row">
          <strong>${f.name}</strong>
          <span>${f.score}% · ${f.tier}</span>
        </div>
        <small>${f.role}</small>
        <div class="atlas-meter"><span style="width:${f.score}%"></span></div>
      `;
      facList.append(li);
    }
    facBlock.append(facList);
    frag.append(facBlock);

    // Live 3D Wharf & Sky-Tower Departures
    const portBlock = document.createElement('div');
    portBlock.className = 'atlas-card';
    const portHead = document.createElement('div');
    portHead.className = 'atlas-card-head';
    portHead.innerHTML = `<h4>${realm.portName} &amp; ${realm.skyPortName}</h4>`;
    if (isHere) {
      const waitBtn = document.createElement('button');
      waitBtn.type = 'button';
      waitBtn.className = 'atlas-btn-ghost';
      waitBtn.textContent = 'Wait for Next Arrival';
      waitBtn.addEventListener('click', () => waitAtPort(realm.id));
      portHead.append(waitBtn);
    }
    portBlock.append(portHead);

    const portList = document.createElement('ul');
    portList.className = 'atlas-transit-list';
    for (const v of schedule) {
      const li = document.createElement('li');
      li.dataset.vesselId = v.id;
      li.dataset.boardable = String(isHere && v.canBoardNow);
      li.innerHTML = `
        <div class="atlas-vessel-meta">
          <span class="atlas-vessel-badge" data-kind="${v.kind}">${v.kind === 'airship' ? 'Sky-Barge' : 'Sea-Galleon'}</span>
          <strong>${v.name}</strong>
          <small>Next stop: ${v.destinationName}</small>
          <span class="atlas-vessel-eta">${v.canBoardNow ? `Boarding now · Departs in ${Math.ceil(v.secondsUntilDeparture)}s` : `Arrives in ${Math.ceil(v.waitSeconds)}s`}</span>
        </div>
      `;
      if (isHere) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = v.canBoardNow ? 'atlas-btn-primary' : 'atlas-btn-secondary';
        btn.dataset.vesselAction = v.id;
        btn.textContent = v.canBoardNow ? `Board → ${v.destinationName.replace('The Mainland · ', '')}` : 'Wait & Board';
        btn.addEventListener('click', () => {
          const live = transit.vessel(v.id);
          if (live?.docked && live.atRealm === chronicle.currentRealm.id) {
            attemptBoard(v.id);
          } else {
            waitAtPort(realm.id, v.id);
          }
        });
        li.append(btn);
      }
      portList.append(li);
    }
    portBlock.append(portList);
    frag.append(portBlock);

    // Local & Bridging Quests for this continent
    const qBlock = document.createElement('div');
    qBlock.className = 'atlas-card';
    const qHead = document.createElement('h4');
    qHead.textContent = `Chronicle Quests (${localQuests.length})`;
    qBlock.append(qHead);
    qBlock.append(buildQuestList(localQuests, snap));
    frag.append(qBlock);

    panelEl.replaceChildren(frag);
  }

  function renderCharacterTab(snap) {
    const frag = document.createDocumentFragment();

    // Gothic 3 Character Header, Level, Learning Points (LP), & Six-Lantern Concord Ring
    const summary = document.createElement('div');
    summary.className = 'atlas-card';
    summary.innerHTML = `
      <div class="atlas-realm-head">
        <div>
          <span class="atlas-act-tag">Gothic 3 Systems · Wayfarer Chronicle</span>
          <h3>Level ${snap.level} Wayfarer of the Six Shores</h3>
          <p class="atlas-subtitle">${snap.xp} Chronicle XP · ${snap.kindledCount}/6 Concord Lanterns Kindled · ${snap.voyages} Voyages</p>
        </div>
        <div class="atlas-score-ring">
          <strong>${snap.learningPoints} LP</strong>
          <span>Learning Pts</span>
        </div>
      </div>
      <div class="atlas-attr-grid">
        ${GOTHIC3_ATTRIBUTES.map((a) => {
          const check = chronicle.canTrainAttribute(a.id);
          const trained = snap.trainedAttributes?.[a.id] ?? 0;
          return `
          <div class="atlas-attr-box" title="${a.desc}">
            <span>${a.short}</span>
            <strong>+${snap.attributes[a.id] ?? a.base}</strong>
            <button type="button" class="atlas-attr-train" data-train-attr="${a.id}" aria-label="Train ${a.short} (1 LP)" ${check.ok ? '' : 'disabled'}>${trained >= 6 ? 'Max' : '+1 (1 LP)'}</button>
          </div>
        `;
        }).join('')}
      </div>
    `;
    for (const btn of summary.querySelectorAll('[data-train-attr]')) {
      btn.addEventListener('click', () => {
        const res = chronicle.trainAttribute(btn.dataset.trainAttr);
        if (res.ok) {
          showNotice(`Trained ${res.attr.name} to +${res.nextValue} (${res.remainingLp} LP remaining).`);
          onAttributeTrained?.(res);
          renderDrawer();
        }
      });
    }
    frag.append(summary);

    // 18-Faction Continent Standing Matrix Summary
    const repCard = document.createElement('div');
    repCard.className = 'atlas-card';
    repCard.innerHTML = `
      <h4>Six-Continent Concord Standing</h4>
      <ul class="atlas-concord-grid">
        ${REALMS.map((r) => {
          const st = snap.continentStandings[r.id];
          return `<li data-kindled="${st.kindled}">
            <strong>${r.name.replace('The Mainland · ', '')}</strong>
            <span>${st.score}% · ${st.kindled ? 'Lantern Lit' : 'Unlit'}</span>
          </li>`;
        }).join('')}
      </ul>
    `;
    frag.append(repCard);

    // 12 Learnable Six-Realms Mastery Perks
    const perkCard = document.createElement('div');
    perkCard.className = 'atlas-card';
    const head = document.createElement('h4');
    head.textContent = `Six-Realms Mastery Perks (${snap.perks.length}/${SIX_REALMS_PERKS.length})`;
    perkCard.append(head);

    const list = document.createElement('ul');
    list.className = 'atlas-quest-list';
    for (const perk of SIX_REALMS_PERKS) {
      const learned = snap.perks.includes(perk.id);
      const check = chronicle.canLearnPerk(perk.id);
      const realmName = REALM_BY_ID.get(perk.realm)?.name.replace('The Mainland · ', '') ?? perk.realm;
      const li = document.createElement('li');
      li.dataset.status = learned ? 'completed' : 'available';
      li.innerHTML = `
        <div class="atlas-quest-head">
          <span class="atlas-quest-tag">${realmName} · ${perk.costLp} LP</span>
          <span class="atlas-quest-status">${learned ? 'Learned' : `Req ${perk.minStanding}%`}</span>
        </div>
        <strong>${perk.name}</strong>
        <p>${perk.desc}</p>
      `;
      const row = document.createElement('div');
      row.className = 'atlas-quest-actions';
      if (learned) {
        const tag = document.createElement('span');
        tag.className = 'atlas-quest-done';
        tag.textContent = 'Mastery Active';
        row.append(tag);
      } else if (check.ok) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'atlas-btn-primary';
        btn.textContent = `Learn Mastery (${perk.costLp} LP)`;
        btn.addEventListener('click', () => {
          const res = chronicle.learnPerk(perk.id);
          if (res.ok) {
            showNotice(`Learned ${perk.name} (${res.remainingLp} LP remaining).`);
            onPerkLearned?.(res);
            renderDrawer();
          }
        });
        row.append(btn);
      } else {
        const lock = document.createElement('small');
        lock.className = 'atlas-quest-lock';
        lock.textContent = check.reason;
        row.append(lock);
      }
      li.append(row);
      list.append(li);
    }
    perkCard.append(list);
    frag.append(perkCard);
    panelEl.replaceChildren(frag);
  }

  function renderTransitTab(snap) {
    const frag = document.createDocumentFragment();
    const intro = document.createElement('div');
    intro.className = 'atlas-card';
    intro.innerHTML = `
      <div class="atlas-card-head">
        <h4>Live Six-Continent Fleet Schedule</h4>
        <button type="button" class="atlas-btn-ghost" data-wait-here>Wait at ${snap.currentRealm.portName}</button>
      </div>
      <p class="atlas-summary">All 3 Sea-Galleons and 2 Sky-Barges sail and fly continuously on a live world clock—and physically dock at the 3D Sea-Wharf and Sky-Mast in the world. Board any vessel moored at <strong>${snap.currentRealm.name}</strong>.</p>
    `;
    intro.querySelector('[data-wait-here]')?.addEventListener('click', () => waitAtPort(snap.currentRealmId));
    frag.append(intro);

    const list = document.createElement('ul');
    list.className = 'atlas-transit-list atlas-transit-full';
    for (const v of transit.vessels()) {
      const boardable = v.docked && v.atRealm === snap.currentRealmId;
      const servesCurrent = TRANSIT_ROUTES.find((r) => r.id === v.id)?.stops.includes(snap.currentRealmId);
      const li = document.createElement('li');
      li.dataset.vesselId = v.id;
      li.dataset.boardable = String(boardable);
      li.addEventListener('pointerenter', () => { hoveredVesselId = v.id; });
      li.addEventListener('pointerleave', () => { hoveredVesselId = null; });
      const route = TRANSIT_ROUTES.find((r) => r.id === v.id);
      const loopNames = route.stops.map((id) => REALM_BY_ID.get(id)?.name.replace('The Mainland · ', '')).join(' → ');
      li.innerHTML = `
        <div class="atlas-vessel-meta">
          <span class="atlas-vessel-badge" data-kind="${v.kind}">${v.className}</span>
          <strong>${v.name}</strong>
          <small>Loop: ${loopNames}</small>
          <span class="atlas-vessel-eta">${v.statusText}</span>
        </div>
      `;
      const action = document.createElement('button');
      action.type = 'button';
      action.dataset.vesselAction = v.id;
      if (boardable) {
        action.className = 'atlas-btn-primary';
        action.textContent = `Board → ${REALM_BY_ID.get(v.nextRealm)?.name.replace('The Mainland · ', '')}`;
      } else if (servesCurrent) {
        action.className = 'atlas-btn-secondary';
        action.textContent = 'Wait at Pier';
      } else {
        action.className = 'atlas-btn-ghost';
        action.textContent = 'Inspect Port';
      }
      action.addEventListener('click', () => {
        const currentId = chronicle.currentRealm.id;
        const live = transit.vessel(v.id);
        if (live?.docked && live.atRealm === currentId) {
          attemptBoard(v.id);
        } else if (TRANSIT_ROUTES.find((r) => r.id === v.id)?.stops.includes(currentId)) {
          waitAtPort(currentId, v.id);
        } else if (live) {
          selectedRealmId = live.atRealm ?? live.toRealm;
          setTab('continent');
        }
      });
      li.append(action);
      list.append(li);
    }
    frag.append(list);
    panelEl.replaceChildren(frag);
  }

  function buildQuestList(quests, snap) {
    const ul = document.createElement('ul');
    ul.className = 'atlas-quest-list';
    for (const q of quests) {
      const status = snap.quests[q.id] ?? 'available';
      const canFinish = chronicle.canCompleteQuest(q.id);
      const li = document.createElement('li');
      li.dataset.status = status;
      li.dataset.kind = q.kind;
      const fromName = REALM_BY_ID.get(q.realm)?.name.replace('The Mainland · ', '');
      const toName = q.toRealm ? REALM_BY_ID.get(q.toRealm)?.name.replace('The Mainland · ', '') : null;
      const tag = q.kind === 'bridging'
        ? (q.chapter ?? `${fromName} → ${toName}`)
        : `${fromName} · Regional Arc`;
      li.innerHTML = `
        <div class="atlas-quest-head">
          <span class="atlas-quest-tag" data-kind="${q.kind}">${tag}</span>
          <span class="atlas-quest-status">${status}</span>
        </div>
        <strong>${q.title}</strong>
        <small class="atlas-quest-giver">${q.giver}${q.vesselHint ? ` · ${q.vesselHint}` : ''}</small>
        <p>${q.summary}</p>
      `;

      const controls = document.createElement('div');
      controls.className = 'atlas-quest-actions';
      if (status === 'completed') {
        const chosen = q.choices.find((c) => c.id === snap.choices[q.id]);
        const roll = snap.rolls?.[q.id];
        const doneNote = document.createElement('span');
        doneNote.className = 'atlas-quest-done';
        doneNote.textContent = `${chosen ? `Resolved: ${chosen.label}` : 'Completed'}${roll ? ` (${roll.summary})` : ''}`;
        controls.append(doneNote);
      } else {
        if (status === 'available') {
          const acceptBtn = document.createElement('button');
          acceptBtn.type = 'button';
          acceptBtn.className = 'atlas-btn-secondary';
          acceptBtn.textContent = 'Accept & Track';
          acceptBtn.addEventListener('click', () => {
            chronicle.acceptQuest(q.id);
            showNotice(`Tracking "${q.title}".`);
            renderDrawer();
          });
          controls.append(acceptBtn);
        }
        if (canFinish.ok) {
          for (const choice of q.choices) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'atlas-btn-primary';
            const liveMod = choice.check ? (snap.attributes[choice.check.skill] ?? 2) : null;
            btn.title = liveMod !== null ? `${choice.reward} · Your modifier: +${liveMod}` : choice.reward;
            btn.textContent = liveMod !== null
              ? choice.label.replace(/\[([^\]]+)\]/, `[$1 · +${liveMod}]`)
              : choice.label;
            btn.addEventListener('click', () => {
              const result = chronicle.resolveQuest(q.id, choice.id);
              if (result.ok) {
                const rollTxt = result.roll ? ` [${result.roll.summary}]` : '';
                showNotice(`${q.title} resolved!${rollTxt} (${choice.reward})`);
                onQuestResolved?.(result);
                if (result.cinematic) {
                  close();
                  onPlayCinematic?.(result.cinematic, { toRealmId: q.toRealm ?? q.realm });
                } else {
                  renderDrawer();
                }
              }
            });
            controls.append(btn);
          }
        } else {
          const hint = document.createElement('small');
          hint.className = 'atlas-quest-lock';
          hint.textContent = canFinish.reason;
          controls.append(hint);
        }
      }
      li.append(controls);
      ul.append(li);
    }
    return ul;
  }

  function renderQuestsTab(snap) {
    const frag = document.createDocumentFragment();
    const filterBar = document.createElement('div');
    filterBar.className = 'atlas-filters';
    const filters = [
      ['all', `All (${SIX_REALMS_QUESTS.length})`],
      ['bridging', 'Bridging (6)'],
      ['active', 'Active'],
      ['completed', `Done (${snap.completedQuests})`],
    ];
    for (const [id, label] of filters) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(questFilter === id));
      b.addEventListener('click', () => {
        questFilter = id;
        renderDrawer();
      });
      filterBar.append(b);
    }
    frag.append(filterBar);

    const realmBar = document.createElement('div');
    realmBar.className = 'atlas-filters atlas-realm-filters';
    const realmFilters = [
      ['all', 'All 6 Shores'],
      ...REALMS.map((r) => [r.id, `${r.act} · ${r.name.replace('The Mainland · ', '').replace('The ', '')}`]),
    ];
    for (const [id, label] of realmFilters) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(questRealmFilter === id));
      b.addEventListener('click', () => {
        questRealmFilter = id;
        renderDrawer();
      });
      realmBar.append(b);
    }
    frag.append(realmBar);

    const filtered = SIX_REALMS_QUESTS.filter((q) => {
      const st = snap.quests[q.id];
      if (questFilter === 'bridging' && q.kind !== 'bridging') return false;
      if (questFilter === 'active' && st !== 'active') return false;
      if (questFilter === 'completed' && st !== 'completed') return false;
      if (questRealmFilter !== 'all' && q.realm !== questRealmFilter && q.toRealm !== questRealmFilter) return false;
      return true;
    });
    const card = document.createElement('div');
    card.className = 'atlas-card';
    card.append(buildQuestList(filtered, snap));
    frag.append(card);
    panelEl.replaceChildren(frag);
  }

  function renderCinematicsTab(snap) {
    const frag = document.createDocumentFragment();
    const card = document.createElement('div');
    card.className = 'atlas-card';
    card.innerHTML = `
      <h4>Six-Realms Widescreen Cinematics (${CINEMATIC_CATALOG.length})</h4>
      <p class="atlas-summary">Replay the overarching story prologue, continent arrival chapters, act finales, and sea/sky crossing sequences.</p>
    `;
    const list = document.createElement('ul');
    list.className = 'atlas-cinematic-list';
    for (const item of CINEMATIC_CATALOG) {
      const li = document.createElement('li');
      li.innerHTML = `
        <div>
          <span class="atlas-quest-tag">${item.category}</span>
          <strong>${item.title}</strong>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'atlas-btn-secondary';
      btn.textContent = 'Play';
      btn.addEventListener('click', () => {
        close();
        onPlayCinematic?.(item.id, {
          fromRealmId: snap.currentRealmId,
          toRealmId: selectedRealmId,
        });
      });
      li.append(btn);
      list.append(li);
    }
    card.append(list);
    frag.append(card);
    panelEl.replaceChildren(frag);
  }

  function renderDrawer() {
    const snap = chronicle.snapshot();
    locPill.textContent = `${snap.currentRealm.name} · Lv ${snap.level} (${snap.learningPoints} LP) · ${snap.completedQuests}/${snap.totalQuests} Quests`;
    if (activeTab === 'continent') renderContinentTab(snap);
    else if (activeTab === 'character') renderCharacterTab(snap);
    else if (activeTab === 'transit') renderTransitTab(snap);
    else if (activeTab === 'quests') renderQuestsTab(snap);
    else renderCinematicsTab(snap);
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round((rect.width || 640) * dpr));
    const h = Math.max(240, Math.round((rect.height || 440) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w: canvas.width / dpr, h: canvas.height / dpr, dpr };
  }

  function drawMap() {
    if (!open || !ctx) return;
    const { w, h, dpr } = resizeCanvas();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
    bg.addColorStop(0, '#1e3942');
    bg.addColorStop(0.65, '#172c35');
    bg.addColorStop(1, '#0f1e25');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(218, 193, 136, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 1; gx < 8; gx++) {
      ctx.beginPath();
      ctx.moveTo((w * gx) / 8, 0);
      ctx.lineTo((w * gx) / 8, h);
      ctx.stroke();
    }
    for (let gy = 1; gy < 6; gy++) {
      ctx.beginPath();
      ctx.moveTo(0, (h * gy) / 6);
      ctx.lineTo(w, (h * gy) / 6);
      ctx.stroke();
    }

    const snap = chronicle.snapshot();
    snap._selectedTownId = selectedTownId;
    if (zoomedRealm) {
      const realm = REALM_BY_ID.get(selectedRealmId) ?? snap.currentRealm;
      regionalTownHits = drawRegionalSubMap(ctx, w, h, realm, snap, transit.scheduleForRealm(realm.id));
      drawCompassRose(ctx, w, h);
      return;
    }
    regionalTownHits = [];

    drawTransitLanes(ctx, w, h, hoveredVesselId);

    for (const realm of REALMS) {
      drawContinent(
        ctx,
        w,
        h,
        realm,
        realm.id === selectedRealmId,
        realm.id === snap.currentRealmId,
        Boolean(snap.continentStandings[realm.id]?.kindled),
      );
    }

    // Draw clickable Gothic 3–style Town Shields across all 6 continents
    for (const town of SIX_REALMS_TOWNS) {
      drawTownShield(
        ctx,
        town.u * w,
        town.v * h,
        town,
        town.id === selectedTownId,
        town.id === snap.currentTownId,
        false,
      );
    }

    drawTrackedQuestRoute(ctx, w, h, snap);

    const pulse = reducedQuery.matches ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() * 0.005);
    for (const vessel of transit.vessels()) {
      const boardable = vessel.docked && vessel.atRealm === snap.currentRealmId;
      drawVesselIcon(ctx, w, h, vessel, boardable, pulse);
    }

    drawCompassRose(ctx, w, h);
  }

  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (zoomedRealm) {
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      for (const entry of regionalTownHits) {
        if (Math.hypot(px - entry.x, py - entry.y) < 18) {
          return { kind: 'town', town: entry.town };
        }
      }
      return null;
    }
    const u = (clientX - rect.left) / rect.width;
    const v = (clientY - rect.top) / rect.height;

    for (const vessel of transit.vessels()) {
      if (Math.hypot(u - vessel.u, v - vessel.v) < 0.036) {
        return { kind: 'vessel', vessel };
      }
    }
    for (const town of SIX_REALMS_TOWNS) {
      if (Math.hypot(u - town.u, v - town.v) < 0.024) {
        return { kind: 'town', town };
      }
    }
    for (const realm of REALMS) {
      if (Math.hypot(u - realm.atlasPos.u, v - realm.atlasPos.v) < 0.115) {
        return { kind: 'realm', realm };
      }
    }
    return null;
  }

  canvas.addEventListener('pointermove', (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (!hit) {
      hoveredVesselId = null;
      canvas.style.cursor = 'default';
      tooltipEl.hidden = true;
      return;
    }
    canvas.style.cursor = 'pointer';
    const rect = canvas.getBoundingClientRect();
    tooltipEl.hidden = false;
    tooltipEl.style.left = `${Math.min(rect.width - 230, Math.max(10, e.clientX - rect.left + 12))}px`;
    tooltipEl.style.top = `${Math.min(rect.height - 78, Math.max(10, e.clientY - rect.top - 12))}px`;
    if (hit.kind === 'vessel') {
      hoveredVesselId = hit.vessel.id;
      tooltipEl.innerHTML = `<strong>${hit.vessel.name}</strong><span>${hit.vessel.statusText}</span>`;
    } else if (hit.kind === 'town') {
      hoveredVesselId = null;
      const realm = REALM_BY_ID.get(hit.town.realmId);
      tooltipEl.innerHTML = `
        <strong>${hit.town.name}</strong>
        <span class="atlas-tip-game">${realm?.gameTitle ?? ''} · ${realm?.name.replace('The Mainland · ', '') ?? ''}</span>
        <span>${hit.town.kind} · ${hit.town.population} · Click to inspect &amp; teleport</span>
      `;
    } else {
      hoveredVesselId = null;
      const st = chronicle.continentStanding(hit.realm.id);
      const tCount = townsForRealm(hit.realm.id).length;
      tooltipEl.innerHTML = `
        <strong>${hit.realm.name}</strong>
        <span class="atlas-tip-game">Game: ${hit.realm.gameTitle} · ${hit.realm.act}</span>
        <span>${hit.realm.scale?.scaleLabel ?? ''} · ${tCount} towns · ${st.score}% standing</span>
      `;
    }
  });

  canvas.addEventListener('pointerleave', () => {
    hoveredVesselId = null;
    tooltipEl.hidden = true;
  });

  canvas.addEventListener('click', (e) => {
    const hit = hitTest(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.kind === 'vessel') {
      const snap = chronicle.snapshot();
      if (hit.vessel.docked && hit.vessel.atRealm === snap.currentRealmId) {
        attemptBoard(hit.vessel.id);
      } else {
        setTab('transit');
        showNotice(`${hit.vessel.name}: ${hit.vessel.statusText}`);
      }
      return;
    }
    if (hit.kind === 'town') {
      selectedRealmId = hit.town.realmId;
      selectedTownId = hit.town.id;
      syncZoomButton();
      setTab('continent');
      drawMap();
      return;
    }
    selectedRealmId = hit.realm.id;
    selectedTownId = townsForRealm(hit.realm.id)[0]?.id ?? null;
    syncZoomButton();
    setTab('continent');
    drawMap();
  });

  canvas.addEventListener('dblclick', (e) => {
    if (zoomedRealm) {
      zoomedRealm = false;
      syncZoomButton();
      drawMap();
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit?.kind === 'realm') {
      selectedRealmId = hit.realm.id;
      zoomedRealm = true;
      tooltipEl.hidden = true;
      syncZoomButton();
      setTab('continent');
      drawMap();
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    if (zoomedRealm) {
      e.preventDefault();
      zoomedRealm = false;
      syncZoomButton();
      drawMap();
    }
  });

  function updateLiveTransitRows() {
    const snap = chronicle.snapshot();
    if (activeTab === 'continent') {
      const realm = REALM_BY_ID.get(selectedRealmId) ?? snap.currentRealm;
      const isHere = snap.currentRealmId === realm.id;
      const byId = new Map(transit.scheduleForRealm(realm.id).map((v) => [v.id, v]));
      for (const li of panelEl.querySelectorAll('li[data-vessel-id]')) {
        const v = byId.get(li.dataset.vesselId);
        if (!v) continue;
        const boardable = isHere && v.canBoardNow;
        li.dataset.boardable = String(boardable);
        const eta = li.querySelector('.atlas-vessel-eta');
        if (eta) {
          eta.textContent = v.canBoardNow
            ? `Boarding now · Departs in ${Math.ceil(v.secondsUntilDeparture)}s`
            : `Arrives in ${Math.ceil(v.waitSeconds)}s`;
        }
        const btn = li.querySelector('button[data-vessel-action]');
        if (btn && isHere) {
          btn.className = boardable ? 'atlas-btn-primary' : 'atlas-btn-secondary';
          btn.textContent = boardable
            ? `Board → ${v.destinationName.replace('The Mainland · ', '')}`
            : 'Wait & Board';
        }
      }
    } else if (activeTab === 'transit') {
      const byId = new Map(transit.vessels().map((v) => [v.id, v]));
      for (const li of panelEl.querySelectorAll('li[data-vessel-id]')) {
        const v = byId.get(li.dataset.vesselId);
        if (!v) continue;
        const boardable = v.docked && v.atRealm === snap.currentRealmId;
        const servesCurrent = TRANSIT_ROUTES.find((r) => r.id === v.id)?.stops.includes(snap.currentRealmId);
        li.dataset.boardable = String(boardable);
        const eta = li.querySelector('.atlas-vessel-eta');
        if (eta) eta.textContent = v.statusText;
        const btn = li.querySelector('button[data-vessel-action]');
        if (btn) {
          if (boardable) {
            btn.className = 'atlas-btn-primary';
            btn.textContent = `Board → ${REALM_BY_ID.get(v.nextRealm)?.name.replace('The Mainland · ', '')}`;
          } else if (servesCurrent) {
            btn.className = 'atlas-btn-secondary';
            btn.textContent = 'Wait at Pier';
          } else {
            btn.className = 'atlas-btn-ghost';
            btn.textContent = 'Inspect Port';
          }
        }
      }
    }
  }

  return {
    get active() {
      return open;
    },
    open(initialTab = 'continent', focusRealmId = null, { parley = false } = {}) {
      open = true;
      envoyParley = parley;
      zoomedRealm = false;
      modal.hidden = false;
      selectedRealmId = focusRealmId ?? chronicle.currentRealm.id;
      syncZoomButton();
      activeTab = initialTab;
      for (const btn of tabBtns) {
        btn.setAttribute('aria-selected', String(btn.dataset.tab === activeTab));
      }
      renderDrawer();
      drawMap();
      closeBtn.focus({ preventScroll: true });
    },
    close,
    toggle() {
      if (open) close();
      else this.open();
    },
    update(now) {
      if (!open) return;
      drawMap();
      if (now - lastListRefresh > 950 && (activeTab === 'transit' || activeTab === 'continent')) {
        lastListRefresh = now;
        updateLiveTransitRows();
      }
    },
  };
}
