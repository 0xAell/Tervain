# HANDOFF — Hollowmere

## State (2026-07-27, kickoff 1)
- Vertical slice **dev-complete**: title→class→2 pockets→shrine→2-phase boss→victory/death loop, saves, souls/level, flask.
- Gates GREEN: `npm run test` 22/22 (incl. reaver+vessel bot full playthroughs, determinism hash, telegraph counterplay, save roundtrip) · `npm run build` clean · `npm run shots` 8 shots + zero console errors.
- Look pass done at locked exposure 1.18 (dark-mere palette, lantern amber, flagstone grid, arena braziers). Shots in `shots/` (git-ignored, regenerate with `npm run shots`).

## Owner gates (not yet run)
- **10-min real playthrough on a display** (feel: dodge timing, boss difficulty, class balance).
- Real-GPU fps check (headless swiftshader probe reads ~15-25; meaningless for product verdict — R55).
- Mobile/touch: OUT OF SCOPE this slice (desktop-first; `build-mobile-threejs-games` skill available for a later round).

## Deliberate scope locks
- No inventory/equipment UI, no zone transitions, one zone, two enemy kinds + boss.
- Assets 100% procedural ($0, R44-compliant: no gray blobs — silhouettes + palette + lighting carry the look).
- Difficulty tuned so the scripted bot clears with ≤4 deaths; humans will die more — intended souls-lite feel, owner verdict pending.

## Known rough edges (candidates for kickoff 2)
- Warden bolt is dodgeable by walking laterally at range (projectile aimed at cast-lock position) — intended, but may read as easy.
- Title backdrop reuses a hidden idle sim; the lone figure on the causeway is visible (reads as mood, kept).
- ~~Melee arc VFX orientation approximate~~ → FIXED v0.1.1 (arcs were z-mirrored: flat-sector yaw is `atan2(-z, x)` under XYZ euler with rotation.x=-π/2). Also added: aim ground marker, enemy windup rear-back/lunge motion, enemy separation (sim), ground decals lifted above flagstone tiles (y 0.09). Verification lesson: page.screenshot can bury ground decals under the DOM hit-flash tint — raw canvas dump (`toDataURL` inside rAF after render) is the truthful probe; `window.__hmR` exposes the renderer for this.
- Boss arena could use a unique floor treatment + arena-lock walls (currently leash 99 keeps him engaged).

## Recipes
- Retune combat: edit `src/sim/content.ts` only, then `npm run test` (bot completability is the regression net).
- New enemy: add `EnemyDef` + spawn in a pocket; sim AI handles melee/ranged via `melee`/`preferRange`.
- Deploy: `npx vercel deploy --prod` (static vite build, project `hollowmere`).

## v0.2.x real-asset round (2026-07-28)
- **v0.2.0 "kaykit causeway"** (`a44ae1c`): procedural rigs → KayKit CC0 animated GLBs (Adventurers/Skeletons; 76-95 clips embedded). Reaver→Knight, Vessel→Mage, husk→Skeleton_Minion, warden→Skeleton_Mage(+Staff), boss→Skeleton_Warrior(+Blade). View-layer anim state machine: attack clips play once on windup entry, timeScale-stretched over sim windup+active+recover; telegraphs/counterplay unchanged. EnvKit (`src/render/environment.ts`): Dungeon Remastered + Halloween Bits props (pillars/graves/rubble/arch/lantern posts/fences/bones/coffins/dead trees), load-time Box3 bake, procedural fallback kept if kit fails to load.
- **v0.2.1 "the mere hums"** (`f14714f`): CC0 audio — explore/boss dark-ambient beds (bassimat) with crossfade-wrap looping (beds are non-seamless; dual alternating sources, 2.5s equal-power wrap; 1.5s bus crossfade on boss state), sample SFX layer (sword swing/impact, magic casts, bone rattles) with ±4% pitch jitter over the kept synth engine. `window.__hmA.debugState()` for audio QA.
- **Provenance:** `public/models/{char,env}/PROVENANCE.md`, `public/audio/PROVENANCE.md`; quarantine + provenance.json + page snapshots in `~/GameAssets/inbox/` (R53).
- **Lessons:** GLTFLoader strips dots from node names (`handslot.r` → `handslotr`) — socket-name miss = *silent* attach failure; verify via scene-graph probe, not console silence. Judge scatter props in-camera, not by native bbox (skull ×0.45, coffin ×0.6, ribcage dropped — reads as a spiral from iso top-down). `tools/shot.mjs` port is `SHOT_PORT`-overridable (4173/4179 were held by other projects' vite — don't kill unknown listeners).
- Gates green at both commits: vitest 22/22, tsc+build, 8 shots + probes 0 console errors, live prod smoke (bot plays, beds switch, samples loaded).

## Codex auxiliary slice — relic progression (2026-07-28)

- Branch/worktree: `codex/hollowmere-relics` at `~/.codex/worktrees/hollowmere-relics`, rebased onto
  Claude's clean, pushed real-asset/audio head `d9805fe` (`a44ae1c` models, `f14714f` audio).
  Model/audio implementations were preserved unchanged; the only code overlap was the combined
  user-facing version label in `src/main.ts`. The shot-runner lifecycle was hardened afterward
  without changing game rendering or mixing.
- Adds deterministic pocket relics: Mourning Edge (+3 damage) and Barrow Heart (+20 max HP), one
  atomic equipment slot, `Tab`-open/`Esc`-close inventory dialog, HUD readout, and
  `?fixture=inventory`.
- Save schema is v2; valid v1 saves migrate cleared-pocket rewards without duplication.
- Gates: vitest 27/27, strict TypeScript + Vite build, keyboard relic E2E (HP 110→130, visible HUD
  feedback, v2 save/continue persistence), and state-specific checks of all eight existing fixtures
  with zero console errors.
- `tools/shot.mjs` now launches Vite directly, health-checks it, uses an asset-aware readiness
  timeout, and always closes browser/server resources. All eight canonical captures pass with zero
  console/page errors; the 12-second headless probe advances beyond 300 ticks.
- Read-only review of the landed asset pass and ordered follow-ups:
  `docs/CODEX_AUX_REVIEW_2026-07-28.md`.
- Official-source/license/commit/hash cross-check:
  `docs/CODEX_ASSET_RESEARCH_2026-07-28.md`.
