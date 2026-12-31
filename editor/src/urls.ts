import type { EditorUrlState, LightPresetId, ShaderDiagnosticMode } from './types';

declare const __EDITOR_REPO_BASE__: string | undefined;

export const ALLOWED_REPO_PREFIXES = [
  'public/models/',
  'assets/models/vale-kit/',
  'v0.0.1190/assets/models/glb/',
  'v0.0.1190/public/',
  'v0.0.1150/public/models/',
] as const;

const VALID_ENVS = new Set<LightPresetId>(['morning', 'noon', 'dusk', 'night', 'grotto', 'studio']);
const VALID_SHADERS = new Set<ShaderDiagnosticMode>([
  'lit',
  'lit-wire',
  'wireframe',
  'normals',
  'vertex-color',
  'clay',
]);

/** Validate a repository-relative asset path and resolve it for either local preview or hosted GitHub Pages. */
export function resolveRepoAssetUrl(
  repoPath: string,
  repoBase = typeof __EDITOR_REPO_BASE__ === 'undefined' ? '' : __EDITOR_REPO_BASE__,
  pageUri = typeof document !== 'undefined' ? document.baseURI : 'http://127.0.0.1:4173/Tervain/editor/',
): string {
  const segments = repoPath.split('/');
  if (
    !repoPath ||
    /[\\?#]/.test(repoPath) ||
    repoPath.startsWith('/') ||
    segments.some((part) => {
      try {
        const decoded = decodeURIComponent(part);
        return !decoded || decoded === '.' || decoded === '..' || /[\\/:]/.test(decoded);
      } catch {
        return true;
      }
    })
  ) {
    throw new Error(`Invalid repository asset path: ${repoPath}`);
  }
  if (!ALLOWED_REPO_PREFIXES.some((prefix) => repoPath.startsWith(prefix))) {
    throw new Error(`Asset path is outside the editor's allowed collections: ${repoPath}`);
  }
  if (repoBase) {
    if (!/^https:\/\/raw\.githubusercontent\.com\/0xAell\/Tervain\/[0-9a-f]{40}\/$/.test(repoBase)) {
      throw new Error('Hosted editor asset delivery requires an immutable 40-character commit base URL.');
    }
    return new URL(repoPath, repoBase).href;
  }
  if (pageUri.startsWith('file:')) {
    // A portable Studio has no server. Decode only the assets requested, then
    // release the base64 text. The document owns each object URL for its lifetime.
    const packet = document.getElementById('packed:' + encodeURIComponent(repoPath));
    if (!(packet instanceof HTMLScriptElement)) throw new Error('Missing packed asset: ' + repoPath);
    if (!packet.dataset.url) {
      const binary = atob(packet.text);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      packet.dataset.url = URL.createObjectURL(new Blob([bytes], { type: packet.type }));
      packet.text = '';
    }
    return packet.dataset.url;
  }
  return new URL(`./__repo__/${repoPath}`, pageUri).href;
}

export function parseEditorUrlState(search: string): EditorUrlState {
  const params = new URLSearchParams(search);
  const state: EditorUrlState = {};
  const asset = params.get('asset')?.trim();
  if (asset) state.asset = asset;
  const clip = params.get('clip')?.trim();
  if (clip) state.clip = clip;
  const env = params.get('env')?.trim() as LightPresetId | undefined;
  if (env && VALID_ENVS.has(env)) state.env = env;
  const shader = params.get('shader')?.trim() as ShaderDiagnosticMode | undefined;
  if (shader && VALID_SHADERS.has(shader)) state.shader = shader;
  const speedRaw = params.get('speed');
  if (speedRaw !== null) {
    const speed = Number(speedRaw);
    if (Number.isFinite(speed) && speed >= 0.05 && speed <= 4) state.speed = speed;
  }
  if (params.has('hex')) state.hex = params.get('hex') !== '0';
  if (params.has('human')) state.human = params.get('human') !== '0';
  if (params.has('bounds')) state.bounds = params.get('bounds') !== '0';
  if (params.has('skel')) state.skel = params.get('skel') === '1';
  const ref = params.get('ref')?.trim();
  if (ref) state.ref = ref;
  const tool = params.get('tool')?.trim();
  if (tool) state.tool = tool;
  return state;
}

export function serializeEditorUrlState(state: EditorUrlState, baseHref: string): string {
  const url = new URL(baseHref);
  url.search = '';
  const p = url.searchParams;
  if (state.asset) p.set('asset', state.asset);
  if (state.clip) p.set('clip', state.clip);
  if (state.env && state.env !== 'morning') p.set('env', state.env);
  if (state.shader && state.shader !== 'lit') p.set('shader', state.shader);
  if (state.speed !== undefined && Math.abs(state.speed - 1) > 1e-3) p.set('speed', String(state.speed));
  if (state.hex === false) p.set('hex', '0');
  if (state.human === false) p.set('human', '0');
  if (state.bounds === true) p.set('bounds', '1');
  if (state.skel === true) p.set('skel', '1');
  if (state.ref) p.set('ref', state.ref);
  if (state.tool) p.set('tool', state.tool);
  return url.href;
}
