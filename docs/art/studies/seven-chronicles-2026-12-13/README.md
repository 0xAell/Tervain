# Seven-Chronicles Frame-by-Frame Study (Gothic 1–3, Risen 1–3 & The Witcher 3 Remastered) — 14 December 2026

**Status: deep empirical 12-video visual, atmospheric, systemic-UI, maritime-transit, and audio study backing Tervain `0.0.3`'s Six-Realms World, 3D Harbor Wharf & Sky-Barge Mooring Mast, 42-Quest Chronicle, Gothic 3 Character/Perks UI, Letterbox Cinematics, and Witcher 3 Remastered–Calibrated 3D Horizons & Sun-Shafts.**

This study inspects all **12 owner-supplied playthrough recordings** spanning **7 landmark open-world action RPGs** (`103.71` total hours, **`19,557,196` total frames**), pairing automated frame-accurate RGB/luminance/contrast/edge/audio telemetry with direct visual inspection of:
- **753 Tier 1 macro frames** across **24 contact sheets** (`228` 11-video survey samples + **`180` high-density 9.6-minute full-campaign *Witcher 3 Remastered* samples** across `3` act sheets + `345` *Gothic 3* samples), and
- **960 consecutive frame-by-frame images** across **30 micro-bursts** (`C01`–`C20` = `480` frames newly extracted here + `B01`–`B10` = `480` frames from the companion [Gothic 3 28.72h study](../gothic3-fullgame-2026-12-13/README.md)).

No copyrighted video frames, commercial textures, 3D meshes, scripts, or audio files are copied into the repository or shipped in Tervain builds.

---

## 1. Corpus Inventory & Three-Pass Empirical Coverage

| Series ID | Reference Title | Resolution & Rate | Duration | Total Frames | Tier 1 Macro Samples | Tier 2 Consecutive Bursts |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| `g1_remake` | *Gothic 1 Remake* (Part 1) | `1280 × 720 @ 60 fps` | `03:02:25` | `656,675` | `24` | `C01`, `C02`, `C13` (`72` frames) |
| `g2_main` | *Gothic II* (Full Main Quest) | `1280 × 720 @ 60 fps` | `08:52:27` | `1,916,839` | `36` | `C03`, `C04`, `C14` (`72` frames) |
| `g3_full` | *Gothic 3* (Full Game) | `1920 × 1080 @ 60 fps` | `28:43:27` | `6,204,433` | `345` | `B01`–`B10` (`480` frames) |
| `r1_p1..p6` | *Risen 1* (Parts 01–06 Finale) | `1280 × 540 @ 30 fps` | `26:19:44` | `2,843,541` | `72` | `C05`, `C06`, `C15` (`72` frames) |
| `r2_dark` | *Risen 2: Dark Waters* (Part 1) | `1280 × 720 @ 60 fps` | `03:15:55` | `705,313` | `24` | `C07`, `C08`, `C16` (`72` frames) |
| `r3_titan` | *Risen 3: Titan Lords* (Part 4) | `1280 × 720 @ 60 fps` | `04:37:53` | `1,000,394` | `24` | `C09`, `C10`, `C17` (`72` frames) |
| `w3_remaster` | *The Witcher 3 Remastered* (Full Game) | `1280 × 720 @ 60 fps` | `28:50:33` | `6,230,001` | `228` (`48 + 180`) | `C11`, `C12`, `C18`, `C19`, `C20` (`120` frames) |
| **Total** | **7 Titles (12 Recordings)** | **`30–60 fps`** | **`103:42:24`** | **`19,557,196`** | **`753`** | **`30` bursts (`960` frames)** |

Full sanitized machine-readable tables are archived in [`macro-summary-7-games.json`](macro-summary-7-games.json), [`w3-remastered-180-timeline.json`](w3-remastered-180-timeline.json), and [`bursts-480-frames.json`](bursts-480-frames.json).

---

## 2. Comparative Visual, Lighting, & Audio Telemetry (Tier 1 Survey)

| Series | Mean Luma | Contrast (`P95−P05`) | Warmth (`R−B`) | Saturation | Sky / Ground Split | Edge Density | Mean Audio RMS | Audio Spectral Tilt (`ZCR`) |
| :--- | ---: | ---: | ---: | ---: | :---: | ---: | ---: | ---: |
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

## 3. Deep 28.84-Hour *Witcher 3 Remastered* Timeline Analysis (`180` Samples Across 3 Act Sheets)

| Act Window (`w3-remastered-180-timeline.json`) | Samples | Inspected Biomes, Harbors, UI & Cinematography | Direct 3D & UI Translation in Tervain `0.0.3` |
| :--- | :---: | :--- | :--- |
| **Act I** (`00:01:00 – 09:35:00`) | `#000 – #059` | White Orchard golden orchards; dark-brass **Quest Tree & Character Perk Synergy Matrix** (`#010`, `#059`); Velen misty birch wetlands with shallow water reflections (`#051`, `#055`) and warm candlelit interiors (`#003`, `#032`). | **Gothic 3 × Witcher 3 Character & Perks Tab (`C` key)** with Learning Points (`LP`) & 12 color-coded Six-Realms Masteries; forward-scattered golden foliage sheen & crepuscular sun-shafts. |
| **Act II** (`09:36:00 – 19:15:00`) | `#060 – #119` | Sunlit brick-and-timber port streets & harbor cranes of Novigrad (`#075`, `#085`); full Character/Inventory paperdoll (`#092`); **wrecked tall-ship hulls & turquoise-slate sea stacks of Skellige fjords** (`#116`, `#117`). | **Physical 3D Sea-Wharf Pier, Sky-Barge Mooring Tower, & 3D Distant Horizon Ring (`WorldHorizon`)** that swaps sea-stacks, lighthouses, domes, volcanoes, atolls, and sky-spires per continent. |
| **Act III** (`19:16:00 – 28:49:00`) | `#120 – #179` | High-alpine Kaer Morhen snow crags & stone bastions (`#133`, `#135`); **multi-world biome travel** (`#163` ochre badlands → `#169` turquoise spire coast → `#177` alpine frost battle → `#178` campfire epilogue). | **3D Continent Envoy Outpost & Six-Lantern Concord Ring** physically transforming architecture, banners, monuments, and regional music whenever a vessel docks at a new continent. |

---

## 4. Consecutive 24-Frame (`16.67 ms`) Micro-Burst Findings (`C01`–`C20`)

| Burst ID | Source & Window | Direct Visual & Frame-to-Frame Findings | Metrics (`24` frames) | Tervain `0.0.3` System Built |
| :--- | :--- | :--- | :--- | :--- |
| **`C01`–`C02`** | *Gothic 1 Remake* (`00:25m`, `01:55m`) | Desaturated mossy slate cliffs, subtle dialogue breathing micro-motion, torchlit palisades, torn parchment colony map. | `luma 0.237`, `contrast 0.566` | **Ward-Basin** storm-slate atmosphere, runic dome horizon, and 6 camp/gallery quests. |
| **`C13`** | *Gothic 1 Remake* (`01:12:00`) | Volumetric fog shafts cutting across timber scaffolding, red camp banners, and torch posts during full sprint. | `contrast 0.610`, `max_delta 0.0490` | **Crepuscular sun-shaft sky bands** (`art.js`) + 3D Ward-Basin runic obelisk & ore-cart monument. |
| **`C03`–`C04`, `C14`** | *Gothic II* (`00:48m`, `04:15m`, `08:05m`) | Harbor barracks hierarchy, misty caravel deck sailing out of Khorinis, and subterranean dragon/crypt stonework. | `sat 0.706`, `audio -12.3 dBFS` | **Khorin Reach** 6-quest arc, **3D Caravel *HMS Bellwether*** physically docking at the Sea-Wharf, and Paladin/Hearth-Flame perks. |
| **`C05`–`C06`, `C15`** | *Risen 1* (`P1 01:12m`, `P6 01:10m`, `P3 02:15m`) | Dense hillside foliage, **blazing amber stained-glass sunbeams inside Volcano Monastery (`C15`)** with `2.35:1` letterbox bars, and glowing magma titan vaults. | `contrast 0.567`, `warmth +0.268` | **Caldera Isle** 6-quest arc, 3D volcanic crater horizon + Amber Crystal lectern, and **18 Widescreen Letterbox Cinematics**. |
| **`C07`–`C08`, `C16`** | *Risen 2* (`00:52m`, `02:18m`, `01:40m`) | Sun-bleached beaches, pirate captain head/brow gestures (`C16`), nautical compass rose, and full-island parchment sea chart. | `warmth +0.121`, `audio -18.1 dBFS` | **Pale Archipelagos** 6-quest arc, 3D corsair cannon bastion & coral altar, and interactive **Zoomable Regional Sub-Map** in `world-atlas.js`. |
| **`C09`–`C10`, `C17`** | *Risen 3* (`00:42m`, `02:50m`, `01:28m`) | Sunlit wooden galleon deck on open ocean (`contrast 0.660`), crepuscular dust-mote sunbeams across dock timber (`C17`), and twilight shadow-rifts. | `luma 0.344`, `max_delta 0.0404` | **Rift Isles** 6-quest arc, 3D floating crystal sky-spire horizon & silver-glass fog beacon, and regional musical modes. |
| **`C11`–`C12`, `C18`–`C20`** | *Witcher 3 Remastered* (`03:10m`–`21:10m`) | Golden-hour Velen foliage wind waves (`C11`), candlelit interior falloff (`C12`), crisp meadow/character rim light (`C18`), timber tavern warmth (`C19`), and alpine stone bastions (`C20`). | `warmth +0.235`, `contrast 0.557` | **Traveling wind-gust + sunward foliage sheen shader**, **3D multi-ridge aerial horizon ring**, and **location/time cinematic title cards**. |

---

## 5. Attribution and Rights

This study evaluates owner-supplied gameplay recordings for technical art, atmosphere, cinematography, and systems analysis:

- *Gothic 1 Remake*, *Gothic II*, *Gothic 3*, *Risen*, *Risen 2: Dark Waters*, and *Risen 3: Titan Lords* are © **THQ Nordic GmbH** (originally developed by **Piranha Bytes**; *Gothic 1 Remake* developed by **Alkimia Interactive**).
- *The Witcher 3: Wild Hunt* is © **CD PROJEKT S.A.**

Tervain and this empirical study are independent original works and are not affiliated with, sponsored by, or endorsed by THQ Nordic GmbH, Piranha Bytes, Alkimia Interactive, or CD PROJEKT S.A. All code, 3D geometry, shaders, continents, characters, quests, cinematics, and audio shipped in Tervain are original to Tervain or covered by the notices in [`LICENSE-SCOPE.md`](../../../../LICENSE-SCOPE.md) and [`NOTICE`](../../../../NOTICE).
