# Tervain 0.0.1189 · The Wandering Isle

> **Tervain Portfolio Hub** · [Main Repository](../README.md) · [**Play `0.0.1189` Live**](https://0xaell.github.io/Tervain/v0.0.1189/) · [Complete `0.0.x` Version Ledger](../docs/production/version-ledger.md) · [All `0.0.x` Editions](../docs/production/editions.md) · [Architecture & AI R&D Case Study](../docs/production/case-study.md)

![Tervain running in a browser](wandering-isle.jpg)

A flood scattered Tervain. Lark has climbed the Sunken Spire and is holding the water back with a bell. You have a broken handbell, a scrap of paper and a turtle large enough to carry a village.

## The crossing

Start with **Begin voyage**. Sail north to Bellhaven or tap the gold marker to set a course. Steer at any time to take over. Land and speak to Iva. A chime changes the water level and exposes reefs around every island.

Three other voices can join the voyage in any order. Find the shipwright at Cinder Quay, the gardener at Pearfall and the stargazer at Starling Rise. Once Nilo joins, plot a course and step onto the shell to let him steer. Collect salvage and build at the workshop. Use the windmill to plot a course, harvest fruit from the garden, and light the beacon to seek salvage. Cook a fish and a sunpear in the galley for an extra heart in the next fight.

You can seek three letters before the final choice. Ask the traders marked in coral on the compass for deliveries, cast a line by a blue flag, race through the hoops and listen at Mirror Shoal. The journal keeps track. You can sail on after making a choice.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Steer or walk | WASD, arrows or click | Tap the destination or drag on the lower left |
| Turn and zoom | Drag or Z / X, mouse wheel | Drag on the right, pinch |
| Follow a lead | Gold marker, objective or R | Gold marker or objective |
| Speak, gather, land or reel | F or click the target | Tap an object or the prompt |
| Change tide or pulse | Q | Bell |
| Surge or dodge | Space | Wind |
| Walk on shell or return | C | Sail |
| Chart, workshop, journal | M, B, J | Compass, hammer, book |
| Pause and audio | Esc | Pause |

Use the pulse as a diving ray reaches the blue ring. The indicator also changes text so you can play muted. Play the Sun, Moon and Star chimes in the indicated order by touching them in the world or by choosing the named notes. A wrong note starts that phrase again.

This edition needs WebGL 2. Progress stays in this browser on this site. It keeps a previous save for recovery. In-progress fights, line casts and timed trials restart from their island or start point after reload. The original Tervain versions have independent saves.

## Development

Use Node 24 and run these commands here.

```sh
npm ci
npm test
npm run build
npm run dev
```

Serve the production files on a loopback address and run the browser suite from another terminal. Set CHROME to an installed browser executable or install Playwright Chromium.

```sh
npm run preview -- --port 4173 --strictPort
npm run play -- http://127.0.0.1:4173/
LONG_VOYAGE=1 npm run play -- http://127.0.0.1:4173/
```

The tests use hidden, muted Chrome. CAPTURES can name a screenshot directory. The longer run uses the on-screen combat cue, reads the melody from the game, and follows the story through an ending. The simulation tests cover alternate choices, all inter-island paths, the wind course, fishing, trading, steering and save recovery.

## Project notes

The world, navigation, inventory, story and encounters are plain JavaScript. Rendering uses Three.js and a bathymetry texture calculated from the same height function as movement. The score and effects are synthesized by Web Audio. The two portrait sheets were created with OpenAI image generation. The game ships its runtime assets with the build. There are no required account, voice service, tracking or game servers. See [credits and third-party notices](public/credits.txt).

The opening, story and routes here are a separate single-player adventure. No models, characters, client or server code from other games are required.
