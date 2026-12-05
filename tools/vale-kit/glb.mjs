// Writes one model as a GLB 2.0 file: one node, one mesh, one primitive per palette material, positions and normals
// only. Numbers are rounded to a tenth of a millimetre so that the same model always gives the same bytes. A rigged
// model (rig.mjs) adds its joints and skin weights, its sockets and its animation clips.
import { MATERIALS, gltfMaterial } from './palette.mjs';
import { sampleClip, socketQuat } from './rig.mjs';

const pad4 = (n) => (n + 3) & ~3;
const ORDER = Object.keys(MATERIALS);
const q4 = (v) => Math.round(v * 1e4) / 1e4 || 0;
const q5 = (v) => Math.round(v * 1e5) / 1e5 || 0;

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
  const primitives = names.map((name, material) => {
    const part = model.parts.get(name), count = part.pos.length / 3;
    const pos = Float32Array.from(part.pos, q4), nrm = new Float32Array(part.nrm.length);
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(part.nrm[i], part.nrm[i + 1], part.nrm[i + 2]) || 1;
      for (let k = 0; k < 3; k++) nrm[i + k] = q4(part.nrm[i + k] / l);
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[i + k]); max[k] = Math.max(max[k], pos[i + k]); }
    const wide = count > 65535, idx = wide ? Uint32Array.from(part.idx) : Uint16Array.from(part.idx);
    const attributes = {
      POSITION: accessor(view(Buffer.from(pos.buffer), 34962), 5126, count, 'VEC3', { min, max }),
      NORMAL: accessor(view(Buffer.from(nrm.buffer), 34962), 5126, count, 'VEC3'),
    };
    if (model.joints) {
      // Weights as bytes out of 255 that sum to exactly 255, the heaviest taking the rounding; a joint whose share
      // rounds away is dropped.
      const wgt = new Uint8Array(part.wgt.length), jnt = Uint8Array.from(part.jnt);
      for (let i = 0; i < wgt.length; i += 4) {
        const w = [0, 1, 2, 3].map((k) => Math.round(part.wgt[i + k] * 255));
        w[0] += 255 - w.reduce((t, v) => t + v, 0);
        wgt.set(w, i);
        for (let k = 1; k < 4; k++) if (!w[k]) jnt[i + k] = 0;
      }
      attributes.JOINTS_0 = accessor(view(Buffer.from(jnt.buffer), 34962), 5121, count, 'VEC4');
      attributes.WEIGHTS_0 = accessor(view(Buffer.from(wgt.buffer), 34962), 5121, count, 'VEC4', { normalized: true });
    }
    return {
      attributes,
      indices: accessor(view(Buffer.from(idx.buffer), 34963), wide ? 5125 : 5123, idx.length, 'SCALAR'),
      material,
      mode: 4,
    };
  });
  if (!model.joints) {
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
    return pack(json, chunks, length);
  }

  // The skinned mesh is a root node of its own (a parent's transform would not move it); the joints hang from Root.
  const first = 1, socketsFrom = first + model.joints.length;
  const nodes = [{ name: model.id, mesh: 0, skin: 0, extras: nodeExtras }];
  for (const joint of model.joints) {
    const local = joint.parent === null ? joint.at : joint.at.map((v, k) => v - model.at(joint.parent)[k]);
    const children = [
      ...model.joints.flatMap((j, i) => (j.parent === joint.name ? [first + i] : [])),
      ...model.sockets.flatMap((s, i) => (s.joint === joint.name ? [socketsFrom + i] : [])),
    ];
    nodes.push({ name: joint.name, ...(local.some((v) => q4(v) !== 0) ? { translation: local.map(q4) } : {}), ...(children.length ? { children } : {}) });
  }
  for (const socket of model.sockets) {
    const q = socketQuat(socket), sign = q.w < 0 ? -1 : 1, rotation = [q.x, q.y, q.z, q.w].map((v) => q5(sign * v));
    nodes.push({ name: socket.name, translation: socket.at.map((v, k) => q4(v - model.at(socket.joint)[k])), ...(rotation.join() === '0,0,0,1' ? {} : { rotation }), extras: { socket: true } });
  }
  // Every joint is unrotated in the bind pose, so its inverse bind matrix only undoes its place.
  const ibm = new Float32Array(model.joints.length * 16);
  model.joints.forEach((j, i) => ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...j.at.map((v) => -q4(v)), 1], i * 16));
  const skins = [{ name: model.id, inverseBindMatrices: accessor(view(Buffer.from(ibm.buffer)), 5126, model.joints.length, 'MAT4'), joints: model.joints.map((_, i) => first + i), skeleton: first }];
  // Each clip's numbers share one buffer view: its key times, two keys for a track that holds still, then the tracks.
  // A track that holds still keeps two keys, and every joint that stays unrotated shares one of them.
  const animations = model.clips.map((clip) => {
    const { times, tracks } = sampleClip(model, clip);
    const floats = [], put = (values) => (floats.push(...values.map(q5)), (floats.length - values.length) * 4);
    const keys = put(times), still = put([times[0], times.at(-1)]), rest = put([0, 0, 0, 1, 0, 0, 0, 1]);
    const plan = tracks.map((track) => {
      const flat = track.values.flat().map(q5), width = track.values[0].length;
      const holds = flat.every((v, i) => v === flat[i % width]);
      if (holds && track.path === 'rotation' && flat.slice(0, 4).join() === '0,0,0,1') return { track, at: rest, count: 2 };
      return holds ? { track, at: put([...flat.slice(0, width), ...flat.slice(0, width)]), count: 2 } : { track, at: put(flat), count: track.values.length };
    });
    const bv = view(Buffer.from(Float32Array.from(floats).buffer));
    const input = accessor(bv, 5126, times.length, 'SCALAR', { byteOffset: keys, min: [q5(times[0])], max: [q5(times.at(-1))] });
    const input2 = accessor(bv, 5126, 2, 'SCALAR', { byteOffset: still, min: [q5(times[0])], max: [q5(times.at(-1))] });
    const outputs = new Map(), samplers = [], channels = [];
    for (const { track, at, count } of plan) {
      if (!outputs.has(at)) {
        outputs.set(at, samplers.length);
        samplers.push({ input: count === 2 ? input2 : input, output: accessor(bv, 5126, count, track.path === 'rotation' ? 'VEC4' : 'VEC3', { byteOffset: at }), interpolation: 'LINEAR' });
      }
      channels.push({ sampler: outputs.get(at), target: { node: first + track.joint, path: track.path } });
    }
    return { name: clip.name, channels, samplers, extras: { loop: clip.loop, seconds: clip.seconds } };
  });
  const json = {
    asset: { version: '2.0', generator: 'Tervain tools/vale-kit', extras: assetExtras },
    scene: 0,
    scenes: [{ name: model.id, nodes: [0, first] }],
    nodes,
    meshes: [{ name: model.id, primitives }],
    skins,
    animations,
    materials: names.map(gltfMaterial),
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: pad4(length) }],
  };
  return pack(json, chunks, length);
}

function pack(json, chunks, length) {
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
