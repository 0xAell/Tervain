import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import {
  GOTHIC3_ATTRIBUTES,
  REALMS,
  REALM_BY_ID,
  SIX_REALMS_PERKS,
  SIX_REALMS_QUESTS,
  SIX_REALMS_SAVE_KEY,
  SIX_REALMS_TOWNS,
  TOWN_BY_ID,
  SixRealmsChronicle,
  townsForRealm,
} from '../src/six-realms.js';
import {
  TRANSIT_ROUTES,
  WorldTransit,
  evaluateVessel,
  routePeriod,
  secondsUntilVesselAtRealm,
} from '../src/world-transit.js';
import { CINEMATIC_CATALOG, buildCinematicScript } from '../src/cinematics.js';
import { REALM_STATIONS, WorldVessels } from '../src/world-vessels.js';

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

test('SixRealms defines 6 continents (with sub-zones & 3D envoys), 18 factions, 42 quests (6 per realm + 6 bridging), 6 attributes, and 12 LP perks', () => {
  assert.equal(REALMS.length, 6);
  assert.equal(SIX_REALMS_TOWNS.length, 25);
  assert.equal(GOTHIC3_ATTRIBUTES.length, 6);
  assert.equal(SIX_REALMS_PERKS.length, 12);
  const factionIds = new Set();
  for (const realm of REALMS) {
    assert.ok(realm.gameTitle, `${realm.id} should declare its reference gameTitle`);
    assert.ok(realm.scale?.areaKm2 > 0 && realm.scale?.ueCellSizeM >= 128, `${realm.id} should declare realistic scale & UE5 cell size`);
    assert.ok(townsForRealm(realm.id).length >= 4, `${realm.id} should have at least 4 detailed towns`);
    assert.equal(realm.factions.length, 3, `${realm.id} should have 3 factions`);
    assert.equal(realm.zones.length, 4, `${realm.id} should have 4 sub-zones`);
    assert.ok(realm.envoy?.name && realm.envoy?.greeting, `${realm.id} should have a 3D Shore Envoy`);
    const regional = SIX_REALMS_QUESTS.filter((q) => q.kind === 'regional' && q.realm === realm.id);
    assert.equal(regional.length, 6, `${realm.id} should have 6 regional quests`);
    const perks = SIX_REALMS_PERKS.filter((p) => p.realm === realm.id);
    assert.equal(perks.length, 2, `${realm.id} should have 2 Mastery Perks`);
    for (const f of realm.factions) factionIds.add(f.id);
  }
  assert.equal(factionIds.size, 18);
  assert.equal(SIX_REALMS_QUESTS.length, 42);
  const bridging = SIX_REALMS_QUESTS.filter((q) => q.kind === 'bridging');
  assert.equal(bridging.length, 6);
  for (const q of bridging) {
    assert.ok(REALM_BY_ID.has(q.realm));
    assert.ok(REALM_BY_ID.has(q.toRealm));
  }
});

test('SixRealmsChronicle handles d20 + Gothic 3 attribute checks, LP mastery perks, Concord kindling, and persistence', () => {
  const storage = memoryStorage();
  const chronicle = new SixRealmsChronicle({ storage });
  assert.equal(chronicle.currentRealm.id, 'mainland');
  assert.equal(chronicle.snapshot().learningPoints, 3);
  assert.equal(chronicle.canLearnPerk('wayfarer-stride').ok, true, 'Starter Mainland perk is immediately learnable on a fresh journey');

  // Resolve a Mainland quest with a d20 Command check
  const checkRes = chronicle.resolveQuest('ml-westbank-crossing', 'clan-parley', { fixedD20: 15 });
  assert.equal(checkRes.ok, true);
  assert.equal(checkRes.roll.success, true);
  assert.match(checkRes.roll.summary, /d20 \(15\)/);
  assert.equal(chronicle.snapshot().learningPoints, 5);

  // Learn Mainland Mastery Perk using LP and train Ancient Knowledge directly with LP
  const beforeHunting = chronicle.attributes().hunting;
  const perkRes = chronicle.learnPerk('wayfarer-stride');
  assert.equal(perkRes.ok, true);
  assert.equal(chronicle.attributes().hunting, beforeHunting + 2);

  const beforeLore = chronicle.attributes().ancientKnowledge;
  const trainRes = chronicle.trainAttribute('ancientKnowledge');
  assert.equal(trainRes.ok, true);
  assert.equal(chronicle.attributes().ancientKnowledge, beforeLore + 1);

  // Teleport directly to a Khorin Reach town (Gothic 2) and verify realm + town persistence
  const tp = chronicle.teleportToTown('khorin-harbor');
  assert.equal(tp.ok, true);
  assert.equal(chronicle.currentRealm.id, 'khorin-reach');
  assert.equal(chronicle.currentTown.id, 'khorin-harbor');
  assert.ok(TOWN_BY_ID.get('khorin-harbor')?.ueCoords);

  // Resolve Bridge III, sail to Caldera Isle and Rift Isles, and complete Grand Finale
  chronicle.arriveAtRealm('mainland');
  assert.equal(chronicle.resolveQuest('bridge-silent-echo', 'present-bell-echo').ok, true);
  chronicle.arriveAtRealm('caldera-isle', 'saltwind-caravel');
  chronicle.arriveAtRealm('rift-isles', 'cloudspire-barge');
  assert.equal(chronicle.snapshot().visitedRealms.length, 4);
  assert.ok(chronicle.snapshot().kindledCount >= 1);

  const finale = chronicle.resolveQuest('bridge-six-realms-concord', 'seal-concord');
  assert.equal(finale.ok, true);
  assert.equal(finale.cinematic, 'six-realms-finale');

  // Reload from storage and verify persistence of perks, rolls, voyages, and quests
  assert.ok(storage.getItem(SIX_REALMS_SAVE_KEY));
  const reloaded = new SixRealmsChronicle({ storage });
  assert.equal(reloaded.currentRealm.id, 'rift-isles');
  assert.ok(reloaded.snapshot().perks.includes('wayfarer-stride'));
  assert.equal(reloaded.snapshot().trainedAttributes.ancientKnowledge, 1);
  assert.ok(reloaded.snapshot().rolls['ml-westbank-crossing']?.success);
  assert.equal(reloaded.snapshot().quests['bridge-six-realms-concord'], 'completed');
});

test('WorldTransit runs 5 continuous WoW-style Sea-Galleon & Sky-Barge schedules connecting all 6 continents', () => {
  assert.equal(TRANSIT_ROUTES.length, 5);
  const served = new Set(TRANSIT_ROUTES.flatMap((r) => r.stops));
  for (const realm of REALMS) {
    assert.ok(served.has(realm.id));
  }
  for (const route of TRANSIT_ROUTES) {
    const period = routePeriod(route);
    let sawDocked = false;
    let sawTransit = false;
    for (let t = 0; t < period; t += 2) {
      const v = evaluateVessel(route, t);
      assert.ok(Number.isFinite(v.u) && Number.isFinite(v.v) && Number.isFinite(v.heading));
      if (v.docked) sawDocked = true;
      else sawTransit = true;
    }
    assert.equal(sawDocked, true);
    assert.equal(sawTransit, true);
  }
  const transit = new WorldTransit(0);
  transit.waitForArrival('mainland', 'cloudspire-barge');
  assert.equal(secondsUntilVesselAtRealm(TRANSIT_ROUTES[3], transit.clock, 'mainland'), 0);
  const boardAir = transit.board('cloudspire-barge', 'mainland');
  assert.equal(boardAir.ok, true);
  assert.equal(boardAir.toRealmId, 'caldera-isle');
});

test('WorldVessels batches 3D vessel meshes, builds 3D horizons for all 6 continents, and animates without NaN coordinates', () => {
  assert.ok(REALM_STATIONS['sea-wharf'] && REALM_STATIONS['sky-mast'] && REALM_STATIONS['realm-envoy']);
  const scene = new T.Scene();
  const vessels = new WorldVessels(scene);
  let caravelMeshes = 0;
  vessels.caravel.root.traverse((o) => { if (o.isMesh && o.visible) caravelMeshes++; });
  assert.ok(caravelMeshes <= 10, `Expected visible batched caravel meshes <= 10, got ${caravelMeshes}`);
  const transit = new WorldTransit(4);
  for (const realm of REALMS) {
    vessels.setRealm(realm.id);
    assert.equal(vessels.horizons.horizons.get(realm.id).visible, true);
    vessels.frame(2.5, 0.016, transit, false);
    assert.ok(Number.isFinite(vessels.skyBarge.root.position.x));
    assert.ok(Number.isFinite(vessels.caravel.root.position.z));
  }
});

test('Cinematics catalog builds all 18 widescreen scripts including act finales, bridging chapters, and dynamic voyages', () => {
  assert.equal(CINEMATIC_CATALOG.length, 18);
  for (const item of CINEMATIC_CATALOG) {
    const script = buildCinematicScript(item.id, {
      vesselName: 'Cloudspire',
      fromRealmId: 'mainland',
      toRealmId: 'caldera-isle',
    });
    assert.ok(script.title.length > 0);
    assert.ok(script.locationCard.length > 0);
    assert.ok(script.beats.length >= 1);
  }
});

test('Seven-chronicles empirical study archive includes 180-frame W3 pass and 20 bursts sanitized of private paths', () => {
  const studyDir = path.join(repoRoot, 'docs', 'art', 'studies', 'seven-chronicles-2026-12-13');
  const readme = fs.readFileSync(path.join(studyDir, 'README.md'), 'utf8');
  const macro = JSON.parse(fs.readFileSync(path.join(studyDir, 'macro-summary-7-games.json'), 'utf8'));
  const w3Deep = JSON.parse(fs.readFileSync(path.join(studyDir, 'w3-remastered-180-timeline.json'), 'utf8'));
  const bursts = JSON.parse(fs.readFileSync(path.join(studyDir, 'bursts-480-frames.json'), 'utf8'));

  assert.equal(Object.keys(macro).length, 11);
  assert.equal(w3Deep.length, 180);
  assert.equal(bursts.length, 20);
  assert.match(readme, /THQ Nordic GmbH/);
  assert.match(readme, /CD PROJEKT S\.A\./);
  for (const content of [readme, JSON.stringify(macro), JSON.stringify(w3Deep), JSON.stringify(bursts)]) {
    assert.doesNotMatch(content, /\/Users\//);
    assert.doesNotMatch(content, /\/tmp\//);
  }
});

test('Unreal Engine 5 World Partition blueprint exports all 6 continents, 25 towns, 5 transit routes, and 42 quests cleanly', () => {
  const bpPath = path.join(repoRoot, 'docs', 'world', 'unreal-six-realms-blueprint.json');
  const raw = fs.readFileSync(bpPath, 'utf8');
  const bp = JSON.parse(raw);
  assert.equal(bp.totals.continents, 6);
  assert.equal(bp.totals.towns, 25);
  assert.equal(bp.totals.quests, 42);
  assert.equal(bp.totals.transitRoutes, 5);
  assert.equal(bp.totals.cinematics, 18);
  assert.ok(bp.totals.totalAreaKm2 >= 30);
  assert.doesNotMatch(raw, /\/Users\//);
  assert.doesNotMatch(raw, /\/tmp\//);
});
