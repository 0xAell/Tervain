// Rebuild the case study tables from the last integration before this review.
// Deliberately read commit messages, not diffs, bot accounts or inferred model identities.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const at = '367f17c4f1a5836f22a6268c2699c5212c8ad69f'
const command = (program, ...args) => execFileSync(program, args, {
  cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
}).trimEnd()
const git = (...args) => command('git', ...args)
if (git('rev-parse', '--is-shallow-repository') === 'true') {
  throw new Error('Use a full Git history. A blobless clone works, a shallow checkout omits commits.')
}
const cutoff = git('show', '-s', '--format=%ct', at)
const iso = seconds => new Date(Number(seconds) * 1000).toISOString()
const fmt = n => n.toLocaleString('en-US')
const tables = []
function table(columns, rows) {
  const line = row => '| ' + row.join(' | ') + ' |'
  tables.push([line(columns), line(columns.map(() => '---')), ...rows.map(line)].join('\n'))
}

// NUL ends a field, including a multi-paragraph message. Credit lines inside
// squash messages are counted too. Never print message bodies or addresses.
const fields = git('log', '-z', '--format=%ct%x00%P%x00%an%x00%B', at).split('\0')
if (fields.pop() !== '' || fields.length % 4) throw new Error('Incomplete git log')
const months = new Map()
const credits = new Map()
let merges = 0, credited = 0, mixed = 0, codex = 0
for (let i = 0; i < fields.length; i += 4) {
  const [time, parents, author, message] = fields.slice(i, i + 4)
  const month = iso(time).slice(0, 7)
  const row = months.get(month) ?? { commits: 0, merges: 0 }
  row.commits++
  if (parents.includes(' ')) { row.merges++; merges++ }
  months.set(month, row)
  if (author === 'Codex') codex++
  const seen = new Set()
  for (const [, name] of message.matchAll(/^Co-authored-by:[ \t]+(Claude(?: [^<\n]+?)?)[ \t]*<[^>\n]+>/gim)) {
    const model = name.trim()
    const counts = credits.get(model) ?? { lines: 0, commits: 0 }
    counts.lines++
    if (!seen.has(model)) counts.commits++
    credits.set(model, counts)
    seen.add(model)
  }
  if (seen.size) credited++
  if (seen.size > 1) mixed++
}
const commits = fields.length / 4
const squash = '98767028c1558036c1e8e3be56fc3b742b0aac51'
const example = (git('show', '-s', '--format=%B', squash).match(/^Co-authored-by:[ \t]+Claude Opus 5\.5[ \t]+</gim) ?? []).length
const mainline = Number(git('rev-list', '--count', '--first-parent', at))
const octoberStudy = Number(git('rev-list', '--count', '--full-history', '--no-merges', at,
  '--since=2026-10-01T00:00:00Z', '--before=2026-11-01T00:00:00Z', '--',
  'src/gothic3', 'assets/gothic3', 'tools/gothic3', 'tests/gothic3', 'public/gothic3'))
table(['Month', 'Total', 'Merges'], [
  ...[...months].sort().map(([month, c]) => [month, fmt(c.commits), fmt(c.merges)]),
  ['Total', fmt(commits), fmt(merges)],
])
table(['Credit', 'Lines', 'Commits'], [
  ...[...credits].sort((a, b) => b[1].lines - a[1].lines).map(([label, c]) => [label, fmt(c.lines), fmt(c.commits)]),
  ['Any Claude label', fmt([...credits.values()].reduce((sum, c) => sum + c.lines, 0)), fmt(credited)],
])
table(['Cross-check', 'Count'], [
  ['First-parent revisions', fmt(mainline)],
  ['October non-merge commits touching the five study paths', fmt(octoberStudy)],
  ['Commits with multiple Claude labels', fmt(mixed)],
  ['Commits without a Claude credit line', fmt(commits - credited)],
  ['Commits with the Git author name Codex', fmt(codex)],
])

if (process.argv.includes('--github')) {
  // Only dates and PR numbers leave gh. Closed/reopened PRs can change this retrospective count.
  const result = command('gh', 'api', '--paginate', 'repos/0xAell/Tervain/pulls?state=all&per_page=100',
    '--jq', '.[] | [.number,.created_at,.merged_at,.closed_at] | @tsv')
  const byCutoff = date => Boolean(date) && Date.parse(date) <= Number(cutoff) * 1000
  let merged = 0, closed = 0, open = 0
  for (const line of result.split('\n')) {
    const [id, created, merge, close] = line.split('\t')
    if (Number(id) > 1015 || !byCutoff(created)) continue
    if (byCutoff(merge)) merged++
    else if (byCutoff(close)) closed++
    else open++
  }
  table(['PRs through #1015', 'Count'], [
    ['Merged', fmt(merged)], ['Closed without merge', fmt(closed)],
    ['Open', fmt(open)], ['Total', fmt(merged + closed + open)],
  ])
}
console.log(at, iso(cutoff), '\n\n' + tables.join('\n\n'))
if (process.argv.includes('--check')) {
  const page = readFileSync(new URL('case-study.md', import.meta.url), 'utf8')
  for (const block of [at, squash, `**${fmt(example)}** Opus credit lines`, ...tables]) {
    if (!page.includes(block)) throw new Error('Case study differs from snapshot near ' + block.split('\n')[0])
  }
}
