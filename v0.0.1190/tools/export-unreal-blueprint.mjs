#!/usr/bin/env node
/**
 * Exports Tervain's Six-Realms Three.js prototype world data into a clean,
 * machine-readable Unreal Engine 5 World Partition Blueprint JSON
 * (`docs/world/unreal-six-realms-blueprint.json`) for direct UE5 ingestion.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GOTHIC3_ATTRIBUTES,
  REALMS,
  SIX_REALMS_PERKS,
  SIX_REALMS_QUESTS,
  SIX_REALMS_TOWNS,
} from '../src/six-realms.js';
import { TRANSIT_ROUTES } from '../src/world-transit.js';
import { CINEMATIC_CATALOG } from '../src/cinematics.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.resolve(here, '..', '..', 'docs', 'world', 'unreal-six-realms-blueprint.json');

const blueprint = {
  schema: 'tervain.ue5.world-partition.blueprint/v1',
  engineTarget: 'Unreal Engine 5 (World Partition)',
  sourcePrototype: 'v0.0.1190 (Three.js + C# WebAssembly)',
  totals: {
    continents: REALMS.length,
    totalAreaKm2: Number(REALMS.reduce((s, r) => s + (r.scale?.areaKm2 ?? 0), 0).toFixed(1)),
    towns: SIX_REALMS_TOWNS.length,
    factions: REALMS.reduce((s, r) => s + r.factions.length, 0),
    quests: SIX_REALMS_QUESTS.length,
    transitRoutes: TRANSIT_ROUTES.length,
    cinematics: CINEMATIC_CATALOG.length,
  },
  continents: REALMS.map((r) => ({
    id: r.id,
    act: r.act,
    gameTitle: r.gameTitle,
    name: r.name,
    subtitle: r.subtitle,
    climate: r.climate,
    portName: r.portName,
    skyPortName: r.skyPortName,
    scale: r.scale,
    atmosphere: r.atmosphere,
    factions: r.factions,
    envoy: r.envoy,
  })),
  towns: SIX_REALMS_TOWNS.map((t) => ({
    id: t.id,
    realmId: t.realmId,
    name: t.name,
    kind: t.kind,
    factionId: t.factionId,
    population: t.population,
    architecture: t.architecture,
    lore: t.lore,
    notables: t.notables,
    services: t.services,
    questIds: t.questIds,
    ueWorldPartitionTransformM: t.ueCoords,
  })),
  transitRoutes: TRANSIT_ROUTES,
  progression: {
    attributes: GOTHIC3_ATTRIBUTES,
    masteryPerks: SIX_REALMS_PERKS,
  },
  quests: SIX_REALMS_QUESTS,
  cinematics: CINEMATIC_CATALOG,
};

fs.writeFileSync(outPath, `${JSON.stringify(blueprint, null, 2)}\n`, 'utf8');
console.log(
  `Exported UE5 World Partition blueprint: ${blueprint.totals.continents} continents (${blueprint.totals.totalAreaKm2} km²), ${blueprint.totals.towns} towns, ${blueprint.totals.quests} quests -> ${path.relative(path.resolve(here, '..', '..'), outPath)}`,
);
