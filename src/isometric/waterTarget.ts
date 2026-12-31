export interface WaterTarget {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  gl: WebGL2RenderingContext;
  present(ctx: CanvasRenderingContext2D): void;
}

const options: WebGLContextAttributes = {
  alpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: false,
  preserveDrawingBuffer: false,
};

/** Each pass fully overwrites the default framebuffer. Transfer that buffer to the
 * scene without forcing a synchronous copy of a live WebGL canvas. The cached
 * water colours and displacement live in separate textures and survive the swap. */
export function createWaterTarget(): WaterTarget | null {
  if (
    typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'
  ) {
    try {
      const canvas = new OffscreenCanvas(1, 1);
      const gl = canvas.getContext('webgl2', options);
      if (gl) {
        let transfer = true;
        return {
          canvas,
          gl,
          present(ctx) {
            if (!transfer) return ctx.drawImage(canvas, 0, 0);
            let frame: ImageBitmap;
            try {
              frame = canvas.transferToImageBitmap();
            } catch {
              transfer = false;
              return ctx.drawImage(canvas, 0, 0);
            }
            try {
              ctx.drawImage(frame, 0, 0);
            } finally {
              frame.close();
            }
          },
        };
      }
    } catch {
      // Some browsers expose OffscreenCanvas for 2D but reject WebGL contexts.
    }
  }
  const canvas = document.createElement('canvas');
  try {
    const gl = canvas.getContext('webgl2', options);
    return gl && { canvas, gl, present: (ctx) => ctx.drawImage(canvas, 0, 0) };
  } catch {
    return null;
  }
}
