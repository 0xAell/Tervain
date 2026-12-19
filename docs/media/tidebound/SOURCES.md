# Tervain · The Tidebound

[Watch the film](https://0xaell.github.io/Tervain/showcase/#tidebound) · [MP4](tidebound.mp4) · [Captions](tidebound.vtt) · [Compare editions](https://0xaell.github.io/Tervain/showcase/#compare) · [Play the game](https://0xaell.github.io/Tervain/v0.0.1198/)

The film follows the Charter-Runner from the pier at Wellcross to the broken bell on Moot Isle. Its fourteen shots use the [0.0.1198 game](../../../v0.0.1198/). The interactive release also includes the rooms, characters, creatures, ships and scenery you see in the film.

| Time | What you see | Where to inspect it |
| --- | --- | --- |
| 00–08 | Approach the [tide clock](harbour.jpg) and run up the quay | [Coast](../../../v0.0.1198/src/view/headland.js) and [runner](../../../v0.0.1198/src/view/figures.js) |
| 08–16 | Sella’s [post](freight.jpg), then the brass balance in the [sail loft](workroom.jpg) | [Workrooms](../../../v0.0.1198/src/view/wayhouse.js) and [weights](../../../v0.0.1198/src/data/measures.js) |
| 16–23 | The [Millrest wheel](millrest.jpg) turns. A greyback closes in on the road. | [Mill](../../../v0.0.1198/src/view/millrace.js) and [weapons](../../../v0.0.1198/src/view/steel.js) |
| 23–34 | On deck and alongside a [packet](packet.jpg), then past a [sky barge](barge.jpg) | [Sail, envelope and crew](../../../v0.0.1198/src/view/vessels.js) |
| 34–40 | Halcyra’s evening market and the [singing stones](stones.jpg) | [Road](../../../v0.0.1198/src/sim/posts.js) and [responsive scenery](../../../v0.0.1198/src/view/postlife.js) |
| 40–50 | [The bell](moot.jpg), then back to [Wellcross](tidebound-poster.jpg) | [Moot](../../../v0.0.1198/src/view/moot.js) and [opening scene](../../../v0.0.1198/src/main.js) |

## How the footage was made

We captured 1,200 frames at 1920 × 1080 with the high picture setting, then encoded a 1280 × 720 H.264 film at 24 frames per second with stereo AAC. The [loop](tidebound.gif) is a shorter cut at 12 fps. The camera positions, hour, some quest states and departures were staged for the film. The game renders the movement and interactions. The sequence includes brief narrative titles drawn from or adapted from the [Chronicle](../../../v0.0.1198/src/data/chronicle.json). This is an edited trailer. Playback speed is independent of live rendering performance.

The music uses the game’s own [score](../../../v0.0.1198/src/audio-score.js), [strings](../../../v0.0.1198/src/audio-strings.js) and [synthesized instruments](../../../v0.0.1198/src/audio-voices.js). The title arrangement was rendered offline at 48 kHz. There is no recorded dialogue or sampled music. [Game credits](../../../v0.0.1198/public/credits.txt) · [Rights and scope](../../../LICENSE-SCOPE.md)

The [1280 × 640 share image](preview.jpg) uses the in-game [harbour view](harbour.jpg), the [compass](../../../v0.0.1198/public/tide.svg) and the same Fraunces and Nunito Sans families as the title screen.

## Reading the field book

The [outbound journal](field-journal.jpg) and [sailcloth quote](pack-freight.jpg) are frames from the [Wellcross playthrough](../../../v0.0.1198/tests/play.mjs). The [return journey](six-seals.jpg) comes from the [campaign check](../../../v0.0.1198/tests/campaign.mjs) after the eighteen melodies. These tests shorten the distances between encounters. The displayed clock records simulation time in those runs. The inventory, seals and route come from the running game. The [harbour illustration](../../../v0.0.1198/src/ui/wellcross.svg) is part of the book itself.

## Four comparisons

Both columns use high settings, the same world position, camera yaw, pitch, requested follow distance and in-game hour. The player faces the view. The HUD is hidden. The camera still responds to local obstructions and the games advance while each view settles.

| Location | The Sundered Accord | The Tidebound | Clock | Yaw, pitch in radians | Distance |
| --- | --- | --- | --- | --- | --- |
| End of the quay, looking out | [1191](1191-lantern.jpg) | [1198](1198-lantern.jpg) | 17:15 | −1.309, 0.210 | 5.4 m |
| Same point, looking inland | [1191](1191-quay.jpg) | [1198](1198-quay.jpg) | 08:18 | 1.833, 0.235 | 5.8 m |
| Wellcross plaza | [1191](1191-market.jpg) | [1198](1198-market.jpg) | 10:00 | −1.880, 0.295 | 6.0 m |
| Halcyra market | [1191](1191-arch.jpg) | [1198](1198-arch.jpg) | 17:51 | 1.200, 0.300 | 6.0 m |

The quay stands at x = −5833.168 m, z = 785.455 m in the east/south chart. The other two positions are the towns’ plaza and market anchors. [See them side by side](https://0xaell.github.io/Tervain/showcase/#compare).

## The Upper Rill

[![Two views of the same reach of river, with the bare bed at left and a raised sluice at right](rill.gif)](rill.gif)

These paired captures use the same camera path, clock and starting coordinates. On the [first build](https://github.com/0xAell/Tervain/tree/01d284d01ac7535b58e3e31b92d7d6a609f3b0a4/v0.0.1198), the simulation detected water but the river triangles faced the bed. The figure swam in apparently dry ground. The [repaired river](../../../v0.0.1198/src/view/water.js) is visible from above. The new [gatehouse](../../../v0.0.1198/src/view/sluice.js) and walkable deck share a [survey](../../../v0.0.1198/src/sim/sluice.js).

The camera moves for four seconds around one in the afternoon. The review tool switches from shared water to an open gate during the shot to show the mechanism. In normal play, each save records one ruling. Test the [river, banks, crossing and schedule](../../../v0.0.1198/tests/rill.test.js) with `node --test tests/rill.test.js` from the edition directory.
