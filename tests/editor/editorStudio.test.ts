import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { axialToWorld, worldToAxial } from '../../editor/src/overlays';
import type { CatalogData } from '../../editor/src/types';
import {
  ALLOWED_REPO_PREFIXES,
  parseEditorUrlState,
  resolveRepoAssetUrl,
  serializeEditorUrlState,
} from '../../editor/src/urls';
import { buildEditorCatalog } from '../../editor/tools/build-catalog.mjs';
import { productionEditorRepoBase } from '../../editor/vite.config';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const catalogFile = join(root, 'editor/src/generated/catalog.json');

describe('Tervain Asset & Animation Studio catalog and URL delivery', () => {
  it('keeps editor/src/generated/catalog.json up to date with every tracked 3D model, rig, motion library, swatch, and HUD icon', () => {
    expect(existsSync(catalogFile)).toBe(true);
    const saved = JSON.parse(readFileSync(catalogFile, 'utf8')) as CatalogData;
    const fresh = buildEditorCatalog() as unknown as CatalogData;
    expect(saved).toEqual(fresh);
    expect(saved.counts.assets).toBeGreaterThanOrEqual(200);
    expect(saved.counts.animatedAssets).toBeGreaterThanOrEqual(60);
    expect(saved.counts.residentMotionClips).toBeGreaterThanOrEqual(40);
    expect(saved.counts.handTools).toBeGreaterThanOrEqual(8);
    expect(saved.counts.paletteSwatches).toBeGreaterThanOrEqual(60);
    expect(saved.counts.hudIcons).toBeGreaterThanOrEqual(50);

    const seenIds = new Set<string>();
    for (const asset of saved.assets) {
      expect(seenIds.has(asset.id), `duplicate asset id ${asset.id}`).toBe(false);
      seenIds.add(asset.id);
      expect(ALLOWED_REPO_PREFIXES.some((p) => asset.repoPath.startsWith(p))).toBe(true);
      expect(existsSync(join(root, asset.repoPath)), asset.repoPath).toBe(true);
      if (asset.rigPath) {
        expect(existsSync(join(root, asset.rigPath)), asset.rigPath).toBe(true);
      }
      expect(asset.triangles).toBeGreaterThan(0);
    }
  });

  it('resolves repository asset URLs safely in local preview and commit-pinned GitHub Pages builds', () => {
    const sha = 'a'.repeat(40);
    const hostedBase = productionEditorRepoBase('build', 'production', {
      GITHUB_ACTIONS: 'true',
      GITHUB_SHA: sha,
    } as unknown as NodeJS.ProcessEnv);
    expect(hostedBase).toBe(`https://raw.githubusercontent.com/0xAell/Tervain/${sha}/`);
    expect(productionEditorRepoBase('serve', 'development', {} as unknown as NodeJS.ProcessEnv)).toBe('');
    expect(() =>
      productionEditorRepoBase('build', 'production', {
        GITHUB_ACTIONS: 'true',
        GITHUB_SHA: 'short',
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(/40-character GITHUB_SHA/);

    expect(
      resolveRepoAssetUrl(
        'public/models/npcs/rillford-reeve.glb',
        '',
        'http://127.0.0.1:4173/Tervain/editor/',
      ),
    ).toBe('http://127.0.0.1:4173/Tervain/editor/__repo__/public/models/npcs/rillford-reeve.glb');

    expect(
      resolveRepoAssetUrl(
        'assets/models/vale-kit/tools/axe.glb',
        hostedBase,
        'https://0xaell.github.io/Tervain/editor/',
      ),
    ).toBe(`https://raw.githubusercontent.com/0xAell/Tervain/${sha}/assets/models/vale-kit/tools/axe.glb`);

    for (const bad of [
      '',
      '../package.json',
      'public/models/../../README.md',
      '/public/models/hero/weathered-wanderer-hero-sealed.glb',
      'src/core/game/game.ts',
      'public/models/npcs/rillford-reeve.glb?token=1',
    ]) {
      expect(() => resolveRepoAssetUrl(bad, '', 'http://127.0.0.1:4173/Tervain/editor/')).toThrow();
    }
  });

  it('round-trips deep-link URL state and BitCraft pointy-top axial hex coordinates', () => {
    const href = serializeEditorUrlState(
      {
        asset: 'vale-npc-rillford-reeve',
        clip: 'talk.open',
        env: 'dusk',
        shader: 'lit-wire',
        speed: 0.5,
        hex: false,
        human: false,
        bounds: true,
        skel: true,
        ref: 'wr-tervain-hero-warden',
        tool: 'kit-axe',
      },
      'https://0xaell.github.io/Tervain/editor/?old=1',
    );
    const parsed = parseEditorUrlState(new URL(href).search);
    expect(parsed).toEqual({
      asset: 'vale-npc-rillford-reeve',
      clip: 'talk.open',
      env: 'dusk',
      shader: 'lit-wire',
      speed: 0.5,
      hex: false,
      human: false,
      bounds: true,
      skel: true,
      ref: 'wr-tervain-hero-warden',
      tool: 'kit-axe',
    });

    for (let q = -4; q <= 4; q++) {
      for (let r = -4; r <= 4; r++) {
        const { x, z } = axialToWorld(q, r);
        expect(worldToAxial(x, z)).toEqual({ q, r });
      }
    }
  });
});
