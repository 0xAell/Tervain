import type { Atlas } from './atlas';
import type { PropView, Turn } from './propPhysics';

type Ink = CanvasRenderingContext2D;
interface Pose {
  atlas: Atlas;
  turn: Turn;
  indoor: boolean;
  alpha: number;
  scale: number;
  dx: number;
  dy: number;
  image?: HTMLCanvasElement;
}

// Each visible physics body owns at most two small rasterizations. A room or
// sector change can retire its view without leaving images in a global atlas.
const bodies = new WeakMap<PropView, Pose>();
const reflections = new WeakMap<PropView, Pose>();

/** Wait for two identical poses. This keeps tumbling and bobbing objects on
 * the direct path, even during a slow roll below the physics motion threshold. */
export function drawRestingFurniture(
  ctx: Ink,
  atlas: Atlas,
  prop: PropView,
  sx: number,
  foot: number,
  indoor: boolean,
  paint: (ink: Ink, x: number, y: number) => void
) {
  if (prop.moving || prop.wet > 0.04 || ctx.globalCompositeOperation !== 'source-over') return false;
  const m = ctx.getTransform();
  if (m.a !== 1 || m.b !== 0 || m.c !== 0 || !(m.d === 1 || (m.d < 0 && m.d >= -1))) return false;
  const cache = m.d < 0 ? reflections : bodies;
  const pose = cache.get(prop),
    q = prop.rotation;
  const x = sx + m.e,
    y = foot * m.d + m.f;
  const dx = x - Math.floor(x),
    dy = y - Math.floor(y);
  if (
    !pose ||
    pose.atlas !== atlas ||
    pose.indoor !== indoor ||
    pose.scale !== m.d ||
    pose.alpha !== ctx.globalAlpha ||
    Math.abs(pose.dx - dx) > 1e-8 ||
    Math.abs(pose.dy - dy) > 1e-8 ||
    pose.turn.x !== q.x ||
    pose.turn.y !== q.y ||
    pose.turn.z !== q.z ||
    pose.turn.w !== q.w
  ) {
    cache.set(prop, { atlas, turn: { ...q }, indoor, alpha: ctx.globalAlpha, scale: m.d, dx, dy });
    return false;
  }
  if (!pose.image) {
    const { hx, hz, height } = prop.spec;
    // Bound the rotated model in either projection, including the displacement
    // from the foot to the pivot, the chair rails and the outline stroke.
    const pad = Math.ceil(
      Math.hypot(hx + 0.15, hz + 0.15, height / 2 + 0.15) * (indoor ? 16 : 10) + height * (indoor ? 7 : 4) + 4
    );
    const image = document.createElement('canvas');
    image.width = image.height = 2 * pad;
    // WebKit uses different coverage rules for a readback canvas. Match the
    // destination so sharp wood grain and chair edges stay still at rest.
    const ink = image.getContext('2d', { willReadFrequently: ctx.getContextAttributes?.().willReadFrequently });
    if (!ink) return false;
    ink.setTransform(1, 0, 0, m.d, pad + dx, pad + dy);
    ink.globalAlpha = pose.alpha;
    paint(ink, 0, 0);
    pose.image = image;
  }
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = 1;
  ctx.drawImage(pose.image, Math.floor(x) - pose.image.width / 2, Math.floor(y) - pose.image.height / 2);
  ctx.restore();
  return true;
}
