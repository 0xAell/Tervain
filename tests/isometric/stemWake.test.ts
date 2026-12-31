import { describe, expect, it } from 'vitest';
import { brush, bendAt, touch, type Passage, type Contact } from '../../src/isometric/stemWake';

const point = (x: number, z: number, time: number, mounted = false) => ({ x, z, time, mounted });
function cross(hz: number, side: number, mounted = false) {
  let stem: Contact | undefined;
  let from: Passage | undefined;
  for (let i = 0; i <= hz; i++) {
    const to = point(0, (i * 8) / hz - 4, i / hz, mounted);
    const line = brush(from, to);
    if (line) stem = touch(side, 0, line) ?? stem;
    from = to;
  }
  return stem;
}

describe('meadow contacts', () => {
  it('finds the whole path between frames without carrying a jump or portal through the field', () => {
    expect(brush(undefined, point(0, 0, 1))).toBeUndefined();
    expect(brush(point(0, 0, 1), undefined)).toBeUndefined();
    expect(brush(point(0, 0, 1), point(0, 0, 1.05))).toBeUndefined();
    expect(brush(point(0, 0, 1), point(1, 0, 0.9))).toBeUndefined();
    expect(brush(point(0, 0, 1), point(8, 7, 1.05))).toBeUndefined();
    expect(brush(point(0, 0, 1), point(0, 1, 3))).toBeUndefined();
    const l = brush(point(0, 0, 1), point(1.8, 0, 1.1))!;
    expect(touch(0.9, 0.1, l)?.born).toBeCloseTo(1.05, 7);
    expect(touch(0.9, 2.5, l)).toBeUndefined();
  });
  it('parts the two sides of the trail, recovers and holds no offset at rest', () => {
    for (const hz of [24, 30, 60, 90, 120, 144]) {
      const left = cross(hz, -0.5)!,
        right = cross(hz, 0.5)!;
      expect(left.born).toBeCloseTo(0.5, 8);
      expect(right.born).toBeCloseTo(0.5, 8);
      expect(left.pressure).toBeCloseTo(-right.pressure, 8);
      expect(bendAt(left, 0.5)).toBeLessThan(-0.4);
      expect(bendAt(right, 0.5)).toBeGreaterThan(0.4);
      expect(bendAt(right, 0.9)).toBeLessThan(0);
      expect(bendAt(right, 0.4)).toBe(0);
      expect(bendAt(right, 1.7)).toBe(0);
      expect(bendAt(undefined, 0.5)).toBe(0);
    }
  });
  it('keeps hoof contact wider than foot travel and bounds the strongest displacement', () => {
    expect(cross(60, 1.6)).toBeUndefined();
    expect(cross(60, 1.6, true)?.pressure).toBeGreaterThan(0);
    expect(Math.abs(cross(60, 0, true)!.pressure)).toBeLessThanOrEqual(1);
    const run = brush(point(0, 0, 0), point(1, -1, 0.1))!;
    expect(Number.isFinite(touch(0.5, -0.5, run)!.pressure)).toBe(true);
  });
});
