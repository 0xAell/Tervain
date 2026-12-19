import type { Flow } from './channels';
import type { Rect } from './ground';
import { POOL, SIZE, type TerrainPixels } from './groundRaster';

type WaterTile = {
  x: number;
  y: number;
  chunk: Pick<TerrainPixels, 'bank' | 'material' | 'course'>;
};

// Conservative bounds on reach in water.frag and Ground.paintWater. Depth is
// quantized in 1/64 m. Leave a margin for phase and float rounding. An empty
// pixel also has bank=0, so even a flooded channel must have a positive sample.
export function lowWaterBounds(flow: Flow) {
  const floor = (stage: number) => Math.max(1, Math.ceil((0.3 - 0.51 * stage) * 64));
  return [50, floor(flow.main), floor(flow.village), floor(flow.quarry), floor(flow.spring)];
}

// Rect and visible chunks are integer screen pixels with exclusive right and
// bottom edges. Missing chunks (including dry ones) require the usual mask.
export function submergedRect(tiles: readonly WaterTile[], bounds: readonly number[], rect: Rect) {
  const right = rect.x + rect.w,
    bottom = rect.y + rect.h;
  let left = rect.w * rect.h;
  for (const { x, y, chunk } of tiles) {
    if (right <= x || rect.x >= x + SIZE || bottom <= y || rect.y >= y + SIZE) continue;
    const x0 = Math.max(0, rect.x - x),
      x1 = Math.min(SIZE, right - x);
    const y0 = Math.max(0, rect.y - y),
      y1 = Math.min(SIZE, bottom - y);
    for (let j = y0; j < y1; j++) {
      for (let i = j * SIZE + x0, end = j * SIZE + x1; i < end; i++) {
        const min = chunk.material[i] === POOL ? 7 : bounds[chunk.course[i]!]!;
        if (!(chunk.bank[i]! >= min)) return false;
      }
    }
    left -= (x1 - x0) * (y1 - y0);
    if (left === 0) return true;
  }
  return false;
}
