# Tervain 0.2 · Rillford Causeway

Floodwater has cut the grain road to Rillford. Choose the Reaver’s blade or the Vessel’s frost, clear the causeway, face the Barrow Knight and descend into the Drowned Ossuary. The road and the ossuary form one playable journey. The village, water renderer and quests from Bellwether Vale are available in the [0.1 game](../README.md#bellwether-vale--01).

## Play locally

From the repository root with Node.js 24 and npm installed, run

```sh
npm ci --prefix v0.2
npm run dev:0.2
```

Open the local URL that Vite prints. WASD or the arrow keys move relative to the camera. Aim with the pointer and click to attack. Space rolls, F parries, Q uses your class skill, R drinks a flask, and E kindles a shrine. Tab opens relics and Esc pauses. Touch devices get an on-screen stick and action buttons. Progress and audio preferences are saved in this browser under the Tervain 0.2 namespace.

## Build and test

From `v0.2/` run

```sh
npm test
npm run build
npm run preview
```

The production build is in `v0.2/dist/`. Serve the directory over HTTP. Its models, audio, scripts and credits use relative URLs so it can be hosted beneath the existing game. GitHub Actions produces the **tervain-0.2-web** artifact on foundation branch pushes and pull requests. The Pages build includes it at `/Tervain/v0.2/` when this branch is merged into main.

The unit suite includes full simulated journeys for both classes. For browser QA, install Chromium with `npx playwright install chromium`, then run `npm run gate` and `node tools/mobile-qa.mjs` in this directory.

## Building on Hollowmere

The foundation was imported as a Git subtree from [Hollowmere revision c6660c6](https://github.com/euuuuuuan/hollowmere-public/tree/c6660c636e8071d2e219894835475857b1c3c405). Both histories are retained. For a future upstream integration, review the upstream diff first, then run `git subtree pull --prefix=v0.2 https://github.com/euuuuuuan/hollowmere-public.git main` from the repository root and rerun the tests.

| Where to work | What it owns |
| --- | --- |
| [src/sim](src/sim/) | Fixed 60 Hz rules, enemy patterns, hit timing, collision, checkpoints, relics and tuning |
| [src/render](src/render/) | Three.js presentation, interpolation, characters, world, VFX, HUD and audio |
| [src/main.ts](src/main.ts) | Input, menus, the simulation clock and browser persistence |
| [tests](tests/) | Deterministic combat, progression, both class playthroughs and VFX behavior |

Tervain’s first changes give the causeway a place in Bellwether Vale, isolate its saves and settings, make title and pause menus respond to touch, and package credits with the game. Combat timing, encounters, models and sound come from the pinned game. The [original README](README.hollowmere.md) records the upstream release and its design.

Hollowmere source carries the [Apache 2.0 license](LICENSE) and [contributor notice](NOTICE). Its [media register](CREDITS.md) identifies each third-party asset and the terms for generated content. The browser icon comes from the [Bellwether seal](../public/vale/icons/seal.png) in Tervain 0.1 and retains its [Tervain artwork terms](../LICENSE-SCOPE.md). The title screen links to the credits shipped in each playable build.
