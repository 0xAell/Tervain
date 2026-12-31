import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Atlas } from '../../src/isometric/atlas';
import { drawRestingFurniture } from '../../src/isometric/furniture';
import type { PropView } from '../../src/isometric/propPhysics';

function setup() {
  const prop = {
    spec: { key: 'furniture_crate', hx: 0.54, hz: 0.55, height: 0.92 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    moving: false,
    wet: 0,
  } as PropView;
  const atlas = {} as Atlas;
  const transform = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const context = vi.fn(() => ({ setTransform: vi.fn() }));
  const create = vi.fn(() => ({ getContext: context }));
  vi.stubGlobal('document', { createElement: create });
  const drawImage = vi.fn();
  const ctx = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    getTransform: () => transform,
    getContextAttributes: () => ({ willReadFrequently: true }),
    save: vi.fn(),
    restore: vi.fn(),
    resetTransform: vi.fn(),
    drawImage,
  } as unknown as CanvasRenderingContext2D;
  const paint = vi.fn();
  const render = (x = 21.23, y = -20.6, indoor = false) =>
    drawRestingFurniture(ctx, atlas, prop, x, y, indoor, paint);
  return { prop, ctx, drawImage, transform, render, create, paint, context };
}
describe('settled timber', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('keeps the original fractional foot position through a camera pan', () => {
    const { render, drawImage, paint, create, context } = setup();
    expect(render()).toBe(false);
    expect(render()).toBe(true);
    expect(render(-10.77, 32.4)).toBe(true);
    expect(create).toHaveBeenCalledOnce();
    expect(context).toHaveBeenCalledWith('2d', { willReadFrequently: true });
    expect(paint).toHaveBeenCalledOnce();
    expect(drawImage.mock.calls[1]![1] - drawImage.mock.calls[0]![1]).toBe(-32);
    expect(drawImage.mock.calls[1]![2] - drawImage.mock.calls[0]![2]).toBe(53);
  });
  it('invalidates the old image on a changed pose, subpixel alignment or room scale', () => {
    const { render, prop, paint } = setup();
    render();
    render();
    prop.rotation.y = 0.12;
    expect(render()).toBe(false);
    expect(render()).toBe(true);
    expect(render(21.7)).toBe(false);
    expect(render(21.7)).toBe(true);
    expect(render(21.7, -20.6, true)).toBe(false);
    expect(render(21.7, -20.6, true)).toBe(true);
    expect(paint).toHaveBeenCalledTimes(4);
  });
  it('keeps the reflected facing and opacity separate from the body', () => {
    const { render, transform, ctx, paint } = setup();
    render();
    render();
    transform.d = -0.78;
    ctx.globalAlpha = 0.85;
    expect(render(0, 0)).toBe(false);
    expect(render(0, 0)).toBe(true);
    expect(paint.mock.calls[1]![0].globalAlpha).toBe(0.85);
    transform.d = 1;
    ctx.globalAlpha = 1;
    expect(render()).toBe(true);
    expect(paint).toHaveBeenCalledTimes(2);
  });
  it('paints moving, wet, or sheared props directly', () => {
    const { prop, transform, render, create } = setup();
    for (const [moving, wet, c] of [
      [true, 0, 0],
      [false, 0.15, 0],
      [false, 0, 0.12],
    ] as const) {
      prop.moving = moving;
      prop.wet = wet;
      transform.c = c;
      expect(render()).toBe(false);
      expect(render()).toBe(false);
    }
    expect(create).not.toHaveBeenCalled();
  });
});
