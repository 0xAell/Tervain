# Version policy

By owner decision (December 2026), **every build and playable prototype in this repository stays strictly on the chronological `0.0.x` pre-alpha line (`0.0.<N>`)** until Tervain reaches its definitive soul and verified vertical slice, at which point **`0.1.0`** will mark the first unified foundation milestone.

## Canonical `0.0.<N>` build numbering (`0.0.1` → `0.0.1192+`)

Across **2,251+ git commits** and **1,013+ pull requests**, Tervain has produced **1,192+ mainline pre-alpha builds**. Rather than collapsing that history into five colliding slot numbers (`0.0.1`–`0.0.5`) or leaving premature `0.1.x`–`0.7.x` version jumps unmapped, every mainline integration on `main` carries its deterministic, non-colliding pre-alpha build version **`0.0.<N>`**, where `N = git rev-list --first-parent --count <commit>` from repository foundation (`8a1726b5`, 29 September 2026):

- **Full chronological index (`0.0.1`–`0.0.1192`):** [Complete Pre-Alpha `0.0.x` Version & Experimentation Ledger](version-ledger.md) (machine-readable [`version-ledger.json`](version-ledger.json)).
- **Active playable editions** ([Pre-Alpha `0.0.x` Prototype Catalog](editions.md)), each stamped with the exact `0.0.<N>` mainline build at which its gameplay lineage culminated:
  - **`0.0.1146`** (Root [`package.json`](../../package.json)) — **Bellwether Vale** isometric riverlands prototype (`src/isometric/`) & engine-agnostic [`src/core/`](../../src/core/README.md) Unreal Engine 5.9 port seed host (culminating at PR #950 *The Bell Road*, `d74e2fc9`).
  - **`0.0.1150`** ([`v0.0.1150/package.json`](../../v0.0.1150/package.json)) — **The Grey Strand** ([`v0.0.1150/README.md`](../../v0.0.1150/README.md)), combining shared Bellwether Vale terrain and living water with Hollowmere fixed-step 60 Hz action combat (`67539228`, PR #951).
  - **`0.0.1188`** ([`v0.0.1190/solo.html`](../../v0.0.1190/solo.html)) — **Rillbank Commons** ([`v0.0.1190/README.md#rillbank-commons`](../../v0.0.1190/README.md#rillbank-commons)), single-player C# WebAssembly hex homesteading, workshop queues, market orders, soil grading, caravan wagon, and reed-punt fishing (`1b8bfe86`, PR #1004; alias `/v0.0.1188/`).
  - **`0.0.1189`** ([`v0.0.1189/package.json`](../../v0.0.1189/package.json)) — **The Wandering Isle** ([`v0.0.1189/README.md`](../../v0.0.1189/README.md)), a standalone sea-turtle village and Sun/Moon/Star tidal-bell voyage (`9ab56d6d`, PR #1007).
  - **`0.0.1190`** ([`v0.0.1190/package.json`](../../v0.0.1190/package.json)) — **The Witness Roads** ([`v0.0.1190/README.md`](../../v0.0.1190/README.md)), running C# WebAssembly BitCraft hex simulation, strict fifth-edition tactical combat (`1 pt/hex`), `LivingVale` town routines, Six-Realms World Atlas, and 2026 shader/cutaway craft (`4914526c`, PR #1010).
  - **`0.0.1191`** ([`v0.0.1191/package.json`](../../v0.0.1191/package.json)) — **The Sundered Accord** ([`v0.0.1191/README.md`](../../v0.0.1191/README.md)), a continuous 32 × 24 km Six-Realm + Moot Isle charter voyage joined by 9 timetabled packet-ship and sky-barge lanes (`60c770ef`, PR #1012).

## Historical release records (reconciled archival filenames)

Before the canonical `0.0.<N>` chronological ledger was established, dated point-in-time records were filed under early 3D tags (`0.0.4`–`0.0.48`) and archival isometric patch numbers (`0.1.4`–`0.1.27`). Each archival record retains its historical filename for tag and link continuity and carries a header callout identifying its canonical `0.0.<N>` build number in [`version-ledger.md`](version-ledger.md):

- Early 3D exploration records (`0.0.12`–`0.0.961`): [`0.0.4`](releases/0.0.4.md) (`0.0.12`), [`0.0.5`](releases/0.0.5.md) (`0.0.13`), [`0.0.7`](releases/0.0.7.md) (`0.0.19`)–[`0.0.18`](releases/0.0.18.md) (`0.0.858`), and [`0.0.48`](releases/0.0.48.md) (`0.0.961`).
- Isometric Bellwether Vale patch records (`0.0.1114`–`0.0.1146`, consolidated into active `0.0.1146`): [`0.1.4`](releases/0.1.4.md) (`0.0.1114`), [`0.1.5`](releases/0.1.5.md) (`0.0.1115`), [`0.1.6`](releases/0.1.6.md) (`0.0.1116`), [`0.1.7`](releases/0.1.7.md) (`0.0.1119`), [`0.1.8`](releases/0.1.8.md) (`0.0.1121`), [`0.1.9`](releases/0.1.9.md) (`0.0.1122`), [`0.1.10`](releases/0.1.10.md) (`0.0.1126`), [`0.1.11`](releases/0.1.11.md) (`0.0.1127`), [`0.1.12`](releases/0.1.12.md) (`0.0.1128`), [`0.1.13`](releases/0.1.13.md) (`0.0.1131`), [`0.1.14`](releases/0.1.14.md) (`0.0.1132`), [`0.1.15`](releases/0.1.15.md) (`0.0.1133`), [`0.1.16`](releases/0.1.16.md) (`0.0.1134`), [`0.1.17`](releases/0.1.17.md) (`0.0.1135`), [`0.1.18`](releases/0.1.18.md) (`0.0.1136`), [`0.1.19`](releases/0.1.19.md) (`0.0.1137`), [`0.1.20`](releases/0.1.20.md) (`0.0.1139`), [`0.1.21`](releases/0.1.21.md) (`0.0.1140`), [`0.1.22`](releases/0.1.22.md) (`0.0.1141`), [`0.1.23`](releases/0.1.23.md) (`0.0.1142`), [`0.1.24`](releases/0.1.24.md) (`0.0.1143`), [`0.1.25`](releases/0.1.25.md) (`0.0.1144`), [`0.1.26`](releases/0.1.26.md) (`0.0.1145`), and [`0.1.27`](releases/0.1.27.md) (`0.0.1146`).

## Builds and releases

Each edition's `package.json` supplies the canonical `0.0.<N>` version shown on its title screen, in C# WebAssembly bridge exports, in debug and benchmark reports, and in `version.json` build stamps (`tests/tooling/editionOrganization.test.ts` and `vite.config.ts` enforce that every package stays strictly on `0.0.x` with zero duplicate version numbers prior to owner sign-off on `0.1.0`). Save compatibility is controlled separately by stable internal storage keys and `SAVE_FORMAT_VERSION`, keeping existing browser saves intact across all editions.

The browser prototypes are the current playable targets. Pull requests follow the [play gate](../engineering/play-gate.md) and CI playthrough suites. After deployment, verify the version and source revision on the [hosted build](https://0xaell.github.io/Tervain/).

## Gate criteria for moving to `0.1.0`

No package moves from `0.0.x` to `0.1.0` until the owner confirms Tervain has achieved a solid, soulful foundation:

- Complete the 30–45 minute [vertical slice](vertical-slice.md) with cohesive world feel and verify its acceptance scenarios.
- Resolve defects that break progress, controls, camera readability, or save and reload. Record remaining limitations against the candidate.
- Review art, animation, sound, narrative delivery, interface, and readability together in play.
- Run an independent playtest and address major comprehension and usability findings.
- Package the selected desktop target and measure performance and compatibility on a named reference machine.
