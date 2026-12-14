# Pre-Alpha `0.0.x` Prototype Catalog & Repository Guide

> **Tervain Portfolio Hub** · [Main Repository (`README.md`)](../../README.md) · [Complete `0.0.x` Version Ledger (`1,192+` Builds)](version-ledger.md) · [Architecture & AI R&D Case Study](case-study.md) · [Version Policy](versioning.md) · [Unreal Engine 5.9 Seed](../unreal/README.md)

Tervain remains deliberately on the **`0.0.x` pre-alpha line** across every build in this repository. Over months of multi-model AI experimentation, **2,251+ commits**, and **1,013+ pull requests**, the project has progressed through **1,192+ mainline `0.0.x` iterations** (`0.0.1` through `0.0.1192+`, cataloged in full in [`version-ledger.md`](version-ledger.md)). Each active playable world below is stamped with its true culminating chronological `0.0.<N>` build number—eliminating collisions with early `0.0.1`–`0.0.49` milestones while holding **`0.1.0`** strictly in reserve for Tervain's unified [vertical slice](vertical-slice.md).

---

## Playable `0.0.x` Prototype Matrix (`0.0.1146` – `0.0.1191`)

| Canonical Build | Edition Name | Folder & Entry | Live Address | Stack | What It Explores |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **`0.0.1146`** | **Bellwether Vale** *(Isometric Riverlands & Port Seed)* | Root (`/`, [`src/isometric/`](../../src/isometric/)) | [`/Tervain/`](https://0xaell.github.io/Tervain/) · `/Tervain/v0.0.1146/` | TypeScript · WebGL2 Pixel Renderer · Rapier 3D | Isometric Grey Strand & Rillford exploration, living water reflections, 12 scheduled voiced residents, multi-floor household interiors, loose-cargo physics, and engine-agnostic [`src/core/`](../../src/core/README.md) rules shared with the Unreal seed (consolidates builds `0.0.1111`–`0.0.1146`). |
| **`0.0.1150`** | **The Grey Strand** *(60 Hz Action Causeway)* | [`v0.0.1150/`](../../v0.0.1150/README.md) | [`/Tervain/v0.0.1150/`](https://0xaell.github.io/Tervain/v0.0.1150/) | TypeScript · Hollowmere 60 Hz Combat · Shared Vale Renderer | Fixed-step 60 Hz action combat (Reaver melee/parry & Vessel ranged/frost kits, relics, checkpoints) layered directly onto the shared Bellwether Vale world and river system. |
| **`0.0.1188`** | **Rillbank Commons** *(Settlement, Caravan & Waterway Sandbox)* | [`v0.0.1190/solo.html`](../../v0.0.1190/README.md#rillbank-commons) | [`/Tervain/v0.0.1190/solo.html`](https://0xaell.github.io/Tervain/v0.0.1190/solo.html) · `/Tervain/v0.0.1188/` | C# / .NET WebAssembly · BitCraft Hex Fork · Three.js | Single-player hex homesteading, funded construction strokes, queued workshop batches, Mara's finite-stock market orders, soil grading & gravel paths, caravan wagon travel, and reed-punt navigation & channel fishing (`0.0.1186`–`0.0.1188`). |
| **`0.0.1189`** | **The Wandering Isle** *(Sea-Turtle Tidal Bell Voyage)* | [`v0.0.1189/`](../../v0.0.1189/README.md) | [`/Tervain/v0.0.1189/`](https://0xaell.github.io/Tervain/v0.0.1189/) | JavaScript · Three.js Bathymetry · Web Audio | Standalone maritime fable sailing a village on the shell of giant sea-turtle Mallow, ringing Sun/Moon/Star tidal chimes to expose reefs, gathering four crew voices, and reaching the Sunken Spire. |
| **`0.0.1190`** | **The Witness Roads** *(3D Hex RPG, 5e Tactics & Six-Realms Atlas)* | [`v0.0.1190/`](../../v0.0.1190/README.md) (`index.html`) | [`/Tervain/v0.0.1190/`](https://0xaell.github.io/Tervain/v0.0.1190/) | C# / .NET WebAssembly · BitCraft Hex Fork · Three.js | Grounded 3D first-town RPG (`0.0.1148`–`0.0.1184` + `0.0.1190`): real-time hex traversal, gathering/crafting, `LivingVale` schedules & market queues, strict SRD 5.1 turn-based hex combat (`1 point/hex`), scouting & villager cover, witness justice, Six-Realms World Atlas, handheld torch (`T`), Bayer camera cutaway, and chamber-folk score. |
| **`0.0.1191`** | **The Sundered Accord** *(Six-Realm Charter Voyage)* | [`v0.0.1191/`](../../v0.0.1191/README.md) | [`/Tervain/v0.0.1191/`](https://0xaell.github.io/Tervain/v0.0.1191/) | JavaScript · Three.js · Web Audio | One 32 × 24 km world of six original realms and Moot Isle joined by 9 timetabled packet-ship and sky-barge routes: 25 settlements, an engraved world chart (realm hover, town panels, test teleport), and a full chronicle with LP trainers, skills, crafting, and 12-faction standing (`src/data`, `src/sim`). |

---

## Earlier `0.0.1` – `0.0.1110` 3D Exploration Archive

Before the isometric riverlands (`0.0.1111`–`0.0.1146`) and multi-edition prototypes (`0.0.1150`–`0.0.1191`), builds **`0.0.1` through `0.0.1110`** explored 3D WebGL Bellwether Vale, Temple Forest vigils, procedural Meshy/generated hero trees (`a70`–`a170`), GPU blade grass, and Alderweir/Rillford batching (`src/app.ts`, `src/presentation/`), while establishing the engine-agnostic [`src/core/`](../../src/core/README.md) and [`unreal/`](../../unreal/README.md) C++ port seed at build **`0.0.962`**. Every build across all eight eras is indexed in the [Complete `0.0.x` Version & Experimentation Ledger](version-ledger.md).

---

## Local Development, Testing, and Build Commands

From the repository root (Node.js 24; `.NET 10` SDK as pinned in [`v0.0.1190/global.json`](../../v0.0.1190/global.json) when rebuilding `v0.0.1190` C# WebAssembly):

| Edition | Start Dev Server | Run Tests | Production Build |
| :--- | :--- | :--- | :--- |
| **`0.0.1146` · Bellwether Vale (Root)** | `npm run dev` *(or `npm run dev:0.0.1146`)* | `npm run test:game` | `npm run build` |
| **`0.0.1150` · The Grey Strand** | `npm run dev:0.0.1150` | `npm run test:0.0.1150` | `npm run build:0.0.1150` |
| **`0.0.1189` · The Wandering Isle** | `npm run dev:0.0.1189` | `npm run test:0.0.1189` | `npm run build:0.0.1189` |
| **`0.0.1190` · Witness Roads & `0.0.1188` Rillbank** | `npm run dev:0.0.1190` | `npm run test:0.0.1190` | `npm run build:0.0.1190` |
| **`0.0.1191` · The Sundered Accord** | `npm run dev:0.0.1191` | `npm run test:0.0.1191` | `npm run build:0.0.1191` |
| **Unreal Engine 5.9 Port Seed** | — | `npm run unreal:check` | See [`unreal/README.md`](../../unreal/README.md) |

---

## Save Isolation & Legacy URL Compatibility

1. **Browser Save Preservation:** Internal `localStorage` namespaces remain stable across all `0.0.x` build stamps (`SAVE_FORMAT_VERSION` slots for `0.0.1146`, `tervain:0.2:save:*` for `0.0.1150`, `tervain:solo:1:*` for `0.0.1188`, `tervain.wandering-isle.v1` for `0.0.1189`, `tervain:0.3:reed-crossing:1` for `0.0.1190`, and `tervain.accord.save` for `0.0.1191`), so existing player journeys on `0xaell.github.io` continue without data loss and never overwrite one another.
2. **Zero-404 Alias & Legacy Redirects:** During GitHub Pages assembly ([`tools/stage-edition-redirects.mjs`](../../tools/stage-edition-redirects.mjs)), static query-and-hash-preserving redirect pages are emitted for `/v0.0.1146/`, `/v0.0.1188/`, `/v0.0.1/`–`/v0.0.5/`, `/v0.0.3/solo.html`, `/v0.1/`–`/v0.4/`, and `/v0.3/solo.html` so every historical PR link and bookmark resolves seamlessly.

---

## What Must Be True Before Moving to `0.1.0`

Per [versioning.md](versioning.md), no package in this repository moves to `0.1.0` until the owner signs off that Tervain has found its soul in actual play:

- One unmistakable, cohesive playable identity uniting world atmosphere, responsive movement, grounded human dialogue, living town schedules, and tactical stakes.
- Full [vertical slice](vertical-slice.md) playable end-to-end (30–45 minutes) without placeholder seams, jarring camera/UI friction, or save-state drift.
- Measured performance, audio mix balance, and reduced-motion / reduced-transparency accessibility verified in live play.
