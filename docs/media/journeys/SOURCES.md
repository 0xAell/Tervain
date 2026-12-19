# Tervain · Six playable studies

The six browser editions were captured on 19 December 2026 from the public Tervain deployment. Names and milestones follow the [edition guide](https://github.com/0xAell/Tervain/blob/418a97e34536d27bcf95ccc70d814f16d25ac638/docs/production/editions.md). The Rillbank page identified its source as [418a97e3](https://github.com/0xAell/Tervain/commit/418a97e34536d27bcf95ccc70d814f16d25ac638). The other five pages did not expose that revision tag.

## Captions and play links

| Film time | Edition | Frame and caption |
| --- | --- | --- |
| 00:02–00:06 | [Bellwether Vale · 0.0.1146](https://0xaell.github.io/Tervain/) | [The traveler crosses Rillford’s wooden footbridge, with thatched roofs on one bank and a purple banner on the other.](bellwether-vale.jpg) |
| 00:06–00:10 | [The Grey Strand · 0.0.1150](https://0xaell.github.io/Tervain/v0.0.1150/) | [The Reaver meets three husks at the signpost above the wreck.](grey-strand.jpg) |
| 00:10–00:14 | [Rillbank Commons · 0.0.1188](https://0xaell.github.io/Tervain/v0.0.1190/solo.html) | [The player gathers timber beside the common workbench.](rillbank-commons.jpg) |
| 00:14–00:18 | [The Wandering Isle · 0.0.1189](https://0xaell.github.io/Tervain/v0.0.1189/) | [Mallow carries a lighthouse on its shell in the waters off Bellhaven.](wandering-isle.jpg) |
| 00:18–00:22 | [The Witness Roads · 0.0.1190](https://0xaell.github.io/Tervain/v0.0.1190/) | [The traveler reaches the broken bridge at Westbank, where a repair prompt appears.](witness-roads.jpg) |
| 00:22–00:26 | [The Sundered Accord · 0.0.1191](https://0xaell.github.io/Tervain/v0.0.1191/) | [The Highwind sky-barge climbs above the coast at Wellcross.](sundered-accord.jpg) |

## Footage and music

[Watch the film](six-journeys.mp4) · [Open the poster](six-journeys-poster.jpg) · [View the motion loop](six-journeys.gif) · [Descriptive captions](six-journeys.vtt)

All six stills retain the native game interface. The GIF samples one second from each edition in the same order. Each chapter of the film lasts four seconds. Its opening and closing titles use separate moving footage of Mallow with the interface hidden. The poster uses one frame from that title sequence. The titles and compass ornament are editorial graphics.

The games ran in muted headless Chromium at a 1280 × 720 viewport. Capture advanced the animation clock in 1/24-second steps to preserve movement through slow renders. This is an edited showcase and does not measure play performance. The two pixel-art games render internally at a lower resolution.

- Bellwether Vale uses the game’s positioning and pathfinding tools to start in Rillford and cross the bridge in afternoon light.
- The Grey Strand cuts between a run from the shore and a closer combat take. The zoom uses the game’s wheel control.
- Rillbank Commons runs through the separate solo entry in the 0.0.1190 package, with world seed 17392026. A right-click on standing timber starts the approach and harvest.
- The Wandering Isle uses the orbit and course controls. The Witness Roads uses movement and camera controls to reach the broken crossing.
- The Sundered Accord cuts from the Wellcross quay to the Highwind. The game’s capture tools select the camera, wait for the vessel, place the traveler aboard and advance to departure. The ship follows its simulated timetable. This passage is on the Highwind Lane, separate from the Charter-gated Moot ferry.

The film uses a newly synthesized stereo arrangement based on the melody and chords in [The Wandering Isle’s music module](https://github.com/0xAell/Tervain/blob/418a97e34536d27bcf95ccc70d814f16d25ac638/v0.0.1189/src/music.js). The edit adds synthesized strings, plucked tones, bells, wind and percussion. It contains no sampled recordings, live gameplay audio or spoken narration. Existing [media credits and terms](https://github.com/0xAell/Tervain/blob/418a97e34536d27bcf95ccc70d814f16d25ac638/LICENSE-SCOPE.md) apply to the game material.
