import { expect, it, vi } from 'vitest';
import { Ground } from '../../src/isometric/ground';
import { SIZE } from '../../src/isometric/groundRaster';
import { risePixels } from '../../src/isometric/projection';

const tile = (worldX: number, worldY: number, h: number) => ({
  worldX,
  worldY,
  elevations: new Float32Array(SIZE * SIZE).fill(h),
});
const sampler = (chunks: Map<string, ReturnType<typeof tile>>): Ground =>
  Object.assign(Object.create(Ground.prototype), { chunks, edgeHeights: new Map() });

it('shares depth lookups across adjacent columns and changes tiles on both signed axes', () => {
  const a = tile(-SIZE, 0, 1);
  a.elevations[SIZE - 1] = 5;
  const chunks = new Map([
    ['-1,0', a],
    ['0,0', tile(0, 0, 3)],
    ['0,-1', tile(0, -SIZE, 7)],
  ]);
  const get = vi.spyOn(chunks, 'get');
  const ground = sampler(chunks);
  for (let i = -SIZE; i < -1; i++) expect(ground.groundVisible(i, 0.5, 2 * risePixels)).toBe(true);
  expect(ground.groundVisible(-0.1, 0.5, 2 * risePixels)).toBe(false);
  expect(get).toHaveBeenCalledOnce();
  expect(ground.groundVisible(0, 0.5, 4 * risePixels)).toBe(true);
  expect(ground.groundVisible(0, -0.1, 4 * risePixels)).toBe(false);
  expect(get).toHaveBeenCalledTimes(3);
});

it('picks up a streamed tile after the same point was sampled off-screen', () => {
  const chunks = new Map<string, ReturnType<typeof tile>>();
  const ground = sampler(chunks);
  const visible = ground.groundVisible(3, 3, 0);
  chunks.set('0,0', tile(0, 0, visible ? 20 : -20));
  expect(ground.groundVisible(3, 3, 0)).toBe(!visible);
});
