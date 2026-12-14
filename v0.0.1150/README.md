# Tervain 0.0.1150 · The Grey Strand

> **Tervain Portfolio Hub** · [Main Repository](../README.md) · [**Play `0.0.1150` Live**](https://0xaell.github.io/Tervain/v0.0.1150/) · [Complete `0.0.x` Version Ledger](../docs/production/version-ledger.md) · [All `0.0.x` Editions](../docs/production/editions.md) · [Architecture & AI R&D Case Study](../docs/production/case-study.md)

Select **New Journey** to start beside the wreck with the Reaver’s blade and cleave. Fight through the strand trail and follow the grain road past Joss Merrin’s wagon. In Rillford, cross the ford to face the Barrow Knight. Clear the sluice road and return to ring the village bell, then explore the Vale at your own pace.

The `0.0.1146` terrain, sprites, inhabitants, household interiors and river system run directly from the shared Vale source. Sea swells break against the headland, the bridge cuts across the current, and the player and floating debris disturb the water. The same metres drive Hollowmere’s fixed 60 Hz combat and the pixel renderer.

| Grey Strand | Rillford ford |
| --- | --- |
| ![The Reaver at the wreck beside the breaking surf](docs/bellwether/grey-strand.webp) | ![The Vessel fights the Barrow Knight beside the river](docs/bellwether/rillford-ford.webp) |

## Play

From the repository root with Node.js 24 and npm installed, run

```sh
npm ci --prefix v0.0.1150
npm run dev:0.0.1150
```

Open the URL Vite prints. The `0.0.1150` build lives at `/Tervain/v0.0.1150/` on Pages (with `/Tervain/v0.2/` and `/Tervain/v0.0.2/` redirecting automatically). GitHub Actions also provides the **tervain-0.0.1150-web** archive, which can be served over HTTP. To make a single HTML edition for offline play, run `npm --prefix v0.0.1150 run offline`.

| Control | Action |
| --- | --- |
| WASD or arrows, Shift | Move, run on safe ground |
| Pointer and left click, Q | Aim, attack, use your class skill |
| Space, F, R | Roll, parry, drink a flask |
| E | Speak, gather, enter a door, rest at a checkpoint or ring the bell |
| J, L, I, Tab | Vale map, field journal, satchel, equipped relics |
| Esc, M, mouse wheel | Pause or close a panel, mute, change view scale |

Touch controls provide movement, directional attack, actions and the map. The folded-map icon opens the chart and marks the next combat objective. Residents, the wagon tally and household activities use the Vale’s dialogue, inventory and journal. The two class kits and their defensive timings come from Hollowmere.

At an outdoor checkpoint, open **Relics** with Tab or the touch button to change weapons. Equip the Vessel’s votive reed for ranged bolts and frost nova. Equip the Reaver’s blade to return to melee strikes and cleave.

The current `0.0.1150` slot preserves existing `tervain:0.2:save:*` storage keys so prior browser saves resume seamlessly. **Continue** resumes your saved character, including an existing ranged Vessel, on the road or inside a house. An interrupted fight resumes at the saved checkpoint. A save from the original causeway restores its class, relics and encounter progress at the corresponding Vale checkpoint. The `0.0.1146` isometric edition has its own independent save system.

## Build and verify

From `v0.0.1150/`, run `npm test` and `npm run build`. The web build is in `dist/`. To run the world QA, start `npm run preview` and run `npm run vale-qa -- http://127.0.0.1:4173/` in a second terminal. For all browser captures and relic checks, use `npm run gate`. The mobile controls have a separate `node tools/mobile-qa.mjs` suite. Browser checks use `npx playwright install chromium` or an installed Chromium supplied via `CHROME`.

| Where to work | What it owns |
| --- | --- |
| [src/sim](src/sim/) | Classes, attack timing, movement, road encounters, boss, checkpoints and relics |
| [src/valeJourney.ts](src/valeJourney.ts) | The shared world instance, doors, residents, field activities, dialogue, inventory and saved world state |
| [Vale renderer](src/render/valeRenderer.ts) | Pixel combatants and cues, render interpolation, pointer aiming and map |
| [Shared Vale source](../src/isometric/) | Landscape, atlas, water and reflections, physics, interiors and location audio |
| [src/main.ts](src/main.ts) | Fixed-step loop, keyboard and touch, save slots, world and combat UI |
| [tests](tests/) | Combat, movement, progression, world interactions and both class journeys |

The original import retains the history of [Hollowmere c6660c6](https://github.com/euuuuuuan/hollowmere-public/tree/c6660c636e8071d2e219894835475857b1c3c405). Its [original README](README.hollowmere.md), [Apache license](LICENSE), [contributor notice](NOTICE) and [upstream media register](CREDITS.md) remain in this directory. Tervain’s art, music, voices and shared source have their [existing terms](../LICENSE-SCOPE.md). Open **Credits** on the title screen for the records shipped with the build.
