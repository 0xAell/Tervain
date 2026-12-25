import { afterEach, expect, it, vi } from 'vitest';
import { WaterReflections, type Stamp } from '../../src/isometric/reflections';
import type { Ground } from '../../src/isometric/ground';
import type { Atlas } from '../../src/isometric/atlas';

afterEach(() => vi.unstubAllGlobals());

function scene() {
  const reads: unknown[] = [];
  const drawn: unknown[] = [];
  const contexts: boolean[] = [];
  const art = { width: 8, height: 8 };
  const stamp = {
    art: { mirror: { canvas: art, left: 10, top: 8 } },
    key: 'gate',
    x: 4,
    z: 8,
    width: 8,
  } as unknown as Stamp;
  const canvas = () => {
    const surface = {
      width: 0,
      height: 0,
      getContext(_type: string, options?: CanvasRenderingContext2DSettings) {
        const readable = options?.willReadFrequently === true;
        contexts.push(readable);
        return {
          canvas: surface,
          clearRect() {},
          drawImage(source: unknown) {
            drawn.push(source);
          },
          getImageData() {
            if (!readable) throw Error('reading the accelerated mirror');
            reads.push(surface);
            return { data: new Uint8ClampedArray([10, 20, 30, 90]) };
          },
        };
      },
    };
    return surface;
  };
  vi.stubGlobal('document', { createElement: canvas });
  const target = { canvas: { width: 32, height: 40 }, drawImage: vi.fn() };
  const ground = {
    hasWater: true,
    accelerated: true,
    touchesWater: () => true,
    compositeMirrors: vi.fn(() => ground.accelerated),
    reflect: vi.fn(),
  };
  const renderer = new WaterReflections({} as Atlas);
  function draw() {
    renderer.draw(target as unknown as CanvasRenderingContext2D, ground as unknown as Ground, [stamp], 0, 0, 0);
  }
  return { contexts, art, drawn, ground, reads, target, renderer, draw };
}

it('swaps to a readable surface on a lost water context and resumes without more reads', () => {
  const { draw, ground, reads, target, renderer, contexts } = scene();
  draw();
  expect(reads).toHaveLength(0);
  expect(contexts.filter(Boolean)).toHaveLength(0);
  ground.accelerated = false;
  draw();
  target.canvas.width = 51;
  draw();
  expect(reads).toHaveLength(2);
  expect(reads[0]).toBe(reads[1]);
  expect(reads[0]).toMatchObject({ width: 51, height: 40 });
  expect(ground.reflect).toHaveBeenCalledTimes(2);
  expect(target.drawImage).toHaveBeenCalledTimes(2);
  ground.accelerated = true;
  draw();
  expect(reads).toHaveLength(2);
  expect(renderer.reflected).toBe(1);
  expect(contexts.filter(Boolean)).toHaveLength(1);
});

it('repaints the same stamps when the compositor declines a frame after drawing started', () => {
  const { draw, ground, reads, drawn, renderer, art } = scene();
  ground.compositeMirrors.mockReturnValueOnce(false);
  draw();
  expect(drawn).toEqual([art, art]);
  expect(reads).toHaveLength(1);
  expect(renderer.reflected).toBe(1);
  expect(ground.reflect.mock.calls[0]?.[0]).toEqual(new Uint8ClampedArray([10, 20, 30, 90]));
  draw();
  expect(drawn).toEqual([art, art, art]);
  expect(reads).toHaveLength(1);
});
