# Full-Game Gothic 3 Frame-by-Frame Study & 2026 Tervain Engineering Translation — 13 December 2026

**Status: empirical full-campaign study and active Tervain `0.0.1190` implementation record.** This study analyzes the owner-supplied complete playthrough recording (`Gothic-3-Full-Game-1080p60.mp4`, `1920 × 1080` VP9 at `60.00 fps`, `103,407.200 s` / `28h 43m 27.20s`, `6,204,432` frames; `48,000 Hz` stereo Opus audio) and translates its world-soul, kinetic timing, lighting, audio balance, and systemic town structure into original 2026 technology in Tervain (`v0.0.1190/`), while diagnosing and surpassing 2006 engine limitations.

---

## 1. Scope, Measurement Method, and Precision Boundary

To study a 28.72-hour (`6,204,432`-frame) recording rigorously without conflating automated telemetry with manual frame inspection, the analysis ran in two explicit tiers:

1. **Tier 1 — Full-Campaign 28.72-Hour Macro Survey ([`macro-timeline-345.csv`](macro-timeline-345.csv)):**
   - Sampled **345 evenly spaced timepoints** (`Δt = 300.0 s` / every 5 minutes from `00:00:10` to `28:40:10`), computing luminance (`mean_luma = 0.2779`), dynamic contrast (`P95 − P05 = 0.3960`), thermal color balance (`R − B = +0.0539`), saturation (`0.0943`), vertical sky/horizon/ground luminance split, Sobel edge density, and aligned `16 kHz` audio RMS (`-35.04 dBFS` mean) and zero-crossing spectral tilt (`898.8 Hz` mean).
   - Assembled all 345 frames into **10 visual contact sheets** (`35` frames per sheet) and manually inspected every sheet from opening splash to ending credits to map the exact regional, architectural, and systemic progression of the campaign.
2. **Tier 2 — Consecutive 60 fps (`16.667 ms`) Frame-by-Frame Micro-Bursts ([`bursts-480-frames.json`](bursts-480-frames.json)):**
   - Extracted **10 targeted 48-frame consecutive bursts** (`480` consecutive `1080p60` frames at exact `1/60 s = 16.667 ms` intervals, paired with frame-aligned `48,000 Hz` `800`-sample audio windows per frame) and manually inspected all 10 `8 × 6` frame-stepped contact strips across melee combat, meadow traversal, occupied Orc-human towns, golden-hour ridges, cavern handheld torchlight, diegetic workstations, dialogue/reputation flow, and snow/desert biomes.

No copyrighted Gothic 3 video frames, textures, or audio samples are copied into `public/` or shipped in Tervain builds.

---

## 2. Full 28.72-Hour Campaign Timeline Map (Tier 1 Survey)

| Time Window | Macro Samples | Region & Playable Progression Observed | Measured Atmosphere & Audio Signature |
| :--- | :--- | :--- | :--- |
| `00:00:10 – 00:45:10` | `#000 – #009` | Intro splash → **Ardea Liberation** (cobbled courtyard melee with allies vs. Orc garrison, post-fight town conversations, coastal cliff path & thatched hill cottages) | Cool coastal dusk/morning (`warmth -0.093..+0.054`), brisk melee peaks (`-4.25 dBFS`), sparse meadow wind (`-35.1 dBFS`). |
| `00:50:10 – 01:30:10` | `#010 – #018` | **Reddock Rebel Camp** (underground torchlit cavern arena, campfire spit roast, anvil smithing, golden-hour pine ridges & woodland caves) | Warm fire pools inside cool slate rock; dusk horizon scatter (`warmth +0.048`). |
| `01:35:10 – 02:50:10` | `#019 – #034` | **Cape Dun** (occupied cliffside port: Orc patrols alongside human mercenaries & bonded laborers, bubbling street cauldron, lighthouse slope, trade & reputation toasts) | Grounded earth/timber warmth (`+0.067`), readable social hierarchy along one climbing street. |
| `02:55:10 – 05:45:10` | `#035 – #069` | **Montera & Central Myrtana** (castle keep & inner courtyard, dirt arena, grain mill, dairy/wheat farms, tavern & storehouse porches, forest ruins) | Peak inhabited timber-and-cobble warmth (`+0.103`), continuous background NPC routines during dialogue. |
| `05:50:10 – 14:30:10` | `#070 – #174` | **Gotha, Vengard, Faring, Geldern, Silden & Trelis** (world map + 6-faction reputation ledger at `#076`, full skill matrix at `#129`, handheld cavern torch runs at `#147`, Orc Chieftain hall at `#155`) | Deep contrast between torchlit underground (`warmth +0.239`) and misty river/forest basins. |
| `14:35:10 – 20:20:10` | `#175 – #244` | **Nordmar Snowy Highlands** (high plank suspension bridges `#179`, Wolf/Fire/Hammer Clan timber halls `#188`, wolf companion treks `#202`, colossal molten Great Furnace `#219`) | Cold frost-blue aerial haze (`warmth -0.050`, high snow albedo `mean_luma 0.344`) punctuated by furnace/campfire amber. |
| `20:25:10 – 28:15:10` | `#245 – #339` | **Varant Desert Cities, Oases & Temples** (Mora Sul, Bakaresh, Braga, Ishtar, Al Shedim ruins, open-air sandstone whetstone & forge `#309`, alchemy benches `#333`, Zuben's palace `#338`) | Sun-bleached sandstone & ochre sand haze (`warmth +0.114`), deep awning shade, crisp distant tower silhouettes. |
| `28:20:10 – 28:40:10` | `#340 – #344` | **Xardas's Tower, Night Trek to the Portal & Ending Credits** | Indigo night torchlight resolving into painted epilogue and credits. |

---

## 3. Consecutive 60 fps (`16.67 ms`) Frame-by-Frame Findings (Tier 2 Bursts)

| Burst ID | Global Frames (`60 fps`) | Exact Phenomenon Measured Frame-by-Frame | Measured Metrics | Direct 2026 Tervain System Built |
| :--- | :--- | :--- | :--- | :--- |
| **`B01`** Ardea Courtyard Melee | `18,480 – 18,527` (`308.00s`) | Frames `0..15`: footwork engagement; Frames `16..26` (`183 ms` / `11 frames`): sword windup; Frames `27..33` (`117 ms`): slash arc & peak hit reaction at frame `32`; Frames `34..47`: damped camera orbit keeping allies & courtyard roofs framed. | `max_delta = 0.0875` at `f=18,512`; audio impact peak `-4.25 dBFS` | Whetstone honed-edge preparation (`+1` melee damage), hit-pause & damped combat camera framing in `v0.0.1190/client/Core/DndEncounter.cs` & `v0.0.1190/src/scene.js`. |
| **`B02`** Coastal Meadow Stride | `90,600 – 90,647` (`1510.00s`) | `24-frame` (`400 ms`) full footstep stride cycle climbing past a stone draw-well toward a high thatched gable; tall meadow grass parts visibly along the worn footpath. | Footfall peak `-13.57 dBFS` vs `-35.14 dBFS` wind bed (`21.6 dB` transient SNR) | Real-time vertex-shader **interactive grass parting (`heroFoot`)** around the Traveler's stride in `v0.0.1190/src/scene.js`. |
| **`B03`** Cape Dun Street & Cauldron | `378,600 – 378,647` (`6310.00s`) | Over-the-shoulder street dialogue framed past a cast-iron cauldron over live coals while Orcs and mercenaries hold distinct stations up the cobbled hill. | `warmth +0.0671`, steady camera hold (`delta 0.00062`), voice `-12.78 dBFS` | **3D Cast-Iron Tripod Street Cauldron** at the carters' hearth (`v0.0.1190/src/town-scene.js`) + distinct sculpted **3D Orc cultural silhouettes** (`v0.0.1190/src/living-vale.js`). |
| **`B04`** Golden Ridge Invocation | `252,600 – 252,647` (`4210.00s`) | Frames `16..47` (`517 ms`): two-handed spell cast with warm spark ring rising against anisotropic golden-peach horizon scatter and drifting cloud veils. | `mean_luma 0.290`, `warmth +0.0483`, quiet `-35.8 dBFS` dusk air | **Two-octave drifting FBM sky-dome clouds + anisotropic Mie solar horizon scatter** in `v0.0.1190/src/art.js`. |
| **`B05`** Canopy Pasture Shade | `2,736,600 – 2,736,647` (`45610.00s`) | Dialogue under dappled broadleaf canopy with livestock moving behind split-rail fencing and soft valley mist separating 3 ridge planes. | `warmth +0.0142`, voice peak `-4.89 dBFS` over `-25.73 dBFS` pasture bed | Multi-plane aerial horizon continuity and live wildlife/resident background continuity during dialogue. |
| **`B06`** Woodland Slope Melee *(2006 Defect Diagnosed)* | `702,600 – 702,647` (`11710.00s`) | Overhead chop (`frames 0..23`) into backhand recovery (`frames 38..47`), **but intervening tree foliage blocks ~60% of the combat view in frames `8..35`**. | `max_delta 0.0240`, blade clash `-4.38 dBFS` | **Surpassed in 2026:** Zero-draw-call **Bayer 4×4 screen-space dithered camera-to-hero cutaway (`heroOcclude`)** on trees and buildings (`v0.0.1190/src/art.js`, `v0.0.1190/src/models.js`). |
| **`B07`** Montera Porch & Patrol *(Positive + 2006 Defect)* | `828,600 – 828,647` (`13810.00s`) | Orc warrior & human mercenary patrolling together beside a burning wall-torch; **in frames `36..47`, a foreground porch timber sweeps across the lens and blinds the camera**. | `max_delta 0.0661` during post occlusion at `f=828,640` | **Surpassed in 2026:** `heroOcclude` cutaway prevents building/roof camera blindness while preserving timber mass; added **Settlement & Regional Standing** (`v0.0.1190/src/reputation.js`). |
| **`B08`** Nordmar Snow Bridge | `3,222,600 – 3,222,647` (`53710.00s`) | Hero and wolf companion crossing a narrow plank suspension bridge framed by dark snow-laden pines and cold blue valley mist. | Coldest thermal signature (`warmth -0.0498`), `mean_luma 0.3436` | **Rimeward Heights frost-crystal micro-climate particulates** (`#d6ecff` descending glints) along the Rimeward expedition ridge (`v0.0.1190/src/scene.js`). |
| **`B09`** Cavern Handheld Torch | `2,646,600 – 2,646,647` (`44110.00s`) | Off-hand burning pine-resin torch casting rich warm bounce across stone walls; **frames `28..47` show the flame tongue trailing backward opposite the hero's stride vector**. | Peak warmth (`+0.2389`) and `0.0892` flicker envelope | **Playable Handheld Pine-Resin Torch (`T` key / Camp Journal)** with 60fps velocity-trailing flame, rising embers, auto-stow during two-handed work, and dynamic point-light bounce (`v0.0.1190/src/handheld-torch.js`). |
| **`B10`** Varant Whetstone Yard | `5,562,600 – 5,562,647` (`92710.00s`) | Open-air timber-framed round sandstone whetstone wheel beside weapon racks and desert awnings in warm ochre air. | `warmth +0.1138`, dialogue/station audio `-8.21 dBFS` | **3D Sandstone Whetstone Stand** at the carters' yard (`v0.0.1190/src/town-scene.js`) + authoritative C# **`DndReadiness.HonedEdge`** (`v0.0.1190/client/Core/CombatTraining.cs`) + **Saltward ochre sand-mote micro-climate**. |

---

## 4. Audio Architecture Translation (345-Sample Spectral Profile)

Across all 28.72 hours of the playthrough, exploration audio averages **`-35.04 dBFS` RMS** with a warm **`898.8 Hz` zero-crossing spectral balance** — leaving `18–30 dB` of clean dynamic headroom so footsteps (`-13.6 dBFS`), dialogue (`-12.8..-4.9 dBFS`), and weapon impacts (`-4.25 dBFS`) land crisply without harsh high-frequency synth fatigue.

In `v0.0.1190/src/living-audio.js`, `ValeMusic` now synthesizes three distinct chamber-folk voices calibrated to that ~900 Hz acoustic profile:
1. **Warm bowed cello/viola sustain** (`940 Hz` resonant wood-body low-pass filter, `140 ms` bow attack, root + open-fifth harmonic drone),
2. **Plucked gut-string lute/harp arpeggios** (`13 ms` pluck transient decaying into warm low-order harmonics),
3. **Breath-softened wooden alto-flute phrases** (subtle `0.994 → 1.000` breath pitch settle on sustained notes), transitioning immediately to taut bowed ostinato on combat onset.

---

## 5. Attribution and Rights

This engineering study evaluates an owner-supplied playthrough recording of *Gothic 3*. **Gothic 3 is © THQ Nordic GmbH, developed by Piranha Bytes.** Tervain and this study are independent original works and are not affiliated with or endorsed by THQ Nordic GmbH or Piranha Bytes. All code, shaders, 3D geometry, rules, writing, and synthesized audio shipped in Tervain are original to Tervain or covered by their respective licenses in [`LICENSE-SCOPE.md`](../../../../LICENSE-SCOPE.md) and [`NOTICE`](../../../../NOTICE).
