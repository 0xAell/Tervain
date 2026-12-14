// Writes one model as a GLB 2.0 file: one node, one mesh, one primitive per palette material, positions, normals and painted vertex colors.
// Numbers are rounded to a tenth of a millimetre so that the same model always gives the same bytes.
import { MATERIALS, gltfMaterial } from './palette.mjs';
import { paintWeights } from '../../v0.0.1190/art/paint.mjs';

const pad4 = (n) => (n + 3) & ~3;
const ORDER = Object.keys(MATERIALS);
const q4 = (v) => Math.round(v * 1e4) / 1e4 || 0;

export function writeModelGlb(model, nodeExtras, assetExtras) {
  const chunks = [], views = [], accessors = [];
  let length = 0;
  const view = (buf, target) => {
    const start = pad4(length);
    if (start > length) chunks.push(Buffer.alloc(start - length));
    chunks.push(buf);
    length = start + buf.length;
    views.push({ buffer: 0, byteOffset: start, byteLength: buf.length, target });
    return views.length - 1;
  };
  const accessor = (bufferView, componentType, count, type, extra = {}) => accessors.push({ bufferView, componentType, count, type, ...extra }) - 1;
  const names = [...model.parts.keys()].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const [bottom, top] = model.bounds();
  const height = Math.max(0.0001, top[1] - bottom[1]);
  const primitives = names.map((name, material) => {
    const part = model.parts.get(name), count = part.pos.length / 3;
    const pos = Float32Array.from(part.pos, q4), nrm = new Float32Array(part.nrm.length);
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(part.nrm[i], part.nrm[i + 1], part.nrm[i + 2]) || 1;
      for (let k = 0; k < 3; k++) nrm[i + k] = q4(part.nrm[i + k] / l);
    }
    const rgba = Buffer.alloc(count * 4, 255);
    const paint = paintWeights(MATERIALS[name].lit, MATERIALS[name].glow);
    for (let i = 0; i < count; i++) {
      const h = Math.max(0, Math.min(1, (pos[i * 3 + 1] - bottom[1]) / height));
      const up = (nrm[i * 3 + 1] + 1) * 0.5;
      rgba.set(paint(h, up), i * 4);
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[i + k]); max[k] = Math.max(max[k], pos[i + k]); }
    const wide = count > 65535, idx = wide ? Uint32Array.from(part.idx) : Uint16Array.from(part.idx);
    return {
      attributes: {
        POSITION: accessor(view(Buffer.from(pos.buffer), 34962), 5126, count, 'VEC3', { min, max }),
        NORMAL: accessor(view(Buffer.from(nrm.buffer), 34962), 5126, count, 'VEC3'),
        COLOR_0: accessor(view(rgba, 34962), 5121, count, 'VEC4', { normalized: true }),
      },
      indices: accessor(view(Buffer.from(idx.buffer), 34963), wide ? 5125 : 5123, idx.length, 'SCALAR'),
      material,
      mode: 4,
    };
  });
  const json = {
    asset: { version: '2.0', generator: 'Tervain tools/vale-kit', extras: assetExtras },
    scene: 0,
    scenes: [{ name: model.id, nodes: [0] }],
    nodes: [{ name: model.id, mesh: 0, extras: nodeExtras }],
    meshes: [{ name: model.id, primitives }],
    materials: names.map(gltfMaterial),
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: pad4(length) }],
  };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc(pad4(text.length) - text.length, 0x20)]);
  const bin = Buffer.concat([...chunks, Buffer.alloc(pad4(length) - length)]);
  const out = Buffer.alloc(12 + 8 + text.length + 8 + bin.length);
  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(text.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  text.copy(out, 20);
  out.writeUInt32LE(bin.length, 20 + text.length);
  out.writeUInt32LE(0x004e4942, 24 + text.length);
  bin.copy(out, 28 + text.length);
  return out;
}
