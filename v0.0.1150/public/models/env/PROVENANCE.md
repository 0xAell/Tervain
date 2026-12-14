# public/models/env — asset provenance

All files below are CC0 1.0 (public domain, no attribution required), sourced from the
KayKit-Game-Assets org on GitHub. Pack roots and commits are recorded in each pack's own
`provenance.json` under `~/GameAssets/inbox/<pack>/provenance.json`; reproduced here for
convenience.

## KayKit Dungeon Remastered 1.0

- Repo: https://github.com/KayKit-Game-Assets/kaykit-dungeon-remastered-1.0
- Commit: `b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07`
- License: CC0 1.0 (`LICENSE.txt` in repo root, verified 2026-07-28)
- Files copied (single-file `.gltf.glb`, textures embedded — nothing else to copy):
  - `pillar.gltf.glb`
  - `pillar_decorated.gltf.glb`
  - `rubble_large.gltf.glb`
  - `rubble_half.gltf.glb`

## KayKit Halloween Bits 1.0

- Repo: https://github.com/KayKit-Game-Assets/kaykit-halloween-bits-1.0
- Commit: `6dc69bf6b2fa766a985754f35ec6a0324090e6c6`
- License: CC0 1.0 (`LICENSE.txt` in repo root, verified 2026-07-28)
- Files copied (`.gltf` + matching `.bin`, all sharing one texture atlas):
  - `arch.gltf` + `arch.bin`
  - `gravestone.gltf` + `gravestone.bin`
  - `gravemarker_A.gltf` + `gravemarker_A.bin`
  - `gravemarker_B.gltf` + `gravemarker_B.bin`
  - `post_lantern.gltf` + `post_lantern.bin`
  - `bone_A.gltf` + `bone_A.bin`
  - `ribcage.gltf` + `ribcage.bin`
  - `coffin.gltf` + `coffin.bin`
  - `skull.gltf` + `skull.bin`
  - `fence_seperate.gltf` + `fence_seperate.bin`
  - `tree_dead_small.gltf` + `tree_dead_small.bin`
  - `halloweenbits_texture.png` (shared texture atlas referenced by every `.gltf` above)

## Not used from either pack

- `arch_gate.gltf` (Halloween Bits) — inspected but rejected: its center is filled with a
  closed iron grille (measured walk-through gap ≈0.25m at native scale), which fails the
  "player must be able to walk through the center" requirement. Plain `arch.gltf` (open,
  ≈2.27m native gap) was used instead.
- Halloween "kitsch" party props (pumpkins, jack-o'-lanterns, orange/yellow pine trees,
  benches, plaques, shrine) — skipped per brief: this is a somber sunken graveyard, not a
  Halloween party.
- Dungeon Remastered furniture/dressing (barrels, tables, crates, banners, chests, walls,
  stairs, etc.) — out of scope for this prop kit; only pillar/rubble roles were pulled.
