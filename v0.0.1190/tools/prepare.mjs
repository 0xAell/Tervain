import { execFileSync } from 'node:child_process';
import { readFile, mkdir, cp, readdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const repo = path.dirname(root);
const managed = path.join(root, '.runtime/managed');
const site = path.join(root, '.runtime/site');
// The SDK publishes fingerprinted filenames. Remove old output before staging a new version.
await rm(managed, { force: true, recursive: true });
execFileSync(
  process.env.DOTNET || 'dotnet',
  ['publish', path.join(root, 'client/Tervain.Client.csproj'), '-c', 'Release', '-o', managed],
  { stdio: 'inherit' },
);
await rm(site, { force: true, recursive: true });
await mkdir(path.join(site, 'runtime'), { recursive: true });
const framework = path.join(managed, 'wwwroot/_framework');
for (const f of await readdir(framework)) {
  if (!f.endsWith('.gz') && !f.endsWith('.br'))
    await cp(path.join(framework, f), path.join(site, 'runtime', f));
}
for (const name of await readdir(path.join(root, 'public'))) {
  if (name !== 'models')
    await cp(path.join(root, 'public', name), path.join(site, name), { recursive: true });
}
await mkdir(path.join(site, 'models'), { recursive: true });
const slots = JSON.parse(await readFile(path.join(root, 'models.json'), 'utf8'));
const manifest = {};
function verifyModel(bytes, key, clips) {
  if (
    bytes.length < 20 ||
    bytes.toString('ascii', 0, 4) !== 'glTF' ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length ||
    bytes.toString('ascii', 16, 20) !== 'JSON'
  )
    throw Error('Expected a complete glTF 2 binary for ' + key);
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  for (const clip of Object.values(clips ?? {})) {
    if (!model.animations?.some((a) => a.name === clip))
      throw Error(key + ' is missing its required ' + clip + ' clip');
  }
  if (!model.meshes?.length || !model.scenes?.length)
    throw Error('Model has no scene or mesh: ' + key);
  if (
    [...(model.images ?? []), ...(model.buffers ?? [])].some(
      (asset) => asset.uri && !asset.uri.startsWith('data:'),
    )
  )
    throw Error('Embed textures and buffers in the GLB for ' + key);
}
for (const [key, { source, ...options }] of Object.entries(slots)) {
  if (!(options.height > 0 && Number.isFinite(options.height)))
    throw Error('Invalid model height for ' + key);
  if (options.yaw !== undefined && !Number.isFinite(options.yaw))
    throw Error('Invalid model yaw for ' + key);
  if (
    source &&
    (!source.endsWith('.glb') ||
      !/^(public\/models\/|v0\.0\.1150\/public\/models\/|v0\.0\.1190\/public\/models\/|assets\/models\/vale-kit\/|v0\.0\.1190\/assets\/models\/glb\/)/.test(
        source,
      ) ||
      source.split('/').includes('..'))
  )
    throw Error('Invalid model source for ' + key);
  const url = source ? 'models/' + key + '.glb' : null;
  if (source) {
    const bytes = await readFile(path.join(repo, source));
    verifyModel(bytes, key, options.clips);
    await writeFile(path.join(site, url), bytes);
  }
  manifest[key] = { ...options, url };
}
await writeFile(path.join(site, 'models.json'), JSON.stringify(manifest));
await mkdir(path.join(site, 'audio'), { recursive: true });
await cp(
  path.join(repo, 'public/assets/audio/vale/bed-river.mp3'),
  path.join(site, 'audio/water.mp3'),
);
await cp(path.join(root, 'licenses'), path.join(site, 'licenses'), { recursive: true });
for (const file of ['model-licenses.html', 'model-licenses.json', 'world-audio-licenses.html'])
  await cp(path.join(repo, 'public', file), path.join(site, file));
await cp(path.join(repo, 'LICENSE-SCOPE.md'), path.join(site, 'licenses/Tervain-scope.md'));
await cp(path.join(repo, 'LICENSE'), path.join(site, 'licenses/Tervain-code.txt'));
