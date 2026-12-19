import { GroundRaster, type PaintSet } from './groundRaster';

let raster: GroundRaster;
self.onmessage = ({ data }: MessageEvent<{ paints: PaintSet } | { x: number; y: number }>) => {
  if ('paints' in data) {
    raster = new GroundRaster(data.paints);
    return;
  }
  const { x, y } = data;
  const tile = raster.paint(x, y);
  self.postMessage({ x, y, tile }, { transfer: Object.values(tile).map((a) => a.buffer) });
};
