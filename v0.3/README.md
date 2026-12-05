# The Reed Crossing · Tervain 0.3.1

Spring floodwater carried off the middle of Rillford’s footbridge. Start beside the ferryman’s house, gather stormfall timber and rushes, and use the workbench to braid a rope. Once the deck is back in place, the road leads across the river to the barrow guard and the village bell.

At dusk, jade, amber and mauve rivercaps light the banks. Lower the camera at the ferry to watch the trout swim under the skiff, breach and leave two widening rings where it lands. Its splash moves across the stereo field as you turn.

![The traveler at Rillford’s lantern-lit crossing](docs/rillford.webp)

## Play

Select **New Journey** or **Continue**. Select the objective in the upper left to walk to its landmark. Click or tap the ground to set your own route. Selecting a resource or workbench walks up to it and starts the action. The guard has a visible wind-up. Get close to strike or dodge through its attack. The journal saves your position, supplies and progress on this browser.

| Input | Action |
| --- | --- |
| WASD or arrow keys, Shift | Move relative to the camera, run |
| E, F, Space | Use a nearby landmark, strike, dodge |
| Drag the view, mouse wheel | Turn and tilt the camera, change distance |
| Escape, M | Open the journal, toggle sound |
| Touch | Tap ground or a landmark, drag to turn or tilt, use the on-screen combat controls |

## Build and test

Use Node.js 24 and the .NET SDK pinned in `global.json`. From this directory run the following commands. The first build restores the managed dependencies from NuGet.

```sh
npm ci
npm test
npm run dev
```

For a release build, run `npm run build` and `npm run preview`. Serve the contents of `dist/` over HTTP or HTTPS. Relative asset URLs support both a site root and `/Tervain/v0.3/`. The **Tervain 0.3 desktop and touch playthrough** job builds and uploads the playable `tervain-0.3-web` artifact.

With a local preview running, use `npm run test:browser -- http://127.0.0.1:4173/`. Set `CHROME` to a Chromium or Chrome executable, or run `npx playwright install chromium` first. The headless test mutes output while checking both audio recordings. It plays the expedition through the bell, reloads a save, checks the trout and its wake, tilts the camera, tries touch input, and exercises an unavailable model. Set `SHOTS` to a directory to capture the journey.

## Replace a model

Base model PRs on `v0.3/vale-crossing` while the release PR is open. [0.3 development branch](https://github.com/0xAell/Tervain/tree/v0.3/vale-crossing).

1. Export a self-contained glTF 2 `.glb` with materials and textures embedded. Use Y up and orient a character toward positive Z. Put new files in `v0.3/public/models/`.
2. Edit that slot in `models.json`. Set `source` to its repository-relative path, such as `v0.3/public/models/ferry-skiff.glb`. The loader centers the base on the ground, scales to `height` in metres and applies optional `yaw` in radians. For a replacement oak, remove the existing asset’s `surface` setting so its own leaf material is used.
3. For characters, map `clips` to the names in the GLB. Use the existing mappings as examples. Include the artist, source and redistribution terms in `public/credits.html` and add the applicable notice under `licenses/`.
4. Build and play near the changed landmark. Include an in-game screenshot and the slot name in the PR. For bridge changes, walk across the repaired deck. For characters, check the feet, turns and action animations.

| Slots | Assets in this release |
| --- | --- |
| `traveler`, `guard` | Two rigged KayKit characters from Tervain’s 0.2 model library |
| `pine`, `oak`, `stone` | Shore pine, broadleaf oak and intertidal schist from Tervain |
| `barrel`, `crate`, `bench` | Tervain’s coopered barrel, wooden crate and workbench |
| `cottage`, `bell`, `skiff` | Original placeholder cottages, bronze bell tower and ferry skiff |
| `timber`, `rush` | Original stormfall pile and river rushes |
| `bridgeBroken`, `bridgeBuilt` | Two playable states of the same timber crossing |
| `riverCap`, `riverTrout` | Original faceted rivercaps and an animated, fork-tailed trout |

A mature rivercap is 2.67 m tall before the colony scales it. The cap’s jade, amber or mauve gills carry the most light along its rim. The trout faces local positive Z. Its 0.58 m height includes the fins. Map an optional looping `Swim` clip in the manifest. The world supplies the travel, breach and matching rings.

The bridge is scaled to an 8.8 m span along local X. The top of the deck sits about 0.43 m above the model’s lowest point, with a 1.78 m wide walking surface. Building and landmark collision lives in the C# world, independently of uploaded art. A missing slot model falls back to original geometry.

## Source

Clockwork Labs released the Unity client on December 4, 2026. Tervain’s repository holds the 2,673 released project scripts at the pinned snapshot. The browser client compiles the forked pathfinder, adapted axial hex math and seeded random generator to WebAssembly. Tervain’s C# code owns movement, crafting, combat and saves. Three.js draws the 3D world. This release runs as a single-player game in the browser. [Upstream revision](https://github.com/clockworklabs/BitCraftPublic/commit/2b54b028216a4b479997bfbbf9c2b66edec2551c) · [Tervain source fork](https://github.com/0xAell/Tervain/tree/vendor/client-20261204) · [Notices](licenses/README.md).
