# Version policy

By owner decision (December 2026), **every playable prototype in this repository is packaged on the `0.0.x` pre-alpha line** until Tervain reaches its definitive soul and verified vertical slice, at which point **`0.1.0`** will mark the first unified foundation milestone. See the [Pre-Alpha `0.0.x` Prototype Catalog](editions.md) for the active directory layout and commands:

- **`0.0.1`** (Root [`package.json`](../../package.json)) — **Bellwether Vale** isometric prototype & engine-agnostic [`src/core/`](../../src/core/README.md) seed host.
- **`0.0.2`** ([`v0.0.2/package.json`](../../v0.0.2/package.json)) — **The Grey Strand** ([`v0.0.2/README.md`](../../v0.0.2/README.md)), combining shared Bellwether Vale terrain/water with Hollowmere fixed-step 60 Hz action combat.
- **`0.0.3`** ([`v0.0.3/package.json`](../../v0.0.3/package.json)) — **The Witness Roads** & **Rillbank Commons** ([`v0.0.3/README.md`](../../v0.0.3/README.md)), running C# WebAssembly hex simulation, strict fifth-edition tactical combat, `LivingVale` town routines, and single-player riverland homesteading.
- **`0.0.4`** ([`v0.0.4/package.json`](../../v0.0.4/package.json)) — **The Wandering Isle** ([`v0.0.4/README.md`](../../v0.0.4/README.md)), a standalone sea-turtle village and tidal-bell voyage prototype.

## Historical release records (archival numbering)

Before the December 2026 `0.0.x` consolidation, dated incremental records for the isometric Bellwether Vale series were logged under archival `0.1.4`–`0.1.27` filenames alongside the earlier `0.0.4`–`0.0.48` 3D records. Those dated records and tags retain their archival filenames as historical provenance:

- Early 3D exploration records: [`0.0.4`](releases/0.0.4.md), [`0.0.5`](releases/0.0.5.md), [`0.0.7`](releases/0.0.7.md)–[`0.0.18`](releases/0.0.18.md), and [`0.0.48`](releases/0.0.48.md).
- Archival isometric Bellwether Vale patch records (repackaged into active `0.0.1`): [`0.1.4`](releases/0.1.4.md), [`0.1.5`](releases/0.1.5.md), [`0.1.6`](releases/0.1.6.md), [`0.1.7`](releases/0.1.7.md), [`0.1.8`](releases/0.1.8.md), [`0.1.9`](releases/0.1.9.md), [`0.1.10`](releases/0.1.10.md), [`0.1.11`](releases/0.1.11.md), [`0.1.12`](releases/0.1.12.md), [`0.1.13`](releases/0.1.13.md), [`0.1.14`](releases/0.1.14.md), [`0.1.15`](releases/0.1.15.md), [`0.1.16`](releases/0.1.16.md), [`0.1.17`](releases/0.1.17.md), [`0.1.18`](releases/0.1.18.md), [`0.1.19`](releases/0.1.19.md), [`0.1.20`](releases/0.1.20.md), [`0.1.21`](releases/0.1.21.md), [`0.1.22`](releases/0.1.22.md), [`0.1.23`](releases/0.1.23.md), [`0.1.24`](releases/0.1.24.md), [`0.1.25`](releases/0.1.25.md), [`0.1.26`](releases/0.1.26.md), and [`0.1.27`](releases/0.1.27.md).

## Builds and releases

Each edition's `package.json` supplies the `0.0.x` version shown on its title screen, in debug and benchmark reports, and in build stamps (`tests/tooling/editionOrganization.test.ts` and `vite.config.ts` enforce that every package stays on `0.0.x` prior to owner sign-off on `0.1.0`). Save compatibility is controlled separately by stable internal storage keys and `SAVE_FORMAT_VERSION`, keeping existing browser saves intact across all editions.

The browser prototypes are the current playable targets. Pull requests follow the [play gate](../engineering/play-gate.md) and CI playthrough suites. After deployment, verify the version and source revision on the [hosted build](https://0xaell.github.io/Tervain/).

## Gate criteria for moving to `0.1.0`

No package moves from `0.0.x` to `0.1.0` until the owner confirms Tervain has achieved a solid, soulful foundation:

- Complete the 30–45 minute [vertical slice](vertical-slice.md) with cohesive world feel and verify its acceptance scenarios.
- Resolve defects that break progress, controls, camera readability, or save and reload. Record remaining limitations against the candidate.
- Review art, animation, sound, narrative delivery, interface, and readability together in play.
- Run an independent playtest and address major comprehension and usability findings.
- Package the selected desktop target and measure performance and compatibility on a named reference machine.
