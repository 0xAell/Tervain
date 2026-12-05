# The Vale 3D kit

97 original low-poly models for Tervain's 3D rework (0.3), which builds on the BitCraft open-source code, a cel-shaded
game on a hex grid. The kit keeps that look and scale but holds Tervain's own single-player content: the Vale's trees
and forage, a homestead's stations, Rillford and its road, a glowing grotto under the wells, and the people of the Vale,
rigged and animated: the wanderer, the residents, the hostiles of the road and a beast of the wild country. Every model
is made by code in [`tools/vale-kit/`](../../tools/vale-kit/) and written to
[`assets/models/vale-kit/`](../../assets/models/vale-kit/) with a catalogue, `kit.json`.

![A corner of Rillford laid out from the kit on its hex grid: two cottages, the well, a market stall, a trader's wagon, a campfire, a wheat plot behind a fence, oaks, pines and birches.](vale-3d-kit/scene-rillford.webp)

<sub>Every picture on this page is drawn by the kit's preview with a one-step cel shader and an ink outline, the way the
target client shades its world. The pictures are not from a game build.</sub>

## How the kit is made

- **One mesh per model.** Each file is one mesh, with one primitive per material, positions and normals only: no
  textures, no UVs. Faces that meet at a sharp angle keep a hard edge; rounded forms (crowns, caps, sacks, cloth) are
  smooth, so a one-step cel shader gives them a single clean terminator. People and creatures are the same kind of mesh
  skinned to a skeleton, with their animation clips in the file ([people and creatures](#people-and-creatures)).
- **One palette.** Every material is named from one shared list (`Vale_Wood`, `Vale_Thatch`, `Vale_LeafOak`,
  `Vale_GlowCyan` and so on). Each carries its lit colour and a darker, cooler shaded colour in its glTF `extras.cel`,
  and `kit.json` lists them all, so an engine maps each name once to its own cel-shaded material and every model follows.
  Materials that give light are emissive; a few surfaces (glowcap tops and stems) are faintly emissive and still shaded.
- **Chunky and low.** Thick trunks, deep roofs, outsized caps and heads of tools, big heads and mitten hands, a few
  hundred to a few thousand triangles each: 109,764 for all 97. A test holds each category to a triangle budget.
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
| People and creatures | Standing on the origin, facing +Z, in a T-pose with every joint unturned. They take no tiles: `kit.json` gives each its rig, clips, sockets and a capsule to move instead of a footprint. See [people and creatures](#people-and-creatures). |
| Names | Files are `<category>/<id>.glb`; the node and mesh are named `<id>`. In an Unreal import they become `SM_ValeKit_<Id>` (the asset manifest's family `vale-3d-kit`), and the people and creatures skeletal meshes `SK_ValeKit_<Id>` (the families `vale-3d-kit-wanderer` and `vale-3d-kit-people`). |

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
| Other players met on the road | Residents with names, work and a place in the Vale ([residents](#residents-the-people-of-the-vale)) |
| Player bandits and raids | Toll-jumpers, a cut-road archer, a shield deserter and a beast of the wild ([enemies](#enemies-the-hostiles-of-the-road-and-the-thornback)) |
| A customised avatar for each player | One player character, [the wanderer](#characters-the-wanderer) |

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

### Tools: what people hold

11 models. Held items, upright, with the grip at the origin; a person holds one in a hand socket.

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
| `cudgel` Cudgel | A toll-jumper’s club. | held | 272 |
| `shield` Round shield | Held at the grip in the left hand, strapped along the forearm; the face toward +X, so it faces out. | held | 380 |

### Characters: the wanderer

2 models. The player character, drawn twice: on the road with cloak and satchel, and at work without them.

![The wanderer in a sea-blue cloak with a satchel, and the wanderer at work in a teal tunic holding the kit's axe.](vale-3d-kit/characters.webp)

| Model | Who | Triangles |
| --- | --- | --: |
| `wanderer` The wanderer | The player character: reed-dyed tunic, sea-blue cloak, a satchel for salvage. Tools go in the hand sockets. | 2,888 |
| `wanderer-unburdened` The wanderer, at work | The same wanderer without cloak or satchel, for work and close views. | 2,656 |

### Residents: the people of the Vale

15 models. Rillford, the road and the coast. Each look follows the resident's colours in
[`data/game/residents.json`](../../data/game/residents.json) and the cut of the game's outfits, restyled for the kit.

![Fifteen residents standing in their idle: a caravan master in a hat and long coat, the reeve in green, a Templar sister in a blue robe, a quarry foreman, a stoneworker, a steward with a ledger, a hooded recorder, a shrine warden in a tabard, a mill hand, a quarry hand with a pack, a baker in an apron, a hunter in a cloak, a fisher, a woman by the fire and a lighthouse keeper.](vale-3d-kit/npcs.webp)

| Model | Who | Triangles |
| --- | --- | --: |
| `joss-merrin` Joss Merrin | Caravan master: trades salvage for the first coin, from his wagon above the ford. | 2,780 |
| `mara-venn` Mara Venn | Reeve of Rillford, of the Hearth League: green wool and an ochre shawl. | 2,484 |
| `edda-sorn` Sister Edda Sorn | Waterkeeper of the spring, a Templar: the order’s blue robe, a cream scapular, a cowl. | 2,472 |
| `darin-kest` Darin Kest | Quarry foreman on a Marcher contract: rust leather, a fur collar, an iron kettle hat. | 2,832 |
| `ila-rusk` Ila Rusk | Seasonal stoneworker from Rimeward, who keeps the walls and wells: a satchel of tools, a red scarf. | 2,932 |
| `oren-halvek` Oren Halvek | Steward of the Marcher estate: a navy coat, a goatee, the estate’s ledger. | 2,404 |
| `sel-anrit` Sel Anrit | Recorder for the Ash Witness: an ash-grey hood over a charcoal robe, a rope belt. | 2,416 |
| `tolan-harrow` Tolan Harrow | Shrine warden of the Templars: a padded coat under the order’s blue tabard with its pale gold trim. | 3,208 |
| `bess-corran` Bess Corran | Mill hand at Rillford: a kerchief, a linen apron, flour on everything. | 2,664 |
| `pell-dunmore` Pell Dunmore | Quarry hand: a vest, a pack with a bedroll, a rust headband. | 3,276 |
| `hesper-lowe` Hesper Lowe | Baker at Rillford: an ochre dress under a bibbed apron. | 2,660 |
| `rowan-vale` Rowan Vale | Hunter and provisioner on the Rillford road: a green jerkin under a hunter’s cloak. | 2,880 |
| `coast-fisher` Fisher | Mends nets on the shore: a vest, a pack, a grey beard. | 3,004 |
| `coast-fireside` At the fire | Sits by the caravan fire and talks: a long dress and a shawl. | 2,312 |
| `coast-keeper` Lighthouse keeper | Keeps the light on the point: a long charcoal coat, a pale fur collar, a hat. | 2,772 |

### Enemies: the hostiles of the road and the Thornback

5 models, one for each kind of hostile in the game's data ([`data/game/enemies.json`](../../data/game/enemies.json)) and
both of its toll-jumpers: the bandits who hold the ford, an archer, a deserter, and a beast of the wild country on a
four-legged rig of its own. Each `use` gives the game's numbers for it.

![A masked toll-jumper with a sword, a toll-jumper bruiser with a cudgel, a hooded cut-road archer with a bow, a shield deserter in an iron kettle hat with a sword and a round shield, and the Thornback: a heavy boar-like beast with a ridge of bone thorns, tusks and amber eyes.](vale-3d-kit/enemies.webp)

| Model | Who | Triangles |
| --- | --- | --: |
| `toll-jumper` Toll-jumper | A bandit at the ford: hood up, face masked, a sword in hand. Enemy: hp 55, reach 1.9 m. | 2,952 |
| `toll-jumper-bruiser` Toll-jumper bruiser | The heavier of the ford’s bandits: fur collar, pauldrons, a cudgel. Enemy: hp 55, reach 1.9 m. | 2,760 |
| `cut-road-archer` Cut-road archer | Shoots from cover along the road: a hood, a quiver, the kit’s bow. Enemy: hp 46, reach 14 m. | 2,764 |
| `shield-deserter` Shield deserter | Walked away from a levy and kept its kit: an iron kettle hat, a padded coat under a faded tabard, the kit’s sword and shield. Enemy: hp 88, reach 2.3 m. | 3,444 |
| `thornback` Thornback | A heavy beast of the wild country: a ridge of bone down its back, tusks, eyes like coals. It charges. Enemy: hp 110, reach 2.9 m. | 2,332 |

## People and creatures

![A camp on the Rillford road: two residents sit on a log bench by the campfire and a Templar sister on another, the wanderer stands with them, Joss Merrin talks by the fire, a quarry hand swings an axe at the woodpile, a toll-jumper and an archer watch from under an oak, a shield deserter stands by the brambles, and the Thornback comes out of the pines.](vale-3d-kit/scene-camp.webp)

Every person shares one humanoid rig and one set of clips, fitted to their own height, build and girth; the Thornback
has a four-legged rig and clips of its own. All of it is made by code: the skeleton and the skin weights in
[`rig.mjs`](../../tools/vale-kit/rig.mjs), the clips in [`motion.mjs`](../../tools/vale-kit/motion.mjs).

- **The humanoid rig.** 18 joints: Unity's humanoid bone names (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, and
  `UpperArm`, `LowerArm`, `Hand`, `UpperLeg`, `LowerLeg`, `Foot` on each side) under a `Root` at the feet. An avatar
  built from the skeleton, by Unity's avatar builder or an importer's humanoid option, maps them without a table. The
  bind pose is a T-pose, palms down, with every joint unturned, so each joint's frame is the model's.
- **The Thornback's rig.** 21 joints: `Root`, `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Jaw`, `Tail`, `TailTip`,
  and an upper leg, a lower leg and a foot for each of `FrontLeft`, `FrontRight`, `BackLeft` and `BackRight`.
- **The skin.** Up to four joints a vertex, the weights stored as bytes that sum to exactly 255. Sleeves and legs bend
  over a short blend at each joint; cloth below the waist follows the thighs more the lower it hangs.
- **Sockets.** `Socket_LeftHand` and `Socket_RightHand` are empty nodes in the fists. A kit tool parented to one with no
  offset sits in the hand as it is held: the handle out of the thumb side, the edge toward the fingertips.
- **Clips.** They play in place. For a walk or a run `kit.json` gives the `stride`, how far one cycle carries the body,
  so a game moves it at stride ÷ seconds; for the seated clip it gives the `seat`, the height of the seat it fits, with
  the seat under the origin. Every clip keeps the lowest point of the skinned mesh on the ground, a run's strides apart,
  and a test checks that by skinning every key.
- **Capsules.** Each entry gives the capsule an engine moves: a radius and a height, standing on the origin, with the
  radius of the game's data where it has one (the shield deserter's 0.53 m); the Thornback's lies along its body
  (`axis: "z"`, centred on `centre`).

| Clip | People | The Thornback |
| --- | --- | --- |
| `Idle` | Standing, breathing, looking about; a held tool hangs forward and down. Loops, 2.4 s. | Heavy breathing, the head and tail swinging. Loops, 3 s. |
| `Walk` | Loops, 1 s, a stride of about 1.2 m. | Four beats, loops, 1.2 s, a stride of 0.6 m. |
| `Run` | Loops, 0.64 s, a stride of about 1.7 m, off the ground between steps. | A heavy trot, loops, 0.6 s, a stride of 1.4 m. |
| `Swing` | One overhead stroke with the right hand: it serves an axe, a pick, a hammer or a blade. 1.1 s. | |
| `Attack` | | Head down, gather, a lunge with the tusks swept up. 1.2 s. |
| `Talk` | Gestures with the right hand. Loops, 2.4 s. | |
| `Sit` | On a seat about 0.43 m high, as the kit's log bench; `seat` gives each person's own. Loops, 3 s. | |
| `Hit` | A flinch. 0.5 s. | A flinch. 0.5 s. |
| `Down` | Knees go, then a fall onto the back; a held tool comes to lie flat. 1.4 s. | The forelegs go, then the hind legs; it rolls onto its side. 1.6 s. |

![The wanderer through the clips: standing, walking, running, talking, five moments of an overhead axe stroke, seated on the log bench, flinching, and three moments of a fall.](vale-3d-kit/motion.webp)

![The Thornback through its clips: standing, four moments of its walk, three of its trot, the gather and the lunge of its attack, a flinch, and four moments of its fall.](vale-3d-kit/motion-beast.webp)

To bring a person into Unity, import the GLB as above (scale 4.444), build a humanoid avatar from its skeleton, and use
the clips it carries; the loop flags and lengths are in each clip's `extras` and in `kit.json`. A tool goes under a
socket with no offset of its own, at the same scale.

In Tervain 0.3, a slot in [`v0.3/models.json`](../../v0.3/models.json) takes a model file as its `source`, with a height
and, for a character, the clip name for each of the game's actions: `idle`, `walk`, `run` and `down` take `Idle`, `Walk`,
`Run` and `Down`, and `strike` and `work` take `Swing` (`Attack` for the Thornback). The 0.3 cast also has a dodge roll
and a guard's brace, which the kit's clips do not have yet.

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
models; the asset manifest lists them as the families `vale-3d-kit`, `vale-3d-kit-wanderer` and `vale-3d-kit-people`
(plan: keep). The people's skeleton, skin and clips are made by the same code: no motion capture and no clip or
skeleton from elsewhere.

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

The preview draws the contact sheets, the clip sheets and the three scenes on this page into `docs/art/vale-3d-kit/`
with the browser's software renderer. `--only grotto` limits it to one category (`motion` and `motion-beast` are the clip
sheets), `--scene-only scene-camp` to one scene. People are drawn in their idle; `--clip Walk --t 0.3` draws them at
another moment, `--turn 120` from another side and `--focus head` close up.
