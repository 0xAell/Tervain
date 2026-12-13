# Seven-Chronicles Frame-by-Frame Study (Gothic 1–3, Risen 1–3 & The Witcher 3 Remastered) — 13 December 2026

**Status: empirical multi-title visual, atmospheric, systemic, and audio study backing Tervain `0.0.3`'s Six-Realms World, Scheduled Maritime/Airship Transit, Letterbox Cinematics, and Next-Gen Atmosphere upgrade.**

This study inspects all **12 owner-supplied playthrough recordings** spanning **7 landmark open-world action RPGs** (`103.71` total hours, **`19,557,196` total frames**), pairing automated frame-accurate RGB/luminance/contrast/edge/audio telemetry with direct visual inspection of **573 macro frames** across **21 contact sheets** and **768 consecutive frame-by-frame images** across **22 micro-bursts** (`C01`–`C12` newly extracted here + `B01`–`B10` from the companion [Gothic 3 28.72h study](../gothic3-fullgame-2026-12-13/README.md)).

No copyrighted video frames, commercial textures, 3D meshes, scripts, or audio files are copied into the repository or shipped in Tervain builds.

---

## 1. Corpus Inventory & Two-Tier Empirical Method

| Series ID | Reference Title | Resolution & Rate | Duration | Total Frames | Tier 1 Macro Samples | Tier 2 Consecutive Bursts |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| `g1_remake` | *Gothic 1 Remake* (Part 1) | `1280 × 720 @ 60 fps` | `03:02:25` | `656,675` | `24` | `C01`, `C02` (`48` frames) |
| `g2_main` | *Gothic II* (Full Main Quest) | `1280 × 720 @ 60 fps` | `08:52:27` | `1,916,839` | `36` | `C03`, `C04` (`48` frames) |
| `g3_full` | *Gothic 3* (Full Game) | `1920 × 1080 @ 60 fps` | `28:43:27` | `6,204,433` | `345` | `B01`–`B10` (`480` frames) |
| `r1_p1..p6` | *Risen 1* (Parts 01–06 Finale) | `1280 × 540 @ 30 fps` | `26:19:44` | `2,843,541` | `72` | `C05`, `C06` (`48` frames) |
| `r2_dark` | *Risen 2: Dark Waters* (Part 1) | `1280 × 720 @ 60 fps` | `03:15:55` | `705,313` | `24` | `C07`, `C08` (`48` frames) |
| `r3_titan` | *Risen 3: Titan Lords* (Part 4) | `1280 × 720 @ 60 fps` | `04:37:53` | `1,000,394` | `24` | `C09`, `C10` (`48` frames) |
| `w3_remaster` | *The Witcher 3 Remastered* (Full Game) | `1280 × 720 @ 60 fps` | `28:50:33` | `6,230,001` | `48` | `C11`, `C12` (`48` frames) |
| **Total** | **7 Titles (12 Recordings)** | **`30–60 fps`** | **`103:42:24`** | **`19,557,196`** | **`573`** | **`22` bursts (`768` frames)** |

Full sanitized machine-readable tables are archived in [`macro-summary-7-games.json`](macro-summary-7-games.json) and [`bursts-288-frames.json`](bursts-288-frames.json).

---

## 2. Comparative Visual, Lighting, & Audio Telemetry (Tier 1 Survey)

| Series | Mean Luma | Contrast (`P95−P05`) | Warmth (`R−B`) | Saturation | Sky / Ground Split | Edge Density | Mean Audio RMS | Audio Spectral Tilt (`ZCR`) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `g1_remake` | `0.1735` | `0.3612` | `+0.0419` | `0.3374` | `0.182 / 0.154` | **`0.0959`** | `-46.27 dBFS` | `1004 Hz` |
| `g2_main` | `0.1022` | `0.2915` | `+0.0513` | `0.5407` | `0.103 / 0.102` | `0.0848` | `-22.75 dBFS` | `632 Hz` |
| `g3_full` | `0.2779` | `0.3960` | `+0.0539` | `0.0943`* | `0.312 / 0.244` | `0.0912` | `-35.04 dBFS` | `899 Hz` |
| `r1_p1..p6` (avg) | `0.1325` | `0.3309` | `+0.0703` | `0.4413` | `0.131 / 0.128` | `0.0675` | `-33.59 dBFS` | `1003 Hz` |
| `r1_p3` (Harbor/Monastery peak) | `0.1610` | **`0.4109`** | **`+0.1255`** | `0.5415` | `0.176 / 0.145` | `0.0883` | `-40.45 dBFS` | `807 Hz` |
| `r2_dark` | `0.1528` | `0.2587` | `+0.0663` | `0.4699` | `0.167 / 0.138` | `0.0578` | `-57.94 dBFS` | `647 Hz` |
| `r3_titan` | **`0.2130`** | `0.3517` | `+0.0588` | `0.4810` | `0.215 / 0.194` | `0.0876` | `-23.40 dBFS` | `810 Hz` |
| `w3_remaster` | `0.1382` | `0.2875` | `+0.0390` | `0.4654` | `0.156 / 0.126` | `0.0661` | `-31.85 dBFS` | `805 Hz` |

*\*Note: `g3_full` saturation was computed via RGB channel spread `(max−min)` in the earlier study, whereas the 11 new series use HSV saturation `(max−min)/max`.*

---

## 3. Direct Visual Inspection Notes & Consecutive 24-Frame Bursts (`C01`–`C12`)

| Burst ID | Source & Window | Direct Visual & Frame-to-Frame Findings | Metrics (`24` consecutive frames) | Engineering Translation into Tervain `0.0.3` |
| :--- | :--- | :--- | :--- | :--- |
| **`C01`** | *Gothic 1 Remake* (`00:25:00`) | Over-the-shoulder cliffside camp dialogue: desaturated slate rock walls, moss-muted palette, subtle shoulder/breathing micro-motion, parchment quest letters and hand-drawn torn continent map in UI. | `luma 0.2373`, `contrast 0.5662`, `max_delta 0.00282` | **Ward-Basin** biome profile (storm-slate sky, desaturated moss/ash haze, drifting storm-sparks) + parchment map visual grammar in `world-atlas.js`. |
| **`C02`** | *Gothic 1 Remake* (`01:55:00`) | Torchlit timber-palisade night patrol: warm fire pools carving into cool cobalt shadows; sparse low-edge UI leaving full frame visibility. | `luma 0.1269`, `contrast 0.4071`, `warmth +0.0208` | Strong warm-vs-cool practical light separation preserved across night transitions in `art.js`. |
| **`C03`** | *Gothic II* (`00:48:00`) | Harbor barracks interior dialogue: warm lantern key, clean top subtitle box, armor/guild identity readable immediately in silhouette. | `luma 0.0984`, `sat 0.7058`, `peak audio -12.28 dBFS` | **Khorin Reach** coastal mist & harbor faction hierarchy (Harbor Paladins, Free-Mercenaries, Hearth Circle) in `six-realms.js`. |
| **`C04`** | *Gothic II* (`04:15:00`) | Frontier pass & wooden caravel sailing through grey sea fog (macro tile #31): maritime voyage bridges island chapter directly to the mainland. | `luma 0.1073`, `contrast 0.3716`, `peak audio -15.82 dBFS` | **Caravel *HMS Bellwether*** scheduled maritime route connecting Mainland ↔ Khorin Reach ↔ Ward-Basin in `world-transit.js` & 3D `world-vessels.js`. |
| **`C05`** | *Risen 1* (`01:12:00`) | Dense coastal hillside traversal under warm filtered canopy light; automatic widescreen letterbox bars during story dialogue across Parts 1–5. | `luma 0.1474`, `max_delta 0.02287` | **Widescreen `2.35:1` Letterbox Cinematic Director** (`cinematics.js`) + **Caldera Isle** volcanic-amber biome profile. |
| **`C06`** | *Risen 1* (`01:10:00` Finale) | High-warmth volcanic temple vault (`warmth +0.2684`) punctuated by violet/emerald arcane crystal glows and rising embers. | `luma 0.1622`, `warmth +0.2684`, `sat 0.6890` | Rising ember micro-climate particulates & warm volcanic horizon scatter when traveling to **Caldera Isle**. |
| **`C07`** | *Risen 2* (`00:52:00`) | Candlelit harbor-port interior + macro sheet showing sun-washed tropical beaches, turquoise shallows, wooden taverns, nautical compass, and full-island sea chart. | `luma 0.1271`, `warmth +0.0724`, `max_delta 0.00289` | **Pale Archipelagos** sunlit turquoise-shallow biome profile, nautical compass rose & sea-lane charting in `world-atlas.js`. |
| **`C08`** | *Risen 2* (`02:18:00`) | Coastal jungle foliage under soft humid haze (`contrast 0.1464`, `sat 0.4731`) with bright torchlight framing paths at night. | `luma 0.0749`, `contrast 0.1464`, `sat 0.4731` | Humid sun-glint coastal particulate layer & *Saltwind Caravel* / *Black-Tide Brigantine* trade lanes. |
| **`C09`** | *Risen 3* (`00:42:00`) | Misty twilight harbor port & hand-painted parchment Sea Chart with crosshatched sea waves and crimson settlement routes. | `luma 0.1037`, `sat 0.4729`, `peak audio -12.13 dBFS` | Sea-chart bathymetry contours, island markers, and live moving ship icons on the **Six-Realms World Atlas**. |
| **`C10`** | *Risen 3* (`02:50:00`) | Sunlit wooden galleon deck sailing open azure sea (`contrast 0.6600`, `max_delta 0.04043`), mast shadows & rolling deck perspective + twilight Rift shadow-lands in macro tiles. | `luma 0.2281`, `contrast 0.6600`, `peak audio -7.88 dBFS` | **Rift Isles** twilight amethyst biome profile, animated sailing voyage cinematics, and 3D coastal vessel rigging. |
| **`C11`** | *The Witcher 3 Remastered* (`03:10:00`) | Sun-drenched Velen hillside stride: high golden-hour warmth (`+0.2351`), crisp dappled canopy shadow contrast (`0.5571`), rich vegetation saturation (`0.6992`), sweeping wind motion (`max_delta 0.04337`). | `luma 0.2944`, `warmth +0.2351`, `sat 0.6992` | **Witcher 3–grade traveling wind-gust wave modulation** on meadow grass (`scene.js`) + enhanced golden-hour Mie horizon scatter & volumetric cloud rim-lighting (`art.js`). |
| **`C12`** | *The Witcher 3 Remastered* (`18:40:00`) | Intimate candlelit interior & world map / regional title-card storytelling (`VELEN, NORTHERN TEMERIA / A FEW WEEKS LATER`, deep blue-grey multi-ridge aerial perspective, moonlit stormy ship voyage). | `luma 0.0969`, `warmth +0.1394`, `sat 0.7343` | **Regional Location & Time Title Cards** inside every Tervain voyage/story cinematic (`cinematics.js`) + dark-brass topographic continent atlas styling (`world-atlas.css`). |

---

## 4. Synthesis: The Four Pillars Translated into Tervain `0.0.3`

1. **Gothic 3 Systemic UI Backbone:** Transparent dark-slate/brass HUD, `0–100%` regional & faction standing bars across all six continents (`18` factions), unified chronicle quest log, and unencumbered world navigation.
2. **All Six Gothic / Risen Narrative Arcs Unified as Original Tervain Lore:** Six distinct continents connected by **6 cross-continent bridging quests**, **18 regional story quests**, and **12 widescreen letterbox cinematics** (`v0.0.3/src/six-realms.js`, `v0.0.3/src/cinematics.js`, `docs/world/six-realms-chronicle.md`).
3. **World-of-Warcraft–Style Continuous Scheduled Sea-Galleons & Sky-Barges:** Five live vessels (`3` Sea-Galleons, `2` Sky-Barges) running continuously on a deterministic real-time world clock with visible docking/boarding countdowns on the **Six-Realms World Atlas** (`v0.0.3/src/world-transit.js`, `v0.0.3/src/world-atlas.js`) plus live 3D Sky-Barge & Coastal Caravel silhouettes moving across Bellwether Vale (`v0.0.3/src/world-vessels.js`).
4. **Witcher 3 Remastered Visual Craft:** Per-continent dynamic atmospheric blending (sky dome zenith/horizon/cloud density/sun scatter, river water palette, and biome micro-climate particulates), traveling wind-gust grass waves, and dramatic location/time title cards in every cinematic.

---

## 5. Attribution and Rights

This study evaluates owner-supplied gameplay recordings for technical art, atmosphere, cinematography, and systems analysis:

- *Gothic 1 Remake*, *Gothic II*, *Gothic 3*, *Risen*, *Risen 2: Dark Waters*, and *Risen 3: Titan Lords* are © **THQ Nordic GmbH** (originally developed by **Piranha Bytes**; *Gothic 1 Remake* developed by **Alkimia Interactive**).
- *The Witcher 3: Wild Hunt* is © **CD PROJEKT S.A.**

Tervain and this empirical study are independent original works and are not affiliated with, sponsored by, or endorsed by THQ Nordic GmbH, Piranha Bytes, Alkimia Interactive, or CD PROJEKT S.A. All code, 3D geometry, shaders, continents, characters, quests, cinematics, and audio shipped in Tervain are original to Tervain or covered by the notices in [`LICENSE-SCOPE.md`](../../../../LICENSE-SCOPE.md) and [`NOTICE`](../../../../NOTICE).
