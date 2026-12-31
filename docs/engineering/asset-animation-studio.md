# Asset & Animation Studio

**Live hosted studio:** [https://0xaell.github.io/Tervain/editor/](https://0xaell.github.io/Tervain/editor/)

The Asset & Animation Studio (`editor/`) is Tervain’s browser-based 3D inspection, animation retargeting, scale verification, and slot-authoring workbench. It runs entirely client-side on WebGL2 and is published alongside the playable prototypes at `/Tervain/editor/`.

## Try a line from The Tidebound

In **Motion & Rig**, choose **Try Bell Keeper**. Under **Read a line**, switch from the listening animation to one of Odo’s or Hanne’s lines. Drag the brow, eye or jaw control. Choose **Use animated weights** to hand these properties back to the playing clip. Changes are applied during a draw and restored immediately afterwards, including for a PNG capture.

[![Bell Keeper’s six Blender shape keys driven by a line from The Tidebound](../../editor/examples/Bell-Keeper.jpg)](../../editor/examples/Bell-Keeper.glb)

Use **Open take or route** with either JSON export from [Scene studio](../../v0.0.1198/README.md#scene-studio). Select a shot, then press **Play line**. The frame slider lets you revisit a blink, mouth shape or brow lift. **Still pose** returns to the authored expression. Adjust a slider before replaying to audition a different delivery.

The [game and inspector](../../v0.0.1198/src/sim/speech.js) use the same silent timing model. It gives vowel groups more room, rests at punctuation and places blinks near a break. It estimates a performance from the caption. It has no voice input, phoneme alignment or audio synthesis. A route supplies shots in strip order. The game retains the camera, choices and walks.

**Save face keys** exports three normalized channels at 24 fps, rounded to ten-thousandths. The file contains only the format tag, frame rate and samples. Each sample holds signed brow lift, eye openness and jaw opening in that order. The [Blender reader](../../editor/tools/face_keys.py) turns those values into six shape weights. The bake below makes a fresh Bell Keeper with a *Read* clip. Your imported asset and its rig stay untouched.

**Import .glb** accepts a self-contained model. Embed images and buffers when exporting. The most recent local import stays selectable in this tab, even after trying the example. **Save rig check** downloads a local JSON summary of triangle, bone, skin and clip counts, supported expression channels and missing ones. The report omits source paths and model contents. For a static character, bind an armature in Blender before testing body motion.

Use named Blender shape keys such as `browInnerUp`, `browDown_L`, `browDown_R`, `eyeBlink_L`, `eyeBlink_R` and `jawOpen`. Matching ignores case and common separators. A model may expose only one direction of brow motion. Unsupported controls stay hidden. The studio measures the actual facial mesh at rest so a moving jaw does not artificially lower the ground reading.

### Rebuild the example

The [Bell Keeper generator](../../editor/tools/bell-keeper.py) creates the entire model from primitives, six materials, six shape keys and a four-second listening action. The reference export used Blender 5.3.1. It has 2,788 triangles and stands 1.67 m tall. The studio fetches the [GLB](../../editor/examples/Bell-Keeper.glb) only when requested. The [image](../../editor/examples/Bell-Keeper.jpg) is an unedited local studio capture. This fixture uses no external model, texture, audio or motion cache.

From the repository root, choose fresh output names. Omit the final path if you only need the GLB.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 2 --python editor/tools/bell-keeper.py -- Bell-Keeper.glb Bell-Keeper.blend
npm run build:editor
npm run test:editor
```

To bake a timed line, use a fresh filename and the exported `face-keys.json`. Alternatively the first command generates Ilse’s second line from [The Seventh Cup](../../v0.0.1198/src/data/seventh-cup.json) after [Jillclimb setup](../../v0.0.1198/tools/jillclimb/README.md). Run these commands at the repository root.

```sh
(cd v0.0.1198 && npm run replay:speech -- --file src/data/seventh-cup.json --shot 2 --out ../face-keys.json)
blender --background --factory-startup --disable-autoexec --python-exit-code 2 --python editor/tools/bell-keeper.py -- --keys face-keys.json Ilse.glb Ilse.blend
python3 -B editor/tools/test_face_keys.py
python3 -B editor/tools/check-bake.py face-keys.json Ilse.glb
```

The check reads the GLB’s embedded animation. Frame 1 in Blender must land at time zero in the GLB. Every timestamp and all six weights are checked to within 0.000002. Import the checked GLB into the inspector to see its clip play under **Use animated weights**.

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

## Two portable builds

When you need to work offline, make these after the normal builds. Each HTML file stands alone. Choose an output outside the checkout for a copy that survives the next clean build. Keep local imports separate. The packer reads the tracked catalog and the Bell Keeper example.

```sh
npm run pack:vale -- "../Vale.html"
npm run pack:editor -- "../Studio.html"
```

For a direct line reading, append `?asset=studio-bell-keeper&env=studio&human=0&hex=0` to the Studio address. Choose a shot under **Read a line**, then **Play line**.

Open **Vale.html** to walk the shore. The page supplies JavaScript to the terrain worker from the same embedded archive as the art. **Studio.html** carries 220 models, the resident motion library, rigs and icons. Allow about 212 MiB for the file. The browser decodes each asset on first use. Only the hosted version offers **Share URL**, since the path to your local copy is private.

For the offline check, use the Playwright installation in the Tidebound package and install its Chromium and WebKit browsers first. Run the following from the repository root.

```sh
npm run test:packs -- "../Vale.html" "../Studio.html" --all-models
```

With networking disabled, the test moves the player, waits for a terrain tile from the worker, loads models and saves a facial performance at 24 fps in both browsers. Omit `--all-models` for a sample from each collection plus a resident rig.

The normal `test:editor` check also switches the cottage wireframe five times and returns to the same campfire six times after loading a resident, prop and comparison tree. It checks the rendered draw calls and retained geometries, textures and shader programs. These are renderer counters. They do not measure total process memory.
