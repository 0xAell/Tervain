# Pre-Alpha `0.0.x` Prototype Catalog & Repository Guide

> **Tervain Portfolio Hub** · [Main Repository (`README.md`)](../../README.md) · [Architecture & AI R&D Case Study](case-study.md) · [Version Policy](versioning.md) · [Unreal Engine 5.9 Seed](../unreal/README.md)

Tervain remains deliberately on the **`0.0.x` pre-alpha line** across every playable prototype in this repository. Earlier iterations briefly numbered separate experiments `0.1.x` through `0.4.0`; by owner decision (December 2026), **every prototype has been repackaged into `0.0.x`** so **`0.1.0`** is reserved strictly for the moment Tervain reaches its unified soul, world cohesion, and verified [vertical slice](vertical-slice.md).

---

## Playable `0.0.x` Prototype Matrix

| Version | Edition Name | Folder | Live Address | Stack | What It Explores |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **`0.0.1`** | **Bellwether Vale** *(Isometric Prototype)* | Root (`/`, [`src/isometric/`](../../src/isometric/)) | [`/Tervain/`](https://0xaell.github.io/Tervain/) · `/Tervain/v0.0.1/` | TypeScript · WebGL2 Pixel Renderer · Rapier 3D | Isometric Grey Strand & Rillford exploration, living water reflections, 12 scheduled voiced residents, household interiors, loose-cargo physics, and engine-agnostic [`src/core/`](../../src/core/README.md) rules shared with the Unreal seed. |
| **`0.0.2`** | **The Grey Strand** *(Action Causeway)* | [`v0.0.2/`](../../v0.0.2/README.md) | [`/Tervain/v0.0.2/`](https://0xaell.github.io/Tervain/v0.0.2/) | TypeScript · Hollowmere 60 Hz Combat · Shared Vale Renderer | Fixed-step 60 Hz action combat (Reaver melee/parry & Vessel ranged/frost kits, relics, checkpoints) layered directly onto the shared Bellwether Vale world and river system. |
| **`0.0.3`** | **The Witness Roads** *(3D Hex RPG & 5e Tactics)* | [`v0.0.3/`](../../v0.0.3/README.md) (`index.html`) | [`/Tervain/v0.0.3/`](https://0xaell.github.io/Tervain/v0.0.3/) | C# / .NET WebAssembly · BitCraft Hex Fork · Three.js | Grounded 3D first-town RPG: real-time hex traversal, gathering/crafting, `LivingVale` schedules & market queues, strict SRD 5.1 turn-based hex combat (`1 point/hex`), scouting & villager cover, witness justice, settlement standing, handheld torch (`T`), Bayer camera cutaway, and chamber-folk score. |
| **`0.0.3`** | **Rillbank Commons** *(Settlement & Waterway Sandbox)* | [`v0.0.3/`](../../v0.0.3/README.md#rillbank-commons) (`solo.html`) | [`/Tervain/v0.0.3/solo.html`](https://0xaell.github.io/Tervain/v0.0.3/solo.html) | C# / .NET WebAssembly · Three.js | Single-player hex homesteading, funded construction strokes, queued workshop batches, Mara's finite-stock market orders, soil grading & gravel paths, and reed-punt navigation & channel fishing. |
| **`0.0.4`** | **The Wandering Isle** *(Tidal Bell Voyage)* | [`v0.0.4/`](../../v0.0.4/README.md) | [`/Tervain/v0.0.4/`](https://0xaell.github.io/Tervain/v0.0.4/) | JavaScript · Three.js Bathymetry · Web Audio | Standalone maritime fable sailing a village on the shell of giant sea-turtle Mallow, ringing Sun/Moon/Star tidal chimes to expose reefs, gathering four crew voices, and reaching the Sunken Spire. |
| **`0.0.5`** | **The Sundered Accord** *(Six-Realm Charter Voyage)* | [`v0.0.5/`](../../v0.0.5/README.md) | [`/Tervain/v0.0.5/`](https://0xaell.github.io/Tervain/v0.0.5/) | JavaScript · Three.js · Web Audio | One 32 × 24 km world of six original realms and a neutral isle joined by timetabled packet ships and sky-barges: 25 settlements, an engraved world chart (realm hover, town panels, a test teleport), and a chronicle across every shore with trainers, learning points, skills, crafting and faction standing. World, rules and story are JSON and plain JavaScript (`src/data`, `src/sim`) for the Unreal port to read. |

---

## Local Development, Testing, and Build Commands

From the repository root (Node.js 24; `.NET 10` SDK as pinned in [`v0.0.3/global.json`](../../v0.0.3/global.json) when rebuilding `v0.0.3` C# WebAssembly):

| Edition | Start Dev Server | Run Tests | Production Build |
| :--- | :--- | :--- | :--- |
| **`0.0.1` · Bellwether Vale (Root)** | `npm run dev` *(or `npm run dev:0.0.1`)* | `npm run test:game` | `npm run build` |
| **`0.0.2` · The Grey Strand** | `npm run dev:0.0.2` | `npm run test:0.0.2` | `npm run build:0.0.2` |
| **`0.0.3` · Witness Roads & Rillbank** | `npm run dev:0.0.3` | `npm run test:0.0.3` | `npm run build:0.0.3` |
| **`0.0.4` · The Wandering Isle** | `npm run dev:0.0.4` | `npm run test:0.0.4` | `npm run build:0.0.4` |
| **`0.0.5` · The Sundered Accord** | `npm run dev:0.0.5` | `npm run test:0.0.5` | `npm run build:0.0.5` |
| **Unreal Engine 5.9 Port Seed** | — | `npm run unreal:check` | See [`unreal/README.md`](../../unreal/README.md) |

---

## Save Isolation & Legacy URL Compatibility

1. **Browser Save Preservation:** Internal `localStorage` namespaces remain stable across the `0.0.x` repackaging (`SAVE_FORMAT_VERSION` slots for `0.0.1`, `tervain:0.2:save:*` for `0.0.2`, `tervain:0.3:reed-crossing:1` and `tervain:solo:1:*` for `0.0.3`, `tervain.wandering-isle.v1` for `0.0.4`, and `tervain.accord.save` for `0.0.5`), so existing player journeys on `0xaell.github.io` continue without data loss and never overwrite one another.
2. **Zero-404 Legacy Redirects:** During GitHub Pages assembly ([`tools/stage-edition-redirects.mjs`](../../tools/stage-edition-redirects.mjs)), static query-and-hash-preserving redirect pages are emitted at `/v0.0.1/`, `/v0.1/`, `/v0.2/`, `/v0.3/`, `/v0.3/solo.html`, and `/v0.4/` so historical PR links and bookmarks resolve seamlessly.

---

## What Must Be True Before Moving to `0.1.0`

Per [versioning.md](versioning.md), no package in this repository moves to `0.1.0` until the owner signs off that Tervain has found its soul in actual play:

- One unmistakable, cohesive playable identity uniting world atmosphere, responsive movement, grounded human dialogue, living town schedules, and tactical stakes.
- Full [vertical slice](vertical-slice.md) playable end-to-end (30–45 minutes) without placeholder seams, jarring camera/UI friction, or save-state drift.
- Measured performance, audio mix balance, and reduced-motion / reduced-transparency accessibility verified in live play.
