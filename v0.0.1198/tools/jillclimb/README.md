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
