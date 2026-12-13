<div align="center">

# TERVAIN

## The Wandering Isle · 0.4

[**Play The Wandering Isle**](https://0xaell.github.io/tervain-preview/isle/) · [Controls and development](v0.4/README.md)

Your village sails on the back of a giant sea turtle. Ring a broken bell to pull back the tide, gather a crew and find your sister at the Sunken Spire.

[![Tervain 0.4 running in a browser](v0.4/wandering-isle.jpg)](https://0xaell.github.io/tervain-preview/isle/)

---

## Earlier adventures · 0.3

[**Play the single-player settlement sandbox**](https://0xaell.github.io/Tervain/v0.3/solo.html)

**A grounded, single-player 3D high-fantasy RPG with a living town simulation, strict 5e tactical hex combat, and a C# WebAssembly + Three.js engine.**

[![Play Live](https://img.shields.io/badge/Play%20Live-Tervain%200.3.32-c87d2c?style=for-the-badge&logo=googlechrome&logoColor=white)](https://0xaell.github.io/Tervain/v0.3/)
[![Engine](https://img.shields.io/badge/Engine-C%23%20WASM%20%2B%20Three.js-1f6feb?style=for-the-badge)](v0.3/README.md)
[![Combat](https://img.shields.io/badge/Combat-Strict%205e%20Hex-8957e5?style=for-the-badge)](v0.3/README.md)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial-444?style=for-the-badge)](LICENSE)

[**▶ Play in Browser (No Install)**](https://0xaell.github.io/Tervain/v0.3/) · [Architecture & 0.3 Docs](v0.3/README.md) · [Unreal Engine Port Seed](docs/unreal/README.md) · [Documentation Index](docs/README.md)

<br />

![Tervain — Bellwether Vale at Golden Dusk](docs/media/screenshots/westbank-golden-dusk.jpg)

</div>

---

## About Bellwether Vale

**Tervain** is a single-player fantasy RPG built around a simple premise: *the first town should already feel like a place worth staying in.*

In **Bellwether Vale**, ordinary residents follow daily routines — opening the bakery oven at dawn, tending stalls and workshops across Westbank and Eastbank, crossing the stone bridge, and gathering by lantern light after dusk. You explore, gather, craft, trade, and talk in real time; when steel is drawn, the world shifts seamlessly into strict **D&D 5e turn-based tactical combat** on an authoritative hex grid.

No class-picker gate. No static quest-dispensers glued to one tile. Preparation, equipment, positioning, social standing, and judgment decide how the vale remembers you.

---

## Visual Showcase

| Morning Market & Hearth | Resident Dialogue & Standing |
| :---: | :---: |
| ![Westbank morning market](docs/media/screenshots/westbank-morning.jpg) | ![Resident conversation in Bellwether Vale](docs/media/screenshots/westbank-dialogue.jpg) |
| **Golden Dusk Over the Crossing** | **Lantern-Lit Night** |
| ![Bellwether Vale at golden dusk](docs/media/screenshots/westbank-golden-dusk.jpg) | ![Night lanterns across Bellwether Vale](docs/media/screenshots/westbank-night-lanterns.jpg) |

---

## Key Features

- **A Living First Town (`LivingVale`)** — Residents follow time-of-day schedules across homes, craft stations, market stalls, and the river crossing, with personal spacing, conversation facing, and persistent memory of your actions.
- **Real-Time Exploration, Strict 5e Tactical Combat** — Walk, talk, trade, steal, gather, and resolve peaceful checks in real time. Enter initiative-driven turn-based combat when hostilities break out, with **1 movement point per traversable hex**, attack/damage rolls, saving throws, and readable combat telemetry.
- **Authoritative Hex World & Craft Economy** — Built on a deterministic hex coordinate and chunk model adapted from public BitCraft client primitives: terrain and water collision, reachable-neighbor pathing, timed gathering, recipes, storage, and inventory pockets.
- **4-Phase Solar Atmosphere, Handheld Torch & 2026 Cutaway Shaders** — Drifting FBM cloud veils and Mie horizon scatter across dawn, midday, golden dusk, and night; velocity-trailing handheld pine-resin torch (`T`), interactive grass parting, screen-space Bayer dithered camera-to-hero canopy/roof cutaway, 3-biome micro-climate motes, and a 3-voice chamber-folk score ([28.7h Gothic 3 frame study](docs/art/studies/gothic3-fullgame-2026-12-13/README.md)).
- **Cross-Platform Web & Unreal Port Seed** — Playable immediately on desktop and touch devices in any modern browser, backed by an engine-agnostic data/schema pipeline and an Unreal Engine 5.9 C++ source skeleton.

---

## Architecture & Tech Stack

Tervain `0.3` runs a deterministic **C# / .NET 8 simulation core** compiled to **WebAssembly** inside the browser, paired with a custom **Three.js WebGL** presentation layer.

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Simulation Core** | C# / .NET 8 → WebAssembly (`v0.3/`) | Authoritative hex grid, BitCraft-derived traversal & chunk indexing, `LivingVale` resident schedules, 5e combat rules, inventory, crafting, and save state. |
| **3D Client** | Three.js / ES Modules (`v0.3/client/`) | Stylized 3D world rendering, 4-phase solar lighting, water & foliage, camera pacing, transparent HUD, combat feedback, and desktop/touch input. |
| **Automated Playtest** | Playwright + Vitest (`v0.3/tests/`, `tests/`) | Headless browser playthrough gates (desktop & touch), simulation invariants, asset/license checks, and commit hygiene. |
| **Unreal Port Seed** | C++ / Unreal Engine 5.9 (`unreal/`, `data/`) | Engine-agnostic JSON/DataTable exports, Landscape rasters, and C++ struct/subsystem mirrors for native porting. |

---

## Controls & Quickstart

### Controls (Tervain `0.3`)

| Input | Action |
| :--- | :--- |
| `W` `A` `S` `D` / Arrow Keys | Move character |
| Left Click / Tap | Walk to hex, interact with resident, or target in combat |
| Right Drag / `Q` `E` | Orbit camera |
| Scroll Wheel | Zoom camera |
| `E` / `Space` | Interact / Advance dialogue / End turn in combat |
| `I` / `J` / `M` / `T` | Inventory / Journal / Mute / Handheld Torch |

### Run Locally

```bash
git clone https://github.com/0xAell/Tervain.git
cd Tervain/v0.3
npm install
npm run dev
```

Run the automated `0.3` verification suite:

```bash
cd v0.3
npm test
```

---

## Repository Map

| Path | Description |
| :--- | :--- |
| [`v0.3/`](v0.3/README.md) | **Active game (`0.3.31`)** — C#/.NET WebAssembly simulation core, Three.js 3D client, and Playwright playthrough suite. |
| [`src/core/`](src/core/README.md) | Engine-agnostic TypeScript rules, world layout, and content tables (zero renderer/browser dependencies). |
| [`data/`](data/README.md) | Exported JSON schemas, Landscape rasters, and Unreal-ready DataTables verified in CI. |
| [`data/assets/`](data/assets/README.md) | Asset manifest tracking every model, texture, and audio file with source and license provenance. |
| [`unreal/`](unreal/README.md) | Source-only Unreal Engine 5.9 C++ skeleton mirroring core data types. |
| [`docs/unreal/`](docs/unreal/README.md) | Porting architecture, conventions, and phased Unreal Engine roadmap. |
| [`docs/`](docs/README.md) | Vision, worldbuilding, art studies, engineering records, and provenance ledgers. |
| [`gothic3/`](gothic3/) | Separate Gothic 3 study and browser reconstruction (isolated from Tervain). |

---

<details>
<summary><strong>Legacy Editions &amp; Provenance (0.2 Hollowmere &amp; 0.1 Bellwether Vale Prototype)</strong></summary>

<br />

- **Tervain `0.2` (Hollowmere fork)** — Preserved as a feel and provenance milestone at [`/v0.2/`](https://0xaell.github.io/Tervain/v0.2/).
- **Tervain `0.1` (Isometric Prototype)** — The original playable isometric prototype of Bellwether Vale (`src/isometric/`), covering one small region, 580 m by 340 m, with a ten-slot hotbar:
  - Twelve named residents with daily schedules and spoken lines.
  - Nineteen animals of eight kinds. Thirteen can be hunted; The cats, the dogs and the saddled deer are left alone.
  - Real-time melee and ranged encounters against four kinds of hostile.
  - Earlier Three.js regression fixtures live in `src/app.ts` and `src/presentation/`; browser storage and Rapier physics bindings live in `src/platform/` and `src/physics/`.

</details>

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
- The [Gothic 3 video and Tervain visual audit](docs/art/studies/gothic3-video-2026-10-05/README.md) is a dated study with comparisons.

Neither route grants rights to Gothic 3 material or establishes commercial-release clearance. Gothic 3 is © THQ Nordic GmbH, developed by Piranha Bytes; this project is not affiliated with or endorsed by them.

---

## License and Commercial Permissions

- **Code License:** Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE), subject to the [exact scope and exceptions](LICENSE-SCOPE.md). **Commercial use of covered code requires separate permission** ([how to ask](LICENSE-SCOPE.md#commercial-permissions)).
- **Non-Code Assets & Third-Party Notices:** Art, music, 3D models, story, and branding retain their own rights and provenance. See [NOTICE](NOTICE), [third-party notices](public/third-party-notices.txt), [3D asset credits and license ledger](docs/engineering/model-licenses.md), and [game audio credits](public/world-audio-licenses.html).
- **AI-Generated Media Disclosure:** Legacy isometric sprites, prerecorded voices, and select early audio tracks used PixelLab and ElevenLabs; commercial use depends on provider terms ([commercial terms and provenance](LICENSE-SCOPE.md#ai-generated-game-media)).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [LICENSE-SCOPE.md](LICENSE-SCOPE.md) before proposing work. Pull requests must identify authorship/terms for code and assets and pass CI and the [play gate](docs/engineering/play-gate.md).
