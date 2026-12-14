/**
 * Continuous Real-Time Scheduled Ship & Sky-Barge Transit System for Tervain 0.0.1190.
 * Modeled on World of Warcraft's deterministic looping maritime galleons & airship lines:
 * every vessel continuously docks, opens boarding with a live countdown, departs, sails/flies
 * along curved quadratic sea-lanes or sky-corridors, and arrives on schedule.
 */

import { REALM_BY_ID } from './six-realms.js';

export const TRANSIT_ROUTES = [
  {
    id: 'hms-bellwether',
    name: 'HMS Bellwether',
    kind: 'ship',
    className: 'Northern Caravel',
    stops: ['mainland', 'khorin-reach', 'ward-basin'],
    dockSeconds: 18,
    legSeconds: 20,
    phaseOffset: 2,
    curveBend: 0.06,
    color: '#e6c278',
    summary: 'Refitted three-masted caravel linking Westbank Wharf, Khorin Old Harbor, and Storm-Cove.',
  },
  {
    id: 'saltwind-caravel',
    name: 'Saltwind Caravel',
    kind: 'ship',
    className: 'Southern Trade Galleon',
    stops: ['mainland', 'caldera-isle', 'pale-archipelago'],
    dockSeconds: 18,
    legSeconds: 22,
    phaseOffset: 24,
    curveBend: -0.075,
    color: '#d9a462',
    summary: 'Deep-keel spice and basalt hauler running between Mainland, Caldera Harbor, and Salt-Cove.',
  },
  {
    id: 'corsair-brig',
    name: 'Black-Tide Brigantine',
    kind: 'ship',
    className: 'Outer-Sea Brig',
    stops: ['pale-archipelago', 'rift-isles', 'khorin-reach'],
    dockSeconds: 16,
    legSeconds: 20,
    phaseOffset: 11,
    curveBend: 0.08,
    color: '#72c9c2',
    summary: 'Swift Free-Captain vessel threading the eastern reefs from Salt-Cove through Fog-Pier to Khorin.',
  },
  {
    id: 'cloudspire-barge',
    name: 'Cloudspire',
    kind: 'airship',
    className: 'Wind Sky-Barge',
    stops: ['mainland', 'caldera-isle', 'rift-isles'],
    dockSeconds: 16,
    legSeconds: 18,
    phaseOffset: 4,
    curveBend: -0.055,
    color: '#93d4f0',
    summary: 'High-altitude linen-and-brass wind-airship crossing above storm walls from Rimeward Sky-Tower to Caldera Peak and the Astral Spire.',
  },
  {
    id: 'gilded-zephyr',
    name: 'Gilded Zephyr',
    kind: 'airship',
    className: 'High-Wind Dirigible',
    stops: ['mainland', 'khorin-reach', 'ward-basin'],
    dockSeconds: 16,
    legSeconds: 19,
    phaseOffset: 38,
    curveBend: -0.065,
    color: '#c6aff5',
    summary: 'Courier dirigible riding northern jet-streams between Saltward Mast, Khorin Citadel, and Ward-Basin Rim-Mast.',
  },
];

export const ROUTE_BY_ID = new Map(TRANSIT_ROUTES.map((r) => [r.id, r]));

function quadBezierPoint(p0, cp, p1, t) {
  const inv = 1 - t;
  return {
    u: inv * inv * p0.u + 2 * inv * t * cp.u + t * t * p1.u,
    v: inv * inv * p0.v + 2 * inv * t * cp.v + t * t * p1.v,
  };
}

function quadBezierTangent(p0, cp, p1, t) {
  const du = 2 * (1 - t) * (cp.u - p0.u) + 2 * t * (p1.u - cp.u);
  const dv = 2 * (1 - t) * (cp.v - p0.v) + 2 * t * (p1.v - cp.v);
  return Math.atan2(dv, du);
}

export function routeLegControlPoint(fromRealmId, toRealmId, bend = 0.06) {
  const a = REALM_BY_ID.get(fromRealmId)?.atlasPos ?? { u: 0.5, v: 0.5 };
  const b = REALM_BY_ID.get(toRealmId)?.atlasPos ?? { u: 0.5, v: 0.5 };
  const mx = (a.u + b.u) * 0.5;
  const my = (a.v + b.v) * 0.5;
  const dx = b.u - a.u;
  const dy = b.v - a.v;
  const len = Math.hypot(dx, dy) || 1;
  return {
    a,
    b,
    cp: {
      u: mx - (dy / len) * bend,
      v: my + (dx / len) * bend,
    },
  };
}

export function routePeriod(route) {
  return route.stops.length * (route.dockSeconds + route.legSeconds);
}

/**
 * Deterministically evaluates one vessel's live position, phase, boarding status,
 * heading, and countdown timers at any continuous world clock `clockSeconds`.
 */
export function evaluateVessel(route, clockSeconds) {
  const segLen = route.dockSeconds + route.legSeconds;
  const period = segLen * route.stops.length;
  const wrapped = (((clockSeconds + route.phaseOffset) % period) + period) % period;
  const stopIdx = Math.floor(wrapped / segLen);
  const segTime = wrapped - stopIdx * segLen;

  const fromRealmId = route.stops[stopIdx];
  const toRealmId = route.stops[(stopIdx + 1) % route.stops.length];
  const fromRealm = REALM_BY_ID.get(fromRealmId);
  const toRealm = REALM_BY_ID.get(toRealmId);
  const { a, b, cp } = routeLegControlPoint(fromRealmId, toRealmId, route.curveBend);

  if (segTime < route.dockSeconds) {
    const remaining = route.dockSeconds - segTime;
    const phase = remaining <= 3 ? 'departing' : 'boarding';
    const heading = quadBezierTangent(a, cp, b, 0.02);
    // Offset slightly beside the continent pin so docked ships & sky-barges don't overlap each other
    const offset = route.kind === 'airship' ? { du: 0.018, dv: -0.022 } : { du: -0.018, dv: 0.02 };
    return {
      id: route.id,
      name: route.name,
      kind: route.kind,
      className: route.className,
      color: route.color,
      phase,
      docked: true,
      atRealm: fromRealmId,
      fromRealm: fromRealmId,
      toRealm: toRealmId,
      nextRealm: toRealmId,
      portLabel: route.kind === 'airship' ? fromRealm.skyPortName : fromRealm.portName,
      nextPortLabel: route.kind === 'airship' ? toRealm.skyPortName : toRealm.portName,
      u: a.u + offset.du,
      v: a.v + offset.dv,
      heading,
      progress: segTime / route.dockSeconds,
      secondsUntilDeparture: remaining,
      secondsUntilArrival: remaining + route.legSeconds,
      statusText:
        phase === 'departing'
          ? `Casting off for ${toRealm.name} (${Math.ceil(remaining)}s)`
          : `Boarding at ${fromRealm.name} · Departs in ${Math.ceil(remaining)}s`,
    };
  }

  const legElapsed = segTime - route.dockSeconds;
  const t = Math.max(0, Math.min(1, legElapsed / route.legSeconds));
  // Smooth ease-in-out acceleration leaving dock and decelerating into port
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const pos = quadBezierPoint(a, cp, b, eased);
  const heading = quadBezierTangent(a, cp, b, eased);
  const remaining = route.legSeconds - legElapsed;
  const phase = remaining <= 3 ? 'arriving' : 'in-transit';

  return {
    id: route.id,
    name: route.name,
    kind: route.kind,
    className: route.className,
    color: route.color,
    phase,
    docked: false,
    atRealm: null,
    fromRealm: fromRealmId,
    toRealm: toRealmId,
    nextRealm: toRealmId,
    portLabel: route.kind === 'airship' ? toRealm.skyPortName : toRealm.portName,
    nextPortLabel: route.kind === 'airship' ? toRealm.skyPortName : toRealm.portName,
    u: pos.u,
    v: pos.v,
    heading,
    progress: eased,
    secondsUntilDeparture: remaining + route.dockSeconds,
    secondsUntilArrival: remaining,
    statusText:
      phase === 'arriving'
        ? `Approaching ${toRealm.name} (${Math.ceil(remaining)}s)`
        : `En route ${fromRealm.name} → ${toRealm.name} (${Math.ceil(remaining)}s)`,
  };
}

/**
 * Computes exact seconds until a route next docks at `targetRealmId` (0 if already docked there).
 */
export function secondsUntilVesselAtRealm(route, clockSeconds, targetRealmId) {
  const stopIdx = route.stops.indexOf(targetRealmId);
  if (stopIdx < 0) return Infinity;
  const segLen = route.dockSeconds + route.legSeconds;
  const period = segLen * route.stops.length;
  const wrapped = (((clockSeconds + route.phaseOffset) % period) + period) % period;
  const targetStart = stopIdx * segLen;
  const targetEnd = targetStart + route.dockSeconds;
  if (wrapped >= targetStart && wrapped < targetEnd) return 0;
  return wrapped < targetStart ? targetStart - wrapped : period - wrapped + targetStart;
}

export class WorldTransit {
  constructor(initialClock = 0) {
    this.clock = Number.isFinite(initialClock) ? initialClock : 0;
  }

  tick(dt) {
    if (Number.isFinite(dt) && dt > 0) this.clock += dt;
  }

  vessels() {
    return TRANSIT_ROUTES.map((route) => evaluateVessel(route, this.clock));
  }

  vessel(routeId) {
    const route = ROUTE_BY_ID.get(routeId);
    return route ? evaluateVessel(route, this.clock) : null;
  }

  /**
   * Returns all vessels serving `realmId`, sorted so currently-docked vessels come first.
   */
  scheduleForRealm(realmId) {
    return TRANSIT_ROUTES.filter((r) => r.stops.includes(realmId))
      .map((route) => {
        const live = evaluateVessel(route, this.clock);
        const waitSeconds = secondsUntilVesselAtRealm(route, this.clock, realmId);
        const stopIdx = route.stops.indexOf(realmId);
        const destinationId = route.stops[(stopIdx + 1) % route.stops.length];
        return {
          ...live,
          servesRealm: realmId,
          destinationId,
          destinationName: REALM_BY_ID.get(destinationId)?.name ?? destinationId,
          canBoardNow: live.docked && live.atRealm === realmId,
          waitSeconds,
        };
      })
      .sort((a, b) => a.waitSeconds - b.waitSeconds);
  }

  /**
   * Advances the continuous transit clock cleanly to the arrival of the requested vessel
   * (or the soonest vessel arriving at `realmId`) — equivalent to waiting on the wharf/mooring.
   */
  waitForArrival(realmId, routeId = null) {
    const candidates = routeId
      ? TRANSIT_ROUTES.filter((r) => r.id === routeId && r.stops.includes(realmId))
      : TRANSIT_ROUTES.filter((r) => r.stops.includes(realmId));
    if (!candidates.length) return 0;
    let soonest = Infinity;
    for (const route of candidates) {
      const wait = secondsUntilVesselAtRealm(route, this.clock, realmId);
      if (wait < soonest) soonest = wait;
    }
    if (!Number.isFinite(soonest) || soonest <= 0) return 0;
    const step = soonest + 0.5;
    this.clock += step;
    return step;
  }

  /**
   * Attempts to board `routeId` from `currentRealmId`.
   * Strict WoW-style rule: only boards when the vessel is actually docked at your current continent!
   */
  board(routeId, currentRealmId) {
    const route = ROUTE_BY_ID.get(routeId);
    if (!route) return { ok: false, reason: 'Unknown vessel.' };
    const live = evaluateVessel(route, this.clock);
    if (!live.docked || live.atRealm !== currentRealmId) {
      const wait = Math.ceil(secondsUntilVesselAtRealm(route, this.clock, currentRealmId));
      return {
        ok: false,
        reason: Number.isFinite(wait)
          ? `${route.name} is not at this mooring yet (arrives in ${wait}s).`
          : `${route.name} does not call at this continent.`,
      };
    }
    return {
      ok: true,
      vessel: live,
      fromRealmId: currentRealmId,
      toRealmId: live.nextRealm,
      kind: route.kind,
    };
  }
}
