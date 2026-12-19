import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'tervain-publish-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function write(file: string, text: string) {
  const target = join(dir, file);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text);
}

describe('the version manifests on Pages', () => {
  const { activeEditions: historical } = JSON.parse(readFileSync('docs/production/version-ledger.json', 'utf8')) as {
    activeEditions: { version: string; route: string }[];
  };
  const activeEditions = [...historical, { version: '0.0.1198', route: '/Tervain/v0.0.1198/' }];
  const root = JSON.stringify({ version: '0.0.1146', revision: '91ad367' });
  const stage = () => spawnSync(process.execPath, ['tools/stage-edition-redirects.mjs', dir], { encoding: 'utf8' });

  beforeEach(() => {
    write('version.json', root);
    for (const { route } of activeEditions) {
      const file = route.slice('/Tervain/'.length) + (route.endsWith('/') ? 'index.html' : '');
      write(file, '<title>Game</title>');
    }
  });

  it('keeps the root stamp intact and identifies all seven worlds, including both shared entries', () => {
    const result = stage();
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(dir, 'version.json'), 'utf8')).toBe(root);
    expect(activeEditions).toHaveLength(7);
    for (const { version, route } of activeEditions) {
      const file = join(dir, 'v' + version, 'version.json');
      expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ version, route, revision: '91ad367' });
    }
  });

  it('fails staging if a linked world was omitted from the deployed artifacts', () => {
    rmSync(join(dir, 'v0.0.1190/solo.html'));
    const result = stage();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Edition 0.0.1188');
  });

  it('fails when the new game is omitted, even if the frozen six-edition archive is intact', () => {
    rmSync(join(dir, 'v0.0.1198/index.html'));
    const result = stage();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Edition 0.0.1198');
  });

  it('refuses to propagate a stale root edition', () => {
    write('version.json', '{"version":"0.0.1","revision":"91ad367"}');
    expect(stage().stderr).toContain('Root version.json');
  });
});

// Run the actual workflow helper offline. Both CLIs are shell functions and the
// test process has no inherited credentials, user config, or repository access.
const first = 'a'.repeat(40);
const second = 'b'.repeat(40);
const latest = 'c'.repeat(40);
const mockCommands = `
  git() {
    case "$*" in
      'rev-parse --is-shallow-repository') echo false ;;
      'rev-list --first-parent --reverse HEAD') printf '%s\\n' "$FIRST" "$SECOND" "$LATEST" ;;
      'rev-parse --verify --end-of-options '*) echo "$COMMIT" ;;
      'ls-remote --tags origin '*) printf '%s\\n' "$TAG_REFS" ;;
      'diff --no-renames '*) printf '%s\\n' "$CHANGED" ;;
      *) echo "Unexpected git command $*" >&2; return 1 ;;
    esac
  }
  gh() {
    case "$*" in
      'run list --workflow pages.yml --branch main --event push --status success '*)
        if [[ "$*" == *'--commit '* ]]; then
          [[ "$*" == *"--commit $PASSED" ]] && echo "$PASSED"
          return 0
        fi
        echo "$PASSED" ;;
      'api --paginate '*) echo "$EXISTING" ;;
      'release create '*) echo "$*" ;;
      *) echo "Unexpected gh command $*" >&2; return 1 ;;
    esac
  }
  source ./release-milestone.sh
`;

function runMilestone(overrides: Record<string, string> = {}) {
  write('release-milestone.sh', readFileSync('tools/release-milestone.sh', 'utf8'));
  write('offline.sh', mockCommands);
  write('docs/production/milestones/0.0.2.md', '# A new tide\n\nUpdated water.\n');
  return spawnSync('bash', ['./offline.sh'], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      PATH: '/usr/bin:/bin', RUNNER_TEMP: dir, GH_REPO: 'owner/game', GITHUB_EVENT_NAME: 'push',
      FIRST: first, SECOND: second, LATEST: latest, BEFORE: second, PASSED: second,
      CHANGED: 'docs/production/milestones/0.0.2.md', EXISTING: '', TAG_REFS: '',
      ...overrides,
    },
  });
}

describe('opt-in chronological milestones', () => {
  it('publishes the requested passed revision even if later commits exist on main', () => {
    const result = runMilestone();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('release create v0.0.2 --target ' + second + ' --title Tervain 0.0.2 — A new tide');
    expect(readFileSync(join(dir, 'notes.md'), 'utf8').trim()).toBe('Updated water.');
  });

  it('ignores edits to legacy records and never republishes an existing release', () => {
    const legacy = runMilestone({ CHANGED: 'docs/production/releases/0.0.2.md' });
    expect(legacy.status, legacy.stderr).toBe(0);
    expect(legacy.stdout).not.toContain('release create');
    const existing = runMilestone({ EXISTING: 'v0.0.2' });
    expect(existing.status, existing.stderr).toBe(0);
    expect(existing.stdout).toContain('already has a release');
    expect(existing.stdout).not.toContain('release create');
  });

  it('accepts an exact annotated alias on dispatch and rejects conflicting tags', () => {
    const match = runMilestone({
      GITHUB_EVENT_NAME: 'workflow_dispatch', COMMIT: second,
      TAG_REFS: first + '\trefs/tags/v0.0.2\n' + second + '\trefs/tags/v0.0.2^{}',
    });
    expect(match.status, match.stderr).toBe(0);
    expect(match.stdout).toContain('release create v0.0.2');
    const conflict = runMilestone({ TAG_REFS: first + '\trefs/tags/v0.0.2' });
    expect(conflict.status).not.toBe(0);
    expect(conflict.stderr).toContain('already identifies another commit');
  });

  it('rejects an unverified revision or a feature commit outside the mainline', () => {
    expect(runMilestone({ PASSED: latest }).stderr).toContain('No successful Pages check');
    expect(runMilestone({ GITHUB_EVENT_NAME: 'workflow_dispatch', COMMIT: 'd'.repeat(40) }).stderr)
      .toContain('not a first-parent commit');
  });
});
