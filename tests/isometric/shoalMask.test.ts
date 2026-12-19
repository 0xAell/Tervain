import { describe, expect, it } from 'vitest';
import { submergedRect, lowWaterBounds } from '../../src/isometric/shoalMask';
import { SIZE, POOL, SEA } from '../../src/isometric/groundRaster';

const tile = (x: number, y = 0) => ({
  x,
  y,
  chunk: {
    bank: new Int16Array(SIZE * SIZE).fill(128),
    material: new Uint8Array(SIZE * SIZE).fill(10),
    course: new Uint8Array(SIZE * SIZE).fill(1),
  },
});
const still = lowWaterBounds({ main: 0, spring: 0, village: 0, quarry: 0 });

describe('Trout below the lowest possible water line', () => {
  it('keeps the moving mask for one dry pixel, an absent neighbour or a bank between chunks', () => {
    const a = tile(-10),
      b = tile(SIZE - 10);
    const box = { x: SIZE - 14, y: 4, w: 9, h: 6 };
    expect(submergedRect([a, b], still, box)).toBe(true);
    expect(submergedRect([a], still, box)).toBe(false);
    b.chunk.bank[9 * SIZE + 4] = 0;
    expect(submergedRect([a, b], still, box)).toBe(false);
    b.chunk.bank[9 * SIZE + 4] = 16;
    expect(submergedRect([a, b], still, box)).toBe(false);
    const flood = lowWaterBounds({ main: 1, spring: 0, village: 0, quarry: 0 });
    expect(submergedRect([a, b], flood, box)).toBe(true);
    b.chunk.course[9 * SIZE + 4] = 2;
    expect(submergedRect([a, b], flood, box)).toBe(false);
  });

  it('bounds both the shader and canvas run-up across all four sluice channels, basins and the sea', () => {
    const t = tile(0);
    const rect = { x: 0, y: 0, w: 1, h: 1 };
    const { material, course, bank } = t.chunk;
    for (const stage of [0, 0.07, 0.15, 0.3, 0.4, 0.67, 1]) {
      const bounds = lowWaterBounds({ main: stage, spring: stage, village: stage, quarry: stage });
      for (const index of [0, 1, 2, 3, 4]) {
        course[0] = index;
        for (const pool of index === 0 ? [false] : [false, true]) {
          material[0] = index === 0 ? SEA : pool ? POOL : 10;
          const lowest = index === 0 ? 0.08 - 0.6 - 0.24 : pool ? -0.09 : -0.2 + 0.51 * stage - 0.095;
          for (let d = -2; d <= 64; d++) {
            bank[0] = d;
            const skip = submergedRect([t], bounds, rect);
            if (d === 0 || d / 64 + lowest <= 0) expect(skip).toBe(false);
            if (d > 0 && d / 64 + lowest > 0.025) expect(skip).toBe(true);
          }
        }
      }
    }
  });
});
