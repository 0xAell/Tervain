import { afterEach, expect, it, vi } from 'vitest';
import type { Atlas } from '../../src/isometric/atlas';
import type { Ground } from '../../src/isometric/ground';
import { Meadow } from '../../src/isometric/meadow';
import type { Passage } from '../../src/isometric/stemWake';

afterEach(() => vi.unstubAllGlobals());

it('bends real grain on both sides of a patch seam without extra blits or permanent contact', () => {
  let presses = 0,
    clips = 0,
    depth = 0,
    blits = 0;
  const sides = new Set<number>();
  vi.stubGlobal('document', {
    createElement: () => {
      const id = ++clips;
      const canvas = {
        getContext: () => ({
          canvas,
          clearRect() {},
          translate() {},
          save() {
            depth++;
          },
          restore() {
            depth--;
          },
          transform(_a: number, _b: number, shear: number, height: number) {
            expect(depth).toBe(1);
            expect(Math.abs(shear)).toBeLessThanOrEqual(0.78);
            expect(height).toBeGreaterThanOrEqual(0.52);
            sides.add(id);
            presses++;
          },
        }),
      };
      return canvas;
    },
  });
  const atlas = {
    draw() {
      blits++;
    },
    frameCount: () => 16,
  } as unknown as Atlas;
  const ground = { groundVisible: () => true } as unknown as Ground;
  const ctx = { canvas: { width: 1280, height: 720 }, drawImage() {} } as unknown as CanvasRenderingContext2D;
  const sprite = { key: 'stems', widthScale: 1 };
  const meadow = new Meadow(atlas, { grain: sprite, greens: sprite, meadow: sprite, verge: sprite });
  const bounds = { xmin: -12, xmax: 7, zmin: 59, zmax: 69 };
  function draw(time: number, foot?: Passage) {
    blits = 0;
    presses = 0;
    const patches = meadow.draw(ctx, ground, 980, 180, time, bounds, foot);
    expect(depth).toBe(0);
    return [patches, blits];
  }
  const start = draw(0);
  expect(start[0]).toBeGreaterThanOrEqual(2);
  expect(start[1]).toBeGreaterThan(50);
  let total = 0;
  for (let step = 1; step <= 20; step++) {
    const time = step / 10;
    expect(draw(time, { time, x: -10 + time * 8, z: 64, mounted: true })).toEqual(start);
    total += presses;
  }
  expect(total).toBeGreaterThan(30);
  expect(sides.size).toBeGreaterThanOrEqual(2);
  // Reduced motion disables the passage. Rewinding or resuming the same day
  // must never bring back the contacts from the old trip.
  expect(draw(0)).toEqual(start);
  expect(presses).toBe(0);
  expect(draw(1.9, { time: 1.9, x: 6, z: 64, mounted: false })).toEqual(start);
  expect(presses).toBe(0);
  meadow.reset();
  expect(draw(2.0, { time: 2.0, x: 4.5, z: 64, mounted: true })).toEqual(start);
  expect(presses).toBe(0);
});
