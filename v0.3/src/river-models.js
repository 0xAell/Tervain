import * as T from 'three';

const turn = Math.PI * 2;
const palettes = [
  { cap: 0x2b777d, crown: 0x4e9396, lip: 0xbcfff1, gill: 0x5be8de, stem: 0x709c90 },
  { cap: 0x9c5835, crown: 0xc88a4c, lip: 0xffe1a1, gill: 0xffaf50, stem: 0xa59c78 },
  { cap: 0x72528b, crown: 0xa87ca3, lip: 0xf3c9ff, gill: 0xce97f1, stem: 0x90929b },
];
export const capLightColors = palettes.map((p) => new T.Color(p.gill));

function surface() {
  const vertices = [],
    colors = [];
  return {
    face(a, b, c, color, shade = 1) {
      const tint = new T.Color(color).multiplyScalar(shade);
      vertices.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b);
    },
    mesh(material) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      return new T.Mesh(g, material);
    },
  };
}

const painted = new T.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.9,
  side: T.DoubleSide,
});
const luminous = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  toneMapped: false,
});
const capTemplates = [];

function makeCap(variant) {
  const p = palettes[variant],
    stock = surface(),
    light = surface();
  const sides = 18;
  const point = (side, radius, y, sway = 1) => {
    const a = (side / sides) * turn;
    const lobe = 1 + sway * (0.1 * Math.sin(3 * a + 0.6) + 0.052 * Math.cos(5 * a - 0.8));
    return [
      0.3 + Math.cos(a) * radius * lobe,
      y + sway * radius * (0.14 * Math.sin(a - 0.6) + 0.044 * Math.cos(5 * a)),
      -0.08 + Math.sin(a) * radius * lobe * 0.86,
    ];
  };
  // Paint the gills up and over a scalloped rim so the crossing camera can see their tips.
  const topY = (radius) => (radius < 0.4 ? 2.75 - radius * 0.16 : 2.686 - (radius - 0.4) * 0.46);
  const top = (index, radius, offset = 0) => point(index, radius, topY(radius) + offset);
  const bands = [0.4, 0.74, 1.07],
    tints = [p.crown, new T.Color(p.crown).lerp(new T.Color(p.cap), 0.62), p.cap];
  for (let i = 0; i < sides; i++) {
    const j = i + 1,
      grain = 0.92 + 0.1 * (0.5 + 0.5 * Math.sin(i * 2.17));
    stock.face([0.3, 2.75, -0.08], top(j, bands[0]), top(i, bands[0]), tints[0], grain);
    for (let k = 1; k < bands.length; k++) {
      const inner = bands[k - 1],
        outer = bands[k];
      stock.face(top(i, inner), top(j, inner), top(i, outer), tints[k], grain);
      stock.face(top(j, inner), top(j, outer), top(i, outer), tints[k], grain * 0.96);
    }
    const rim = top(i, 1.07),
      nextRim = top(j, 1.07);
    const low = point(i, 1.045, 2.23),
      nextLow = point(j, 1.045, 2.23);
    light.face(rim, nextRim, low, p.lip, grain);
    light.face(nextRim, nextLow, low, p.gill, grain);
    stock.face([0.27, 1.99, -0.07], low, nextLow, p.gill, 0.74);
    light.face(
      point(i + 0.37, 0.17, 2.02),
      point(i + 0.13, 1.015, 2.227),
      point(i + 0.61, 1.045, 2.235),
      p.gill,
      grain,
    );
    // Narrow tapered marks have a fork at their outer ends, following the crown facets.
    const start = 0.65 + 0.14 * Math.sin(2.82 * i);
    light.face(
      top(i + 0.46, start, 0.012),
      top(i + 0.49, 1.055, 0.012),
      top(i + 0.31, 1.055, 0.012),
      p.gill,
      0.78,
    );
    if (i % 3 !== 1)
      light.face(
        top(i + 0.41, 0.88, 0.012),
        top(i + 0.62, 1.055, 0.012),
        top(i + 0.73, 1.055, 0.012),
        p.lip,
        0.82,
      );
  }
  const stem = [
    [-0.09, 0, 0.04, 0.16],
    [0.02, 0.38, 0.01, 0.14],
    [0.16, 1.2, -0.05, 0.095],
    [0.25, 1.81, -0.09, 0.09],
    [0.29, 2.21, -0.08, 0.18],
  ];
  const stemPoint = (r, i) => [
    r[0] + r[3] * Math.cos((i * turn) / 8),
    r[1],
    r[2] + r[3] * Math.sin((i * turn) / 8),
  ];
  for (let k = 1; k < stem.length; k++)
    for (let i = 0; i < 8; i++) {
      const a = stemPoint(stem[k - 1], i),
        b = stemPoint(stem[k - 1], i + 1),
        c = stemPoint(stem[k], i),
        d = stemPoint(stem[k], i + 1);
      stock.face(a, c, b, p.stem, 0.7 + 0.13 * (i % 3));
      stock.face(b, c, d, p.stem, 0.7 + 0.13 * (i % 3));
    }
  const g = new T.Group();
  g.add(stock.mesh(painted), light.mesh(luminous));
  return g;
}

export function riverCap(variant = 0) {
  capTemplates[variant] ??= makeCap(variant);
  return capTemplates[variant].clone(true);
}

export function riverTrout() {
  const body = surface(),
    markings = surface(),
    fin = surface();
  // Longitudinal rings define a blunt head and a narrow tail wrist, with +Z facing upstream.
  const rings = [
    [-0.65, 0.047, 0.07],
    [-0.35, 0.16, 0.19],
    [0.1, 0.24, 0.23],
    [0.52, 0.18, 0.18],
    [0.72, 0.065, 0.075],
  ];
  const tones = [0x80b8b2, 0x99d4ca, 0xb8d6a7, 0xe1c69b, 0xd2c5a0, 0x93bca4, 0x68b6a9, 0x598f98];
  const xy = (r, j) => [
    Math.sin((j * turn) / 8) * r[1],
    0.29 + Math.cos((j * turn) / 8) * r[2],
    r[0],
  ];
  for (let k = 1; k < rings.length; k++)
    for (let i = 0; i < 8; i++) {
      const a = xy(rings[k - 1], i),
        b = xy(rings[k - 1], i + 1),
        c = xy(rings[k], i),
        d = xy(rings[k], i + 1);
      body.face(a, b, c, tones[i]);
      body.face(b, d, c, tones[i], 0.95);
      if (k === rings.length - 1) body.face(c, d, [0, 0.29, 0.76], tones[i]);
    }
  for (const side of [-1, 1]) {
    body.face(
      [side * 0.14, 0.28, 0.21],
      [side * 0.36, 0.06, -0.12],
      [side * 0.12, 0.23, -0.16],
      0xb3845f,
    );
    for (let i = 0; i < 4; i++) {
      const z = -0.31 + i * 0.17,
        x = side * (0.159 + 0.059 * Math.sin(i * 0.8));
      markings.face([x, 0.34, z], [x, 0.37, z + 0.025], [x, 0.34, z + 0.062], 0xd5ddad);
    }
    const x = side * 0.173;
    markings.face([x, 0.342, 0.49], [x, 0.371, 0.49], [x, 0.35, 0.535], 0x203c42);
  }
  body.face([0, 0.46, -0.28], [0, 0.66, -0.3], [0, 0.5, 0.16], 0xb18565);
  fin.face([0, 0.29, 0], [0.03, 0.52, -0.36], [0, 0.3, -0.25], 0xe4a474);
  fin.face([0, 0.29, 0], [0, 0.3, -0.25], [-0.03, 0.085, -0.4], 0xb28263);
  const tail = fin.mesh(painted);
  tail.position.z = -0.61;
  tail.name = 'TervainTroutTail';
  const g = new T.Group();
  g.add(body.mesh(painted), markings.mesh(luminous), tail);
  return g;
}
