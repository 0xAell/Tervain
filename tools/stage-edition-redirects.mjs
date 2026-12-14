#!/usr/bin/env node
/**
 * Stages clean canonical `0.0.x` alias and legacy URL redirect stubs inside the
 * assembled GitHub Pages site directory (`dist/`) so `/v0.0.1146/`, `/v0.0.1188/`,
 * earlier `/v0.0.1/`..`/v0.0.5/`, and archival `/v0.1/`..`/v0.4/` bookmarks resolve
 * cleanly without 404s while preserving query strings and hashes.
 */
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const distDir = path.resolve(process.argv[2] ?? 'dist');
  const count = stageEditionRedirects(distDir).length;
  console.log(`stage-edition-redirects: wrote ${count} redirect stubs under ${path.basename(distDir)}/`);
}
