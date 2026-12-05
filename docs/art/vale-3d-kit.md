# The Vale 3D kit

73 original low-poly models for the planned 3D rework of Tervain (0.3), which is to be built on the BitCraft open-source
code: a cel-shaded game on a hex grid. The kit keeps that look and scale but holds Tervain's own single-player
content: the Vale's trees and forage, a homestead's stations, Rillford and its road, and a glowing grotto under the wells.
Every model is made by code in [`tools/vale-kit/`](../../tools/vale-kit/) and written to
[`assets/models/vale-kit/`](../../assets/models/vale-kit/) with a catalogue, `kit.json`.

![A corner of Rillford laid out from the kit on its hex grid: two cottages, the well, a market stall, a trader's wagon, a campfire, a wheat plot behind a fence, oaks, pines and birches.](vale-3d-kit/scene-rillford.webp)

<sub>Every picture on this page is drawn by the kit's preview with a one-step cel shader and an ink outline, the way the
target client shades its world. The pictures are not from a game build.</sub>

## How the kit is made

- **One mesh per model.** Each file is one node and one mesh, with one primitive per material, positions and normals
  only: no textures, no UVs, no rig. Faces that meet at a sharp angle keep a hard edge; rounded forms (crowns, caps,
  sacks) are smooth, so a one-step cel shader gives them a single clean terminator.
- **One palette.** Every material is named from one shared list (`Vale_Wood`, `Vale_Thatch`, `Vale_LeafOak`,
  `Vale_GlowCyan` and so on). Each carries its lit colour and a darker, cooler shaded colour in its glTF `extras.cel`,
  and `kit.json` lists them all, so an engine maps each name once to its own cel-shaded material and every model follows.
  Materials that give light are emissive; a few surfaces (glowcap tops and stems) are faintly emissive and still shaded.
- **Chunky and low.** Thick trunks, deep roofs, outsized caps and heads of tools, a few hundred to a few thousand
  triangles each: 48,220 for all 73. A test holds each category to a triangle budget.
- **Original and reproducible.** `node tools/vale-kit/build.mjs` writes every file from the code; `--check` writes nothing
  and fails if a file on disk differs, and `tests/tools/valeKit.test.ts` makes the same comparison in CI. Each file is
  valid glTF 2.0 (checked with the Khronos glTF validator: no errors, no warnings).

## Conventions

| | |
| --- | --- |
| Units and axes | Metres, +Y up, the front faces +Z. The origin is on the ground at the centre of the model's footprint. |
| The grid | Pointy-top hexes, a corner toward +Z, outer radius 0.75 m (1.30 m across the flats), elevation step 0.225 m. Tile (q, r) is centred at x = (2q + r) × 0.6495, z = 1.5 r × 0.75. |
| Into the target client | The grid is the small hex tile of the BitCraft open-source code (`HexMetrics.cs`: outer radius 10/3 world units). Its character capsule is 8 units tall, so with a 1.8 m person one unit is 0.225 m: import at a scale of 1 / 0.225 ≈ 4.444 and the kit lands on that grid. |
| Footprints | Each placed model lists its tiles as axial (q, r) offsets in the code's footprint vocabulary: `hitbox` tiles block, `walkable` tiles are stood on, `perimeter` tiles keep space and may overlap another's perimeter. Footprints are mirror-symmetric in x, so an importer that flips x (glTF into Unity) keeps them. Long pieces lie along x, the direction of a row of tiles. |
| Water and air | Models marked `waterline` (floating capdisks, the skiff, the newt, the wellkeeper) have their origin on the water surface and reach below it; `hover` models (glow motes) float above theirs. |
| Tools | Upright, the grip at the origin, the handle along +Y, the working edge toward +Z, so one hand bone carries any of them. |
| Names | Files are `<category>/<id>.glb`; the node and mesh are named `<id>`. In an Unreal import they become `SM_ValeKit_<Id>` (the asset manifest's family `vale-3d-kit`). |

To bring a model into Unity (the BitCraft client's engine), import the GLB with a glTF importer, set the scale to 4.444,
and remap each `Vale_*` material to a stylized-surface material with the lit colour as its base and the shaded colour as
its shaded colour. The client's outline pass draws the ink.

## Single player

The kit is for one player in a world of residents. Where a shared sandbox would hold something for many players, the
kit has Tervain's single-player counterpart:

| In a multiplayer sandbox | In the kit |
| --- | --- |
| A land claim that marks who may build | The [Templar waystone](#village-rillford-the-road-and-the-strand) (`waystone`), the player's home and return point |
| Player markets and trade between players | The resident trader's [market stall](#village-rillford-the-road-and-the-strand) and Joss Merrin's [wagon](#village-rillford-the-road-and-the-strand) |
| Shared crafting stations in a settlement | The player's own homestead [stations](#stations-where-things-are-made-and-kept), beside the village's |
| Banners of player factions | Hegemony standards: a faction of the world, not of players |
| Shared storage | A household chest that keeps what you leave in it |

## The models

### Nature: what grows and lies in the Vale

19 models. Trees and what is left of them, rock and ore, crops and forage: the things a player gathers. Trees block their own tile and keep a ring of perimeter tiles; forage blocks nothing.

![Nature contact sheet](vale-3d-kit/nature.webp)

| Model | What it is for | Blocks | Triangles |
| --- | --- | --- | --: |
| `oak-vale` Vale oak | Felled for logs and planks; the woods around Rillford. | 1 tile | 2,732 |
| `oak-vale-young` Young oak | A regrowing oak, between sapling and felling size. | 1 tile | 1,272 |
| `pine-deepwood` Deepwood pine | The tall conifers of Deepwood; resinous logs. | 1 tile | 510 |
| `pine-deepwood-young` Young pine | A regrowing pine. | 1 tile | 438 |
| `birch-strand` Strand birch | Pale twin-stemmed birches at the woodland edge; light timber and bark. | 1 tile | 1,456 |
| `apple-tree` Orchard apple | Apples to pick; the orchard by Rillford. | 1 tile | 930 |
| `stump-oak` Oak stump | What a felled tree leaves until it regrows. | 1 tile | 226 |
| `log-fallen` Fallen log | Deadfall to split for firewood. | 3 tiles | 216 |
| `bush-bramble` Bramble | Berries to forage. | 1 walkable | 620 |
| `herb-patch` Wild herbs | Herbs for cooking and poultices. | 1 walkable | 588 |
| `mushroom-cluster` Mushrooms | Forage for trail stew. | 1 walkable | 600 |
| `reed-clump` Reeds | Reeds and rushes along the channels; thatch and baskets. | 1 walkable | 252 |
| `boulder-granite` Granite boulder | Broken for stone. | 3 tiles | 200 |
| `rock-cluster` Loose rocks | A few stones to pick up. | 1 walkable | 60 |
| `quarry-outcrop` Quarry face | Worked sandstone for building blocks; the quarry above the ford. | 7 tiles | 712 |
| `ore-copper` Copper seam | Copper ore. | 1 tile | 340 |
| `ore-iron` Iron seam | Iron ore. | 1 tile | 300 |
| `driftwood` Driftwood | Salvage on the Grey Strand. | 1 walkable | 108 |
| `crop-wheat` Wheat plot | One tile of ripe wheat for the mill. | 1 walkable | 1,272 |

### Stations: where things are made and kept

13 models. The fire, the benches and the workshops of a homestead, and what is kept in them. In a single-player Vale these are the player’s own stations and the village’s; none is shared with other players.

![Stations contact sheet](vale-3d-kit/stations.webp)

| Model | What it is for | Blocks | Triangles |
| --- | --- | --- | --: |
| `campfire` Campfire | Cooking, warmth and a place to rest; a trail stew hangs over it. | 1 tile | 996 |
| `workbench` Workbench | Carpentry: planks, handles, furniture. | 3 tiles | 380 |
| `forge` Forge | Smelting and smithing, with bellows and a quench tub. | 7 tiles | 540 |
| `anvil` Anvil | Smithing; stands beside the forge. | 1 tile | 180 |
| `loom` Loom | Weaving cloth; the Weaver’s House. | 3 tiles | 544 |
| `tanning-rack` Tanning rack | Hides from the hunt cured into leather. | 3 tiles | 348 |
| `quern` Hand quern | Grinding grain to flour at home when the mill is not yours. | 1 tile | 372 |
| `kiln` Kiln | Firing clay into pots and bricks. | 7 tiles | 568 |
| `chest` Chest | Storage that keeps what you leave in it. | 1 tile | 260 |
| `barrel` Barrel | Storage for water, ale or salt fish. | 1 tile | 400 |
| `crate` Supply crate | Loose storage and cargo to carry. | 1 tile | 248 |
| `grain-sacks` Grain sacks | Grain for the mill, flour from it. | 1 walkable | 300 |
| `woodpile` Woodpile | Split firewood under a shingle cap, with the splitting block. | 3 tiles | 692 |

### Village: Rillford, the road and the strand

21 models. Houses, the mill, the well, the Dry Bell, the sluice and the ford’s bridge, the marks of the Hegemony and the Templars, the trader’s wagon, and one-tile paving the player can lay.

![Village contact sheet](vale-3d-kit/village.webp)

| Model | What it is for | Blocks | Triangles |
| --- | --- | --- | --: |
| `cottage-rillford` Rillford cottage | A home of the Vale: oak frame, daub, thatch, a stone footing and chimney. | 13 tiles | 1,520 |
| `watermill` Watermill | The mill on the race: grain ground for the village, the wheel turned by the allocated stream. | 27 tiles | 1,856 |
| `well-accord` Accord well | Shared water under the Accord of the Wells. | 1 tile | 780 |
| `bell-frame-dry` The Dry Bell | The drought bell in its frame; rung when the water fails. | 3 tiles | 800 |
| `sluice-gate` Sluice gate | Divides the stream between mill and quarry. | 3 tiles | 788 |
| `footbridge` Ford footbridge | A timber footbridge three tiles long. | 3 walkable | 848 |
| `fence-section` Rail fence | One tile of split-rail fence, post to post. | 1 tile | 130 |
| `fence-gate` Field gate | A planked gate between two posts, one tile wide. | 1 walkable | 220 |
| `signpost` Fingerpost | Three arms for the roads out of a crossing. | 1 tile | 282 |
| `lantern-post` Lantern post | Marks doors and stairs; lit at dusk. | 1 tile | 208 |
| `noticeboard` Noticeboard | Work and news, where the player finds tasks. | 1 tile | 212 |
| `bench-log` Log bench | A seat by a door or a fire. | 1 tile | 100 |
| `market-stall` Market stall | A resident trader’s counter: buy and sell in place of a player market. | 3 tiles | 840 |
| `merchant-wagon` Trader’s wagon | Joss Merrin’s covered wagon, where salvage earns the first coin. | 3 tiles | 1,852 |
| `tent-caravan` Caravan tent | The caravan camp above Rillford. | 7 tiles | 252 |
| `hegemony-standard` Hegemony standard | Plum cloth and the gold sword-and-wings: civic buildings and checkpoints. | 1 tile | 406 |
| `waystone` Templar waystone | A standing stone of the order; in a single-player Vale, the home and return point that stands in for a land claim. | 1 tile | 416 |
| `boat-wreck` Wreck on the Grey Strand | The shattered boat the wanderer wakes beside; salvage. | 7 tiles | 1,748 |
| `paving-cobble` Cobble paving | One tile of laid cobbles. | 1 walkable | 596 |
| `paving-planks` Plank paving | One tile of boardwalk. | 1 walkable | 96 |
| `paving-gravel` Gravel paving | One tile of rolled gravel. | 1 walkable | 544 |

### Grotto: the wellspring under the wells

11 models. Drawn here at night: in the grotto the light comes from the caps themselves. See [the grotto](#the-grotto) for where the set comes from.

![Grotto contact sheet](vale-3d-kit/grotto.webp)

| Model | What it is for | Blocks | Triangles |
| --- | --- | --- | --: |
| `glowcap-giant` Giant glowcap | The grotto’s great lamp: a cap the width of a cart, lit from beneath. | 1 tile | 1,912 |
| `glowcap-cluster` Glowcaps | A clump of glowing caps to light a bank or a ledge. | 1 tile | 2,376 |
| `glowcap-violet` Violet glowcap | A tall bell-capped glowcap in violet. | 1 tile | 1,348 |
| `ambercap-cluster` Ambercaps | Flat amber caps, the grotto’s warm light; forage for the brave. | 1 tile | 1,852 |
| `lilycap-pads` Floating capdisks | Caps that float on still water, gills up and glowing; they sit at the water line. | 1 walkable | 1,120 |
| `cave-rock-mossy` Mossy cave rock | Wet cave rock under moss and glowing specks; walls and banks of the grotto. | 7 tiles | 1,424 |
| `skiff-lantern` Lantern skiff | A punt with a lantern on a crook, for the underground water; it floats with its keel below the surface. | 3 walkable | 840 |
| `grove-spirit` Grove spirit | A small spirit of the living land that rides with the wanderer and lights the way. | 1 walkable | 396 |
| `glowfin-newt` Glowfin newt | A cave newt that swims under the boat; place it below the water line. | 1 tile | 832 |
| `glow-motes` Glow motes | Spores of light drifting in the air of the grotto; they float, so the footprint holds nothing. | 1 walkable | 440 |
| `wellkeeper` The wellkeeper | Something down there: the great swimmer of the wellspring, surfacing. | 7 tiles | 1,364 |

### Tools: what the wanderer holds

9 models. Held items, upright, with the grip at the origin.

![Tools contact sheet](vale-3d-kit/tools.webp)

| Model | What it is for | Blocks | Triangles |
| --- | --- | --- | --: |
| `axe` Felling axe | Fells trees and splits logs. | held | 92 |
| `pickaxe` Pickaxe | Breaks rock and ore. | held | 156 |
| `hammer` Hammer | Building and smithing. | held | 104 |
| `sickle` Sickle | Reaps grain, reeds and herbs. | held | 120 |
| `knife` Hunting knife | Skins game and cuts cord. | held | 52 |
| `sword` Arming sword | The wanderer’s blade. | held | 116 |
| `bow` Hunting bow | Held at the grip; the limbs bend toward +Z. | held | 276 |
| `spade` Spade | Digs clay and tills plots. | held | 108 |
| `torch` Torch | Light in caves and at night. | held | 138 |

## The grotto

![The wellspring grotto at night: a channel of dark water between banks of cave rock, giant glowcaps and floating capdisks lighting it, a lantern skiff with two grove spirits aboard, and the round wellkeeper surfacing ahead with its amber eye and violet spines.](vale-3d-kit/scene-grotto.webp)

The grotto set takes its subject and mood from "Look, something's down there", a real-time gaussian-splat scene made
with three.js by shanef3d and shared by the three.js account on 4 December 2026
([post](https://x.com/threejs/status/2128987240076615798)). That scene is a dark channel lit by glowing caps, a small
boat with a lantern and two spirits, a glowing swimmer below and something large surfacing. The kit keeps that subject and
draws it its own way: chunky cel-shaded models with outlines, the glow in emissive materials, no splats, no pixel
treatment. No frame, model or asset of that scene is used.

In Tervain it is proposed as the wellspring grotto: the water under Rillford that feeds the Accord's wells, with the
wellkeeper as what lives there. That is working design material, not settled canon (see the
[document authority](../README.md#document-authority) rules).

## Provenance and licence

The models are project-original, made by code in this repository, under the same terms as the project's other generated
models; the asset manifest lists them as the family `vale-3d-kit` (plan: keep).

The grid, the footprint vocabulary and the shading model were read from the Apache-2.0 source code of the BitCraft
open-source repository: `HexMetrics.cs` and `coordinates/consts.rs` for the tile, `static_data.rs` for the footprint
types, the open stand-in for its stylized surface shader for the lit and shaded colours, and the character capsule's
height for the scale. No BitCraft model, texture, material, prefab, static data or name was copied, converted or traced:
those are under the BitCraft Community License, which does not allow their use in another game. BitCraft is a trademark
of Clockwork Labs; it is named here only to say which code the 3D rework builds on, and this kit is not affiliated with
or endorsed by them.

## Rebuilding and previewing

```bash
node tools/vale-kit/build.mjs
```

```bash
node tools/vale-kit/build.mjs --check
```

```bash
CHROME=/path/to/chrome node tools/vale-kit/preview.mjs
```

The preview draws the contact sheets and the two scenes on this page into `docs/art/vale-3d-kit/` with the browser's
software renderer. `--only grotto` limits it to one category, `--scene-only scene-grotto` to one scene.
