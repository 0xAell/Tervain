# Tervain 0.0.1191 · The Sundered Accord

> **Tervain Portfolio Hub** · [Main Repository](../README.md) · [**Play `0.0.1191` Live**](https://0xaell.github.io/Tervain/v0.0.1191/) · [Complete `0.0.x` Version Ledger](../docs/production/version-ledger.md) · [All `0.0.x` Editions](../docs/production/editions.md) · [Architecture & AI R&D Case Study](../docs/production/case-study.md)

![Halcyra's palace square in Sunmere](sundered-accord.jpg)

Fifty years ago the Concord Bell cracked over the Moot Stone. The Long Storm closed the sea, and the six realms that had sworn the Accord of the Wells stopped meeting. This season the storms have stilled. Packets sail again and sky-barges ride the high wind between the masts. The Wardens have hired a charter-runner: you. Carry the Charter of the Wells round all six shores. Win a seal from each of them, then call the Moot before the storms come back and the Hegemony's governor rules by decree.

This edition is a three.js prototype and a seed for the Unreal port. The world, its rules and its story are data and plain JavaScript (`src/data`, `src/sim`) with no rendering in them. The view (`src/view`, `src/ui`) only draws what the simulation says, so a port can read the same JSON and mirror the same rules.

## The six shores

| Realm | Land | Capital | Chronicle |
| --- | --- | --- | --- |
| I · Rillmarch | River heartland: oak woods, hay meadows, a long ridge and the Rill | Wellcross | Prologue, chapter I |
| II · The Saltreach | Fjords, turf roofs, a lake under the snow line | Hoarhaven | Chapter II |
| III · The Ember Reach | Ash plains under a volcano with a lit crater and lava flows | Cinderholt | Chapter III |
| IV · Skyreach | A plateau on sheer cliffs, reached only by sky-barge | Aerie | Chapter IV |
| V · Sunmere | Dunes, mesas, oases and a salt flat | Halcyra | Chapter V |
| VI · Lanternfen | Black-water marsh, stilt towns and a lantern causeway | Stiltwater | Chapter VI |
| Moot Isle | The neutral island of the Moot Stone | Moot Landing | Finale |

The world measures 32 by 24 km. Each realm is between 9 and 28 km² of land, with 25 settlements in all, from hamlets to walled cities. Every settlement is laid out from its own plan: streets to the roads and the harbour, houses in the realm's own style, a landmark, a market, a training yard, lanterns and, at ports, a pier with two berths. 47 named people live there, with jobs, trades and teachers, and 204 townsfolk walk the streets by day.

## Ships and sky-barges

Nine lanes join the shores on a fixed timetable. A packet or barge waits at the quay or mast, leaves on the bell, crosses in two to five minutes and waits at the far end. Every vessel's position is a function of the world clock, so the chart, the departure boards and the deck you stand on always agree.

| Lane | Between | Vessels |
| --- | --- | --- |
| The Northern Packet | Wellcross and Hoarhaven | Bellwether, Marigold |
| The Ice Road | Hoarhaven and Ashquay | Kittiwake, Saltwind |
| The Cinder Run | Ashquay and Duneport | Cinder Rose, Black Gannet |
| The Spice Crossing | Duneport and Stiltwater | Amber Gull, Palmwing |
| The Fen Ferry | Stiltwater and Southwatch | Reedcutter, Lantern Moth |
| The Moot Ferry | Wellcross and Moot Landing, once the Charter holds six seals | Concord |
| The Highwind Lane (sky) | Wellcross and Aerie | Highwind, Cloudhaul |
| The Sunward Lane (sky) | Aerie and Halcyra | Sunward, Brightsail |
| The Ashwing Lane (sky) | Aerie and Cinderholt | Ashwing, Emberkite |

Walk onto the deck to board and walk off at the far end. Press **T** to rest until landfall or to wait at a quay for the next sailing.

## The world chart

Press **M**. The chart is engraved from the same heightmap as the land, with roads, rivers, lanes and live ship markers.

- Hover a realm to see its number, its epithet, its summary and its chapter of the chronicle.
- Hover the open water for the Sundered Sea.
- Click a settlement for its panel: what it is, who holds it, the faction and your standing with it, its services, its people of note, and live departures.
- **Mark on compass** adds the settlement to the compass. **Teleport (test)** takes you there, for testing.

![The world chart](sundered-accord-chart.jpg)

## Playing

| Action | Keys |
| --- | --- |
| Move, run, walk, jump | WASD, Shift, Ctrl, Space |
| Look and zoom | Click to capture the mouse, then move it; mouse wheel |
| Talk, use, gather, read | E |
| Strike, guard | Left button, right button |
| Answer in conversation | 1 to 9, Space to continue, Esc to leave |
| Chart, journal, character, pack | M, J, C, I |
| Rest or wait | T |
| Save now, menu | F5, Esc |

- **Character:** strength, dexterity, vigour and insight, raised by trainers for learning points and coin up to each trainer's limit.
- **Levels:** each level gives ten learning points.
- **Skills:** blade, guard, hunting, alchemy and smithing come in tiers. Each tier needs an attribute level and a teacher who knows it.
- **Making things:** brew at alchemy tables and forge at anvils, from herbs and ores gathered in each realm.
- **Standing:** twelve factions remember what you chose. Standing moves prices, and the choices themselves shape the epilogue.
- **Fighting:** eight kinds of creature hold their own grounds and come back after a while.

The chronicle runs through a prologue, six realm chapters and the finale at the Moot Stone. Fourteen side tasks run alongside it. Several chapters ask you to choose, and the epilogue reads back what each realm became.

Progress saves itself on arrival and every two minutes. Saves stay in this browser.

## Development

Use Node 24 and run these commands in this folder.

```sh
npm ci
npm test
npm run dev
npm run build
npm run play -- http://127.0.0.1:4173/Tervain/v0.0.1191/
```

- **`npm test`** checks the world without a browser:
  - settlements on land and harbours with deep berths;
  - sea lanes in deep water and sky lanes clear of the ground;
  - every realm reachable by lane and timetables that dock at both ends;
  - every quest's references valid;
  - a scripted run of the whole chronicle and every side task;
  - training, trade, crafting and saves.
- **`npm run play`** drives the built edition in Chrome: the quay, a conversation, the chart's realm hover and town panel, a test teleport, a sky-barge passage with rest until landfall, and a save restored after reload.

| Folder | Contents |
| --- | --- |
| `src/data` | `world.json` (realms, towns, factions, people, lanes, creatures, items, recipes) and `chronicle.json` (the story and every quest) |
| `src/sim` | Terrain, settlement plans, lanes and timetables, the rules, the runner's body and the wildlife. Pure JavaScript, tested in Node |
| `src/view` | Land tiles, water, vegetation, settlements, figures, vessels, sky and camera |
| `src/ui` | HUD, conversation, panels and the chart |

Everything is original to this edition: realms, people, story, rules, geometry, shaders and music. See [credits](public/credits.txt) for three.js and the fonts.
