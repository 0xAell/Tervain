import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REALMS,
  REALM_BY_ID,
  SIX_REALMS_QUESTS,
  SIX_REALMS_SAVE_KEY,
  SixRealmsChronicle,
} from '../src/six-realms.js';
import {
  TRANSIT_ROUTES,
  WorldTransit,
  evaluateVessel,
  routePeriod,
  secondsUntilVesselAtRealm,
} from '../src/world-transit.js';
import { CINEMATIC_CATALOG, buildCinematicScript } from '../src/cinematics.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('SixRealms defines 6 interconnected continents, 18 factions, and 24 quests (including 6 bridging quests)', () => {
  assert.equal(REALMS.length, 6);
  const factionIds = new Set();
  for (const realm of REALMS) {
    assert.equal(realm.factions.length, 3, `${realm.id} should have 3 factions`);
    assert.ok(realm.polygon.length >= 6, `${realm.id} should have a sculpted coastline polygon`);
    assert.ok(realm.atmosphere && typeof realm.atmosphere.sky === 'string');
    assert.ok(realm.atlasPos.u > 0 && realm.atlasPos.u < 1);
    assert.ok(realm.atlasPos.v > 0 && realm.atlasPos.v < 1);
    for (const f of realm.factions) factionIds.add(f.id);
  }
  assert.equal(factionIds.size, 18);
  assert.equal(SIX_REALMS_QUESTS.length, 24);
  const bridging = SIX_REALMS_QUESTS.filter((q) => q.kind === 'bridging');
  assert.equal(bridging.length, 6);
  for (const q of bridging) {
    assert.ok(REALM_BY_ID.has(q.realm));
    assert.ok(REALM_BY_ID.has(q.toRealm));
  }
});

test('SixRealmsChronicle starts on Mainland, persists voyages & faction choices, and enforces bridging prerequisites', () => {
  const storage = memoryStorage();
  const chronicle = new SixRealmsChronicle({ storage });
  assert.equal(chronicle.currentRealm.id, 'mainland');
  assert.equal(chronicle.currentRealm.atmosphere.blend, 0);

  // Grand Finale requires visiting >=3 continents or completing >=2 bridging quests
  const earlyFinale = chronicle.canCompleteQuest('bridge-six-realms-concord');
  assert.equal(earlyFinale.ok, false);

  // Resolve a Mainland quest & verify faction standing increase + persistence
  const beforeAccord = chronicle.snapshot().standing['westbank-accord'];
  const mlRes = chronicle.resolveQuest('ml-westbank-crossing', 'free-accord');
  assert.equal(mlRes.ok, true);
  assert.ok(chronicle.snapshot().standing['westbank-accord'] > beforeAccord);

  // Resolve Bridge III (Mainland -> Caldera Isle) while on Mainland
  const bridge3 = chronicle.resolveQuest('bridge-silent-echo', 'present-bell-echo');
  assert.equal(bridge3.ok, true);

  // Arrive at Caldera Isle & Rift Isles via vessels
  chronicle.arriveAtRealm('caldera-isle', 'saltwind-caravel');
  chronicle.arriveAtRealm('rift-isles', 'cloudspire-barge');
  assert.equal(chronicle.snapshot().visitedRealms.length, 3);
  assert.equal(chronicle.snapshot().voyages, 2);

  // Grand Finale is now unlockable at Rift Isles and triggers six-realms-finale cinematic
  assert.equal(chronicle.canCompleteQuest('bridge-six-realms-concord').ok, true);
  const finale = chronicle.resolveQuest('bridge-six-realms-concord', 'seal-concord');
  assert.equal(finale.ok, true);
  assert.equal(finale.cinematic, 'six-realms-finale');

  // Reload from storage and verify every piece persisted cleanly
  assert.ok(storage.getItem(SIX_REALMS_SAVE_KEY));
  const reloaded = new SixRealmsChronicle({ storage });
  assert.equal(reloaded.currentRealm.id, 'rift-isles');
  assert.equal(reloaded.snapshot().voyages, 2);
  assert.equal(reloaded.snapshot().quests['bridge-six-realms-concord'], 'completed');
});

test('WorldTransit runs 5 continuous WoW-style Sea-Galleon & Sky-Barge schedules connecting all 6 continents', () => {
  assert.equal(TRANSIT_ROUTES.length, 5);
  const ships = TRANSIT_ROUTES.filter((r) => r.kind === 'ship');
  const airships = TRANSIT_ROUTES.filter((r) => r.kind === 'airship');
  assert.equal(ships.length, 3);
  assert.equal(airships.length, 2);

  // Every single continent must be reachable by the scheduled fleet
  const served = new Set(TRANSIT_ROUTES.flatMap((r) => r.stops));
  for (const realm of REALMS) {
    assert.ok(served.has(realm.id), `${realm.id} must be served by at least one vessel`);
  }

  // Sweep a full period of every vessel to verify deterministic finite coordinates & docking/transit phases
  for (const route of TRANSIT_ROUTES) {
    const period = routePeriod(route);
    let sawDocked = false;
    let sawTransit = false;
    for (let t = 0; t < period; t += 2) {
      const v = evaluateVessel(route, t);
      assert.ok(Number.isFinite(v.u) && v.u >= 0 && v.u <= 1);
      assert.ok(Number.isFinite(v.v) && v.v >= 0 && v.v <= 1);
      assert.ok(Number.isFinite(v.heading));
      if (v.docked) sawDocked = true;
      else sawTransit = true;
    }
    assert.equal(sawDocked, true, `${route.id} must dock`);
    assert.equal(sawTransit, true, `${route.id} must sail/fly between ports`);
  }

  // Strict boarding check: waitForArrival advances clock so the vessel is docked at Mainland, then boards cleanly
  const transit = new WorldTransit(0);
  transit.waitForArrival('mainland', 'cloudspire-barge');
  assert.equal(secondsUntilVesselAtRealm(TRANSIT_ROUTES[3], transit.clock, 'mainland'), 0);
  const boardAir = transit.board('cloudspire-barge', 'mainland');
  assert.equal(boardAir.ok, true);
  assert.equal(boardAir.kind, 'airship');
  assert.equal(boardAir.toRealmId, 'caldera-isle');

  // Cannot board a vessel that is docked at a different continent
  const wrongShore = transit.board('cloudspire-barge', 'rift-isles');
  assert.equal(wrongShore.ok, false);
});

test('Cinematics catalog builds all 12 widescreen scripts including dynamic sea & sky crossings', () => {
  assert.equal(CINEMATIC_CATALOG.length, 12);
  for (const item of CINEMATIC_CATALOG) {
    const script = buildCinematicScript(item.id, {
      vesselName: 'Cloudspire',
      fromRealmId: 'mainland',
      toRealmId: 'caldera-isle',
    });
    assert.ok(script.title.length > 0);
    assert.ok(script.locationCard.length > 0);
    assert.ok(script.beats.length >= 1);
    for (const beat of script.beats) {
      assert.ok(beat.text.length > 10);
      assert.ok(beat.duration > 1);
    }
  }
});

test('Seven-chronicles empirical study archive exists and is sanitized of private host paths', () => {
  const studyDir = path.join(repoRoot, 'docs', 'art', 'studies', 'seven-chronicles-2026-12-13');
  const readme = fs.readFileSync(path.join(studyDir, 'README.md'), 'utf8');
  const macro = JSON.parse(fs.readFileSync(path.join(studyDir, 'macro-summary-7-games.json'), 'utf8'));
  const bursts = JSON.parse(fs.readFileSync(path.join(studyDir, 'bursts-288-frames.json'), 'utf8'));

  assert.equal(Object.keys(macro).length, 11);
  assert.equal(bursts.length, 12);
  assert.match(readme, /THQ Nordic GmbH/);
  assert.match(readme, /CD PROJEKT S\.A\./);
  for (const content of [readme, JSON.stringify(macro), JSON.stringify(bursts)]) {
    assert.doesNotMatch(content, /\/Users\//);
    assert.doesNotMatch(content, /\/tmp\//);
  }
});
