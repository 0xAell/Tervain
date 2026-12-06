import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Box3 } from 'three';
import art from '../art/vale.json' with { type: 'json' };
import { channels } from '../art/paint.mjs';
import { placeholder } from '../src/models.js';
import slots from '../models.json' with { type: 'json' };

const read = (path) => readFileSync(new URL(path, import.meta.url));
const kit = '../../assets/models/vale-kit/';
const blender = '../assets/models/';
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function checkPaint(file) {
  const bytes = read(file),
    jsonSize = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonSize));
  const binary = bytes.subarray(28 + jsonSize);
  for (const mesh of gltf.meshes)
    for (const primitive of mesh.primitives) {
      const m = gltf.materials[primitive.material];
      const name = m.name.startsWith('Vale_')
        ? m.name.slice(5)
        : art.blender[m.name.slice('M_Tervain_'.length)];
      const swatch = art.swatches[name],
        label = file + ' / ' + m.name;
      assert.ok(swatch, label);
      const { roughness, metalness } = art.finishes[swatch.finish];
      const pbr = m.pbrMetallicRoughness;
      assert.ok(Math.abs((pbr.roughnessFactor ?? 1) - roughness) < 0.001, label + ' roughness');
      assert.ok(Math.abs((pbr.metallicFactor ?? 1) - metalness) < 0.001, label + ' metal');
      const acc = gltf.accessors[primitive.attributes.COLOR_0];
      assert.ok(
        acc?.normalized && [5121, 5123].includes(acc.componentType),
        label + ' vertex paint',
      );
      const view = gltf.bufferViews[acc.bufferView],
        width = acc.componentType === 5121 ? 1 : 2;
      const offset = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
      const stride = view.byteStride ?? width * (acc.type === 'VEC4' ? 4 : 3);
      const target = channels(swatch.color);
      for (let i = 0; i < acc.count; i += Math.max(1, Math.floor(acc.count / 7))) {
        for (let channel = 0; channel < 3; channel++) {
          const at = offset + i * stride + channel * width;
          const value = width === 1 ? binary[at] / 255 : binary.readUInt16LE(at) / 65535;
          const actual = srgb(value * (pbr.baseColorFactor?.[channel] ?? 1));
          const floor = target[channel] * art.paint.foot * art.paint.underside;
          assert.ok(
            actual >= floor - 0.009 && actual <= target[channel] + 0.009,
            label + ' pigment',
          );
        }
      }
    }
  return gltf;
}

test('each exported model carries the Vale pigments and finishes and each cast rig retains its clips', () => {
  for (const model of JSON.parse(read(kit + 'kit.json')).models) checkPaint(kit + model.file);
  const scenery = JSON.parse(read(blender + 'manifest.json')).models;
  const cast = JSON.parse(read(blender + 'cast-manifest.json')).actors;
  for (const model of [...scenery, ...cast]) {
    const gltf = checkPaint(blender + model.glb.path);
    if (model.clips) {
      assert.equal(gltf.skins[0].joints.length, model.bones, model.id);
      assert.deepEqual(
        gltf.animations.map((clip) => clip.name).sort(),
        [...model.clips].sort(),
        model.id,
      );
      for (const primitive of gltf.meshes.flatMap((mesh) => mesh.primitives)) {
        assert.ok(
          primitive.attributes.JOINTS_0 !== undefined &&
            primitive.attributes.WEIGHTS_0 !== undefined,
          model.id,
        );
      }
    }
    for (const asset of [model.glb, model.fbx]) {
      const actual = createHash('sha256')
        .update(read(blender + asset.path))
        .digest('hex');
      assert.equal(actual, asset.sha256, asset.path);
    }
  }
  for (const slot of Object.values(slots).filter((s) =>
    s.source?.startsWith('v0.3/public/models/'),
  ))
    checkPaint('../../' + slot.source);
});

test('every procedural replacement has finite bounds and painted geometry', () => {
  for (const name of Object.keys(slots)) {
    const object = placeholder(name);
    const bounds = new Box3().setFromObject(object);
    assert.ok(!bounds.isEmpty() && Number.isFinite(bounds.max.y), name);
    object.traverse((mesh) => {
      if (!mesh.isMesh) return;
      assert.ok(mesh.geometry.hasAttribute('color') && mesh.material.vertexColors, name);
    });
  }
});

test('lanterns and windows recede in sunlight while fires stay readable', async () => {
  const { practicalStrength } = await import('../src/practical-lights.js');
  assert.ok(practicalStrength('window', 0) < practicalStrength('lantern', 0));
  assert.ok(practicalStrength('lantern', 0) < practicalStrength('fire', 0));
  for (const kind of ['window', 'lantern', 'fire']) {
    assert.ok(practicalStrength(kind, 0) < practicalStrength(kind, .5));
    assert.ok(practicalStrength(kind, .5) < practicalStrength(kind, 1));
    assert.equal(practicalStrength(kind, 1), 1);
  }
});
