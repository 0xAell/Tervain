import { afterEach, expect, it, vi } from 'vitest';
import { TinyCels } from '../../src/isometric/tinyCels';

function sheets() {
  const draws = vi.fn();
  const create = vi.fn(() => {
    const canvas: { width: number; height: number; getContext(): unknown } = {
      width: 0,
      height: 0,
      getContext: () => ink,
    };
    const ink = { canvas: canvas as unknown, imageSmoothingEnabled: true, clearRect: vi.fn(), drawImage: draws };
    return canvas;
  });
  vi.stubGlobal('document', { createElement: create });
  return { draws, create };
}

const source = {} as CanvasImageSource;
afterEach(() => vi.unstubAllGlobals());

it('scales from the given source without filtering and keeps a transparent gutter between neighbours', () => {
  const { draws, create } = sheets();
  const pool = new TinyCels();
  const a = pool.store('fox', source, 1, 7, 26, 14, 13, 7);
  const b = pool.store('fern', source, 2, 19, 8, 12, 10, 11);
  expect(a.canvas).toBe(b.canvas);
  expect(a.canvas.getContext('2d')!.imageSmoothingEnabled).toBe(false);
  expect(draws.mock.calls).toEqual([
    [source, 1, 7, 26, 14, 0, 0, 13, 7],
    [create.mock.results[1]!.value, a.x, a.y],
    [source, 2, 19, 8, 12, 0, 0, 10, 11],
    [create.mock.results[2]!.value, b.x, b.y],
  ]);
  expect(b.x).toBeGreaterThanOrEqual(a.x + 15);
  expect(pool.get('fox')).toBe(a);
  pool.store('fox-2', source, 1, 7, 26, 14, 13, 7);
  expect((create.mock.results[1]!.value.getContext() as { clearRect: unknown }).clearRect).toHaveBeenCalledTimes(
    2
  );
  expect(create).toHaveBeenCalledTimes(3);
});
it('leaves warped, smoothed and oversized sprites on separate surfaces', () => {
  const can = (a: number, b: number, linear: boolean, flat: boolean) =>
    TinyCels.accepts(
      { imageSmoothingEnabled: linear, getTransform: () => ({ isIdentity: flat }) } as CanvasRenderingContext2D,
      a,
      b
    );
  expect(can(22, 25, false, true)).toBe(true);
  expect(can(12, 19, false, false)).toBe(false);
  expect(can(12, 19, true, true)).toBe(false);
  expect(can(12, 26, false, true)).toBe(false);
  expect(can(23, 19, false, true)).toBe(false);
});
it('packs mixed heights into bounded sheets without overlap or mutation on rollover', () => {
  const { create } = sheets();
  const pool = new TinyCels();
  const pages = new Map<HTMLCanvasElement, Uint8Array>();
  let first;
  for (let i = 0; i < 2500; i++) {
    const w = 1 + ((i * 17) % 22),
      h = 1 + ((i * 13) % 25),
      id = 'sprite-' + i;
    const cel = pool.store(id, source, 1, 2, 40, 44, w, h);
    if (!i) first = cel;
    if (!pages.has(cel.canvas)) pages.set(cel.canvas, new Uint8Array(256 * 256));
    const occupied = pages.get(cel.canvas)!;
    if (cel.x < 1 || cel.y < 1 || cel.x + w >= 256 || cel.y + h >= 256) throw Error('outside page');
    for (let x = cel.x - 1; x <= cel.x + w; x++)
      for (let y = cel.y - 1; y <= cel.y + h; y++) {
        const at = 256 * y + x;
        if (occupied[at]) throw Error('overlap');
        occupied[at] = 1;
      }
  }
  expect(create.mock.calls.length).toBeGreaterThan(12);
  expect(pool.get('sprite-0')).toBeUndefined();
  expect(pool.get('sprite-2499')).toBeDefined();
  expect(first!.canvas.width).toBe(256);
  expect(first!.canvas.height).toBe(256);
});
it('keeps a failed source draw out of the cache', () => {
  const { draws } = sheets();
  draws.mockImplementationOnce(() => {
    throw Error('bad source');
  });
  const pool = new TinyCels();
  expect(() => pool.store('lost', source, 0, 0, 40, 44, 20, 24)).toThrow('bad source');
  expect(pool.get('lost')).toBeUndefined();
});
