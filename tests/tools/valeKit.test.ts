import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
// @ts-expect-error Tool modules run directly in Node.
import { buildKit, CATALOGUE, KIT_DIR } from '../../tools/vale-kit/build.mjs';
// @ts-expect-error Tool modules run directly in Node.
import { HEX, UNIT, hexCentre } from '../../tools/vale-kit/kit.mjs';
// @ts-expect-error Tool modules run directly in Node.
import { MATERIALS } from '../../tools/vale-kit/palette.mjs';

// The Vale 3D kit (docs/art/vale-3d-kit.md): its files are exactly what tools/vale-kit/build.mjs writes, every model is
// one mesh in the shared palette, stands on the ground at its origin, and fits the grid it is laid out on. People and
// creatures are skinned to a rig and carry their clips, and their feet stay on the ground while the clips play.

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
type Built = { file: string; data: Buffer };
type Clip = { name: string; seconds: number; loop: boolean; stride?: number; seat?: number };
type Rig = { rig: string; joints: string[]; clips: Clip[]; sockets: string[]; capsule: { radius: number; height: number; axis?: string } };
type Entry = { id: string; category: string; triangles: number; materials: string[]; bounds: { min: number[]; max: number[] }; footprint: { q: number; r: number; type: string }[] | null; waterline?: boolean; hover?: boolean; rig?: Rig };

const files: Built[] = buildKit();
const catalogue = JSON.parse(files.find((f) => f.file.endsWith('kit.json'))!.data.toString()) as { models: Entry[]; grid: { tileOuterRadius: number } };

function gltf(data: Buffer) {
  expect(data.readUInt32LE(0)).toBe(0x46546c67);
  expect(data.readUInt32LE(8)).toBe(data.length);
  const length = data.readUInt32LE(12);
  return JSON.parse(data.subarray(20, 20 + length).toString());
}

/** Triangles each budget allows, by category: enough for chunky cel-shaded forms, small enough to place by the hundred. */
const BUDGET: Record<string, number> = { nature: 4000, stations: 2500, village: 6000, grotto: 4000, tools: 600, characters: 3500, npcs: 3500, enemies: 3500 };

/** A humanoid's joints: Unity's HumanBodyBones names under a root, so an avatar maps them without help. */
const HUMANOID = ['Root', 'Hips', 'Spine', 'Chest', 'Neck', 'Head', ...['Left', 'Right'].flatMap((s) => [`${s}UpperArm`, `${s}LowerArm`, `${s}Hand`, `${s}UpperLeg`, `${s}LowerLeg`, `${s}Foot`])];
const CLIPS: Record<string, string[]> = { humanoid: ['Idle', 'Walk', 'Run', 'Swing', 'Talk', 'Sit', 'Hit', 'Down'], quadruped: ['Idle', 'Walk', 'Run', 'Attack', 'Hit', 'Down'] };
const LOOPS = ['Idle', 'Walk', 'Run', 'Talk', 'Sit'];

type Gltf = {
  scenes: { nodes: number[] }[];
  nodes: { name: string; mesh?: number; skin?: number; translation?: number[]; rotation?: number[]; children?: number[]; extras?: Record<string, unknown> }[];
  meshes: { primitives: { attributes: Record<string, number>; material: number }[] }[];
  skins: { joints: number[]; inverseBindMatrices: number; skeleton: number }[];
  animations: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number }[]; extras: { loop: boolean; seconds: number } }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean; max?: number[] }[];
  bufferViews: { byteOffset: number }[];
};

/** A model's file read back: its JSON, and each accessor's numbers. */
function readGlb(data: Buffer) {
  const json = gltf(data) as Gltf, bin = 20 + data.readUInt32LE(12) + 8, cache = new Map<number, ArrayLike<number>>();
  const width: Record<string, number> = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 };
  const read = (index: number): ArrayLike<number> => {
    if (!cache.has(index)) {
      const a = json.accessors[index]!, start = bin + json.bufferViews[a.bufferView]!.byteOffset + (a.byteOffset ?? 0), n = a.count * width[a.type]!;
      const Type = a.componentType === 5126 ? Float32Array : a.componentType === 5121 ? Uint8Array : a.componentType === 5123 ? Uint16Array : Uint32Array;
      // A copy of the accessor's bytes, so that its numbers start on a boundary of their own size.
      cache.set(index, new Type(new Uint8Array(data.subarray(start, start + n * Type.BYTES_PER_ELEMENT)).buffer));
    }
    return cache.get(index)!;
  };
  return { json, read };
}

/** The lowest point of a skinned model at a moment of one of its clips, each vertex moved by its joints. */
function lowestAt(file: ReturnType<typeof readGlb>, clip: number, t: number) {
  const { json, read } = file, skin = json.skins[0]!, anim = json.animations[clip]!;
  const local = skin.joints.map((node) => ({ at: new THREE.Vector3().fromArray(json.nodes[node]!.translation ?? [0, 0, 0]), turn: new THREE.Quaternion() }));
  for (const channel of anim.channels) {
    const sampler = anim.samplers[channel.sampler]!, times = read(sampler.input), values = read(sampler.output), j = skin.joints.indexOf(channel.target.node);
    let i = 0;
    while (i < times.length - 2 && t > times[i + 1]!) i++;
    const u = Math.min(1, Math.max(0, (t - times[i]!) / (times[i + 1]! - times[i]!)));
    if (channel.target.path === 'rotation') local[j]!.turn.fromArray(values, i * 4).slerp(new THREE.Quaternion().fromArray(values, (i + 1) * 4), u);
    else local[j]!.at.fromArray(values, i * 3).lerp(new THREE.Vector3().fromArray(values, (i + 1) * 3), u);
  }
  const parent = new Map<number, number>();
  json.nodes.forEach((node, i) => node.children?.forEach((c) => parent.set(c, i)));
  const world: THREE.Matrix4[] = [], ibm = read(skin.inverseBindMatrices);
  skin.joints.forEach((node, j) => {
    const m = new THREE.Matrix4().compose(local[j]!.at, local[j]!.turn, new THREE.Vector3(1, 1, 1)), up = skin.joints.indexOf(parent.get(node) ?? -1);
    world[j] = up >= 0 ? world[up]!.clone().multiply(m) : m;
  });
  const moves = world.map((m, j) => m.clone().multiply(new THREE.Matrix4().fromArray(Array.from(ibm).slice(j * 16, j * 16 + 16))).elements);
  let lowest = Infinity;
  for (const primitive of json.meshes[0]!.primitives) {
    const pos = read(primitive.attributes.POSITION!), joints = read(primitive.attributes.JOINTS_0!), weights = read(primitive.attributes.WEIGHTS_0!);
    for (let v = 0; v < pos.length / 3; v++) {
      let y = 0;
      for (let k = 0; k < 4; k++) {
        const w = weights[v * 4 + k]! / 255, e = moves[joints[v * 4 + k]!]!;
        if (w) y += w * (e[1]! * pos[v * 3]! + e[5]! * pos[v * 3 + 1]! + e[9]! * pos[v * 3 + 2]! + e[13]!);
      }
      lowest = Math.min(lowest, y);
    }
  }
  return lowest;
}

const rigged = catalogue.models.filter((m) => m.rig);
const fileOf = (entry: Entry) => files.find((f) => f.file === `${KIT_DIR}/${entry.category}/${entry.id}.glb`)!.data;

describe('the Vale 3D kit', () => {
  it('is what the generator writes', () => {
    const stale = files.filter(({ file, data }) => !existsSync(join(root, file)) || !readFileSync(join(root, file)).equals(data)).map((f) => f.file);
    expect(stale, 'run node tools/vale-kit/build.mjs').toEqual([]);
    expect(files.length).toBe(CATALOGUE.length + 1);
  });

  it('lays out on the small hex tile of the BitCraft open-source code, in metres', () => {
    // HexMetrics.cs: OuterRadius = 10 / 3 world units; Player.prefab: an 8-unit capsule, here a 1.8 m person.
    expect(UNIT * 8).toBeCloseTo(1.8, 6);
    expect(HEX.outer).toBeCloseTo(0.75, 6);
    expect(HEX.inner).toBeCloseTo(0.75 * Math.sqrt(3) / 2, 5);
    expect(catalogue.grid.tileOuterRadius).toBeCloseTo(0.75, 4);
    // Pointy-top axial tiles: neighbours are one inner diameter apart.
    const [x, z] = hexCentre(1, 0), [x2, z2] = hexCentre(0, 1);
    expect(Math.hypot(x, z)).toBeCloseTo(2 * HEX.inner, 6);
    expect(Math.hypot(x2, z2)).toBeCloseTo(2 * HEX.inner, 6);
  });

  it('gives every model one mesh, a primitive per palette material, and nodes only for its joints and sockets', () => {
    for (const entry of catalogue.models) {
      const json = gltf(files.find((f) => f.file === `${KIT_DIR}/${entry.category}/${entry.id}.glb`)!.data);
      expect(json.nodes, entry.id).toHaveLength(entry.rig ? 1 + entry.rig.joints.length + entry.rig.sockets.length : 1);
      expect(json.meshes, entry.id).toHaveLength(1);
      expect(json.nodes[0].name).toBe(entry.id);
      expect(json.meshes[0].primitives.map((p: { material: number }) => p.material)).toEqual(entry.materials.map((_, i) => i));
      expect(json.materials.map((m: { name: string }) => m.name)).toEqual(entry.materials.map((m) => `Vale_${m}`));
      for (const name of entry.materials) expect(MATERIALS[name], `${entry.id}: ${name}`).toBeDefined();
      for (const m of json.materials) expect(m.extras.cel.lit).toMatch(/^#[0-9a-f]{6}$/);
      expect(json.nodes[0].extras.category).toBe(entry.category);
    }
  });

  it('keeps each model within its triangle budget', () => {
    for (const entry of catalogue.models) expect(entry.triangles, entry.id).toBeLessThanOrEqual(BUDGET[entry.category]!);
  });

  it('stands models on the ground or the water line at their origin, and tools at their grip', () => {
    for (const entry of catalogue.models) {
      const { min, max } = entry.bounds;
      if (entry.category === 'tools') {
        expect(min[1], entry.id).toBeLessThan(0);
        expect(max[1], entry.id).toBeGreaterThan(0);
        continue;
      }
      // Nothing floats, and nothing is sunk more than a rock's buried foot; what swims or floats has its origin on the
      // water and may reach below it.
      if (entry.hover) expect(min[1], entry.id).toBeGreaterThanOrEqual(0);
      else expect(min[1], entry.id).toBeLessThanOrEqual(0.02);
      expect(min[1], entry.id).toBeGreaterThan(entry.waterline ? -1.5 : -0.4);
      // People and creatures move about rather than take up tiles.
      if (entry.rig) expect(entry.footprint, entry.id).toBeNull();
      else expect(entry.footprint, entry.id).not.toBeNull();
    }
  });

  it('gives every placed model a footprint that is the same when mirrored in x', () => {
    for (const entry of catalogue.models.filter((m) => m.footprint)) {
      const tiles = new Set(entry.footprint!.map((t) => `${t.q},${t.r},${t.type}`));
      for (const t of entry.footprint!) expect(tiles.has(`${-t.q - t.r},${t.r},${t.type}`), `${entry.id} at ${t.q},${t.r}`).toBe(true);
    }
  });
});

describe('the Vale 3D kit’s people and creatures', () => {
  it('has the wanderer, the residents, their enemies and a beast', () => {
    const count = (category: string) => rigged.filter((m) => m.category === category).length;
    expect(count('characters')).toBeGreaterThanOrEqual(1);
    expect(count('npcs')).toBeGreaterThanOrEqual(10);
    expect(count('enemies')).toBeGreaterThanOrEqual(4);
    expect(rigged.map((m) => m.rig!.rig).sort()).toContain('quadruped');
    for (const entry of catalogue.models) expect(!!entry.rig, entry.id).toBe(['characters', 'npcs', 'enemies'].includes(entry.category));
  });

  it('skins each to one rig, its joints named for it and unturned at rest', () => {
    for (const entry of rigged) {
      const { json, read } = readGlb(fileOf(entry)), rig = entry.rig!, n = rig.joints.length;
      expect(json.skins, entry.id).toHaveLength(1);
      const skin = json.skins[0]!;
      expect(skin.joints).toEqual(rig.joints.map((_, i) => 1 + i));
      expect(skin.joints.map((i) => json.nodes[i]!.name)).toEqual(rig.joints);
      expect(skin.skeleton).toBe(1);
      expect(json.scenes[0]!.nodes).toEqual([0, 1]);
      expect(json.nodes[0]).toMatchObject({ name: entry.id, mesh: 0, skin: 0 });
      if (rig.rig === 'humanoid') expect([...rig.joints].sort()).toEqual([...HUMANOID].sort());
      for (const i of skin.joints) expect(json.nodes[i]!.rotation, `${entry.id} ${json.nodes[i]!.name}`).toBeUndefined();
      expect(json.accessors[skin.inverseBindMatrices]!.count).toBe(n);
      // Up to four joints a vertex, their weights as bytes that sum to exactly 255.
      for (const primitive of json.meshes[0]!.primitives) {
        const joints = read(primitive.attributes.JOINTS_0!), weights = read(primitive.attributes.WEIGHTS_0!);
        expect(json.accessors[primitive.attributes.WEIGHTS_0!]!.normalized).toBe(true);
        for (let v = 0; v < weights.length; v += 4) {
          expect(weights[v]! + weights[v + 1]! + weights[v + 2]! + weights[v + 3]!, entry.id).toBe(255);
          for (let k = 0; k < 4; k++) expect(joints[v + k]!).toBeLessThan(n);
        }
      }
    }
  });

  it('gives each the clips of its rig, looping cleanly where they loop, and its sockets and capsule', () => {
    for (const entry of rigged) {
      const { json, read } = readGlb(fileOf(entry)), rig = entry.rig!;
      expect(rig.clips.map((c) => c.name), entry.id).toEqual(CLIPS[rig.rig]);
      expect(json.animations.map((a) => a.name)).toEqual(rig.clips.map((c) => c.name));
      for (const [i, clip] of rig.clips.entries()) {
        const anim = json.animations[i]!;
        expect(clip.loop, `${entry.id} ${clip.name}`).toBe(LOOPS.includes(clip.name));
        expect(anim.extras).toEqual({ loop: clip.loop, seconds: clip.seconds });
        for (const channel of anim.channels) expect(channel.target.node).toBeGreaterThanOrEqual(1);
        for (const channel of anim.channels) expect(channel.target.node).toBeLessThanOrEqual(rig.joints.length);
        // Every joint is posed by every clip, and a loop's last key is its first.
        expect(new Set(anim.channels.filter((c) => c.target.path === 'rotation').map((c) => c.target.node)).size).toBe(rig.joints.length);
        for (const { sampler } of anim.channels) {
          const { input, output } = anim.samplers[sampler]!, times = read(input), values = read(output), w = values.length / times.length;
          expect(times[times.length - 1], `${entry.id} ${clip.name}`).toBeCloseTo(clip.seconds, 4);
          if (clip.loop) for (let k = 0; k < w; k++) expect(Math.abs(values[k]! - values[values.length - w + k]!), `${entry.id} ${clip.name}`).toBeLessThan(2e-3);
        }
      }
      const walk = rig.clips.find((c) => c.name === 'Walk')!, run = rig.clips.find((c) => c.name === 'Run')!;
      expect(walk.stride!).toBeGreaterThan(0.3);
      expect(run.stride! / run.seconds).toBeGreaterThan(walk.stride! / walk.seconds);
      if (rig.rig === 'humanoid') {
        // The seat a sitter needs is about the kit's bench, 0.425 m.
        expect(rig.clips.find((c) => c.name === 'Sit')!.seat!).toBeGreaterThan(0.38);
        expect(rig.clips.find((c) => c.name === 'Sit')!.seat!).toBeLessThan(0.48);
        expect(rig.sockets).toEqual(['Socket_LeftHand', 'Socket_RightHand']);
        for (const name of rig.sockets) {
          const i = json.nodes.findIndex((node) => node.name === name), hand = json.nodes.findIndex((node) => node.children?.includes(i));
          expect(json.nodes[i]!.extras).toEqual({ socket: true });
          expect(json.nodes[hand]!.name).toBe(name.replace('Socket_', ''));
        }
        expect(rig.capsule.height).toBeGreaterThanOrEqual(entry.bounds.max[1]!);
      }
      expect(rig.capsule.radius).toBeGreaterThan(0.3);
    }
  });

  it('keeps their feet on the ground while they stand, walk, work and sit, and lays them on it when they fall', () => {
    for (const entry of rigged) {
      const file = readGlb(fileOf(entry));
      for (const [c, anim] of file.json.animations.entries()) {
        const keys = Array.from(file.read(anim.samplers.map((s) => s.input).reduce((a, b) => (file.json.accessors[b]!.count > file.json.accessors[a]!.count ? b : a))));
        const lows = keys.map((t) => lowestAt(file, c, t)), at = `${entry.id} ${anim.name}`;
        // Nothing goes through the ground; something touches it at every moment but the run's strides off it.
        for (const low of lows) expect(low, at).toBeGreaterThan(anim.name === 'Down' ? -0.12 : -0.025);
        if (anim.name !== 'Run') for (const low of lows) expect(low, at).toBeLessThan(anim.name === 'Down' ? 0.05 : 0.025);
        else expect(Math.min(...lows), at).toBeLessThan(0.025);
      }
    }
  });
});
