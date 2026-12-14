## What changed and why

## Checks

- [ ] `npm run typecheck` and `npm test`
- [ ] **Play gate on this pull request's head** (manual run): build and preview the head, then run the budget gate,
      `npm run play-gate -- --budget-url https://0xaell.github.io/Tervain/ --url http://127.0.0.1:4173/ --head <head commit>`,
      or on a machine with a GPU the clip run, `npm run play-gate -- --url http://127.0.0.1:4173/ --against head`
      (see `docs/engineering/play-gate.md`). Paste the actual result below. Include the PASS line only if the run passed
      on this head. For a skipped run, explain why. Attach before and after clips for visual or gameplay changes.
- [ ] **After the merge:** the `live-smoke` job on `main`, and `npm run play-gate` against the live build once the deploy lands.

```
play gate summary
```
