# The runner’s log

This optional exhibit follows the eight main chapters by keyboard. The planner reads the world to choose a path. The test presses keys, uses the menus and exports each save. The map connects observed positions on foot with inferred cart, ship and air routes. Only the walking samples contribute to the walking distance.

The source is saved here for local previews. The public gallery does not depend on the run. Use Node 24, install the game dependencies and Playwright Chromium as described in the [game guide](../../v0.0.1198/README.md). From the repository root, use fresh output directories for each recording.

```sh
(cd v0.0.1198 && npm run build)
mkdir -p dist/v0.0.1198
cp -R v0.0.1198/dist/. dist/v0.0.1198/
node tools/stage-showcase.mjs dist
(cd v0.0.1198 && CAPTURES=../out/journey npm run passage)
(cd v0.0.1198 && node tools/passage.mjs ../out/journey ../out/atlas)
node --input-type=module -e "import {stageAtlas} from './tools/stage-atlas.mjs'; console.log(stageAtlas('dist/showcase', 'out/atlas'))"
```

Open `dist/showcase/atlas/index.html`. The converter checks the recorded build, main quest progress and each exported journey. The staging step checks the 66 captions, timestamps, locations and image and save digests. Use a single uninterrupted run. Keep partial captures, personal saves and generated builds out of Git.
