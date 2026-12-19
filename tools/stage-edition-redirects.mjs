#!/usr/bin/env node
/**
 * Stages clean canonical `0.0.x` alias and legacy URL redirect stubs inside the
 * assembled GitHub Pages site directory (`dist/`) so `/v0.0.1146/`, `/v0.0.1188/`,
 * earlier `/v0.0.1/`..`/v0.0.5/`, and archival `/v0.1/`..`/v0.4/` bookmarks resolve
 * cleanly without 404s while preserving query strings and hashes.
 */
import { editionIndex } from './edition-index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const EDITION_REDIRECTS = [
  { from: 'v0.0.1146/index.html', to: '../', label: 'Tervain 0.0.1146 · Bellwether Vale' },
  { from: 'v0.0.1188/index.html', to: '../v0.0.1190/solo.html', label: 'Tervain 0.0.1188 · Rillbank Commons' },
  { from: 'v0.0.1/index.html', to: '../', label: 'Tervain 0.0.1146 · Bellwether Vale' },
  { from: 'v0.0.2/index.html', to: '../v0.0.1150/', label: 'Tervain 0.0.1150 · The Grey Strand' },
  { from: 'v0.0.3/index.html', to: '../v0.0.1190/', label: 'Tervain 0.0.1190 · The Witness Roads' },
  { from: 'v0.0.3/solo.html', to: '../v0.0.1190/solo.html', label: 'Tervain 0.0.1188 · Rillbank Commons' },
  { from: 'v0.0.4/index.html', to: '../v0.0.1189/', label: 'Tervain 0.0.1189 · The Wandering Isle' },
  { from: 'v0.0.5/index.html', to: '../v0.0.1191/', label: 'Tervain 0.0.1191 · The Sundered Accord' },
  { from: 'v0.1/index.html', to: '../', label: 'Tervain 0.0.1146 · Bellwether Vale' },
  { from: 'v0.2/index.html', to: '../v0.0.1150/', label: 'Tervain 0.0.1150 · The Grey Strand' },
  { from: 'v0.3/index.html', to: '../v0.0.1190/', label: 'Tervain 0.0.1190 · The Witness Roads' },
  { from: 'v0.3/solo.html', to: '../v0.0.1190/solo.html', label: 'Tervain 0.0.1188 · Rillbank Commons' },
  { from: 'v0.4/index.html', to: '../v0.0.1189/', label: 'Tervain 0.0.1189 · The Wandering Isle' },
];

export function redirectHtml(to, label) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="refresh" content="0; url=${to}" />
    <meta name="robots" content="noindex" />
    <title>Redirecting to ${label}</title>
    <script>
      const next = new URL(${JSON.stringify(to)}, location.href);
      next.search = location.search;
      next.hash = location.hash;
      location.replace(next.href);
    </script>
  </head>
  <body style="background:#172221;color:#f1dfbc;font:16px/1.5 Georgia,serif;padding:2rem">
    <p>Redirecting to <a href="${to}" style="color:#e6c792">${label}</a>…</p>
  </body>
</html>
`;
}

export function stageEditionRedirects(distDir) {
  const written = [];
  for (const entry of EDITION_REDIRECTS) {
    const filePath = path.join(distDir, entry.from);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, redirectHtml(entry.to, entry.label), 'utf8');
    written.push(entry.from);
  }
  return written;
}

// Each world has its own stable edition number, but all were built at the
// revision emitted by the root Vite build. Rillbank shares the Witness Roads
// package, so its stamp belongs in the alias folder, never the shared folder.
export function stageEditionVersions(distDir) {
  const ledger = JSON.parse(fs.readFileSync(new URL('../docs/production/version-ledger.json', import.meta.url), 'utf8'));
  const root = JSON.parse(fs.readFileSync(path.join(distDir, 'version.json'), 'utf8'));
  const editions = editionIndex(ledger);
  if (!root.revision || root.version !== editions.find(({ folder }) => folder === '/')?.version) {
    throw new Error('Root version.json must identify the Bellwether Vale edition and source revision.');
  }
  const seen = new Set();
  for (const { version, route, folder, entryHtml = 'index.html' } of editions) {
    if (!/^0\.0\.[1-9]\d*$/.test(version) || seen.has(version)) {
      throw new Error(`Invalid or duplicate edition version: ${version}`);
    }
    seen.add(version);
    const dir = folder === '/' ? '' : `${folder}/`;
    const entry = `${dir}${entryHtml}`;
    const expectedRoute = `/Tervain/${dir}${entryHtml === 'index.html' ? '' : entryHtml}`;
    const canonical = path.join(distDir, `v${version}`);
    if (route !== expectedRoute || !fs.existsSync(path.join(distDir, entry)) || !fs.existsSync(path.join(canonical, 'index.html'))) {
      throw new Error(`Edition ${version} is missing its play route or canonical address (${route}).`);
    }
    const stamp = { version, revision: root.revision, route };
    fs.writeFileSync(path.join(canonical, 'version.json'), `${JSON.stringify(stamp)}\n`, 'utf8');
  }
  return seen.size;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const distDir = path.resolve(process.argv[2] ?? 'dist');
  const count = stageEditionRedirects(distDir).length;
  const versions = stageEditionVersions(distDir);
  console.log(`Staged ${count} redirects and ${versions} edition manifests in ${path.basename(distDir)}/`);
}
