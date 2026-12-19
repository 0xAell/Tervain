import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chapters, galleryText, getFrames } from './release-gallery.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = resolve(process.argv[2] || 'dist');
const out = join(base, 'showcase');
const github = 'https://github.com/0xAell/Tervain';
const source = join(root, 'showcase');
const read = (name) => readFileSync(name, 'utf8');
const esc = (t) =>
  t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const put = (path, to) => {
  if (!statSync(path).size) throw new Error('Empty asset ' + path);
  const target = join(out, to);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(path, target);
};

// Only copy assets named in the exhibit. Keep the rest of the art archive in Git.
const frames = getFrames();
if (read(join(root, 'docs/production/release-gallery.md')) !== galleryText(frames)) {
  throw new Error('Gallery needs a refresh. Run node tools/release-gallery.mjs --write');
}
const markup = frames
  .map((f) => {
    const { build, version, title, alt, note, tag, records, sha, chapter } = f;
    const image = 'media/releases/' + build + '.jpg';
    put(resolve(root, 'docs/production', f.source), image);
    const notes = f.study
      ? '<a class="link study" href="' +
        github +
        '/blob/main/docs/production/' +
        f.study +
        '">' +
        (f.study.startsWith('milestones/')
          ? 'Release notes'
          : f.study === 'field-study.md'
            ? 'Design study'
            : 'Edition guide') +
        ' ↗</a>'
      : records
          .map((file) => {
            const title = esc(tag ?? file.slice(0, -3));
            return (
              '<a class="link" href="' +
              github +
              '/blob/main/docs/production/releases/' +
              encodeURIComponent(file) +
              '">' +
              title +
              ' ↗</a>'
            );
          })
          .join(' ');
    return `<article class="plate" data-chapter="${chapter}" data-build="${build}">
    <a class="expand" href="${image}" aria-label="View ${version} · ${esc(title)}">
      <div class="still"><img loading="lazy" width="1280" height="720" src="${image}" alt="${esc(alt)}"></div>
      <div class="index">${version}　/　${esc(tag || (f.study ? 'Playable' : 'Development'))}</div>
      <h3>${esc(title)}</h3>
    </a>
    <div class="explanation">
      <p>${esc(note)}</p>
      <nav aria-label="Records for ${version}">${notes}<a class="link commit" href="${github}/commit/${sha}">${sha.slice(0, 8)} ↗</a></nav>
    </div>
  </article>`;
  })
  .join('\n');

const html = read(join(source, 'index.html'))
  .replace('<!--count-->', String(frames.length))
  .replace(
    '<!--chapters-->',
    chapters.map((c, i) => '<option value="' + i + '">' + esc(c.name) + '</option>').join(''),
  )
  .replace('<!--frames-->', () => markup);
for (const file of ['showcase.css', 'showcase.js']) put(join(source, file), file);

const edition = join(base, 'v0.0.1198');
const assetDir = join(edition, 'assets');
if (!statSync(join(edition, 'Tervain-The-Tidebound.html')).size)
  throw new Error('Build the standalone game before staging the gallery.');
const fonts = readdirSync(assetDir);
for (const name of [
  'fraunces-latin-wght-normal',
  'fraunces-latin-wght-italic',
  'nunito-sans-latin-wght-normal',
]) {
  const file = fonts.find((s) => s.startsWith(name + '-') && s.endsWith('.woff2'));
  if (!file) throw new Error('Missing font ' + name);
  put(join(assetDir, file), 'media/' + name + '.woff2');
}
const artwork = {
  tidebound: [
    ...['lantern', 'quay', 'market', 'arch'].flatMap((s) => ['1191-' + s + '.jpg', '1198-' + s + '.jpg']),
    'harbour.jpg',
    'hero.jpg',
    'preview.jpg',
    'freight.jpg',
    'millrest.jpg',
    'tidebound-poster.jpg',
    'tidebound.mp4',
    'tidebound.vtt',
  ],
  mill: ['mill-poster.jpg', 'mill.mp4', 'mill.vtt'],
  journeys: [
    'bellwether-vale.jpg',
    'grey-strand.jpg',
    'rillbank-commons.jpg',
    'wandering-isle.jpg',
    'witness-roads.jpg',
    'sundered-accord.jpg',
    'six-journeys-poster.jpg',
    'six-journeys.mp4',
    'six-journeys.vtt',
  ],
};
for (const [dir, names] of Object.entries(artwork)) {
  for (const name of names) put(join(root, 'docs/media', dir, name), 'media/' + dir + '/' + name);
}
writeFileSync(join(out, 'index.html'), html);
console.log('Staged three films, seven playable links and ' + frames.length + ' illustrated builds.');
