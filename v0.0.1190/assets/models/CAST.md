# Tervain 0.3 — Rigged & Animated Characters, NPCs & Enemies Pack

18 original, stylized BitCraft-proportioned **rigged & animated** 3D actors (**4 Playable Hero Archetypes**, **7 Canon Bellwether / Rillford / Faction NPCs**, and **7 Hostile Enemies & Monsters**) authored specifically for **Tervain 0.3**.

Every model is built from scratch in Blender 5.3 (`LicenseRef-Tervain-Original`, zero external or BitCraft proprietary assets copied), carries baked `Color` vertex-color gradients + Principled PBR materials + UV0, and exports with full **15-bone armatures** and **named NLA animation clips** in both **glTF 2.0 `.glb`** (drop-in ready for `v0.0.1190/models.json` and `v0.0.1190/tools/prepare.mjs`) and **Unity 2022.3 native `.fbx`** (for BitCraft Unity forks).

## Visual Roster

Mara Venn wears this collection’s russet reeve coat in [the playable crossing](https://0xaell.github.io/Tervain/v0.0.1190/). The cast shares timber, iron, brass, skin and cloth pigments with the environment. [Vale palette and finishes](../../art/vale.json).

![Mara Venn and the traveler on the west road, with Torren working at the landing](../../docs/rillford-reeve.webp)

### Playable Hero Archetypes (4 Models · 6 Clips Each)
![Playable Hero Archetypes](previews/cast-01-heroes.webp)

### Canon Bellwether & Faction NPCs (7 Models · 4 Clips Each)
![Canon Bellwether & Faction NPCs](previews/cast-02-npcs.webp)

### Hostile Enemies, Beasts & Grotto Monsters (7 Models · 6 Combat Clips Each)
![Hostile Enemies, Beasts & Grotto Monsters](previews/cast-03-enemies.webp)

---

## Rig & Animation Contract (Tervain 0.3 + Unity BitCraft Compatible)

Matches `v0.0.1190/tools/build_actors.py` and `v0.0.1190/models.json` conventions directly:

- **Coordinate Axes:** Y-up, `+Z` forward in glTF 2.0 & Unity FBX (`-Y` forward in Blender), grounded at `y = 0` (`z = 0` in Blender), real-world meters.
- **Humanoid Skeleton (15 bones — 17 models):** `Pelvis` (root) -> `Chest` -> `Head`, `Thigh.L/R` -> `Shin.L/R` -> `Foot.L/R`, `UpperArm.L/R` -> `Forearm.L/R` -> `Hand.L/R` (with held weapons, staffs, shields, books, lanterns, and tools weighted cleanly to `Hand.R` / `Hand.L`).
- **Quadruped Skeleton (15 bones — `tervain_enemy_mire_stalker`):** `Pelvis` (root) -> `Spine` -> `Chest` -> `Neck` -> `Head`, `Tail1` -> `Tail2`, `FrontUpper.L/R` -> `FrontLower.L/R`, `BackUpper.L/R` -> `BackLower.L/R`.
- **Baked NLA Clips (30 FPS):**
  - **Heroes (`heroes/`):** `Idle`, `Walk`, `Run`, `Cut`, `Slip`, `Work`
  - **NPCs (`npcs/`):** `Idle`, `Walk`, `Point`, `Work`
  - **Enemies (`enemies/`):** `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall`

---

## Complete Cast Inventory (18 Actors · 28,616 Tris Total · 4.98 MB GLB · 9.10 MB FBX)

### Playable Hero Archetypes (4)

| Model ID | Role | Tris | Height | Bones | Clips | Description |
| --- | --- | ---: | ---: | ---: | --- | --- |
| `tervain_hero_waykeeper` | Playable Hero | 1,776 | 2.08 m | 15 | `Idle`, `Walk`, `Run`, `Cut`, `Slip`, `Work` | Templar Waykeeper explorer in sanctuary teal-and-ivory mantle wielding a glowing cyan spring-crystal crook staff |
| `tervain_hero_warden` | Playable Hero | 1,936 | 1.97 m | 15 | `Idle`, `Walk`, `Run`, `Cut`, `Slip`, `Work` | Marcher Frontier Warden in burnished steel half-plate and open sallet helm with heater buckler and arming sword |
| `tervain_hero_forager` | Playable Hero | 1,792 | 1.82 m | 15 | `Idle`, `Walk`, `Run`, `Cut`, `Slip`, `Work` | Deepwood Bow-Scout and herbalist with auburn braid, fur shoulder pelt, fletched back quiver, and yew recurve bow |
| `tervain_hero_channelwright` | Playable Hero | 1,848 | 1.88 m | 15 | `Idle`, `Walk`, `Run`, `Cut`, `Slip`, `Work` | Saltward Guild engineer in terracotta work coat with brass survey goggles, hip lantern, and bronze channel hammer |

### Canon Bellwether & Faction NPCs (7)

Maps directly to the named cast in [`docs/world/narrative.md`](../../../docs/world/narrative.md) and [`docs/world/factions.md`](../../../docs/world/factions.md):

| Model ID | Role | Tris | Height | Bones | Clips | Description |
| --- | --- | ---: | ---: | ---: | --- | --- |
| `tervain_npc_mara_venn` | Canon NPC (`rillford_reeve`) | 1,534 | 1.78 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Mara Venn, elected reeve of Rillford, in russet wool overcoat with brass chain of office and rolled water ledger |
| `tervain_npc_sister_edda` | Canon NPC (`spring_steward`) | 1,544 | 1.81 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Sister Edda Sorn, Templar spring waterkeeper, in plum-and-cream robes carrying a glowing cyan spring-vial censor |
| `tervain_npc_darin_kest` | Canon NPC (`quarry_foreman`) | 1,620 | 1.92 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Darin Kest, stocky quarry foreman in canvas work shirt, studded leather apron, flat cap, and iron pickaxe |
| `tervain_npc_ila_rusk` | Canon NPC (`maintenance_worker`) | 1,512 | 1.81 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Ila Rusk, Rimeward Clan stoneworker in fur-trimmed slate coat, ochre scarf, blonde braid, and steel mason mallet |
| `tervain_npc_joss_merrin` | Canon NPC (Waystation Trader) | 1,700 | 1.93 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Joss Merrin, Hearth League roadside merchant in wide feathered hat, overflowing pack, and warm brass trade lantern |
| `tervain_npc_oren_halvek` | Canon NPC (Estate Steward) | 1,460 | 1.97 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Oren Halvek, Marcher estate steward in gold-braided plum doublet, plumed cap, and brass staff of office |
| `tervain_npc_sel_anrit` | Canon NPC (Ash Witness Recorder) | 1,660 | 1.82 m | 15 | `Idle`, `Walk`, `Point`, `Work` | Sel Anrit, Ash Witness archivist in layered charcoal cloak with round amber spectacles, archive codex, and witness rod |

### Hostile Enemies, Beasts & Grotto Monsters (7)

| Model ID | Role | Tris | Height | Bones | Clips | Description |
| --- | --- | ---: | ---: | ---: | --- | --- |
| `tervain_enemy_marcher_levy` | Humanoid Enemy (Spearman) | 1,768 | 2.44 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Marcher Coalition levy soldier in conical kettle helm and plum brigandine with buckler and iron halberd |
| `tervain_enemy_road_brigand` | Humanoid Enemy (Skirmisher) | 1,452 | 1.84 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Alder Basin crimson-masked highwayman in patched cloak and spiked leather guard dual-wielding cleaver and dirk |
| `tervain_enemy_ash_zealot` | Humanoid Enemy (Zealot) | 1,392 | 2.04 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Ash Witness Absolutist flame-bearer in pointed soot cowl and brass half-mask wielding a blazing iron ember pole-censer |
| `tervain_enemy_mire_stalker` | Quadruped Beast (15-bone rig) | 1,184 | 1.15 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Deepwood Thorn-Wolf predator with jagged slate mane, glowing amber eyes, ivory fangs, and full quadruped animation rig |
| `tervain_enemy_spore_brute` | Grotto Monster (Heavy) | 1,548 | 2.43 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Hulking Under-Spring Myconid Spore-Brute with glowing cyan mushroom crown, violet pauldrons, and crystal-studded root club |
| `tervain_enemy_barrow_archer` | Ruin Enemy (Ranged) | 1,350 | 2.08 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Slender Barrow Ruin marksman in iron rib-cuirass and hooded cyan skull visor drawing a runed iron warbow |
| `tervain_enemy_moss_golem` | Mini-Boss (Colossal) | 1,540 | 2.77 m | 15 | `Idle`, `Walk`, `Run`, `Brace`, `Cut`, `Fall` | Ancient Catchment Stone Guardian of interlocking granite boulders inlaid with glowing cyan Accord runes and mossy crown |

Machine-readable hashes, bounds, bone counts, and animation lists live in [`cast-manifest.json`](cast-manifest.json).

---

## Drop-In Integration

### Tervain 0.3 Web Runtime (`v0.0.1190/models.json`)
`v0.0.1190/tools/prepare.mjs` already permits sources under `v0.0.1190/assets/models/glb/`. Any actor in this pack can be wired directly into `v0.0.1190/models.json`:

```json
"reeve": {
  "source": "v0.0.1190/assets/models/glb/cast/npcs/tervain_npc_mara_venn.glb",
  "height": 1.78,
  "clips": { "idle": "Idle", "walk": "Walk", "talk": "Point", "work": "Work" }
}
```

### Unity 2022.3 BitCraft Fork
1. Copy `v0.0.1190/assets/models/fbx/cast/` into your Unity project (e.g. `Assets/_Project/Tervain/Cast/`).
2. On the **Rig** tab, keep **Generic** (or remap the 15 humanoid bones to **Humanoid** for Avatar retargeting); on the **Animation** tab, all named clips (`Idle`, `Walk`, `Run`, `Cut`, `Slip`, `Work`, `Point`, `Brace`, `Fall`) import directly as separate `AnimationClip` sub-assets.
3. On the **Materials** tab, assign `BitCraft/VertexColorStylized` (for baked vertex-color rendering) or URP Lit with Bloom on emissive channels (`glow_rune`, `glow_ember`, `glow_amber`, `eye_amber_glow`, `eye_cyan_glow`, `spore_gill_*`).

## Rebuilding Locally

```bash
blender --background --python v0.0.1190/tools/build_cast.py -- --all
python3 v0.0.1190/tools/make_cast_sheets.py
```
