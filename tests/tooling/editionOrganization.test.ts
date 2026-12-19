import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EDITION_REDIRECTS, stageEditionRedirects } from '../../tools/stage-edition-redirects.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relPath: string) => readFileSync(join(root, relPath), 'utf8');
const json = <T>(relPath: string) => JSON.parse(read(relPath)) as T;

const EDITIONS = [
  { folder: '', expected: '0.0.1146' },
  { folder: 'v0.0.1150', expected: '0.0.1150' },
  { folder: 'v0.0.1189', expected: '0.0.1189' },
  { folder: 'v0.0.1190', expected: '0.0.1190' },
  { folder: 'v0.0.1191', expected: '0.0.1191' },
  { folder: 'v0.0.1198', expected: '0.0.1198' },
] as const;

describe('pre-0.1 0.0.x chronological prototype edition organization', () => {
  it('keeps every edition package and lockfile strictly on its canonical 0.0.x build number', () => {
    const seen = new Set<string>();
    for (const { folder, expected } of EDITIONS) {
      const prefix = folder ? `${folder}/` : '';
      const pkg = json<{ version: string }>(`${prefix}package.json`);
      const lock = json<{ version: string; packages: Record<string, { version?: string }> }>(`${prefix}package-lock.json`);
      expect(pkg.version, `${prefix}package.json`).toBe(expected);
      expect(pkg.version).toMatch(/^0\.0\.[1-9]\d{3,}$/);
      expect(lock.version, `${prefix}package-lock.json`).toBe(expected);
      expect(lock.packages['']?.version, `${prefix}package-lock.json root package`).toBe(expected);
      expect(seen.has(pkg.version), `duplicate edition version ${pkg.version}`).toBe(false);
      seen.add(pkg.version);
    }
  });

  it('removes legacy v0.1–v0.4 and colliding v0.0.1–v0.0.5 root directories', () => {
    for (const legacy of ['v0.1', 'v0.2', 'v0.3', 'v0.4', 'v0.0.1', 'v0.0.2', 'v0.0.3', 'v0.0.4', 'v0.0.5']) {
      expect(existsSync(join(root, legacy)), `${legacy}/ should not exist at repo root`).toBe(false);
    }
    for (const active of [
      'v0.0.1150',
      'v0.0.1189',
      'v0.0.1190',
      'v0.0.1191',
      'v0.0.1198',
      'docs/production/editions.md',
      'docs/production/version-ledger.md',
      'docs/production/version-ledger.json',
    ]) {
      expect(existsSync(join(root, active)), `${active} must exist`).toBe(true);
    }
  });

  it('verifies the canonical 0.0.x version ledger has strictly monotonic non-colliding labels', () => {
    const ledger = json<{
      totalMainlineBuilds: number;
      activeEditions: { version: string }[];
      builds: { version: string; build: number; commit: string }[];
    }>('docs/production/version-ledger.json');
    expect(ledger.totalMainlineBuilds).toBeGreaterThanOrEqual(1192);
    expect(ledger.builds).toHaveLength(ledger.totalMainlineBuilds);
    for (let i = 0; i < ledger.builds.length; i++) {
      const row = ledger.builds[i]!;
      expect(row.build).toBe(i + 1);
      expect(row.version).toBe(`0.0.${i + 1}`);
      expect(row.commit).toMatch(/^[0-9a-f]{8}$/);
    }
    expect(ledger.activeEditions.map((e) => e.version)).toEqual([
      '0.0.1146',
      '0.0.1150',
      '0.0.1188',
      '0.0.1189',
      '0.0.1190',
      '0.0.1191',
    ]);
  });

  it('keeps runtime title stamps and C# bridge versions aligned with their canonical 0.0.x builds', () => {
    expect(read('v0.0.1190/client/Runtime/Bridge.cs')).toContain('Version() => "0.0.1190"');
    expect(read('v0.0.1190/index.html')).toContain('TERVAIN &nbsp; 0.0.1190');
    expect(read('v0.0.1190/solo.html')).toContain('Tervain · 0.0.1188');
    expect(read('v0.0.1189/src/ui.js')).toContain('TERVAIN &nbsp; 0.0.1189');
    expect(read('v0.0.1198/index.html')).toContain('0.0.1198 &nbsp; · &nbsp; Pre-alpha');
    expect(read('v0.0.1191/index.html')).toContain('TERVAIN &nbsp; 0.0.1191');
  });

  it('stages query-preserving canonical alias and legacy URL redirects for GitHub Pages', () => {
    const tempDist = mkdtempSync(join(tmpdir(), 'tervain-redirects-'));
    try {
      const written = stageEditionRedirects(tempDist);
      expect(written).toEqual([
        'v0.0.1146/index.html',
        'v0.0.1188/index.html',
        'v0.0.1/index.html',
        'v0.0.2/index.html',
        'v0.0.3/index.html',
        'v0.0.3/solo.html',
        'v0.0.4/index.html',
        'v0.0.5/index.html',
        'v0.1/index.html',
        'v0.2/index.html',
        'v0.3/index.html',
        'v0.3/solo.html',
        'v0.4/index.html',
      ]);
      for (const entry of EDITION_REDIRECTS) {
        const html = readFileSync(join(tempDist, entry.from), 'utf8');
        expect(html).toContain(`url=${entry.to}`);
        expect(html).toContain('next.search = location.search');
        expect(html).toContain('next.hash = location.hash');
      }
    } finally {
      rmSync(tempDist, { recursive: true, force: true });
    }
    const pagesWorkflow = read('.github/workflows/pages.yml');
    expect(pagesWorkflow).toContain('node tools/stage-edition-redirects.mjs dist');
    expect(pagesWorkflow).toContain('dist/v0.0.1150/');
    expect(pagesWorkflow).toContain('dist/v0.0.1189/');
    expect(pagesWorkflow).toContain('dist/v0.0.1190/');
    expect(pagesWorkflow).toContain('dist/v0.0.1191/');
    expect(pagesWorkflow).toContain('dist/v0.0.1198/');
    expect(pagesWorkflow).toContain('node tools/stage-showcase.mjs dist');
  });

  it('links to each published edition from the title screen', () => {
    const menu = read('src/isometric/interface.ts');
    for (const { folder } of EDITIONS.slice(1)) expect(menu).toContain(`'./${folder}/'`);
    expect(menu).toContain("'./v0.0.1190/solo.html'");
  });

  it('runs all four playthroughs under the protected status name after renaming the edition', () => {
    const crossing = read('.github/workflows/pages.yml').split('  crossing-build:')[1]?.split('  island:')[0] ?? '';
    const [jobs, gate] = crossing.split('  crossing:\n');
    expect(jobs).toContain('working-directory: v0.0.1190');
    expect(jobs).toContain('journey: [browser, solo, solo-river, solo-caravan]');
    expect(jobs).toContain('JOURNEY: ${{ matrix.journey }}');
    expect(jobs).toContain('site=http://127.0.0.1:4173/Tervain/v0.0.1190/');
    expect(jobs).toContain('if [[ "$JOURNEY" != browser ]]; then site+=solo.html; fi');
    expect(jobs).toContain('npm run "test:$JOURNEY" -- "$site"');
    expect(gate).toContain('name: Tervain 0.3 desktop and touch playthrough');
    expect(gate).toContain('needs: [crossing-build, crossing-journeys]');
    expect(gate).toContain('if: always()');
    expect(gate).toContain('test "$BUILD_RESULT" = success && test "$PLAY_RESULT" = success');
  });
});
