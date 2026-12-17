import * as THREE from 'three';
import { createGltfLoader } from '../../src/presentation/assets/gltfLoader';
import {
  CENTRED_CLIPS,
  LOCOMOTION,
  residentMotionLibrary,
  retargetClip,
  type ResidentMotionLibrary,
  type RetargetedClip,
} from '../../src/presentation/npc/residentMotion';
import {
  installResidentRig,
  parseResidentRig,
  RESIDENT_JOINTS,
  residentRestPose,
  type ResidentBones,
  type ResidentJoint,
} from '../../src/presentation/npc/residentRig';
import { resolveRepoAssetUrl } from './urls';

export { createGltfLoader, RESIDENT_JOINTS };

let cachedMotionLibraryPromise: Promise<ResidentMotionLibrary> | null = null;

/** Load and cache the 42-clip Bellwether Vale resident motion library (`residents.glb`). */
export function loadResidentMotionLibrary(motionRepoPath: string): Promise<ResidentMotionLibrary> {
  if (!cachedMotionLibraryPromise) {
    const url = resolveRepoAssetUrl(motionRepoPath);
    cachedMotionLibraryPromise = createGltfLoader()
      .loadAsync(url)
      .then((gltf) => residentMotionLibrary(gltf))
      .catch((err) => {
        cachedMotionLibraryPromise = null;
        throw err;
      });
  }
  return cachedMotionLibraryPromise;
}

/** Bind a 24-joint Meshy JSON rig file (`rigs/<id>.json`) onto a loaded resident scene's skinned mesh. */
export async function bindExternalResidentRig(
  sceneRoot: THREE.Object3D,
  rigRepoPath: string,
): Promise<{ bones: ResidentBones; rest: Map<ResidentJoint, { position: THREE.Vector3; quaternion: THREE.Quaternion }> }> {
  const response = await fetch(resolveRepoAssetUrl(rigRepoPath));
  if (!response.ok) {
    throw new Error(`Failed to fetch resident rig (${response.status}): ${rigRepoPath}`);
  }
  const json = await response.json();
  const rigData = parseResidentRig(json);

  let targetMesh: THREE.SkinnedMesh | null = null;
  sceneRoot.traverse((obj) => {
    if (!targetMesh && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      targetMesh = obj as THREE.SkinnedMesh;
    }
  });
  if (!targetMesh) {
    throw new Error(`Expected a SkinnedMesh in resident model for ${rigRepoPath}`);
  }
  const { bones } = installResidentRig(targetMesh, rigData);
  return { bones, rest: residentRestPose(bones) };
}

/** Check whether an arbitrary imported GLTF scene already contains all 24 Meshy resident joints. */
export function extractExistingResidentRestPose(
  sceneRoot: THREE.Object3D,
): Map<ResidentJoint, { position: THREE.Vector3; quaternion: THREE.Quaternion }> | null {
  const bones = {} as Record<ResidentJoint, THREE.Bone>;
  for (const jointName of RESIDENT_JOINTS) {
    const found = sceneRoot.getObjectByName(jointName);
    if (!found || !(found as THREE.Bone).isBone) return null;
    bones[jointName] = found as THREE.Bone;
  }
  return residentRestPose(bones);
}

/** Retarget a named clip from `ResidentMotionLibrary` onto a target 24-joint rest pose. */
export function retargetResidentClipForEditor(
  library: ResidentMotionLibrary,
  targetRest: Map<ResidentJoint, { position: THREE.Vector3; quaternion: THREE.Quaternion }>,
  clipName: string,
  inPlace: boolean,
): RetargetedClip {
  const sourceClip = library.clips.get(clipName);
  if (!sourceClip) {
    throw new Error(`Resident motion clip not found: ${clipName}`);
  }
  const isLoco = LOCOMOTION.has(clipName);
  const shouldInPlace = inPlace && (isLoco || clipName.startsWith('walk.') || clipName.startsWith('run.'));
  const shouldCentre = CENTRED_CLIPS.has(clipName);
  return retargetClip(sourceClip, library.rest, targetRest, shouldInPlace, shouldCentre);
}
