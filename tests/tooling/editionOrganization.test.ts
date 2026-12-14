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
  { folder: '', expected: '0.0.1' },
  { folder: 'v0.0.2', expected: '0.0.2' },
  { folder: 'v0.0.3', expected: '0.0.3' },
  { folder: 'v0.0.4', expected: '0.0.4' },
  { folder: 'v0.0.5', expected: '0.0.5' },
] as const;

describe('pre-0.1 0.0.x prototype edition organization', () => {
  it('keeps every edition package and lockfile strictly on the 0.0.x line', () => {
    for (const { folder, expected } of EDITIONS) {
      const prefix = folder ? `${folder}/` : '';
      const pkg = json<{ version: string }>(`${prefix}package.json`);
      const lock = json<{ version: string; packages: Record<string, { version?: string }> }>(`${prefix}package-lock.json`);
      expect(pkg.version, `${prefix}package.json`).toBe(expected);
      expect(pkg.version).toMatch(/^0\.0\.(?:0|[1-9]\d*)$/);
      expect(lock.version, `${prefix}package-lock.json`).toBe(expected);
      expect(lock.packages['']?.version, `${prefix}package-lock.json root package`).toBe(expected);
    }
  });

  it('removes legacy v0.2, v0.3, and v0.4 root directories', () => {
    for (const legacy of ['v0.1', 'v0.2', 'v0.3', 'v0.4']) {
      expect(existsSync(join(root, legacy)), `${legacy}/ should not exist at repo root`).toBe(false);
    }
    for (const active of ['v0.0.2', 'v0.0.3', 'v0.0.4', 'v0.0.5', 'docs/production/editions.md']) {
      expect(existsSync(join(root, active)), `${active} must exist`).toBe(true);
    }
  });

  it('keeps runtime title stamps and C# bridge versions aligned with their 0.0.x packages', () => {
    expect(read('v0.0.3/client/Runtime/Bridge.cs')).toContain('Version() => "0.0.3"');
    expect(read('v0.0.3/index.html')).toContain('TERVAIN &nbsp; 0.0.3');
    expect(read('v0.0.3/solo.html')).toContain('Tervain · 0.0.3');
    expect(read('v0.0.4/src/ui.js')).toContain('TERVAIN &nbsp; 0.0.4');
    expect(read('v0.0.5/index.html')).toContain('TERVAIN &nbsp; 0.0.5');
  });

  it('stages query-preserving legacy URL redirects for GitHub Pages', () => {
    const tempDist = mkdtempSync(join(tmpdir(), 'tervain-redirects-'));
    try {
      const written = stageEditionRedirects(tempDist);
      expect(written).toEqual([
        'v0.0.1/index.html',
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
    expect(pagesWorkflow).toContain('dist/v0.0.2/');
    expect(pagesWorkflow).toContain('dist/v0.0.3/');
    expect(pagesWorkflow).toContain('dist/v0.0.4/');
    expect(pagesWorkflow).toContain('dist/v0.0.5/');
  });

  it('links to each published edition from the title screen', () => {
    const menu = read('src/isometric/interface.ts');
    for (const { folder } of EDITIONS.slice(1)) expect(menu).toContain(`'./${folder}/'`);
    expect(menu).toContain("'./v0.0.3/solo.html'");
  });

  it('runs all four playthroughs under the protected status name after renaming the edition', () => {
    const crossing = read('.github/workflows/pages.yml').split('  crossing-build:')[1]?.split('  island:')[0] ?? '';
    const [jobs, gate] = crossing.split('  crossing:\n');
    expect(jobs).toContain('working-directory: v0.0.3');
    expect(jobs).toContain('journey: [browser, solo, solo-river, solo-caravan]');
    expect(jobs).toContain('JOURNEY: ${{ matrix.journey }}');
    expect(jobs).toContain('site=http://127.0.0.1:4173/Tervain/v0.0.3/');
    expect(jobs).toContain('if [[ "$JOURNEY" != browser ]]; then site+=solo.html; fi');
    expect(jobs).toContain('npm run "test:$JOURNEY" -- "$site"');
    expect(gate).toContain('name: Tervain 0.3 desktop and touch playthrough');
    expect(gate).toContain('needs: [crossing-build, crossing-journeys]');
    expect(gate).toContain('if: always()');
    expect(gate).toContain('test "$BUILD_RESULT" = success && test "$PLAY_RESULT" = success');
  });
});
