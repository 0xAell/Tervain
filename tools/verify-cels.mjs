// On a local build, compare the real atlas blits with the old isolated-canvas
// reference. No golden images or GPU-specific pixel tolerances to update.
import assert from 'node:assert/strict';
import { openPage } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export function compareCels() {
  const atlas = window.tervain.scene.atlas;
  const make = (width, height, read = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: read });
    ctx.imageSmoothingEnabled = false;
    return ctx;
  };
  const size = 64 * 16;
  const actual = make(size, size, true),
    expected = make(size, size, true);
  let differences = 0,
    pixels = 0,
    variants = 0,
    packed = 0;
  const compare = () => {
    const a = actual.getImageData(0, 0, size, size).data;
    const b = expected.getImageData(0, 0, size, size).data;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] || b[i + 3]) pixels++;
      if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) differences++;
    }
    actual.clearRect(0, 0, size, size);
    expected.clearRect(0, 0, size, size);
  };
  for (const name of ['meadow_grass', 'verge_grass', 'field_grain', 'field_greens']) {
    const key = name + '--wind';
    const { image, frames } = atlas.animations.get(key);
    for (const [index, [sx, sy, sw, sh]] of frames.entries()) {
      for (let w = 5; w <= 22; w++) {
        const h = atlas.height(key, w, index);
        if (h < 1 || h > 25 || (sw === w && sh === h)) continue;
        const source = make(w, h);
        source.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
        const id = key + '/' + index;
        const x = (variants % 16) * 64 + 32,
          y = (Math.floor(variants / 16) % 16) * 64 + 32;
        for (const ctx of [expected, actual]) {
          const draw = (left, top, rows = h) => {
            if (ctx === actual) atlas.native(ctx, id, image, sx, sy, sw, sh, w, h, rows, left, top);
            else ctx.drawImage(source.canvas, 0, 0, w, rows, left, top, w, rows);
          };
          draw(x - 26, y - 27);
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(-1, 1);
          draw(-26, -27);
          ctx.restore();
          ctx.save();
          ctx.translate(x, y);
          ctx.transform(1, 0, 0.18, -0.78, 0, 0);
          draw(-25, -26);
          draw(4, -26, Math.max(1, h - 5));
          ctx.restore();
        }
        if (atlas.tiny.get(id + '@' + w)) packed++;
        if (++variants % 256 === 0) compare();
      }
    }
  }
  if (variants % 256) compare();
  return { variants, packed, blits: variants * 4, pixels, differences };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const url = new URL(process.argv[2] ?? 'http://127.0.0.1:5173/');
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    throw Error('Pass a local preview URL');
  const page = await openPage(url.href, { headed: true });
  try {
    for (let i = 0; i < 300 && !(await page.eval("return window.tervain?.mode==='title'")); i++)
      await page.wait(200);
    const report = await page.call(compareCels);
    console.log(JSON.stringify(report));
    assert(report.variants > 200 && report.pixels > 0);
    assert.equal(report.variants, report.packed);
    assert.equal(report.differences, 0);
  } finally {
    await page.close();
  }
}
