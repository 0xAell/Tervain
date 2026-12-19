# Tervain · What makes a world feel connected?

[Play The Sundered Accord](https://0xaell.github.io/Tervain/v0.0.1191/) · [All playable editions](editions.md) · [Engineering results](#what-broke) · [Git and CI evidence](#the-evidence) · [Next playtest](#the-next-playtest)

At Wellcross, the player can see a ferry they cannot board. The gangway is down and the timetable is running. Before the captain will take you to Moot Isle, six realms have to agree to meet again.

That crossing is a small test of a large design question. **Can a decision made in conversation change how the player moves through the world?** The Sundered Accord gets this working in the browser. Carrying that same rule into a second engine remains open.

<p align="center">
  <a href="../../v0.0.1191/sundered-accord-chart.jpg"><img src="../../v0.0.1191/sundered-accord-chart.jpg" width="49%" alt="The six shores around Moot Isle, with routes visible on the in-game chart."></a>
  <a href="../../v0.0.1191/sundered-accord.jpg"><img src="../../v0.0.1191/sundered-accord.jpg" width="49%" alt="Halcyra’s palace and market stalls at street level in Sunmere."></a>
</p>

*The same world at two scales. Open the chart with **M**, hover over Sunmere and select Halcyra. The town panel includes a test teleport if you want to inspect the square without waiting for passage.*

## The Moot ferry

Start [at the quay](https://0xaell.github.io/Tervain/v0.0.1191/). Press **E** to speak to harbourmaster Teodor Brine and ask about the next ship. Leave the conversation with **Esc**, press **M** and select Wellcross. Compare his answer with the departures on the chart. A sailing time tells you when a vessel will be there. It says nothing about your right to board.

1. **Write the condition once.** In [the chronicle](../../v0.0.1191/src/data/chronicle.json), the finale `main_moot` requires six regional quests. Presenting their seals to Iselde Varr sets `moot_open` through the [quest rules](../../v0.0.1191/src/sim/game.js).
2. **Connect the condition to a place.** The [world data](../../v0.0.1191/src/data/world.json) assigns that flag to `moot_ferry`, the route from Wellcross to Moot Landing. Its ship, *Concord*, follows the [simulation clock](../../v0.0.1191/src/sim/routes.js). The [chart](../../v0.0.1191/src/ui/chart.js) reads the restriction and the [movement controller](../../v0.0.1191/src/sim/player.js) checks it at the gangway.
3. **Try to break the rule.** The [boarding regression](../../v0.0.1191/tests/world.test.js) added for this review completes the prerequisites with simulated actions and places the runner at the moored ferry. Before the handover, walking forward yields a refusal. After the Iselde dialogue step, the same movement at the same sailing boards *Concord*. The test never sets the permission flag itself.

**The remaining usability risk** is visible in the refusal itself. The message mentions the six seals but omits the handover. A runner who has already earned every seal can still get turned away. The test skips travel between objectives, so it cannot tell us whether a new player will know to find Iselde.

### What the chart counts

The [world file](../../v0.0.1191/src/data/world.json) defines a 32 × 24 km bounding rectangle, including water. The [numbers test](../../tests/tooling/accordNumbers.test.ts) reads that file and checks these claims against both this page and the README.

| What is counted | How to read it |
| --- | --- |
| 6 realms plus Moot Isle | The neutral island has its own record. |
| 25 settlements | Moot Landing counts once, alongside the regional settlements. |
| 9 routes | 6 sea lanes and 3 sky lanes carry 17 vessels. |
| 12 factions | These are faction definitions, independent of the number of regions. |
| 47 authored NPCs | 13 are trainers. The [world constructor](../../v0.0.1191/src/sim/world.js) also creates ship captains at runtime. |

## How the work changed

**Ael’s role** was to set the design brief, redirect the prototypes and decide what would justify a version bump. The [decision register](../decisions.md#accepted-direction) records the desktop target in A169, travel between shores in A170 and the version reset in A171. Those are decision identifiers. The register has gaps.

**Implementation and review** involved AI-assisted work on code, tests, writing and media. The history credits Claude Opus 5.5 on the [initial Accord implementation](https://github.com/0xAell/Tervain/commit/380d03694f77cb6cadd96ed0b54d511a9e91c5df). The [integration change](https://github.com/0xAell/Tervain/commit/88b58bcb77fe27fc9e63bdec2eb8152407fe0c2e) corrected two failures before it reached main. Git can identify these changes, but it cannot separate every prompt, hand edit or review. [Media credits and exclusions](../../LICENSE-SCOPE.md#ai-generated-game-media) are tracked separately.

| When | Decision and consequence |
| --- | --- |
| 29 Sep 2026 | The [design foundation](https://github.com/0xAell/Tervain/commit/8a1726b5997885701fbab990274d8bd1a43fc687) put Rillford’s water shortage at the center of a proposed desktop slice. |
| October | Comparisons of moving foliage were misleading. [Frozen frames](../engineering/a155-0035-grass-tip-cap.md) made it possible to tell a lighting change from a different gust of wind. |
| November | The [desktop port work](https://github.com/0xAell/Tervain/pull/775) separated rules and exports from the renderer. A [loading experiment](https://github.com/0xAell/Tervain/pull/880) also exposed how much time was spent waiting for browser paints. |
| 1–12 December | [Action combat](https://github.com/0xAell/Tervain/commit/ed35fa7c0ec11a3c684c8538ed97ebb0df98724d), a [settlement economy](https://github.com/0xAell/Tervain/pull/1003) and a [turtle voyage](https://github.com/0xAell/Tervain/pull/1007) became separate playable experiments. |
| 14 December | [The Accord integration](https://github.com/0xAell/Tervain/pull/1012) connected the six shores. [The history repair](https://github.com/0xAell/Tervain/pull/1015) gave each edition a stable milestone. The Accord’s temporary label was `0.0.5`. Its canonical build is `0.0.1191`. |

## What broke

### A passenger could lose control after a knockout

In [the first implementation](https://github.com/0xAell/Tervain/pull/1011), health could regenerate during a knockout while the view was timing the fade. The player could regain health before the return home finished. The integration moved the 2.5-second recovery into the [simulation](../../v0.0.1191/src/sim/game.js), before regeneration.

The [browser test](../../v0.0.1191/tests/play.mjs) forces a knockout aboard ship, checks that the fade clears, verifies the player is home and off the vessel, then opens the chart with **M**. That last input matters. A screenshot of the home town alone would have missed a frozen controller.

### A valid map marker could land the player in water

Millrest had to move onto dry ground. The [landing test](../../v0.0.1191/tests/landings.test.js) now checks every town twice, at spawn and after twenty 50 ms simulation steps. It checks the expected town and realm as well as swimming state. A plausible coordinate can still fail once collision takes over.

### Some optimizations were worth rejecting

These are historical tests on specific builds. They do not predict current desktop frame rates.

| Experiment | Result and decision |
| --- | --- |
| [Orchard culling](../engineering/a154-0029-orchard-world-reach.md) | Correcting a local-to-world distance mismatch reduced detached foliage cards across nine trees from **239 to 0**. At the recorded comparison pose, draws fell from 237 to 225. |
| [Grass glare](../engineering/a155-0035-grass-tip-cap.md) | The first brightness cap changed **zero pixels** at five frozen poses. Applying the cap in scene light brought the noon count of grass-core pixels at luma 180 or higher from **3,003 to 0**. |
| [Loading](../unreal/seed-review.md) | On a four-core machine without a GPU, limiting paint waits and starting Rapier earlier reduced median click-to-first-view **preparation** from **22.8 s to 19.2 s** over three alternating pairs. A further 0.2 s gain from texture workers was within noise and slowed other work. That change was dropped. |

**Three lessons to carry forward.** Give one system ownership of recovery. Test what the player can do after a transition. Hold camera, light and motion constant before judging a rendering change.

Open questions include [stutter while turning](https://github.com/0xAell/Tervain/issues/303) and [rendering cost at high pixel density](https://github.com/0xAell/Tervain/issues/379). Those reports concern older builds. Remeasure the selected slice on its target hardware before closing them.

## Where portability stops

![Three independent paths. The Accord uses JavaScript, the hex editions use C# in WebAssembly, and the Bellwether core exports tables for the C++ seed.](../media/portfolio/custom-ip-architecture.svg)

- **The Sundered Accord** loads its own world and chronicle. The [simulation](../../v0.0.1191/src/sim/world.js) also contains rules for geography, movement and progression. Replacing JSON alone would leave those assumptions in place.
- **The Witness Roads and Rillbank Commons** share [C# hex coordinates](../../v0.0.1190/client/Fork/HexCoordinates.cs). The [Witness Roads map](../../v0.0.1190/client/Core/HexWorld.cs) and [Rillbank’s seeded terrain](../../v0.0.1190/client/Core/SoloTerrain.cs) are separate. The [model slots](../../v0.0.1190/models.json) describe presentation.
- **[The Wandering Isle](../../v0.0.1189/src/world.js)** has its own island and tide simulation.
- **Bellwether Vale** and [The Grey Strand](../../v0.0.1150/src/valeJourney.ts) use the [root core](../../src/core/README.md). Its [exporter](../../src/core/export/unrealTables.ts) converts metres to centimetres and swaps the vertical axis. The browser does not consume the generated [Unreal tables](../../data/README.md) as its source of truth.

The [C++ checks](../../tests/tools/unrealRulesParity.test.ts) compare selected rules using stand-ins. The [port guide](../unreal/README.md) records what remains untested in Unreal. There is no shared world compiler, Accord importer or verified engine build. An initial port experiment could export one ferry route and compare the ship’s position, departure and boarding permission at fixed times in both runtimes.

## The evidence

This snapshot stops at [367f17c4](https://github.com/0xAell/Tervain/commit/367f17c4f1a5836f22a6268c2699c5212c8ad69f), the merge of #1015 on 14 December 2026 at 21:13:10 UTC. The documentation changes and boarding test above came afterward.

### Git history

| Month | Total | Merges |
| --- | --- | --- |
| 2026-07 | 1 | 0 |
| 2026-09 | 47 | 11 |
| 2026-10 | 1,833 | 405 |
| 2026-11 | 198 | 1 |
| 2026-12 | 179 | 65 |
| Total | 2,258 | 482 |

This counts all ancestors of the pinned commit, including merges and imported history. Months use committer dates in UTC. The July record came in with the [Hollowmere import](https://github.com/0xAell/Tervain/commit/ed35fa7c0ec11a3c684c8538ed97ebb0df98724d) in December. Tervain’s design record starts in September. The [version archive](https://0xaell.github.io/Tervain/history/) also indexes side branches outside this ancestry.

October includes work on a separate reconstruction. The cross-check below counts non-merge commits touching a `gothic3` directory under `src`, `assets`, `tools`, `tests` or `public`. A commit can touch both projects. Treat these numbers as repository activity.

### Model credits

A single [squashed commit](https://github.com/0xAell/Tervain/commit/98767028c1558036c1e8e3be56fc3b742b0aac51) contains **155** Opus credit lines. The right column counts distinct commits for each label.

| Credit | Lines | Commits |
| --- | --- | --- |
| Claude Opus 5.5 | 1,880 | 268 |
| Claude Sonnet 5.5 | 77 | 14 |
| Claude Haiku 5.5 | 35 | 22 |
| Claude | 24 | 24 |
| Claude Fable 5.2 | 21 | 21 |
| Any Claude label | 2,037 | 336 |

| Cross-check | Count |
| --- | --- |
| First-parent revisions | 1,194 |
| October non-merge commits touching the five study paths | 936 |
| Commits with multiple Claude labels | 13 |
| Commits without a Claude credit line | 1,922 |
| Commits with the Git author name Codex | 1 |

The parser reads explicit `Co-authored-by` lines anywhere in a commit message, including nested squash messages. The union counts each commit once. The author field is a different signal. An uncredited commit could still involve AI. There were no matched tasks, recorded budgets or independent scores from which to rank models.

### Pull requests and checks

| PRs through #1015 | Count |
| --- | --- |
| Merged | 666 |
| Closed without merge | 339 |
| Open | 2 |
| Total | 1,007 |

This covers all base branches. [#1011](https://github.com/0xAell/Tervain/pull/1011) and [#1012](https://github.com/0xAell/Tervain/pull/1012) both count as merged, yet they reached main in one integration. A closed PR may also have contributed work through another branch.

On [#1015](https://github.com/0xAell/Tervain/pull/1015/checks), the [Accord browser job](https://github.com/0xAell/Tervain/actions/runs/49390990577/job/152014833327) exercised the quay, chart and sky barge. The [Unreal seed job](https://github.com/0xAell/Tervain/actions/runs/49390990544/job/152014832914) checked exported data and C++ against stand-ins. [Commit hygiene](../../.github/workflows/hygiene.yml) and [study isolation](../../tests/tooling/gothic3Study.test.ts) cover different risks.

The [manual play gate](../engineering/play-gate.md) has a separate [workflow](../../.github/workflows/play-gate.yml) that looks for a matching head SHA in a report. The workflow was disabled when reviewed on 14 December. Of [#1007](https://github.com/0xAell/Tervain/pull/1007), [#1010](https://github.com/0xAell/Tervain/pull/1010), #1011, [#1013](https://github.com/0xAell/Tervain/pull/1013), [#1014](https://github.com/0xAell/Tervain/pull/1014) and #1015, only #1014 had matching PASS text in its description or issue comments. Missing text leaves the manual result unknown. A green browser job alone cannot establish it.

### Reproduce the review

Use Node.js 24 from the repository root with full commit history. A blobless clone works. The optional last command reads public PR timestamps through an authenticated GitHub CLI. It filters by the snapshot time and PR number, giving merge time precedence over close time. Later reopenings or edits can affect what the API reports.

```sh
node docs/production/case-study-evidence.mjs --check
npm ci
npx vitest run tests/tooling/accordNumbers.test.ts tests/tooling/prototypeNumbers.test.ts
npm --prefix v0.0.1191 ci
npm --prefix v0.0.1191 test
node docs/production/case-study-evidence.mjs --github --check
```

[Counting script](case-study-evidence.mjs) · [World data](../../v0.0.1191/src/data/world.json) · [Edition guide](editions.md) · [What the port checks](../unreal/README.md)

**Reference footage has a different denominator.** The [motion study](releases/0.1.26.md#verification) reports 1,360,141 frames from one 6 h 17 min 49 s walkthrough at 60 fps. The [December study](../art/studies/gothic3-fullgame-2026-12-13/README.md) sampled 345 points and ten 48-frame sequences from a separate 28 h 43 min recording. Neither measures the frame rate of a Tervain build. The [study exclusions](../../LICENSE-SCOPE.md#gothic-3-references-study-and-reconstruction) apply to the reconstruction and its materials.

## The next playtest

The [0.1.0 brief](vertical-slice.md) returns to one water dispute in Rillford. Can a new player discover who depends on the sluice, choose an allocation and identify who lost out when they return? A proposed 30–45 minute test would record the first unprompted clue, the player’s explanation of the trade-off and the state after a save and reload.

Keep the [pre-alpha label](versioning.md) until an independent playtest, a packaged desktop build and measurements on named hardware support the decision. Six browser experiments leave those questions open.
