# Tervain · Playable editions

[Project](../../README.md) · [Asset & Animation Studio](https://0xaell.github.io/Tervain/editor/) · [Case study](case-study.md) · [Version ledger](version-ledger.md) · [Search the archive](https://0xaell.github.io/Tervain/history/)

Seven playable editions share six packages. [Watch the films](https://0xaell.github.io/Tervain/showcase/) or [read how they fit together](field-study.md). A build number identifies a milestone in a particular experiment. The root still opens Bellwether Vale. Choose a title below to start a different game.

| Play | What to try and where to look |
| --- | --- |
| [The Tidebound](https://0xaell.github.io/Tervain/v0.0.1198/)<br>`0.0.1198` | Repair the courier posts, trade freight, travel with a companion and bring the songs of six shores to the Moot. [Start a journey](../../v0.0.1198/README.md) |
| [The Sundered Accord](https://0xaell.github.io/Tervain/v0.0.1191/)<br>`0.0.1191` | Board a packet ship, ride a sky barge or follow the Charter to Moot Isle. [World data, controls and rules](../../v0.0.1191/README.md) |
| [The Witness Roads](https://0xaell.github.io/Tervain/v0.0.1190/)<br>`0.0.1190` | Repair the bridge, negotiate water rights and see peaceful movement give way to turn-based combat. [Journey guide](../../v0.0.1190/README.md) |
| [The Wandering Isle](https://0xaell.github.io/Tervain/v0.0.1189/)<br>`0.0.1189` | Recruit a crew and sound the chimes to change the tide around Mallow. [Voyage guide](../../v0.0.1189/README.md) |
| [Rillbank Commons](https://0xaell.github.io/Tervain/v0.0.1190/solo.html)<br>`0.0.1188` | Trade at the market, commission a wagon or launch a reed punt. [Settlement guide](../../v0.0.1190/README.md#rillbank-commons) |
| [The Grey Strand](https://0xaell.github.io/Tervain/v0.0.1150/)<br>`0.0.1150` | Test melee and frost abilities on the Vale’s roads. [Action prototype](../../v0.0.1150/README.md) |
| [Bellwether Vale](https://0xaell.github.io/Tervain/)<br>`0.0.1146` | Visit households, follow schedules and move loose cargo. [Isometric implementation](../../src/isometric/) · [Rules and exports](../../src/core/README.md) |

## Run a build

Use Node.js 24. In the package directory for your edition, run `npm ci`, then `npm run dev`. Run `npm run build` for a production bundle. For the two hex editions, install the [pinned .NET SDK](../../v0.0.1190/global.json) and follow the [build notes](../../v0.0.1190/README.md).

| Package directory | Local page | Tests from that directory |
| --- | --- | --- |
| Repository root | `/` | `npm run test:game` |
| [v0.0.1150](../../v0.0.1150/) | `/` | `npm test` |
| [v0.0.1189](../../v0.0.1189/) | `/` | `npm test` |
| [v0.0.1190](../../v0.0.1190/) | `/` for The Witness Roads, `/solo.html` for Rillbank Commons | `npm test` |
| [v0.0.1191](../../v0.0.1191/) | `/` | `npm test` |
| [v0.0.1198](../../v0.0.1198/) | `/` | `npm test` · [Crossings](../../v0.0.1198/tests/play.mjs) · [Streets](../../v0.0.1198/tests/streets.mjs) · [Campaign](../../v0.0.1198/tests/campaign.mjs) · [Offline](../../v0.0.1198/tests/offline.mjs) |
| [editor](../../editor/) | `/` via `npm run dev:editor` at root (`/Tervain/editor/` on Pages) | `npm run test:editor` |

The [root scripts](../../package.json) also provide versioned commands such as `npm run dev:0.0.1191` once that edition’s dependencies are installed. The [Unreal checks](../../unreal/README.md) run with `npm run unreal:check` in the root package.

## Older builds and saves

The [version ledger](version-ledger.md) traces earlier 3D exploration, vegetation and rendering experiments through the isometric Vale and later branches. The [release map](release-map.md) connects original tags to the chronological numbers. For example, the old **tag** `v0.0.5` and the old **Pages path** `/v0.0.5/` refer to different milestones.

The [redirect list](../../tools/stage-edition-redirects.mjs) preserves the listed historical addresses, including their queries and fragments. It also gives Rillbank Commons the short address [v0.0.1188](https://0xaell.github.io/Tervain/v0.0.1188/). The browser storage keys are independent of the new labels. Switching editions does not transfer a character.

## Before 0.1.0

The [version policy](versioning.md) reserves this milestone for one [30–45 minute desktop slice](vertical-slice.md). It calls for an independent playtest, working saves, review of controls and presentation, and performance measurements on named hardware. These browser editions cover parts of that brief.
