# Improvement suggestions, December 2026

Status: **suggestions for discussion, not decisions.** Nothing here changes code or behaviour. Each item says what was observed on `main` at `79a5e79fe`, why it matters, and a small first step. Items are ordered by expected payoff. The register in [decisions](../decisions.md) remains the place to record anything adopted.

## 1. Repository weight

- **Observed:** the packed git history is about 4.9 GiB. `assets/` is about 525 MB in the working tree. About 2,700 binary files (models, images, audio) are tracked directly. `v0.3/assets/models` ships every model twice, as `.glb` (12 MB) and `.fbx` (12 MB).
- **Why it matters:** clones, CI checkouts and every contributor's first fetch pay for it, and the cost only grows because each re-export of a binary adds a full new blob to history.
- **First step:** move binaries to Git LFS (or a release-asset bucket pinned by hash in the existing asset manifest) for new commits, and stop committing the `.fbx` copies that only a Unity fork needs. Generate them in the release job instead, since `v0.3/tools/` already rebuilds them deterministically. Do not rewrite history without agreement from every open branch.

## 2. Two parallel combat and dialogue UIs

- **Observed:** `main` now has `v0.3/src/combat-ui.js`, `dialogue-panel.js` and their CSS from the turn-based combat change. Open PR #970 adds a separate kit under `v0.3/src/ui/liquid-glass/` with its own dialogue panel, action dock and dice roller.
- **Why it matters:** two panels with the same job will drift. Players should see one visual language, and contributors should know which one to extend.
- **First step:** pick one owner per widget. A workable split is to keep the shipped rules and state in `combat-ui.js` and adopt the kit's tokens and surface styles for presentation. Then delete whichever duplicate is left. Port the kit's unit-tested rules helpers only where they replace untested logic.

## 3. Accessibility gaps in the current stylesheets

- **Observed:** `style.css`, `combat-ui.css` and `dialogue-panel.css` contain no `prefers-reduced-motion` rule. `combat-ui.css` uses `backdrop-filter` with no reduced-transparency fallback. `index.html` has about 22 `aria-` attributes in total.
- **Why it matters:** the vertical-slice brief already lists reduced motion and a high-contrast option as acceptance items, so this is committed scope, not polish.
- **First step:** add one shared block that shortens animations and removes blur under `prefers-reduced-motion` and `prefers-reduced-transparency`, then add a Playwright check in `tools/play.mjs` that loads with those media features emulated and confirms the HUD stays readable.

## 4. Test coverage of the browser client

- **Observed:** `v0.3/tests` holds two Node tests (`art.test.mjs`, `river.test.mjs`) plus the C# core tests. The files `scene.js` (about 1,060 lines) and `main.js` (about 640 lines) carry most behaviour and are covered only by the end-to-end playthrough.
- **Why it matters:** the playthrough is slow and coarse. A failure says the journey broke but not where.
- **First step:** extract pure helpers from `scene.js` and `main.js` (camera clamps, target selection, save migration) into small modules and test them the way `river.test.mjs` tests river life. Start with save loading, because a bad migration loses player progress.

## 5. One source of truth for palette and tokens

- **Observed:** `art/vale.json` feeds a handful of CSS variables through `vite.config.mjs`. Component stylesheets then hard-code further colours and radii.
- **Why it matters:** the Vale kit, the cast, the grotto pack and the UI each carry near-duplicate swatches, and a palette change has to be repeated by hand.
- **First step:** generate a `tokens.css` from `vale.json` at build time (extending the existing Vite plugin) and replace hard-coded colours in the stylesheets as they are touched. Add a test that fails when a swatch referenced in code is missing from the JSON.

## 6. Build and delivery

- **Observed:** CI runs many matrix shards and several playthrough jobs. The `play-gate` check needs a GPU machine and a pasted `PASS` line, so it stays red on pull requests that touch only assets or documentation.
- **Why it matters:** a permanently red required check teaches contributors to ignore red checks.
- **First step:** let `play-gate` skip itself, with a clear "not applicable" status, when a pull request changes no file under `src/`, `v0.2/`, `v0.3/src/` or `v0.3/client/`. Keep it mandatory for runtime changes.

## 7. Performance budget for the 3D client

- **Observed:** the 3D scene loads glTF models, a water shader and per-surface shader patches. There is no recorded draw-call, triangle or load-time budget for 0.3 next to the existing `docs/perf` records.
- **Why it matters:** the new packs add tens of thousands of triangles and emissive materials. Without a budget, regressions show up only as player complaints.
- **First step:** record a baseline (draw calls, triangles, JS heap, first-interactive time on a mid-range laptop and a phone) and let `tools/play.mjs` fail when a run exceeds it by a set margin.

## 8. Contributor onboarding

- **Observed:** the repository has many scripts, three generations (`src/`, `v0.2/`, `v0.3/`) and a long dated-record style in `docs/engineering`.
- **Why it matters:** a newcomer has to read a lot to learn which folder is live.
- **First step:** add a short "Which folder is current?" table to the root `README.md` and `CONTRIBUTING.md`, with the build command and the owner doc for each generation.

## Not suggested

- A framework rewrite of the browser client. The current plain-module approach is small and fast, and none of the items above need a framework.
- Rewriting git history. Item 1 can be done going forward.

## How these were found

By reading the tree, file sizes, stylesheets, workflows and open pull requests on `main`. The CI timings, runtime frame times and the real size of a fresh clone were not measured for this note, so the numbers above are sizes from the local checkout, not benchmarks.
