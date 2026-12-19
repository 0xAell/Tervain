/** Tervain version index. No network, timestamps from the clock, or local-only branches. */
import { laterEditions } from './edition-index.mjs';
import { getFrames } from './release-gallery.mjs';
import { findInText } from './commit-hygiene.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = join(root, 'docs/production');
const project = 'https://github.com/0xAell/Tervain';
const read = (name) => JSON.parse(readFileSync(join(docs, name), 'utf8'));
const git = (args, input) =>
  execFileSync('git', args, {
    cwd: root,
    input,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1' },
  }).trimEnd();
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};
const lines = (s) => (s ? s.split('\n') : []);
const version = (n) => '0.0.' + n;
// Old merges sometimes embedded a workstation path in the subject.
const safeSummary = (s) => (findInText(s).length ? 'Historical revision (see commit for details)' : s);
const prOf = (s) =>
  Number(s.match(/^Merge (?:pull request|PR) #(\d+)\b/)?.[1] ?? s.match(/\(#(\d+)\)$/)?.[1]) || null;

export function chronology(commits, spine) {
  // Parents precede children. A parallel change is anchored to its newest main
  // ancestor. Its first actual integration can be much later (or never).
  const numbers = new Map(spine.map((sha, i) => [sha, i + 1]));
  const base = new Map(),
    integrated = new Map();
  const rows = new Map(commits.map((c) => [c.sha, c]));
  for (const { sha, parents } of commits) {
    check(
      parents.every((p) => base.has(p)),
      'Missing parent for ' + sha,
    );
    base.set(sha, numbers.get(sha) ?? Math.max(0, ...parents.map((p) => base.get(p))));
  }
  for (const [sha, n] of numbers) {
    const pending = [sha];
    while (pending.length) {
      const id = pending.pop();
      if (integrated.has(id)) continue;
      integrated.set(id, n);
      pending.push(...rows.get(id).parents);
    }
  }
  return { numbers, base, integrated };
}

function graph(refs) {
  const main = refs.get('main');
  check(main && git(['rev-parse', '--is-shallow-repository']) === 'false', 'Use a full history with main');
  const spine = lines(git(['rev-list', '--first-parent', '--reverse', main]));
  const commits = lines(
    git(
      [
        'log',
        '--reverse',
        '--topo-order',
        '--no-show-signature',
        '--format=%H%x09%T%x09%P%x09%as%x09%s',
        '--stdin',
      ],
      [...new Set(refs.values())].join('\n') + '\n',
    ),
  ).map((line) => {
    const [sha, tree, parentText, date, ...subject] = line.split('\t');
    const summary = safeSummary(subject.join(' ').trim() || 'Untitled revision');
    return { sha, tree, parents: parentText.split(' ').filter(Boolean), date, summary, pr: prOf(summary) };
  });
  return { commits, spine, ...chronology(commits, spine) };
}

function changed(ids, paths, format = '--name-only') {
  if (!ids.length) return [];
  return lines(
    git(
      [
        'diff-tree',
        '--stdin',
        '--root',
        '-r',
        format,
        '--no-abbrev',
        '--no-renames',
        '--diff-merges=first-parent',
        '--',
        ...paths,
      ],
      ids.join('\n') + '\n',
    ),
  );
}

function gameChanges(ids) {
  const changedGame = new Set();
  let sha;
  for (const path of changed(ids, ['src', 'public', 'assets', 'data', 'index.html', 'v*', 'unreal'])) {
    if (/^[0-9a-f]{40}$/.test(path)) sha = path;
    else if (
      /^(src|public|assets|data|unreal)\/|^index\.html$|^v[\d.]+\/(src|public|assets|data|client|index\.html|solo\.html)\b/.test(
        path,
      )
    )
      changedGame.add(sha);
  }
  return changedGame;
}

function versionChanges(ids) {
  const changes = [],
    objects = new Set(),
    values = new Map();
  let sha;
  for (const line of changed(ids, ['package.json', ':(glob)v*/package.json'], '--raw')) {
    if (!line.startsWith(':')) {
      sha = line;
      continue;
    }
    const [info, path] = line.split('\t');
    const [, , a, b, status] = info.split(' ');
    if (status === 'D') continue;
    changes.push({ sha, path, a, b });
    for (const id of [a, b]) if (!/^0+$/.test(id)) objects.add(id);
  }
  // A single batch keeps per-commit Git subprocesses out of the normal path.
  const body = execFileSync('git', ['cat-file', '--batch'], {
    cwd: root,
    input: [...objects].join('\n') + '\n',
    maxBuffer: 64 * 1024 * 1024,
  });
  let pos = 0;
  for (const id of objects) {
    const end = body.indexOf(10, pos);
    const [oid, type, size] = body.toString('utf8', pos, end).split(' ');
    check(id === oid && type === 'blob', 'Missing manifest blob ' + id);
    pos = end + 1;
    const json = JSON.parse(body.toString('utf8', pos, pos + Number(size)).replace(/^\uFEFF/, ''));
    values.set(id, json.version);
    pos += Number(size) + 1;
  }
  const result = new Map();
  for (const { sha, path, a, b } of changes) {
    const v = values.get(b);
    if (!v || v === values.get(a)) continue;
    const label = path === 'package.json' ? v : v + ' (' + path.split('/')[0] + ')';
    if (!result.has(sha)) result.set(sha, []);
    result.get(sha).push(label);
  }
  return result;
}

function readHeads(file) {
  const refs = new Map();
  for (const line of lines(readFileSync(file, 'utf8').trim())) {
    const [sha, ref] = line.split('\t');
    if (!ref?.startsWith('refs/heads/')) continue;
    check(/^[a-f0-9]{40}$/.test(sha), 'Invalid branch tip');
    refs.set(ref.slice(11), sha);
  }
  check(refs.has('main') && refs.size > 1, 'Supply git ls-remote --heads origin');
  return refs;
}

function refresh(ledger, refs) {
  const { spine, commits, base, integrated, numbers } = graph(refs);
  const changes = versionChanges(commits.map((c) => c.sha));
  const game = gameChanges(spine);
  const bySha = new Map(commits.map((c) => [c.sha, c]));
  const tips = new Map();
  for (const [branch, sha] of refs) {
    if (!tips.has(sha)) tips.set(sha, []);
    tips.get(sha).push(branch);
  }
  const introductions = new Map();
  let source;
  for (const line of changed(spine, ['docs/production/releases/*.md'], '--raw')) {
    if (!line.startsWith(':')) {
      source = line;
      continue;
    }
    const [status, path] = line.split('\t');
    if (!status.endsWith(' A')) continue;
    if (!introductions.has(source)) introductions.set(source, []);
    introductions.get(source).push(path.split('/').at(-1));
  }
  const published = new Map();
  for (const tag of ledger.historicalTags) {
    const id = git(['rev-parse', '--verify', 'refs/tags/' + tag + '^{commit}']);
    check(numbers.has(id) && !published.has(id), 'Unexpected release target for ' + tag);
    published.set(id, tag);
  }
  check(spine.length >= ledger.builds.length, 'Mainline history has shrunk');
  ledger.builds = spine.map((sha, i) => {
    const old = ledger.builds[i],
      item = bySha.get(sha),
      tag = published.get(sha);
    check(
      !old || (old.sha ? sha === old.sha : sha.startsWith(old.commit)),
      'Mainline was rewritten at ' + (i + 1),
    );
    const labels = changes.get(sha) || [];
    const records = introductions.get(sha) || [];
    const taggedFile = tag === 'v0.0.5-npc' ? '0.0.5-people.md' : tag?.slice(1) + '.md';
    const untagged = records.find(
      (name) => name !== '0.0.5-people.md' && !ledger.historicalTags.includes('v' + name.slice(0, -3)),
    );
    return {
      version: version(i + 1),
      build: i + 1,
      commit: sha.slice(0, 8),
      sha,
      date: item.date,
      pr: item.pr,
      era: old?.era ?? 'Integration and maintenance',
      lineage: old?.lineage ?? 'Shared repository',
      kind: game.has(sha) ? 'game' : 'support',
      archivalLabels: labels,
      tags: tag ? [tag] : [],
      branches: tips.get(sha) || [],
      recordsIntroduced: records,
      releaseRecord: tag ? taggedFile : (untagged ?? null),
      engineeringNote: old?.engineeringNote ?? null,
      summary: item.summary,
    };
  });
  const experiments = commits
    .filter((c) => !numbers.has(c.sha))
    .map(({ sha, date, summary, pr }) => ({
      version: version(base.get(sha)) + '+exp.' + sha.slice(0, 12),
      sha,
      date,
      summary,
      pr,
      labels: changes.get(sha) || [],
      branches: tips.get(sha) || [],
      integrated: integrated.has(sha) ? version(integrated.get(sha)) : null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.sha.localeCompare(b.sha));
  const trees = new Set(commits.map((x) => x.tree));
  Object.assign(ledger, {
    schemaVersion: 2,
    baselineHeadCommit: spine.at(-1).slice(0, 8),
    totalCommitsInGraph: integrated.size,
    totalMainlineBuilds: spine.length,
    totalBranches: refs.size,
    totalRevisions: commits.length,
    distinctTrees: trees.size,
    mainlineTrees: new Set(spine.map((sha) => bySha.get(sha).tree)).size,
  });
  return experiments;
}

export function validate(ledger, experiments) {
  const { builds, activeEditions } = ledger;
  check(builds.length === ledger.totalMainlineBuilds, 'Wrong mainline count');
  check(builds.at(-1).commit === ledger.baselineHeadCommit, 'Wrong mainline tip');
  const ids = new Set(),
    labels = new Set(),
    branches = new Set(),
    tags = new Set();
  for (const row of [...builds, ...experiments]) {
    check(/^[0-9a-f]{40}$/.test(row.sha) && !ids.has(row.sha), 'Invalid or repeated object ' + row.sha);
    check(!labels.has(row.version), 'Repeated label ' + row.version);
    ids.add(row.sha);
    labels.add(row.version);
    for (const name of row.branches) {
      check(!branches.has(name), 'Repeated branch ' + name);
      branches.add(name);
    }
  }
  for (const [i, row] of builds.entries()) {
    check(
      row.version === version(i + 1) && row.build === i + 1 && row.commit === row.sha.slice(0, 8),
      'Incorrect position ' + (i + 1),
    );
    for (const tag of row.tags) {
      check(!tags.has(tag) && ledger.historicalTags.includes(tag), 'Release collision ' + tag);
      tags.add(tag);
    }
  }
  for (const row of experiments) {
    const [core, suffix] = row.version.split('+');
    const anchor = Number(core.split('.')[2]);
    check(
      core === version(anchor) &&
        Number.isInteger(anchor) &&
        anchor >= 0 &&
        anchor <= builds.length &&
        suffix === 'exp.' + row.sha.slice(0, 12),
      'Bad experiment ' + row.version,
    );
    check(
      !row.integrated || builds.some((b) => b.version === row.integrated && b.build > anchor),
      'Bad integration ' + row.sha,
    );
  }
  for (const ed of activeEditions) {
    check(
      builds.some((x) => x.version === ed.version && x.commit === ed.culminatingCommit),
      'Invalid edition ' + ed.name,
    );
  }
  check(new Set(ledger.historicalTags).size === ledger.historicalTags.length, 'Duplicate historical tag');
  check(
    tags.size === ledger.historicalTags.length &&
      branches.size === ledger.totalBranches &&
      ids.size === ledger.totalRevisions &&
      builds.length + experiments.filter((r) => r.integrated).length === ledger.totalCommitsInGraph,
    'Release, branch or graph count mismatch',
  );
}

// Encode table delimiters and Markdown syntax in a single pass. A subject
// cannot introduce a new column, an HTML element or a Markdown link.
export function tableText(value) {
  const punctuation = new Set(['&', '<', '>', '\\', '|', '[', ']', '*', '_', '~', '`', '\r', '\n']);
  return Array.from(value, (c) => punctuation.has(c) ? '&#' + c.codePointAt(0) + ';' : c).join('');
}

function markdown(ledger) {
  const rows = ledger.builds;
  const out = [
    '# Tervain revision history',
    '',
    '[Search all revisions](https://0xaell.github.io/Tervain/history/) · [Play all editions](editions.md) · [Release map](release-map.md) · [Numbering rules](versioning.md)',
    '',
    'Snapshot through [' +
      ledger.baselineHeadCommit +
      '](' +
      project +
      '/commit/' +
      rows.at(-1).sha +
      '). ' +
      rows.length +
      ' mainline revisions and ' +
      (ledger.totalRevisions - rows.length) +
      ' parallel revisions cover ' +
      ledger.totalBranches +
      ' branch heads. The combined history has ' +
      ledger.distinctTrees +
      ' distinct Git trees. ' +
      'The live index includes later mainline changes.',
    '',
    'A release tag identifies the exact published commit. A package label marks where a source manifest changed. ' +
      'The same label can occur several times. See the [mainline JSON](version-ledger.json) and [experiment JSON](experiment-ledger.json) for full hashes and branch names.',
    '',
  ];
  for (let i = rows.length; i > 0;) {
    const start = Math.floor((i - 1) / 100) * 100;
    out.push(
      '<details' +
        (i === rows.length ? ' open' : '') +
        '><summary>' +
        version(start + 1) +
        ' – ' +
        version(i) +
        '</summary>',
      '',
      '| Version | Date | Commit | Published tag | Package label | Change |',
      '|---|---|---|---|---|---|',
    );
    for (const row of rows.slice(start, i).reverse()) {
      const link = row.tags.map((t) => '[' + t + '](' + project + '/releases/tag/' + t + ')').join(', ');
      const pr = row.pr ? '[#' + row.pr + '](' + project + '/pull/' + row.pr + ') ' : '';
      const desc = tableText(row.summary.replace(/^Merge (?:pull request|PR) #\d+ from [^/]+\//, ''));
      out.push(
        '| `' +
          row.version +
          '` | ' +
          row.date +
          ' | [' +
          row.commit +
          '](' +
          project +
          '/commit/' +
          row.sha +
          ') | ' +
          link +
          ' | ' +
          row.archivalLabels.map(tableText).join(', ') +
          ' | ' +
          pr +
          desc +
          ' |',
      );
    }
    out.push('', '</details>', '');
    i = start;
  }
  return out.join('\n');
}

// Only use remote-tracking refs from the project, never a contributor's
// scratch branches, tags, other remotes or synthetic PR refs.
function deploymentHeads(head) {
  const refs = new Map([['main', git(['rev-parse', '--verify', head + '^{commit}'])]]);
  const rows = lines(git(['for-each-ref', '--format=%(objectname)%09%(refname:strip=3)', 'refs/remotes/origin/']));
  for (const row of rows) {
    const [sha, branch] = row.split('\t');
    if (!branch || branch === 'main' || branch === 'HEAD' || findInText(branch).length) continue;
    if (/^[a-f0-9]{40}$/.test(sha)) refs.set(branch, sha);
  }
  return refs;
}

// The dated ledger can contain experiments whose branches were subsequently
// deleted. Preserve their IDs and labels. Only a real merge establishes when
// an experiment reached main. A matching date or a branch name cannot.
export function stageExperiments(archive, { commits, base, integrated, numbers }, refs) {
  const previous = new Map(archive.map((row) => [row.sha, row]));
  const tips = new Map();
  for (const [branch, sha] of refs) {
    if (!tips.has(sha)) tips.set(sha, []);
    tips.get(sha).push(branch);
  }
  for (const { sha, date, summary, pr } of commits) {
    if (numbers.has(sha)) continue;
    const row = previous.get(sha) ?? {
      sha, date, summary, pr, labels: [], branches: [],
      version: version(base.get(sha)) + '+exp.' + sha.slice(0, 12),
    };
    previous.set(sha, {
      ...row,
      branches: [...new Set([...row.branches, ...(tips.get(sha) || [])])],
      integrated: integrated.has(sha) ? version(integrated.get(sha)) : null,
    });
  }
  return [...previous.values()]
    .filter((r) => !numbers.has(r.sha))
    .sort((a, b) => a.date.localeCompare(b.date) || a.sha.localeCompare(b.sha));
}

// A package name, a canonical alias and even a proposed release note can
// all predate a release. Match the actual tag to its first-parent commit.
export function stageMilestones(builds, tagLines, heading) {
  const targets = new Map();
  for (const line of tagLines) {
    const [name, direct, peeled] = line.split('\t');
    if (/^v0\.0\.[1-9]\d*$/.test(name)) targets.set(name, peeled || direct);
  }
  return builds.map((row) => {
    const tag = 'v' + row.version;
    if (row.tags.length || targets.get(tag) !== row.sha) return row;
    const title = heading(row.version)?.match(/^# +(.+?)\s*$/)?.[1];
    if (!title) return row;
    return { ...row, tags: [tag], releaseTitle: safeSummary(title) };
  });
}

function stage(ledger, experiments, dest, head) {
  let main = ledger.builds.map(
    ({
      archivalLabels: labels,
      version,
      sha,
      date,
      summary,
      pr,
      tags,
      lineage,
      kind,
      branches,
      releaseRecord,
    }) => ({
      releaseTitle: tags.length
        ? readFileSync(join(docs, 'releases', releaseRecord), 'utf8')
            .split('\n')[0]
            .replace(/^# Tervain [0-9.]+ — /, '')
        : undefined,
      version,
      sha,
      date,
      summary,
      pr,
      labels,
      tags,
      lineage,
      kind,
      branches,
    }),
  );
  if (head) {
    const spine = lines(git(['rev-list', '--first-parent', '--reverse', head]));
    check(spine[main.length - 1] === main.at(-1).sha, 'Deploy history must extend the snapshot');
    const tail = spine.slice(main.length);
    const game = gameChanges(tail);
    if (tail.length) {
      main.at(-1).branches = main.at(-1).branches.filter((name) => name !== 'main');
      const rows = lines(
        git([
          'log',
          '--first-parent',
          '--reverse',
          '--no-show-signature',
          '--format=%H%x09%as%x09%s',
          main.at(-1).sha + '..' + head,
        ]),
      );
      for (const line of rows) {
        const [sha, date, ...rest] = line.split('\t');
        check(sha === spine[main.length], 'Unexpected revision in deployment');
        const summary = safeSummary(rest.join(' '));
        main.push({
          version: version(main.length + 1),
          sha,
          date,
          summary,
          pr: prOf(summary),
          labels: [],
          tags: [],
          lineage: 'Shared repository',
          kind: game.has(sha) ? 'game' : 'support',
          branches: [],
        });
      }
      main.at(-1).branches.push('main');
    }
    // actions/checkout fetches all advertised heads for the full-history
    // build. A single-branch checkout still retains the frozen experiments.
    const refs = deploymentHeads(head);
    experiments = stageExperiments(experiments, graph(refs), refs);
    const refsByTag = lines(git([
      'for-each-ref',
      '--format=%(refname:strip=2)%09%(objectname)%09%(*objectname)',
      'refs/tags/v0.0.*',
    ]));
    main = stageMilestones(main, refsByTag, (id) => {
      const path = join(docs, 'milestones', id + '.md');
      if (existsSync(path)) return readFileSync(path, 'utf8').split('\n', 1)[0];
    });
  }
  // The two canonical ledgers are a frozen graph. Only attach a later
  // edition when staging its real first-parent build and checkout.
  const editions = [...ledger.activeEditions];
  if (head) {
    for (const { version, name, folder, route } of laterEditions) {
      if (editions.some((e) => e.version === version)) continue;
      const build = main.find((r) => r.version === version);
      if (!build || !git(['ls-tree', '--name-only', build.sha, '--', folder + '/index.html'])) continue;
      editions.push({
        version,
        name,
        folder,
        route,
        culminatingCommit: build.sha.slice(0, 8),
        culminatingPr: build.pr,
        formerLabels: [],
      });
    }
  }
  const pictures = new Map();
  for (const frame of getFrames()) {
    const row = main[frame.build - 1];
    if (row && row.sha !== frame.sha)
      throw new Error('Frame does not match mainline build ' + frame.build);
    pictures.set(frame.sha, frame.build);
  }
  for (const row of main) if (pictures.has(row.sha)) row.picture = pictures.get(row.sha);
  const dir = join(dest, 'history');
  mkdirSync(dir, { recursive: true });
  for (const name of ['index.html', 'history.js', 'history.css'])
    copyFileSync(join(root, 'tools/history', name), join(dir, name));
  writeFileSync(
    join(dir, 'history.json'),
    JSON.stringify({ main, experiments, editions }),
  );
}

function run([action, target, head]) {
  const ledger = read('version-ledger.json');
  const update = action === '--update';
  const experiments = update ? refresh(ledger, readHeads(target)) : read('experiment-ledger.json');
  validate(ledger, experiments);
  if (update) {
    writeFileSync(join(docs, 'version-ledger.json'), JSON.stringify(ledger, null, 2) + '\n');
    writeFileSync(
      join(docs, 'experiment-ledger.json'),
      '[\n' + experiments.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n',
    );
    writeFileSync(join(docs, 'version-ledger.md'), markdown(ledger));
  } else if (action === '--stage') stage(ledger, experiments, target, head);
  else
    check(
      action === '--check' && readFileSync(join(docs, 'version-ledger.md'), 'utf8') === markdown(ledger),
      'Regenerate the revision tables',
    );
  console.log(
    ledger.totalMainlineBuilds +
      ' mainline revisions, ' +
      experiments.length +
      ' parallel revisions, ' +
      ledger.totalBranches +
      ' branch tips',
  );
}
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) run(process.argv.slice(2));
