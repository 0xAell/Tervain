/** A portable Studio from the same versioned catalog, with no server or CDN. Node 24. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { build } from 'vite';
import { resolveRepoAssetUrl } from '../src/urls.ts';

const root = await fs.realpath(fileURLToPath(new URL('../../', import.meta.url)));
const editor = path.join(root, 'editor');
const out = path.resolve(process.argv[2] ?? path.join(editor, 'dist/Character Studio.html'));
if (!out.endsWith('.html') || out === path.join(editor, 'index.html')) throw Error('Choose an output HTML file.');
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const catalog = JSON.parse(await fs.readFile(path.join(editor, 'src/generated/catalog.json'), 'utf8'));
const files = [catalog.residentMotion, ...catalog.assets, ...catalog.icons, ...catalog.handTools];
const paths = [
  ...new Set(files.flatMap((item) => (item.rigPath ? [item.repoPath, item.rigPath] : [item.repoPath]))),
].sort();
const types = new Map([
  ['.glb', 'model/gltf-binary'],
  ['.png', 'image/png'],
  ['.json', 'application/json'],
]);
let revision = 'local';
try {
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  revision = git('rev-parse', '--short=9', 'HEAD') + (git('status', '--porcelain') ? '-local' : '');
} catch {
  /* Source archive. */
}
const bundle = await build({
  root: editor,
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  base: './',
  define: {
    __EDITOR_REPO_BASE__: JSON.stringify(''),
    __GAME_VERSION__: JSON.stringify(pkg.version),
    __SOURCE_REVISION__: JSON.stringify(revision),
  },
  build: {
    write: false,
    cssCodeSplit: false,
    target: 'es2022',
    modulePreload: false,
    lib: { entry: path.join(editor, 'src/main.ts'), formats: ['es'], fileName: 'studio' },
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const output = [bundle].flat().flatMap((b) => b.output);
if (
  output.length !== 1 ||
  output[0].type !== 'chunk' ||
  output[0].imports.length ||
  output[0].dynamicImports.length
) {
  throw Error('The Studio bundle has external dependencies.');
}
const js = output[0].code.replace(/<\/script/gi, '<\\/script');
const css = await fs.readFile(path.join(editor, 'src/styles.css'), 'utf8');
const template = await fs.readFile(path.join(editor, 'index.html'), 'utf8');
const page = template
  .replace(
    'href="../" title="Return to Bellwether Vale"',
    'href="./' + encodeURIComponent(path.basename(out)) + '" title="Reset Studio"'
  )
  .replace(
    'href="../history/" title="Version archive">Archive',
    'href="https://0xaell.github.io/Tervain/showcase/" target="_blank" rel="noopener" title="Online archive">Archive ↗'
  )
  .replace('<link rel="stylesheet" href="./src/styles.css">', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="./src/main.ts"></script>', '')
  .replace(/<\/body>\s*<\/html>\s*$/, '');
if (page.includes('./src/') || page.includes('</html>')) throw Error('Check the Studio HTML template.');

// Stream inert packets one at a time. The browser materializes a Blob only when
// a model is selected. A missing or redirected source must not leave a partial build.
await fs.mkdir(path.dirname(out), { recursive: true });
const tmp = out + '.' + process.pid + '.tmp';
const handle = await fs.open(tmp, 'wx');
const hash = createHash('sha256');
async function write(text) {
  hash.update(text);
  await handle.writeFile(text);
}
try {
  try {
    await write(page);
    for (const relative of paths) {
      resolveRepoAssetUrl(relative);
      const type = types.get(path.extname(relative));
      const actual = await fs.realpath(path.join(root, relative));
      if (!type || actual !== path.join(root, relative) || !actual.startsWith(root + path.sep))
        throw Error('Invalid source ' + relative);
      const data = await fs.readFile(actual);
      if (data.subarray(0, 42).toString().startsWith('version https://git-lfs.github.com/'))
        throw Error('Missing Git LFS content ' + relative);
      await write(
        '<script id="packed:' +
          encodeURIComponent(relative) +
          '" type="' +
          type +
          '">' +
          data.toString('base64') +
          '</script>\n'
      );
    }
    await write('<script type="module">' + js + '</script>\n</body>\n</html>\n');
  } finally {
    await handle.close();
  }
  await fs.rename(tmp, out);
} catch (error) {
  await fs.unlink(tmp).catch(() => {});
  throw error;
}
console.log(revision, catalog.assets.length, 'models,', paths.length, 'files, SHA-256', hash.digest('hex'));
