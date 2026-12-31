# Millrest shifts and faction standing

Choose a water charter at Millrest. Check 21 days of wages, seven shift patterns, three faction outcomes and a missing signature against fresh saves in the full game. The replay samples every half hour and repeats a grind after restoring its checkpoint. One disposable copy removes the daily guard, which must produce an extra eight coins.

The world fixture contains a repaired mill, a settled wheel quest and both signatures. Only the post and quest data needed by the rules enter Jillclimb. Terrain, rendering and other quests stay in Node. Each result lists the Warden and Freehold standing changes in that order.

## Run the check

Use Node 24 from the `v0.0.1198/` directory.

```sh
node tools/jillclimb/engine.mjs --setup
npm run replay:jillclimb
```

Setup verifies the JavaScript wrapper and Wasm from [OpenAI’s Jillclimb demo](https://jillclimb.openai.chatgpt.site/) by SHA-256. Replays use the verified cache offline. Set `JILLCLIMB_DIR` to use a directory containing the exact pinned pair. If either hash changes, stop and review both artifacts. Never commit the binaries or session snapshots.

## Try another decision

Each input has a `goal` of `wardens`, `neutral` or `freeholds` and a `shift` of `morning`, `evening` or `both`. Return `wells_kept`, `wells_turn` or `wells_free`. Compare the wage change with the effect on both factions.

Save one JavaScript function expression in a separate file such as `../trial.js`.

```js
({shift}) => shift === 'evening' ? 'wells_free' : 'wells_turn'
```

Run `npm run replay:jillclimb -- --candidate ../trial.js`. Keep the policy hash and plan hash with the tested Git revision. Changed decisions are reported as differences. A bad action, a mismatched reference result or a resource failure exits nonzero.

Each decision starts from a fresh [Jillclimb](https://github.com/openai/jillclimb) checkpoint. The policy has no host callbacks. Only the trusted adapter and rule sources run in Node. The child process has a 20-second timeout per job and bounded output. The demo reports fuel on return, so the fuel check cannot interrupt a running instruction. Use reviewed local experiments only.

## Check the studio and material animation

After the one-time setup, run the studies with `npm run test:jillclimb`. The browser receives the small [reviewed ledger](../../src/data/wells-replay.json). The WebAssembly runtime and its snapshots stay in the development environment.

- `npm run replay:scene` samples each camera move in 17 places, repeats it with the lens fixed, and restores each branch before checking a second hold. It repeats the wage study and fails on any change to the saved ledger. Time sweeps run in separate bounded workers, with the same overall plan digest and per-batch hashes.
- `node tools/jillclimb/take.mjs --file path/to/take.json` checks an exported take without changing the bundled one. Only validated numeric controls and plain text cross the boundary. Imported lines are data.
- `npm run replay:speech` samples the 14 bundled lines at 24 fps and seeks backwards and forwards from each saved reading. Native JavaScript and Jillclimb must agree on every sample. Use `npm run replay:speech -- --file src/data/seventh-cup.json --shot 2 --out face-keys.json` to emit a verified [Blender track](../../../docs/engineering/asset-animation-studio.md#rebuild-the-example). You can pass either a scene or a route. Scripts run in groups of four shots. No weights are written before all groups agree.
- `npm run replay:ore` uses the real dodecahedron and a sloping test surface. Each of 36 pieces gets a checkpoint at 0.38 seconds. The native and restored paths must agree at hundredths of a second through 1.4 seconds, rounded to five decimals. This checks 5,076 poses. Geometry, ground sampling and rendering run on the host.
- `npm run replay:kite` launches two flights at each working sea pier. Each starts with a two-second manual turn. The interpreter saves that moving line, guides it to all three signals, restores it and flies the assisted leg again. The test checks the native state, angles and positions at 10 Hz and at the final chime, rounding motion to four decimal places. The simulation advances at 60 Hz. Two workers run in sequence with the existing limits. `npm run test:kite` exercises the camera, input, live timetables, locked route and compass on the offline build.
- `npm run replay:trail` checks the wells. `npm run replay:trail -- --trail src/data/seventh-cup.json` checks the rescue. Substitute an exported JSON file to test your own route. For each reachable reply the guest follows a witness path, saves the result, restores it and finishes from there. Native code verifies both states. The path count comes from a forward pass over the links. It can exceed the number of replayed branches when stories converge. Collision, actor placement and body control stay in [native movement tests](../../tests/approach.test.js).

When changing wage rules intentionally, inspect the independent game and replay results first. `node tools/jillclimb/take.mjs --write` refreshes only the checked ledger. Review its diff, rebuild, and run `npm run test:director` and `npm run test:gather` in addition to the regular tests.
