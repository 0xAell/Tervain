import * as T from 'three';

const turn = Math.PI * 2;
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
