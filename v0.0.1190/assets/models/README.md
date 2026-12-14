# Tervain 0.3 — BitCraft-Style Single-Player 3D Model Pack

37 original, stylized low-poly 3D models (24 Overworld models + 12 Bioluminescent Under-Spring Grotto models + 1 assembled `LargeHexTile` Hero Diorama) authored specifically for **Tervain 0.3**'s 3D BitCraft-fork rework. Every asset is built from scratch in Blender 5.3 with clean Tervain IP (zero BitCraft proprietary assets redistributed) and engineered to drop straight into a Unity 2022.3 URP BitCraft fork (`.fbx`) as well as glTF 2.0 pipelines (`.glb`).

## Visual Catalog

The [animated cast gallery](CAST.md) also includes 18 rigged heroes, residents and enemies painted with the same Vale pigments.

### Bioluminescent Under-Spring Grotto Diorama (`1× LargeHexTile`)
![Bioluminescent Under-Spring Grotto Diorama](previews/05-grotto-hero-diorama.webp)

### Bioluminescent Under-Spring Grotto Pack (12 Standalone Assets)
![Bioluminescent Under-Spring Grotto Pack](previews/04-bioluminescent-grotto.webp)

### Buildings & Single-Player Landmarks
![Buildings & Landmarks](previews/01-buildings.webp)

### Interactive Camp, Craft & Quest Stations · Exploration Props & Ruins
![Stations, Props & Ruins](previews/02-stations-and-props.webp)

### Stylized Flora, Hex Calibration Tile & Characters
![Flora, Hex Tile & Characters](previews/03-nature-and-characters.webp)

---

## BitCraft Technical Alignment

Measured directly against `clockworklabs/BitCraftPublic` (`BitCraftServer/packages/game/src/game/coordinates/consts.rs`, `Packages/manifest.json`, and `Assets/_Project/StaticAssets/Shaders/VertexColorStylized.shader`):

- **Hex Grid Scale (Meters):**
  - `LargeHexTile` outer radius: `10.0 m` (flat-to-flat `17.32 m`)
  - `SmallHexTile` outer radius: `3.3333 m` (apothem `2.8868 m`, flat-to-flat `5.7735 m`)
  - `ELEVATION_STEP`: `1.0 m`
  - Every `1-hex` prop/station fits comfortably inside a single `SmallHexTile`, while `3-hex` and `7-hex` buildings include a **`-0.35 m` sub-grade stone foundation skirt** so structures never float across terraced hex elevation steps.
  - `tervain_hex_plinth_garden` matches a `SmallHexTile` footprint directly and doubles as an in-editor scale calibration tile.
- **Shaders & Vertex Colors:**
  - Every mesh uses [the Vale palette](../../art/vale.json). The exporter bakes the warmer crown and cooler lower surfaces into the `Color` vertex channel (`sRGB` on FBX, `COLOR_0` on GLB). Directional light comes from the scene, so an actor or prop can turn naturally.
  - Every mesh also carries clean Principled PBR material slots (including emissive lantern, ember, and Accord rune channels) and non-overlapping box-projected `UVMap` (`TEXCOORD_0`) for **`Universal Render Pipeline/Lit`**, `bitcraft_Material_01`, Three.js, or Unreal.
- **Unity & Universal Formats:**
  - `fbx/<category>/<name>.fbx`: Native Unity 2022.3.62f2 FBX (`com.unity.formats.fbx`), Y-up, `-Z` forward, baked `1.0` meter scale, sRGB vertex colors.
  - `glb/<category>/<name>.glb`: Universal glTF 2.0 binary, Y-up, meters, `POSITION` + `NORMAL` + `TEXCOORD_0` + `COLOR_0`.

---

## Complete Inventory (37 Models · 67,174 Tris Total · 6.55 MB GLB · 3.06 MB FBX)

### Overworld & Settlement Pack (24 Models · 28,788 Tris)

| Category | Model ID | Footprint | Tris | Dimensions (W × D × H) | Single-Player RPG Role |
| --- | --- | --- | ---: | --- | --- |
| `buildings` | `tervain_cottage_rillford` | `7-hex` | 2,988 | 7.2 × 6.4 × 6.8 m | Rillford timber-framed village cottage with masonry skirt, hearth chimney, and porch lantern |
| `buildings` | `tervain_watermill` | `7-hex` | 2,740 | 7.2 × 7.6 × 7.2 m | Rillford communal grain mill with 12-spoked overshot waterwheel, sluice launder, and attic hoist |
| `buildings` | `tervain_spring_shrine` | `3-hex` | 1,464 | 5.8 × 6.0 × 6.8 m | Hexagonal Templar spring sanctuary with glowing catchment basin and tiered slate pagoda roof |
| `buildings` | `tervain_hegemony_watchtower` | `3-hex` | 1,636 | 5.0 × 5.0 × 10.9 m | Marcher/Hegemony road checkpoint watchtower with timber hoarding, brazier, and plum-and-gold banner |
| `buildings` | `tervain_waystation_pavilion` | `3-hex` | 2,372 | 6.2 × 4.5 × 5.0 m | Roadside trader waystation (Joss Merrin's post) with counter, strongbox, awning, and cargo |
| `buildings` | `tervain_bell_belfry` | `1-hex` | 1,312 | 3.4 × 3.8 × 7.5 m | Rillford Dry Bell belfry with braced oak frame, shingled spire, cast-bronze bell, and ringing wheel |
| `stations` | `tervain_campfire_hearth` | `1-hex` | 808 | 2.6 × 2.8 × 1.7 m | Solo rest & cooking campfire with faceted stone ring, ember core, cauldron tripod, and log bench |
| `stations` | `tervain_field_anvil_forge` | `1-hex` | 980 | 3.3 × 1.4 × 3.3 m | Blacksmith hearth forge with stone hood, glowing coals, bellows, horned anvil, and quench barrel |
| `stations` | `tervain_apothecary_bench` | `1-hex` | 1,856 | 2.4 × 1.1 × 2.0 m | Templar herbalism & remedies table with mortar, glowing potion flasks, dried herbs, and ledger |
| `stations` | `tervain_sluice_gate` | `1-hex` | 832 | 3.6 × 2.2 × 3.5 m | Interactive Bellwether Vale water-allocation sluice weir with stone piers and winch handwheel |
| `stations` | `tervain_quarry_crane` | `1-hex` | 440 | 3.9 × 2.5 × 4.9 m | Rillford quarry A-frame timber jib crane suspending a hewn granite block on iron tongs |
| `props` | `tervain_shattered_skiff` | `3-hex` | 724 | 5.3 × 2.9 × 2.4 m | Grey Strand arrival shipwreck with lofted curved wooden hull, broken ribs, mast, sail, and cask |
| `props` | `tervain_road_fingerpost` | `1-hex` | 548 | 1.7 × 1.5 × 3.3 m | Trail junction timber fingerpost in a stone cairn with directional blades and hanging guide lantern |
| `props` | `tervain_witness_stone` | `1-hex` | 452 | 1.9 × 2.1 × 3.4 m | Accord of the Wells ancient hexagonal standing monolith with glowing cyan rune collar |
| `props` | `tervain_ruined_archway` | `3-hex` | 652 | 5.4 × 2.4 × 5.5 m | Overgrown Templar roadside broken stone archway with beveled voussoirs and fallen rubble |
| `props` | `tervain_timber_footbridge` | `3-hex` | 1,524 | 7.0 × 2.5 × 2.7 m | Hex-span arched oak river footbridge with chamfered planks, handrails, and dry-stone abutments |
| `nature` | `tervain_silver_fir` | `1-hex` | 408 | 4.2 × 4.2 × 7.6 m | Tall Deepwood stylized conifer with flared roots and six scalloped needle whorls |
| `nature` | `tervain_coastal_birch` | `1-hex` | 784 | 4.1 × 3.3 × 6.8 m | Deepwood silver-birch with banded pale bark, forked limbs, and billowing golden-green canopy puffs |
| `nature` | `tervain_ancient_oak` | `3-hex` | 1,064 | 7.6 × 6.3 × 8.2 m | Broad Alder Basin landmark oak with gnarled roots, mossy boulder, and multi-tone cloud canopy |
| `nature` | `tervain_schist_outcrop` | `1-hex` | 364 | 4.4 × 3.4 × 2.8 m | Faceted coastal schist rock cluster with slanted bedding ledges, quartz veins, and moss caps |
| `nature` | `tervain_hex_plinth_garden` | `1-hex` | 1,764 | 5.5 × 6.3 × 1.4 m | Exact `SmallHexTile` terraced stone-curb herb garden with rain barrel, trough, ferns, and mushrooms |
| `characters` | `tervain_wanderer_hero` | `character` | 1,316 | 1.4 × 0.7 × 1.9 m | 1.88 m BitCraft-proportioned Tervain Wanderer hero in A-pose with hooded cloak, pack, and scabbard |
| `characters` | `tervain_thornback_boar` | `creature` | 724 | 0.8 × 2.1 × 1.2 m | Hostile Thornback wild boar with curved ivory tusks and seven jagged dorsal spine-thorns |
| `characters` | `tervain_barrow_sentinel` | `creature` | 1,168 | 1.6 × 0.7 × 2.3 m | 2.33 m Barrow Knight sentinel with crested greathelm, cyan visor, kite shield, and runed broadsword |

### Bioluminescent Under-Spring Grotto Pack (12 Standalone Models + 1 Hero Diorama · 38,386 Tris)

Subterranean nocturnal biome inspired by bioluminescent fungal grotto aesthetics translated into BitCraft's crisp faceted low-poly silhouette language, hex scale, and baked vertex-color + emissive-bloom workflow:

| Category | Model ID | Footprint | Tris | Dimensions (W × D × H) | Single-Player RPG Role |
| --- | --- | --- | ---: | --- | --- |
| `grotto` | `tervain_giant_cyan_mushroom` | `1× SmallHexTile` | 2,544 | 5.5 × 4.4 × 7.2 m | Towering curved cyan umbrella mushroom with 24 sculpted glowing radial underside gills |
| `grotto` | `tervain_amethyst_spireshroom` | `1× SmallHexTile` | 1,996 | 3.2 × 2.4 × 5.5 m | Cluster of slender twilight-violet bell mushrooms with luminous lavender radial gills |
| `grotto` | `tervain_amber_honeycaps` | `1× SmallHexTile` | 2,584 | 3.7 × 2.9 × 4.2 m | Four-tier warm ochre and honey-gold glowing mushroom grove balancing cool cavern palettes |
| `grotto` | `tervain_grotto_lantern_skiff` | `1× SmallHexTile` | 1,254 | 3.8 × 1.4 × 1.7 m | Curved wooden subterranean exploration skiff with crooked bow post and glowing blossom lantern |
| `grotto` | `tervain_wellspring_axolotl` | `1× SmallHexTile` | 1,724 | 4.5 × 3.4 × 1.3 m | Friendly glowing cerulean-and-amethyst axolotl guardian with amber lantern eyes and 6 branching gill fronds |
| `grotto` | `tervain_spring_spirit_pair` | `sub-hex companion` | 1,140 | 1.8 × 0.8 × 1.1 m | Twin luminous alabaster-white spring spirit companions (seated curious and standing waving) |
| `grotto` | `tervain_grotto_arch_cliff` | `2× SmallHexTile` | 2,632 | 7.9 × 4.0 × 6.0 m | Monumental faceted blue-slate cavern cliff archway with teal moss, hanging tendrils, and shelf-fungi |
| `grotto` | `tervain_grotto_fern_cluster` | `1× SmallHexTile` | 1,820 | 3.5 × 2.7 × 1.3 m | Layered wet slate shoreline boulders with teal cavern moss pillows, arched ferns, and baby mushrooms |
| `grotto` | `tervain_spore_lantern_shrine` | `1× SmallHexTile` | 1,826 | 4.1 × 4.3 × 3.5 m | Under-Spring single-player rest wayshrine with hexagonal ripple pool, carved rune arch, and blossom lantern |
| `grotto` | `tervain_weeping_tendril_pillar` | `1× SmallHexTile` | 3,154 | 3.1 × 3.0 × 6.4 m | Sculpted cavern rock column with spiraling glowing shelf mushrooms and weeping dewdrop vine tendrils |
| `grotto` | `tervain_grotto_dock_pier` | `1× SmallHexTile` | 2,432 | 3.3 × 4.6 × 3.0 m | Subterranean skiff landing pier on mossy oak pilings with crooked lantern post and mushroom basket |
| `grotto` | `tervain_hex_grotto_pool` | `1× SmallHexTile` | 2,114 | 6.3 × 6.7 × 2.8 m | Exact `SmallHexTile` (`R=3.33m`) mirror-dark subterranean pool calibration tile with glowing concentric ripples |
| `grotto` | `tervain_grotto_diorama` | `1× LargeHexTile` | 13,166 | 21.4 × 20.0 × 12.5 m | Assembled `LargeHexTile` (`R=10.0m`) grotto showcase combining giant mushrooms, skiff, twin spirits, axolotl, and mirror pool |

Machine-readable hashes, bounds, and counts live in [`manifest.json`](manifest.json).

---

## Unity Quick-Import (BitCraft Fork)

1. Copy `v0.0.1190/assets/models/fbx/` into your Unity project (e.g., `Assets/_Project/Tervain/Models/`).
2. In the Model Importer (`Model` tab), leave **Scale Factor = `1`** and **Convert Units = On** (models are already Y-up meters).
3. On the `Materials` tab, assign `BitCraft/VertexColorStylized` (for pure vertex-color cel-wrapped rendering) or remap individual `M_Tervain_*` material slots to URP Lit / `bitcraft_Material_01` materials (with URP Bloom enabled on emissive accents such as `M_Tervain_glow_*`, `M_Tervain_shroom_gill_*`, `M_Tervain_lantern_blossom`, `M_Tervain_axolotl_gill`, `M_Tervain_axolotl_eye`, `M_Tervain_spirit_ivory`, `M_Tervain_ripple_*`, and `M_Tervain_spore_*`).

## Rebuilding Locally

All 37 `.glb` and `.fbx` models, `manifest.json`, and preview sheets are generated deterministically from `v0.0.1190/tools/`:

```bash
blender --background --python v0.0.1190/tools/generate_models.py -- --all
python3 v0.0.1190/tools/make_contact_sheets.py
```

## Provenance & IP Boundary

- **100% original Tervain assets (`LicenseRef-Tervain-Original`):** Every mesh, material palette, and generator script in `v0.0.1190/` was authored from scratch for Tervain.
- **No BitCraft assets included:** In accordance with `clockworklabs/BitCraftPublic`'s license split (Apache-2.0 code vs. proprietary BitCraft Community License art), zero BitCraft meshes, textures, prefabs, or shaders are copied or redistributed here.
