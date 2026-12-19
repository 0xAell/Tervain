import {
  copyFileSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  mkdirSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { join, resolve, dirname, basename, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { marked } from 'marked';
const here = dirname(fileURLToPath(import.meta.url));
const repo = realpathSync(resolve(here, '../..'));
const build = resolve(repo, 'dist');
const milestone = '0.0.1199';
const edition = '0.0.1198',
  name = 'Tervain-Field-Edition-' + edition;
const destination = resolve(process.argv[2] || 'outputs', name);
const v = 'v' + edition;
const game = 'Tervain-The-Tidebound.html';
const gameRoot = 'https://0xaell.github.io/Tervain/';
const home = 'https://github.com/0xAell/Tervain';
const blob = home + '/blob/main/';
const sections = new Map([
  ['tools/field-edition/Contents.md', 'Contents'],
  ['docs/production/milestones/' + milestone + '.md', 'Milestone'],
  [v + '/README.md', 'Guide'],
  ['docs/production/field-study.md', 'Field-study'],
  ['docs/production/case-study.md', 'The-ferry'],
  ['docs/production/vertical-slice.md', 'The-Dry-Bell'],
  ['docs/production/review-2026-12.md', 'December-review'],
  ['docs/production/editions.md', 'Editions'],
  ['docs/production/versioning.md', 'Numbering'],
  ['docs/production/release-map.md', 'Release-map'],
  ['docs/production/release-gallery.md', 'Illustrations'],
  ['docs/media/tidebound/SOURCES.md', 'The-Tidebound-film'],
  ['docs/media/journeys/SOURCES.md', 'Six-Journeys-film'],
  ['docs/media/mill/SOURCES.md', 'The-Mill-film'],
  ['LICENSE-SCOPE.md', 'Rights'],
]);
const releases = readdirSync(resolve(repo, 'docs/production/releases')).filter((n) => n.endsWith('.md'));
for (const record of releases)
  sections.set('docs/production/releases/' + record, 'Notes-' + record.slice(0, -3));
const asset = new Map([
  ['LICENSE', 'book/License.txt'],
  ['NOTICE', 'book/Notice.txt'],
  [v + '/public/credits.txt', 'book/Credits.txt'],
]);
const read = (path) => readFileSync(path, 'utf8');
const text = (p) => read(resolve(repo, p));
const bytes = (file, p) => {
  mkdirSync(dirname(join(destination, p)), { recursive: true });
  writeFileSync(join(destination, p), file);
};
const generated = new Set();
function copy(p, to) {
  const src = realpathSync(resolve(repo, p));
  assert.ok(src.startsWith(repo + sep) && !to.includes('..') && !to.startsWith('/'), p);
  const full = resolve(destination, to);
  mkdirSync(dirname(full), { recursive: true });
  if (!generated.has(to)) copyFileSync(src, full);
  generated.add(to);
}
const addData = (rel, mime) =>
  'data:' + mime + ';base64,' + readFileSync(resolve(build, 'showcase', rel)).toString('base64');
// Data lives in inert JSON blocks beside the two regular site modules.
// Escape HTML delimiters in both imported commit text and caption cues.
const inert = (data) => JSON.stringify(data).replaceAll('<', '\\u003c');
if (existsSync(destination)) throw new Error('Choose a fresh output directory');
copy('dist/' + v + '/' + game, game);
// Rapid page changes can cancel Chromium’s late file: favicon request.
// Carry the 512-byte mark with each page, as the game itself does.
const mark = 'data:image/svg+xml;base64,' + readFileSync(join(build, v, 'tide.svg')).toString('base64');
for (const [from, to] of asset) copy(from, to);
for (const dir of ['journeys', 'tidebound', 'mill', 'releases']) {
  for (const file of readdirSync(join(build, 'showcase/media', dir))) {
    if (!/\.(?:jpg|mp4|vtt|gif|png)$/i.test(file)) continue;
    const target = 'media/' + dir + '/' + file;
    copy('dist/showcase/' + target, target);
    asset.set('docs/' + target, target);
  }
}
for (const dir of ['tidebound', 'journeys', 'mill'])
  for (const file of readdirSync(resolve(repo, 'docs/media', dir))) {
    if (!/\.(?:gif|jpg|mp4|vtt)$/.test(file)) continue;
    const to = 'media/' + dir + '/' + file;
    copy('docs/' + to, to);
    asset.set('docs/' + to, to);
  }
for (const [name, id] of [
  ['0.0.5-menu-title.jpg', 13],
  ['0.0.7-grove-menu.jpg', 19],
])
  asset.set('docs/art/previews/' + name, 'media/releases/' + id + '.jpg');
let style = text('showcase/showcase.css').replace(
  /url\('\.\/(media\/.*?\.woff2)'\)/g,
  (_, s) => 'url(' + addData(s, 'font/woff2') + ')'
);
const esc = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const articlePath = (name) => 'book/' + name + '.html';
const hrefTable = new Map([...sections].map(([file, name]) => [blob + file, articlePath(name)]));
for (const rec of releases)
  hrefTable.set(
    blob + 'docs/production/releases/' + encodeURIComponent(rec),
    articlePath(sections.get('docs/production/releases/' + rec))
  );
const bookLink = (section) => '../' + articlePath(section);
function translate(file, raw, attr) {
  const link = raw
    .replaceAll('&amp;', '&')
    .replace(home + '/blob/v' + milestone + '/', blob)
    .replace('https://raw.githubusercontent.com/0xAell/Tervain/v' + milestone + '/', blob);
  if (link.startsWith('#')) return link;
  if (link.startsWith(gameRoot)) {
    const page = link.slice(gameRoot.length);
    if (page === 'v0.0.1198/' || page === 'v0.0.1198/Tervain-The-Tidebound.html') return '../' + game;
    if (page === v + '/credits.txt') return 'Credits.txt';
    if (page.startsWith('showcase/media/')) return '../' + page.slice('showcase/'.length);
    if (page.startsWith('showcase/')) return '../Start.html' + page.slice('showcase/'.length);
    if (page.startsWith('history/'))
      return '../History.html' + page.slice('history/'.length).replace('?', '#');
    return link;
  }
  let path = link;
  if (path.startsWith(blob)) path = path.slice(blob.length);
  else if (/^(?:https?:|mailto:)/.test(link)) return link;
  else if (!/^(?:[#/?]|\.{1,2}\/|[a-zA-Z0-9_-])/.test(path)) throw Error('Invalid target ' + path);
  else if (link.startsWith('/')) path = link.slice(1);
  else path = join(dirname(file), link).split(sep).join('/');
  const [part, suffix] = path.split('#');
  path = decodeURIComponent(part).replace(/\/$/, '');
  const anchor = suffix ? '#' + suffix : '';
  if (path === 'docs/production/version-ledger.md' || path === 'docs/production/experiment-ledger.md')
    return '../History.html';
  if (path === 'README.md' || path === '.') return '../Start.html';
  if (sections.has(path)) return bookLink(sections.get(path)) + anchor;
  if (asset.has(path)) return '../' + asset.get(path);
  if (
    /^(?:docs\/(?:media|art)\/|v0\.0\.\d+\/)[\w./-]+\.(?:jpg|png|webp|svg|gif)$/i.test(path) &&
    existsSync(resolve(repo, path))
  ) {
    const id = 'media/supplement/' + basename(path);
    copy(path, id);
    asset.set(path, id);
    return '../' + id;
  }
  if (attr === 'src') throw Error('Unsupported picture ' + file + ' ' + link);
  const dir = existsSync(resolve(repo, path)) && statSync(resolve(repo, path)).isDirectory();
  return (dir ? home + '/tree/main/' : blob) + path + anchor;
}
const letters = style.split(':root {')[0];
bytes(letters + read(join(here, 'book.css')), 'book/reading.css');

let start = read(resolve(build, 'showcase/index.html'))
  .replace(
    '    <link rel="preload" href="media/fraunces-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin />',
    ''
  )
  .replace(
    '<link rel="stylesheet" href="showcase.css" />',
    () =>
      '<style>' +
      style +
      '\n.game[href^="https:"] .index::after {content:"　·　ONLINE";font-size:.86em}\n</style>'
  )
  .replaceAll('../' + v + '/tide.svg', mark)
  .replaceAll('../' + v + '/credits.txt', 'book/Credits.txt')
  .replace(
    'id="offline" download href="../' + v + '/' + game + '">Game only · HTML ↓',
    'id="offline" href="book/Field-study.html">Read the study →'
  )
  .replace(
    /<a class="link" id="field-book" [^>]*>[^<]*<\/a>/,
    '<a class="link" id="field-book" href="book/Contents.html">Book contents →</a>'
  )
  .replace(
    'href="https://github.com/0xAell/Tervain/blob/main/docs/media/README.md">Film archive',
    'href="book/Contents.html#watch-the-films">Films'
  )
  .replaceAll('../' + v + '/"', game + '"')
  .replaceAll('href="../history/"', 'href="History.html"')
  .replaceAll('href="../editor/">Studio', 'href="' + gameRoot + 'editor/">Studio ↗')
  .replace(/href="\.\.\/([^"]*)" class="game"/g, 'href="' + gameRoot + '$1" class="game"')
  .replace('Desktop · Keyboard &amp; mouse · WebGL 2', 'Offline edition · Keyboard &amp; mouse · WebGL 2')
  .replace(
    'From a single river to an ocean. Each game has its own controls, its own saves and a different answer to a question about life in Tervain.',
    'The Tidebound, the films and the archive work offline. The six earlier games, Studio and GitHub links need an internet connection.'
  )
  .replace('Tervain · The playable archive', 'Tervain · Field edition');
for (const [link, target] of hrefTable)
  start = start
    .replaceAll('href="' + link + '"', 'href="' + target + '"')
    .replaceAll('href="' + link + '#', 'href="' + target + '#');
const films = {};
for (const [id, dir, notes] of [
  ['tidebound', 'tidebound', 'The-Tidebound-film'],
  ['six-journeys', 'journeys', 'Six-Journeys-film'],
  ['mill', 'mill', 'The-Mill-film'],
]) {
  films[id] = { notes: articlePath(notes), captions: read(resolve(destination, 'media', dir, id + '.vtt')) };
}
const show = text('showcase/showcase.js');
start = start.replace(
  '<script src="showcase.js" type="module"></script>',
  () =>
    '<script type="application/json" id="field-films">' +
    inert(films) +
    '</script><script type="module">' +
    show +
    '</script>'
);
assert.ok(start.includes('id="field-films"'));
assert.ok(start.includes('href="book/Contents.html"'));
assert.ok(start.includes('href="book/Field-study.html"'));
assert.equal([...start.matchAll(/class="plate"/g)].length, 50);
assert.equal([...start.matchAll(/class="game"/g)].length, 6);
assert.equal([...start.matchAll(/href="book\/Notes-/g)].length, 46);
assert.ok(!start.includes('="../'));
bytes(start, 'Start.html');

const history = text('tools/history/history.js');
const index = read(resolve(build, 'history/history.json'));
const content = JSON.parse(index);
assert.equal(content.editions.length, 7);
const archive = text('tools/history/index.html')
  .replace('href="../"', 'href="Start.html"')
  .replace('href="../showcase/#gallery"', 'href="Start.html#gallery"')
  .replace('href="../editor/">Studio', 'href="' + gameRoot + 'editor/">Studio ↗')
  .replace(
    '<link rel="stylesheet" href="history.css">',
    () => '<style>' + text('tools/history/history.css') + '</style>'
  )
  .replace('href="history.json"', 'href="book/history.json"')
  .replace(blob + 'docs/production/versioning.md', 'book/Numbering.html')
  .replace(
    '<script type="module" src="history.js"></script>',
    () =>
      '<script type="application/json" id="field-index" data-version="' +
      edition +
      '" data-game="' +
      game +
      '">' +
      inert(content) +
      '</script><script type="module">' +
      history +
      '</script>'
  );
assert.ok(archive.includes('id="field-index"'));
bytes(archive, 'History.html');
bytes(index, 'book/history.json');
function slug(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{Letter}\p{Number}_ \-]/gu, '')
    .replace(/ /g, '-');
}
for (const [file, label] of sections) {
  const body = text(file);
  const heading = body.split('\n')[0].replace(/^#\s*/, '').replace(/[*_]/g, '');
  const notes = file.includes('production/releases/');
  const cat = notes
    ? 'Development record'
    : label === 'Guide'
      ? 'The Tidebound　·　Player’s guide'
      : label.includes('film')
        ? 'Film notes'
        : 'Design & production';
  const article = marked
    .parse(body, { gfm: true, async: false })
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<(h[1-4])>(.*?)<\/\1>/g,
      (_, tag, title) => '<' + tag + ' id="' + slug(title) + '">' + title + '</' + tag + '>'
    )
    .replace(
      /\s(href|src)="([^"]*)"/g,
      (_, attr, path) => ' ' + attr + '="' + esc(translate(file, path, attr)) + '"'
    )
    .replaceAll('<table>', '<div class="scroll"><table>')
    .replaceAll('</table>', '</table></div>')
    .replaceAll('<img ', '<img loading="lazy" ');
  assert.ok(
    !/<(?:script|iframe|style|object|form|embed|input|meta)\b|\son\w+=|javascript:|\ssrc="(?:https?:)?\/\//i.test(
      article
    ),
    file
  );
  bytes(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      esc(heading) +
      ' · Field edition</title><link rel="icon" href="' +
      mark +
      '"><link rel="stylesheet" href="reading.css"></head><body><header id="top"><nav><a href="../Start.html" class="brand"><img src="' +
      mark +
      '" alt="" width="34" height="34">Tervain</a><a href="../' +
      game +
      '">Play</a><a href="Contents.html">Contents</a><a href="Guide.html">Guide</a><a href="Field-study.html">Study</a><a href="../Start.html#gallery">Gallery</a><a href="../History.html">History</a></nav></header><main><div class="label">' +
      cat +
      '</div><article>' +
      article +
      '</article><footer><a href="../Start.html">Field edition</a><a href="#top">Return to top ↑</a><a href="' +
      blob +
      file +
      '">Original on GitHub ↗</a></footer></main></body></html>',
    articlePath(label)
  );
}
const summary =
  'TERVAIN  ·  THE TIDEBOUND     /     0.0.1198     /     FIELD EDITION\n\nOpen Start.html in a desktop browser after extracting the entire folder.\nFor the game alone, open Tervain-The-Tidebound.html with WebGL 2 enabled.\n\nFirst morning\n  Press E at the quay. Follow the gold diamond uphill to Iselde.\n  M opens your chart. J shows the Charter. R opens the post road.\n  To transfer progress, use Escape → Download save and then Open save\n  at the next title screen. Keep your exported file as a backup.\n\nIncluded\n  The Tidebound, the player’s guide and the book index at book/Contents.html\n  Three films with English captions and three animated excerpts\n  Four matched views, 50 illustrated builds and 46 historical records\n  A searchable snapshot of ' +
  (content.main.length + content.experiments.length) +
  ' revisions\n\nThe six earlier games, Studio and external source links open online.\nThe MP4 files also play in a standalone media player with the adjacent\nWebVTT caption files. The media folder contains original screenshots.\n\nCredits, notices and licensing scope are under book/. See Rights.html.\nThe project and its official updates are at ' +
  home +
  '.\n';
bytes(summary, 'Read me.txt');
const files = readdirSync(destination, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => relative(destination, join(d.parentPath, d.name)).split(sep).join('/'))
  .sort();
for (const file of files.filter((f) => f.endsWith('.html') && f !== game)) {
  const html = read(join(destination, file));
  for (const m of html.matchAll(/<(?:img|link|a|script|video|track)\b[^>]*?\s(?:src|href)="([^"]+)"/g)) {
    if (/^(?:https?:|#|mailto:|data:)/.test(m[1])) continue;
    const path = resolve(dirname(join(destination, file)), decodeURIComponent(m[1]).split('#')[0]);
    assert.ok(
      path.startsWith(destination + sep) && existsSync(path) && statSync(path).isFile(),
      file + ' → ' + m[1]
    );
  }
}
bytes(
  files
    .map(
      (f) =>
        createHash('sha256')
          .update(readFileSync(resolve(destination, f)))
          .digest('hex') +
        '  ' +
        f +
        '\n'
    )
    .join(''),
  'SHA256SUMS.txt'
);
console.log(
  'Checked',
  files.length,
  'files and',
  sections.size,
  'reading pages. Indexed',
  content.main.length,
  'mainline builds and',
  content.experiments.length,
  'side revisions.'
);
