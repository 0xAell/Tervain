import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWaterTarget } from '../../src/isometric/waterTarget';

function rig() {
  const gl = {};
  const frame = { close: vi.fn() };
  const transfer = vi.fn(() => frame);
  const offscreen = vi.fn((): object | null => gl);
  const screen = { getContext: vi.fn((): object | null => gl) };
  const drawImage = vi.fn();
  const ctx = { drawImage } as unknown as CanvasRenderingContext2D;
  vi.stubGlobal('document', { createElement: () => screen });
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext = offscreen;
      transferToImageBitmap() {
        return transfer();
      }
    }
  );
  return { frame, transfer, offscreen, screen, drawImage, ctx };
}

describe('water renderer handoff', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('transfers the surface and reflection separately and releases both handles', () => {
    const { screen, offscreen, transfer, drawImage, frame, ctx } = rig();
    const output = createWaterTarget()!;
    expect(screen.getContext).not.toHaveBeenCalled();
    expect(offscreen).toHaveBeenCalledWith('webgl2', expect.objectContaining({ premultipliedAlpha: false }));
    output.present(ctx);
    output.present(ctx);
    expect(transfer).toHaveBeenCalledTimes(2);
    expect(drawImage).toHaveBeenCalledWith(frame, 0, 0);
    expect(frame.close).toHaveBeenCalledTimes(2);
    expect(frame.close.mock.invocationCallOrder[0]).toBeGreaterThan(drawImage.mock.invocationCallOrder[0]!);
  });

  it('releases the frame even if the destination fails', () => {
    const { drawImage, frame, ctx } = rig();
    drawImage.mockImplementation(() => {
      throw Error('draw');
    });
    expect(() => createWaterTarget()!.present(ctx)).toThrow('draw');
    expect(frame.close).toHaveBeenCalledOnce();
  });

  it('can still draw when transfer is unavailable at runtime', () => {
    const { transfer, drawImage, ctx } = rig();
    transfer.mockImplementation(() => {
      throw Error('unavailable');
    });
    const output = createWaterTarget()!;
    output.present(ctx);
    output.present(ctx);
    expect(transfer).toHaveBeenCalledOnce();
    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(drawImage).toHaveBeenCalledWith(output.canvas, 0, 0);
  });

  it.each(['missing', '2d only', 'denied'])('uses regular WebGL when offscreen is %s', (condition) => {
    const { screen, offscreen, drawImage, ctx } = rig();
    if (condition === 'missing') vi.stubGlobal('OffscreenCanvas', undefined);
    if (condition === '2d only') offscreen.mockReturnValue(null);
    if (condition === 'denied')
      offscreen.mockImplementation(() => {
        throw Error('denied');
      });
    const output = createWaterTarget()!;
    expect(output.canvas).toBe(screen);
    output.present(ctx);
    expect(drawImage).toHaveBeenCalledWith(screen, 0, 0);
  });

  it('handles a browser that refuses both WebGL contexts', () => {
    const { offscreen, screen } = rig();
    offscreen.mockImplementation(() => {
      throw Error('denied');
    });
    screen.getContext.mockImplementation(() => {
      throw Error('denied');
    });
    expect(createWaterTarget()).toBeNull();
  });

  it('keeps the existing CPU path when neither context is available', () => {
    const { offscreen, screen } = rig();
    offscreen.mockReturnValue(null);
    screen.getContext.mockReturnValue(null);
    expect(createWaterTarget()).toBeNull();
  });
});
