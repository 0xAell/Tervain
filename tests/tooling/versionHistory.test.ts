import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chronology, stageExperiments, stageMilestones, tableText, validate } from '../../tools/version-history.mjs';

const read = (name: string) => JSON.parse(readFileSync(join('docs/production', name), 'utf8'));
const ledger = read('version-ledger.json');
const experiments = read('experiment-ledger.json');

describe('mainline and parallel revision identities', () => {
  it('renders table separators and link syntax as text, even after a backslash', () => {
    expect(tableText('A\\|B [link](X) <tag> &')).toBe('A&#92;&#124;B &#91;link&#93;(X) &#60;tag&#62; &#38;');
    expect(tableText('River · The Vale')).toBe('River · The Vale');
  });

  it('keeps the fork point separate from when the work reached main', () => {
    const graph = chronology([
      { sha: 'a', parents: [] },
      { sha: 'branch', parents: ['a'] },
      { sha: 'b', parents: ['a'] },
      { sha: 'vendor', parents: [] },
      { sha: 'unmerged', parents: ['b', 'vendor'] },
      { sha: 'merge', parents: ['b', 'branch'] },
      { sha: 'later', parents: ['merge', 'branch'] },
    ], ['a', 'b', 'merge', 'later']);
    expect(graph.base.get('branch')).toBe(1);
    expect(graph.integrated.get('branch')).toBe(3);
    expect(graph.base.get('unmerged')).toBe(2);
    expect(graph.integrated.has('unmerged')).toBe(false);
    expect(graph.base.get('vendor')).toBe(0);
    expect(graph.numbers.has('branch')).toBe(false);
  });

  it('indexes an unmerged public tip without calling it integrated or changing the snapshot', () => {
    const commits = [
      { sha: 'a', parents: [] },
      { sha: 'b', parents: ['a'] },
      { sha: 'other', parents: ['a'] },
      { sha: 'tip', parents: ['other'] },
      { sha: 'merged', parents: ['a'] },
      { sha: 'merge', parents: ['b', 'merged'] },
    ].map((row) => ({ ...row, date: '2026-12-19', summary: row.sha, pr: null }));
    const graph = { commits, ...chronology(commits, ['a', 'b', 'merge']) };
    const archive = [{ sha: 'merged', date: '2026-12-18', version: '0.0.1+exp.merged', branches: ['original'] }];
    const rows = stageExperiments(archive, graph, new Map([['main', 'merge'], ['research', 'tip']]));
    expect(rows.map((row) => row.sha).sort()).toEqual(['merged', 'other', 'tip']);
    expect(rows.find((row) => row.sha === 'tip')).toMatchObject({
      version: '0.0.1+exp.tip', branches: ['research'], integrated: null,
    });
    expect(rows.find((row) => row.sha === 'merged')).toMatchObject({ integrated: '0.0.3' });
    expect(archive[0]).not.toHaveProperty('integrated');
  });

  it('links a milestone only when the note, number and peeled Git target agree', () => {
    const builds = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((sha, i) => ({
      sha, version: '0.0.' + (i + 1), tags: i === 0 ? ['v0.0.12'] : [],
    }));
    const tags = ['v0.0.1\ta', 'v0.0.2\tb', 'v0.0.3\ttagObject\tc', 'v0.0.4\tb',
      'v0.0.5\te', 'v0.0.6\tf', 'v0.0.7-snapshot\tg'];
    const pending = new Map([['0.0.5', undefined], ['0.0.6', 'Text without a heading']]);
    const result = stageMilestones(builds, tags, (id) => pending.has(id) ? pending.get(id) : '# The ford');
    expect(result.map((r) => r.tags)).toEqual([['v0.0.12'], ['v0.0.2'], ['v0.0.3'], [], [], [], []]);
    expect(result[2]?.releaseTitle).toBe('The ford');
    expect(builds[2]?.tags).toEqual([]);
  });

  it('checks every identity and rejects a rewritten historical row', () => {
    validate(ledger, experiments);
    const edited = structuredClone(ledger);
    edited.builds[11].commit = '12345678';
    expect(() => validate(edited, experiments)).toThrow(/position/);
    expect(() => validate(ledger, [experiments[0], ...experiments])).toThrow(/repeated/);
  });

  it('indexes the release tag, package change and documentation separately', () => {
    const row = (n: number) => ledger.builds[n - 1];
    expect(row(961).archivalLabels).toContain('0.0.48');
    expect(row(1033).tags).toEqual(['v0.0.48']);
    expect(row(1033).releaseRecord).toBe('0.0.48.md');
    expect(row(1034).recordsIntroduced).toContain('0.0.48.md');
    expect(row(17).tags).toEqual(['v0.0.5']);
    expect(row(18).tags).toEqual(['v0.0.5-npc']);
    expect(row(18).releaseRecord).toBe('0.0.5-people.md');
    expect(experiments.find((e: {sha: string}) => e.sha.startsWith('6a54f5c9'))).toMatchObject({
      version: '0.0.35+exp.6a54f5c97cee', integrated: '0.0.39', labels: ['0.0.11'],
    });
  });

  it('links every published release to its original source and a consistent heading', () => {
    const map = readFileSync('docs/production/release-map.md', 'utf8');
    for (const row of ledger.builds) {
      for (const tag of row.tags) {
        const doc = readFileSync(join('docs/production/releases', row.releaseRecord), 'utf8');
        expect(doc.split('\n')[0]).toContain('Tervain ' + row.version + ' ');
        expect(doc).toContain('/commit/' + row.sha);
        expect(map.split('\n').some(line => line.includes('/commit/' + row.sha) &&
          line.includes('/releases/tag/' + tag + ')'))).toBe(true);
      }
    }
  });
});
