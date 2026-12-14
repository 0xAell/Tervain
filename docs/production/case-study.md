# Tervain · Open-World RPG Architecture & Multi-Model AI Case Study

> **Tervain Portfolio Hub** · [Main Repository (`README.md`)](../../README.md) · [Complete `0.0.x` Version Ledger (`1,192+` Builds)](version-ledger.md) · [Playable `0.0.x` Editions](editions.md) · [Version Policy](versioning.md) · [Unreal Engine 5.9 Seed](../unreal/README.md) · [Decision Register](../decisions.md)

---

## 1. Executive Summary — What This Repository Is

**Tervain** is an open-ended **game-engineering case study, multi-model AI experimentation lab, and modular open-world RPG testbed** built across months of sustained iteration, **1,192+ mainline `0.0.x` builds**, **2,251+ git commits**, and **1,013+ pull requests**.

Rather than presenting a single frozen game binary or inflating version numbers prematurely, this repository documents—in live, playable browser builds and portable engine data—what becomes possible when frontier AI models, deterministic simulation cores, frame-by-frame reference studies, and strict automated play-gates are combined to pursue a genuinely ambitious creative vision:

1. **Synthesizing landmark RPG traditions** into one coherent design grammar—uniting the grounded faction ecology, Learning Point (LP) trainer progression, and multi-shore voyages of classic European open-world RPGs (*Gothic 1–3*, *Risen 1–3*) with strict tabletop tactical rules (*Baldur's Gate 3* / fifth-edition SRD 5.1), authoritative hex-grid homesteading (*BitCraft*), and modern atmospheric presentation (*The Witcher 3*, *Alabaster Dawn*, *CrossCode*).
2. **Architecting a Custom-IP World Compiler** where geography, heightmaps, 25+ settlement blueprints, ship and sky-barge transit timetables, faction standing, dialogue trees, and tactical rules live as clean, engine-agnostic JSON and TypeScript/JavaScript/C# simulation layers—ready to import entirely new custom IP, lore bibles, or continent maps and target either instant browser WebGL2/Three.js prototypes or an Unreal Engine 5.9 C++ foundation.
3. **Stress-testing frontier AI models in real production loops**—evaluating how multi-agent coding, 3D mesh/rig pipelines, icon generation, voice synthesis, and million-frame video analysis perform when every pull request must survive deterministic unit suites, license-provenance checks, and headless Chromium playthroughs.

Every iteration across repository history is indexed on a single, non-colliding **`0.0.x` pre-alpha timeline (`0.0.1`–`0.0.1192+`)** ([`docs/production/version-ledger.md`](version-ledger.md), [`docs/production/versioning.md`](versioning.md)), with the six active playable worlds stamped at their true culminating builds (**`0.0.1146`** – **`0.0.1191`**) so **`0.1.0`** remains reserved strictly for a unified vertical slice.

---

## 2. The Multi-Game Design Synthesis

A central research question behind Tervain is: *Can one modular world architecture bridge the tactile intimacy of a single living river village and the grand continental scale of a multi-realm maritime RPG?*

| Design Pillar | Inspirations Studied | Where It Runs in Tervain | Core Mechanics Proven in Play |
| :--- | :--- | :--- | :--- |
| **Living First Town & Grounded Schedules** | *Gothic 3* opening towns, *Ultima*-style daily schedules | **`0.0.1146`** (`src/isometric/`) & **`0.0.1190`** (`v0.0.1190/`) | Named residents wake, bake, haul grain, keep market berths without crowd pile-ups, converse face-to-face, and file witness complaints that alter town services. |
| **Six-Realm Continental Scale & Maritime Transit** | *Gothic 1–3* & *Risen 1–3* world structure, *World of Warcraft* physical ship/zeppelin transit | **`0.0.1191`** (`v0.0.1191/`) & **`0.0.1190`** World Atlas | One **32 × 24 km** world spanning **6 distinct realms + Moot Isle**, **25 settlements**, and **9 clock-synchronized packet-ship & cliffside sky-barge lanes** where chart markers, departure boards, and physical decks always agree. |
| **Trainer-Gated LP Progression & Faction Standing** | Piranha Bytes Learning Points, diegetic masteries | **`0.0.1191`** (`v0.0.1191/src/sim/`) & **`0.0.1190`** | Leveling grants Learning Points spent with regional trainers up to their mastery cap across attributes and tiered skills (blade, guard, hunting, alchemy, smithing), alongside 12-faction reputation. |
| **Free-Flow Peace → Strict 5e Hex Combat** | *Baldur's Gate 3* encounter flow, fifth-edition SRD 5.1 | **`0.0.1190` · The Witness Roads** (`v0.0.1190/`) | Real-time walking, trading, stealth, and peaceful checks; turn-based initiative begins only on hostility with **1 movement point per traversable hex**, Wisdom (Insight) scouting, Charisma (Persuasion) villager cover, and non-lethal grappling. |
| **Authoritative Hex Simulation & Homesteading** | *BitCraft* public client foundation (Apache-2.0) | **`0.0.1188` · Rillbank Commons** (`v0.0.1190/solo.html`) | C# / .NET WebAssembly axial hex grid, multi-stage timber/mineral gathering, queued workshop batches, material-funded building strokes, soil grading, caravan wagons, and reed-punt river fishing. |
| **60 Hz Action Kinetics & Maritime Fables** | *CrossCode*, *Alabaster Dawn*, *Hollowmere* | **`0.0.1150`** (`v0.0.1150/`) & **`0.0.1189`** (`v0.0.1189/`) | Fixed-step 60 Hz melee parry/frost action on shared river terrain (`0.0.1150`), plus sailing a village on the shell of a giant sea-turtle with tidal-chime bathymetry (`0.0.1189`). |

---

## 3. Importing Custom IP & Building Vast Fantasy Worlds

Tervain is engineered so that **a world's fiction is data, not hardcoded scene glue**. This separation makes the repository a practical blueprint for teams or solo creators who want to import **custom IP, original tabletop campaign settings, or novel regional maps** into a playable 3D world and scale upward toward Unreal Engine 5.

### Three Portable World-Definition Layers

1. **Continental & Multi-Realm World Schema (`v0.0.1191/src/data/`)**
   - `v0.0.1191/src/data/world.json` defines realms, biome palettes, elevation/coastline envelopes, 25 settlement layouts (harbours, piers, markets, landmarks, housing styles), 9 sea and sky-barge routes with deterministic clock timetables, 12 factions, 47 named NPCs/trainers, wildlife territories, items, and crafting recipes.
   - `v0.0.1191/src/data/chronicle.json` defines the branching multi-realm questline, dialogue topics, faction consequences, and ending epilogues.
   - `v0.0.1191/src/sim/` runs the entire world headlessly in pure JavaScript (verified in Node without a browser), so importing a new custom IP setting—such as an archipelago of sky-citadels or a seven-kingdom succession chronicle—requires authoring JSON world tables rather than rewriting renderer or transit math.

2. **Engine-Agnostic Core & Unreal Engine 5.9 DataTable Pipeline (`src/core/`, `data/`, `unreal/`)**
   - [`src/core/`](../../src/core/README.md) holds pure TypeScript domain rules, terrain/layout definitions, and actor contracts with zero DOM or WebGL imports.
   - [`data/`](../../data/README.md) exports schema-checked JSON, 16-bit Landscape height/weight rasters, and Unreal-ready `DT_*.json` DataTables (`DT_LooseCargo.json`, residents, enemies, items), paired with a cryptographic provenance manifest in [`data/assets/`](../../data/assets/README.md).
   - [`unreal/`](../../unreal/README.md) mirrors those exact structs in an Unreal Engine 5.9 C++ module skeleton ([porting guide](../unreal/README.md)), verified on every push by `npm run data:check`, `npm run assets:check`, and `npm run unreal:check`.

3. **Declarative 3D Kit & Pigment Registry (`v0.0.1190/models.json`, `v0.0.1190/art/vale.json`)**
   - Every character rig, building, tree, prop, boat, and underground grotto piece resolves through declarative slot metadata (ground pivot, real-world height in metres, yaw, animation clip mapping) and a shared sRGB material palette (`vale.json`), allowing custom `.glb` kits to drop into live towns without touching simulation code.

---

## 4. Multi-Model AI R&D & Engineering Guardrails

Over **940 experimental branches**, **1,013+ PRs**, and **1,192+ `0.0.x` mainline builds** ([full ledger](version-ledger.md)), Tervain has served as a proving ground for **agentic software & content engineering**:

- **Multi-Model Benchmarking on Shared Codebases:** Different frontier reasoning, coding, vision, 3D, and audio models were tasked with distinct vertical problems—hex pathfinding in C# WASM, WebGL2 water reflections, Bayer 4×4 camera cutaways, 5e tactical UI, multi-faction narrative reconciliation ([`docs/design/narrative-soul.md`](../design/narrative-soul.md)), Blender Python procedural kits (`v0.0.1190/tools/`), and character voiceover provenance.
- **Empirical Frame & Motion Studies Over Guesswork:** Visual and kinetic polish was driven by measured reference analysis—including a **1,360,141-frame SQLite motion & audio study** and a **[28.7-hour full-game Gothic 3 frame study](../art/studies/gothic3-fullgame-2026-12-13/README.md)**—translating observed anticipation, hit-stop, camera damping, horizon scatter, and foley hierarchy into original Tervain systems.
- **Automated Playthrough & Hygiene Gates:** Experimentation at this velocity stays coherent only because CI rejects regressions automatically:
  - **Headless Browser Playthroughs:** Playwright suites actually boot the built games, repair bridges, talk to harbourmasters, hover the world chart, board sky-barges, fight encounters, reload browser saves, and assert frame/memory budgets ([`docs/engineering/play-gate.md`](../engineering/play-gate.md)).
  - **Documentation-to-Data Truthfulness:** Automated tests (`tests/tooling/docLinks.test.ts`, `tests/tooling/prototypeNumbers.test.ts`, `tests/tooling/editionOrganization.test.ts`) verify that every relative link, heading anchor, file reference, version stamp, and entity count in the documentation matches the real shipped data.
  - **Strict Provenance & Commit Hygiene:** Every model, texture, and audio clip carries explicit license metadata ([`LICENSE-SCOPE.md`](../../LICENSE-SCOPE.md), [`NOTICE`](../../NOTICE)), the separate Gothic 3 reference study is strictly isolated in CI (`tests/tooling/gothic3Study.test.ts`), and `tools/commit-hygiene.mjs` blocks private paths, tokens, or unverified identities from ever entering the public history.
