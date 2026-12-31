import * as THREE from 'three';
import { disposeSceneResources } from '../../src/presentation/disposeScene';
import { FacePreview, inspectLocalUrl } from './face';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ResidentJoint } from '../../src/presentation/npc/residentRig';
import {
  axialToWorld,
  BoundsAndEmitterLayer,
  createHumanScaleReference,
  HexFootprintLayer,
  TreadmillFloor,
  worldToAxial,
} from './overlays';
import {
  bindExternalResidentRig,
  createGltfLoader,
  extractExistingResidentRestPose,
  loadResidentMotionLibrary,
  retargetResidentClipForEditor,
} from './rigRetarget';
import type {
  AnimationReadout,
  BoneInspectionEntry,
  CameraViewPreset,
  CatalogAsset,
  CatalogData,
  HexTile,
  HexTileType,
  LightPresetId,
  LoopModeId,
  MeasuredAssetStats,
  ShaderDiagnosticMode,
} from './types';
import { resolveRepoAssetUrl } from './urls';

// Each load has its own GLTFLoader and resource graph. Keep the stage, shared
// motion library and persistent overlays outside the retired model's scene.
function retireModel(root: THREE.Object3D | null): void {
  if (!root) return;
  const retired = new THREE.Scene();
  retired.add(root);
  disposeSceneResources(retired, () => {});
}

interface LightPresetSpec {
  label: string;
  background: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunElevationDeg: number;
  fillColor: number;
  fillIntensity: number;
  exposure: number;
  emittersActive: boolean;
}

export const LIGHT_PRESETS: Record<LightPresetId, LightPresetSpec> = {
  morning: {
    label: 'Bellwether Morning',
    background: 0x15272e,
    fogColor: 0x15272e,
    fogDensity: 0.012,
    hemiSky: 0xbde0ee,
    hemiGround: 0x4b5b47,
    hemiIntensity: 1.05,
    sunColor: 0xffe4b8,
    sunIntensity: 2.55,
    sunElevationDeg: 34,
    fillColor: 0x76b3c2,
    fillIntensity: 0.65,
    exposure: 1.08,
    emittersActive: false,
  },
  noon: {
    label: 'High Noon Clear',
    background: 0x182c34,
    fogColor: 0x182c34,
    fogDensity: 0.008,
    hemiSky: 0xdff1fa,
    hemiGround: 0x5c6852,
    hemiIntensity: 1.25,
    sunColor: 0xfff6e5,
    sunIntensity: 2.95,
    sunElevationDeg: 62,
    fillColor: 0x90c2d4,
    fillIntensity: 0.72,
    exposure: 1.05,
    emittersActive: false,
  },
  dusk: {
    label: 'Westbank Golden Dusk',
    background: 0x1c1d27,
    fogColor: 0x241f29,
    fogDensity: 0.015,
    hemiSky: 0xf0a672,
    hemiGround: 0x2c3c42,
    hemiIntensity: 0.88,
    sunColor: 0xff8d47,
    sunIntensity: 2.75,
    sunElevationDeg: 14,
    fillColor: 0x4c7e8e,
    fillIntensity: 0.68,
    exposure: 1.12,
    emittersActive: true,
  },
  night: {
    label: 'Rillford Lantern Night',
    background: 0x0b141c,
    fogColor: 0x0b141c,
    fogDensity: 0.018,
    hemiSky: 0x45688c,
    hemiGround: 0x152026,
    hemiIntensity: 0.55,
    sunColor: 0x8db6e8,
    sunIntensity: 0.85,
    sunElevationDeg: 42,
    fillColor: 0x2b4d66,
    fillIntensity: 0.38,
    exposure: 1.16,
    emittersActive: true,
  },
  grotto: {
    label: 'Under-Spring Grotto',
    background: 0x08151b,
    fogColor: 0x091820,
    fogDensity: 0.02,
    hemiSky: 0x5be8d8,
    hemiGround: 0x261a38,
    hemiIntensity: 0.95,
    sunColor: 0x7af5e3,
    sunIntensity: 1.45,
    sunElevationDeg: 48,
    fillColor: 0xb07cff,
    fillIntensity: 1.15,
    exposure: 1.18,
    emittersActive: true,
  },
  studio: {
    label: 'Neutral Technical Studio',
    background: 0x111b20,
    fogColor: 0x111b20,
    fogDensity: 0,
    hemiSky: 0xe6eef2,
    hemiGround: 0x434d52,
    hemiIntensity: 1.2,
    sunColor: 0xffffff,
    sunIntensity: 2.35,
    sunElevationDeg: 46,
    fillColor: 0x9ec0cc,
    fillIntensity: 0.95,
    exposure: 1.0,
    emittersActive: false,
  },
};

interface PreparedClipEntry {
  authored: THREE.AnimationClip;
  inPlace: THREE.AnimationClip;
  cycleMetres: number;
}

export interface EditorStageCallbacks {
  onAssetLoaded?: (asset: CatalogAsset, stats: MeasuredAssetStats) => void;
  onAnimationTick?: (readout: AnimationReadout) => void;
  onFootprintChanged?: (tiles: HexTile[]) => void;
  onError?: (message: string) => void;
}

export class EditorStage {
  readonly catalog: CatalogData;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  private readonly callbacks: EditorStageCallbacks;
  private readonly hemiLight = new THREE.HemisphereLight(0xbde0ee, 0x4b5b47, 1.05);
  private readonly sunLight = new THREE.DirectionalLight(0xffe4b8, 2.55);
  private readonly fillLight = new THREE.DirectionalLight(0x76b3c2, 0.65);
  private readonly torchLight = new THREE.PointLight(0xff9d47, 0, 9.5, 1.6);
  private readonly torchOrb: THREE.Mesh;

  private readonly treadmill = new TreadmillFloor();
  private readonly hexLayer = new HexFootprintLayer(5);
  private readonly boundsLayer = new BoundsAndEmitterLayer();
  private readonly humanRef = createHumanScaleReference();
  private readonly boneMarker = new THREE.AxesHelper(0.18);

  private readonly primaryAnchor = new THREE.Group();
  private readonly referenceAnchor = new THREE.Group();
  private skeletonHelper: THREE.SkeletonHelper | null = null;
  private readonly wireOverlays = new Set<THREE.Mesh>();
  private wireMaterial: THREE.MeshBasicMaterial | null = null;

  readonly face = new FacePreview();
  private activeAsset: CatalogAsset | null = null;
  private activeModelRoot: THREE.Object3D | null = null;
  private naturalBounds = new THREE.Box3();
  private naturalSize = new THREE.Vector3(1, 1, 1);
  private measuredStats: MeasuredAssetStats | null = null;
  private originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private rigBones: THREE.Bone[] = [];
  private boneRestQuats = new Map<THREE.Bone, THREE.Quaternion>();
  private selectedBoneIndex = -1;
  private bonePoseEulerDeg: [number, number, number] = [0, 0, 0];
  private residentRestPose: Map<ResidentJoint, { position: THREE.Vector3; quaternion: THREE.Quaternion }> | null = null;

  private mixer: THREE.AnimationMixer | null = null;
  private rawClips = new Map<string, THREE.AnimationClip>();
  private preparedClips = new Map<string, PreparedClipEntry>();
  private clipNames: string[] = [];
  private activeClipName = '';
  private currentAction: THREE.AnimationAction | null = null;
  private activeCycleMetres = 0;

  private isPlaying = true;
  private playbackSpeed = 1.0;
  private loopMode: LoopModeId = 'repeat';
  private inPlaceEnabled = true;
  private treadmillMps = 0;
  private fps = 30;

  private lightPreset: LightPresetId = 'morning';
  private sunAzimuthDeg = 42;
  private shaderMode: ShaderDiagnosticMode = 'lit';
  private showHexGrid = true;
  private showHumanScale = true;
  private showBounds = false;
  private showSkeleton = false;
  private turntableEnabled = false;
  private torchEnabled = false;
  private hexPaintEnabled = false;
  private hexBrush: HexTileType | 'erase' = 'hitbox';

  private targetHeightOverride: number | null = null;
  private userScaleMultiplier = 1.0;
  private yawDeg = 0;
  private positionOffset: [number, number, number] = [0, 0, 0];

  private attachedToolGroup: THREE.Object3D | null = null;
  private attachedToolId = '';
  private attachedToolHand: 'right' | 'left' = 'right';
  private toolPitchDeg = 0;
  private toolYawDeg = 0;

  private referenceAssetId = '';
  private loadToken = 0;
  private refLoadToken = 0;
  private toolLoadToken = 0;
  private rafId = 0;
  private lastClockMs = 0;
  private renderedFrames = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, catalog: CatalogData, callbacks: EditorStageCallbacks = {}) {
    this.catalog = catalog;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.05,
      300,
    );
    this.camera.position.set(2.9, 2.15, 3.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0.95, 0);
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 85;
    this.controls.maxPolarAngle = Math.PI * 0.495;

    // Lighting rig
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 65;
    const d = 10;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;

    this.torchOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffb86b }),
    );
    this.torchOrb.visible = false;
    this.torchLight.position.set(1.1, 1.55, 1.15);
    this.torchOrb.position.copy(this.torchLight.position);

    this.scene.add(
      this.hemiLight,
      this.sunLight,
      this.fillLight,
      this.torchLight,
      this.torchOrb,
      this.treadmill.group,
      this.hexLayer.group,
      this.boundsLayer.group,
      this.humanRef,
      this.primaryAnchor,
      this.referenceAnchor,
    );

    this.boneMarker.visible = false;
    (this.boneMarker.material as THREE.Material).depthTest = false;
    this.boneMarker.renderOrder = 999;
    this.scene.add(this.boneMarker);

    this.applyLightPreset('morning');
    this.humanRef.position.set(-1.15, 0, 0);

    // Hex tile click-to-paint handler
    this.renderer.domElement.addEventListener('pointerdown', (ev) => {
      this.pointerDownPos = { x: ev.clientX, y: ev.clientY };
    });
    this.renderer.domElement.addEventListener('pointerup', (ev) => {
      if (!this.hexPaintEnabled || ev.button !== 0) return;
      if (Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y) > 5) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        const { q, r } = worldToAxial(hit.x, hit.z);
        if (Math.abs(q) <= 8 && Math.abs(r) <= 8) {
          const updated = this.hexLayer.paintTile(q, r, this.hexBrush);
          this.callbacks.onFootprintChanged?.(updated);
        }
      }
    });

    const resizeObserver = new ResizeObserver(() => this.resize(container));
    resizeObserver.observe(container);
  }

  resize(container: HTMLElement): void {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  start(): void {
    if (this.rafId) return;
    this.lastClockMs = performance.now();
    const tick = (nowMs: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.1, Math.max(0, (nowMs - this.lastClockMs) / 1000));
      this.lastClockMs = nowMs;
      this.step(dt, nowMs);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  step(dt: number, nowMs = performance.now()): void {
    if (this.turntableEnabled && this.activeModelRoot) {
      this.primaryAnchor.rotation.y += dt * 0.45;
    }
    if (this.mixer && this.isPlaying) {
      this.mixer.update(dt * this.playbackSpeed);
    }
    this.applySelectedBonePoseOffset();

    const effectiveTreadmill = this.isPlaying ? this.treadmillMps * this.playbackSpeed : 0;
    this.treadmill.update(dt, effectiveTreadmill);

    if (this.torchEnabled) {
      const flicker = 2.4 + Math.sin(nowMs * 0.011) * 0.22 + Math.cos(nowMs * 0.019) * 0.14;
      this.torchLight.intensity = flicker;
    }

    if (this.selectedBoneIndex >= 0 && this.rigBones[this.selectedBoneIndex]) {
      const bone = this.rigBones[this.selectedBoneIndex]!;
      bone.updateWorldMatrix(true, false);
      this.boneMarker.position.setFromMatrixPosition(bone.matrixWorld);
      this.boneMarker.quaternion.setFromRotationMatrix(bone.matrixWorld);
      this.boneMarker.visible = true;
    } else {
      this.boneMarker.visible = false;
    }

    this.controls.update();
    this.face.draw(() => this.renderer.render(this.scene, this.camera));
    this.renderedFrames++;

    if (this.callbacks.onAnimationTick) {
      this.callbacks.onAnimationTick(this.getAnimationReadout());
    }
  }

  getRenderedFrames(): number {
    return this.renderedFrames;
  }

  getActiveAsset(): CatalogAsset | null {
    return this.activeAsset;
  }

  getMeasuredStats(): MeasuredAssetStats | null {
    return this.measuredStats;
  }

  getBoneList(): BoneInspectionEntry[] {
    const boneSet = new Set<THREE.Object3D>(this.rigBones);
    return this.rigBones.map((bone, index) => {
      let depth = 0;
      let cursor = bone.parent;
      while (cursor && boneSet.has(cursor)) {
        depth++;
        cursor = cursor.parent;
      }
      const parentName = bone.parent && boneSet.has(bone.parent) ? bone.parent.name || 'Bone' : null;
      return {
        index,
        name: bone.name || `Bone_${index}`,
        depth,
        parentName,
      };
    });
  }

  canBindResidentLibrary(): boolean {
    return this.residentRestPose !== null;
  }

  async loadCatalogAsset(asset: CatalogAsset, preferredClip?: string): Promise<MeasuredAssetStats> {
    const token = ++this.loadToken;
    try {
      const url = resolveRepoAssetUrl(asset.repoPath);
      const gltf = await createGltfLoader().loadAsync(url);
      if (token !== this.loadToken) {
        retireModel(gltf.scene);
        return this.measuredStats!;
      }

      let residentRest: Map<ResidentJoint, { position: THREE.Vector3; quaternion: THREE.Quaternion }> | null = null;
      if (asset.rigKind === 'resident-24' && asset.rigPath) {
        const bound = await bindExternalResidentRig(gltf.scene, asset.rigPath);
        if (token !== this.loadToken) {
          retireModel(gltf.scene);
          return this.measuredStats!;
        }
        residentRest = bound.rest;
      } else {
        residentRest = extractExistingResidentRestPose(gltf.scene);
      }

      await this.installPrimaryScene(asset, gltf.scene, gltf.animations ?? [], residentRest, preferredClip, token);
      return this.measuredStats!;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onError?.(`Failed to load ${asset.title}: ${msg}`);
      throw err;
    }
  }

  async loadLocalGlbBuffer(fileName: string, buffer: ArrayBuffer, example = false): Promise<{ asset: CatalogAsset; stats: MeasuredAssetStats }> {
    const token = ++this.loadToken;
    const loader = createGltfLoader();
    loader.manager = new THREE.LoadingManager().setURLModifier(inspectLocalUrl);
    const gltf = await loader.parseAsync(buffer, '');
    if (token !== this.loadToken) {
      retireModel(gltf.scene);
      throw new Error('Superseded by newer asset load');
    }
    const residentRest = extractExistingResidentRestPose(gltf.scene);
    const clipNames = (gltf.animations ?? []).map((clip, idx) => clip.name || `Clip_${idx + 1}`);
    const cleanId = `local-${fileName.replace(/\.(glb|gltf)$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    const customAsset: CatalogAsset = {
      id: cleanId,
      title: `${fileName} (Local Import)`,
      category: clipNames.length > 0 || residentRest ? 'heroes-cast' : 'props-tools',
      edition: 'Local Workspace Import',
      repoPath: `local/${fileName}`,
      rigKind: clipNames.length > 0 ? 'embedded' : 'static',
      targetHeight: null,
      slotName: fileName.replace(/\.(glb|gltf)$/i, ''),
      description: residentRest
        ? 'Imported local GLB with 24-joint Tervain resident rig detected — compatible with the 42-clip Resident Motion Library.'
        : 'Imported local GLB/glTF asset inspected client-side inside the Tervain lighting and hex grid workbench.',
      license: 'Local User Upload',
      bytes: buffer.byteLength,
      triangles: 0,
      vertices: 0,
      materials: 0,
      textures: 0,
      bones: 0,
      clips: clipNames,
      flags: { localImport: true },
    };

    if (example) {
      Object.assign(customAsset, {
        id: 'studio-bell-keeper', title: 'Bell Keeper', edition: 'Expression study',
        repoPath: 'editor/examples/Bell-Keeper.glb', license: 'Original Tervain studio example',
        description: 'Six Blender shape keys and one listening animation. Choose a shot to try an expression.',
      });
    }
    await this.installPrimaryScene(customAsset, gltf.scene, gltf.animations ?? [], residentRest, undefined, token);
    customAsset.triangles = this.measuredStats!.triangles;
    customAsset.vertices = this.measuredStats!.vertices;
    customAsset.materials = this.measuredStats!.materials;
    customAsset.textures = this.measuredStats!.textures;
    customAsset.bones = this.measuredStats!.bones;
    return { asset: customAsset, stats: this.measuredStats! };
  }

  /** Bind the 42-clip Tervain Resident Motion Library onto any loaded 24-joint character (including local Meshy GLBs!). */
  async bindResidentMotionToCurrentAsset(preferredClip = 'walk.quick'): Promise<string[]> {
    if (!this.activeModelRoot || !this.residentRestPose || !this.activeAsset) {
      throw new Error('Current asset does not expose the 24-joint Tervain resident skeleton.');
    }
    await loadResidentMotionLibrary(this.catalog.residentMotion.repoPath);
    this.rawClips.clear();
    this.preparedClips.clear();
    this.clipNames = this.catalog.residentMotion.clips.map((c) => c.name);
    this.activeAsset = {
      ...this.activeAsset,
      rigKind: 'resident-24',
      clips: [...this.clipNames],
    };
    const startClip = this.clipNames.includes(preferredClip) ? preferredClip : this.clipNames[0] ?? '';
    if (startClip) {
      await this.selectClip(startClip);
    }
    return this.clipNames;
  }

  private async installPrimaryScene(
    asset: CatalogAsset,
    modelRoot: THREE.Object3D,
    animations: readonly THREE.AnimationClip[],
    residentRest: Map<ResidentJoint, { position: THREE.Vector3; quaternion: THREE.Quaternion }> | null,
    preferredClip: string | undefined,
    token: number,
  ): Promise<void> {
    this.clearPrimaryScene();
    this.activeAsset = asset;
    this.activeModelRoot = modelRoot;
    this.face.bind(modelRoot);
    this.residentRestPose = residentRest;

    // Clone materials so diagnostic shader modes never mutate cached materials, and enable shadows.
    const bonesFound: THREE.Bone[] = [];
    const seenBones = new Set<THREE.Bone>();
    modelRoot.traverse((obj) => {
      if ((obj as THREE.Bone).isBone && !seenBones.has(obj as THREE.Bone)) {
        seenBones.add(obj as THREE.Bone);
        bonesFound.push(obj as THREE.Bone);
      }
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const cloneMat = (m: THREE.Material) => m.clone();
      const cloned = Array.isArray(mesh.material) ? mesh.material.map(cloneMat) : cloneMat(mesh.material);
      mesh.material = cloned;
      this.originalMaterials.set(mesh, cloned);
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        (mesh as THREE.SkinnedMesh).frustumCulled = false;
      }
    });

    this.rigBones = bonesFound;
    this.boneRestQuats.clear();
    for (const bone of bonesFound) {
      this.boneRestQuats.set(bone, bone.quaternion.clone());
    }
    this.selectedBoneIndex = -1;
    this.bonePoseEulerDeg = [0, 0, 0];

    this.primaryAnchor.rotation.set(0, 0, 0);
    this.primaryAnchor.position.set(0, 0, 0);
    this.primaryAnchor.scale.set(1, 1, 1);
    this.primaryAnchor.add(modelRoot);

    // Measure natural unscaled bind-pose bounds before any targetHeight scaling.
    modelRoot.updateMatrixWorld(true);
    // A combined morph AABB includes every possible target, so a moving
    // jaw can push the reported floor below a stationary pedestal.
    this.naturalBounds.setFromObject(modelRoot, this.face.available.length > 0);
    if (this.naturalBounds.isEmpty()) {
      this.naturalBounds.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
    }
    this.naturalBounds.getSize(this.naturalSize);

    this.targetHeightOverride = asset.targetHeight;
    this.userScaleMultiplier = 1.0;
    this.yawDeg = 0;
    this.positionOffset = [0, 0, 0];

    // Hex footprint & motivated emitters
    this.hexLayer.setFootprint(asset.footprint ?? []);

    // Animation setup
    this.mixer = new THREE.AnimationMixer(modelRoot);
    this.rawClips.clear();
    this.preparedClips.clear();

    if (asset.rigKind === 'resident-24' && residentRest) {
      // Pre-warm the 42-clip library so the initial clip plays immediately!
      await loadResidentMotionLibrary(this.catalog.residentMotion.repoPath);
      if (token !== this.loadToken) return;
      this.clipNames = this.catalog.residentMotion.clips.map((c) => c.name);
    } else {
      animations.forEach((clip, idx) => {
        const name = clip.name || `Clip_${idx + 1}`;
        const named = clip.clone();
        named.name = name;
        this.rawClips.set(name, named);
      });
      this.clipNames = [...this.rawClips.keys()];
    }

    this.applyTransformAndMeasure();
    this.rebuildSkeletonHelper();
    this.applyShaderMode(this.shaderMode);

    // Pick initial clip: URL preferredClip -> roleClips.walk / idle -> first clip
    const defaultClip =
      (preferredClip && this.clipNames.includes(preferredClip) ? preferredClip : '') ||
      (asset.roleClips?.walk && this.clipNames.includes(asset.roleClips.walk) ? asset.roleClips.walk : '') ||
      (asset.roleClips?.idle && this.clipNames.includes(asset.roleClips.idle) ? asset.roleClips.idle : '') ||
      this.clipNames.find((c) => /^(?:walk|idle)/i.test(c)) ||
      this.clipNames[0] ||
      '';

    if (defaultClip) {
      await this.selectClip(defaultClip);
    } else {
      this.activeClipName = '';
      this.currentAction = null;
      this.activeCycleMetres = 0;
    }

    if (token !== this.loadToken) return;
    // Re-attach hand tool if one was active and this new model has a hand bone
    if (this.attachedToolId) {
      await this.attachHandTool(this.attachedToolId, this.attachedToolHand).catch(() => {});
    }

    if (token !== this.loadToken) return;
    this.frameCameraToAsset('iso');
    this.callbacks.onAssetLoaded?.(asset, this.measuredStats!);
  }

  private clearPrimaryScene(): void {
    this.face.bind(null);
    if (this.mixer && this.activeModelRoot) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.activeModelRoot);
    }
    this.mixer = null;
    this.currentAction = null;
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose();
      this.skeletonHelper = null;
    }
    this.clearDiagnostics();
    ++this.toolLoadToken;
    retireModel(this.attachedToolGroup);
    this.attachedToolGroup = null;
    retireModel(this.activeModelRoot);
    this.originalMaterials.clear();
    this.rigBones = [];
    this.boneRestQuats.clear();
    this.activeModelRoot = null;
  }

  private applyTransformAndMeasure(): void {
    if (!this.activeModelRoot || !this.activeAsset) return;
    const natH = Math.max(1e-4, this.naturalSize.y);
    const baseScale =
      this.targetHeightOverride && this.targetHeightOverride > 0 ? this.targetHeightOverride / natH : 1.0;
    const finalScale = baseScale * this.userScaleMultiplier;

    this.activeModelRoot.scale.setScalar(finalScale);
    this.activeModelRoot.rotation.set(0, THREE.MathUtils.degToRad(this.yawDeg), 0);
    this.activeModelRoot.position.set(
      this.positionOffset[0],
      this.positionOffset[1],
      this.positionOffset[2],
    );
    this.activeModelRoot.updateMatrixWorld(true);

    const worldBox = new THREE.Box3().setFromObject(this.activeModelRoot, this.face.available.length > 0);
    const worldSize = worldBox.getSize(new THREE.Vector3());

    // Position 1.80 m human scale reference cleanly beside the left edge of the asset
    const marginX = Math.max(0.95, worldSize.x * 0.5 + 0.72);
    this.humanRef.position.set(-marginX, 0, 0);

    // Position reference comparison asset on the right edge if present
    if (this.referenceAnchor.children.length > 0) {
      const refBox = new THREE.Box3().setFromObject(this.referenceAnchor.children[0]!);
      const refWidth = Math.max(0.6, refBox.max.x - refBox.min.x);
      this.referenceAnchor.position.set(worldSize.x * 0.5 + refWidth * 0.5 + 0.95, 0, 0);
    }

    const preset = LIGHT_PRESETS[this.lightPreset];
    this.boundsLayer.updateBounds(worldBox, this.showBounds);
    this.boundsLayer.setEmitters(this.activeAsset.emitters ?? [], finalScale, preset.emittersActive);

    // Gather mesh, triangle, vertex, material, and texture telemetry
    let triangles = 0;
    let vertices = 0;
    let meshes = 0;
    let skinnedMeshes = 0;
    let hasVertexColors = false;
    const matSet = new Set<THREE.Material>();
    const texSet = new Set<THREE.Texture>();
    let maxTex = 0;

    this.activeModelRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || this.wireOverlays.has(mesh)) return;
      meshes++;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) skinnedMeshes++;
      const geom = mesh.geometry;
      const pos = geom.getAttribute('position');
      if (pos) vertices += pos.count;
      if (geom.index) triangles += Math.floor(geom.index.count / 3);
      else if (pos) triangles += Math.floor(pos.count / 3);
      if (geom.hasAttribute('color')) hasVertexColors = true;

      const orig = this.originalMaterials.get(mesh) ?? mesh.material;
      const mats = Array.isArray(orig) ? orig : [orig];
      for (const m of mats) {
        if (!m) continue;
        matSet.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
          const tex = rec[key] as THREE.Texture | undefined;
          if (tex?.isTexture) {
            texSet.add(tex);
            const img = tex.image as { width?: number; height?: number } | undefined;
            maxTex = Math.max(maxTex, img?.width ?? 0, img?.height ?? 0);
          }
        }
      }
    });

    this.measuredStats = {
      triangles,
      vertices,
      meshes,
      skinnedMeshes,
      materials: matSet.size,
      materialNames: [...matSet].map((m) => m.name || m.type),
      textures: texSet.size,
      maxTextureSize: maxTex,
      hasVertexColors,
      bones: this.rigBones.length,
      width: Number(worldSize.x.toFixed(3)),
      height: Number(worldSize.y.toFixed(3)),
      depth: Number(worldSize.z.toFixed(3)),
      minY: Number(worldBox.min.y.toFixed(3)),
      maxY: Number(worldBox.max.y.toFixed(3)),
      naturalHeight: Number(natH.toFixed(3)),
      appliedScale: Number(finalScale.toFixed(4)),
    };
  }

  private async prepareClipEntry(clipName: string): Promise<PreparedClipEntry> {
    const existing = this.preparedClips.get(clipName);
    if (existing) return existing;

    if (this.activeAsset?.rigKind === 'resident-24' && this.residentRestPose) {
      const library = await loadResidentMotionLibrary(this.catalog.residentMotion.repoPath);
      const authored = retargetResidentClipForEditor(library, this.residentRestPose, clipName, false);
      const inPlace = retargetResidentClipForEditor(library, this.residentRestPose, clipName, true);
      const entry: PreparedClipEntry = {
        authored: authored.clip,
        inPlace: inPlace.clip,
        cycleMetres: Number(inPlace.cycleMetres.toFixed(3)),
      };
      this.preparedClips.set(clipName, entry);
      return entry;
    }

    const raw = this.rawClips.get(clipName);
    if (!raw) throw new Error(`Animation clip not found: ${clipName}`);
    const { stripped, cycleMetres } = stripHorizontalRootDrift(raw);
    const entry: PreparedClipEntry = {
      authored: raw,
      inPlace: stripped,
      cycleMetres: Number((cycleMetres * (this.measuredStats?.appliedScale ?? 1)).toFixed(3)),
    };
    this.preparedClips.set(clipName, entry);
    return entry;
  }

  async selectClip(clipName: string): Promise<void> {
    if (!this.mixer || !clipName) return;
    const entry = await this.prepareClipEntry(clipName);
    const chosen = this.inPlaceEnabled ? entry.inPlace : entry.authored;
    this.mixer.stopAllAction();
    const action = this.mixer.clipAction(chosen);
    this.configureActionLoop(action);
    action.reset().play();
    action.paused = !this.isPlaying;
    this.currentAction = action;
    this.activeClipName = clipName;
    this.activeCycleMetres = entry.cycleMetres;
    this.mixer.update(0);
  }

  async crossfadeToClip(targetClipName: string, fadeDurationSec = 0.22): Promise<void> {
    if (!this.mixer || !targetClipName) return;
    if (!this.currentAction || targetClipName === this.activeClipName) {
      await this.selectClip(targetClipName);
      return;
    }
    const entry = await this.prepareClipEntry(targetClipName);
    const chosen = this.inPlaceEnabled ? entry.inPlace : entry.authored;
    const prevAction = this.currentAction;
    const nextAction = this.mixer.clipAction(chosen);
    this.configureActionLoop(nextAction);
    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    prevAction.crossFadeTo(nextAction, Math.max(0.02, fadeDurationSec), false);
    this.isPlaying = true;
    nextAction.paused = false;
    prevAction.paused = false;
    this.currentAction = nextAction;
    this.activeClipName = targetClipName;
    this.activeCycleMetres = entry.cycleMetres;
  }

  private configureActionLoop(action: THREE.AnimationAction): void {
    if (this.loopMode === 'once') {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else if (this.loopMode === 'pingpong') {
      action.setLoop(THREE.LoopPingPong, Infinity);
      action.clampWhenFinished = false;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
    }
  }

  setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (this.currentAction) {
      if (playing && this.loopMode === 'once' && this.currentAction.time >= this.currentAction.getClip().duration) {
        this.currentAction.reset().play();
      }
      this.currentAction.paused = !playing;
    }
  }

  togglePlaying(): boolean {
    this.setPlaying(!this.isPlaying);
    return this.isPlaying;
  }

  seekTime(seconds: number): void {
    if (!this.mixer || !this.currentAction) return;
    const dur = Math.max(1e-4, this.currentAction.getClip().duration);
    const clamped = Math.min(dur, Math.max(0, seconds));
    this.isPlaying = false;
    this.currentAction.paused = true;
    this.currentAction.time = clamped;
    this.mixer.update(0);
  }

  stepFrames(deltaFrames: number): void {
    if (!this.currentAction) return;
    const dur = Math.max(1e-4, this.currentAction.getClip().duration);
    const totalFrames = Math.max(1, Math.round(dur * this.fps));
    const currentFrame = Math.round(this.currentAction.time * this.fps);
    let nextFrame = currentFrame + deltaFrames;
    if (this.loopMode === 'repeat') {
      nextFrame = ((nextFrame % totalFrames) + totalFrames) % totalFrames;
    } else {
      nextFrame = Math.min(totalFrames, Math.max(0, nextFrame));
    }
    this.seekTime(Math.min(dur, nextFrame / this.fps));
  }

  setPlaybackSpeed(speed: number): void {
    this.playbackSpeed = Math.min(3.0, Math.max(0.05, speed));
  }

  setLoopMode(mode: LoopModeId): void {
    this.loopMode = mode;
    if (this.currentAction) {
      this.configureActionLoop(this.currentAction);
    }
  }

  async setInPlace(enabled: boolean): Promise<void> {
    this.inPlaceEnabled = enabled;
    if (this.activeClipName) {
      const prevTime = this.currentAction?.time ?? 0;
      const wasPlaying = this.isPlaying;
      await this.selectClip(this.activeClipName);
      if (this.currentAction) {
        this.currentAction.time = Math.min(this.currentAction.getClip().duration, prevTime);
        this.currentAction.paused = !wasPlaying;
        this.mixer?.update(0);
      }
      this.isPlaying = wasPlaying;
    }
  }

  setTreadmillSpeed(mps: number): void {
    this.treadmillMps = Math.max(0, Math.min(10, mps));
  }

  matchTreadmillToClipPace(): number {
    const readout = this.getAnimationReadout();
    const matched = readout.impliedPaceMps > 0.05 ? Number(readout.impliedPaceMps.toFixed(2)) : 1.75;
    this.setTreadmillSpeed(matched);
    return matched;
  }

  getAnimationReadout(): AnimationReadout {
    const clip = this.currentAction?.getClip() ?? null;
    const duration = clip ? Math.max(0, clip.duration) : 0;
    const time = this.currentAction && duration > 0 ? this.currentAction.time % (duration + 1e-5) : 0;
    const totalFrames = duration > 0 ? Math.max(1, Math.round(duration * this.fps)) : 0;
    const frame = duration > 0 ? Math.min(totalFrames, Math.round(time * this.fps)) : 0;
    const phase = duration > 0 ? time / duration : 0;
    const impliedPaceMps = duration > 0 && this.activeCycleMetres > 0 ? this.activeCycleMetres / duration : 0;
    return {
      clipName: this.activeClipName,
      clipList: this.clipNames,
      playing: this.isPlaying && Boolean(this.currentAction),
      duration,
      time,
      phase,
      frame,
      totalFrames,
      fps: this.fps,
      speed: this.playbackSpeed,
      loopMode: this.loopMode,
      inPlace: this.inPlaceEnabled,
      cycleMetres: this.activeCycleMetres,
      impliedPaceMps,
      treadmillMps: this.treadmillMps,
    };
  }

  // --- Lighting, Environment, Overlays & Shader Diagnostics ---

  applyLightPreset(presetId: LightPresetId): void {
    this.lightPreset = presetId;
    const spec = LIGHT_PRESETS[presetId];
    this.scene.background = new THREE.Color(spec.background);
    this.scene.fog =
      spec.fogDensity > 0 ? new THREE.FogExp2(spec.fogColor, spec.fogDensity) : null;
    this.hemiLight.color.setHex(spec.hemiSky);
    this.hemiLight.groundColor.setHex(spec.hemiGround);
    this.hemiLight.intensity = spec.hemiIntensity;
    this.sunLight.color.setHex(spec.sunColor);
    this.sunLight.intensity = spec.sunIntensity;
    this.fillLight.color.setHex(spec.fillColor);
    this.fillLight.intensity = spec.fillIntensity;
    this.renderer.toneMappingExposure = spec.exposure;
    this.updateSunDirection();
    this.boundsLayer.setEmitterLightsActive(spec.emittersActive);
  }

  setSunAzimuth(degrees: number): void {
    this.sunAzimuthDeg = degrees;
    this.updateSunDirection();
  }

  private updateSunDirection(): void {
    const spec = LIGHT_PRESETS[this.lightPreset];
    const az = THREE.MathUtils.degToRad(this.sunAzimuthDeg);
    const el = THREE.MathUtils.degToRad(spec.sunElevationDeg);
    const dist = 16;
    this.sunLight.position.set(
      Math.cos(el) * Math.sin(az) * dist,
      Math.sin(el) * dist,
      Math.cos(el) * Math.cos(az) * dist,
    );
    this.fillLight.position.set(-this.sunLight.position.x * 0.65, 6.5, -this.sunLight.position.z * 0.65);
  }

  setTorchEnabled(enabled: boolean): void {
    this.torchEnabled = enabled;
    this.torchLight.intensity = enabled ? 2.4 : 0;
    this.torchOrb.visible = enabled;
  }

  getOverlayFlags(): {
    hexGrid: boolean;
    humanScale: boolean;
    bounds: boolean;
    skeleton: boolean;
    turntable: boolean;
    torch: boolean;
  } {
    return {
      hexGrid: this.showHexGrid,
      humanScale: this.showHumanScale,
      bounds: this.showBounds,
      skeleton: this.showSkeleton,
      turntable: this.turntableEnabled,
      torch: this.torchEnabled,
    };
  }

  setHexGridVisible(visible: boolean): void {
    this.showHexGrid = visible;
    this.hexLayer.group.visible = visible;
  }

  setHumanScaleVisible(visible: boolean): void {
    this.showHumanScale = visible;
    this.humanRef.visible = visible;
  }

  setBoundsVisible(visible: boolean): void {
    this.showBounds = visible;
    this.applyTransformAndMeasure();
  }

  setSkeletonVisible(visible: boolean): void {
    this.showSkeleton = visible;
    this.rebuildSkeletonHelper();
  }

  setTurntableEnabled(enabled: boolean): void {
    this.turntableEnabled = enabled;
    if (!enabled) this.primaryAnchor.rotation.y = 0;
  }

  setHexPaintMode(enabled: boolean, brush: HexTileType | 'erase' = this.hexBrush): void {
    this.hexPaintEnabled = enabled;
    this.hexBrush = brush;
  }

  resetFootprintToCatalog(): HexTile[] {
    const tiles = this.activeAsset?.footprint ?? [];
    this.hexLayer.setFootprint(tiles);
    return this.hexLayer.getFootprint();
  }

  clearFootprint(): HexTile[] {
    this.hexLayer.setFootprint([]);
    return [];
  }

  getFootprint(): HexTile[] {
    return this.hexLayer.getFootprint();
  }

  private rebuildSkeletonHelper(): void {
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose();
      this.skeletonHelper = null;
    }
    if (!this.showSkeleton || !this.activeModelRoot || this.rigBones.length === 0) return;
    this.skeletonHelper = new THREE.SkeletonHelper(this.activeModelRoot);
    const mat = this.skeletonHelper.material as THREE.LineBasicMaterial;
    mat.depthTest = false;
    mat.transparent = true;
    mat.opacity = 0.88;
    this.skeletonHelper.renderOrder = 950;
    this.scene.add(this.skeletonHelper);
  }

  private clearDiagnostics(): void {
    // Overlay geometry and morph weights belong to the source mesh. Retire
    // only the extra pass, then restore all source texture maps before disposal.
    for (const overlay of this.wireOverlays) overlay.removeFromParent();
    this.wireOverlays.clear();
    this.wireMaterial?.dispose();
    this.wireMaterial = null;
    for (const [mesh, original] of this.originalMaterials) {
      if (mesh.material === original) continue;
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
      mesh.material = original;
    }
  }

  applyShaderMode(mode: ShaderDiagnosticMode): void {
    this.shaderMode = mode;
    this.clearDiagnostics();
    if (!this.activeModelRoot) return;

    for (const [mesh, original] of this.originalMaterials.entries()) {
      const restoreCloned = () =>
        Array.isArray(original) ? original.map((m) => m.clone()) : original.clone();

      if (mode === 'lit' || mode === 'lit-wire') {
        const mats = restoreCloned();
        for (const m of Array.isArray(mats) ? mats : [mats]) {
          if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = false;
        }
        mesh.material = mats;
      } else if (mode === 'wireframe') {
        mesh.material = new THREE.MeshBasicMaterial({
          color: 0x8ad6c4,
          wireframe: true,
        });
      } else if (mode === 'normals') {
        mesh.material = new THREE.MeshNormalMaterial({
          flatShading: false,
        });
      } else if (mode === 'vertex-color') {
        const hasCol = mesh.geometry.hasAttribute('color');
        mesh.material = new THREE.MeshBasicMaterial({
          color: hasCol ? 0xffffff : 0x56686e,
          vertexColors: hasCol,
        });
      } else if (mode === 'clay') {
        mesh.material = new THREE.MeshStandardMaterial({
          color: 0xd6cfc2,
          roughness: 0.84,
          metalness: 0.04,
        });
      }
    }

    if (mode === 'lit-wire') {
      this.wireMaterial = new THREE.MeshBasicMaterial({
        color: 0x102229,
        wireframe: true,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      // Toggle wireframe overlay on non-skinned meshes or second pass
      for (const [mesh] of this.originalMaterials.entries()) {
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = true;
          }
        } else {
          const overlay = new THREE.Mesh(mesh.geometry, this.wireMaterial);
          overlay.morphTargetInfluences = mesh.morphTargetInfluences;
          overlay.morphTargetDictionary = mesh.morphTargetDictionary;
          mesh.add(overlay);
          this.wireOverlays.add(overlay);
        }
      }
    }
  }

  // --- Bone Joint Inspection & Pose Stress-Testing ---

  selectBone(index: number): { name: string; worldPos: [number, number, number] } | null {
    // Restore previous bone to rest if we had manual pose sliders active without animation
    this.resetSelectedBonePose();
    if (index < 0 || index >= this.rigBones.length) {
      this.selectedBoneIndex = -1;
      this.boneMarker.visible = false;
      return null;
    }
    this.selectedBoneIndex = index;
    const bone = this.rigBones[index]!;
    bone.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    return {
      name: bone.name || `Bone_${index}`,
      worldPos: [Number(pos.x.toFixed(3)), Number(pos.y.toFixed(3)), Number(pos.z.toFixed(3))],
    };
  }

  setSelectedBonePoseOffset(pitchDeg: number, yawDeg: number, rollDeg: number): void {
    this.bonePoseEulerDeg = [pitchDeg, yawDeg, rollDeg];
    if (!this.isPlaying && this.mixer) {
      this.mixer.update(0);
    }
    this.applySelectedBonePoseOffset();
  }

  resetSelectedBonePose(): void {
    if (this.selectedBoneIndex >= 0 && this.rigBones[this.selectedBoneIndex]) {
      const bone = this.rigBones[this.selectedBoneIndex]!;
      const rest = this.boneRestQuats.get(bone);
      if (rest && !this.currentAction) {
        bone.quaternion.copy(rest);
      }
    }
    this.bonePoseEulerDeg = [0, 0, 0];
    if (this.mixer && !this.isPlaying) {
      this.mixer.update(0);
    }
  }

  private applySelectedBonePoseOffset(): void {
    if (this.selectedBoneIndex < 0 || !this.rigBones[this.selectedBoneIndex]) return;
    const [p, y, r] = this.bonePoseEulerDeg;
    if (Math.abs(p) < 1e-3 && Math.abs(y) < 1e-3 && Math.abs(r) < 1e-3) return;
    const bone = this.rigBones[this.selectedBoneIndex]!;
    if (!this.currentAction) {
      const rest = this.boneRestQuats.get(bone);
      if (rest) bone.quaternion.copy(rest);
    }
    const delta = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(p),
        THREE.MathUtils.degToRad(y),
        THREE.MathUtils.degToRad(r),
        'XYZ',
      ),
    );
    bone.quaternion.multiply(delta);
  }

  // --- Hand-Socket Prop Attachment ---

  async attachHandTool(toolId: string, hand: 'right' | 'left' = 'right'): Promise<string | null> {
    const token = ++this.toolLoadToken;
    retireModel(this.attachedToolGroup);
    this.attachedToolGroup = null;
    this.attachedToolId = toolId;
    this.attachedToolHand = hand;
    if (!toolId) return null;

    const toolSpec = this.catalog.handTools.find((t) => t.id === toolId);
    if (!toolSpec) throw new Error(`Unknown hand tool: ${toolId}`);
    const handBone = findHandBone(this.rigBones, hand);
    if (!handBone) {
      return null;
    }

    const gltf = await createGltfLoader().loadAsync(resolveRepoAssetUrl(toolSpec.repoPath));
    if (token !== this.toolLoadToken) {
      retireModel(gltf.scene);
      return null;
    }

    const holder = new THREE.Group();
    holder.name = `AttachedTool_${toolId}`;
    const rawBox = new THREE.Box3().setFromObject(gltf.scene);
    const rawHeight = Math.max(1e-3, rawBox.max.y - rawBox.min.y);
    // Compensate for the character root's appliedScale so the tool stays at real human metre size!
    const parentScale = Math.max(1e-3, this.measuredStats?.appliedScale ?? 1);
    const desiredMetres = toolSpec.targetHeight ?? rawHeight;
    const localScale = desiredMetres / rawHeight / parentScale;
    gltf.scene.scale.setScalar(localScale);
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
      }
    });
    holder.add(gltf.scene);
    this.attachedToolGroup = holder;
    this.updateAttachedToolOrientation();
    handBone.add(holder);
    return handBone.name;
  }

  setAttachedToolAngles(pitchDeg: number, yawDeg: number): void {
    this.toolPitchDeg = pitchDeg;
    this.toolYawDeg = yawDeg;
    this.updateAttachedToolOrientation();
  }

  private updateAttachedToolOrientation(): void {
    if (!this.attachedToolGroup) return;
    this.attachedToolGroup.rotation.set(
      THREE.MathUtils.degToRad(this.toolPitchDeg),
      THREE.MathUtils.degToRad(this.toolYawDeg),
      0,
    );
  }

  // --- Side-by-Side Comparison Asset ---

  async setReferenceAsset(assetId: string): Promise<void> {
    const token = ++this.refLoadToken;
    for (const child of [...this.referenceAnchor.children]) retireModel(child);
    this.referenceAssetId = assetId;
    if (!assetId) return;

    const spec = this.catalog.assets.find((a) => a.id === assetId);
    if (!spec) return;
    const gltf = await createGltfLoader().loadAsync(resolveRepoAssetUrl(spec.repoPath));
    if (token !== this.refLoadToken) {
      retireModel(gltf.scene);
      return;
    }

    const box = new THREE.Box3().setFromObject(gltf.scene);
    const natH = Math.max(1e-3, box.max.y - box.min.y);
    if (spec.targetHeight && spec.targetHeight > 0) {
      gltf.scene.scale.setScalar(spec.targetHeight / natH);
    }
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    this.referenceAnchor.add(gltf.scene);
    this.applyTransformAndMeasure();
  }

  getReferenceAssetId(): string {
    return this.referenceAssetId;
  }

  // --- Transform & Slot JSON Export ---

  setTransformOverrides(opts: {
    targetHeight?: number | null;
    scaleMultiplier?: number;
    yawDeg?: number;
    offset?: [number, number, number];
  }): MeasuredAssetStats | null {
    if (opts.targetHeight !== undefined) this.targetHeightOverride = opts.targetHeight;
    if (opts.scaleMultiplier !== undefined) this.userScaleMultiplier = Math.max(0.05, opts.scaleMultiplier);
    if (opts.yawDeg !== undefined) this.yawDeg = opts.yawDeg;
    if (opts.offset !== undefined) this.positionOffset = opts.offset;
    this.applyTransformAndMeasure();
    return this.measuredStats;
  }

  getTransformOverrides(): {
    targetHeight: number | null;
    scaleMultiplier: number;
    yawDeg: number;
    offset: [number, number, number];
  } {
    return {
      targetHeight: this.targetHeightOverride,
      scaleMultiplier: this.userScaleMultiplier,
      yawDeg: this.yawDeg,
      offset: [...this.positionOffset] as [number, number, number],
    };
  }

  buildSlotExportJson(customSlotKey?: string): string {
    const asset = this.activeAsset;
    if (!asset) return '{}';
    const slotKey =
      (customSlotKey && customSlotKey.trim()) ||
      asset.slotName ||
      asset.id.replace(/^(?:wr-world-|wr-|kit-|vale-npc-|vale-flora-|vale-furniture-|vale-fauna-|strand-)/, '');
    const height = Number((this.measuredStats?.height ?? asset.targetHeight ?? 1).toFixed(3));
    const yawRad = Number(THREE.MathUtils.degToRad(this.yawDeg).toFixed(4));
    const footprint = this.hexLayer.getFootprint();

    const record: Record<string, unknown> = {
      source: asset.repoPath,
      height,
    };
    if (Math.abs(yawRad) > 1e-4) {
      record.yaw = yawRad;
    }
    if (this.positionOffset.some((v) => Math.abs(v) > 1e-4)) {
      record.offset = this.positionOffset.map((v) => Number(v.toFixed(3)));
    }
    if (asset.roleClips && Object.keys(asset.roleClips).length > 0) {
      record.clips = asset.roleClips;
    } else if (this.clipNames.length > 0) {
      const inferred: Record<string, string> = {};
      for (const [role, rx] of [
        ['idle', /^idle/i],
        ['walk', /^walk/i],
        ['run', /^run/i],
        ['talk', /^(?:talk|point)/i],
        ['work', /^work/i],
        ['strike', /^(?:cut|fight\.attack|attack)/i],
        ['down', /^(?:fall|dead|fight\.dead)/i],
      ] as const) {
        const match = this.clipNames.find((c) => rx.test(c));
        if (match) inferred[role] = match;
      }
      if (Object.keys(inferred).length > 0) record.clips = inferred;
    }
    if (asset.emitters?.length) {
      record.emitters = asset.emitters;
    }
    if (footprint.length > 0) {
      record.footprint = footprint.map((tile) => ({
        q: tile.q,
        r: tile.r,
        type: tile.type,
        worldXz: (() => {
          const p = axialToWorld(tile.q, tile.r);
          return [Number(p.x.toFixed(3)), Number(p.z.toFixed(3))];
        })(),
      }));
    }

    return JSON.stringify({ [slotKey]: record }, null, 2);
  }

  // --- Camera Framing & Screenshot Capture ---

  frameCameraToAsset(preset: CameraViewPreset = 'iso'): void {
    const h = Math.max(0.45, this.measuredStats?.height ?? 1.8);
    const w = Math.max(0.45, this.measuredStats?.width ?? 1.0);
    const d = Math.max(0.45, this.measuredStats?.depth ?? 1.0);
    const span = Math.max(h, w * 1.15, d * 1.15);
    const targetY = Math.max(0.25, (this.measuredStats?.minY ?? 0) + h * 0.48);
    const dist = Math.max(1.5, span * 1.65);

    this.controls.target.set(0, targetY, 0);
    if (preset === 'front') {
      this.camera.position.set(0, targetY + span * 0.14, dist * 1.18);
    } else if (preset === 'right') {
      this.camera.position.set(dist * 1.18, targetY + span * 0.14, 0);
    } else if (preset === 'top') {
      this.camera.position.set(0.01, targetY + dist * 1.45, 0.01);
    } else if (preset === 'eye') {
      this.controls.target.set(0, 1.55, 0);
      this.camera.position.set(0.65, 1.68, Math.max(1.8, dist * 0.85));
    } else {
      this.camera.position.set(dist * 0.76, targetY + dist * 0.48, dist * 0.92);
    }
    this.controls.update();
  }

  captureScreenshotDataUrl(): string {
    this.face.draw(() => this.renderer.render(this.scene, this.camera));
    return this.renderer.domElement.toDataURL('image/png');
  }
}

/** Remove horizontal root/pelvis translation drift from an embedded clip and return its implied stride metres. */
function stripHorizontalRootDrift(clip: THREE.AnimationClip): {
  stripped: THREE.AnimationClip;
  cycleMetres: number;
} {
  const cloned = clip.clone();
  const rootTrack = cloned.tracks.find(
    (t) =>
      t.name.endsWith('.position') &&
      /(?:^|:|\/)(?:Hips|Root|pelvis|root|Armature)(?:\.position)$/i.test(t.name),
  );
  if (!rootTrack || rootTrack.times.length < 2) {
    return { stripped: cloned, cycleMetres: 0 };
  }
  const vals = rootTrack.values;
  const count = rootTrack.times.length;
  const x0 = vals[0]!;
  const z0 = vals[2]!;
  const xEnd = vals[(count - 1) * 3]!;
  const zEnd = vals[(count - 1) * 3 + 2]!;
  const drift = Math.hypot(xEnd - x0, zEnd - z0);
  if (drift < 0.04) {
    return { stripped: cloned, cycleMetres: 0 };
  }
  const dur = Math.max(1e-5, clip.duration);
  for (let i = 0; i < count; i++) {
    const frac = Math.min(1, rootTrack.times[i]! / dur);
    vals[i * 3] = vals[i * 3]! - (xEnd - x0) * frac;
    vals[i * 3 + 2] = vals[i * 3 + 2]! - (zEnd - z0) * frac;
  }
  return { stripped: cloned, cycleMetres: drift };
}

function findHandBone(bones: readonly THREE.Bone[], side: 'right' | 'left'): THREE.Bone | null {
  const patterns =
    side === 'right'
      ? [
          /^RightHand$/i,
          /^mixamorig:RightHand$/i,
          /^hand[._-]?r$/i,
          /^handslot[._-]?r$/i,
          /^wrist[._-]?r$/i,
          /right.*hand/i,
          /arm_lower[._-]?r$/i,
          /forearm[._-]?r$/i,
        ]
      : [
          /^LeftHand$/i,
          /^mixamorig:LeftHand$/i,
          /^hand[._-]?l$/i,
          /^handslot[._-]?l$/i,
          /^wrist[._-]?l$/i,
          /left.*hand/i,
          /arm_lower[._-]?l$/i,
          /forearm[._-]?l$/i,
        ];
  for (const rx of patterns) {
    const match = bones.find((b) => rx.test(b.name));
    if (match) return match;
  }
  return null;
}
