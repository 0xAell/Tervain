/** One exhibit per release or integration of untagged records. The two menu
 * plates already live in art/previews. Do not assign an old tag to a later
 * integration merely because the package happened to keep the same version. */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(import.meta.url);
const root = resolve(dirname(here), '..');
const production = join(root, 'docs/production');
const images = join(root, 'docs/media/releases');
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const originals = new Map([
  [13, '0.0.5-menu-title.jpg'],
  [19, '0.0.7-grove-menu.jpg'],
]);
const github = 'https://github.com/0xAell/Tervain';
export const chapters = [
  { start: 12, name: 'A shore to wake up on' },
  { start: 22, name: 'A world at eye level' },
  { start: 1114, name: 'A valley from above' },
  { start: 1134, name: 'Reading the road' },
  { start: 1150, name: 'From the strand to six shores' },
];

export function getFrames() {
  const ledger = read(join(production, 'version-ledger.json')).builds;
  const exhibits = read(join(images, 'frames.json'));
  const notes = new Set(readdirSync(join(production, 'releases')).filter((name) => name.endsWith('.md')));
  const released = new Set(
    ledger.filter((b) => b.tags.length && b.releaseRecord).map((b) => b.releaseRecord),
  );
  let previous = 0;
  const frames = exhibits.map(({ build, title, alt, note }) => {
    const b = ledger.find((record) => record.build === build);
    if (!b || build <= previous || !title || !alt || !note) throw new Error('Invalid frame ' + build);
    previous = build;
    const tag = b.tags[0] ?? null;
    const records = tag ? [b.releaseRecord] : b.recordsIntroduced.filter((f) => !released.has(f));
    if (!records.length) throw new Error('Unlinked exhibit ' + build);
    for (const file of records) {
      if (!notes.delete(file)) throw new Error('Missing or repeated record ' + file);
    }
    const plate = originals.get(build);
    const file = plate ? join(root, 'docs/art/previews', plate) : join(images, build + '.jpg');
    if (!existsSync(file)) throw new Error('Missing frame ' + build);
    const chapter = chapters.findLastIndex(({ start }) => build >= start);
    return {
      build,
      title,
      alt,
      note,
      chapter,
      tag,
      version: b.version,
      sha: b.sha,
      date: b.date,
      records,
      source: plate ? '../art/previews/' + plate : '../media/releases/' + build + '.jpg',
    };
  });
  if (notes.size) throw new Error('Release records awaiting a frame: ' + [...notes].join(', '));
  // An edition can be maintained long after its first release. Keep these
  // exhibits distinct from reconstructions checked out at a historical SHA.
  for (const { build, sha, title, alt, note, study } of read(join(images, 'studies.json'))) {
    const origin = ledger.find((b) => b.build === build);
    if (
      !Number.isSafeInteger(build) ||
      build < chapters.at(-1).start ||
      build <= previous ||
      !/^[0-9a-f]{40}$/.test(sha) ||
      (origin && origin.sha !== sha) ||
      ![title, alt, note].every((s) => typeof s === 'string' && s.trim()) ||
      !['editions.md', 'field-study.md', 'milestones/0.0.' + build + '.md'].includes(study) ||
      !existsSync(join(production, study)) ||
      !existsSync(join(images, build + '.jpg'))
    )
      throw new Error('Invalid playable exhibit ' + build);
    previous = build;
    frames.push({
      build,
      title,
      alt,
      note,
      study,
      sha,
      chapter: chapters.length - 1,
      records: [],
      tag: null,
      version: '0.0.' + build,
      source: '../media/releases/' + build + '.jpg',
    });
  }
  return frames;
}

export function galleryText(frames) {
  const lines = [
    '# Tervain · A world in ' + frames.length + ' frames',
    '',
    '[View full screen](https://0xaell.github.io/Tervain/showcase/#gallery) · [Play the editions](editions.md) · [Release map](release-map.md) · [Search by build or commit](https://0xaell.github.io/Tervain/history/)',
    '',
    'Start on a jetty. Cross the valley, board a sky-barge and follow the Upper Rill to a working sluice. Each thumbnail links to the larger frame. The numbers on the left follow the order on main. Only original release tags carry a leading **v**.',
    '',
    'The archive covers ' +
      frames.filter((f) => f.tag).length +
      ' tagged releases and ' +
      frames.filter((f) => !f.tag && !f.study).length +
      ' integrations with their own development notes. The last chapter follows the [playable editions](editions.md) through the repair of the Upper Rill.',
    '',
    '[How the frames were made](#capture-notes)',
    '',
  ];
  const head = (f) => '[**' + f.version + '**](' + github + '/commit/' + f.sha + ')　' + f.title;
  const picture = (f) => '[![' + f.alt + '](' + f.source + ')](' + f.source + ')';
  const record = (f) =>
    f.study
      ? '[' +
        (f.study.startsWith('milestones/')
          ? 'Release notes'
          : f.study === 'field-study.md'
            ? 'Design study'
            : 'Edition guide') +
        '](' +
        f.study +
        ')'
      : f.records
          .map((file) => '[' + (f.tag || file.replace(/\.md$/, '')) + '](releases/' + file + ')')
          .join(' · ');
  const row = (a, b) => '| ' + a + ' | ' + b + ' |';
  for (const [i, chapter] of chapters.entries()) {
    const list = frames.filter((f) => f.chapter === i);
    lines.push('## ' + chapter.name, '');
    if (list.length % 2) {
      const f = list.shift();
      lines.push(head(f), '', picture(f), '', f.note + ' ' + record(f), '');
    }
    for (let j = 0; j < list.length; j += 2) {
      const a = list[j],
        b = list[j + 1];
      lines.push(
        row(head(a), head(b)),
        '| --- | --- |',
        row(picture(a), picture(b)),
        row(a.note, b.note),
        row(record(a), record(b)),
        '',
      );
    }
  }
  lines.push(
    '## Capture notes',
    '',
    'The two forest menu images come directly from the [original vigil](releases/0.0.5-menu-vigil.md) and [grove sequence](releases/0.0.7.md). The other stills in the first four chapters are new browser captures of the source and art checked out at each linked revision. These reconstructions used a current local Vite toolchain and Chromium at 1280 × 720. They document what was on screen without making performance claims about the old releases.',
    '',
    'The final chapter shows maintained games. The commit links identify the builds that introduced these editions or changes. The frames come from the working copies used for the [six-game reel](../media/journeys/SOURCES.md), [Tidebound trailer](../media/tidebound/SOURCES.md) and [mill study](../media/mill/SOURCES.md). Rillbank runs from the Witness Roads folder. Its number still refers to the original solo game.',
    '',
    'To isolate a feature, we used the game’s camera tools, fixed the hour and positioned the traveler. The combat frames start with a weapon equipped. A still can show a guard prompt or the crest on a flag. Animation and timing need a running build. The [films](https://0xaell.github.io/Tervain/showcase/) cover the playable editions.',
    '',
    'Edit the [historical captions](../media/releases/frames.json) or [edition captions](../media/releases/studies.json) and run `node tools/release-gallery.mjs --write` to refresh this file and the preview blocks in the release notes. The [revision ledger](version-ledger.md) records the original numbers. [Build history](https://0xaell.github.io/Tervain/history/) adds the latest work.',
    '',
  );
  return lines.join('\n');
}

// Keep the original header and prose intact, including the first two menu
// plates. Only the bounded navigation block belongs to this tool.
export function illustratedRecord(text, frame) {
  const start = '<!-- exhibit -->',
    end = '<!-- /exhibit -->';
  const bare = text.replace(/<!-- exhibit -->[\s\S]*?<!-- \/exhibit -->\n\n/, '');
  const lead = bare.match(/^# [^\n]+\n\n(?:>[^\n]*\n)+\n/);
  if (!lead) throw Error('Unexpected header for ' + frame.version);
  const url = 'https://0xaell.github.io/Tervain/showcase/#release-' + frame.build;
  const nav = [
    '[View ' + frame.version + ' in the gallery](' + url + ')',
    '[All frames](../release-gallery.md)',
    '[Editions](../editions.md)',
  ];
  const parts = [start, nav.join(' · ')];
  if (!/!\[|<img/i.test(bare)) {
    const path = '../' + frame.source;
    parts.push('', '[![' + frame.alt + '](' + path + ')](' + path + ')');
  }
  return lead[0] + [...parts, end, '', ''].join('\n') + bare.slice(lead[0].length);
}

if (process.argv[1] && resolve(process.argv[1]) === here) {
  const frames = getFrames();
  const text = galleryText(frames);
  const output = join(production, 'release-gallery.md');
  if (process.argv.includes('--write')) writeFileSync(output, text);
  else if (readFileSync(output, 'utf8') !== text)
    throw new Error('Run node tools/release-gallery.mjs --write');
  for (const f of frames)
    for (const record of f.records) {
      const path = join(production, 'releases', record);
      const original = readFileSync(path, 'utf8');
      const updated = illustratedRecord(original, f);
      if (original === updated) continue;
      if (!process.argv.includes('--write')) throw Error('Stale gallery reference in ' + record);
      writeFileSync(path, updated);
    }
  console.log('Verified ' + frames.length + ' frames and their development records.');
}
