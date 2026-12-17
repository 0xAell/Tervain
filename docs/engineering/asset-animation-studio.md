# Asset & Animation Studio

**Live hosted studio:** [https://0xaell.github.io/Tervain/editor/](https://0xaell.github.io/Tervain/editor/)

The Asset & Animation Studio (`editor/`) is Tervain’s browser-based 3D inspection, animation retargeting, scale verification, and slot-authoring workbench. It runs entirely client-side on WebGL2 and is published alongside the playable prototypes at `/Tervain/editor/`.

## What is indexed

`editor/tools/build-catalog.mjs` deterministically indexes every tracked 3D asset, rig, motion library, pigment swatch, and HUD icon across the repository into `editor/src/generated/catalog.json`:

- **220 3D models (`64` animated rigs)** spanning:
  - **Bellwether Vale (`0.0.1146`):** the sealed Weathered Wanderer Mixamo hero, all **17 fitted 24-joint residents** (`public/models/npcs/rigs/*.json`), **19 animated wildlife and companion animals**, **28 household interior furniture models**, and **meshopt-compressed hero and craft foliage** (`EXT_meshopt_compression`).
  - **The Witness Roads (`0.0.1190`):** all **18 rigged 15-bone cast heroes, canon NPCs, and tactical enemies**, standalone crossing actors (`traveler`, `ferryman`, `sentinel`), and **37 procedural Blender buildings, stations, props, and bioluminescent Under-Spring grotto pieces** with motivated lantern/window/hearth emitters.
  - **Vale 3D Hex Kit:** all **73 original low-poly hex models** (`assets/models/vale-kit/kit.json`) with axial pointy-top `(q, r)` collision, walkable, and perimeter footprints.
  - **The Grey Strand (`0.0.1150`):** action-prototype hero and skeleton combat rigs.
- **42 retargeted resident motion clips** (`public/models/npcs/motion/residents.glb` and `clips.json`), retargeted live in the browser onto any 24-joint resident rig via `src/presentation/npc/residentRig.ts` and `src/presentation/npc/residentMotion.ts`.
- **9 attachable hand-socket tools** (`axe`, `pickaxe`, `bow`, `sickle`, `hammer`, `sword`, `shield`, `torch`, `fishing-rod`) scaled in metres and parented onto character hand bones.
- **70 `Vale_*` sRGB lit/shade material swatches** and **59 D&D-inspired HUD icons**.

## Core workflows

1. **Test animations, frame timing, and foot-sliding:**
   - Select any character or creature, scrub the timeline, or step frame-by-frame (`,` for `−1f`, `.` for `+1f`, `Space` to play/pause).
   - Use **A → B Crossfade Tester** (`X`) to tune blend durations (`0.05 s`–`0.80 s`) between locomotion, dialogue, work, and combat clips.
   - Enable **In-Place Lock** and click **Match Walk** on the **Floor Treadmill** to scroll the 1 m metric floor backward at the clip’s measured stride speed (`m/s`) so foot-slipping is immediately visible.
   - Attach a Vale Kit tool in **Hand-Socket Tool Attachment** to verify grip orientation and weapon clearance during `Work`, `Cut`, or `fight.attack` swings.
   - Filter **Skeleton Joints** and drag the **Pitch / Yaw / Roll** sliders to stress-test shoulder, elbow, wrist, hip, and knee skin weights.

2. **Test new local `.glb` / `.gltf` exports (Meshy or Blender):**
   - Drag and drop any `.glb` or `.gltf` onto the viewport (or click **Import `.glb`**). Everything parses locally in the browser with zero server upload.
   - Check the asset’s metre dimensions (`W × H × D`) and ground-contact clearance (`Ground Y`) beside the **1.80 m Human Scale** silhouette and `2.15 m` door-lintel gauge (`H`), or pin an existing Tervain asset beside it via **Side-by-Side Reference Asset**.
   - If an imported humanoid `.glb` carries the 24-joint Tervain resident skeleton (`Hips`, `Spine02` … `RightToeBase`), click **Bind 42-Clip Resident Motion Library** to retarget and play all 42 resident clips on the new mesh immediately.

3. **Author hex footprints and export `models.json` slots:**
   - Switch to **Scale & Hex**, enable **Interactive Hex Tile Painter**, and click ground hexes (`0.75 m` outer radius, pointy-top corner toward `+Z`) to mark `hitbox`, `walkable`, or `perimeter` occupancy.
   - Switch to **Slot & Export** to adjust target `height`, `yaw`, or ground `offset` (**Snap Bottom to Ground**) and copy the ready-to-paste `models.json` slot snippet.

4. **Deep-link an asset and animation in PRs or reviews:**
   - Click **Share URL** to copy a query link such as `?asset=vale-npc-rillford-reeve&clip=talk.open&env=dusk&tool=kit-axe` that opens the exact model, clip, lighting preset, overlays, and held prop.

## Local commands

Run from the repository root with Node.js 24:

```sh
npm run dev:editor      # Start local Studio dev server on http://127.0.0.1:5174/
npm run catalog:editor  # Regenerate editor/src/generated/catalog.json after adding models
npm run build:editor    # Verify catalog, typecheck tsconfig.editor.json, and build editor/dist
npm run test:editor     # Run Vitest catalog/URL unit tests + headless Chrome WebGL2 E2E checks
```
