interface Slot {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
}
interface Page {
  canvas: HTMLCanvasElement;
  ink: CanvasRenderingContext2D;
  keys: string[];
  row: number;
  x: number;
  y: number;
}

const side = 256,
  maxWidth = 22,
  maxHeight = 25;

/** A patch of grass uses hundreds of differently sized cels. Keep the small,
 * nearest-neighbour images together with one transparent pixel on every side.
 * Drop whole pages in insertion order, never overpaint an image already in use. */
export class TinyCels {
  private slots = new Map<string, Slot>();
  private pages: Page[] = [];
  private brushes = new Map<number, CanvasRenderingContext2D>();

  // A shifted texture origin changes rounding under shear. Reflections and
  // pressed stems still draw from their original single-cel canvases.
  static accepts(ctx: CanvasRenderingContext2D, w: number, h: number) {
    return w <= maxWidth && h <= maxHeight && !ctx.imageSmoothingEnabled && ctx.getTransform().isIdentity;
  }

  get(key: string) {
    return this.slots.get(key);
  }

  store(
    key: string,
    source: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    w: number,
    h: number
  ): Slot {
    if (!(w > 0 && w <= maxWidth && h > 0 && h <= maxHeight)) throw RangeError('Not a small cel');
    const saved = this.slots.get(key);
    if (saved) return saved;
    let page = this.pages.at(-1);
    if (page && page.x + w + 2 > side) {
      page.y += page.row;
      page.x = page.row = 0;
    }
    if (!page || page.y + h + 2 > side) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = side;
      const ink = canvas.getContext('2d')!;
      ink.imageSmoothingEnabled = false;
      page = { canvas, ink, x: 0, y: 0, row: 0, keys: [] };
      this.pages.push(page);
      // Twelve RGBA pages occupy at most 3 MiB before browser overhead.
      if (this.pages.length > 12) for (const id of this.pages.shift()!.keys) this.slots.delete(id);
    }
    const cell = { canvas: page.canvas, x: page.x + 1, y: page.y + 1 };
    // Scaling at a fractional sampling boundary depends on the origin on Metal.
    // Sample once at the original (0, 0) then copy at 1:1 into this page.
    const index = w * (maxHeight + 1) + h;
    let brush = this.brushes.get(index);
    if (!brush) {
      const buffer = document.createElement('canvas');
      buffer.width = w;
      buffer.height = h;
      brush = buffer.getContext('2d')!;
      brush.imageSmoothingEnabled = false;
      this.brushes.set(index, brush);
    }
    brush.clearRect(0, 0, w, h);
    brush.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
    page.ink.drawImage(brush.canvas, cell.x, cell.y);
    page.keys.push(key);
    page.x += w + 2;
    page.row = Math.max(page.row, h + 2);
    this.slots.set(key, cell);
    return cell;
  }
}
