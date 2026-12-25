import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { FacePreview, inspectLocalUrl, handoff } from '../../editor/src/face';

function head(names: string[]) {
  const mesh = new THREE.Mesh();
  mesh.morphTargetDictionary = Object.fromEntries(names.map((name, i) => [name, i]));
  mesh.morphTargetInfluences = names.map(() => 0.17);
  return mesh;
}

describe('GLB performance preview', () => {
  it('layers the supported channels across meshes for exactly one draw and restores the animated values', () => {
    const face = new FacePreview(),
      root = new THREE.Group();
    const left = head(['eyeBlink_L', 'browDownLeft', 'Smile', 'jaw_open']);
    const right = head(['EyeBlink.R', 'brow_inner_up', 'brow_down_R']);
    root.add(left, right);
    face.bind(root);
    expect(face.available).toEqual(['brows', 'eyes', 'jaw']);
    face.set('eyes', 0.3);
    face.set('brows', -0.8);
    face.set('jaw', 0.54);
    left.morphTargetInfluences![0] = 0.71;
    face.draw(() => {
      expect(left.morphTargetInfluences).toEqual([0.7, 0.8, 0.17, 0.54]);
      expect(right.morphTargetInfluences).toEqual([0.7, 0, 0.8]);
    });
    expect(left.morphTargetInfluences).toEqual([0.71, 0.17, 0.17, 0.17]);
    expect(() =>
      face.draw(() => {
        throw Error('interrupted');
      }),
    ).toThrow('interrupted');
    expect(right.morphTargetInfluences).toEqual([0.17, 0.17, 0.17]);
    face.clear();
    face.draw(() => expect(left.morphTargetInfluences![3]).toBe(0.17));
  });

  it('requires exact target aliases, valid weights, no stale pose and no implicit rig creation', () => {
    const face = new FacePreview();
    const jaw = head(['JawOpen', 'JawOpenWidth', 'EyeBlink_Joint']);
    face.bind(jaw);
    expect(face.available).toEqual(['jaw']);
    expect(() => face.set('jaw', NaN)).toThrow();
    expect(() => face.set('eyes', 2)).toThrow();
    face.set('jaw', 1);
    face.bind(jaw);
    face.draw(() => expect(jaw.morphTargetInfluences![0]).toBe(0.17));
    face.bind(new THREE.Group());
    expect(face.available).toHaveLength(0);
    expect(handoff({ triangles: 125000, bones: 0, skinnedMeshes: 0 }, face.available, false, 0).body).toMatch(
      /static/i,
    );
    expect(handoff({ triangles: 2, bones: 24, skinnedMeshes: 1 }, ['jaw'], true, 2).body).toMatch(/resident/i);
  });

  it('keeps local import dependencies self-contained', () => {
    for (const url of ['data:application/octet-stream;base64,AA==', 'blob:https://example.test/test'])
      expect(inspectLocalUrl(url)).toBe(url);
    for (const url of ['textures/a.png', 'https://example.test/a.glb', '//example.test/x', 'file:///x'])
      expect(() => inspectLocalUrl(url)).toThrow(/embedded/i);
  });
});
