# Hollowmere auxiliary review — 2026-07-28

Scope: read-only review of Claude's asset/avatar pass (`a44ae1c`) and audio pass (`f14714f`), plus
the independent relic slice on `codex/hollowmere-relics`. Renderer, avatar, environment, public
model/audio, and mixing behavior were preserved while rebasing this branch. The only later edit in
that set was QA runner lifecycle hardening documented in item 9.

## What is already strong

- The deterministic simulation remains isolated from Three.js and DOM state.
- KayKit avatars are cloned per entity instead of sharing skeleton state.
- Facing correction is centralized in `avatar.ts`, which avoids repeating the earlier mirrored-yaw bug.
- Model-load failure has an explicit placeholder path rather than leaving a missing entity.
- Environment normalization measures live bounding boxes instead of trusting asset-native scale.

## Highest-value follow-ups after the asset pass

1. **Do not block the title on all five avatar downloads.** The current public character payload is
   about 21 MB and `preloadAvatars()` fetches every class and enemy before the first frame. Load the
   selected player class immediately, warm enemy kinds during the title/class screen, and expose
   visible progress/retry. Compress/optimize GLBs and prove cold-load size and time.
2. **Do not decode both long music beds eagerly.** The 9.2 MB/423 s exploration bed and 6.1 MB/300 s
   boss bed are both fetched and decoded after the first gesture. Their stereo PCM footprint is
   roughly 278 MB before graph overhead, and muted users still trigger the work. Stream long beds
   with media elements or demand-load only the active state; suspend silent loop schedulers.
3. **Gate animation names against each actual GLB.** `Avatar.play()` silently ignores a missing clip,
   while combat code assumes names such as `Unarmed_Melee_Attack_Punch_A` and
   `Spellcast_Shoot`. Add a deterministic all-model contract test that parses every shipped GLB and
   fails when a required locomotion/attack/hurt/death clip is absent.
4. **Centralize combat timing queries.** `renderer.ts` duplicates the sim's private enemy windup and
   active-duration rules. Export a read-only timing descriptor from the authoritative sim/content
   boundary so visuals cannot drift from contact authority after balance changes.
5. **Close the remaining Rule-53 ledger gaps before release.** Character and environment provenance
   now identify author, packs, commits, license, and acquisition date. Add the official listing URLs,
   archive hashes, modification notes, and AI disclosure to the shipping ledger. The independent
   `CODEX_ASSET_SHA256_2026-07-28.txt` snapshot records every currently imported model file.
6. **Make fallback semantics agree with QA.** Avatar load failure falls back visually but logs
   `console.error`; the browser shot gate treats any console error as failure. Decide whether a
   missing required model is fatal, or downgrade an intentional fallback to a structured warning
   while visibly reporting degraded assets.
7. **Split renderer responsibilities after integration, not during it.** `renderer.ts` still owns
   terrain, props, lighting, characters, camera, animation mapping, and sync. Land the asset pass
   first, then extract world construction and avatar synchronization with characterization shots to
   avoid mixing a visual rewrite with an architectural rewrite.
8. **Measure the real budget.** Skinned meshes, mixers, decoded beds, antialiasing, and pixel ratio up to 2 raise
   both CPU and GPU cost. Capture worst-combat draw calls, triangles, animation CPU time, texture
   memory, cold-load bytes, and sustained FPS on real macOS/Windows browsers before adding content.
9. **Keep runner failure distinct from game failure.** This branch now starts Vite directly instead
   of through `npx`, captures child logs/exit codes, health-checks the preview, waits for the asset
   readiness probe, and closes browser/server resources in `finally`. All eight canonical captures
   pass with zero console/page errors.

## Independent slice delivered here

- Two deterministic pocket rewards: Mourning Edge (+3 damage) and Barrow Heart (+20 max HP).
- One atomic relic slot with duplicate-safe grants, owned-item validation, idempotent swaps, and
  health-delta reconciliation.
- v1-to-v2 save migration plus v2 equipment persistence.
- Keyboard-accessible `Tab`-open/`Esc`-close dialog, HUD equipped-state readout, and an inventory
  fixture.
- Unit, production-build, and fixed-server browser QA evidence.
- Official asset-page, source-commit, imported-file hash, and shipping-audio evidence is recorded in
  `CODEX_ASSET_RESEARCH_2026-07-28.md`.
