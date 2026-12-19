// Draw the field atlas from the same bare heights as the in-game chart.
// It is a locator. An exact survey would need the finer strokes that shape
// the towns, river beds and approaches under the runner's feet.
import { crc32, deflateSync } from 'node:zlib';

function block(tag, bytes) {
  const part = Buffer.alloc(12 + bytes.length);
  part.writeUInt32BE(bytes.length);
  part.write(tag, 4, 'ascii');
  bytes.copy(part, 8);
  part.writeUInt32BE(crc32(part.subarray(4, -4)), part.length - 4);
  return part;
}

// RGB PNG without resampling, timestamps or external encoders.
function png(w, h, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header[8] = 8;
  header[9] = 2;
  const scanline = Buffer.alloc(h * (3 * w + 1));
  for (let y = 0; y < h; y++) {
    const from = y * w * 3,
      start = y * (3 * w + 1);
    scanline[start] = 1;
    for (let x = 0; x < w * 3; x++)
      scanline[start + 1 + x] = pixels[from + x] - (x < 3 ? 0 : pixels[from + x - 3]);
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    block('IHDR', header),
    block('IDAT', deflateSync(scanline, { level: 9 })),
    block('IEND', Buffer.alloc(0)),
  ]);
}

const dyes = {
  heartland: [108, 143, 94],
  fjord: [137, 168, 164],
  ember: [171, 103, 65],
  highland: [125, 126, 159],
  desert: [201, 151, 81],
  fen: [96, 135, 112],
  isle: [183, 148, 90],
};
const cap = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, v) => a + (b - a) * v;
export function relief(world, width = 1792) {
  const grid = world.heightGrid(width);
  const { tw: w, th: h } = grid;
  const pixel = new Uint8ClampedArray(w * h * 3);
  const c = world.realms.map((r) => dyes[r.biome]);
  const at = (x, y) => grid.h[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  let seed = 31;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        H = grid.h[i],
        z = H < 0 ? -H : 0;
      const cast = cap(1 - z / 184) ** 1.45;
      const dx = at(x + 1, y) - at(x - 1, y),
        dy = at(x, y + 1) - at(x, y - 1);
      const light = -(0.42 * dx + 0.58 * dy) / Math.hypot(50000 / width, dx, dy);
      const coast = Math.sign(H) !== Math.sign(at(x + 1, y)) || Math.sign(H) !== Math.sign(at(x, y + 1));
      const contour = H < 0 ? 29 : 108;
      const lines =
        Math.abs(Math.floor(H / contour) - Math.floor(at(x, y + 1) / contour)) ||
        Math.abs(Math.floor(H / contour) - Math.floor(at(x + 1, y) / contour));
      const grain = (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
      let r, g, b;
      if (z) {
        let ripple = z < 135 && z > 25 && lines ? 8 : 0;
        if (z > 120 && y % 12 === 0 && (x + 17 * (y % 7)) % 45 < 23) ripple += 2;
        r = 9 + cast * 17 + ripple;
        g = 34 + cast * 81 + ripple;
        b = 48 + cast * 73 + ripple;
      } else {
        const [u, v, t] = c[grid.realm[i]] || [161, 152, 113];
        const peak = cap((H - 237) / 284);
        const sand = cap((25 - H) / 25);
        const sun = light * 125 + grain * 10 - (lines ? 13 : 0);
        r = mix(mix(u, 210, peak), 215, sand) + sun + H * 0.034;
        g = mix(mix(v, 205, peak), 184, sand) + 0.95 * sun + H * 0.027;
        b = mix(mix(t, 201, peak), 123, sand) + 0.88 * sun + H * 0.016;
      }
      if (coast) {
        r = 240;
        g = 209;
        b = 141;
      }
      pixel[i * 3] = r;
      pixel[3 * i + 1] = g;
      pixel[3 * i + 2] = b;
    }
  return png(w, h, pixel);
}
