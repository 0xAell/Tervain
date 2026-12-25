import type { Mesh, Object3D } from 'three';
import type { MeasuredAssetStats } from './types';

const channels = ['brows', 'eyes', 'jaw'] as const;
export type Channel = (typeof channels)[number];
type Target = {
  channel: Channel;
  shape: 'lift' | 'lower' | 'close' | 'open';
  weights: number[];
  index: number;
  saved: number;
};

// Require known shapes. Matching "eye" or "mouth" as substrings would drive
// unrelated controls on many production rigs.
function resolveShape(name: string): Pick<Target, 'channel' | 'shape'> | null {
  const key = name.toLowerCase().replace(/[._ -]/g, '');
  if (/^(eye)?blink(left|right|l|r)?$/.test(key)) return { channel: 'eyes', shape: 'close' };
  if (/^brow(inner|outer)?up(left|right|l|r)?$/.test(key)) return { channel: 'brows', shape: 'lift' };
  if (/^browdown(left|right|l|r)?$/.test(key)) return { channel: 'brows', shape: 'lower' };
  if (key === 'jawopen' || key === 'mouthopen') return { channel: 'jaw', shape: 'open' };
  return null;
}

export class FacePreview {
  private readonly targets: Target[] = [];
  private pose: Partial<Record<Channel, number>> = {};

  get available(): Channel[] {
    return channels.filter((channel) => this.targets.some((t) => t.channel === channel));
  }
  get browRange(): [number, number] {
    return [
      this.targets.some((t) => t.shape === 'lower') ? -1 : 0,
      this.targets.some((t) => t.shape === 'lift') ? 1 : 0,
    ];
  }
  bind(root: Object3D | null): void {
    this.targets.length = 0;
    this.clear();
    root?.traverse((object) => {
      const mesh = object as Mesh;
      const weights = mesh.morphTargetInfluences;
      if (!mesh.isMesh || !weights) return;
      const seen = new Set<number>();
      for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
        const shape = resolveShape(name);
        if (!shape || seen.has(index) || !Number.isInteger(index) || !Number.isFinite(weights[index])) continue;
        seen.add(index);
        this.targets.push({ ...shape, weights, index, saved: 0 });
      }
    });
  }

  set(channel: Channel, value: number): void {
    const min = channel === 'brows' ? -1 : 0;
    if (!Number.isFinite(value) || value < min || value > 1) throw Error('Invalid expression weight');
    this.pose[channel] = value;
  }

  clear(): void {
    this.pose = {};
  }

  // Temporarily layer a still on top of the current mixer output. Seeking and
  // switching clips must see the original weights, even if the renderer throws.
  draw(render: () => void): void {
    if (!this.targets.length) {
      render();
      return;
    }
    for (const t of this.targets) {
      t.saved = t.weights[t.index]!;
      const amount = this.pose[t.channel];
      if (amount === undefined) continue;
      t.weights[t.index] =
        t.shape === 'close' ? 1 - amount : t.shape === 'lower' ? Math.max(0, -amount) : Math.max(0, amount);
    }
    try {
      render();
    } finally {
      for (const t of this.targets) t.weights[t.index] = t.saved;
    }
  }
}

export function handoff(
  stats: Pick<MeasuredAssetStats, 'triangles' | 'bones' | 'skinnedMeshes'>,
  available: Channel[],
  resident: boolean,
  clips: number,
) {
  return {
    format: 'tervain.rig-check/1',
    triangles: stats.triangles,
    bones: stats.bones,
    skinnedMeshes: stats.skinnedMeshes,
    clips,
    body: resident
      ? 'Resident skeleton detected. Test a walk and both grips.'
      : stats.skinnedMeshes > 0
        ? 'Skinned mesh. Check the bind pose and bone mapping before retargeting.'
        : clips > 0
          ? 'Animation present without skinning. Inspect the object or morph tracks.'
          : 'Static mesh. For a moving character, bind an armature and check weights in Blender.',
    face: available.length
      ? 'Supported controls · ' + available.join(', ')
      : 'No supported facial keys. Add named shapes and export morph targets to preview a line.',
    supported: available,
    missing: channels.filter((c) => !available.includes(c)),
  };
}

// Local imports are self-contained. Three generates blob URLs for embedded
// images. A file may never instruct the inspector to fetch remote resources.
export function inspectLocalUrl(url: string): string {
  if (/^(data|blob):/i.test(url)) return url;
  throw Error('Choose a self-contained GLB with embedded buffers and textures.');
}
