**[Asset & Animation Studio](https://0xaell.github.io/Tervain/editor/)** · [https://0xaell.github.io/Tervain/editor/](https://0xaell.github.io/Tervain/editor/) — Test 3D assets, character rigs, 42-clip resident retargeting, hex footprints, lighting, and local `.glb` imports in the browser ([studio guide](docs/engineering/asset-animation-studio.md)).

[![Tervain · Six playable RPG prototypes. The sea and sky routes of the Sundered Accord.](docs/media/portfolio/hero-banner.svg)](https://0xaell.github.io/Tervain/v0.0.1191/)

**[Play The Sundered Accord](https://0xaell.github.io/Tervain/v0.0.1191/)** · **[Asset & Animation Studio](https://0xaell.github.io/Tervain/editor/)** · [Read the case study](docs/production/case-study.md) · [Trailer · MP4, 5 MB](https://raw.githubusercontent.com/0xAell/Tervain/main/docs/media/portfolio/tervain-showcase-trailer.mp4) · [Search the history](https://0xaell.github.io/Tervain/history/)

When the ferry to Moot Isle docks at Wellcross, you can walk right up to the gangway. The captain won’t take you until you present the six seals to Iselde Varr. Who gets to travel is a question of politics as much as geography.

**Tervain** is a series of browser RPG experiments. Each asks a different question about a living world. Can a conversation open a sea route? Can a village economy pay for a caravan? What happens to a settlement when the player leaves?

## Choose an edition

Each title opens a browser game with its own save. The numbers mark [pre-alpha milestones](docs/production/versioning.md).

| Play | Try this first |
| --- | --- |
| [The Sundered Accord](https://0xaell.github.io/Tervain/v0.0.1191/)<br>`0.0.1191` | Press **E** to ask Teodor Brine about sailings. Press **Esc**, then **M**. Select Wellcross to compare departures. |
| [The Witness Roads](https://0xaell.github.io/Tervain/v0.0.1190/)<br>`0.0.1190` | Repair Rillford’s bridge. Earn rope by helping the carters or braid your own from rushes. |
| [The Wandering Isle](https://0xaell.github.io/Tervain/v0.0.1189/)<br>`0.0.1189` | Steer a village on the back of a turtle. Ring the bell and watch the reefs emerge. |
| [Rillbank Commons](https://0xaell.github.io/Tervain/v0.0.1190/solo.html)<br>`0.0.1188` | Find Elin and take a commission to start building a caravan. |
| [The Grey Strand](https://0xaell.github.io/Tervain/v0.0.1150/)<br>`0.0.1150` | Leave the wreck with a blade and fight through to the grain road. |
| [Bellwether Vale](https://0xaell.github.io/Tervain/)<br>`0.0.1146` | Explore the original isometric valley and follow the residents through a working day. |

<p align="center">
  <a href="https://0xaell.github.io/Tervain/v0.0.1190/"><img src="docs/media/screenshots/westbank-golden-dusk.jpg" width="51.4%" alt="Play The Witness Roads. Westbank’s market at sunset."></a>
  <a href="https://0xaell.github.io/Tervain/v0.0.1189/"><img src="v0.0.1189/wandering-isle.jpg" width="46.6%" alt="Play The Wandering Isle. A lighthouse and village ride on Mallow’s shell."></a>
</p>

## What the prototypes taught us

**One clock can serve a whole voyage.** The Accord’s 32 × 24 km chart covers 6 realms plus Moot Isle. It contains 25 settlements, 9 routes and 12 factions. Of 47 authored NPCs, 13 are trainers. The [timetable](v0.0.1191/src/sim/routes.js) gives both the chart marker and the deck their positions. The [ferry test](v0.0.1191/tests/world.test.js) checks whether a player can actually board.

**The Vale has the clearest path to Unreal.** Bellwether Vale covers one small region, 580 m by 340 m.

<details>
<summary>What is in the Vale?</summary>

- **People** · Twelve named residents follow daily schedules.
- **Wildlife** · Nineteen animals of eight kinds. Thirteen can be hunted. The cats, the dogs and the saddled deer are left alone.
- **Combat** · The player has a ten-slot hotbar and fights against four kinds of hostile.

</details>

Only the Vale’s [TypeScript core](src/core/README.md) feeds the [exported tables](data/README.md) and [C++ seed](unreal/README.md). The shipping lanes, hex settlements and turtle voyage live in their own implementations. No unified importer or playable Unreal build exists here.

**The next decision is smaller than the map.** [The Dry Bell](docs/production/vertical-slice.md) asks who gets water when the fields, quarry and spring all need it. Version `0.1.0` is reserved for a single tested desktop slice in which the player can see the consequences after saving and returning.

[Follow the ferry from dialogue to collision](docs/production/case-study.md#the-moot-ferry) · [Inspect the measurements](docs/production/case-study.md#what-broke) · [Audit the Git and CI record](docs/production/case-study.md#the-evidence)

## Run it locally

With Node.js 24, run these commands from the repository root for The Sundered Accord.

```sh
npm --prefix v0.0.1191 ci
npm --prefix v0.0.1191 test
npm --prefix v0.0.1191 run dev
```

For Bellwether Vale, run `npm ci` and `npm run dev` at the root. Run `npm run dev:editor` to open the [Asset & Animation Studio](docs/engineering/asset-animation-studio.md) locally. [All edition commands](docs/production/editions.md) include the shared package for The Witness Roads and Rillbank Commons. See the [technical guide](docs/README.md), [decisions](docs/decisions.md) and [contribution guide](CONTRIBUTING.md) for tests and review.

## Rights and credits

Tervain’s covered source uses the [PolyForm Noncommercial License 1.0.0](LICENSE). Read the [scope and exceptions](LICENSE-SCOPE.md) and [commercial permissions](LICENSE-SCOPE.md#commercial-permissions). Art, recordings, writing, branding and third-party components have their own terms.

Some prototype art, meshes, voices and music were made with PixelLab, Meshy, ImageGen and ElevenLabs. See the [AI media disclosure](LICENSE-SCOPE.md#ai-generated-game-media), [NOTICE](NOTICE), [third-party notices](public/third-party-notices.txt), [model credits](docs/engineering/model-licenses.md) and [audio credits](public/world-audio-licenses.html).

## Gothic 3 study and reconstruction

This repository also contains a separate project. The incomplete browser reconstruction shares no code with the game and is not part of the Unreal port. It shares the site build. The [study notice](assets/gothic3/NOTICE.md) and [license exclusions](LICENSE-SCOPE.md#gothic-3-references-study-and-reconstruction) cover the third-party material, including converted game assets and native source excerpts. See the [study guide](docs/engineering/gothic3-browser-port.md) for methods and limitations.

<details>
<summary>Study boundaries and test commands</summary>

The study uses `src/gothic3`, `src/gothic3local`, `tools/gothic3`, `scripts/`, `tests/gothic3*`, `assets/gothic3` and `public/gothic3`. The [isolation test](tests/tooling/gothic3Study.test.ts) checks imports and port boundaries. Run `npm run typecheck:gothic3` and `npm run test:gothic3` for the study, or `npm run typecheck:game` and `npm run test:game` for Tervain.

Gothic 3 is © THQ Nordic GmbH, developed by Piranha Bytes. Tervain has no affiliation with or endorsement from either company.

</details>
