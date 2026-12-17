export type AssetCategory =
  | 'heroes-cast'
  | 'hostiles-fauna'
  | 'trees-flora'
  | 'buildings'
  | 'props-tools'
  | 'grotto';

export type HexTileType = 'hitbox' | 'walkable' | 'perimeter';

export interface HexTile {
  q: number;
  r: number;
  type: HexTileType;
}

export interface EmitterSpec {
  kind: 'lantern' | 'window' | 'fire';
  position: [number, number, number];
  outward?: [number, number, number];
}

export interface AuthoredBounds {
  width: number;
  height: number;
  depth: number;
  minY: number;
}

export interface CatalogAsset {
  id: string;
  title: string;
  category: AssetCategory;
  edition: string;
  repoPath: string;
  rigKind: 'embedded' | 'resident-24' | 'static';
  rigPath?: string;
  targetHeight: number | null;
  slotName?: string;
  description: string;
  license: string;
  bytes: number;
  triangles: number;
  vertices: number;
  materials: number;
  textures: number;
  bones: number;
  clips: string[];
  roleClips?: Record<string, string>;
  footprint?: HexTile[];
  emitters?: EmitterSpec[];
  authoredBounds?: AuthoredBounds;
  flags: {
    meshopt?: boolean;
    tool?: boolean;
    waterline?: boolean;
    hover?: boolean;
    localImport?: boolean;
  };
}

export interface ResidentClipMeta {
  name: string;
  title: string;
  duration: number;
  frames: number;
  group: string;
}

export interface HandToolEntry {
  id: string;
  title: string;
  repoPath: string;
  targetHeight: number | null;
}

export interface PaletteSwatch {
  name: string;
  lit: string;
  shade: string;
  use: string;
}

export interface HudIconEntry {
  id: string;
  title: string;
  group: string;
  repoPath: string;
}

export interface CatalogData {
  schema: number;
  generatedBy: string;
  grid: {
    orientation: string;
    tileOuterRadius: number;
    tileInnerRadius: number;
    elevationStep: number;
    axial: string;
  };
  counts: {
    assets: number;
    animatedAssets: number;
    residentMotionClips: number;
    handTools: number;
    paletteSwatches: number;
    hudIcons: number;
  };
  residentMotion: {
    repoPath: string;
    clips: ResidentClipMeta[];
  };
  handTools: HandToolEntry[];
  palette: PaletteSwatch[];
  icons: HudIconEntry[];
  assets: CatalogAsset[];
}

export type LightPresetId = 'morning' | 'noon' | 'dusk' | 'night' | 'grotto' | 'studio';

export type ShaderDiagnosticMode =
  | 'lit'
  | 'lit-wire'
  | 'wireframe'
  | 'normals'
  | 'vertex-color'
  | 'clay';

export type LoopModeId = 'repeat' | 'once' | 'pingpong';

export type CameraViewPreset = 'iso' | 'front' | 'right' | 'top' | 'eye';

export interface BoneInspectionEntry {
  index: number;
  name: string;
  depth: number;
  parentName: string | null;
}

export interface MeasuredAssetStats {
  triangles: number;
  vertices: number;
  meshes: number;
  skinnedMeshes: number;
  materials: number;
  materialNames: string[];
  textures: number;
  maxTextureSize: number;
  hasVertexColors: boolean;
  bones: number;
  width: number;
  height: number;
  depth: number;
  minY: number;
  maxY: number;
  naturalHeight: number;
  appliedScale: number;
}

export interface AnimationReadout {
  clipName: string;
  clipList: string[];
  playing: boolean;
  duration: number;
  time: number;
  phase: number;
  frame: number;
  totalFrames: number;
  fps: number;
  speed: number;
  loopMode: LoopModeId;
  inPlace: boolean;
  cycleMetres: number;
  impliedPaceMps: number;
  treadmillMps: number;
}

export interface EditorUrlState {
  asset?: string;
  clip?: string;
  env?: LightPresetId;
  shader?: ShaderDiagnosticMode;
  speed?: number;
  hex?: boolean;
  human?: boolean;
  bounds?: boolean;
  skel?: boolean;
  ref?: string;
  tool?: string;
}
