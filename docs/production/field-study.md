# Who gets the water?

[Tervain](../../README.md) · [Play The Tidebound](https://0xaell.github.io/Tervain/v0.0.1198/) · [Compare four viewpoints](https://0xaell.github.io/Tervain/showcase/#compare) · [Watch The Mill at One · 1:36](https://0xaell.github.io/Tervain/showcase/#mill) · [Illustrated archive](release-gallery.md)

Walk into Millrest at one in the afternoon. You carried three pieces of iron ore to Arno that morning. The millwright’s work is sound. The wheel is still.

Look up the river. The gate is down. You agreed to share the water and the quarry has the afternoon shift. Come back after eight on the third night and the mill crew will be at work again. If you had opened the gate, the wheel would be turning right now. You could ask the keeper for work.

[![The Mill at One, a short film about the water ruling](../media/mill/mill-poster.jpg)](https://0xaell.github.io/Tervain/showcase/#mill)

This is the question behind the seventh Tervain prototype. **Can you tell who won an argument by going back to work?**

## Why a post road

The [original brief](../vision.md) asks for a land worth learning, factions with practical reasons to exist, and skills earned from people who live there. The [desktop slice](vertical-slice.md) puts the pressure on one ford. [The Sundered Accord](case-study.md) took the opposite scale seriously. A ship could close a whole chapter to a player who lacked permission to board.

A big chart also gave the runner long intervals between decisions. A second set of destinations alone would have left the intervals intact. We kept the Accord’s roads and shipping lanes, put keepers at both ends, and asked what a traveller might need, carry or learn between them.

| Looking out from the original pier | Returning to the same spot |
| --- | --- |
| [![A ship reaches the old Wellcross pier](../media/tidebound/1191-lantern.jpg)](../media/tidebound/1191-lantern.jpg) | [![The tide clock, pennants and freight crates at the new pier](../media/tidebound/1198-lantern.jpg)](../media/tidebound/1198-lantern.jpg) |
| **0.0.1191** · The ship is a landmark until it leaves. | **0.0.1198** · The clock stays behind. Look up to check the hour of the next sailing. |

[Slide between the two builds](https://0xaell.github.io/Tervain/showcase/#compare) · [Camera positions and capture notes](../media/tidebound/SOURCES.md)

## Seven experiments, one journey

The links in the first column open the relevant editions. The last column is a design interpretation. Each edition still has its own code, controls and save format.

| Experiment | Try this | What carried forward |
| --- | --- | --- |
| [I · Bellwether Vale](https://0xaell.github.io/Tervain/) | Follow a resident over the ford and then come back at a different hour. | A place has a working day. In Millrest the hour determines whether a shift exists. |
| [II · The Grey Strand](https://0xaell.github.io/Tervain/v0.0.1150/) | Step into range at the signpost. Watch the enemy before committing to a strike. | In the new game a short, well-timed guard can open a counter. A held guard has a different payoff. |
| [III · Rillbank Commons](https://0xaell.github.io/Tervain/v0.0.1190/solo.html) | Bring timber to the bench and price a wagon. | One more bundle matters when you have to carry everything home. Kit can make room for two. |
| [IV · The Wandering Isle](https://0xaell.github.io/Tervain/v0.0.1189/) | Give Mallow a heading. Watch the shore move past the settlement. | A crossing can be a place to stand. Walk the deck while the packet moves. |
| [V · The Witness Roads](https://0xaell.github.io/Tervain/v0.0.1190/) | Reopen the broken crossing. See how a repair changes the available route. | Work in both affected towns gives the runner standing to propose a new division of water. |
| [VI · The Sundered Accord](https://0xaell.github.io/Tervain/v0.0.1191/) | Ask about the Concord, then walk to the gangway before collecting its six seals. | The ticket, the captain and the gangway must agree. The Tidebound keeps that rule. |
| [VII · The Tidebound](https://0xaell.github.io/Tervain/v0.0.1198/) | Mend a pennant. Take a friend to the mill. Go back a day later. | The experiment now connects work, travel, politics and the ending. |

[Six Journeys · 28 seconds](https://0xaell.github.io/Tervain/showcase/#six-journeys) · [Playable routes and development commands](editions.md) · [Original Accord portfolio](../media/portfolio/)

## The work you can see

| At the post | Inside the loft |
| --- | --- |
| [![Sella Marr and the runner beneath a red and ivory canopy](../media/tidebound/freight.jpg)](../media/tidebound/freight.jpg) | [![Interior of the sail loft, with balance and cargo](../media/tidebound/workroom.jpg)](../media/tidebound/workroom.jpg) |

**Start with a small favour.** Sella wants a pennant that can be seen through fog. Offer rush cord or a shift. Her post opens a workroom, a letter, somewhere to sleep and a way to send a parcel on. There are [25 keepers](../../v0.0.1198/src/data/houses.js) with different requests. Their [letters](../../v0.0.1198/src/data/measures.js) describe what a repair meant to someone who uses it.

**Make a promise the player can check.** Put individual brass weights on the scale. A shipment earns a stamp once the beam is level and the pack has room. The save keeps the exact weights you chose. A stamped bundle can help a household or be sold to a buyer. The first receipt for each of six trades contributes to the closing account.

**Give passers-by a reason to stop.** Each town draws up [rounds](../../v0.0.1198/src/sim/neighbours.js) along connected walkable streets. Ask [Tova on the day shift](../media/tidebound/day-reply.jpg) about freight. Buy a bundle, wait for [Tallis on the night watch](../media/tidebound/night-reply.jpg) and ask again. The answer comes from the counter’s live stock and prices.

**Make the longer path worth taking.** A cart can get you to a town quickly. On foot you can rest at a fire or learn a phrase at a stone. Forty-five stones teach 18 distinct phrases, three per shore. The same four notes appear as lights and sounds. A mistaken note lets you start again. Collect the verses and listen for another voice at the Moot.

| Learning a phrase | Bringing it to the Moot |
| --- | --- |
| [![Light rising from a stone among the fens](../media/tidebound/stones.jpg)](../media/tidebound/stones.jpg) | [![The broken bell and the six coloured seals on Moot Isle](../media/tidebound/moot.jpg)](../media/tidebound/moot.jpg) |

<details>
<summary>Follow the water decision into the simulation · includes story spoilers</summary>

The [choice](../../v0.0.1198/src/data/chronicle.json) belongs to the Charter chapter in Rillmarch. Work for the keepers in Rillford and Millrest before the vote to unlock the rota. The [post road](../../v0.0.1198/src/sim/posts.js) reads the result each time it computes a shift. The [wheel](../../v0.0.1198/src/view/millrace.js) and the post use the same result.

| Decision | Water available to the mill |
| --- | --- |
| No ruling yet | 06:00–18:00 on days one, three and six of each week |
| Keep the Wardens’ ledger | 06:00–12:00 every day |
| Open the sluice | All day and all night |
| Share the flow | 06:00–12:00 daily, plus 20:00–24:00 every third day |

The axle must also be sound. Willa’s brace pays four coins, Arno’s iron hub eight. A shift takes half an hour. The game checks how much time remains and whether you have already worked that day. The mill can still be turning after you have earned your share.

At the Moot, a runner with the six seals may read the Charter as written or amend it. The complete songs open a third reading that offers a seat to the post keepers. The ending looks back at individual settlements. You can set off again after the reading.

</details>

### Where the river went

We went upstream to film the water decision. A few steps off the bank, the runner began swimming through what looked like dry ground. The game knew how deep the Rill was. The river surface faced down and the camera could only see it from below.

[![Matching views of the riverbed before the repair and the working gate after it](../media/tidebound/rill.gif)](../media/tidebound/SOURCES.md#the-upper-rill)

Getting the [water](../../v0.0.1198/src/view/water.js) back in the picture answered one question and raised another. Where could a traveler stand to see the ruling take effect? The new [gatehouse](../../v0.0.1198/src/view/sluice.js) carries a ledger out over the river. Read it from the deck, then look down at the pinion and the shutter. The upstream gate follows the schedule even if the hub downstream is broken. That distinction gives the player a way to work out which problem to fix.

The two halves of this shot use the same clock and camera. We switched the ruling during capture to show the mechanism. During play, the council hears your case first. [Regression checks](../../v0.0.1198/tests/rill.test.js) cover the bank, gate, earlier saves and all 504 gathering sites.

### A book for the road

The runner can have a quest, a delivery and a lesson in mind at once. The compass has room for one immediate direction. An earlier journal said “Tracked” even when a map pin had taken over. The [field book](../../v0.0.1198/src/ui/ledger.js) now names the detour and offers to restore the quest. The itinerary uses the same route as the compass.

| [![The pack shows the price of a pair of sailcloth bundles](../media/tidebound/pack-freight.jpg)](../media/tidebound/pack-freight.jpg) | [![The journal shows the return route with all six seals in wax](../media/tidebound/six-seals.jpg)](../media/tidebound/six-seals.jpg) |
| --- | --- |
| **What is this cargo worth?** One bundle came from a shop and one from the workroom. Grouping them reveals the gain on the whole load. | **How do I get home?** From Lanternfen the runner needs a road, a ship and two more roads. The [seals](../../v0.0.1198/src/ui/engraving.js) carry the same marks as the songs. |

## What changed on the map

The [original coast](../../v0.0.1191/src/data/world.json) and [this one](../../v0.0.1198/src/data/world.json) use the same coordinate system. We constructed each edition’s world, counted its objects before the first step and measured the overland paths. The extent includes the sea. A scheduled crossing and a path between settlements have different jobs.

| At the start | The Sundered Accord | The Tidebound |
| --- | ---: | ---: |
| Chart extent | 32 × 24 km | 32 × 24 km |
| Settlements / scheduled routes | 25 / 9 | 25 / 9 |
| Authored characters / captains | 47 / 17 | 47 / 17 |
| Other residents | 204 | 334 |
| Gathering points / creature zones | 504 / 20 | 504 / 20 |
| Household posts / roadside stops in the new system | — | 25 / 224 |

There are 46 fires, 45 song sites, 45 cairns, 44 caches and 44 wells along 46.8 km of mapped roads. The [placement pass](../../v0.0.1198/src/sim/posts.js) checks the ground and nearby structures before accepting a position. The [road tests](../../v0.0.1198/tests/post-road.test.js) cover placement and commerce. Those counts show how many interactions are available. They cannot tell us how often a traveller will stop.

### Giving a route a silhouette

The new scene uses code-built stand-ins. Folds in a cloak, a shadow under a lifted heel and a guard timed to the incoming blow all have to read from the follow camera. At a distance, the relevant movement is larger. A flag bends, the clock turns, a wheel starts and the ship draws a wake.

| At sea | Above the pass |
| --- | --- |
| [![Blue sails seen from across the water](../media/tidebound/packet.jpg)](../media/tidebound/packet.jpg) | [![Brass rigging below a red sky barge](../media/tidebound/barge.jpg)](../media/tidebound/barge.jpg) |

The [figures](../../v0.0.1198/src/view/figures.js), [rigging](../../v0.0.1198/src/view/vessels.js) and [coast](../../v0.0.1198/src/view/headland.js) have separate animation code. The [title melody](../../v0.0.1198/src/audio-score.js) returns in the [short film](../media/tidebound/SOURCES.md). Each gesture, camera and musical cue can change before final art production.

### Keeping the road underfoot

A sprint up from Wellcross used to trigger the construction of a distant town in the middle of a step. [Town building](../../v0.0.1198/src/view/towns.js) now yields between streets and batches of geometry. A cart ride can still bring you to that town before the work is finished. In that case the builder picks up where it left off, so the street is ready when the curtain lifts.

The [landscape](../../v0.0.1198/src/view/land.js) used to ask for the height of the same point several times, once for the shape of the ground and again for its slope and colour. We checked 3,297 tiles before and after sharing samples. Geometry, colours, surface markings and the grid under the runner matched byte for byte. The [streaming tests](../../v0.0.1198/tests/streaming.test.js) check how tiles meet and what gets discarded as you move on.

The older, isometric **Bellwether Vale** hit a similar pause at its footbridge. Here the expensive work is painting the next strip of river. A [background worker](../../src/isometric/groundWorker.ts) prepares one tile at a time just beyond the camera. A turn or a jump across the world can make that tile irrelevant before it arrives. The renderer drops it. Browsers that block workers use the [same painter](../../src/isometric/groundRaster.ts) on the main thread.

The trout at that bridge once required a full-screen mask whenever a school swam into view. The [shoal check](../../src/isometric/shoalMask.ts) asks whether the **entire** fish stays underwater at the lowest point of the wave, given the current sluice setting. If a single pixel is uncertain, the game uses the original mask. This keeps the trout on the wet side of a moving bank. [Boundary tests](../../tests/isometric/shoalMask.test.ts) cover the sea, the pool, four channels and the gap between tiles.

[Compare the pixels in a test](../../tests/isometric/groundStream.test.ts) · [Run the bridge, loft and archery checks](../engineering/play-gate.md)

## A route through the source history

We followed the graph from [the foundation](https://github.com/0xAell/Tervain/commit/8a1726b5) to [the Studio integration](https://github.com/0xAell/Tervain/commit/418a97e34536d27bcf95ccc70d814f16d25ac638), the last build before this edition. On 19 December that checkout contained 4,403 distinct commits. We indexed their parents, subjects and changed paths. There were 1,197 mainline revisions, 1,068 other ancestors of main and 2,138 revisions on side branches.

The [revision archive](https://0xaell.github.io/Tervain/history/?view=all) lets you look up individual changes. For the study we read the source and decisions at the turning points below, replayed the seven playable editions and checked historical frames against their [release records](release-gallery.md). The counts include merges, tools and the separate research project. Only selected revisions were played.

| Mainline builds | What changed | Where to look |
| --- | --- | --- |
| 1–42 | The shore acquired depth, the forest hid the way into town, then hunters became suppliers. | [Jetty](https://0xaell.github.io/Tervain/showcase/#release-12) · [Deepwood](https://0xaell.github.io/Tervain/showcase/#release-17) · [Camp supply](https://github.com/0xAell/Tervain/commit/403e0825) |
| 43–805 | A large stretch of history concerns a separate research project. For Tervain, the practical boundary is which rules can be tested in its own game. | [Study boundaries](../../README.md#gothic-3-study-and-reconstruction) · [Arrow range](https://github.com/0xAell/Tervain/commit/9169c5e5) |
| 806–998 | Furnished houses made routines visible. Shade, wind, hand rigs and attachment points placed demands on the renderer. | [Supper](https://0xaell.github.io/Tervain/showcase/#release-837) · [Oak branches](https://github.com/0xAell/Tervain/commit/91a3c1f8) · [Hands](https://github.com/0xAell/Tervain/commit/a78b7cd1) |
| 999–1113 | The rules gained a path into a desktop engine. The browser team worked on preload, water and consistent frame delivery. | [Seed](https://github.com/0xAell/Tervain/commit/54fe5326) · [Preload](https://github.com/0xAell/Tervain/commit/e1052142) · [Water worker](https://github.com/0xAell/Tervain/commit/2f95836d) · [Frame pacing](https://github.com/0xAell/Tervain/commit/5a2a5f7b) |
| 1114–1150 | An overhead camera turned the river into a legible plan. Enterable houses, wages and combat made errands worth replaying. | [Houses](https://0xaell.github.io/Tervain/showcase/#release-1115) · [Wages](https://0xaell.github.io/Tervain/showcase/#release-1129) · [Stairs](https://0xaell.github.io/Tervain/showcase/#release-1131) · [Steel](https://0xaell.github.io/Tervain/showcase/#release-1144) |
| 1151–1191 | The experiments split into settlement economics, a moving island, hex travel and the Accord’s six shores. | [Punt](https://github.com/0xAell/Tervain/commit/1b8bfe86) · [Mallow](https://github.com/0xAell/Tervain/commit/9ab56d6d) · [Crossings](../../v0.0.1190/) · [Accord](https://github.com/0xAell/Tervain/commit/60c770ef) |
| 1192–1197 | Source names, historical tags and playable addresses were reconciled. A studio joined the archive. | [Version policy](versioning.md) · [Receipts](case-study.md) · [Studio](../engineering/asset-animation-studio.md) |
| 1198 | The Tidebound kept the Accord’s coastline. Households along the road put new demands on cargo space, time and the player’s loyalties. | [The game](https://0xaell.github.io/Tervain/v0.0.1198/) · [Initial build](https://github.com/0xAell/Tervain/commit/01d284d01ac7535b58e3e31b92d7d6a609f3b0a4) · [Field journal](../../v0.0.1198/README.md) |
| 1199 | Filming the mill exposed a gap between where the runner could swim and what the camera showed. The repair gave travelers a place to check their ruling at the source. | [The crossing](https://github.com/0xAell/Tervain/commit/e846bd8866813573a0f5b092e2771d6d85c33474) · [Release notes](milestones/0.0.1199.md) |

[Browse 50 illustrated builds](release-gallery.md) · [Search revisions](https://0xaell.github.io/Tervain/history/) · [Read the original decisions](../decisions.md) · [See the December review](review-2026-12.md)

## What still needs a player

The [campaign check](../../v0.0.1198/tests/campaign.mjs) plays 22 quests, recovers the 18 phrases and revisits the last choice from a save to test all three readings. It moves the runner near long-distance objectives. The [crossing check](../../v0.0.1198/tests/play.mjs) covers the gangway, deck, landing and save recovery. They can find a blocked chapter or a missed prompt. They skip much of the walking and cannot tell us how the long passages feel.

Give a first-time player one morning at Wellcross. Can they find Sella again without a marker? Can they predict the pay at the mill and explain why the wheel stopped? Ask them to point home from a moving deck. Record where they turn back or consult the map. These are the questions to take to a [desktop playtest](vertical-slice.md) before calling the slice 0.1.0.
