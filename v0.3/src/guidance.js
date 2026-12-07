import { Vector3 } from 'three';
import './guidance.css';

const hex = Array.from({ length: 6 }, (_, i) => {
  const angle = Math.PI * (0.5 + i / 3);
  return [Math.cos(angle), Math.sin(angle)];
});
const fallbackBounds = [20.2, 13.2];
const roofs = new Set(['cottage', 'reedhouse', 'posthouse']);
const trees = new Set(['oak', 'pine', 'birch']);
const colors = {
  shadow: '#1b3331', lowGrass: '#586a4c', grass: '#62764e', highGrass: '#6d7b53',
  track: '#9e8a61', shore: '#898d65', shallows: '#46786e', channel: '#305d61',
  bridge: '#c2a374', roof: '#745c45', tree: '#475b44', paper: '#e7dcc0',
  objective: '#f4ca74', player: '#d8fff0', route: '#acd8e1', ink: '#1a3131',
};

function tileColor({ kind, y }, built) {
  if (kind === 4 && built) return colors.bridge;
  // Bridge hexes keep their underlying bed until construction finishes.
  if (kind === 3 || kind === 4) {
    if (y < -0.53) return colors.channel;
    if (y < 0) return colors.shallows;
    return kind === 4 && y > 0.16 ? colors.track : colors.shore;
  }
  if (kind === 1) return colors.track;
  if (kind === 2) return y < 0 ? colors.shallows : colors.shore;
  if (y < 0.4) return colors.lowGrass;
  return y > 0.65 ? colors.highGrass : colors.grass;
}

function projectMap(width, height, bounds) {
  const scale = Math.min(width / (2 * bounds[0] + 1), height / (2 * bounds[1] + 1));
  return { scale, at: (x, z) => [width / 2 + x * scale, height / 2 + z * scale] };
}

function drawGround(ctx, size, projection, tiles, scenery, radius, built) {
  const { width, height } = size;
  const { at, scale } = projection;
  ctx.fillStyle = colors.shadow;
  ctx.fillRect(0, 0, width, height);
  const paths = new Map();
  const tileRadius = radius * scale + 0.33;
  const [first, ...corners] = hex;
  for (const tile of tiles) {
    const color = tileColor(tile, built);
    if (!paths.has(color)) paths.set(color, new Path2D());
    const path = paths.get(color);
    const [x, y] = at(tile.x, tile.z);
    path.moveTo(x + first[0] * tileRadius, y + first[1] * tileRadius);
    for (const [dx, dy] of corners) path.lineTo(x + dx * tileRadius, y + dy * tileRadius);
    path.closePath();
  }
  for (const [color, path] of paths) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }
  for (const { slot, x, z, scale: size, yaw } of scenery) {
    const [px, py] = at(x, z);
    if (roofs.has(slot)) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-yaw);
      ctx.fillStyle = colors.roof;
      ctx.strokeStyle = '#a89065';
      ctx.lineWidth = 0.6;
      const width = 3.1 * size * scale;
      const depth = 2.5 * size * scale;
      ctx.fillRect(-width / 2, -depth / 2, width, depth);
      ctx.strokeRect(-width / 2, -depth / 2, width, depth);
      ctx.restore();
    } else if (trees.has(slot)) {
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.7, Math.min(2.1, size * scale * 0.3)), 0, 2 * Math.PI);
      ctx.fillStyle = colors.tree;
      ctx.fill();
    }
  }
  const vignette = ctx.createRadialGradient(width / 2, height / 2, width * 0.22, width / 2, height / 2, width * 0.63);
  vignette.addColorStop(0, 'transparent');
  vignette.addColorStop(1, '#172b27b8');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = colors.paper;
  ctx.font = '600 9px system-ui';
  ctx.textBaseline = 'top';
  ctx.fillText('N', 8, 7);
  ctx.font = '600 8px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Westbank', ...at(-12.8, 8.4));
  ctx.fillText('Rillford', ...at(12.1, -8.9));
  ctx.textAlign = 'left';
}

function drawPin(ctx, x, y, main) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  const size = main ? 6.6 : 3.1;
  ctx.lineWidth = main ? 1.25 : 0.8;
  ctx.strokeStyle = colors.ink;
  ctx.fillStyle = main ? colors.objective : colors.paper;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawTravelRoute(ctx, state, projection, points) {
  if (!points.length) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...projection.at(state.x, state.z));
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(...projection.at(points[i], points[i + 1]));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 3.1;
  ctx.stroke();
  ctx.strokeStyle = colors.route;
  ctx.lineWidth = 1.35;
  ctx.stroke();
  ctx.restore();
}

function drawDestination(ctx, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 5.65, 0, Math.PI * 2);
  ctx.strokeStyle = colors.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = colors.route;
  ctx.lineWidth = 1.35;
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, state, { at }) {
  ctx.save();
  ctx.translate(...at(state.x, state.z));
  // Facing zero points along world +Z, which runs downward on the map.
  ctx.rotate(Math.PI - state.facing);
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.2, 4.4);
  ctx.lineTo(0, 2.8);
  ctx.lineTo(-4.2, 4.4);
  ctx.closePath();
  ctx.lineWidth = 1.45;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = colors.ink;
  ctx.fillStyle = colors.player;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function resolvePoint(view, marker) {
  if (marker?.guard) return view.guard?.position;
  if (marker?.point) return marker.point;
  if (Number.isFinite(marker?.site) && view.siteWorld[marker.site]) return view.siteWorld[marker.site];
  if (Number.isFinite(marker?.x) && Number.isFinite(marker?.z)) return marker;
  return null;
}

function compassPosition(point, camera, viewport, panel, clip, cameraPoint) {
  const { width, height } = viewport;
  // Projection reverses directions for points behind the camera. Restore their actual bearing.
  const depth = cameraPoint.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
  if (Math.abs(depth) < 0.001) return null;
  clip.copy(point).project(camera);
  const sign = depth < 0 ? 1 : -1;
  const dx = sign * clip.x * width / 2, dy = -sign * clip.y * height / 2;
  if (depth < 0 && Math.abs(dx) < width * 0.47 && Math.abs(dy) < height * 0.45) return null;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 1) return null;

  const marginX = Math.min(29, width * 0.09);
  const marginY = Math.min(86, height * 0.22);
  const scale = Math.min((width / 2 - marginX) / Math.abs(dx), (height / 2 - marginY) / Math.abs(dy));
  let x = width / 2 + dx * scale;
  const y = height / 2 + dy * scale;
  const indicatorClearance = 23;
  if (panel && x > panel.left - indicatorClearance && y >= panel.top - indicatorClearance &&
      y <= panel.bottom + indicatorClearance) x = panel.left - indicatorClearance;
  return { x, y, angle: Math.atan2(dy, dx) };
}

function formatClock(hours) {
  if (!Number.isFinite(hours)) return '';
  const totalMinutes = Math.floor((((hours % 24) + 24) % 24) * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  const phase = hh >= 5 && hh < 7 ? 'Dawn'
    : hh >= 7 && hh < 11 ? 'Morning'
    : hh >= 11 && hh < 14 ? 'Midday'
    : hh >= 14 && hh < 17 ? 'Afternoon'
    : hh >= 17 && hh < 20 ? 'Dusk'
    : 'Night';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${phase}`;
}

export function createGuidance(root, { core, view }) {
  const panel = document.createElement('aside');
  panel.id = 'vale-minimap';
  panel.setAttribute('aria-label', 'Navigation map');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'vale-map-toggle';
  toggle.setAttribute('aria-controls', 'vale-map-sheet');
  toggle.append('Map');
  const arrowIcon = document.createElement('span');
  arrowIcon.setAttribute('aria-hidden', 'true');
  toggle.append(arrowIcon);
  const sheet = document.createElement('div');
  sheet.id = 'vale-map-sheet';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Map of Bellwether Vale');
  const clock = document.createElement('div');
  clock.className = 'vale-map-clock';
  clock.setAttribute('aria-hidden', 'true');
  sheet.append(canvas, clock);
  panel.append(toggle, sheet);
  const arrow = document.createElement('div');
  arrow.id = 'vale-route-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.hidden = true;
  root.append(panel, arrow);

  const bounds = core.MapBounds ? Array.from(core.MapBounds()) : fallbackBounds;
  const { terrain, scenery } = view.world;
  const inFrame = ({ x, z }) => Math.abs(x) < bounds[0] + 1.35 && Math.abs(z) < bounds[1] + 1.35;
  const tiles = Array.from(terrain.tiles.values()).filter(inFrame);
  const fixtures = (scenery ?? []).filter(inFrame);
  const paper = document.createElement('canvas');
  const paperCtx = paper.getContext('2d', { alpha: false });
  const mapCtx = canvas.getContext('2d', { alpha: false });
  const point = new Vector3(), clip = new Vector3(), cameraPoint = new Vector3();

  let expanded = true;
  let paneBounds, size, map, paintedBuilt, metric, activeLabelKey, activeRoute, activeClock = '';
  let viewport = { width: innerWidth, height: innerHeight };
  let lastUpdate = -Infinity;

  function setExpanded(next) {
    expanded = next;
    sheet.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', expanded ? 'Hide minimap' : 'Show minimap');
  }

  setExpanded(!matchMedia('(pointer: coarse), (max-width: 620px)').matches);
  toggle.addEventListener('click', () => setExpanded(!expanded));

  const observe = new ResizeObserver((entries) => {
    for (const { target, contentRect: { width, height } } of entries) {
      if (target === root && width && height) viewport = { width, height };
      if (target === panel) paneBounds = width && height ? panel.getBoundingClientRect() : null;
      if (target !== canvas || !width || !height) continue;
      const dpi = Math.min(devicePixelRatio || 1, 2);
      if (size?.width === width && size.height === height && size.dpi === dpi) continue;
      canvas.width = paper.width = Math.round(width * dpi);
      canvas.height = paper.height = Math.round(height * dpi);
      const px = canvas.width / width, py = canvas.height / height;
      mapCtx?.setTransform(px, 0, 0, py, 0, 0);
      paperCtx?.setTransform(px, 0, 0, py, 0, 0);
      size = { width, height, dpi };
      map = projectMap(width, height, bounds);
      paintedBuilt = undefined;
      lastUpdate = -Infinity;
    }
  });
  for (const element of [root, panel, canvas]) observe.observe(element);

  function update(state, { enabled = true, busy = false, objective, landmarks = [], hours } = {}) {
    panel.hidden = !enabled || busy || !mapCtx;
    if (!enabled || busy) {
      arrow.hidden = true;
      lastUpdate = -Infinity;
      return;
    }
    const clockText = formatClock(hours);
    if (clockText !== activeClock) {
      activeClock = clockText;
      clock.textContent = clockText;
      clock.hidden = !clockText;
    }
    const now = performance.now();
    if (now - lastUpdate < 42) return;
    lastUpdate = now;
    const target = objective === undefined && state.objective >= 0
      ? { site: state.objective }
      : objective;
    const guard = target?.site === 4 && state.guardHealth > 0 && !view.guard?.userData.released;
    const position = resolvePoint(view, guard ? { guard: true } : target);
    const { destinationX, destinationZ } = state;
    const enRoute = state.planned > 0 && Number.isFinite(destinationX) && Number.isFinite(destinationZ);

    if (expanded && map && mapCtx && paperCtx) {
      if (state.built !== paintedBuilt) {
        paintedBuilt = state.built;
        drawGround(paperCtx, size, map, tiles, fixtures, terrain.radius, Boolean(state.built));
      }
      mapCtx.drawImage(paper, 0, 0, size.width, size.height);
      const playerPin = map.at(state.x, state.z);
      const objectivePin = position && map.at(position.x, position.z);
      const destinationPin = enRoute && map.at(destinationX, destinationZ);
      const reserved = [playerPin, objectivePin, destinationPin].filter(Boolean);
      const optional = [];
      for (const landmark of landmarks) {
        if (landmark.enabled === false || landmark.site === target?.site) continue;
        const pin = resolvePoint(view, landmark);
        if (!pin) continue;
        const at = map.at(pin.x, pin.z);
        optional.push({ at, distance: Math.hypot(at[0] - playerPin[0], at[1] - playerPin[1]) });
      }
      // A cluster keeps its most useful nearby landmark without crowding the active route.
      optional.sort((a, b) => a.distance - b.distance);
      for (const { at } of optional) {
        if (reserved.some(pin => Math.hypot(at[0] - pin[0], at[1] - pin[1]) < 8)) continue;
        drawPin(mapCtx, ...at, false);
        reserved.push(at);
      }
      if (destinationPin) {
        drawTravelRoute(mapCtx, state, map, core.TravelRoute());
        drawDestination(mapCtx, ...destinationPin);
      }
      if (objectivePin) drawPin(mapCtx, ...objectivePin, true);
      drawPlayer(mapCtx, state, map);
    }

    const labelKey = position ? (target?.label ?? target?.site) : null;
    if (activeLabelKey !== labelKey || activeRoute !== enRoute) {
      activeLabelKey = labelKey;
      activeRoute = enRoute;
      const objectiveName = typeof labelKey === 'number' ? core.SiteName(labelKey) : labelKey;
      const label = ['Map of Bellwether Vale.', objectiveName ? `Current objective: ${objectiveName}.` : '',
        enRoute ? 'Walking route and destination marked.' : ''].filter(Boolean).join(' ');
      canvas.setAttribute('aria-label', label);
    }

    if (!position) {
      arrow.hidden = true;
      return;
    }
    if (!metric || metric.x !== position.x || metric.z !== position.z) {
      metric = { x: position.x, z: position.z, surface: position.y ?? core.Height(position.x, position.z) };
    }
    const lift = guard ? 2.0 : target?.site === 4 ? 3.4 : 1.25;
    point.set(position.x, (position.y ?? metric.surface) + lift, position.z);
    const located = compassPosition(point, view.camera, viewport, paneBounds, clip, cameraPoint);
    arrow.hidden = !located;
    if (located) arrow.style.transform = `translate(${located.x}px, ${located.y}px) translate(-50%, -50%) rotate(${located.angle}rad)`;
  }

  return { update };
}
