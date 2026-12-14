<div align="center">

# TERVAIN

[**Play Rillbank Commons**](https://0xaell.github.io/Tervain/v0.0.3/solo.html) · [Latest browser preview](https://0xaell.github.io/tervain-preview/solo/)

Start at the commons, hire a crew and build a wagon home. Refit it for the river and keep your cabin and cargo aboard.

**Pre-Alpha `0.0.x` Prototype Suite — Searching for the Grounded Soul of a Living Single-Player Fantasy RPG**

[![Pre-Alpha Line](https://img.shields.io/badge/Stage-Pre--Alpha%200.0.x-c87d2c?style=for-the-badge)](docs/production/editions.md)
[![Play 0.0.3](https://img.shields.io/badge/Play%200.0.3-The%20Witness%20Roads-1f6feb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://0xaell.github.io/Tervain/v0.0.3/)
[![Play 0.0.4](https://img.shields.io/badge/Play%200.0.4-Wandering%20Isle-2b8a78?style=for-the-badge&logo=googlechrome&logoColor=white)](https://0xaell.github.io/Tervain/v0.0.4/)
[![Play 0.0.5](https://img.shields.io/badge/Play%200.0.5-Sundered%20Accord-8a5a2b?style=for-the-badge&logo=googlechrome&logoColor=white)](https://0xaell.github.io/Tervain/v0.0.5/)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial-444?style=for-the-badge)](LICENSE)

[**0.0.1 Isometric Vale**](https://0xaell.github.io/Tervain/) · [**0.0.2 Grey Strand**](https://0xaell.github.io/Tervain/v0.0.2/) · [**0.0.3 Witness Roads**](https://0xaell.github.io/Tervain/v0.0.3/) · [**0.0.3 Rillbank Commons**](https://0xaell.github.io/Tervain/v0.0.3/solo.html) · [**0.0.4 Wandering Isle**](https://0xaell.github.io/Tervain/v0.0.4/) · [**0.0.5 Sundered Accord**](https://0xaell.github.io/Tervain/v0.0.5/)

[Prototype Catalog (`0.0.1`–`0.0.5`)](docs/production/editions.md) · [Version Policy](docs/production/versioning.md) · [Unreal Engine Port Seed](docs/unreal/README.md) · [Documentation Index](docs/README.md)

<br />

![Tervain — Bellwether Vale at Golden Dusk](docs/media/screenshots/westbank-golden-dusk.jpg)

</div>

---

## Why Everything Lives in `0.0.x`

**Tervain** is built around one conviction: *the first town in a fantasy RPG should already feel like a real, lived-in place worth staying in* — where ordinary neighbors keep daily schedules, preparation and social standing outweigh blind sword-swinging, and the world remembers what happened.

Rather than inflating version numbers prematurely, **every playable prototype in this repository is packaged on the `0.0.x` pre-alpha line** ([version policy](docs/production/versioning.md)). **`0.1.0` is held strictly in reserve** until these explorations converge into a single solid foundation that captures the unmistakable soul of the game.

---

## Playable `0.0.x` Prototype Matrix

Every prototype runs directly in modern desktop and mobile browsers (WebGL 2, no account or server required) and keeps its own isolated browser save:

| Version | Prototype | Play Live | Directory & Docs | Focus & Architecture |
| :---: | :--- | :---: | :--- | :--- |
| **`0.0.1`** | **Bellwether Vale** *(Isometric Prototype)* | [**Play `0.0.1`**](https://0xaell.github.io/Tervain/) | Root (`/`, [`docs/engineering/prototype.md`](docs/engineering/prototype.md)) | Pixel-art WebGL2 isometric valley (`src/isometric/`), reflective water, Rapier loose-cargo physics, voiced scheduled residents, and the engine-agnostic [`src/core/`](src/core/README.md) seed. |
| **`0.0.2`** | **The Grey Strand** *(Action Causeway)* | [**Play `0.0.2`**](https://0xaell.github.io/Tervain/v0.0.2/) | [`v0.0.2/`](v0.0.2/README.md) | Fixed-step 60 Hz Hollowmere action combat (Reaver melee/parry & Vessel ranged/frost kits, relics, checkpoints) running on the shared Bellwether Vale terrain and river. |
| **`0.0.3`** | **The Witness Roads** *(3D Hex RPG & 5e Tactics)* | [**Play `0.0.3`**](https://0xaell.github.io/Tervain/v0.0.3/) | [`v0.0.3/`](v0.0.3/README.md) | C#/.NET WebAssembly simulation + Three.js 3D world: BitCraft-derived hex traversal, `LivingVale` daily jobs & market queues, strict SRD 5.1 turn-based hex combat (`1 point/hex`), scouting & villager cover, witness justice, regional standing, handheld torch (`T`), Bayer camera cutaway, and chamber-folk music. |
| **`0.0.3`** | **Rillbank Commons** *(Settlement Sandbox)* | [**Play Rillbank**](https://0xaell.github.io/Tervain/v0.0.3/solo.html) | [`v0.0.3/README.md`](v0.0.3/README.md#rillbank-commons) | Single-player hex homesteading (`v0.0.3/solo.html`): funded building strokes, queued workshop batches, finite-stock trading, soil grading, and reed-punt waterway fishing. |
| **`0.0.4`** | **The Wandering Isle** *(Tidal Bell Voyage)* | [**Play `0.0.4`**](https://0xaell.github.io/Tervain/v0.0.4/) | [`v0.0.4/`](v0.0.4/README.md) | Standalone Three.js sea-turtle village adventure: ring tidal chimes to expose reefs, gather four crew voices, build on Mallow's shell, and sail to the Sunken Spire. |
| **`0.0.5`** | **The Sundered Accord** *(Six-Realm Charter Voyage)* | [**Play `0.0.5`**](https://0xaell.github.io/Tervain/v0.0.5/) | [`v0.0.5/`](v0.0.5/README.md) | One 32 × 24 km world of six original realms and a neutral isle, joined by timetabled packet ships and sky-barges. 25 settlements, an engraved world chart with realm hover, town panels and a test teleport, and a chronicle across every shore with trainers, learning points, skills, crafting and faction standing. World, rules and story are JSON and plain JavaScript for the Unreal port to read. |

*(Historical `/v0.1/`, `/v0.2/`, `/v0.3/`, `/v0.3/solo.html`, and `/v0.4/` links redirect automatically to their `0.0.x` addresses and preserve existing browser saves.)*

---

## Visual Showcase (`0.0.3`–`0.0.5`)

| Westbank Morning Market (`0.0.3`) | Resident Dialogue & Standing (`0.0.3`) |
| :---: | :---: |
| ![Westbank morning market](docs/media/screenshots/westbank-morning.jpg) | ![Resident conversation in Bellwether Vale](docs/media/screenshots/westbank-dialogue.jpg) |
| **Lantern-Lit Night (`0.0.3`)** | **The Wandering Isle (`0.0.4`)** |
| ![Night lanterns across Bellwether Vale](docs/media/screenshots/westbank-night-lanterns.jpg) | ![Tervain 0.0.4 The Wandering Isle](v0.0.4/wandering-isle.jpg) |
| **Halcyra, Sunmere (`0.0.5`)** | **The World Chart (`0.0.5`)** |
| ![Tervain 0.0.5 The Sundered Accord, Halcyra's palace square](v0.0.5/sundered-accord.jpg) | ![The engraved world chart of the six realms](v0.0.5/sundered-accord-chart.jpg) |

---

## Key Systems Under Exploration

- **A Living First Town (`LivingVale` in `0.0.3`)** — Residents follow time-of-day schedules across cottages, ovens, workshops, market stalls, and the river crossing, with personal berth spacing, conversation facing, and durable witness memory.
- **Free-Flow Peace, Strict 5e Tactical Hex Combat (`0.0.3`)** — Walk, talk, trade, steal, gather, and roll peaceful checks in real time; enter initiative-driven turn-based combat only when hostilities begin, with **1 movement point per traversable hex**, SRD 5.1 rolls, scouting/recruiting local cover, and diegetic whetstone honing.
- **2026 Atmospheric & Cutaway Rendering (`0.0.3`)** — Early-Z drifting FBM sky-dome clouds and anisotropic Mie horizon scatter, Bayer 4×4 screen-space dithered camera-to-hero roof/canopy cutaway, velocity-trailing handheld pine-resin torch (`T`), foot-parting meadow grass, 3-biome micro-climate particulates, and a 3-voice chamber-folk score ([28.7h Gothic 3 frame study](docs/art/studies/gothic3-fullgame-2026-12-13/README.md)).
- **Shared Isometric Vale & Engine-Agnostic Unreal Seed (`0.0.1` & `unreal/`)** — The `0.0.1` isometric prototype of Bellwether Vale (`src/isometric/`) covers one small region, 580 m by 340 m, with a ten-slot hotbar:
  - Twelve named residents with daily schedules and spoken lines.
  - Nineteen animals of eight kinds. Thirteen can be hunted; The cats, the dogs and the saddled deer are left alone.
  - Real-time melee and ranged encounters against four kinds of hostile.
  - Earlier Three.js regression fixtures live in `src/app.ts` and `src/presentation/`; browser storage and Rapier physics bindings live in `src/platform/` and `src/physics/`.

---

## Quickstart & Commands

Clone the repository (Node.js 24; `.NET 10` SDK as pinned in `v0.0.3/global.json` when compiling `0.0.3` C# WebAssembly):

```bash
git clone https://github.com/0xAell/Tervain.git
cd Tervain
npm install
```

Run any `0.0.x` edition from the repository root:

```bash
# 0.0.1 · Bellwether Vale (Isometric Prototype + Port Seed)
npm run dev            # or: npm run dev:0.0.1
npm run test:game

# 0.0.2 · The Grey Strand (Hollowmere Action Prototype)
npm --prefix v0.0.2 ci
npm run dev:0.0.2
npm run test:0.0.2

# 0.0.3 · The Witness Roads & Rillbank Commons (C# WASM + Three.js)
npm --prefix v0.0.3 ci
npm run dev:0.0.3
npm run test:0.0.3

# 0.0.4 · The Wandering Isle (Sea-Turtle Voyage)
npm --prefix v0.0.4 ci
npm run dev:0.0.4
npm run test:0.0.4

# 0.0.5 · The Sundered Accord (Six Realms by Ship and Sky-Barge)
npm --prefix v0.0.5 ci
npm run dev:0.0.5
npm run test:0.0.5
```

---

## Repository Map

| Path | Description |
| :--- | :--- |
| [`index.html`](index.html) / [`src/isometric/`](src/isometric/) | **`0.0.1` · Bellwether Vale** — Isometric WebGL2 prototype, shared river/atlas renderer, and Rapier prop physics. |
| [`v0.0.2/`](v0.0.2/README.md) | **`0.0.2` · The Grey Strand** — Fixed-step 60 Hz Hollowmere action combat built over shared Bellwether Vale terrain and water. |
| [`v0.0.3/`](v0.0.3/README.md) | **`0.0.3` · The Witness Roads & Rillbank Commons** — C#/.NET WebAssembly hex simulation (`v0.0.3/client/`), Three.js 3D client, and Playwright playthrough suites (`v0.0.3/tests/`). |
| [`v0.0.4/`](v0.0.4/README.md) | **`0.0.4` · The Wandering Isle** — Standalone Three.js sea-turtle village and tidal-bell voyage prototype. |
| [`v0.0.5/`](v0.0.5/README.md) | **`0.0.5` · The Sundered Accord** — Six original realms by packet ship and sky-barge, the engraved world chart, and the chronicle; data and rules in `src/data` and `src/sim`, tested in Node. |
| [`src/core/`](src/core/README.md) | Engine-agnostic TypeScript rules, world layout, and content tables (zero renderer/browser dependencies). |
| [`data/`](data/README.md) | Exported JSON schemas, Landscape rasters, and Unreal-ready DataTables verified in CI. |
| [`data/assets/`](data/assets/README.md) | Asset manifest tracking every model, texture, and audio file with source and license provenance. |
| [`unreal/`](unreal/README.md) | Source-only Unreal Engine 5.9 C++ skeleton mirroring core data types ([porting notes](docs/unreal/README.md)). |
| [`docs/`](docs/README.md) | Vision, [prototype catalog](docs/production/editions.md), [version policy](docs/production/versioning.md), worldbuilding, art studies, and engineering records. |
| [`gothic3/`](gothic3/) | Separate Gothic 3 study and browser reconstruction (isolated from Tervain). |

---

## Gothic 3 study and reconstruction

A separate project lives in this repository beside Tervain: a study of Gothic 3 and an incomplete TypeScript browser reconstruction of it, used as reference material for Tervain's look and feel. It shares no code with the game and is not part of the Unreal port.

- **Where it lives.** `src/gothic3` and `src/gothic3local` (code), `tools/gothic3` and `scripts/` (its tools), `tests/gothic3*` (its tests), `assets/gothic3` and `public/gothic3` (its records and prepared data), and the two pages `gothic3/` and `gothic3-local/`. Its documents are the `gothic3-*` pages under `docs/engineering` and the dated studies under `docs/art`.
- **No shared code.** No file of the game imports a file of the study, and none of the study imports the game. Only configuration names both: the site's build, because one site serves them, and the two TypeScript projects that keep them apart. `tests/tooling/gothic3Study.test.ts` fails when that stops being true.
- **Outside the port seed and its checks.** The core, the exported data, the asset manifest and the Unreal project hold nothing of it. `npm run typecheck:gothic3` and `npm run test:gothic3` are the study's; `npm run typecheck:game` and `npm run test:game` are the game's, which are also the seed's. In CI they run in separate jobs.

What it consists of:

- The [Gothic 3 / Ardea reconstruction](https://0xaell.github.io/Tervain/gothic3/) is a new browser implementation guided by the installed game. The Windows executable is not compiled into the site, and decompiled listings are not treated as original source code. Startup and campaign integration are incomplete. See its [scope and controls](docs/engineering/gothic3-browser-port.md).
- The [local-install study viewer](docs/engineering/gothic3-local.md) reads the visitor's own installed files in their browser and hosts no game data. Its page has [screenshots](docs/engineering/gothic3-local.md#screenshots).
- How the rebuilding works: a [short process guide](docs/engineering/gothic3-reconstruction-method.md), an [overview](docs/engineering/gothic3-rebuild-overview.md), a [detailed guide](docs/engineering/gothic3-rebuild-guide.md), a [workflow and repository map](docs/engineering/gothic3-rebuild-workflow.md) and a [checkpoint history](docs/engineering/gothic3-rebuilding-process.md).
- The [Gothic 3 video and Tervain visual audit](docs/art/studies/gothic3-video-2026-10-05/README.md) and [28.7h full-game frame-by-frame study](docs/art/studies/gothic3-fullgame-2026-12-13/README.md) are dated reference studies.

Neither route grants rights to Gothic 3 material or establishes commercial-release clearance. Gothic 3 is © THQ Nordic GmbH, developed by Piranha Bytes; this project is not affiliated with or endorsed by them.

---

## License and Commercial Permissions

- **Code License:** Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE), subject to the [exact scope and exceptions](LICENSE-SCOPE.md). **Commercial use of covered code requires separate permission** ([how to ask](LICENSE-SCOPE.md#commercial-permissions)).
- **Non-Code Assets & Third-Party Notices:** Art, music, 3D models, story, and branding retain their own rights and provenance. See [NOTICE](NOTICE), [third-party notices](public/third-party-notices.txt), [3D asset credits and license ledger](docs/engineering/model-licenses.md), and [game audio credits](public/world-audio-licenses.html).
- **AI-Generated Media Disclosure:** Legacy isometric sprites, prerecorded voices, and select early audio tracks used PixelLab and ElevenLabs; commercial use depends on provider terms ([commercial terms and provenance](LICENSE-SCOPE.md#ai-generated-game-media)).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md), [Pre-Alpha `0.0.x` Prototype Catalog](docs/production/editions.md), and [LICENSE-SCOPE.md](LICENSE-SCOPE.md) before proposing work. Pull requests must identify authorship/terms for code and assets and pass CI and the [play gate](docs/engineering/play-gate.md).
