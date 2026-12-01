<!-- Modified for the public snapshot: the original development README was replaced with verified public documentation. Every number below is produced by a command in the publication claims gate. -->
<div align="center">

# HOLLOWMERE

**Cross a drowned causeway, parry the Barrow Knight, and descend into the ossuary in a compact browser action RPG.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#development)

**English** · [한국어](docs/i18n/README.ko_KR.md) · [日本語](docs/i18n/README.ja_JP.md) · [简体中文](docs/i18n/README.zh_CN.md) · [繁體中文](docs/i18n/README.zh_TW.md) · [Español](docs/i18n/README.es.md) · [Deutsch](docs/i18n/README.de_DE.md) · [Français](docs/i18n/README.fr_FR.md) · [Português (Brasil)](docs/i18n/README.pt_BR.md) · [Русский](docs/i18n/README.ru_RU.md) · [Italiano](docs/i18n/README.it_IT.md) · [Bahasa Indonesia](docs/i18n/README.id_ID.md) · [Türkçe](docs/i18n/README.tr_TR.md)

[Play now](https://hollowmere-two.vercel.app/) · [Quickstart](#quickstart) · [Architecture](#architecture) · [Credits](CREDITS.md)

![Hollowmere — The Drowned Ossuary](docs/screenshots/hero.png)
</div>

> [!IMPORTANT]
> Apache-2.0 covers source code only. Media assets are governed by the tiers and source records in [CREDITS.md](CREDITS.md), which take precedence for those files. An unlisted asset is unrecorded, not free to reuse.

## What this is

Hollowmere is a dark isometric action-RPG vertical slice that runs in a browser. Choose the melee Reaver or the ranged Vessel, clear three encounter pockets, break the two-phase Barrow Knight, and descend through the Drowned Ossuary. Combat, progression, checkpoints, the parry, and the four-relic equipment system all run inside a deterministic fixed-step simulation; Three.js renders that state without owning it. This is a compact, finishable slice rather than a complete commercial game — there are two zones, one boss, and no meta-progression beyond the relic you choose to wear.

## Highlights

- Deterministic 60 Hz simulation with seeded RNG and scripted full-playthrough bots for both classes.
- 54 passing Vitest tests across two test files, measured on this public snapshot.
- Three encounter pockets, four enemy kinds including the boss, and four relics with a deterministic boss reward.
- A discrete parry (`F`) with a 0.22 s window, a 0.9 s cooldown, and a 0.55 s stagger on the attacker — no posture meter, so a read is worth exactly one blow.
- Versioned local save data: schema v1 and v2 load and migrate into the current v3.
- Keyboard/mouse and coarse-pointer touch controls, focus-loss pause, mute, zoom, and reduced-motion-aware rendering.
- 10 canonical browser fixtures captured by the screenshot gate with zero console or page errors, plus a liveness probe that fails if the simulation stops advancing.
- 62 shipped third-party media payload files — 15 character, 27 environment, 11 audio, and 9 particle-texture files — each recorded as CC0 with a SHA-256 digest in [CREDITS.md](CREDITS.md).
- Procedural geometry, VFX, and synthesized audio fallbacks remain alongside the curated CC0 models, textures, and samples, so the slice still runs if a payload fails to load.

## Screenshots

| Vessel against the Barrow Knight | The Barrow Knight's slam telegraph |
|---|---|
| ![The Vessel casting on Hollowmere Causeway while the Barrow Knight closes](docs/screenshots/causeway-vessel.png) | ![The Barrow Knight winding up a telegraphed slam on the causeway](docs/screenshots/barrow-knight.png) |

| A perfect parry | Relics of the Mere |
|---|---|
| ![The Reaver landing a perfect parry against the Barrow Knight](docs/screenshots/perfect-parry.png) | ![The four-relic equipment screen with Barrow Heart equipped](docs/screenshots/relic-inventory.png) |

All five images are unedited captures from `npm run shots` and `npm run relic-qa`, downscaled to 1280 px wide and hashed in [CREDITS.md](CREDITS.md).

## Play it

Play the current web build at [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). It stores progress in browser `localStorage`; selecting a new journey replaces the selected save slot.

Desktop controls:

| Input | Action |
|---|---|
| `WASD` / arrow keys | Move relative to the camera |
| Mouse | Aim |
| Left mouse button | Primary attack |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Dodge roll |
| `1` or `R` | Flask |
| `E` | Kindle shrine |
| `Tab` | Open relic equipment |
| `Esc` | Pause / close a panel |
| `M` / `V` / wheel | Mute / FPS overlay / zoom |

Touch devices receive a floating movement stick plus attack-aim, skill, parry, dodge, flask, shrine, pause, and relic buttons.

## Quickstart

Prerequisites: Node.js and npm. The commands below were verified with Node.js `v26.3.1` and npm `11.16.0`.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Open the local URL printed by Vite. No account, database, or environment file is required.

## Architecture

```mermaid
flowchart LR
  I[Keyboard, mouse, touch, or bot] --> S[60 Hz deterministic simulation]
  C[Data contracts and seeded RNG] --> S
  S --> E[State and events]
  E --> R[Three.js renderer and HUD]
  E --> A[Sample and synth audio]
  S <--> V[Versioned local save]
  F[Fixture query parameters] --> S
  F --> R
```

The split is the load-bearing decision. `src/sim/` is DOM-free and owns combat, collision, encounters, progression, saves, items, and bot decisions; it never imports Three.js. `src/render/` consumes simulation state and the per-tick event list for models, interpolation, VFX, HUD, and audio, and it never writes back. The shell in `src/main.ts` owns input, the fixed-step accumulator loop, menus, save slots, and QA fixtures.

Two consequences make the slice testable. First, defence resolution is a single authoritative function returning `evade | parry | hit`, so dodge i-frames, the parry window, and post-hit invulnerability cannot disagree between the renderer and the rules. Second, a visual-only RNG drives sparks and debris and never feeds back into authoritative state, so the same seed replays identically while the presentation stays lively. Fixture query parameters seed the simulation directly into any of ten named states, which is what lets a headless browser photograph the boss's second phase without playing to it.

## Project layout

```text
src/
  sim/                 deterministic rules, content, RNG, bot, items
    sim.ts             fixed-step tick, defence resolution, events
    content.ts         tuning contracts, enemies, pockets, obstacles
    items.ts           the four relics and equipment effects
    bot.ts             scripted full-playthrough decision policy
    rng.ts             seeded generator used by the simulation
  render/              Three.js scene, models, HUD, VFX, audio
  main.ts              browser shell, input, saves, fixtures
public/
  models/              curated CC0 character and environment payloads
  textures/fx/         curated CC0 particle textures for skills and impacts
  audio/               curated CC0 ambient beds and SFX
tests/                 deterministic simulation and VFX lifecycle tests
tools/                 shot.mjs, relic-qa.mjs, mobile-qa.mjs browser probes
docs/
  screenshots/         verified captures used by this README
  i18n/                translated README set and index
index.html             game UI and touch-control shell
```

## How this was built

This slice was produced with an AI-augmented owner workflow rather than by hand or by a single prompt, and the process is visible in the repository.

- **Agent relay.** Work moved through a Codex ↔ Claude relay: one agent implemented or audited a bounded lane, a second cross-checked the behaviour and the evidence, and the owner supplied playtest judgment. The relay's audit output is preserved in [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](docs/CODEX_AUX_REVIEW_2026-07-28.md) and [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](docs/CODEX_ASSET_RESEARCH_2026-07-28.md) instead of being summarised away.
- **Deterministic gates before opinion.** Because `src/sim/` is DOM-free, 54 tests can assert exact combat, migration, and encounter outcomes in milliseconds. Agents are allowed to change tuning only through the data contracts in `src/sim/content.ts`, so a regression shows up as a failing assertion rather than as a feel argument.
- **Screenshot QA probes.** `tools/shot.mjs` drives a headless browser through 10 fixtures, fails on any console or page error, and then runs a warmup-and-sample liveness probe that fails if the tick counter stops climbing. That probe is what catches the failure mode tests cannot see: a scene that renders a still frame while the simulation is dead. `tools/relic-qa.mjs` and `tools/mobile-qa.mjs` cover equipment, save, keyboard, and touch journeys the same way.
- **Asset licence gating.** Media intake is fail-closed. Source URL, licence text, a frozen upstream commit where the source is a Git repository, and a SHA-256 digest are recorded before a file may ship; the per-directory `PROVENANCE.md` files and [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](docs/CODEX_ASSET_SHA256_2026-07-28.txt) are the raw records, and [CREDITS.md](CREDITS.md) is the effective register built from them.
- **Publication gates.** This README is not hand-maintained prose. Every quantitative claim on this page is re-derived by a command in the publication claims gate — asset counts by directory, test-file count, ledger row count, translation count, section count — and publication aborts if any of them stops matching the tree.

## Development

```bash
npm run test       # 54 deterministic and VFX tests
npm run build      # TypeScript check + Vite production build
npm run shots      # 10 canonical captures + browser-error and liveness probe
npm run relic-qa   # relic/save/keyboard/parry browser journeys
npm run gate       # test + build + both browser QA suites
```

`npm run shots` requires a build first, because it serves `dist/` with `vite preview`. `npm run gate` already orders them correctly.

The browser suites start strict-port preview servers. If ports `4179` or `4181` are already occupied, run the gate with unused overrides such as `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Avoid ports on the [WHATWG blocked-port list](https://fetch.spec.whatwg.org/#port-blocking) — `4190` (ManageSieve) is blocked, so the headless browser cannot reach a preview server bound there.

QA query parameters are `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1`, and `?touch=1`. `window.__hm` exposes the current simulation, mode, FPS, and version for bounded probes.

Contributions should keep tuning in the data contracts where possible, add a deterministic regression test for behaviour changes, run `npm run gate`, and update [CREDITS.md](CREDITS.md) plus the hash ledger for any media change.

## Localization

The English README is canonical. Translations live in [`docs/i18n/`](docs/i18n/) and are indexed in [`README-INDEX.md`](docs/i18n/README-INDEX.md). Keep commands, paths, proper names, numbers, links, and measured claims synchronized with this file; when the documents disagree, this one wins.

## Credits

See [CREDITS.md](CREDITS.md) for the effective four-tier media ledger and the provenance documents it promotes. Its asset-specific terms take precedence over the code license for art, audio, textures, and models.

## License

Source code is licensed under the [Apache License 2.0](LICENSE); modification notices are recorded in [NOTICE](NOTICE). Media files are not licensed by Apache-2.0 and remain governed by [CREDITS.md](CREDITS.md).
