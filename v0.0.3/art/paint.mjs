import art from './vale.json' with { type: 'json' };

export const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

// With a colored glTF material, COLOR_0 is a *linear multiplier*. Blender bakes
// the equivalent final color into COLOR_0 on white; both yield the same albedo.
export function paintWeights(lit, glow) {
  const pigment = channels(lit);
  const base = pigment.map(linear);
  const p = art.paint;
  return (height, up) => {
    const lift = p.foot + (p.crown - p.foot) * height ** p.heightCurve;
    const occlusion = lift * (p.underside + (1 - p.underside) * up);
    const shade = occlusion + (1 - occlusion) * glow;
    const factors = [shade * (1 + p.warmth * up), shade, shade * (1 + p.coolness * (1 - up))];
    return factors.map((f, i) =>
      base[i] === 0 ? 255 : Math.round((255 * linear(pigment[i] * Math.min(1, f))) / base[i]),
    );
  };
}
