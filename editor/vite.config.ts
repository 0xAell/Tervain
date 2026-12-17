import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import packageJson from '../package.json' with { type: 'json' };

const editorRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(editorRoot, '..');

const RAW_REPO_HOST = 'https://raw.githubusercontent.com/0xAell/Tervain/';

export const ALLOWED_EDITOR_REPO_PREFIXES = [
  'public/models/',
  'assets/models/vale-kit/',
  'v0.0.1190/assets/models/glb/',
  'v0.0.1190/public/',
  'v0.0.1150/public/models/',
] as const;

const MIME_BY_EXT: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

function sourceRevision(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', {
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
  } catch {
    return 'unknown';
  }
}

export function productionEditorRepoBase(
  command: string,
  mode: string,
  env: NodeJS.ProcessEnv,
): string {
  if (command !== 'build' || mode !== 'production' || env.GITHUB_ACTIONS !== 'true') {
    return '';
  }
  if (!/^[0-9a-fA-F]{40}$/.test(env.GITHUB_SHA ?? '')) {
    throw new Error(
      'A hosted production editor build requires a full 40-character GITHUB_SHA for repository asset delivery.',
    );
  }
  return `${RAW_REPO_HOST}${env.GITHUB_SHA!.toLowerCase()}/`;
}

function attachRepoAssetMiddleware(server: ViteDevServer | PreviewServer): void {
  server.middlewares.use((req, res, next) => {
    const rawUrl = req.url?.split('?')[0] ?? '';
    const marker = '/__repo__/';
    const idx = rawUrl.indexOf(marker);
    if (idx === -1) {
      next();
      return;
    }
    let relPath = '';
    try {
      relPath = decodeURIComponent(rawUrl.slice(idx + marker.length));
    } catch {
      res.statusCode = 400;
      res.end('Malformed asset path');
      return;
    }
    if (
      !relPath ||
      relPath.includes('\\') ||
      relPath.split('/').some((seg) => !seg || seg === '.' || seg === '..') ||
      !ALLOWED_EDITOR_REPO_PREFIXES.some((prefix) => relPath.startsWith(prefix))
    ) {
      res.statusCode = 403;
      res.end('Forbidden asset path');
      return;
    }
    const absolute = path.resolve(repoRoot, relPath);
    if (!absolute.startsWith(`${repoRoot}${path.sep}`) || !fs.existsSync(absolute)) {
      res.statusCode = 404;
      res.end('Asset not found');
      return;
    }
    const stat = fs.statSync(absolute);
    if (!stat.isFile()) {
      res.statusCode = 404;
      res.end('Not a file');
      return;
    }
    const ext = path.extname(absolute).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_BY_EXT[ext] ?? 'application/octet-stream');
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(absolute).pipe(res);
  });
}

function editorRepoBridgePlugin(): Plugin {
  return {
    name: 'tervain-editor-repo-bridge',
    configureServer(server) {
      attachRepoAssetMiddleware(server);
    },
    configurePreviewServer(server) {
      attachRepoAssetMiddleware(server);
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${JSON.stringify({
          name: 'tervain-editor',
          version: packageJson.version,
          revision: sourceRevision(),
          route: '/Tervain/editor/',
        })}\n`,
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const repoBase = productionEditorRepoBase(command, mode, process.env);
  return {
    root: editorRoot,
    base: command === 'build' ? './' : '/',
    plugins: [editorRepoBridgePlugin()],
    define: {
      __GAME_VERSION__: JSON.stringify(packageJson.version),
      __SOURCE_REVISION__: JSON.stringify(sourceRevision()),
      __EDITOR_REPO_BASE__: JSON.stringify(repoBase),
    },
    server: {
      host: '127.0.0.1',
      port: 5174,
      fs: {
        allow: [repoRoot],
      },
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
    },
    build: {
      outDir: path.resolve(editorRoot, 'dist'),
      emptyOutDir: true,
      target: 'es2023',
      chunkSizeWarningLimit: 1200,
    },
  };
});
