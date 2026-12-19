import { describe, expect, it } from 'vitest';
import { GroundRaster, materials, SIZE, type PaintSet } from '../../src/isometric/groundRaster';
import { terrainTile } from '../../src/isometric/relief';

const texture = (colour: number) => ({ pixels: new Uint32Array(16).fill(colour), w: 4, h: 4 });
const paints: PaintSet = {
  tiles: materials.map((_, i) => texture(0xff005000 + 10 * i)),
  meadow: texture(0xff33775a),
  shingle: texture(0xff938472),
  sky: texture(0xffe64937),
};

describe('Vale terrain streaming', () => {
  it('transfers the complete river strip without sharing its buffers or changing ground height', () => {
    const scene = new GroundRaster(paints);
    const worker = new GroundRaster(structuredClone(paints));
    const warm = worker.paint(2, 1);
    expect(warm.waterPixels.length).toBeGreaterThan(0);
    const sent = structuredClone(warm, { transfer: Object.values(warm).map((a) => a.buffer) });
    expect(warm.pixels.byteLength).toBe(0);
    expect(sent.elevations).toEqual(terrainTile(2 * SIZE, SIZE, SIZE).elevation);
    const cold = scene.paint(2, 1);
    for (const k of Object.keys(sent) as Array<keyof typeof sent>) {
      expect(Buffer.from(sent[k].buffer).equals(Buffer.from(cold[k].buffer)), k).toBe(true);
    }
    expect(worker.paint(2, 1).pixels).toEqual(cold.pixels);
  });

  it('paints identical coast pixels regardless of the direction of travel', () => {
    const inbound = new GroundRaster(paints);
    const outbound = new GroundRaster(paints);
    inbound.paint(-18, -8);
    outbound.paint(-20, -8);
    expect(inbound.paint(-19, -8).pixels).toEqual(outbound.paint(-19, -8).pixels);
  });
});
