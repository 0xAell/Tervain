import type { PhysicalObjectPose } from '../core/game/types';

type Point = PhysicalObjectPose['position'];
type Turn = PhysicalObjectPose['rotation'];

export const angleOf = (q: Turn) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
export function rotate(p: Point, q: Turn): Point {
  const x = 2 * (q.y * p.z - q.z * p.y),
    y = 2 * (q.z * p.x - q.x * p.z),
    z = 2 * (q.x * p.y - q.y * p.x);
  return {
    x: p.x + q.w * x + q.y * z - q.z * y,
    y: p.y + q.w * y + q.z * x - q.x * z,
    z: p.z + q.w * z + q.x * y - q.y * x,
  };
}
