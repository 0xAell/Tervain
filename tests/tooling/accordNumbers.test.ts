import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8');
const edition = 'v0.0.1191';
const world = JSON.parse(read(`${edition}/src/data/world.json`)) as {
  version: string;
  bounds: [number, number, number, number];
  realms: { id: string }[];
  towns: { id: string }[];
  factions: { id: string }[];
  routes: { id: string; kind: string; vessels: string[] }[];
  npcs: { id: string; trainer?: unknown }[];
};

describe('The Sundered Accord in the portfolio', () => {
  it('uses the package build in the world data', () => {
    expect(world.version).toBe(JSON.parse(read(`${edition}/package.json`)).version);
    expect('v' + world.version).toBe(edition);
  });

  it('counts distinct authored records, with Moot Isle and trainer roles counted separately', () => {
    for (const rows of [world.realms, world.towns, world.routes, world.factions, world.npcs]) {
      expect(new Set(rows.map(row => row.id)).size).toBe(rows.length);
    }
    expect(world.realms.filter(r => r.id === 'moot')).toHaveLength(1);
    const [west, north, east, south] = world.bounds;
    const facts = [
      `${(east - west) / 1000} × ${(south - north) / 1000} km`,
      `${world.realms.filter(r => r.id !== 'moot').length} realms plus Moot Isle`,
      `${world.towns.length} settlements`, `${world.routes.length} routes`, `${world.factions.length} factions`,
      `${world.npcs.length} authored NPCs`, `${world.npcs.filter(n => n.trainer).length} are trainers`,
    ];
    for (const file of ['README.md', 'docs/production/case-study.md']) {
      const page = read(file).replace(/\s+/g, ' ');
      for (const fact of facts) expect(page, `${file} should say "${fact}"`).toContain(fact);
    }
  });

  it('distinguishes lanes from the individual vessels that sail them', () => {
    const page = read('docs/production/case-study.md');
    expect(page).toContain(`${world.routes.filter(r => r.kind === 'sea').length} sea lanes`);
    expect(page).toContain(`${world.routes.filter(r => r.kind === 'sky').length} sky lanes`);
    expect(page).toContain(`${world.routes.flatMap(r => r.vessels).length} vessels`);
  });
});
