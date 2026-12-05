import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// @ts-expect-error Tool modules run directly in Node.
import { buildKit, CATALOGUE, KIT_DIR } from '../../tools/vale-kit/build.mjs';
// @ts-expect-error Tool modules run directly in Node.
import { HEX, UNIT, hexCentre } from '../../tools/vale-kit/kit.mjs';
// @ts-expect-error Tool modules run directly in Node.
import { MATERIALS } from '../../tools/vale-kit/palette.mjs';

// The Vale 3D kit (docs/art/vale-3d-kit.md): its files are exactly what tools/vale-kit/build.mjs writes, every model is
// one node and one mesh in the shared palette, stands on the ground at its origin, and fits the grid it is laid out on.

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
type Built = { file: string; data: Buffer };
type Entry = { id: string; category: string; triangles: number; materials: string[]; bounds: { min: number[]; max: number[] }; footprint: { q: number; r: number; type: string }[] | null; waterline?: boolean; hover?: boolean };

const files: Built[] = buildKit();
const catalogue = JSON.parse(files.find((f) => f.file.endsWith('kit.json'))!.data.toString()) as { models: Entry[]; grid: { tileOuterRadius: number } };

function gltf(data: Buffer) {
  expect(data.readUInt32LE(0)).toBe(0x46546c67);
  expect(data.readUInt32LE(8)).toBe(data.length);
  const length = data.readUInt32LE(12);
  return JSON.parse(data.subarray(20, 20 + length).toString());
}

/** Triangles each budget allows, by category: enough for chunky cel-shaded forms, small enough to place by the hundred. */
const BUDGET: Record<string, number> = { nature: 4000, stations: 2500, village: 6000, grotto: 4000, tools: 600 };

describe('the Vale 3D kit', () => {
  it('is what the generator writes', () => {
    const stale = files.filter(({ file, data }) => !existsSync(join(root, file)) || !readFileSync(join(root, file)).equals(data)).map((f) => f.file);
    expect(stale, 'run node tools/vale-kit/build.mjs').toEqual([]);
    expect(files.length).toBe(CATALOGUE.length + 1);
  });

  it('lays out on the small hex tile of the BitCraft open-source code, in metres', () => {
    // HexMetrics.cs: OuterRadius = 10 / 3 world units; Player.prefab: an 8-unit capsule, here a 1.8 m person.
    expect(UNIT * 8).toBeCloseTo(1.8, 6);
    expect(HEX.outer).toBeCloseTo(0.75, 6);
    expect(HEX.inner).toBeCloseTo(0.75 * Math.sqrt(3) / 2, 5);
    expect(catalogue.grid.tileOuterRadius).toBeCloseTo(0.75, 4);
    // Pointy-top axial tiles: neighbours are one inner diameter apart.
    const [x, z] = hexCentre(1, 0), [x2, z2] = hexCentre(0, 1);
    expect(Math.hypot(x, z)).toBeCloseTo(2 * HEX.inner, 6);
    expect(Math.hypot(x2, z2)).toBeCloseTo(2 * HEX.inner, 6);
  });

  it('gives every model one node and one mesh, a primitive per palette material', () => {
    for (const entry of catalogue.models) {
      const json = gltf(files.find((f) => f.file === `${KIT_DIR}/${entry.category}/${entry.id}.glb`)!.data);
      expect(json.nodes, entry.id).toHaveLength(1);
      expect(json.meshes, entry.id).toHaveLength(1);
      expect(json.nodes[0].name).toBe(entry.id);
      expect(json.meshes[0].primitives.map((p: { material: number }) => p.material)).toEqual(entry.materials.map((_, i) => i));
      expect(json.materials.map((m: { name: string }) => m.name)).toEqual(entry.materials.map((m) => `Vale_${m}`));
      for (const name of entry.materials) expect(MATERIALS[name], `${entry.id}: ${name}`).toBeDefined();
      for (const m of json.materials) expect(m.extras.cel.lit).toMatch(/^#[0-9a-f]{6}$/);
      expect(json.nodes[0].extras.category).toBe(entry.category);
    }
  });

  it('keeps each model within its triangle budget', () => {
    for (const entry of catalogue.models) expect(entry.triangles, entry.id).toBeLessThanOrEqual(BUDGET[entry.category]!);
  });

  it('stands models on the ground or the water line at their origin, and tools at their grip', () => {
    for (const entry of catalogue.models) {
      const { min, max } = entry.bounds;
      if (entry.category === 'tools') {
        expect(min[1], entry.id).toBeLessThan(0);
        expect(max[1], entry.id).toBeGreaterThan(0);
        continue;
      }
      // Nothing floats, and nothing is sunk more than a rock's buried foot; what swims or floats has its origin on the
      // water and may reach below it.
      if (entry.hover) expect(min[1], entry.id).toBeGreaterThanOrEqual(0);
      else expect(min[1], entry.id).toBeLessThanOrEqual(0.02);
      expect(min[1], entry.id).toBeGreaterThan(entry.waterline ? -1.5 : -0.4);
      expect(entry.footprint, entry.id).not.toBeNull();
    }
  });

  it('gives every placed model a footprint that is the same when mirrored in x', () => {
    for (const entry of catalogue.models.filter((m) => m.footprint)) {
      const tiles = new Set(entry.footprint!.map((t) => `${t.q},${t.r},${t.type}`));
      for (const t of entry.footprint!) expect(tiles.has(`${-t.q - t.r},${t.r},${t.type}`), `${entry.id} at ${t.q},${t.r}`).toBe(true);
    }
  });
});
