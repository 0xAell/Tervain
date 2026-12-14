# Complete Pre-Alpha `0.0.x` Version & Experimentation Ledger (`0.0.1`–`0.0.1192`)

> **Tervain Portfolio Hub** · [Main Repository (`README.md`)](../../README.md) · [Playable `0.0.x` Prototype Catalog](editions.md) · [Version Policy](versioning.md) · [Architecture & AI R&D Case Study](case-study.md) · [Machine-Readable JSON Ledger](version-ledger.json)

Tervain has undergone **1,192+ mainline pre-alpha iterations** across **2,251+ git commits**, **1,013+ pull requests**, and **940 experimental branches**—spanning 3D WebGL canopy-physics worlds, isometric WebGL2 riverlands, 60 Hz Hollowmere action combat, C# / .NET WebAssembly BitCraft hex simulation, fifth-edition tactical RPG encounters, maritime sea-turtle bathymetry, and a 32 × 24 km Six-Realm charter voyage.

Earlier development phases experimented with overlapping version tags (`0.0.1`–`0.0.49`, rounds `a70`–`a170`, `0.1.0`–`0.1.27`, `0.2.1`, `0.3.1`–`0.3.31`, temporary `0.4`–`0.7` jumps, and an initial December 2026 five-slot `0.0.1`–`0.0.5` collapse). To eliminate every collision while keeping the entire project strictly on the **`0.0.x` pre-alpha line** (reserving **`0.1.0`** for the unified vertical slice), **every mainline build in repository history is assigned its deterministic chronological version `0.0.<N>`**, where `N = git rev-list --first-parent --count <commit>` on `main`.

---

## 1. Repository Experimentation Telemetry

| Metric | Verified Count | Scope & Provenance |
| :--- | :---: | :--- |
| **Canonical `0.0.x` Mainline Builds** | **`0.0.1` – `0.0.1192`** (`1,192` builds) | Every first-parent integration on `main` from foundation (`8a1726b5`, 29 Sep 2026) through `1e03a6c6` (14 Dec 2026), plus current integration `0.0.1193`. |
| **Total Git Graph Commits** | **`2,251+`** | Full commit DAG across merged feature, visual-audit, asset-generation, and simulation branches. |
| **Numbered Pull Requests** | **`1,013+`** | Multi-model agentic engineering, shader, C# WASM, narrative, 3D kit, audio, and CI verification PRs. |
| **Reconciled Historical Version Stamps** | **`117`** | Every historical `package.json` version bump and git tag mapped 1-to-1 onto its non-colliding `0.0.<N>` build below. |
| **Active Playable Browser Worlds** | **`6`** (`5` packages) | **`0.0.1146`** · **`0.0.1150`** · **`0.0.1188`** · **`0.0.1189`** · **`0.0.1190`** · **`0.0.1191`** — all live on GitHub Pages with isolated saves & zero-404 legacy redirects. |

---

## 2. Active Playable `0.0.x` Builds (Chronological Culmination)

Each playable prototype package and runtime title screen is stamped with the exact `0.0.<N>` mainline build at which its gameplay lineage culminated:

| Canonical Version | Edition & Focus | Culminating Mainline Commit | Directory & Entry | Live Route | Former / Archival Labels Reconciled |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **`0.0.1146`** | **Bellwether Vale** *(Isometric Riverlands & Port Seed)* | `d74e2fc9` (`PR #950`) | Root (`/`, [`src/isometric/`](../../src/isometric/)) | [`/Tervain/`](https://0xaell.github.io/Tervain/) · `/v0.0.1146/` | `0.1.4`–`0.1.27` (*Footwork* `0.0.1145`, *The Bell Road* `0.0.1146`), Dec 13 `0.0.1` |
| **`0.0.1150`** | **The Grey Strand** *(60 Hz Action Causeway)* | `67539228` (`PR #951`) | [`v0.0.1150/`](../../v0.0.1150/README.md) | [`/Tervain/v0.0.1150/`](https://0xaell.github.io/Tervain/v0.0.1150/) | `0.2.1` (`v0.2/`), Dec 13 `0.0.2` (`v0.0.2/`) |
| **`0.0.1188`** | **Rillbank Commons** *(Hex Homesteading & Waterway Sandbox)* | `1b8bfe86` (`PR #1004`) | [`v0.0.1190/solo.html`](../../v0.0.1190/README.md#rillbank-commons) | [`/Tervain/v0.0.1190/solo.html`](https://0xaell.github.io/Tervain/v0.0.1190/solo.html) · `/v0.0.1188/` | `0.3.x` Rillbank (`PRs #1002–#1004`), Dec 13 `0.0.3` (`solo.html`) |
| **`0.0.1189`** | **The Wandering Isle** *(Sea-Turtle Tidal Bell Voyage)* | `9ab56d6d` (`PR #1007`) | [`v0.0.1189/`](../../v0.0.1189/README.md) | [`/Tervain/v0.0.1189/`](https://0xaell.github.io/Tervain/v0.0.1189/) | `0.4.0` (`v0.4/`), Dec 13 `0.0.4` (`v0.0.4/`) |
| **`0.0.1190`** | **The Witness Roads** *(3D Hex RPG, Strict 5e Tactics & Six-Realms Atlas)* | `4914526c` (`PR #1010`) | [`v0.0.1190/`](../../v0.0.1190/README.md) (`index.html`) | [`/Tervain/v0.0.1190/`](https://0xaell.github.io/Tervain/v0.0.1190/) | `0.3.1`–`0.3.31` (`v0.3/`), rolled-back `0.4.0`–`0.7.2`, Dec 13 `0.0.3` (`v0.0.3/`) |
| **`0.0.1191`** | **The Sundered Accord** *(32 × 24 km Six-Realm Charter Voyage)* | `60c770ef` (`PR #1012`) | [`v0.0.1191/`](../../v0.0.1191/README.md) | [`/Tervain/v0.0.1191/`](https://0xaell.github.io/Tervain/v0.0.1191/) | Dec 14 `0.0.5` (`v0.0.5/`) |

---

## 3. Chronological Era Breakdown (`0.0.1` – `0.0.1192`)

| Era | Canonical `0.0.x` Range | Build Count | Dates | Major Systems, Models & Architectural Experiments |
| :--- | :---: | :---: | :---: | :--- |
| **I · Foundation & Early 3D Bellwether Coast** | `0.0.1` – `0.0.45` | **45** | 2026-09-29 → 2026-10-06 | Initial 3D Bellwether Vale coast, Lantern Point lighthouse, Temple Forest vigils, music-synchronized grove wisps, rigged Meshy cast, bow hunting, unified buoyancy water, and GPU blade grass (archival `0.0.1`–`0.0.13`). |
| **II · Multi-Agent Canopy, Physics & Reference-Engine Sweeps** | `0.0.46` – `0.0.836` | **791** | 2026-10-06 → 2026-10-12 | 791 mainline builds spanning rounds `a70`–`a125` (GPU draw-call cuts, interior furniture solvers, road banks, volumetric crowns, stride fitting) alongside isolated binary/CRT execution research. |
| **III · Generated Flora, Canopy Audits & Unreal 5.9 Port Seed** | `0.0.837` – `0.0.1082` | **246** | 2026-10-12 → 2026-11-18 | 246 mainline builds spanning procedural hero oaks/birches/pines/orchards (`a127`–`a170`, archival `0.0.14`–`0.0.49`), detached-canopy audits, lossless meshopt compression, and the engine-agnostic `src/core/` + Unreal Engine 5.9 C++ port seed (`0.0.962`). |
| **IV · Alderweir & Rillford 3D Valley Optimization** | `0.0.1083` – `0.0.1110` | **28** | 2026-11-18 → 2026-11-19 | 28 mainline 3D valley builds introducing Alderweir, Rillford motion reworks, `BatchedMesh` doors/cargo/scatter/settlement shells, worker-threaded water/wood texels, and zero-stall shader compilation (archival `0.1.0`–`0.1.3`). |
| **V · Isometric Bellwether Riverlands, Households & The Bell Road** | `0.0.1111` – `0.0.1149` | **39** | 2026-11-25 → 2026-12-05 | 39 mainline builds establishing the isometric WebGL2 pixel-art Bellwether Vale riverlands (`0.0.1111`), multi-floor walkable stairwells, Rapier 3D loose cargo, 12 voiced scheduled residents, directional archery, *Footwork* (`0.0.1145`), and *The Bell Road* (`0.0.1146`, archival `0.1.4`–`0.1.27`). |
| **VI · The Grey Strand — 60 Hz Hollowmere Action Causeway** | `0.0.1150` | **1** | 2026-12-05 | Integration of Hollowmere fixed-step 60 Hz melee/parry & frost action kits, relics, and checkpoints directly onto shared Bellwether Vale terrain and water (`0.0.1150`, archival `0.2.1`). |
| **VII · The Witness Roads 3D Hex RPG & Rillbank Commons Homesteading** | `0.0.1151` – `0.0.1188` | **38** | 2026-12-05 → 2026-12-07 | 38 mainline builds of the C# / .NET WebAssembly + BitCraft hex fork + Three.js RPG: river wading, strict SRD 5.1 hex combat (`1 pt/hex`), Insight enemy scouting, Persuasion villager cover, witness justice, 158 ElevenLabs lines, and *Rillbank Commons* (`0.0.1186`–`0.0.1188`) homesteading, caravan & reed-punt fishing. |
| **VIII · Maritime & Continental Synthesis — Wandering Isle, Six-Realms Atlas & Sundered Accord** | `0.0.1189` – `0.0.1192` | **4** | 2026-12-12 → 2026-12-14 | Multi-shore synthesis: *The Wandering Isle* sea-turtle tidal voyage (`0.0.1189`), Six-Realms World Atlas & 2026 shader/cutaway/torch pass in *The Witness Roads* (`0.0.1190`), *The Sundered Accord* 32 × 24 km Six-Realm charter voyage (`0.0.1191`), and portfolio showcase (`0.0.1192`). |

---

## 4. Historical Version & Tag Reconciliation Crosswalk

Every commit that previously bumped a `package.json` version or received a git tag is reconciled below to its unique canonical `0.0.<N>` build number:

| Canonical `0.0.x` | Commit | Date | PR | Former / Archival Label(s) | Release Note | Summary |
| :---: | :---: | :---: | :---: | :--- | :---: | :--- |
| **`0.0.2`** | `edffb5df` | 2026-09-29 | — | `0.1.0` | — | Add a playable Bellwether Vale prototype |
| **`0.0.3`** | `4bcc1804` | 2026-09-29 | — | `0.0.1` | — | Set version 0.0.1; add shared-asset loader, scene module contracts and a headless screenshot tool |
| **`0.0.7`** | `130f5a7a` | 2026-09-29 | — | `0.0.2` | — | Rebuild the presentation to the Gothic 3 direction (version 0.0.2) |
| **`0.0.12`** | `43154709` | 2026-09-30 | — | `0.0.4` | [0.0.4.md](releases/0.0.4.md) | Release Tervain 0.0.4: complete building geometry and coastal revision |
| **`0.0.13`** | `db2a356c` | 2026-09-30 | #4 | `0.0.5` | [0.0.5.md](releases/0.0.5.md) | Merge pull request #4 from ael-dev3/codex/0-0-5-templar-forest |
| **`0.0.17`** | `30c8f618` | 2026-09-30 | — | `tag:v0.0.5` | — | Prepare the approved 0.0.5 web release and retain distribution notices |
| **`0.0.18`** | `0dfc2292` | 2026-09-30 | #7 | `tag:v0.0.5-npc` | — | Merge pull request #7 from ael-dev3/claude/0-0-5-gothic-people |
| **`0.0.19`** | `8562eaff` | 2026-10-01 | #9 | `0.0.7` | [0.0.7.md](releases/0.0.7.md) | Merge PR #9: publish 0.0.7 and link the hosted prototype |
| **`0.0.20`** | `8c4110e7` | 2026-10-01 | #10 | `0.0.8` | [0.0.8.md](releases/0.0.8.md) | Merge PR #10: ship combined Tervain 0.0.8 |
| **`0.0.22`** | `1b6be3f9` | 2026-10-04 | #14 | `0.0.9` | [0.0.9.md](releases/0.0.9.md) | Merge pull request #14 from ael-dev3/codex/0-0-9-source-faithful-forest |
| **`0.0.27`** | `2b9355cc` | 2026-10-04 | #18 | `0.0.10` | [0.0.10.md](releases/0.0.10.md) | Merge pull request #18 from ael-dev3/codex/0-0-10-visuals-physics |
| **`0.0.39`** | `d8c32707` | 2026-10-06 | #32 | `0.0.12` | [0.0.12.md](releases/0.0.12.md) | Merge pull request #32 from ael-dev3/codex/0-0-12-meshy-biomes |
| **`0.0.41`** | `d5b84198` | 2026-10-06 | #34 | `0.0.13` | [0.0.13.md](releases/0.0.13.md) | Merge pull request #34 from ael-dev3/codex/bow-hunting-animals-2026-10-06 |
| **`0.0.837`** | `1d3987ae` | 2026-10-12 | #315 | `0.0.14` | [0.0.14.md](releases/0.0.14.md) | Merge pull request #315 from ael-dev3/claude/v0014 |
| **`0.0.855`** | `0b45a36a` | 2026-10-13 | #385 | `0.0.15` | [0.0.15.md](releases/0.0.15.md) | 0.0.15: shade and soft shadows, Gothic interiors, graded fields, bow clear of the shoulder; Sol #369–#383 (#385) |
| **`0.0.856`** | `9ab40b38` | 2026-10-13 | #437 | `0.0.16` | [0.0.16.md](releases/0.0.16.md) | 0.0.16: crowns, grass, residents, camera and the Air cuts; Sol #384–#430 (#437) |
| **`0.0.857`** | `5da27767` | 2026-10-14 | #447 | `0.0.17` | [0.0.17.md](releases/0.0.17.md) | 0.0.17: Continue at night draws the land and the hero again; Sol #442, #443 (#447) |
| **`0.0.858`** | `421d34b9` | 2026-10-14 | #458 | `0.0.18` | [0.0.18.md](releases/0.0.18.md) | 0.0.18: clean grass in motion, crowns on their boughs, no pop-in; Sol #431–#456 (#458) |
| **`0.0.859`** | `77c6866e` | 2026-10-17 | #610 | `0.0.19` | — | 0.0.19: hero oaks on slopes, bark seams, bow at rest, foliage and grass cost cuts; Sol #564–#624 (#610) |
| **`0.0.860`** | `b204654c` | 2026-10-17 | #631 | `0.0.20` | — | 0.0.20: the hero pine replaces the solitary pine; the play gate stops counting scripted moves as jumps (#631) |
| **`0.0.861`** | `570a8591` | 2026-10-17 | #632 | `0.0.21` | — | 0.0.21: the nocked arrow reads from the shoulder camera (#632) |
| **`0.0.863`** | `7884c88c` | 2026-10-17 | #640 | `0.0.22` | — | 0.0.22: keep the hero pine's lateral needle pads within 0.5 m of their limb (#640) |
| **`0.0.870`** | `63252c4d` | 2026-10-18 | #647 | `0.0.23` | — | 0.0.23: release record; today's merges (#637, #638, #630, #633, #636) (#647) |
| **`0.0.884`** | `77d489b0` | 2026-10-18 | #660 | `0.0.24` | — | 0.0.24: record and version (#657, #658, #659 performance merges) (#660) |
| **`0.0.887`** | `bd304388` | 2026-10-18 | #663 | `0.0.25` | — | 0.0.25: move detached oak clumps onto their nearest wood (no card removed) (#663) |
| **`0.0.888`** | `03d82c32` | 2026-10-18 | #665 | `0.0.26` | — | 0.0.26: one shared detached-clump rule for the generator and the canopy audit (#665) |
| **`0.0.889`** | `885436d7` | 2026-10-18 | #667 | `0.0.27` | — | 0.0.27: radius-gated oak clump snap (owner-approved triangle exception +5,000) (#667) |
| **`0.0.892`** | `98799da7` | 2026-10-18 | #669 | `0.0.28` | — | 0.0.28: cull orchard cards beyond the audit reach (no card moves) (#669) |
| **`0.0.895`** | `4b4982bf` | 2026-10-18 | #674 | `0.0.29` | — | 0.0.29: orchard culling matches the audit's world reach (#674) |
| **`0.0.905`** | `4dd0daea` | 2026-10-19 | #688 | `0.0.30` | — | 0.0.30: tree seating, bark cutouts and canopy audit witnesses (#684, #685, #686, #687) (#688) |
| **`0.0.907`** | `07570ab0` | 2026-10-19 | #689 | `0.0.31` | — | 0.0.31: restore the Tree32 support pass (#689) (#691) |
| **`0.0.908`** | `2def3b0e` | 2026-10-19 | #692 | `0.0.32` | — | 0.0.32: soft luminance cap on warm grass tips (pinned per-pixel check) (#692) |
| **`0.0.909`** | `b3177346` | 2026-10-19 | #693 | `0.0.33` | — | 0.0.33: revert the 0.0.32 grass tip cap (effect unverified; live-vs-live noise) (#693) |
| **`0.0.913`** | `d2c83271` | 2026-10-20 | #728 | `0.0.34` | — | 0.0.34: thin-needle audit evidence, birch twig roots, opaque bark cutouts (#694, #690, #686) (#728) |
| **`0.0.914`** | `15de8cc1` | 2026-10-20 | #732 | `0.0.35` | — | 0.0.35: grass tip cap in scene light (the 0.0.32 cap never acted) (#732) |
| **`0.0.924`** | `41a75420` | 2026-10-20 | #735 | `0.0.36` | — | 0.0.36: oak crowns hold to their wood (hero oaks 443 to 0 detached clumps) (#735) |
| **`0.0.926`** | `a42f11f6` | 2026-10-20 | #739 | `0.0.37` | — | 0.0.37: birch, fir and palm foliage holds to its wood (canopy gate passes with no baseline) (#739) |
| **`0.0.929`** | `cacffa06` | 2026-10-21 | #743 | `0.0.38` | — | 0.0.38: pop-in measured on live; furniture fades behind the windows (#743) |
| **`0.0.939`** | `3596f1e8` | 2026-10-21 | #752 | `0.0.39` | — | 0.0.39: hero oaks with real limbs and lobed crowns (#752) |
| **`0.0.940`** | `b2635c4c` | 2026-10-21 | #758 | `0.0.40` | — | 0.0.40: generated birches (#758) |
| **`0.0.941`** | `4749be77` | 2026-10-21 | #760 | `0.0.41` | — | 0.0.41: the floor under near grass takes the light the blades take (#760) |
| **`0.0.942`** | `c00be101` | 2026-10-21 | #761 | `0.0.42` | — | 0.0.42: real bark on the supplied broadleaves that had none (#761) |
| **`0.0.943`** | `9e1772a0` | 2026-10-21 | #763 | `0.0.43` | — | 0.0.43: generated bushes (#763) |
| **`0.0.949`** | `fcfd7996` | 2026-10-21 | #764 | `0.0.44` | — | 0.0.44: generated orchard trees (#764) |
| **`0.0.950`** | `0a9c0383` | 2026-10-21 | #766 | `0.0.45` | — | 0.0.45: the generated sentinel (#766) |
| **`0.0.955`** | `cb389782` | 2026-10-21 | #769 | `0.0.46` | — | 0.0.46: every broadleaf crown sways by its own limbs (#769) |
| **`0.0.956`** | `9cc35897` | 2026-10-21 | #771 | `0.0.47` | — | 0.0.47: crowns held by their wood at the middle and far levels too (#771) |
| **`0.0.961`** | `b13ce865` | 2026-10-21 | #773 | `0.0.48` | [0.0.48.md](releases/0.0.48.md) | 0.0.48: far crowns rebuilt like the nearer ones (#773) |
| **`0.0.1033`** | `1402a69c` | 2026-11-16 | #847 | `tag:v0.0.48` | — | Core: wading's numbers are tuning the port reads (#847) |
| **`0.0.1040`** | `62faaf1a` | 2026-11-16 | #854 | `0.0.49` | — | 0.0.49: the date palm's far trunk and a supplied oak's middle crown (#854) |
| **`0.0.1083`** | `de22ba64` | 2026-11-18 | #897 | `0.1.0` | — | Bring Alderweir to the valley in Tervain 0.1.0 (#897) |
| **`0.0.1084`** | `8780da3a` | 2026-11-18 | #899 | `0.1.1` | — | Rebuild the valley with original models and music for 0.1.1 (#899) |
| **`0.0.1086`** | `0b8b2fb0` | 2026-11-18 | #900 | `0.1.2` | — | Rillford, character motion and rendering in Tervain 0.1.2 (#900) |
| **`0.0.1091`** | `f750f132` | 2026-11-18 | #905 | `0.1.3` | — | Rework the Grey Strand and character movement in 0.1.3 (#905) |
| **`0.0.1114`** | `3ecc809e` | 2026-11-25 | — | `0.1.4` | [0.1.4.md](releases/0.1.4.md) | Release the isometric Bellwether riverlands as 0.1.4 |
| **`0.0.1115`** | `a4b60506` | 2026-11-25 | — | `0.1.5` | [0.1.5.md](releases/0.1.5.md) | Open the houses of Bellwether Vale in 0.1.5 |
| **`0.0.1116`** | `21b50a2c` | 2026-11-25 | — | `0.1.6` | [0.1.6.md](releases/0.1.6.md) | Give the ranger directional archery and hands-on fieldcraft |
| **`0.0.1118`** | `f68acce0` | 2026-11-25 | — | `tag:v0.1.6` | — | Keep the hunting guide explicit about protected companions |
| **`0.0.1119`** | `7399a68b` | 2026-11-25 | — | `0.1.7` | [0.1.7.md](releases/0.1.7.md) | Give Bellwether Vale its speaking cast and field soundtrack |
| **`0.0.1120`** | `051b4f97` | 2026-11-25 | — | `tag:v0.1.7` | — | Verify the size and provenance of every shipped audio file |
| **`0.0.1121`** | `2632b70c` | 2026-11-25 | — | `0.1.8` | [0.1.8.md](releases/0.1.8.md) | Build the high banks and raised halls of Bellwether Vale |
| **`0.0.1122`** | `2306c899` | 2026-11-25 | — | `0.1.9` | [0.1.9.md](releases/0.1.9.md) | Make loose objects physical throughout Bellwether Vale |
| **`0.0.1125`** | `3d9ad98d` | 2026-11-25 | — | `tag:v0.1.9` | — | Load the deployment parser only for deployment probes |
| **`0.0.1126`** | `7ef70cc1` | 2026-11-25 | — | `0.1.10` | [0.1.10.md](releases/0.1.10.md) | Keep interface prompts quiet and give indoor sounds room reflections |
| **`0.0.1127`** | `d7e45abd` | 2026-11-25 | — | `0.1.11` | [0.1.11.md](releases/0.1.11.md) | Limit spoken narration to in-world interactions |
| **`0.0.1128`** | `a04b6aec` | 2026-11-25 | — | `0.1.12` | [0.1.12.md](releases/0.1.12.md) | Make interface narration an opt-in spoken audio setting |
| **`0.0.1129`** | `db81a3ba` | 2026-11-25 | — | `tag:v0.1.12` | — | Give the wagon road work, wages and a local voice |
| **`0.0.1131`** | `51b6a5c4` | 2026-11-25 | — | `0.1.13` | [0.1.13.md](releases/0.1.13.md) | Build full-height walkable stairwells throughout the households |
| **`0.0.1132`** | `f9ca2413` | 2026-11-25 | — | `0.1.14` | [0.1.14.md](releases/0.1.14.md) | Reserve passage lanterns for buildings and floor changes |
| **`0.0.1133`** | `6441aa84` | 2026-11-25 | — | `0.1.15` | [0.1.15.md](releases/0.1.15.md) | Break waves against rocks and give waterways solid contacts |
| **`0.0.1134`** | `694df280` | 2026-11-25 | — | `0.1.16` | [0.1.16.md](releases/0.1.16.md) | Fly original Hegemony standards across Bellwether Vale |
| **`0.0.1135`** | `aa37d48f` | 2026-11-25 | — | `0.1.17` | [0.1.17.md](releases/0.1.17.md) | Keep trees clear of travel and water and survey the vale map |
| **`0.0.1136`** | `a24b0f18` | 2026-11-25 | — | `0.1.18` | [0.1.18.md](releases/0.1.18.md) | Keep loose-object motion tied to input and impacts |
| **`0.0.1137`** | `1cd80b53` | 2026-11-25 | — | `0.1.19` | [0.1.19.md](releases/0.1.19.md) | Animate the vale with travelling gusts and anchored cloth |
| **`0.0.1138`** | `55b09bd5` | 2026-11-25 | — | `tag:v0.1.19` | — | Prepare terrain before it scrolls into view |
| **`0.0.1139`** | `d3bc8f3e` | 2026-11-25 | — | `0.1.20` | [0.1.20.md](releases/0.1.20.md) | Animate the title, loading, and pause screens |
| **`0.0.1140`** | `fd42d7fe` | 2026-11-25 | — | `0.1.21` | [0.1.21.md](releases/0.1.21.md) | Restore the Hegemony crest and thin Vale placements |
| **`0.0.1141`** | `9a4e6208` | 2026-11-26 | — | `0.1.22` | [0.1.22.md](releases/0.1.22.md) | Bring light, footfalls and timed swordplay to the Vale |
| **`0.0.1142`** | `c4d2118f` | 2026-11-26 | — | `0.1.23` | [0.1.23.md](releases/0.1.23.md) | Tervain 0.1.23 — Stride and impact |
| **`0.0.1143`** | `32cc1170` | 2026-11-26 | — | `0.1.24` | [0.1.24.md](releases/0.1.24.md) | Tervain 0.1.24 — Village and woodland |
| **`0.0.1144`** | `dadf257b` | 2026-11-26 | — | `0.1.25` | [0.1.25.md](releases/0.1.25.md) | Tervain 0.1.25 — Steel at the ford |
| **`0.0.1145`** | `f17612ec` | 2026-11-26 | — | `0.1.26` | [0.1.26.md](releases/0.1.26.md) | Tervain 0.1.26 — Footwork |
| **`0.0.1146`** | `d74e2fc9` | 2026-12-05 | #950 | `0.1.27` | [0.1.27.md](releases/0.1.27.md) | Merge pull request #950 from 0xAell/patch/bell-road |
| **`0.0.1150`** | `67539228` | 2026-12-05 | #951 | `0.2.1 (v0.2)`, `0.3.1 (v0.3)` | — | Merge pull request #951 from 0xAell/v0.2/hollowmere-foundation |
| **`0.0.1151`** | `0157bcb4` | 2026-12-05 | #957 | `0.3.2 (v0.3)` | — | Merge pull request #957 from 0xAell/v0.3/rillford-people |
| **`0.0.1154`** | `b6071c93` | 2026-12-05 | #960 | `0.3.3 (v0.3)` | — | Merge pull request #960 from 0xAell/v0.3/vale-art-direction |
| **`0.0.1155`** | `aac83489` | 2026-12-05 | #961 | `0.3.4 (v0.3)` | — | Merge pull request #961 from 0xAell/v0.3/hex-frontier |
| **`0.0.1156`** | `2a370197` | 2026-12-05 | #962 | `0.3.5 (v0.3)` | — | Merge pull request #962 from 0xAell/v0.3/contextual-actions |
| **`0.0.1157`** | `e4059c17` | 2026-12-05 | #964 | `0.3.6 (v0.3)` | — | Merge pull request #964 from 0xAell/v0.3/scenery-clearance |
| **`0.0.1158`** | `234d891a` | 2026-12-05 | #965 | `0.3.7 (v0.3)` | — | Merge pull request #965 from 0xAell/v0.3/river-wading |
| **`0.0.1159`** | `6e94690a` | 2026-12-05 | #966 | `0.3.8 (v0.3)` | — | Merge pull request #966 from 0xAell/v0.3/simplify-audio-controls |
| **`0.0.1160`** | `158962b8` | 2026-12-05 | #967 | `0.3.9 (v0.3)` | — | Merge pull request #967 from 0xAell/v0.3/natural-lights |
| **`0.0.1161`** | `ec3d91d7` | 2026-12-05 | #968 | `0.3.10 (v0.3)` | — | Merge pull request #968 from 0xAell/v0.3/voices-of-the-vale |
| **`0.0.1162`** | `320794be` | 2026-12-05 | #969 | `0.3.11 (v0.3)` | — | Merge pull request #969 from 0xAell/v0.3/clean-dialogue |
| **`0.0.1163`** | `1f4eba2c` | 2026-12-05 | #971 | `0.3.12 (v0.3)` | — | Merge pull request #971 from 0xAell/v0.3/bitcraft-fieldwork |
| **`0.0.1164`** | `79a5e79f` | 2026-12-05 | #972 | `0.4.0 (v0.3)` | — | Merge pull request #972 from 0xAell/v0.4/turn-based-combat |
| **`0.0.1166`** | `c4fa59ab` | 2026-12-05 | #975 | `0.4.1 (v0.3)` | — | Merge pull request #975 from 0xAell/v0.4/warm-dialogue-audio |
| **`0.0.1167`** | `37cd379e` | 2026-12-05 | #976 | `0.4.2 (v0.3)` | — | Merge pull request #976 from 0xAell/release/vale-cohesion |
| **`0.0.1168`** | `90e14d89` | 2026-12-05 | #977 | `0.5.0 (v0.3)` | — | Merge pull request #977 from 0xAell/feature/vale-spellcraft |
| **`0.0.1169`** | `d9fae1e5` | 2026-12-05 | #978 | `0.6.0 (v0.3)` | — | Merge pull request #978 from 0xAell/feature/vale-residents |
| **`0.0.1170`** | `6682d4aa` | 2026-12-05 | #979 | `0.6.1 (v0.3)` | — | Merge pull request #979 from 0xAell/feature/vale-voice-and-foley |
| **`0.0.1171`** | `bc3b54bf` | 2026-12-05 | #980 | `0.6.2 (v0.3)` | — | Merge pull request #980 from 0xAell/feature/vale-action-colors |
| **`0.0.1172`** | `4a70b8e6` | 2026-12-05 | #981 | `0.7.0 (v0.3)` | — | Merge pull request #981 from 0xAell/feature/bitcraft-world-simulation |
| **`0.0.1173`** | `9e163795` | 2026-12-05 | #982 | `0.7.1 (v0.3)` | — | Merge pull request #982 from 0xAell/feature/rivervale-felling |
| **`0.0.1174`** | `16a3d218` | 2026-12-05 | #983 | `0.7.2 (v0.3)` | — | Merge pull request #983 from 0xAell/feature/clear-dialogue-hex-combat |
| **`0.0.1175`** | `5c7e1300` | 2026-12-05 | #984 | `0.3.13 (v0.3)` | — | Merge pull request #984 from 0xAell/fix/vale-witness-consequences |
| **`0.0.1176`** | `c8152fe4` | 2026-12-05 | #986 | `0.3.14 (v0.3)` | — | Merge pull request #986 from 0xAell/feature/rillford-first-town |
| **`0.0.1177`** | `c86f69a9` | 2026-12-05 | #988 | `0.3.15 (v0.3)` | — | Tervain 0.3.15 — Port BitCraft movement and work cadence (#988) |
| **`0.0.1179`** | `787ab5c9` | 2026-12-06 | #989 | `0.3.16 (v0.3)` | — | Tervain 0.3.16 — The Witness Roads (#989) |
| **`0.0.1180`** | `88572d2d` | 2026-12-06 | #990 | `0.3.17 (v0.3)` | — | Tervain 0.3.17 — Bell Night (#990) |
| **`0.0.1181`** | `a387fa19` | 2026-12-06 | #994 | `0.3.28 (v0.3)` | — | Merge pull request #994 from 0xAell/feature/tervain-geometry |
| **`0.0.1182`** | `7f300353` | 2026-12-06 | #996 | `0.3.29 (v0.3)` | — | Merge pull request #996 from 0xAell/feature/tervain-0.3.29-craft-feel |
| **`0.0.1183`** | `f0d1639f` | 2026-12-06 | #998 | `0.3.30 (v0.3)` | — | Merge pull request #998 from 0xAell/feature/tervain-0.3.30-ten-out-of-ten |
| **`0.0.1184`** | `21453f00` | 2026-12-06 | #999 | `0.3.31 (v0.3)` | — | Merge pull request #999 from 0xAell/feature/tervain-0.3.31-people-journal-polish |
| **`0.0.1189`** | `9ab56d6d` | 2026-12-12 | #1007 | `0.4.0 (v0.4)` | — | Tervain 0.4 · The Wandering Isle (#1007) |
| **`0.0.1190`** | `4914526c` | 2026-12-14 | #1010 | `0.0.1`, `0.0.2 (v0.0.2)`, `0.0.3 (v0.0.3)`, `0.0.4 (v0.0.4)` | — | Merge pull request #1010 from 0xAell/integration/tervain-realms-20261214 |
| **`0.0.1191`** | `60c770ef` | 2026-12-14 | #1012 | `0.0.5 (v0.0.5)` | — | Merge pull request #1012 from 0xAell/integration/sundered-accord-20261214 |

---

## 5. Complete Chronological `0.0.1` – `0.0.1192` Build Ledger

Expand any era below to inspect every individual `0.0.<N>` mainline build, commit hash, date, PR, lineage, and summary:

<details open>
<summary><b>I · Foundation & Early 3D Bellwether Coast (0.0.1–0.0.45)</b> — <code>45</code> builds (<code>0.0.1</code> to <code>0.0.45</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.1` | `8a1726b5` | 2026-09-29 | — | Repository Docs, CI & Tooling | — | docs: seed Tervain game foundation |
| `0.0.2` | `edffb5df` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | `0.1.0` | Add a playable Bellwether Vale prototype |
| `0.0.3` | `4bcc1804` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | `0.0.1` | Set version 0.0.1; add shared-asset loader, scene module contracts and a headless screenshot tool |
| `0.0.4` | `1949400a` | 2026-09-29 | — | Repository Docs, CI & Tooling | — | Document the shared Warpkeep asset import and add NOTICE |
| `0.0.5` | `38fe40c3` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | — | Archive the shared Warpkeep models outside the published folder |
| `0.0.6` | `3f5ff6f3` | 2026-09-29 | — | Repository Docs, CI & Tooling | — | Add the Grey Strand, Lantern Point and the shore road; carry the review fixes |
| `0.0.7` | `130f5a7a` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | `0.0.2` | Rebuild the presentation to the Gothic 3 direction (version 0.0.2) |
| `0.0.8` | `da4fead1` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | — | Fall back to an 8-bit grade target where half-float colour buffers are missing |
| `0.0.9` | `ea20a1ee` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | — | Add gulls, chimney smoke and three people who live on the coast |
| `0.0.10` | `a7cdfe36` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | — | Add the fishing camp's palisade, gate and watch platform |
| `0.0.11` | `835db143` | 2026-09-29 | — | Bellwether Vale (3D WebGL Prototype) | — | Warmer stone, broader knolls, modest bloom; fix a NaN ring at the lighthouse beam's far end |
| `0.0.12` | `43154709` | 2026-09-30 | — | Bellwether Vale (3D WebGL Prototype) | `0.0.4` | Release Tervain 0.0.4: complete building geometry and coastal revision |
| `0.0.13` | `db2a356c` | 2026-09-30 | #4 | Bellwether Vale (3D WebGL Prototype) | `0.0.5` | Merge pull request #4 from ael-dev3/codex/0-0-5-templar-forest |
| `0.0.14` | `3e842870` | 2026-09-30 | #5 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #5 from ael-dev3/codex/0-0-5-templar-forest |
| `0.0.15` | `18e33586` | 2026-09-30 | #6 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #6 from ael-dev3/codex/0-0-5-menu-score |
| `0.0.16` | `c5f7b5b2` | 2026-09-30 | #8 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #8 from ael-dev3/codex/0-0-5-menu-ships |
| `0.0.17` | `30c8f618` | 2026-09-30 | — | Repository Docs, CI & Tooling | `tag:v0.0.5` | Prepare the approved 0.0.5 web release and retain distribution notices |
| `0.0.18` | `0dfc2292` | 2026-09-30 | #7 | Bellwether Vale (3D WebGL Prototype) | `tag:v0.0.5-npc` | Merge pull request #7 from ael-dev3/claude/0-0-5-gothic-people |
| `0.0.19` | `8562eaff` | 2026-10-01 | #9 | Bellwether Vale (3D WebGL Prototype) | `0.0.7` | Merge PR #9: publish 0.0.7 and link the hosted prototype |
| `0.0.20` | `8c4110e7` | 2026-10-01 | #10 | Bellwether Vale (3D WebGL Prototype) | `0.0.8` | Merge PR #10: ship combined Tervain 0.0.8 |
| `0.0.21` | `d0dc8de1` | 2026-10-01 | — | Bellwether Vale (3D WebGL Prototype) | — | Keep About this build aligned with the 0.0.8 release |
| `0.0.22` | `1b6be3f9` | 2026-10-04 | #14 | Bellwether Vale (3D WebGL Prototype) | `0.0.9` | Merge pull request #14 from ael-dev3/codex/0-0-9-source-faithful-forest |
| `0.0.23` | `6e9faa8a` | 2026-10-04 | #15 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #15 from ael-dev3/codex/lighthouse-grounding-camera |
| `0.0.24` | `a1aab147` | 2026-10-04 | #16 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #16 from ael-dev3/codex/0-0-9-draw-continuity |
| `0.0.25` | `07ff2610` | 2026-10-04 | — | Reference Engine Study (Isolated) | — | Add separate Gothic 3 Ardea exploration page |
| `0.0.26` | `5760aa8a` | 2026-10-04 | #17 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #17 from ael-dev3/codex/0-0-9-falling-leaves |
| `0.0.27` | `2b9355cc` | 2026-10-04 | #18 | Bellwether Vale (3D WebGL Prototype) | `0.0.10` | Merge pull request #18 from ael-dev3/codex/0-0-10-visuals-physics |
| `0.0.28` | `e2597083` | 2026-10-04 | #19 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #19 from ael-dev3/codex/0-0-10-hero-animations |
| `0.0.29` | `5fe3c616` | 2026-10-04 | — | Reference Engine Study (Isolated) | — | Add native Gothic 3 motion and gameplay foundations |
| `0.0.30` | `8be6e1b5` | 2026-10-04 | #20 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #20 from ael-dev3/codex/0-0-10-sign-mount |
| `0.0.31` | `d3f105db` | 2026-10-04 | — | Reference Engine Study (Isolated) | — | Stream native Gothic 3 terrain and preserve original gameplay state |
| `0.0.32` | `d4135341` | 2026-10-04 | — | Reference Engine Study (Isolated) | — | Merge Claude Gothic 3 local-install study viewer |
| `0.0.33` | `173d28d0` | 2026-10-04 | — | Reference Engine Study (Isolated) | — | Review local Gothic viewer materials and document rebuilding steps |
| `0.0.34` | `44f4c288` | 2026-10-04 | — | Reference Engine Study (Isolated) | — | Bound archive range reads and correct Gothic material selectors |
| `0.0.35` | `d1f3ba6f` | 2026-10-04 | — | Bellwether Vale (3D WebGL Prototype) | — | Preserve latest Tervain coast and rock update |
| `0.0.36` | `834d45b6` | 2026-10-06 | #25 | Repository Docs, CI & Tooling | — | Merge pull request #25 from ael-dev3/license/polyform-noncommercial-scope |
| `0.0.37` | `72e2a399` | 2026-10-06 | #29 | Repository Docs, CI & Tooling | — | Merge pull request #29 from ael-dev3/codex/public-workflow-privacy |
| `0.0.38` | `54685623` | 2026-10-06 | #31 | Reference Engine Study (Isolated) | — | Merge pull request #31 from ael-dev3/codex/gothic3-gameplay-initialization |
| `0.0.39` | `d8c32707` | 2026-10-06 | #32 | Bellwether Vale (3D WebGL Prototype) | `0.0.12` | Merge pull request #32 from ael-dev3/codex/0-0-12-meshy-biomes |
| `0.0.40` | `c02e29c2` | 2026-10-06 | #33 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #33 from ael-dev3/codex/cc-asset-notices-2026-10-06 |
| `0.0.41` | `d5b84198` | 2026-10-06 | #34 | Bellwether Vale (3D WebGL Prototype) | `0.0.13` | Merge pull request #34 from ael-dev3/codex/bow-hunting-animals-2026-10-06 |
| `0.0.42` | `403e0825` | 2026-10-06 | #35 | Bellwether Vale (3D WebGL Prototype) | — | Make the hunter camp supply Rillford and move the mount to the caravan (#35) |
| `0.0.43` | `536af441` | 2026-10-06 | #36 | Bellwether Vale (3D WebGL Prototype) | — | Smooth resident movement, routines and animation transitions in 0.0.13 (#36) |
| `0.0.44` | `59854ed6` | 2026-10-06 | #37 | Bellwether Vale (3D WebGL Prototype) | — | Unify sea, streams and spring with swimming and buoyancy (#37) |
| `0.0.45` | `610619f4` | 2026-10-06 | #38 | Reference Engine Study (Isolated) | — | Connect source-backed Ardea inventory and Jack quest progression (#38) |

</details>

<details>
<summary><b>II · Multi-Agent Canopy, Physics & Reference-Engine Sweeps (0.0.46–0.0.836)</b> — <code>791</code> builds (<code>0.0.46</code> to <code>0.0.836</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.46` | `a021b8ae` | 2026-10-06 | #39 | Reference Engine Study (Isolated) | — | Schedule bandit death states and preserve native progression prefixes (#39) |
| `0.0.47` | `0a439f81` | 2026-10-06 | #40 | Reference Engine Study (Isolated) | — | Document Gothic rebuilding and retain original NPC read prefixes (#40) |
| `0.0.48` | `eec169d0` | 2026-10-06 | #41 | Reference Engine Study (Isolated) | — | Own shared Gothic runtime admins and document allocation prerequisites (#41) |
| `0.0.49` | `0681c98d` | 2026-10-06 | #44 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #44 from ael-dev3/codex/gothic3-reviewed-integration |
| `0.0.50` | `57c60dcd` | 2026-10-06 | #46 | Reference Engine Study (Isolated) | — | Merge pull request #46 from ael-dev3/codex/gothic3-crt-undname |
| `0.0.51` | `351bd200` | 2026-10-06 | #47 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #47 from ael-dev3/codex/gothic3-crt-bootstrap |
| `0.0.52` | `b408a48a` | 2026-10-07 | #48 | Reference Engine Study (Isolated) | — | Merge pull request #48 from ael-dev3/codex/gothic3-npc-navigation-owner |
| `0.0.53` | `60c38ff6` | 2026-10-07 | #49 | Reference Engine Study (Isolated) | — | Merge pull request #49 from ael-dev3/codex/gothic3-cstring-text-construction |
| `0.0.54` | `e903ab14` | 2026-10-07 | #50 | Reference Engine Study (Isolated) | — | Merge pull request #50 from ael-dev3/codex/gothic3-game-crt-ownership |
| `0.0.55` | `13b6739f` | 2026-10-07 | #51 | Reference Engine Study (Isolated) | — | Merge pull request #51 from ael-dev3/codex/gothic3-game-exit-table |
| `0.0.56` | `c52d16da` | 2026-10-07 | #52 | Reference Engine Study (Isolated) | — | Merge pull request #52 from ael-dev3/codex/gothic3-game-rtti-name |
| `0.0.57` | `28d85b7b` | 2026-10-07 | #53 | Reference Engine Study (Isolated) | — | Merge pull request #53 from ael-dev3/codex/gothic3-game-navigation-class-name-owner |
| `0.0.58` | `5f6af5a3` | 2026-10-07 | #54 | Reference Engine Study (Isolated) | — | Document Gothic rebuild and connect NPC runtime admins (#54) |
| `0.0.59` | `3b968ba5` | 2026-10-07 | #55 | Reference Engine Study (Isolated) | — | Extend NPC construction through Navigation contact callbacks (#55) |
| `0.0.60` | `dcc68c61` | 2026-10-07 | #56 | Reference Engine Study (Isolated) | — | Add source-driven Gothic 3 landmark rebuild (#56) |
| `0.0.61` | `5962466e` | 2026-10-07 | #57 | Reference Engine Study (Isolated) | — | Refresh Gothic 3 rebuild publication status (#57) |
| `0.0.62` | `99d4112c` | 2026-10-07 | #58 | Reference Engine Study (Isolated) | — | Model Gothic 3 ScriptAdmin lookup boundary (#58) |
| `0.0.63` | `34516bf6` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | Describe Gothic 3 rebuilding workflow [skip ci] |
| `0.0.64` | `5f530d41` | 2026-10-07 | #60 | Reference Engine Study (Isolated) | — | Rebuild Engine ModuleAdmin and input dispatcher owners (#60) |
| `0.0.65` | `f0398f84` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | Update Gothic 3 rebuilding guide publication record [skip ci] |
| `0.0.66` | `4c07e073` | 2026-10-07 | — | Repository Docs, CI & Tooling | — | Document illustrated Gothic 3 visual study and motion evidence [skip ci] |
| `0.0.67` | `53fe508e` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | Rebuild selected Gothic 3 ScriptAdmin static startup |
| `0.0.68` | `e908fc31` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | Describe the Gothic 3 rebuilding process [skip ci] |
| `0.0.69` | `f9d8b609` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | Gothic 3: own GUID text startup and document rebuilding checkpoint 101 |
| `0.0.70` | `87b90636` | 2026-10-07 | — | Bellwether Vale (3D WebGL Prototype) | — | Rework Tervain foliage with reviewed ownership and contact fixes |
| `0.0.71` | `be062db1` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | Own canonical Shared GUIDNull startup storage and callback |
| `0.0.72` | `af05f765` | 2026-10-07 | #68 | Reference Engine Study (Isolated) | — | Connect browser Game CRT attach prerequisites (#68) |
| `0.0.73` | `15dfc38a` | 2026-10-07 | #69 | Reference Engine Study (Isolated) | — | Continue Gothic 3 Game CRT process input and environment startup (#69) |
| `0.0.74` | `ef2bba53` | 2026-10-07 | #70 | Reference Engine Study (Isolated) | — | Gothic 3: retain I/O startup stack and SEH prolog (#70) |
| `0.0.75` | `c6f62d2c` | 2026-10-07 | — | Reference Engine Study (Isolated) | — | docs: clarify Gothic 3 rebuilding process and publication |
| `0.0.76` | `f3104224` | 2026-10-07 | #71 | Bellwether Vale (3D WebGL Prototype) | — | Polish hunting controls, save feedback and HUD updates (#71) |
| `0.0.77` | `9d8bbfb0` | 2026-10-07 | #72 | Reference Engine Study (Isolated) | — | Gothic 3: own startup-info writer and record rebuilding process (#72) |
| `0.0.78` | `ec3358ab` | 2026-10-07 | #73 | Bellwether Vale (3D WebGL Prototype) | — | Rework the residents: fitted joints, whole skin, body-fitted poses, real seats, tools and material surfaces (A63) (#73) |
| `0.0.79` | `b6cbd47e` | 2026-10-07 | #74 | Reference Engine Study (Isolated) | — | Own Gothic 3 calloc and first I/O block; document rebuilding (#74) |
| `0.0.80` | `acc3ddfc` | 2026-10-07 | #75 | Reference Engine Study (Isolated) | — | Merge pull request #75 from ael-dev3/codex/gothic3-standard-io-return |
| `0.0.81` | `25e631eb` | 2026-10-07 | #77 | Reference Engine Study (Isolated) | — | Complete Gothic 3 argument startup and document the rebuilding process (#77) |
| `0.0.82` | `e7b76100` | 2026-10-08 | #78 | Reference Engine Study (Isolated) | — | Merge pull request #78 from ael-dev3/codex/gothic3-rebuild-publication-docs |
| `0.0.83` | `6cabcafd` | 2026-10-08 | #79 | Reference Engine Study (Isolated) | — | Merge pull request #79 from ael-dev3/codex/gothic3-setenvp-runtime |
| `0.0.84` | `47f2e9a4` | 2026-10-08 | #80 | Reference Engine Study (Isolated) | — | Merge pull request #80 from ael-dev3/codex/gothic3-cinit-source-recovery |
| `0.0.85` | `7bf68496` | 2026-10-08 | #81 | Reference Engine Study (Isolated) | — | Merge pull request #81 from ael-dev3/codex/gothic3-cinit-runtime |
| `0.0.86` | `faf81d38` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture and read original property owner getter layouts |
| `0.0.87` | `245933f9` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Describe current Gothic 3 rebuilding process and publication status |
| `0.0.88` | `268b27ca` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Implement original property object and named factory constructors |
| `0.0.89` | `689ad9fd` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Preserve pointer identities through original template removal |
| `0.0.90` | `d464cf2b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Follow original signed-byte CString hashing for property registration |
| `0.0.91` | `09288418` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Implement original property table collision lookup and node insertion |
| `0.0.92` | `cf8b158b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct original property type buckets and capture singleton initialization |
| `0.0.93` | `57df3dcf` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Reconstruct original property table clear and bucket recreation |
| `0.0.94` | `80b7b29d` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Admit original four-byte pool for property registration wrappers |
| `0.0.95` | `caee84bf` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Reconstruct property singleton constructor allocation sequence |
| `0.0.96` | `a0b6e626` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own canonical SharedBase property singleton image storage |
| `0.0.97` | `7d384465` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-property-registry |
| `0.0.98` | `9faa7a5e` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Preserve original singleton destruction and map reset policies |
| `0.0.99` | `5137fea5` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own canonical property singleton getter and selected shutdown callback |
| `0.0.100` | `c61e4850` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Describe Gothic 3 reconstruction workflow and current boundaries |
| `0.0.101` | `65c55350` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own original Arena class-name cache and CString allocator dependencies |
| `0.0.102` | `44539a6b` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-property-singleton |
| `0.0.103` | `73589c46` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original Arena type singleton and cleanup dependencies |
| `0.0.104` | `308cac4e` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own original Arena type registration and property object cleanup |
| `0.0.105` | `f2e1df7b` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-arena-type |
| `0.0.106` | `4d8395d2` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original Arena property lookup and registration dependencies |
| `0.0.107` | `386163a4` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original Arena Status descriptor dispatch and Create dependencies |
| `0.0.108` | `12b85eec` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Verify Arena property source hashes and Status descriptor dispatch |
| `0.0.109` | `6653460d` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Pin original Status container RTTI cache and cleanup bytes |
| `0.0.110` | `c2e05803` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Admit actual Game Status image storage and separate RTTI owner |
| `0.0.111` | `74179b03` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own Status class-name cache through original template demangler boundary |
| `0.0.112` | `0c39fb99` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Remove unused Status fixture helpers |
| `0.0.113` | `37a2a948` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original Game template demangler scope and argument routines |
| `0.0.114` | `1aac48cc` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original template-name local table and identifier prefix |
| `0.0.115` | `c6fdf0ce` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Complete source-owned Status enum template name and cleanup registration |
| `0.0.116` | `7f619090` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Cover Status name cache partial failure and independent lifetime |
| `0.0.117` | `672fcf23` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Admit original first Arena initializer and descriptor constants |
| `0.0.118` | `bc222f88` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct original first Arena Status property initializer prefix |
| `0.0.119` | `87861258` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute cold Status Create dispatch and original property lookup |
| `0.0.120` | `55a62479` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Register actual Arena Status descriptor through original diagnostic boundary |
| `0.0.121` | `8d97ea17` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover property registration diagnostic TLS and formatter dependencies |
| `0.0.122` | `abe842e2` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original diagnostic output formatter for Status registration |
| `0.0.123` | `3dbc6f9e` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Document published Arena type and current Status initializer boundary |
| `0.0.124` | `8d524a3a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover separate SharedBase formatter locale and thread dependencies |
| `0.0.125` | `73d400a0` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-arena-property-initializer |
| `0.0.126` | `70308c11` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover SharedBase lower thread getter and storage-provider dependencies |
| `0.0.127` | `88219f26` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own virtual SharedBase static TLS template and debug buffer per selected thread |
| `0.0.128` | `7ea46bc0` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Validate retained TLS root arrays while allowing canonical subviews |
| `0.0.129` | `9152cebc` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original TLS index image and empty callback table |
| `0.0.130` | `3a807d81` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Connect property diagnostic to thread TLS and original vsprintf FILE prefix |
| `0.0.131` | `32edbe1e` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-diagnostic-thread |
| `0.0.132` | `9f1ad3ca` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover independent SharedBase CRT startup and cold globals |
| `0.0.133` | `9d94f52c` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Implement independent original SharedBase security cookie initializer |
| `0.0.134` | `2bf32d87` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-bootstrap |
| `0.0.135` | `213084d1` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own original SharedBase version detection and modern CRT heap creation |
| `0.0.136` | `9b038698` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-heap |
| `0.0.137` | `a6569b62` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Follow original SharedBase thread procedure lookup and getter TLS publication |
| `0.0.138` | `841e159e` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-thread |
| `0.0.139` | `47c8c4c4` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Complete original SharedBase pointer-slot initialization and thread procedure encoding |
| `0.0.140` | `72f6fbae` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original SharedBase lock table and section resolver dependencies |
| `0.0.141` | `ef2035c6` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record confirmed heap deployment and pending SharedBase lock startup |
| `0.0.142` | `560b7835` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original omitted critical-section exception filter and handler bytes |
| `0.0.143` | `10c58d01` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Initialize original SharedBase static sections and preserve source allocation exception branch |
| `0.0.144` | `0e98d632` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-locks |
| `0.0.145` | `0f1b353f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover independent SharedBase calloc and retry state for PTD startup |
| `0.0.146` | `aa654976` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Document Gothic 3 rebuilding process and current startup boundaries |
| `0.0.147` | `888ce5fb` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Allocate original SharedBase thread index with canonical FLS destructor admission |
| `0.0.148` | `0a948ce4` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Install SharedBase heap-backed PTD and recover its original locale initialization dependencies |
| `0.0.149` | `b65d2f0a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Initialize original SharedBase PTD locale references and return mtinit with actual thread ID |
| `0.0.150` | `b4d2d3dd` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record deployed locks and local SharedBase PTD initialization scope |
| `0.0.151` | `23741f30` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-ptd |
| `0.0.152` | `241793b1` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Traverse original SharedBase RTC initializer table before command-line acquisition |
| `0.0.153` | `99a2b20b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Acquire original SharedBase command-line pointer through canonical process-input endpoint |
| `0.0.154` | `6f01287b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original SharedBase environment allocator, errno, free and memcpy dependencies |
| `0.0.155` | `df153909` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Read and convert original SharedBase wide environment into its canonical heap allocation |
| `0.0.156` | `38444047` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover SharedBase errno PTD lookup and original ANSI memcpy dispatch evidence |
| `0.0.157` | `c916972b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Preserve SharedBase errno lookup and cleanup on environment allocation failure |
| `0.0.158` | `458dbc8e` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Copy original SharedBase ANSI environment using source DWORD and tail dispatch |
| `0.0.159` | `cbddb01a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original SharedBase I/O initialization and independent descriptor globals |
| `0.0.160` | `86ad611f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record deployed PTD checkpoint and current environment rebuilding boundary |
| `0.0.161` | `bee7f606` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-rtc |
| `0.0.162` | `f4d82c34` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase startup-info writer grant and original I/O descriptor allocation |
| `0.0.163` | `f4898b27` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Complete selected SharedBase standard descriptors with canonical HANDLE API grants |
| `0.0.164` | `2e55f552` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover SharedBase argument parser and independent multibyte initialization dependencies |
| `0.0.165` | `f7f69311` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record deployed environment setup and local SharedBase I/O continuation |
| `0.0.166` | `f0a7e2ed` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-io |
| `0.0.167` | `708bffb2` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase multibyte record and warm argument startup prefix |
| `0.0.168` | `079f24b9` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Follow SharedBase locale update and original multibyte allocation |
| `0.0.169` | `636c33e4` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-crt-multibyte |
| `0.0.170` | `6b8b2485` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Follow original SharedBase single-byte configuration prefix |
| `0.0.171` | `69e1b226` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-multibyte-config |
| `0.0.172` | `e35a9d6d` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Follow original SharedBase Unicode classification query |
| `0.0.173` | `907df893` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-case-mapping |
| `0.0.174` | `62f1a7d5` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase direct helper stack and selected aligned allocation |
| `0.0.175` | `736c5ad0` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-stack-probe |
| `0.0.176` | `626ae9c7` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Follow original SharedBase wide temporary memset |
| `0.0.177` | `4503aada` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-classification-fill |
| `0.0.178` | `b1193d4a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Complete SharedBase classification and checked helper return |
| `0.0.179` | `a34cbd04` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-classification-return |
| `0.0.180` | `346c2bde` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Complete original SharedBase lower and upper case mapping |
| `0.0.181` | `5f4f096c` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-case-mapping-return |
| `0.0.182` | `6d349d56` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record completed classification deployment |
| `0.0.183` | `db079834` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase enclosing case frame and wrapper returns |
| `0.0.184` | `164f28df` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-case-enclosing-frame |
| `0.0.185` | `13bf731c` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Document source requirements for SharedBase configuration frame |
| `0.0.186` | `8920a736` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase configuration frame and cookie return |
| `0.0.187` | `ba3fafc1` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-configuration-frame |
| `0.0.188` | `e570497a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase setmbcp SEH parent and configuration handoff |
| `0.0.189` | `48d3aa1b` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-setmbcp-frame |
| `0.0.190` | `514141c0` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Install SharedBase multibyte candidate and return through SEH |
| `0.0.191` | `f8c576d7` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-setmbcp-install |
| `0.0.192` | `69f1c7cb` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Own SharedBase setargv frame and document rebuild progress |
| `0.0.193` | `b4c72d1c` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-argv-module-name |
| `0.0.194` | `600c1e0c` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase command-line counting pass |
| `0.0.195` | `04301053` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-argv-parser |
| `0.0.196` | `bf0c73f0` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Fill SharedBase argv and return to environment startup |
| `0.0.197` | `edca2801` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-argv-fill |
| `0.0.198` | `ec507631` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Build SharedBase environment vector and return to initializer startup |
| `0.0.199` | `fb9cb636` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-setenvp |
| `0.0.200` | `feefcc78` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Document repeatable Gothic 3 rebuilding process and remaining work |
| `0.0.201` | `fb3859da` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture SharedBase initializer tables and recover missing callback bodies |
| `0.0.202` | `05b984ef` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-initializer-evidence |
| `0.0.203` | `ba1b9ca5` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Enter SharedBase cinit and install floating-point conversion addresses |
| `0.0.204` | `01b7d026` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute SharedBase division erratum query through owned imports |
| `0.0.205` | `810bf19f` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-division-query |
| `0.0.206` | `7fffe275` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Clear retained x87 exceptions and return SharedBase floating point hook |
| `0.0.207` | `1dea585c` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-fnclex |
| `0.0.208` | `b86213bf` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original pointer encoder availability and TLS lookup evidence |
| `0.0.209` | `15df778b` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-pointer-codec |
| `0.0.210` | `0ffa6eea` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record validated pointer encoder evidence and initializer merge |
| `0.0.211` | `e2f7785f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute cached SharedBase pointer encoder and return conversion table initialization |
| `0.0.212` | `a7359637` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Traverse SharedBase error table and initialize encoded exit storage |
| `0.0.213` | `9318ee6c` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-error-table |
| `0.0.214` | `81692a34` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Return initialized multibyte callback and enter original processor probe |
| `0.0.215` | `8e4ecd9d` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-processor-probe |
| `0.0.216` | `84ff59e1` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original processor exception-frame helpers and scope evidence |
| `0.0.217` | `6c785e29` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Recover original processor exception filter and handler bytes |
| `0.0.218` | `0fecaa32` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record validated processor exception evidence and probe-entry merge |
| `0.0.219` | `f7652eb5` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-processor-frame-source |
| `0.0.220` | `9c9be218` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Explain Gothic rebuilding workflow and current supported scope |
| `0.0.221` | `45b03fe5` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase CPU and normal SIMD probe |
| `0.0.222` | `0108e855` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-cpu-probe |
| `0.0.223` | `6c90dda5` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase stdio initializer and error-table return |
| `0.0.224` | `6efcd651` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-stdio-initializer |
| `0.0.225` | `a87243c7` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase RTC exit registration |
| `0.0.226` | `6e25a82a` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-onexit |
| `0.0.227` | `fcc6db3a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute leading SharedBase void-table registrations |
| `0.0.228` | `bfc87a8e` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-void-registration |
| `0.0.229` | `b604f6fc` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase static critical-section initializer |
| `0.0.230` | `1467f608` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-static-section |
| `0.0.231` | `d63a34a3` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute SharedBase static value and following exit registrations |
| `0.0.232` | `e9d3988b` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-static-values |
| `0.0.233` | `6a5704ff` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase Root CString construction prefix |
| `0.0.234` | `1061cebc` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-root-constructor |
| `0.0.235` | `f4e8e5ba` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original MemoryAdmin GetInstance in SharedBase initializer |
| `0.0.236` | `70237772` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-memory-getinstance |
| `0.0.237` | `26f0eae7` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original MemoryAdmin Malloc critical-section prefix |
| `0.0.238` | `f2af28a5` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-malloc-lock |
| `0.0.239` | `813abf5e` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original lower heap dispatcher and 16-byte pool evidence |
| `0.0.240` | `3923f8e8` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-small-pool |
| `0.0.241` | `46089a1f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original 16-byte pool dispatch and own fresh virtual reservation |
| `0.0.242` | `64e030bf` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-pool-virtual |
| `0.0.243` | `d4676e42` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record verified live pool reservation checkpoint in overview |
| `0.0.244` | `3b0f8422` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct original pool descriptor through live SharedBase CRT allocation |
| `0.0.245` | `e4c746a3` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-pool-descriptor |
| `0.0.246` | `1f84dabf` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original pool bitmap fill and cold pointer-area registration |
| `0.0.247` | `7917b494` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-pool-bitmap |
| `0.0.248` | `c4bf700f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original pool slot claim and return through live Malloc |
| `0.0.249` | `0ac2a2a3` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-pool-slot |
| `0.0.250` | `db5dd0b9` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Copy original Root payload and return its live static initializer |
| `0.0.251` | `373f2e48` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-shared-root-copy |
| `0.0.252` | `ed53b613` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase underscore Root initializer |
| `0.0.253` | `54ecbddd` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Trace original SharedBase class-name getter into type-info name |
| `0.0.254` | `1f2a6e71` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase type-info exception-frame prefix |
| `0.0.255` | `c6825a87` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original SharedBase demangler nested frame |
| `0.0.256` | `e58cf166` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original CRT lock-five allocation prefix |
| `0.0.257` | `626d6436` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Initialize publish and enter original SharedBase CRT lock five |
| `0.0.258` | `36f1f5ea` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Document Gothic 3 rebuild workflow and local development steps |
| `0.0.259` | `b0b226f8` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct original demangler replicators and scratch nodes |
| `0.0.260` | `8a286d7a` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Enter original demangler declaration and data-type parser |
| `0.0.261` | `17d3d2a1` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Decode original class type encoding and construct initial DName |
| `0.0.262` | `cabdf8f4` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original DName copy and append with masked field proofs |
| `0.0.263` | `7d895cfd` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct original class keyword text on the retained demangler heap |
| `0.0.264` | `dd418102` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Parse original scoped identifier and retain its Replicator entry |
| `0.0.265` | `6f77d00f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original class-name graph concatenation and parser returns |
| `0.0.266` | `07e5c2d0` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Calculate original demangler graph length through verified virtual callbacks |
| `0.0.267` | `6fd0a991` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Serialize the original class name through verified virtual callbacks |
| `0.0.268` | `d43e58b5` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original demangler scratch cleanup and restore its caller |
| `0.0.269` | `4a795c26` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Calculate original type-info length and publish its owned name cache |
| `0.0.270` | `b3cc5bef` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct the original SharedBase class name through its 24-byte pool |
| `0.0.271` | `cd8bf73c` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Construct and cache the original bCObjectRefBase class name |
| `0.0.272` | `4e75ed52` | 2026-10-08 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge branch 'codex/gothic3-class-name' into codex/gothic3-object-ref-name |
| `0.0.273` | `e94b279e` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Return from the complete original SharedBase initializer table |
| `0.0.274` | `0daef3a1` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate validated SharedBase initializer return with current main |
| `0.0.275` | `bb388e1c` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute the original CRT caller success branch after cinit |
| `0.0.276` | `31b7d375` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Restore the retained SharedBase CRT caller and return success |
| `0.0.277` | `5d31e70c` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture the original SharedBase DLL entry dependency chain |
| `0.0.278` | `89cc9cbc` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Resolve DLL version fallback against the original export and resource tables |
| `0.0.279` | `85019b19` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Emit and verify the original DLL entry and version fallback instructions |
| `0.0.280` | `26141668` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture prepared ANSI version buffer and actual query offsets |
| `0.0.281` | `55c114ff` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Verify prepared version buffer integrity and contained ANSI query results |
| `0.0.282` | `c46bcdb6` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Reproduce version API initialization and ANSI query mutations |
| `0.0.283` | `8e62caa1` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Implement the recorded ANSI version resource backend on owned platform storage |
| `0.0.284` | `d26e68ac` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain independent outer and nested version resource buffers |
| `0.0.285` | `44990c31` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate deployed CRT checkpoint without changing the validated tree |
| `0.0.286` | `f3a82665` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record DLL entry backend validation and remaining integration |
| `0.0.287` | `695487e6` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute the original DLL entry guard and retain its initializer call |
| `0.0.288` | `e0287c51` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record successful DLL guard production build |
| `0.0.289` | `3bdcfde6` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged DLL evidence checkpoint without changing validated files |
| `0.0.290` | `d8173441` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full DLL guard validation |
| `0.0.291` | `09bd6410` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain the original DLL initializer version output call frame |
| `0.0.292` | `a7eb9091` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record successful DLL initializer production build |
| `0.0.293` | `5a7ab86c` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged DLL guard checkpoint without changing validated files |
| `0.0.294` | `7e9cbeb7` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full DLL initializer frame validation |
| `0.0.295` | `0a248e54` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain the version-query import frame and copy its actual DLL filename |
| `0.0.296` | `5ce33923` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged initializer checkpoint without changing validated files |
| `0.0.297` | `e5066f31` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full DLL filename-copy validation |
| `0.0.298` | `4675d794` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain current SharedBase module references and captured version export absence |
| `0.0.299` | `f4626335` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Continue original SharedBase module imports into version-resource fallback |
| `0.0.300` | `e81cab06` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged filename checkpoint without changing validated content |
| `0.0.301` | `18f7c207` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain original version-resource frame and return the selected size import |
| `0.0.302` | `8dd20318` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full version-resource size checkpoint validation |
| `0.0.303` | `2785571c` | 2026-10-08 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-dll-resource-frame |
| `0.0.304` | `b35a2919` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record validation of Claude loading integration |
| `0.0.305` | `6a5bcb40` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged module checkpoint without changing validated content |
| `0.0.306` | `be26b3a1` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Connect the version fallback to retained MemoryAdmin and enter original malloc |
| `0.0.307` | `9184e2bc` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original 1792-byte pool allocation for the version resource buffer |
| `0.0.308` | `9132e491` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full original version-buffer pool validation |
| `0.0.309` | `a8a1e501` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged resource-size checkpoint without changing validated files |
| `0.0.310` | `9bc3fe63` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Fill the retained Gothic version pool slot through the original info import |
| `0.0.311` | `479b815f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full original version-info import validation |
| `0.0.312` | `4020a2e3` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate merged allocator checkpoint without changing validated content |
| `0.0.313` | `93c42d2b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain original nested language query and distinct allocator frames |
| `0.0.314` | `364993be` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Record full nested language frame validation |
| `0.0.315` | `ee56e898` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Fill nested Gothic version buffer and capture original query formatter |
| `0.0.316` | `1e750765` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Retain original Gothic query formatter stream and engine arguments |
| `0.0.317` | `5f82ac81` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original Gothic translation-query output scanner |
| `0.0.318` | `91e27c17` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Integrate published Gothic rebuild guide without changing validated runtime |
| `0.0.319` | `5c058e6f` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Return original Gothic translation resource and format its hexadecimal query |
| `0.0.320` | `67909a55` | 2026-10-08 | — | Repository Docs, CI & Tooling | — | Integrate deployed language-buffer checkpoint with identical validated content |
| `0.0.321` | `8e6e7031` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Return original FileVersion resource and execute its pointer-difference copy |
| `0.0.322` | `8e4c7e98` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Capture original version-buffer cleanup chain and bitmap pool Free callback |
| `0.0.323` | `b0261493` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original language pool Free and restore MemoryAdmin caller state |
| `0.0.324` | `66a0df66` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Return original language helper into version parser and capture parsing dependencies |
| `0.0.325` | `aa1b892b` | 2026-10-08 | — | Reference Engine Study (Isolated) | — | Execute original version strtok with thread continuation and byte-width shift flags |
| `0.0.326` | `f424c5df` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original four-component version parser with owned locale and thread state |
| `0.0.327` | `591562cb` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-translation-query-return |
| `0.0.328` | `cb295c6e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Release original outer version buffer and return query to DLL initializer |
| `0.0.329` | `b066d23a` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original MessageAdmin logging and execute separator construction prefix |
| `0.0.330` | `6048f5e8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document Gothic 3 rebuilding workflow and current integration boundaries |
| `0.0.331` | `244cb890` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original 12-byte pool selected by MessageAdmin holder allocation |
| `0.0.332` | `980244b2` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original MessageAdmin critical initialization and 12-byte holder allocation |
| `0.0.333` | `ec472adf` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original ErrorAdmin getter, cold invalidation and buffer holder construction |
| `0.0.334` | `2b9c5d0e` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Integrate published version-query checkpoint preserving validated logging tree |
| `0.0.335` | `486522e1` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original variable-size ErrorAdmin buffer allocation and frame return |
| `0.0.336` | `7e27fa4d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original ErrorAdmin callback registration and 112-byte pool reserve |
| `0.0.337` | `d4ac02a0` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Register original ErrorAdmin shutdown and return to MessageAdmin Spy startup |
| `0.0.338` | `f5d314c8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original SpyAdmin cold getter and owned critical section |
| `0.0.339` | `ae29f20d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original SpyAdmin construction, window query and shutdown registration |
| `0.0.340` | `198ebc9c` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Integrate merged PR 162 history without changing the validated tree |
| `0.0.341` | `25ffa3a8` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-error-buffer |
| `0.0.342` | `86a10bc9` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original SpieAdmin startup and CRT stream acquisition |
| `0.0.343` | `ac7bc466` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Integrate merged PR 165 history without changing the validated tree |
| `0.0.344` | `cfaddb83` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full SpieAdmin checkpoint validation |
| `0.0.345` | `dd16e55e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original CRT shared file-open validation and flag derivation |
| `0.0.346` | `2fa53f33` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Integrate merged PR 167 history without changing the validated tree |
| `0.0.347` | `1441667b` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full shared file-open checkpoint validation |
| `0.0.348` | `3bd6c62e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original descriptor scanning and CRT lock eleven construction |
| `0.0.349` | `0aa299a0` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Give complete startup fixtures explicit validation time limits |
| `0.0.350` | `7f5c7bb4` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original descriptor section initialization and return to CreateFileA |
| `0.0.351` | `f11375d7` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Record merged shared-open checkpoint without changing validated source |
| `0.0.352` | `b4d5049c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record combined descriptor validation receipts |
| `0.0.353` | `e9b1099b` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original CreateFileA outcomes, error mapping and stream publication |
| `0.0.354` | `d9bc722b` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Merge commit '7b9556fd042ff7c675de42625e1baf05ad4f818d' into codex/gothic3-spie-createfile |
| `0.0.355` | `93a76adb` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Record merged descriptor checkpoint without changing the continuation tree |
| `0.0.356` | `8f631ed8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Require live platform file handles and record successful descriptor deployment |
| `0.0.357` | `a15c1bbd` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full file-open continuation validation |
| `0.0.358` | `aa134850` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: explain Gothic 3 reconstruction checkpoints and limits |
| `0.0.359` | `679f1781` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original fclose dependencies and implement owned handle retirement |
| `0.0.360` | `44ff1d2e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original fclose and release descriptor and FILE ownership |
| `0.0.361` | `bb30f0c5` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Update verified SharedBase source package totals for fclose capture |
| `0.0.362` | `e7a1772a` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record original fclose validation and deployed file-open checkpoint |
| `0.0.363` | `d2abf20b` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile deployed file-open squash without changing validated close tree |
| `0.0.364` | `32d711c6` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full fclose suite result |
| `0.0.365` | `ca961d7a` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Spie callbacks and shutdown registration continuations |
| `0.0.366` | `45605c52` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full Spie registration validation and next dependencies |
| `0.0.367` | `339c025f` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged fclose squash without changing validated registrations |
| `0.0.368` | `58033ca8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original MessageAdmin log submission and callback dispatch |
| `0.0.369` | `c3f92ace` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full logger dispatch validation and successful close deployment |
| `0.0.370` | `73e4ea93` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged registration squash without changing logger dispatch |
| `0.0.371` | `a03998a4` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover omitted ErrorAdmin callback and execute original log string scans |
| `0.0.372` | `998d1b0f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Describe Gothic rebuilding stages and current verified limits |
| `0.0.373` | `06d998a8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original ErrorAdmin CRT allocation and preserve formatter buffer |
| `0.0.374` | `a1b8752c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record original ErrorAdmin allocation validation and remaining startup work |
| `0.0.375` | `b722dd41` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged logger checkpoint without changing validated tree |
| `0.0.376` | `fdbac97f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original ErrorAdmin sprintf with retained callback arguments |
| `0.0.377` | `034cf3af` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record original ErrorAdmin formatter validation and insertion dependencies |
| `0.0.378` | `0cd4da9f` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged callback checkpoint without changing validated tree |
| `0.0.379` | `6b77e3be` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original ErrorAdmin ring insertion, cleanup and callback return |
| `0.0.380` | `0d57266f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document original ring insertion, allocation cleanup and validation |
| `0.0.381` | `9e6d3ca4` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged formatter checkpoint without changing validated tree |
| `0.0.382` | `f9222d2e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record completed allocation checkpoint deployment |
| `0.0.383` | `26235cd9` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record successful formatter deployment |
| `0.0.384` | `64c62d8d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original SpyAdmin no-window return and finish logger dispatch |
| `0.0.385` | `52076afc` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged insertion checkpoint without changing validated tree |
| `0.0.386` | `10a7fb04` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document verified SpyAdmin return and startup boundary |
| `0.0.387` | `0f459fe3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original DLL version logger static TLS reads |
| `0.0.388` | `1106b180` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record original version logger TLS continuation and live validation |
| `0.0.389` | `abe33e51` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original DLL version formatter into retained TLS buffer |
| `0.0.390` | `6bcab937` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document original version banner formatting and validation boundary |
| `0.0.391` | `ff3abc93` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record verified replacement deployment and logger merge |
| `0.0.392` | `29e3d24e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute version message callbacks and retain ErrorAdmin format identity |
| `0.0.393` | `354040c8` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate main prototype updates while preserving validated Gothic continuation |
| `0.0.394` | `f6e9bbfe` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Return from original SharedBase DLL entry after final log dispatch |
| `0.0.395` | `ea3b8b79` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document supported direct DLL return and remaining startup integration |
| `0.0.396` | `493fdc14` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full DLL-return validation and browser startup frontier |
| `0.0.397` | `b3102155` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original Game cinit PE and floating-point dependencies |
| `0.0.398` | `9540631a` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Game cinit PE protection check on browser startup stack |
| `0.0.399` | `71aa473d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record cinit browser validation and correct math context labels |
| `0.0.400` | `eda79120` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate deployed main with validated Game cinit continuation |
| `0.0.401` | `55eace4c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: describe Gothic 3 rebuild process and current boundaries |
| `0.0.402` | `37859a9e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Game startup math callback on retained stack |
| `0.0.403` | `452ad563` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record original math callback scope and verified PE deployment |
| `0.0.404` | `a270bd46` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate reviewed main presentation fixes into Game math checkpoint |
| `0.0.405` | `db71a0b3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record math callback browser observation and validation limits |
| `0.0.406` | `53ed1904` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record complete integrated math checkpoint validation |
| `0.0.407` | `0dd36cdf` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute Game conversion pointer loop through owned CRT codec |
| `0.0.408` | `e7d9ccc8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record math merge and local pointer initialization continuation |
| `0.0.409` | `b186ca1d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record pointer initializer production browser and build evidence |
| `0.0.410` | `937870fa` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged math checkpoint with unchanged pointer runtime |
| `0.0.411` | `5dfec5d7` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record full pointer checkpoint validation and math deployment |
| `0.0.412` | `abcf395c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: clarify Gothic rebuilding process and current startup frontier |
| `0.0.413` | `afc083df` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Game C initializer walker and initialize owned exit table |
| `0.0.414` | `bdf529b5` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record C initializer walker scope and pointer checkpoint merge |
| `0.0.415` | `536a6668` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record full C walker validation and production browser evidence |
| `0.0.416` | `f72fe2b1` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile merged pointer checkpoint with unchanged C walker runtime |
| `0.0.417` | `f84aff4a` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Game SSE2 query and retain C initializer ordering |
| `0.0.418` | `c2044310` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: describe SSE2 reconstruction evidence and remaining startup dependencies |
| `0.0.419` | `cf6300de` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate merged walker checkpoint and Claude A71 without changing Gothic runtime |
| `0.0.420` | `14c2dba3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record SSE full suite and integration with current main |
| `0.0.421` | `1bddd072` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record integrated browser build and model compression review |
| `0.0.422` | `7da291ca` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: confirm deployment of merged walker and current main |
| `0.0.423` | `71ced1b1` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record full integrated SSE checkpoint validation |
| `0.0.424` | `0d1fb9cb` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original Game FILE initializer and document rebuilding process |
| `0.0.425` | `c262d50e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record merged SSE checkpoint and next FILE source evidence |
| `0.0.426` | `9af764f0` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Game FILE initializer on retained heap and descriptor graph |
| `0.0.427` | `0ca4e884` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Describe local FILE execution scope and pending validation |
| `0.0.428` | `3cf2f5ed` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record production browser FILE continuation evidence |
| `0.0.429` | `bc1dc060` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate main and externally merged riding fixes into FILE continuation |
| `0.0.430` | `78bdab91` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full FILE validation and main reconciliation evidence |
| `0.0.431` | `fd90a119` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record combined FILE continuation validation |
| `0.0.432` | `56e2bf2c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover original static shutdown walker and fini table evidence |
| `0.0.433` | `79b84518` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Admit source-pinned static shutdown callback to canonical exit-table owner |
| `0.0.434` | `8fb7428c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Register original static shutdown callback on retained startup CALL frame |
| `0.0.435` | `5481b8fa` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Admit original C++ initializer table and resolve first actual callback |
| `0.0.436` | `1c73b4c5` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record C++ table build and merged FILE checkpoint |
| `0.0.437` | `d0f87bf3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record production browser C++ initializer frontier |
| `0.0.438` | `6acc87e1` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Clarify pending full-suite verification wording |
| `0.0.439` | `9c81931b` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Prepare original LayerBase class-name getter and physical image receipts |
| `0.0.440` | `503de5e2` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile validated C++ continuation with merged FILE checkpoint |
| `0.0.441` | `9c24caa3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full C++ table validation and successful FILE deployment |
| `0.0.442` | `da5c8e31` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture first C++ initializer with original class-name source evidence |
| `0.0.443` | `ce134b27` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Implement source-admitted LayerBase class-name component with owned RTTI and cleanup |
| `0.0.444` | `9883dd3f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute first C++ initializer on retained Game startup stack |
| `0.0.445` | `5b63c2ca` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate reviewed current main with unchanged Gothic startup runtime |
| `0.0.446` | `8b709f69` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full integrated validation and rendered LayerBase startup evidence |
| `0.0.447` | `47e02907` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Avoid redundant engine boot in foreign heap identity test |
| `0.0.448` | `2d6b28ac` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover 363 original Game class-name initializer source patterns |
| `0.0.449` | `c629e514` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original ObjectRef initializer on retained Game startup stack |
| `0.0.450` | `7ffb7048` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Reconcile verified PR 193 squash merge without changing continuation |
| `0.0.451` | `5d6f6770` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Move application import outside timed forest collision test |
| `0.0.452` | `ad1a74a7` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record full ObjectRef validation and rendered browser evidence |
| `0.0.453` | `3c84d749` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute Game class-name family startup with owned exit-table relocation |
| `0.0.454` | `af55ce5f` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Integrate reviewed main while preserving validated Gothic startup continuation |
| `0.0.455` | `eea15e9b` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record integrated full-suite and hosted baseline evidence |
| `0.0.456` | `c795353e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Explain practical Gothic reconstruction sequence |
| `0.0.457` | `61d6a7c2` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Translate selected Game pointer template grammar to original allocation boundary |
| `0.0.458` | `f511a790` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Admit original class-name heap56 pool and return 64 startup initializers |
| `0.0.459` | `2dbd7f57` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Integrate current main and record validated pointer startup checkpoint |
| `0.0.460` | `549b3f2e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Reuse original primitive parser inside Game template arguments |
| `0.0.461` | `70da7405` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover original heap64 pool and return 146 class-name initializers |
| `0.0.462` | `a2691946` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original scoped struct names and return the first 154 class initializers |
| `0.0.463` | `81a34e6e` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Integrate published pointer checkpoint while retaining scoped-name continuation |
| `0.0.464` | `48dfdccd` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document scoped-name rebuild process and checkpoint evidence |
| `0.0.465` | `e463ca58` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: explain Gothic 3 reconstruction stages and source inputs |
| `0.0.466` | `06e404d3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record scoped startup full-suite and browser evidence |
| `0.0.467` | `d9132424` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original Arena root initializer and wrapper dependencies |
| `0.0.468` | `4fc5d330` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute Arena wrapper constructor on original startup stack |
| `0.0.469` | `7ba92bc9` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record Arena browser evidence and scoped startup merge |
| `0.0.470` | `58e32391` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Connect original Arena type singleton to startup stack |
| `0.0.471` | `7f25ac71` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Arena wrapper root-flag initialization |
| `0.0.472` | `9d858a15` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute Arena replacement prefix and original IsRoot import |
| `0.0.473` | `137b6da2` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute Arena replacement registration toggles on canonical singleton |
| `0.0.474` | `b90c7fd3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original Arena factory virtual call through current vtable |
| `0.0.475` | `fd10d7d4` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: update Gothic 3 rebuild process and current boundary |
| `0.0.476` | `794035c3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: execute Arena root registration and reserve prefix |
| `0.0.477` | `e67f69e8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: retain canonical MemoryAdmin in Arena root reservation |
| `0.0.478` | `ffbf961e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: allocate Arena root array through SharedBase MemoryAdmin |
| `0.0.479` | `6d7c14a7` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: execute Arena array zero-fill and root registration return |
| `0.0.480` | `45b1e5d5` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: register Arena root cleanup and return original initializer |
| `0.0.481` | `a512afe3` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: connect Arena Status property owner to original startup slot |
| `0.0.482` | `1f31a021` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: load SharedBase static TLS before browser Game startup |
| `0.0.483` | `41a05adc` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record production Arena startup and TLS browser evidence |
| `0.0.484` | `37455aa9` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-arena-wrapper-runtime |
| `0.0.485` | `89264933` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record full Arena validation and main integration |
| `0.0.486` | `892186f7` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | feat: retain original registration output entry frame |
| `0.0.487` | `dd1c79d2` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | docs: record Arena PR merge and formatter entry build |
| `0.0.488` | `7b9834a9` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover registration locale entry and verify SharedBase browser prerequisites |
| `0.0.489` | `70300e5b` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Admit restored SharedBase helper stack for Game IO startup |
| `0.0.490` | `1b71db11` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Connect registration locale to initialized canonical SharedBase PTD |
| `0.0.491` | `968db386` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Initialize browser SharedBase CRT and adopt its canonical GUID payload |
| `0.0.492` | `678e200f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record canonical GUID validation and production integration build |
| `0.0.493` | `7aa94599` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record production browser proof of SharedBase locale integration |
| `0.0.494` | `e170c04c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture complete registration formatter and output helper evidence |
| `0.0.495` | `51ec583c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original registration narrow output loop through FILE cursor |
| `0.0.496` | `3d59cf3d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Return registration formatter and retain original MessageAdmin call arguments |
| `0.0.497` | `6ad4830b` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document current Gothic 3 rebuild process and formatter frontier |
| `0.0.498` | `12ce2f59` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record formatter return build and reproducible native evidence |
| `0.0.499` | `1ef226e9` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Capture original registration MessageAdmin dispatch and threshold branch |
| `0.0.500` | `b2735e9e` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Connect registration diagnostic to actual runtime MessageAdmin getter |
| `0.0.501` | `c1c69399` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Return original filtered registration diagnostic through MessageAdmin threshold |
| `0.0.502` | `4e50933d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Return Status property registration and destroy original temporary CString |
| `0.0.503` | `c2b9593a` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Register original Status cleanup and return first Arena property initializer |
| `0.0.504` | `ebe0af70` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover next Arena enum initializer, value construction and insertion source |
| `0.0.505` | `66cebab9` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover shared enum registries, bucket lookup and array reserve prerequisites |
| `0.0.506` | `2cb97ba4` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Bind original enum storage to canonical Game image and retain name terminator |
| `0.0.507` | `2456fa06` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Enter original Arena enum initializer and retain actual value allocation |
| `0.0.508` | `b38e50d5` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Return original enum base constructor and retain actual scalar value |
| `0.0.509` | `2446e56c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Construct original enum name registry with actual bucket allocation |
| `0.0.510` | `158af101` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Admit original enum registry cleanup and register actual exit callback |
| `0.0.511` | `adccda85` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Resolve actual cold enum name registry entry and preserve bucket ownership |
| `0.0.512` | `801ef9d7` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Return enum virtual value assignment, construct value registry and fix image receipt metadata |
| `0.0.513` | `71d78a15` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Complete first Arena enum naming, descriptor insertion and initializer return |
| `0.0.514` | `352ab998` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-arena-wrapper-runtime |
| `0.0.515` | `a884a985` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover Running enum initializer and original retained-registry constructor |
| `0.0.516` | `c83ab575` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Enter Running enum initializer while preserving original shared registry state |
| `0.0.517` | `52e0f094` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Resolve Running enum name using retained registry chain and CString ownership |
| `0.0.518` | `6a73d59d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Complete Running enum lookup, retained array insertion and initializer return |
| `0.0.519` | `f245028c` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document rebuild workflow and recover FreePoint startup dependencies |
| `0.0.520` | `d1b10574` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original FreePoint wrapper constructor on retained startup stack |
| `0.0.521` | `4daa9074` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Construct original FreePoint property-type base and retain getter interruption |
| `0.0.522` | `fe692c08` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Resolve original FreePoint class name and construct its named factory |
| `0.0.523` | `177efe60` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-freepoint-runtime |
| `0.0.524` | `61bcfbf1` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Register original FreePoint type and return into its startup wrapper |
| `0.0.525` | `ebf1136d` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Enter original FreePoint wrapper initialization through parent-type frontier |
| `0.0.526` | `d4610659` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Complete original FreePoint initializer and share class-name owner |
| `0.0.527` | `d44b4d27` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-freepoint-runtime |
| `0.0.528` | `392e17ed` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover original AI Label startup instructions and image evidence |
| `0.0.529` | `5a0523fe` | 2026-10-09 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-freepoint-runtime |
| `0.0.530` | `3af54520` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record production browser evidence and remaining NPC activation boundary |
| `0.0.531` | `1ba9e4bb` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record complete FreePoint suite and integrated build results |
| `0.0.532` | `563ef8a8` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute original AI Label wrapper constructor on retained startup stack |
| `0.0.533` | `8a5fb296` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Construct original AI Label reflected-type base and retain interrupted getter |
| `0.0.534` | `4a550a90` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Share original Label class-name owner and construct retained named factory |
| `0.0.535` | `b4bbb25f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Register original AI Label type, capture cleanup and return retained getter |
| `0.0.536` | `8f72d1f6` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Enter original Label wrapper initialization and retain flag update |
| `0.0.537` | `ac7f7157` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Complete original Label wrapper and C++ initializer return |
| `0.0.538` | `9b15b38d` | 2026-10-09 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-label-runtime |
| `0.0.539` | `6d281f38` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record deployed FreePoint and complete Label production browser evidence |
| `0.0.540` | `e7a27ed2` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Recover AI helper administrator startup and execute original wrapper constructor |
| `0.0.541` | `91e809fd` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Register AI helper administrator reflected type and return original getter |
| `0.0.542` | `e82e5720` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Enter original AI helper administrator wrapper initialization |
| `0.0.543` | `9579b79f` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Complete original AI helper administrator root wrapper and initializer return |
| `0.0.544` | `cf4c9418` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Document rebuild process and capture next AI PropertyID initializer |
| `0.0.545` | `12f13b76` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Enter original AI helper PropertyID initializer on retained startup stack |
| `0.0.546` | `9523b0ee` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Record PropertyID startup boundary and administrator validation |
| `0.0.547` | `d1d1deec` | 2026-10-09 | — | Reference Engine Study (Isolated) | — | Execute AI helper PropertyID CString constructor on original stack |
| `0.0.548` | `f1b32984` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Construct original AI helper GUID through selected browser platform |
| `0.0.549` | `1733d6b5` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Construct retained AI helper PropertyID from original GUID |
| `0.0.550` | `7fb7646d` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return from complete original AI helper PropertyID initializer |
| `0.0.551` | `076599ce` | 2026-10-10 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-ai-helper-admin-runtime |
| `0.0.552` | `e8efed36` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Enter AI helper accessor initializer with canonical class-name owner |
| `0.0.553` | `2111caed` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Continue accessor creator constructor through retained singleton getter |
| `0.0.554` | `5d5a6ff4` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute original accessor query CString checks before type lookup |
| `0.0.555` | `a1d5dee7` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Resolve original accessor query through retained registered type node |
| `0.0.556` | `d39187ab` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return canonical factory through original query virtual accessor |
| `0.0.557` | `f4cf7be3` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Document Gothic 3 rebuilding process and checkpoint evidence |
| `0.0.558` | `331e702f` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute AI helper factory root query and original clone dispatch |
| `0.0.559` | `1dc420b1` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return AI helper clone allocation through retained MemoryAdmin |
| `0.0.560` | `53359a5f` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Construct AI helper clone base and return its canonical type |
| `0.0.561` | `69bca624` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Allocate original AI helper non-root component on startup stack |
| `0.0.562` | `652622ce` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute original Engine component constructor chain for AI helper |
| `0.0.563` | `7b9c2d8a` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture original ModuleAdmin initialization and Engine exit registration |
| `0.0.564` | `31c7fb2e` | 2026-10-10 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-ai-helper-admin-runtime |
| `0.0.565` | `78c1335e` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Record main integration and combined rebuild validation scope |
| `0.0.566` | `941dc279` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Connect AI helper ModuleAdmin getter through Engine shutdown boundary |
| `0.0.567` | `98be57b2` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Recover Engine onexit table initialization and registration source |
| `0.0.568` | `ce1c84a5` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Translate original Engine exit-table initializer with owned CRT allocation |
| `0.0.569` | `69cea760` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Register owned Engine shutdown callbacks under original CRT lock |
| `0.0.570` | `a11f83f3` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Retain Engine CRT bootstrap for the AI helper shutdown dependency |
| `0.0.571` | `4132b39e` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine command-line import into its retained original global |
| `0.0.572` | `925fd7b9` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Document Gothic 3 reconstruction with a concrete runtime example |
| `0.0.573` | `14f71c46` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture original Engine CRT environment routine and caller evidence |
| `0.0.574` | `198da806` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Continue Engine environment selection and conversion measurement on retained startup |
| `0.0.575` | `973fc79a` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Use plain ASCII in startup test timing comments |
| `0.0.576` | `a77de86f` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Allocate Engine environment output through its retained CRT heap |
| `0.0.577` | `a94c08b4` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return converted Engine environment through its original startup global |
| `0.0.578` | `f6564cfd` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture original Engine I/O startup, frame and allocation evidence |
| `0.0.579` | `cbaa3cdb` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Record production Engine I/O boundary and capture its cleanup helpers |
| `0.0.580` | `34c2a4af` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Require constructed Engine exit ownership and retain reentrant interruptions |
| `0.0.581` | `c05d71df` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Record full reviewed Engine startup checkpoint validation |
| `0.0.582` | `1fcc8d9f` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | docs: explain Gothic 3 reconstruction from assets to gameplay |
| `0.0.583` | `ee52f6e1` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Retain source-backed Engine I/O images in actual bootstrap |
| `0.0.584` | `967b30f2` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Recover Engine I/O dependencies and initialize owned heap sections |
| `0.0.585` | `b9d74945` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture original Engine ANSI environment memcpy dependency |
| `0.0.586` | `9cb329f5` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Complete Engine ANSI environment scalar copy and input release |
| `0.0.587` | `1b03750c` | 2026-10-10 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-startup |
| `0.0.588` | `1a8ef121` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Document completed ANSI environment copy and remaining I/O boundary |
| `0.0.589` | `5b187df7` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute Engine I/O EH4 prefix on the selected thread |
| `0.0.590` | `3fe6f9a0` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute Engine startup-info writer and retain its call state |
| `0.0.591` | `240e3994` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Verify Engine startup writer rejects altered return storage |
| `0.0.592` | `5d768f00` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return actual Engine I/O calloc storage on its retained thread |
| `0.0.593` | `6d05963d` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Publish Engine I/O allocation and retain caller cleanup |
| `0.0.594` | `0eab88f7` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute original Engine I/O record initialization loop |
| `0.0.595` | `50096462` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Follow actual Engine inherited-size branch to standard input |
| `0.0.596` | `2b7eda86` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return actual Engine standard-input handle through a private call |
| `0.0.597` | `6c62eb01` | 2026-10-10 | — | Repository Docs, CI & Tooling | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.598` | `7e7b8ff8` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Verify Engine standard-input return cannot be altered |
| `0.0.599` | `34c5874c` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Follow Engine standard-handle branches to GetFileType |
| `0.0.600` | `629f326c` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine GetFileType on the actual standard-input capability |
| `0.0.601` | `d53d1303` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Adopt actual Engine input handle and prepare its critical section |
| `0.0.602` | `ade4c768` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine I/O critical-section initialization to its caller |
| `0.0.603` | `d5685068` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute all three Engine standard-handle iterations |
| `0.0.604` | `adbd0f5d` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return supported Engine I/O initialization through its original EH4 epilog |
| `0.0.605` | `a23bd16d` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Resume Engine CRT caller from its actual returned I/O state |
| `0.0.606` | `168cf8cb` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture original Engine argument setup and first dependencies |
| `0.0.607` | `71d45d93` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture Engine argument multibyte setup and immediate helpers |
| `0.0.608` | `f5e774e6` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Admit original Engine argument evidence by exact method and source |
| `0.0.609` | `35f9eb33` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Retain separate Engine argument images without duplicating command-line storage |
| `0.0.610` | `8a9f01f9` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Join actual Engine argument images to the retained CRT bootstrap |
| `0.0.611` | `c44de3af` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Compare original Engine and Game argument instruction structure |
| `0.0.612` | `375fb7a8` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute Engine argument prefix on the retained logical thread |
| `0.0.613` | `3e333ac2` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute the Engine argument multibyte initialization wrapper |
| `0.0.614` | `1e0b7b66` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute the Engine multibyte setup exception frame |
| `0.0.615` | `d2403e66` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Align browser startup checks with nested Engine thread-data boundary |
| `0.0.616` | `a977f994` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Record successful PR 221 deployment and hosted journal observation |
| `0.0.617` | `ea374c3b` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute Engine multibyte PTD getter on its retained thread |
| `0.0.618` | `df585ab2` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture Engine multibyte locale scope and shared MBC references |
| `0.0.619` | `6a236ba5` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine multibyte locale helper through its retained exception frame |
| `0.0.620` | `1b42c4a6` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture Engine codepage locale update and temporary PTD flag behavior |
| `0.0.621` | `8e4deca7` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Continue Engine code-page helper through owned locale record and GetACP return |
| `0.0.622` | `adf8c400` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine MBC malloc and copy retained thread state into its own allocation |
| `0.0.623` | `0007f3d3` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Continue Engine MBC initializer through positive code-page lookup and owned NLS calls |
| `0.0.624` | `47c420e0` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine classification memset and initialize single-byte MBC fields |
| `0.0.625` | `af7599f0` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Enter Engine case-table frame with retained code-page arguments |
| `0.0.626` | `44272180` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine case CPInfo and prepare character-classification input |
| `0.0.627` | `611125ea` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Enter Engine character-classification wrapper with owned locale state |
| `0.0.628` | `88971f7e` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute Engine Unicode classification probe on its retained stack |
| `0.0.629` | `18e36f87` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine conversion size query through its original indirect call |
| `0.0.630` | `5ee3932a` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Reserve and clear Engine conversion buffer on its original stack |
| `0.0.631` | `bd3891cc` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Convert Engine character input and classify its Unicode stack output |
| `0.0.632` | `5644e8bb` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine character classification through original cleanup and locale wrapper |
| `0.0.633` | `6b63d794` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Enter Engine case mapping with original arguments and locale ownership |
| `0.0.634` | `3c16cd5b` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Probe Engine Unicode mapping API from its retained case mapping frame |
| `0.0.635` | `75135dbc` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Scan original Engine mapping input and reuse its cached Unicode API |
| `0.0.636` | `e140cb34` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Query Engine mapping conversion length from its original scanned input |
| `0.0.637` | `8d58f155` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Reserve Engine mapping buffer through original allocation guards and stack helpers |
| `0.0.638` | `c6172123` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Fill Engine mapping Unicode buffer and query mapped output length |
| `0.0.639` | `1087cf63` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Allocate Engine mapped output and execute its Unicode case conversion |
| `0.0.640` | `7a505625` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Narrow Engine mapped Unicode into its original case-table byte buffer |
| `0.0.641` | `ae426c21` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Return Engine case mapping through buffer cleanup and locale release |
| `0.0.642` | `8fa56aa5` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute both Engine case mappings through their original callers |
| `0.0.643` | `2057560b` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Populate the Engine character record and return its initializer |
| `0.0.644` | `3aff58dd` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Install the completed Engine MBC record with original reference calls |
| `0.0.645` | `74f15d7a` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Publish Engine global MBC tables through the original locked loops |
| `0.0.646` | `1aadf900` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Replace the global Engine MBC reference and return its multibyte wrapper |
| `0.0.647` | `17dbbf5f` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute the Engine module filename call on its retained argument frame |
| `0.0.648` | `2db0e5ce` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Select the retained Engine command line and enter its original argument parser |
| `0.0.649` | `3092e872` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Capture the original Engine parser lead-byte classification dependency |
| `0.0.650` | `fff0cb41` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Execute the original Engine argument counting parser and lead-byte helpers |
| `0.0.651` | `08bb7420` | 2026-10-10 | — | Reference Engine Study (Isolated) | — | Allocate and fill Engine argv, publish its globals and return the original caller |
| `0.0.652` | `eef6b358` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Clarify Gothic 3 rebuilding process and checkpoint records |
| `0.0.653` | `1d9fb966` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Capture complete Engine environment-vector setup and cleanup evidence |
| `0.0.654` | `a2fff6f2` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine argument caller TEST and signed failure branch |
| `0.0.655` | `0c38f5db` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Count the retained Engine environment on its original startup stack |
| `0.0.656` | `33d7fbe7` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.657` | `411f86b3` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Allocate, copy and publish Engine envp and return its original caller |
| `0.0.658` | `b87ca460` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Record complete Engine envp combined validation |
| `0.0.659` | `875226af` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Update guide with combined envp validation results |
| `0.0.660` | `4a47c739` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge commit '1d6dea975' into codex/gothic3-engine-cinit-execution |
| `0.0.661` | `fe751c46` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Follow original Engine floating-point callback into readonly guard |
| `0.0.662` | `a388fb08` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Evaluate Engine readonly guard and enter original floating-point initializer |
| `0.0.663` | `a35355d9` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original Engine floating-point conversion table initialization |
| `0.0.664` | `b93a3729` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine divide dispatch and floating-point initializer return |
| `0.0.665` | `2c51e0c6` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Validate original Engine divide imports, arguments and unavailable paths |
| `0.0.666` | `c12f6886` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Encode Engine conversion pointers and enter original C initializer walker |
| `0.0.667` | `4da0b5ff` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Walk original Engine C initializer range to its first callback |
| `0.0.668` | `0b8945af` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Recover omitted Engine exit-table initializer and owned globals |
| `0.0.669` | `8852cb03` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine exit-table initializer and preserve original failure return |
| `0.0.670` | `957af391` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Recover original Engine stream-table initializer and retained data images |
| `0.0.671` | `b49b849f` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Initialize Engine stream table using retained I/O handles and original retry paths |
| `0.0.672` | `cd16a7d8` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.673` | `3057e09c` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Capture Engine SSE2 initializer and original virtual CPU detection dependencies |
| `0.0.674` | `4f264986` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original Engine SSE2 detection using retained virtual CPU state |
| `0.0.675` | `c62e41c5` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: describe Gothic rebuilding workflow and current checkpoints |
| `0.0.676` | `6ae95e24` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine multibyte initializer against retained argument state |
| `0.0.677` | `93efde5b` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute separate Engine SSE2 control initializer and retain its result |
| `0.0.678` | `ebe7f8a8` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Recover Engine shutdown initializer and enter original exit registration |
| `0.0.679` | `8f90a7ed` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine onexit exception prolog and retain original exit lock |
| `0.0.680` | `e8e62bd8` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Store original Engine shutdown callback in retained exit table |
| `0.0.681` | `64fd0eb9` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine onexit finally cleanup and release retained exit lock |
| `0.0.682` | `b63a1af9` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Return through Engine onexit epilog and complete C initializer walker |
| `0.0.683` | `22e2ec15` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute Engine C initializer caller checks and reach second exit registration |
| `0.0.684` | `fe49de85` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute second Engine shutdown registration on retained exit table |
| `0.0.685` | `4a0c77a6` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Fix Engine onexit scope mapping and verify exact original bytes |
| `0.0.686` | `8a2d018c` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Connect original Engine C++ table and reach first initializer callback |
| `0.0.687` | `6f72ab24` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute first Engine C++ property initializer through type-name call |
| `0.0.688` | `ef15bbc9` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute type-name EH4 frame with shared admitted prolog instructions |
| `0.0.689` | `1bd7cf72` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Record completed exit-storage checkpoint production build |
| `0.0.690` | `901d3366` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original type-name cache check and undecoration caller arguments |
| `0.0.691` | `ddf8f164` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Record failed focused validation and verified stack expectation repair |
| `0.0.692` | `d7885948` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute undecoration EH4 frame and original allocator check |
| `0.0.693` | `bb85d7fe` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Bridge undecoration caller to retained Engine lock services |
| `0.0.694` | `0b5887ed` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: describe current Gothic 3 rebuilding process |
| `0.0.695` | `fcb8592f` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Continue original Engine undecoration globals and parser constructor entry |
| `0.0.696` | `4854df3d` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original parser internal field initialization to allocator call |
| `0.0.697` | `46318a77` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Follow original undecoration arena allocation to stored malloc callback |
| `0.0.698` | `02f2f15b` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Connect original parser arena to retained Engine heap and caller returns |
| `0.0.699` | `17698c71` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Construct original first parser field node and preserve live stack assertions |
| `0.0.700` | `097dbf85` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Construct both original parser internal objects from one retained arena |
| `0.0.701` | `a8f295e6` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Complete original parser constructor configuration and call name parser |
| `0.0.702` | `b2daa91a` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original name and type-parser entry to data-type call |
| `0.0.703` | `531037ce` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original data-type temporary and compound dispatch to basic-type parser |
| `0.0.704` | `44602764` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Follow original basic-type case tables to float literal constructor |
| `0.0.705` | `74ff0580` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Execute original string scan and allocate text node from retained arena |
| `0.0.706` | `a4181a02` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Construct original text node and copy characters through physical string returns |
| `0.0.707` | `7c6f85ee` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: clarify Gothic 3 rebuilding milestones and current evidence |
| `0.0.708` | `a43e2902` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): execute original basic type value copy and return |
| `0.0.709` | `f6afac50` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): return original basic compound and data type parsers |
| `0.0.710` | `0842f343` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.711` | `bb106409` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): execute original type return and name value assignment |
| `0.0.712` | `d56fad61` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.713` | `424effb3` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): calculate original name length and allocate owned output |
| `0.0.714` | `e4bdb626` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): execute original text writer and return owned parsed name |
| `0.0.715` | `7c35e1c0` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.716` | `6fcd173e` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge commit '9af3ed001' into codex/gothic3-engine-io-frame |
| `0.0.717` | `03ca96dd` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): release undecoration lock and return original owned name |
| `0.0.718` | `6f46ce01` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat(gothic3): execute original type-name strlen with unknown padding |
| `0.0.719` | `3667bca9` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs(gothic3): map reconstruction stages to repository folders |
| `0.0.720` | `4ce35d16` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.721` | `4210de52` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.722` | `55423593` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.723` | `79e4a7bc` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.724` | `05c8b930` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.725` | `31207602` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.726` | `778eeeb6` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.727` | `1b37f544` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.728` | `4261345b` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.729` | `2ecc0b2d` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.730` | `5331e557` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.731` | `3244c7c5` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.732` | `ba3f0332` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined cache append validation scope |
| `0.0.733` | `415ee2a4` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.734` | `9e02cd54` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.735` | `d649841f` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.736` | `da6b2e1d` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | test: reuse identical hero action trajectories across samples |
| `0.0.737` | `24a7bad8` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.738` | `569fc3eb` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record passing combined strlen validation |
| `0.0.739` | `7502e6a0` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.740` | `80f90a64` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge commit 'c54aceeff' into codex/gothic3-engine-cinit-execution |
| `0.0.741` | `101b1269` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined second CString validation |
| `0.0.742` | `87a89990` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.743` | `6a6de81b` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.744` | `4aa0652c` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined int output validation |
| `0.0.745` | `5888eba5` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.746` | `04ec3a70` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.747` | `dfcffc6a` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined camera prefix validation |
| `0.0.748` | `5892a58e` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.749` | `4a423c3e` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined camera output allocation validation |
| `0.0.750` | `bb478931` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.751` | `0e2a5487` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined camera cache validation |
| `0.0.752` | `beae1f48` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge commit '8110ec6bf' into codex/gothic3-engine-cinit-execution |
| `0.0.753` | `0876db5c` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.754` | `3cbb0d43` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record completed camera-root combined validation |
| `0.0.755` | `cdbe0d03` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.756` | `015b00c0` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.757` | `10d14f4e` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record completed reference-base identifier validation |
| `0.0.758` | `89c424e1` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.759` | `4c4aa188` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.760` | `2ace82a4` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record successful combined reference-base undecoration validation |
| `0.0.761` | `290dfcda` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.762` | `b662fc5c` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.763` | `0fdaf966` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record reference-base CString scan combined validation |
| `0.0.764` | `1e7b6586` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.765` | `07036b7c` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.766` | `baacd732` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: resolve reconstruction guide to current native boundary |
| `0.0.767` | `29cb8912` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat: execute original obsolete-class type-name caller |
| `0.0.768` | `b6707462` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.769` | `a832f76e` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat: execute original obsolete-class undecoration entry |
| `0.0.770` | `93565f80` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-io-frame' into codex/gothic3-engine-cinit-execution |
| `0.0.771` | `82794487` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | docs: record combined native entry validation |
| `0.0.772` | `7097f018` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge commit '269c2d88e30c2359fa937857f3d0948bec37eaa9' into codex/gothic3-engine-cinit-execution |
| `0.0.773` | `99fe9d77` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge commit 'b1187ca31' into codex/gothic3-engine-cinit-execution |
| `0.0.774` | `059b7fb1` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat: execute original vector and rectangle property initializers |
| `0.0.775` | `c920302d` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat: execute original boolean property initialization |
| `0.0.776` | `4cb3666f` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-cinit-execution |
| `0.0.777` | `d25b0108` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat: execute original input receiver property initialization |
| `0.0.778` | `41d15c59` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | feat: execute original component and admin property initializers |
| `0.0.779` | `16914f87` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.780` | `7485b18c` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.781` | `2b50a182` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-cinit-execution' into codex/gothic3-engine-io-frame |
| `0.0.782` | `1a993c95` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | test(gothic3): capture five-property calls at the observed boundary |
| `0.0.783` | `e6eb532c` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Merge branch 'codex/gothic3-engine-cinit-execution' of ..\Tervain_gothic3_process_docs_oct10 into codex/gothic3-engine-io-frame |
| `0.0.784` | `5e66f6fd` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Align parser-global size assertion with captured template flag |
| `0.0.785` | `d6801295` | 2026-10-11 | — | Bellwether Vale (3D WebGL Prototype) | — | Merge remote-tracking branch 'origin/main' into codex/gothic3-engine-io-frame |
| `0.0.786` | `b328fb01` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Integrate MainCache template execution with main through PR269 |
| `0.0.787` | `84158448` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Time ErrorAdmin damage cases independently with unchanged assertions |
| `0.0.788` | `87d7deef` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Document full Gothic 3 campaign completion evidence |
| `0.0.789` | `5a612b40` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Integrate original geometry context startup with main 269 |
| `0.0.790` | `926c1d64` | 2026-10-11 | — | Reference Engine Study (Isolated) | — | Capture original campaign ending records and native EndGame bytes |
| `0.0.791` | `d67c8bc9` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Integrate original Engine exit growth and occlusion startup with main |
| `0.0.792` | `c1cf5c06` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Record integrated exit growth validation scope |
| `0.0.793` | `e248573b` | 2026-10-12 | #270 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #270 from ael-dev3/claude/determined-archimedes-m2rekb |
| `0.0.794` | `2beaac2a` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Integrate original graphics resource initializer group with main 270 |
| `0.0.795` | `5bde1045` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Record integrated graphics initializer validation scope |
| `0.0.796` | `5d9c5079` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Capture original post-processing administrator initializer bytes |
| `0.0.797` | `9d3e7038` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Execute original post-processing administrator startup callback |
| `0.0.798` | `5e252a32` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Update browser startup assertion to post-processing continuation boundary |
| `0.0.799` | `7ad59156` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Keep NPC service assertion at the actual startup boundary |
| `0.0.800` | `594bacd5` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Record post-processing integration checks and pending deployment |
| `0.0.801` | `a5ffb512` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Add successful NPC service checks with exact revision provenance |
| `0.0.802` | `f9b4441d` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Execute original GUI scene entity and animation property startup group |
| `0.0.803` | `e4376b22` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Give expanded original startup checks explicit thirty-second limits |
| `0.0.804` | `3b1099c8` | 2026-10-12 | — | Reference Engine Study (Isolated) | — | Record original scene property startup integration validation |
| `0.0.805` | `9169c5e5` | 2026-10-12 | #271 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #271 from ael-dev3/codex/hunting-arrow-range-limit |
| `0.0.806` | `fe0121cc` | 2026-10-12 | #272 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #272 from ael-dev3/claude/determined-archimedes-m2rekb |
| `0.0.807` | `5be13059` | 2026-10-12 | #273 | Repository Docs, CI & Tooling | — | Merge pull request #273 from ael-dev3/codex/interpolation-zero-step-camera |
| `0.0.808` | `6be45bca` | 2026-10-12 | #274 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #274 from ael-dev3/codex/inn-music-room-height |
| `0.0.809` | `05695631` | 2026-10-12 | #278 | Repository Docs, CI & Tooling | — | Merge pull request #278 from ael-dev3/claude/determined-archimedes-m2rekb |
| `0.0.810` | `16deb582` | 2026-10-12 | #276 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #276 from ael-dev3/codex/corpse-support-allocations |
| `0.0.811` | `256ba07e` | 2026-10-12 | #279 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #279 from ael-dev3/codex/resident-arrival-frame-budget |
| `0.0.812` | `1d109ecc` | 2026-10-12 | #275 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #275 from ael-dev3/codex/wildlife-return-distance |
| `0.0.813` | `63db9ca9` | 2026-10-12 | #277 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #277 from ael-dev3/codex/wildlife-build-yields |
| `0.0.814` | `4788f29e` | 2026-10-12 | #284 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #284 from ael-dev3/claude/stalls |
| `0.0.815` | `c7a01e69` | 2026-10-12 | #286 | Repository Docs, CI & Tooling | — | Merge pull request #286 from ael-dev3/claude/gate-job |
| `0.0.816` | `a4773799` | 2026-10-12 | #280 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #280 from ael-dev3/codex/resident-seat-preparation-chunks |
| `0.0.817` | `04cb61c0` | 2026-10-12 | #287 | Repository Docs, CI & Tooling | — | Merge pull request #287 from ael-dev3/claude/gate-visibility |
| `0.0.818` | `9403a381` | 2026-10-12 | #282 | Reference Engine Study (Isolated) | — | Merge pull request #282 from ael-dev3/codex/index-engine-initializer-images |
| `0.0.819` | `36bc87b2` | 2026-10-12 | #283 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #283 from ael-dev3/codex/resident-skirt-build-yields |
| `0.0.820` | `f277da01` | 2026-10-12 | #289 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #289 from ael-dev3/claude/grass |
| `0.0.821` | `2020de85` | 2026-10-12 | #288 | Reference Engine Study (Isolated) | — | Merge pull request #288 from ael-dev3/codex/a477-publish-fix |
| `0.0.822` | `88d47df9` | 2026-10-12 | #290 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #290 from ael-dev3/claude/grass-spread |
| `0.0.823` | `8b94ffb5` | 2026-10-12 | #292 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #292 from ael-dev3/claude/hero-motion |
| `0.0.824` | `53b4508f` | 2026-10-12 | #293 | Repository Docs, CI & Tooling | — | Merge pull request #293 from ael-dev3/claude/cdp-cleanup |
| `0.0.825` | `fa2b6232` | 2026-10-12 | #291 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #291 from ael-dev3/codex/gothic3-engine-io-frame |
| `0.0.826` | `8420e0c9` | 2026-10-12 | #296 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #296 from ael-dev3/claude/hero-arms |
| `0.0.827` | `cd34e4d8` | 2026-10-12 | #297 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #297 from ael-dev3/claude/foot-lock |
| `0.0.828` | `68363724` | 2026-10-12 | #294 | Repository Docs, CI & Tooling | — | Merge pull request #294 from ael-dev3/codex/hero-locomotion-foot-slide |
| `0.0.829` | `2690343e` | 2026-10-12 | #285 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #285 from ael-dev3/codex/prepare-world-audio-before-play |
| `0.0.830` | `a3d0371c` | 2026-10-12 | #299 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #299 from ael-dev3/claude/grass-ground |
| `0.0.831` | `4487dc4f` | 2026-10-12 | #300 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #300 from ael-dev3/claude/menu-stones |
| `0.0.832` | `efc87857` | 2026-10-12 | #307 | Repository Docs, CI & Tooling | — | Merge pull request #307 from ael-dev3/codex/doorway-camera-clearance |
| `0.0.833` | `ab47d33d` | 2026-10-12 | #301 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #301 from ael-dev3/codex/grass-visible-build-radius |
| `0.0.834` | `7747847e` | 2026-10-12 | #298 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #298 from ael-dev3/codex/animal-audio-retry-backoff |
| `0.0.835` | `9e0b0415` | 2026-10-12 | #310 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #310 from ael-dev3/claude/batch-a124-a125 |
| `0.0.836` | `56c5c6c9` | 2026-10-12 | #311 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #311 from ael-dev3/claude/interiors |

</details>

<details>
<summary><b>III · Generated Flora, Canopy Audits & Unreal 5.9 Port Seed (0.0.837–0.0.1082)</b> — <code>246</code> builds (<code>0.0.837</code> to <code>0.0.1082</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.837` | `1d3987ae` | 2026-10-12 | #315 | Repository Docs, CI & Tooling | `0.0.14` | Merge pull request #315 from ael-dev3/claude/v0014 |
| `0.0.838` | `40fc9f95` | 2026-10-12 | #316 | Reference Engine Study (Isolated) | — | Merge pull request #316 from ael-dev3/codex/gothic3-engine-io-frame |
| `0.0.839` | `d6925261` | 2026-10-12 | #313 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #313 from ael-dev3/codex/forest-active-upload-ranges |
| `0.0.840` | `94f28d4a` | 2026-10-12 | #322 | Repository Docs, CI & Tooling | — | Publish every GPU play-gate run to the live GPU log (#322) |
| `0.0.841` | `d5229bf9` | 2026-10-12 | #325 | Repository Docs, CI & Tooling | — | Add playtest 4 findings and the latest GPU play-gate data (#325) |
| `0.0.842` | `5c4a4995` | 2026-10-12 | #328 | Bellwether Vale (3D WebGL Prototype) | — | Fence-vault safety and forest-floor upload ranges (#314, #317, #318, #319, #321) (#328) |
| `0.0.843` | `7054cc08` | 2026-10-12 | #334 | Reference Engine Study (Isolated) | — | Merge pull request #334 from ael-dev3/codex/gothic3-engine-io-frame |
| `0.0.844` | `9efa23b9` | 2026-10-12 | #335 | Bellwether Vale (3D WebGL Prototype) | — | Doorway camera trim, tree placement cache, shared grass quota, serialized voice decodes (#312, #327, #329, #330) (#335) |
| `0.0.845` | `3fc7c1c4` | 2026-10-12 | #331 | Bellwether Vale (3D WebGL Prototype) | — | Green main on gate comments; unpaused captures; LATEST.md refresh; lit tree crowns (A127) (#331) |
| `0.0.846` | `7673e039` | 2026-10-12 | #339 | Repository Docs, CI & Tooling | — | Quote the play-gate job condition so the workflow parses (#339) |
| `0.0.847` | `035a44ce` | 2026-10-12 | #342 | Bellwether Vale (3D WebGL Prototype) | — | Draw-cap recovery, window capture feedback, gate upload accounting, timing-only gates (#332, #336, #337, #338) (#342) |
| `0.0.848` | `ec2b2823` | 2026-10-12 | #343 | Bellwether Vale (3D WebGL Prototype) | — | Meadow grass (A128), gentler race banks (A129), grass reserve deadline, quarry strike cache (#340, #341) (#343) |
| `0.0.849` | `d462befd` | 2026-10-12 | #346 | Repository Docs, CI & Tooling | — | LATEST.md: clean live ec2b282 run with leads (bow, interiors, uploads) (#346) |
| `0.0.850` | `6dfe15a6` | 2026-10-12 | #347 | Bellwether Vale (3D WebGL Prototype) | — | Skip unchanged bone-texture and forest-floor uploads (#344, #345) (#347) |
| `0.0.851` | `228c93a4` | 2026-10-12 | #348 | Bellwether Vale (3D WebGL Prototype) | — | Hold the right foot at a run: warp the run clip through its right stance (A130) (#348) |
| `0.0.852` | `1dc6ad77` | 2026-10-12 | #349 | Bellwether Vale (3D WebGL Prototype) | — | Road banks follow the land (A131); skip unchanged tree uploads (#349) (#350) |
| `0.0.853` | `5d39ea11` | 2026-10-12 | #362 | Bellwether Vale (3D WebGL Prototype) | — | Fence vault from every approach; bow carried flat on the back; Sol perf and placement-audit PRs (#351–#355) (#362) |
| `0.0.854` | `0eedc519` | 2026-10-13 | #368 | Bellwether Vale (3D WebGL Prototype) | — | Playtest 5: cluster canopies, seated roots, village yards, inn sign, visual gate; Sol #356–#361, #363–#367 (#368) |
| `0.0.855` | `0b45a36a` | 2026-10-13 | #385 | Bellwether Vale (3D WebGL Prototype) | `0.0.15` | 0.0.15: shade and soft shadows, Gothic interiors, graded fields, bow clear of the shoulder; Sol #369–#383 (#385) |
| `0.0.856` | `9ab40b38` | 2026-10-13 | #437 | Bellwether Vale (3D WebGL Prototype) | `0.0.16` | 0.0.16: crowns, grass, residents, camera and the Air cuts; Sol #384–#430 (#437) |
| `0.0.857` | `5da27767` | 2026-10-14 | #447 | Bellwether Vale (3D WebGL Prototype) | `0.0.17` | 0.0.17: Continue at night draws the land and the hero again; Sol #442, #443 (#447) |
| `0.0.858` | `421d34b9` | 2026-10-14 | #458 | Bellwether Vale (3D WebGL Prototype) | `0.0.18` | 0.0.18: clean grass in motion, crowns on their boughs, no pop-in; Sol #431–#456 (#458) |
| `0.0.859` | `77c6866e` | 2026-10-17 | #610 | Bellwether Vale (3D WebGL Prototype) | `0.0.19` | 0.0.19: hero oaks on slopes, bark seams, bow at rest, foliage and grass cost cuts; Sol #564–#624 (#610) |
| `0.0.860` | `b204654c` | 2026-10-17 | #631 | Bellwether Vale (3D WebGL Prototype) | `0.0.20` | 0.0.20: the hero pine replaces the solitary pine; the play gate stops counting scripted moves as jumps (#631) |
| `0.0.861` | `570a8591` | 2026-10-17 | #632 | Bellwether Vale (3D WebGL Prototype) | `0.0.21` | 0.0.21: the nocked arrow reads from the shoulder camera (#632) |
| `0.0.862` | `99455b4b` | 2026-10-17 | #634 | Bellwether Vale (3D WebGL Prototype) | — | Skip render setup for empty forest-floor batches (#634) |
| `0.0.863` | `7884c88c` | 2026-10-17 | #640 | Bellwether Vale (3D WebGL Prototype) | `0.0.22` | 0.0.22: keep the hero pine's lateral needle pads within 0.5 m of their limb (#640) |
| `0.0.864` | `967d87e6` | 2026-10-17 | #637 | Bellwether Vale (3D WebGL Prototype) | — | Cull empty regions of tree placement bounds (#637) |
| `0.0.865` | `24629cf7` | 2026-10-17 | #638 | Bellwether Vale (3D WebGL Prototype) | — | Resend cached forest-floor coverage on prefix growth (#638) |
| `0.0.866` | `de65370d` | 2026-10-17 | #630 | Bellwether Vale (3D WebGL Prototype) | — | Tighten sea visibility bounds around wet coastal cells (#630) |
| `0.0.867` | `9c82b8ee` | 2026-10-17 | #633 | Bellwether Vale (3D WebGL Prototype) | — | Upload only changed static tree instance slots (#633) |
| `0.0.868` | `d40777b7` | 2026-10-17 | #636 | Bellwether Vale (3D WebGL Prototype) | — | Trim fully faded grass instance tails (#636) |
| `0.0.869` | `bcb881c0` | 2026-10-18 | #649 | Repository Docs, CI & Tooling | — | Play gate: deterministic budget rule (draws and triangles vs live); pacing becomes advisory (#649) |
| `0.0.870` | `63252c4d` | 2026-10-18 | #647 | Repository Docs, CI & Tooling | `0.0.23` | 0.0.23: release record; today's merges (#637, #638, #630, #633, #636) (#647) |
| `0.0.871` | `0a8eeb2c` | 2026-10-18 | #644 | Bellwether Vale (3D WebGL Prototype) | — | Skip unused tree fade noise at complete coverage (#644) |
| `0.0.872` | `9c16df44` | 2026-10-18 | #641 | Bellwether Vale (3D WebGL Prototype) | — | Bound grass colour and edge sampling with one centroid vector (#641) |
| `0.0.873` | `32a7136d` | 2026-10-18 | #651 | Repository Docs, CI & Tooling | — | Play gate: hero jumps and pacing are advisory; pacing fails only beyond twice the A/A band (#651) |
| `0.0.874` | `44732010` | 2026-10-18 | #650 | Bellwether Vale (3D WebGL Prototype) | — | Reuse the foliage alpha texture footprint (#650) |
| `0.0.875` | `1743c948` | 2026-10-18 | #635 | Bellwether Vale (3D WebGL Prototype) | — | Skip shadow filtering at zero intensity (#635) |
| `0.0.876` | `ef4222d8` | 2026-10-18 | #652 | Repository Docs, CI & Tooling | — | Record the live 0.0.23 self-review in the performance log (#652) |
| `0.0.877` | `7d7eacd7` | 2026-10-18 | #646 | Bellwether Vale (3D WebGL Prototype) | — | Fix grass capture lighting focus at the physical player (#646) |
| `0.0.878` | `e3b81ca9` | 2026-10-18 | #653 | Bellwether Vale (3D WebGL Prototype) | — | Skip live foliage diagnostics when cloning tree materials (#653) |
| `0.0.879` | `f515599e` | 2026-10-18 | #654 | Bellwether Vale (3D WebGL Prototype) | — | Cache unchanged single-directional-shadow foliage uniforms (#654) |
| `0.0.880` | `5144dd39` | 2026-10-18 | #655 | Bellwether Vale (3D WebGL Prototype) | — | Skip unchanged foliage shake uniform submissions (#655) |
| `0.0.881` | `670b96db` | 2026-10-18 | #657 | Bellwether Vale (3D WebGL Prototype) | — | Cache foliage mover slots alongside the shake uniform cache (#657) |
| `0.0.882` | `b97f2289` | 2026-10-18 | #659 | Bellwether Vale (3D WebGL Prototype) | — | Cull leaf colour and depth batches with crown-only bounds (#659) |
| `0.0.883` | `617a5ae8` | 2026-10-18 | #658 | Bellwether Vale (3D WebGL Prototype) | — | Trim unused bottom rows from wildlife bone textures (#658) |
| `0.0.884` | `77d489b0` | 2026-10-18 | #660 | Repository Docs, CI & Tooling | `0.0.24` | 0.0.24: record and version (#657, #658, #659 performance merges) (#660) |
| `0.0.885` | `06ef7708` | 2026-10-18 | #661 | Bellwether Vale (3D WebGL Prototype) | — | Cull packed forest shadow batches outside the sun map (#661) |
| `0.0.886` | `63604e2a` | 2026-10-18 | #662 | Bellwether Vale (3D WebGL Prototype) | — | Skip static forest shadow matrix composition (#662) |
| `0.0.887` | `bd304388` | 2026-10-18 | #663 | Bellwether Vale (3D WebGL Prototype) | `0.0.25` | 0.0.25: move detached oak clumps onto their nearest wood (no card removed) (#663) |
| `0.0.888` | `03d82c32` | 2026-10-18 | #665 | Bellwether Vale (3D WebGL Prototype) | `0.0.26` | 0.0.26: one shared detached-clump rule for the generator and the canopy audit (#665) |
| `0.0.889` | `885436d7` | 2026-10-18 | #667 | Bellwether Vale (3D WebGL Prototype) | `0.0.27` | 0.0.27: radius-gated oak clump snap (owner-approved triangle exception +5,000) (#667) |
| `0.0.890` | `e0f51617` | 2026-10-18 | #666 | Bellwether Vale (3D WebGL Prototype) | — | Match grass brightness coverage to rendered blade width (#666) |
| `0.0.891` | `163ee68e` | 2026-10-18 | #668 | Repository Docs, CI & Tooling | — | Record 0.0.27: triangle exception, new baseline, same-pose check (#668) |
| `0.0.892` | `98799da7` | 2026-10-18 | #669 | Bellwether Vale (3D WebGL Prototype) | `0.0.28` | 0.0.28: cull orchard cards beyond the audit reach (no card moves) (#669) |
| `0.0.893` | `30d1f0d8` | 2026-10-18 | #670 | Repository Docs, CI & Tooling | — | Record 0.0.28 in the performance log: orchard cull and the same-pose comparison (#670) |
| `0.0.894` | `22b9fd1b` | 2026-10-18 | #672 | Bellwether Vale (3D WebGL Prototype) | — | Apply world-metre orchard reach to shared crown geometry (#672) |
| `0.0.895` | `4b4982bf` | 2026-10-18 | #674 | Repository Docs, CI & Tooling | `0.0.29` | 0.0.29: orchard culling matches the audit's world reach (#674) |
| `0.0.896` | `cf8c2d62` | 2026-10-18 | #676 | Repository Docs, CI & Tooling | — | Record 0.0.29 in the performance log: world-reach cull, gates and same-pose clip (#676) |
| `0.0.897` | `d244d396` | 2026-10-18 | #677 | Repository Docs, CI & Tooling | — | Log the 0.0.29 covered-pixel check against 0.0.24 (#677) |
| `0.0.898` | `2a13d6cd` | 2026-10-19 | #679 | Bellwether Vale (3D WebGL Prototype) | — | perf: skip forest-floor distances outside the fade band (#679) |
| `0.0.899` | `a9adc92d` | 2026-10-19 | #681 | Repository Docs, CI & Tooling | — | test: reject changing live revisions in budget probes (#681) |
| `0.0.900` | `2dd13cff` | 2026-10-19 | #675 | Bellwether Vale (3D WebGL Prototype) | — | Cull shadow-only tree parts independently inside guarded sun bounds (#675) |
| `0.0.901` | `f96639bf` | 2026-10-19 | #680 | Repository Docs, CI & Tooling | — | perf: reuse canopy support traversal bounds (#680) |
| `0.0.902` | `8f3c9bda` | 2026-10-19 | #678 | Repository Docs, CI & Tooling | — | test: sample distinct completed frames in render budget gate (#678) |
| `0.0.903` | `bf9261fa` | 2026-10-19 | #673 | Repository Docs, CI & Tooling | — | Start budget probes from shot gameplay instead of waiting for title (#673) |
| `0.0.904` | `52dd4e3a` | 2026-10-19 | #684 | Repository Docs, CI & Tooling | — | test: align budget fixtures with shot completed frames (#684) |
| `0.0.905` | `4dd0daea` | 2026-10-19 | #688 | Repository Docs, CI & Tooling | `0.0.30` | 0.0.30: tree seating, bark cutouts and canopy audit witnesses (#684, #685, #686, #687) (#688) |
| `0.0.906` | `39bb731f` | 2026-10-19 | #689 | Bellwether Vale (3D WebGL Prototype) | — | fix: restore near-crown support omitted from 0.0.30 (#689) |
| `0.0.907` | `07570ab0` | 2026-10-19 | #689 | Repository Docs, CI & Tooling | `0.0.31` | 0.0.31: restore the Tree32 support pass (#689) (#691) |
| `0.0.908` | `2def3b0e` | 2026-10-19 | #692 | Bellwether Vale (3D WebGL Prototype) | `0.0.32` | 0.0.32: soft luminance cap on warm grass tips (pinned per-pixel check) (#692) |
| `0.0.909` | `b3177346` | 2026-10-19 | #693 | Bellwether Vale (3D WebGL Prototype) | `0.0.33` | 0.0.33: revert the 0.0.32 grass tip cap (effect unverified; live-vs-live noise) (#693) |
| `0.0.910` | `de2f4f1d` | 2026-10-20 | #694 | Repository Docs, CI & Tooling | — | fix: restore thin-needle evidence in canopy audits (#694) |
| `0.0.911` | `8ad6077f` | 2026-10-20 | #690 | Bellwether Vale (3D WebGL Prototype) | — | fix: reconnect birch twigs orphaned by canopy linking (#690) |
| `0.0.912` | `718f1d44` | 2026-10-20 | #686 | Bellwether Vale (3D WebGL Prototype) | — | perf: skip provably opaque tree wood cutouts (#686) (#727) |
| `0.0.913` | `d2c83271` | 2026-10-20 | #728 | Repository Docs, CI & Tooling | `0.0.34` | 0.0.34: thin-needle audit evidence, birch twig roots, opaque bark cutouts (#694, #690, #686) (#728) |
| `0.0.914` | `15de8cc1` | 2026-10-20 | #732 | Bellwether Vale (3D WebGL Prototype) | `0.0.35` | 0.0.35: grass tip cap in scene light (the 0.0.32 cap never acted) (#732) |
| `0.0.915` | `8c324a2e` | 2026-10-20 | #734 | Bellwether Vale (3D WebGL Prototype) | — | Reuse unchanged reflection detail bounds while the camera moves (#734) |
| `0.0.916` | `a4cc342d` | 2026-10-20 | #726 | Bellwether Vale (3D WebGL Prototype) | — | Bound branch anchor search shells to the wood grid (#726) |
| `0.0.917` | `eef10100` | 2026-10-20 | #731 | Bellwether Vale (3D WebGL Prototype) | — | Bound leaf twig-anchor queries to sampled grid cells (#731) |
| `0.0.918` | `e854ec60` | 2026-10-20 | #729 | Bellwether Vale (3D WebGL Prototype) | — | Keep repaired birch graft roots on their supporting wind phase (#729) |
| `0.0.919` | `91a3c1f8` | 2026-10-20 | #730 | Bellwether Vale (3D WebGL Prototype) | — | Reconnect supplied oak graft roots after leaf placement (#730) |
| `0.0.920` | `f85ca583` | 2026-10-20 | #733 | Bellwether Vale (3D WebGL Prototype) | — | Seat replacement tree roots against their rendered geometry (#733) |
| `0.0.921` | `67a7ed1a` | 2026-10-20 | #725 | Bellwether Vale (3D WebGL Prototype) | — | Cull empty rotated corners of tree placement bounds (#725) |
| `0.0.922` | `a2098b45` | 2026-10-20 | #723 | Bellwether Vale (3D WebGL Prototype) | — | Skip distance fades for rejected forest instances (#723) |
| `0.0.923` | `7f679b9b` | 2026-10-20 | #724 | Bellwether Vale (3D WebGL Prototype) | — | Combine forest bound tests into one plane walk (#724) |
| `0.0.924` | `41a75420` | 2026-10-20 | #735 | Bellwether Vale (3D WebGL Prototype) | `0.0.36` | 0.0.36: oak crowns hold to their wood (hero oaks 443 to 0 detached clumps) (#735) |
| `0.0.925` | `81b8195f` | 2026-10-20 | #736 | Bellwether Vale (3D WebGL Prototype) | — | Reuse leaf-island search scratch during forest loading (#736) |
| `0.0.926` | `a42f11f6` | 2026-10-20 | #739 | Bellwether Vale (3D WebGL Prototype) | `0.0.37` | 0.0.37: birch, fir and palm foliage holds to its wood (canopy gate passes with no baseline) (#739) |
| `0.0.927` | `8a1746de` | 2026-10-21 | #737 | Bellwether Vale (3D WebGL Prototype) | — | Stop oak seating searches once a component has wood support (#737) |
| `0.0.928` | `635d63d2` | 2026-10-21 | #701 | Bellwether Vale (3D WebGL Prototype) | — | fix: sample grass lighting inside covered triangles (#701) |
| `0.0.929` | `cacffa06` | 2026-10-21 | #743 | Bellwether Vale (3D WebGL Prototype) | `0.0.38` | 0.0.38: pop-in measured on live; furniture fades behind the windows (#743) |
| `0.0.930` | `5c3804cb` | 2026-10-21 | #738 | Bellwether Vale (3D WebGL Prototype) | — | Cull settled arrow trails after their warm-up interval (#738) |
| `0.0.931` | `b52dc0f3` | 2026-10-21 | #741 | Bellwether Vale (3D WebGL Prototype) | — | Cull floating arrow trails after their warm-up interval (#741) |
| `0.0.932` | `9544fae6` | 2026-10-21 | #740 | Bellwether Vale (3D WebGL Prototype) | — | Skip unused wood search for already-supported foliage (#740) |
| `0.0.933` | `a3396ee1` | 2026-10-21 | #742 | Bellwether Vale (3D WebGL Prototype) | — | Skip fixed leaf prepass local matrix rebuilds (#742) |
| `0.0.934` | `aff6e346` | 2026-10-21 | #744 | Bellwether Vale (3D WebGL Prototype) | — | Yield inside resident surface preparation buffers (#744) |
| `0.0.935` | `7053ef98` | 2026-10-21 | #745 | Bellwether Vale (3D WebGL Prototype) | — | Avoid singleton array buckets in exact resident welds (#745) |
| `0.0.936` | `ca869ecd` | 2026-10-21 | #748 | Bellwether Vale (3D WebGL Prototype) | — | Remove the duplicate weldExactSteps left by the #744/#745 squashes (#748) |
| `0.0.937` | `0536353b` | 2026-10-21 | #747 | Bellwether Vale (3D WebGL Prototype) | — | perf: skip empty animal contact skin refreshes (#747) |
| `0.0.938` | `4ea5b5a4` | 2026-10-21 | #746 | Bellwether Vale (3D WebGL Prototype) | — | perf: reuse animal centre ground samples (#746) |
| `0.0.939` | `3596f1e8` | 2026-10-21 | #752 | Bellwether Vale (3D WebGL Prototype) | `0.0.39` | 0.0.39: hero oaks with real limbs and lobed crowns (#752) |
| `0.0.940` | `b2635c4c` | 2026-10-21 | #758 | Bellwether Vale (3D WebGL Prototype) | `0.0.40` | 0.0.40: generated birches (#758) |
| `0.0.941` | `4749be77` | 2026-10-21 | #760 | Bellwether Vale (3D WebGL Prototype) | `0.0.41` | 0.0.41: the floor under near grass takes the light the blades take (#760) |
| `0.0.942` | `c00be101` | 2026-10-21 | #761 | Bellwether Vale (3D WebGL Prototype) | `0.0.42` | 0.0.42: real bark on the supplied broadleaves that had none (#761) |
| `0.0.943` | `9e1772a0` | 2026-10-21 | #763 | Bellwether Vale (3D WebGL Prototype) | `0.0.43` | 0.0.43: generated bushes (#763) |
| `0.0.944` | `669968b8` | 2026-10-21 | #754 | Bellwether Vale (3D WebGL Prototype) | — | Reuse bilinear leaf-opacity texel coordinates (#754) |
| `0.0.945` | `954113ac` | 2026-10-21 | #755 | Bellwether Vale (3D WebGL Prototype) | — | Avoid repeated hand-support projections during resident arrivals (#755) |
| `0.0.946` | `c29b423b` | 2026-10-21 | #756 | Bellwether Vale (3D WebGL Prototype) | — | Yield during resident hand-surface preparation scans (#756) |
| `0.0.947` | `a78b7cd1` | 2026-10-21 | #759 | Bellwether Vale (3D WebGL Prototype) | — | Avoid quadratic resident hand-component membership scans (#759) |
| `0.0.948` | `8e96a186` | 2026-10-21 | #762 | Bellwether Vale (3D WebGL Prototype) | — | Reuse scratch vectors while assigning leaf branch wind (#762) |
| `0.0.949` | `fcfd7996` | 2026-10-21 | #764 | Bellwether Vale (3D WebGL Prototype) | `0.0.44` | 0.0.44: generated orchard trees (#764) |
| `0.0.950` | `0a9c0383` | 2026-10-21 | #766 | Bellwether Vale (3D WebGL Prototype) | `0.0.45` | 0.0.45: the generated sentinel (#766) |
| `0.0.951` | `6ac4f9a5` | 2026-10-21 | #765 | Repository Docs, CI & Tooling | — | Await browser profile cleanup before budget gate exit (#765) |
| `0.0.952` | `c26592eb` | 2026-10-21 | #750 | Bellwether Vale (3D WebGL Prototype) | — | Avoid full object sorting during resident seat preparation (#750) |
| `0.0.953` | `170805d2` | 2026-10-21 | #751 | Bellwether Vale (3D WebGL Prototype) | — | Read immutable forest floor bounds during culling (#751) |
| `0.0.954` | `9394371f` | 2026-10-21 | #753 | Bellwether Vale (3D WebGL Prototype) | — | Repair opaque needle islands missed by the fine sampling grid (#753) |
| `0.0.955` | `cb389782` | 2026-10-21 | #769 | Bellwether Vale (3D WebGL Prototype) | `0.0.46` | 0.0.46: every broadleaf crown sways by its own limbs (#769) |
| `0.0.956` | `9cc35897` | 2026-10-21 | #771 | Bellwether Vale (3D WebGL Prototype) | `0.0.47` | 0.0.47: crowns held by their wood at the middle and far levels too (#771) |
| `0.0.957` | `eaf8a70b` | 2026-10-21 | #767 | Repository Docs, CI & Tooling | — | Invalidate old tree motion receipts before failed captures (#767) |
| `0.0.958` | `fda255ad` | 2026-10-21 | #757 | Bellwether Vale (3D WebGL Prototype) | — | Yield during arriving resident head-weight repair (#757) |
| `0.0.959` | `bcac956a` | 2026-10-21 | #772 | Bellwether Vale (3D WebGL Prototype) | — | Reuse sea visibility within the water render pass (#772) |
| `0.0.960` | `db2fae9a` | 2026-10-21 | #770 | Bellwether Vale (3D WebGL Prototype) | — | Reserve pending sun shadow refresh for the main view (#770) |
| `0.0.961` | `b13ce865` | 2026-10-21 | #773 | Bellwether Vale (3D WebGL Prototype) | `0.0.48` | 0.0.48: far crowns rebuilt like the nearer ones (#773) |
| `0.0.962` | `e3d27eca` | 2026-11-14 | #775 | Bellwether Vale (3D WebGL Prototype) | — | Engine-agnostic core: src/core with an import-boundary check (#775) |
| `0.0.963` | `7b8da61a` | 2026-11-14 | #776 | Bellwether Vale (3D WebGL Prototype) | — | Core rules: schedules, riding, routing, animals and targeting leave the renderer (#776) |
| `0.0.964` | `0f88adcc` | 2026-11-14 | #777 | Bellwether Vale (3D WebGL Prototype) | — | Core rules: the hero, hostiles, the bow, the day's clock, the journey, camera and doors (#777) |
| `0.0.965` | `03278b88` | 2026-11-14 | #778 | Bellwether Vale (3D WebGL Prototype) | — | Core data: behaviour tables, world placement rules and the portable data export (#778) |
| `0.0.966` | `d2975ab1` | 2026-11-14 | #779 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Asset manifest: every model, texture, image and sound, with an Unreal plan (#779) |
| `0.0.967` | `fa123e85` | 2026-11-14 | #780 | Repository Docs, CI & Tooling | — | Porting notes: system mapping, conventions, the web target and a roadmap (#780) |
| `0.0.968` | `d293602b` | 2026-11-14 | #781 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Unreal seed: a source-only C++ project mirroring the core's data types (#781) |
| `0.0.969` | `4bc4e7c1` | 2026-11-14 | #782 | Reference Engine Study (Isolated) | — | Cleanup: stale records, one-off scripts and private details (#782) |
| `0.0.970` | `d2d73bed` | 2026-11-14 | #783 | Bellwether Vale (3D WebGL Prototype) | — | Cleanup: dead code, and a README and docs index for the repository as it is (#783) |
| `0.0.971` | `24a99b06` | 2026-11-15 | #784 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Core rules: a test for every rule that left the renderer, and a parity check for the C++ mirror (#784) |
| `0.0.972` | `43440932` | 2026-11-15 | #785 | Reference Engine Study (Isolated) | — | Hygiene: no account wording, no tool-named branches or reviewers (#785) |
| `0.0.973` | `4b00c8f5` | 2026-11-15 | #786 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Asset manifest: the Fab pack that replaces each family and each file (#786) |
| `0.0.974` | `805e514e` | 2026-11-15 | #787 | Reference Engine Study (Isolated) | — | Hygiene: the separate Gothic 3 study names no tools and no publication workflow (#787) |
| `0.0.975` | `d9b789f0` | 2026-11-15 | #788 | Repository Docs, CI & Tooling | — | Records: three engineering notes no longer refer to a removed handover note (#788) |
| `0.0.976` | `00f6a82f` | 2026-11-15 | #789 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Asset manifest: every Fab listing checked on its page, and first choices revised (#789) |
| `0.0.977` | `7c6ef0c3` | 2026-11-15 | #790 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Unreal seed: every source file built, linked and run against stand-ins (#790) |
| `0.0.978` | `ebf5848a` | 2026-11-15 | #791 | Repository Docs, CI & Tooling | — | Play gate: wait for a whole live deployment and report a failed load (#791) |
| `0.0.979` | `fbf57755` | 2026-11-15 | #792 | Engine-Agnostic Core & Unreal 5.9 Seed | — | CI check for drift between the core and the Unreal seed (#792) |
| `0.0.980` | `57bd6865` | 2026-11-15 | #793 | Repository Docs, CI & Tooling | — | Play gate: start the browser without the GPU watchdog (#793) |
| `0.0.981` | `803d5c91` | 2026-11-15 | #794 | Repository Docs, CI & Tooling | — | Docs: every Unreal statement is sourced and checked, every link and file name resolves (#794) |
| `0.0.982` | `ab56c2e0` | 2026-11-15 | #795 | Repository Docs, CI & Tooling | — | CI check that a pull request adds nothing private (#795) |
| `0.0.983` | `a2c091b7` | 2026-11-15 | #797 | Repository Docs, CI & Tooling | — | Smoke test of the published build, run by CI after every deploy (#797) |
| `0.0.984` | `bbfe884a` | 2026-11-15 | #798 | Repository Docs, CI & Tooling | — | Docs: a scored review of the Unreal seed (#798) |
| `0.0.985` | `8aacc10c` | 2026-11-15 | #799 | Repository Docs, CI & Tooling | — | Update Vite and Vitest in the lockfile to clear four advisories (#799) |
| `0.0.986` | `4d5a9e35` | 2026-11-15 | #800 | Bellwether Vale (3D WebGL Prototype) | — | Core: the table of interactables leaves the scene layer (#800) |
| `0.0.987` | `3ea94660` | 2026-11-15 | #801 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Manifest: files with an open question are replaced before anything ships (#801) |
| `0.0.988` | `4f1ab05c` | 2026-11-15 | #802 | Bellwether Vale (3D WebGL Prototype) | — | Core: the score's director and the world's sound leave the scene layer (#802) |
| `0.0.989` | `74b0a1c6` | 2026-11-15 | #803 | Bellwether Vale (3D WebGL Prototype) | — | The Gothic 3 study is a separate project by construction, outside the seed's checks (#803) |
| `0.0.990` | `446bfe81` | 2026-11-15 | #804 | Bellwether Vale (3D WebGL Prototype) | — | Core: where stones lie, where plants may grow and what grows on the woodland floor leave the scene layer (#804) |
| `0.0.991` | `2e177f4a` | 2026-11-15 | #805 | Bellwether Vale (3D WebGL Prototype) | — | Remove the unused broadleaf and the asset library hook (#805) |
| `0.0.992` | `1199bf46` | 2026-11-15 | #806 | Engine-Agnostic Core & Unreal 5.9 Seed | — | A room's grid keeps no fractional number of its own: the cause of the npcSchedules failure (#806) |
| `0.0.993` | `bdfd4f18` | 2026-11-15 | #807 | Bellwether Vale (3D WebGL Prototype) | — | Core: the sky's keys, the sun's and moon's places and the light's balance leave the scene layer (#807) |
| `0.0.994` | `72496d8d` | 2026-11-15 | #808 | Repository Docs, CI & Tooling | — | The game's tests get one time limit wherever they run: the cause of the hero-turn test's failure (#808) |
| `0.0.995` | `ef46f92c` | 2026-11-15 | #809 | Bellwether Vale (3D WebGL Prototype) | — | Core: a resident's day and a hostile's fight leave the scene layer (#809) |
| `0.0.996` | `f7e1b14e` | 2026-11-15 | #810 | Bellwether Vale (3D WebGL Prototype) | — | Core: what an animal does leaves the scene layer (#810) |
| `0.0.997` | `d6059c7c` | 2026-11-15 | #811 | Bellwether Vale (3D WebGL Prototype) | — | Core: what the wanderer does leaves the scene layer (#811) |
| `0.0.998` | `245ad660` | 2026-11-15 | #812 | Bellwether Vale (3D WebGL Prototype) | — | Core: the look of the final image leaves the scene layer, and what the scene layer still decides is listed (#812) |
| `0.0.999` | `54fe5326` | 2026-11-15 | #813 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Unreal seed: every engine name it assumes, checked against public sources (#813) |
| `0.0.1000` | `78e0be1e` | 2026-11-15 | #814 | Repository Docs, CI & Tooling | — | Unreal docs: the web target's sources read on their pages (#814) |
| `0.0.1001` | `9a6f6378` | 2026-11-15 | #815 | Bellwether Vale (3D WebGL Prototype) | — | Core: the shot leaves the scene layer (#815) |
| `0.0.1002` | `f8590963` | 2026-11-15 | #816 | Bellwether Vale (3D WebGL Prototype) | — | Core: a sitting's rules leave the application (#816) |
| `0.0.1003` | `370c9ce2` | 2026-11-15 | #817 | Bellwether Vale (3D WebGL Prototype) | — | Core: who speaks when leaves the scene layer (#817) |
| `0.0.1004` | `ca6916ef` | 2026-11-15 | #818 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Core: carrying loose cargo leaves the physics module (#818) |
| `0.0.1005` | `10e08441` | 2026-11-15 | #819 | Bellwether Vale (3D WebGL Prototype) | — | Core: reviving a save and the last small rules leave the scene layer (#819) |
| `0.0.1006` | `54e9daf7` | 2026-11-15 | #820 | Bellwether Vale (3D WebGL Prototype) | — | Core: an animal's pace and how long its gestures last leave the scene layer (#820) |
| `0.0.1007` | `fbe4b246` | 2026-11-16 | #821 | Bellwether Vale (3D WebGL Prototype) | — | Core: what a shot frightens and what cover stops leave the scene layer (#821) |
| `0.0.1008` | `6cac7410` | 2026-11-16 | #822 | Bellwether Vale (3D WebGL Prototype) | — | Core: waking after a fall, entering a journey and saving leave the application (#822) |
| `0.0.1009` | `ca167859` | 2026-11-16 | #823 | Bellwether Vale (3D WebGL Prototype) | — | Core: who may mount, which fight wakes sleepers and who calls out leave the scene layer (#823) |
| `0.0.1010` | `d3921041` | 2026-11-16 | #824 | Bellwether Vale (3D WebGL Prototype) | — | The scene reads the core's values instead of typing them again (#824) |
| `0.0.1011` | `010d58ff` | 2026-11-16 | #825 | Bellwether Vale (3D WebGL Prototype) | — | Core: the props its rules name, and the field fence's thickness (#825) |
| `0.0.1012` | `ce486ac1` | 2026-11-16 | #826 | Bellwether Vale (3D WebGL Prototype) | — | Data: the forest that is exported is the forest that is played (#826) |
| `0.0.1013` | `8836e7f5` | 2026-11-16 | #827 | Bellwether Vale (3D WebGL Prototype) | — | Core: who sees a trespass, and the sizes figures are drawn at (#827) |
| `0.0.1014` | `2e9b196d` | 2026-11-16 | #828 | Bellwether Vale (3D WebGL Prototype) | — | Core: the props its rules lean on stand where its layout puts them (#828) |
| `0.0.1015` | `85467254` | 2026-11-16 | #829 | Bellwether Vale (3D WebGL Prototype) | — | Core: the values the scene typed again come from the core (#829) |
| `0.0.1016` | `11301a5b` | 2026-11-16 | #830 | Bellwether Vale (3D WebGL Prototype) | — | Core: grazing, the time to stand, the save moments and the remarks leave the scene layer (#830) |
| `0.0.1017` | `8057b3d9` | 2026-11-16 | #831 | Bellwether Vale (3D WebGL Prototype) | — | Core: what a fourth reading of the scene layer found leaves it (#831) |
| `0.0.1018` | `03c368a8` | 2026-11-16 | #832 | Repository Docs, CI & Tooling | — | Unreal seed: the review re-scored, and three open engine names corroborated (#832) |
| `0.0.1019` | `d99c25ca` | 2026-11-16 | #833 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Unreal docs: statements brought in line with the code and the sources (#833) |
| `0.0.1020` | `dad4db2c` | 2026-11-16 | #834 | Bellwether Vale (3D WebGL Prototype) | — | Asset manifest: leaf atlases named by what they hold and sourced by how they are made (#834) |
| `0.0.1021` | `a3aed0cf` | 2026-11-16 | #835 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Diagnostics: no cheats in a player's build, and a capture never saves (#835) |
| `0.0.1022` | `01e4671d` | 2026-11-16 | #836 | Bellwether Vale (3D WebGL Prototype) | — | Core: a figure near enough to matter arrives even in view (#836) |
| `0.0.1023` | `7c301aa2` | 2026-11-16 | #837 | Bellwether Vale (3D WebGL Prototype) | — | Scene: one rule for what runs, values read from the core, and no dead code (#837) |
| `0.0.1024` | `f03b81f9` | 2026-11-16 | #838 | Repository Docs, CI & Tooling | — | Unreal seed: the review records the fifth reading and the final checks (#838) |
| `0.0.1025` | `c4af17f3` | 2026-11-16 | #839 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Data README: the raster is flipped if the lighthouse lands in the north (#839) |
| `0.0.1026` | `6aed7398` | 2026-11-16 | #840 | Bellwether Vale (3D WebGL Prototype) | — | Core: a change of graphics quality keeps each hostile's fight (#840) |
| `0.0.1027` | `39851bb3` | 2026-11-16 | #841 | Bellwether Vale (3D WebGL Prototype) | — | Held play: the water stills behind every panel, a skinning is held, the benchmark is a test control (#841) |
| `0.0.1028` | `96552026` | 2026-11-16 | #842 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Physics: the stones walkers stand on and the friction cargo slides on come from the core (#842) |
| `0.0.1029` | `791fdc54` | 2026-11-16 | #843 | Bellwether Vale (3D WebGL Prototype) | — | Core: when a resident stops to talk, Continue's save, the bow's release and an unrecorded line's length (#843) |
| `0.0.1030` | `f9cb8e8d` | 2026-11-16 | #844 | Bellwether Vale (3D WebGL Prototype) | — | Scene: the dead code and wrong comments the sixth reading found (#844) |
| `0.0.1031` | `a901e11d` | 2026-11-16 | #845 | Bellwether Vale (3D WebGL Prototype) | — | Scene: nine methods nothing calls and a field nothing reads (#845) |
| `0.0.1032` | `5de1b707` | 2026-11-16 | #846 | Repository Docs, CI & Tooling | — | Unreal seed: the review records the sixth reading and the final checks (#846) |
| `0.0.1033` | `1402a69c` | 2026-11-16 | #847 | Engine-Agnostic Core & Unreal 5.9 Seed | `tag:v0.0.48` | Core: wading's numbers are tuning the port reads (#847) |
| `0.0.1034` | `961a23f7` | 2026-11-16 | #850 | Reference Engine Study (Isolated) | — | README leads with Tervain's own picture and the launch link; the 0.0.48 release record (#850) |
| `0.0.1035` | `941fc4b0` | 2026-11-16 | #849 | Bellwether Vale (3D WebGL Prototype) | — | The live address and the model host follow the account's new name (#849) |
| `0.0.1036` | `f40c713b` | 2026-11-16 | #848 | Repository Docs, CI & Tooling | — | Unreal conventions: an interface image takes no texture suffix (#848) |
| `0.0.1037` | `9bc0d854` | 2026-11-16 | #851 | Repository Docs, CI & Tooling | — | Unreal seed: the register records the port, and the documents and notices that had gone stale (#851) |
| `0.0.1038` | `8cd083eb` | 2026-11-16 | #852 | Repository Docs, CI & Tooling | — | Hardening: loopback dev servers, Vite's patched floor, and a gate that refuses an unidentified build (#852) |
| `0.0.1039` | `c750b95f` | 2026-11-16 | #853 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Unreal seed: the data subsystem holds the tables it loads (#853) |
| `0.0.1040` | `62faaf1a` | 2026-11-16 | #854 | Bellwether Vale (3D WebGL Prototype) | `0.0.49` | 0.0.49: the date palm's far trunk and a supplied oak's middle crown (#854) |
| `0.0.1041` | `0c130e3b` | 2026-11-16 | #855 | Repository Docs, CI & Tooling | — | Seed review and register: no pull request is left open, and the day's last checks (#855) |
| `0.0.1042` | `282e89c6` | 2026-11-16 | #856 | Repository Docs, CI & Tooling | — | CI: every job has a time limit (#856) |
| `0.0.1043` | `c826c424` | 2026-11-17 | #857 | Bellwether Vale (3D WebGL Prototype) | — | Canvases the game reads back are CPU canvases (#857) |
| `0.0.1044` | `2085e152` | 2026-11-17 | #858 | Bellwether Vale (3D WebGL Prototype) | — | The forest the core exports is the one the game plants (#858) |
| `0.0.1045` | `9632d7d4` | 2026-11-17 | #859 | Bellwether Vale (3D WebGL Prototype) | — | The tree models are built faster, to the same bytes (#859) |
| `0.0.1046` | `d8d6fa0d` | 2026-11-17 | #860 | Engine-Agnostic Core & Unreal 5.9 Seed | — | The woodland floor the core exports is the one the game lays (#860) |
| `0.0.1047` | `00651d71` | 2026-11-17 | #861 | Bellwether Vale (3D WebGL Prototype) | — | Fractal noise is painted 2.5 times as fast, to the bit (#861) |
| `0.0.1048` | `504c3015` | 2026-11-17 | #862 | Repository Docs, CI & Tooling | — | Tests read the shipped model files through one fixture (#862) |
| `0.0.1049` | `7c7d1ad8` | 2026-11-17 | #863 | Repository Docs, CI & Tooling | — | The README's numbers are checked against the data (#863) |
| `0.0.1050` | `f1c6d6fd` | 2026-11-17 | #864 | Bellwether Vale (3D WebGL Prototype) | — | The hero tree files are compressed losslessly: 11 MiB less to download (#864) |
| `0.0.1051` | `e1052142` | 2026-11-17 | #865 | Bellwether Vale (3D WebGL Prototype) | — | The title menu fetches everything a journey needs ahead (#865) |
| `0.0.1052` | `918e26e3` | 2026-11-17 | #866 | Repository Docs, CI & Tooling | — | CONTRIBUTING lists the checks a pull request must pass (#866) |
| `0.0.1053` | `44b77ae4` | 2026-11-17 | #867 | Repository Docs, CI & Tooling | — | The prototype guide's numbers and people match the game (#867) |
| `0.0.1054` | `5b2e3014` | 2026-11-17 | #868 | Bellwether Vale (3D WebGL Prototype) | — | Models the game keeps let go of their glTF parsers (#868) |
| `0.0.1055` | `d7241670` | 2026-11-17 | #869 | Engine-Agnostic Core & Unreal 5.9 Seed | — | The core's forest and floor are planted with the generated trees the game draws (#869) |
| `0.0.1056` | `07cef613` | 2026-11-17 | #870 | Bellwether Vale (3D WebGL Prototype) | — | The game takes its forest from the core's copy instead of planting it again (#870) |
| `0.0.1057` | `9daa1a04` | 2026-11-17 | #871 | Bellwether Vale (3D WebGL Prototype) | — | A journey loads only the tree models its forest draws (#871) |
| `0.0.1058` | `0cfaac2f` | 2026-11-17 | #872 | Bellwether Vale (3D WebGL Prototype) | — | A built world lets go of the caches only its build reads (#872) |
| `0.0.1059` | `b9d88782` | 2026-11-17 | #873 | Bellwether Vale (3D WebGL Prototype) | — | Merged regions let go of their building arrays (#873) |
| `0.0.1060` | `12c51c8e` | 2026-11-17 | #874 | Repository Docs, CI & Tooling | — | npm run check runs the checks a pull request needs before the play gate (#874) |
| `0.0.1061` | `3220c128` | 2026-11-17 | #875 | Engine-Agnostic Core & Unreal 5.9 Seed | — | The Unreal seed mirrors the wade rule, the first of movement (#875) |
| `0.0.1062` | `d53a0f0c` | 2026-11-17 | #876 | Bellwether Vale (3D WebGL Prototype) | — | The trees are built faster again, to the same bytes (#876) |
| `0.0.1063` | `8bb874e6` | 2026-11-17 | #877 | Bellwether Vale (3D WebGL Prototype) | — | The water's textures look each wave up by lattice step, to the same bytes (#877) |
| `0.0.1064` | `9e10a695` | 2026-11-17 | #878 | Bellwether Vale (3D WebGL Prototype) | — | The world's construction works in longer slices while the loading screen covers it (#878) |
| `0.0.1065` | `327e7b09` | 2026-11-17 | #879 | Repository Docs, CI & Tooling | — | npm run perf:load times each stage of a journey's load, alternating builds (#879) |
| `0.0.1066` | `e218d464` | 2026-11-17 | #880 | Bellwether Vale (3D WebGL Prototype) | — | Loading no longer waits for paints that do not come; Rapier starts from the menu (#880) |
| `0.0.1067` | `812b63a6` | 2026-11-17 | #881 | Engine-Agnostic Core & Unreal 5.9 Seed | — | The Unreal seed mirrors the bow's launch, a fourth rule (#881) |
| `0.0.1068` | `5f1b9af6` | 2026-11-17 | #882 | Repository Docs, CI & Tooling | — | Keep keyboard play working when controller access is denied (#882) |
| `0.0.1069` | `b46a7c2a` | 2026-11-17 | #883 | Repository Docs, CI & Tooling | — | perf:load can stop at the first view; the review doc's Loading item is current (#883) |
| `0.0.1070` | `4afb7437` | 2026-11-17 | #884 | Engine-Agnostic Core & Unreal 5.9 Seed | — | The Unreal seed mirrors the reins and the gallop's stamina, a fifth and sixth rule (#884) |
| `0.0.1071` | `7d02490d` | 2026-11-17 | #885 | Repository Docs, CI & Tooling | — | Update the commercial licensing contact (#885) |
| `0.0.1072` | `db166617` | 2026-11-18 | #886 | Bellwether Vale (3D WebGL Prototype) | — | The trees are built faster a third time, to the same bytes (#886) |
| `0.0.1073` | `957b43aa` | 2026-11-18 | #887 | Repository Docs, CI & Tooling | — | npm run perf:frame counts where a frame's draws and triangles go; the live build's frame by pass (#887) |
| `0.0.1074` | `e7854dea` | 2026-11-18 | #888 | Bellwether Vale (3D WebGL Prototype) | — | The wanderer's shadow is drawn from 15,000 of his own triangles (shadow map 12–22 % lighter) (#888) |
| `0.0.1075` | `2d632518` | 2026-11-18 | #889 | Bellwether Vale (3D WebGL Prototype) | — | The sky's light keeps one image and one filtered target (the frame after a repaint is lighter) (#889) |
| `0.0.1076` | `167a8eab` | 2026-11-18 | #890 | Bellwether Vale (3D WebGL Prototype) | — | The doors are drawn as one batch per material (26 to 78 fewer draws at the village stops) (#890) |
| `0.0.1077` | `9db31a39` | 2026-11-18 | #891 | Bellwether Vale (3D WebGL Prototype) | — | The pushable barrels and crates are drawn as batches too (the doors' batch made general) (#891) |
| `0.0.1078` | `278a40f1` | 2026-11-18 | #892 | Bellwether Vale (3D WebGL Prototype) | — | The settlement's other moving parts join the batches (signs, gates, wheels, bell, pickups) (#892) |
| `0.0.1079` | `a90ef320` | 2026-11-18 | #893 | Bellwether Vale (3D WebGL Prototype) | — | The scatter's chunks are drawn as one batch per material (same triangles, 15 to 63 fewer draws) (#893) |
| `0.0.1080` | `5c39fc52` | 2026-11-18 | #894 | Bellwether Vale (3D WebGL Prototype) | — | The water's reflection draws the wanderer from his 15,000 shadow triangles (#894) |
| `0.0.1081` | `9b52c4bb` | 2026-11-18 | #895 | Bellwether Vale (3D WebGL Prototype) | — | A resident's hand contacts work their matrices out once a query (#895) |
| `0.0.1082` | `3bdf4d8d` | 2026-11-18 | #896 | Bellwether Vale (3D WebGL Prototype) | — | The sun's shadow programs are prepared under the world's lights alone (#896) |

</details>

<details open>
<summary><b>IV · Alderweir & Rillford 3D Valley Optimization (0.0.1083–0.0.1110)</b> — <code>28</code> builds (<code>0.0.1083</code> to <code>0.0.1110</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.1083` | `de22ba64` | 2026-11-18 | #897 | Bellwether Vale (3D WebGL Prototype) | `0.1.0` | Bring Alderweir to the valley in Tervain 0.1.0 (#897) |
| `0.0.1084` | `8780da3a` | 2026-11-18 | #899 | Bellwether Vale (3D WebGL Prototype) | `0.1.1` | Rebuild the valley with original models and music for 0.1.1 (#899) |
| `0.0.1085` | `a6cc159d` | 2026-11-18 | #898 | Repository Docs, CI & Tooling | — | npm run perf:programs: what is compiled for the first view and in play (#898) |
| `0.0.1086` | `0b8b2fb0` | 2026-11-18 | #900 | Bellwether Vale (3D WebGL Prototype) | `0.1.2` | Rillford, character motion and rendering in Tervain 0.1.2 (#900) |
| `0.0.1087` | `f7225716` | 2026-11-18 | #901 | Bellwether Vale (3D WebGL Prototype) | — | Prepare the shrine hall window shader before entering the hall (#901) |
| `0.0.1088` | `751caebb` | 2026-11-18 | #902 | Bellwether Vale (3D WebGL Prototype) | — | A preparation waits for every shader program its materials hold (#902) |
| `0.0.1089` | `0ea754c1` | 2026-11-18 | #903 | Bellwether Vale (3D WebGL Prototype) | — | The sun's shadow warm-up compiles the casters alone: 134 programs for the first view, not 181 (#903) |
| `0.0.1090` | `3948f179` | 2026-11-18 | #904 | Bellwether Vale (3D WebGL Prototype) | — | Three functions nothing calls are gone (#904) |
| `0.0.1091` | `f750f132` | 2026-11-18 | #905 | Bellwether Vale (3D WebGL Prototype) | `0.1.3` | Rework the Grey Strand and character movement in 0.1.3 (#905) |
| `0.0.1092` | `b311b1b7` | 2026-11-18 | #906 | Bellwether Vale (3D WebGL Prototype) | — | The thornback drawn as two batches, not twelve meshes (#906) |
| `0.0.1093` | `510836c3` | 2026-11-18 | #907 | Bellwether Vale (3D WebGL Prototype) | — | Keep the hero visible as the camera moves past a wall (#907) |
| `0.0.1094` | `b1cfbe37` | 2026-11-18 | #908 | Bellwether Vale (3D WebGL Prototype) | — | The settlement's shells drawn as one batch per surface (#908) |
| `0.0.1095` | `7ec9995f` | 2026-11-18 | #909 | Bellwether Vale (3D WebGL Prototype) | — | A scene's teardown releases its batches' data textures and its meshes' shadow materials (#909) |
| `0.0.1096` | `e68d93a9` | 2026-11-18 | #910 | Bellwether Vale (3D WebGL Prototype) | — | A resident's pose brings the figure's matrices up to date once, not three times over (#910) |
| `0.0.1097` | `330f95a9` | 2026-11-19 | #911 | Bellwether Vale (3D WebGL Prototype) | — | The figures' vertex measures work their matrices out once, not for every point (#911) |
| `0.0.1098` | `38913cbe` | 2026-11-19 | #912 | Bellwether Vale (3D WebGL Prototype) | — | The woodland's waymarkers and ruin drawn as one batch per surface (#912) |
| `0.0.1099` | `8345dc1d` | 2026-11-19 | #913 | Bellwether Vale (3D WebGL Prototype) | — | The shader warm-up leaves out the parts batches draw: 130 programs at the first view where it made 136 (#913) |
| `0.0.1100` | `c58c4c86` | 2026-11-19 | #914 | Bellwether Vale (3D WebGL Prototype) | — | The batched shells let go of their own geometry: the settlement holds them once (−24 MB) (#914) |
| `0.0.1101` | `43cd0353` | 2026-11-19 | #915 | Bellwether Vale (3D WebGL Prototype) | — | The stars by day and the empty droplet pool are left out of every pass (#915) |
| `0.0.1102` | `03eb0182` | 2026-11-19 | #916 | Engine-Agnostic Core & Unreal 5.9 Seed | — | The terrain's clearance and the ground's wetness skip the roads and streams beyond their reach (#916) |
| `0.0.1103` | `2f95836d` | 2026-11-19 | #917 | Bellwether Vale (3D WebGL Prototype) | — | The water's textures are made in a worker while the main thread builds the terrain (#917) |
| `0.0.1104` | `80d1d3c0` | 2026-11-19 | #918 | Repository Docs, CI & Tooling | — | Docs: the review doc's Next list after this round of load and frame work (#918) |
| `0.0.1105` | `98767028` | 2026-11-19 | #919 | Bellwether Vale (3D WebGL Prototype) | — | The canopies' leaf atlas and the bark's noise fields are made in a worker while the terrain is built (#919) |
| `0.0.1106` | `862b4327` | 2026-11-19 | #920 | Bellwether Vale (3D WebGL Prototype) | — | Grass tiles the main camera draws none of are hidden from it (#920) |
| `0.0.1107` | `9bb2437a` | 2026-11-19 | #921 | Bellwether Vale (3D WebGL Prototype) | — | The sea's reflection is left out while the land hides all the sea in view (#921) |
| `0.0.1108` | `15e470cc` | 2026-11-19 | #922 | Bellwether Vale (3D WebGL Prototype) | — | The sea's grid is drawn only while some of the sea is in view (#922) |
| `0.0.1109` | `385dcd4f` | 2026-11-19 | #923 | Repository Docs, CI & Tooling | — | The review doc's Draws item gives the frame as it is after #922 (#923) |
| `0.0.1110` | `5a2a5f7b` | 2026-11-19 | #924 | Bellwether Vale (3D WebGL Prototype) | — | The benchmark says whether a run held a steady 60 Hz (#924) |

</details>

<details open>
<summary><b>V · Isometric Bellwether Riverlands, Households & The Bell Road (0.0.1111–0.0.1149)</b> — <code>39</code> builds (<code>0.0.1111</code> to <code>0.0.1149</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.1111` | `1bc1f445` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | — | Rebuild Bellwether Vale in isometric pixel art with dynamic coastal and river water |
| `0.0.1112` | `d6b34054` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | — | Keep isometric atlas and reflection readbacks on CPU canvases |
| `0.0.1113` | `5cdd2e25` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | — | Bring Bellwether’s riverbanks to life and ground the village crossing |
| `0.0.1114` | `3ecc809e` | 2026-11-25 | — | Repository Docs, CI & Tooling | `0.1.4` | Release the isometric Bellwether riverlands as 0.1.4 |
| `0.0.1115` | `a4b60506` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.5` | Open the houses of Bellwether Vale in 0.1.5 |
| `0.0.1116` | `21b50a2c` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.6` | Give the ranger directional archery and hands-on fieldcraft |
| `0.0.1117` | `565fd885` | 2026-11-25 | — | Repository Docs, CI & Tooling | — | Update the porting inventory count for trail stew |
| `0.0.1118` | `f68acce0` | 2026-11-25 | — | Repository Docs, CI & Tooling | `tag:v0.1.6` | Keep the hunting guide explicit about protected companions |
| `0.0.1119` | `7399a68b` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.7` | Give Bellwether Vale its speaking cast and field soundtrack |
| `0.0.1120` | `051b4f97` | 2026-11-25 | — | Repository Docs, CI & Tooling | `tag:v0.1.7` | Verify the size and provenance of every shipped audio file |
| `0.0.1121` | `2632b70c` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.8` | Build the high banks and raised halls of Bellwether Vale |
| `0.0.1122` | `2306c899` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.9` | Make loose objects physical throughout Bellwether Vale |
| `0.0.1123` | `261b5a55` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | — | Preserve custom controls when adding physics bindings |
| `0.0.1124` | `fc2ecc1f` | 2026-11-25 | — | Repository Docs, CI & Tooling | — | Check actual module dependencies in hosted builds |
| `0.0.1125` | `3d9ad98d` | 2026-11-25 | — | Repository Docs, CI & Tooling | `tag:v0.1.9` | Load the deployment parser only for deployment probes |
| `0.0.1126` | `7ef70cc1` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.10` | Keep interface prompts quiet and give indoor sounds room reflections |
| `0.0.1127` | `d7e45abd` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.11` | Limit spoken narration to in-world interactions |
| `0.0.1128` | `a04b6aec` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.12` | Make interface narration an opt-in spoken audio setting |
| `0.0.1129` | `db81a3ba` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `tag:v0.1.12` | Give the wagon road work, wages and a local voice |
| `0.0.1130` | `0f66b7a9` | 2026-11-25 | — | Repository Docs, CI & Tooling | — | Credit PixelLab and ElevenLabs and document commercial media terms |
| `0.0.1131` | `51b6a5c4` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.13` | Build full-height walkable stairwells throughout the households |
| `0.0.1132` | `f9ca2413` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.14` | Reserve passage lanterns for buildings and floor changes |
| `0.0.1133` | `6441aa84` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.15` | Break waves against rocks and give waterways solid contacts |
| `0.0.1134` | `694df280` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.16` | Fly original Hegemony standards across Bellwether Vale |
| `0.0.1135` | `aa37d48f` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.17` | Keep trees clear of travel and water and survey the vale map |
| `0.0.1136` | `a24b0f18` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.18` | Keep loose-object motion tied to input and impacts |
| `0.0.1137` | `1cd80b53` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.19` | Animate the vale with travelling gusts and anchored cloth |
| `0.0.1138` | `55b09bd5` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `tag:v0.1.19` | Prepare terrain before it scrolls into view |
| `0.0.1139` | `d3bc8f3e` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.20` | Animate the title, loading, and pause screens |
| `0.0.1140` | `fd42d7fe` | 2026-11-25 | — | Bellwether Vale (Isometric & Core) | `0.1.21` | Restore the Hegemony crest and thin Vale placements |
| `0.0.1141` | `9a4e6208` | 2026-11-26 | — | Bellwether Vale (Isometric & Core) | `0.1.22` | Bring light, footfalls and timed swordplay to the Vale |
| `0.0.1142` | `c4d2118f` | 2026-11-26 | — | Bellwether Vale (Isometric & Core) | `0.1.23` | Tervain 0.1.23 — Stride and impact |
| `0.0.1143` | `32cc1170` | 2026-11-26 | — | Bellwether Vale (Isometric & Core) | `0.1.24` | Tervain 0.1.24 — Village and woodland |
| `0.0.1144` | `dadf257b` | 2026-11-26 | — | Bellwether Vale (Isometric & Core) | `0.1.25` | Tervain 0.1.25 — Steel at the ford |
| `0.0.1145` | `f17612ec` | 2026-11-26 | — | Bellwether Vale (Isometric & Core) | `0.1.26` | Tervain 0.1.26 — Footwork |
| `0.0.1146` | `d74e2fc9` | 2026-12-05 | #950 | Bellwether Vale (Isometric & Core) | `0.1.27` | Merge pull request #950 from 0xAell/patch/bell-road |
| `0.0.1147` | `bf102f92` | 2026-12-05 | #955 | Engine-Agnostic Core & Unreal 5.9 Seed | — | Merge pull request #955 from 0xAell/claude/modest-lamport-46uxts |
| `0.0.1148` | `d1d262a5` | 2026-12-05 | #956 | The Witness Roads (3D Hex & 5e RPG) | — | Merge pull request #956 from 0xAell/feat/v03-bitcraft-3d-models |
| `0.0.1149` | `18949485` | 2026-12-05 | #953 | Bellwether Vale (3D WebGL Prototype) | — | Merge pull request #953 from 0xAell/codex/validate-resident-file-extension |

</details>

<details open>
<summary><b>VI · The Grey Strand — 60 Hz Hollowmere Action Causeway (0.0.1150)</b> — <code>1</code> builds (<code>0.0.1150</code> to <code>0.0.1150</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.1150` | `67539228` | 2026-12-05 | #951 | The Grey Strand & Witness Roads Seed | `0.2.1 (v0.2)`, `0.3.1 (v0.3)` | Merge pull request #951 from 0xAell/v0.2/hollowmere-foundation |

</details>

<details open>
<summary><b>VII · The Witness Roads 3D Hex RPG & Rillbank Commons Homesteading (0.0.1151–0.0.1188)</b> — <code>38</code> builds (<code>0.0.1151</code> to <code>0.0.1188</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.1151` | `0157bcb4` | 2026-12-05 | #957 | The Witness Roads (3D Hex & 5e RPG) | `0.3.2 (v0.3)` | Merge pull request #957 from 0xAell/v0.3/rillford-people |
| `0.0.1152` | `c4ded423` | 2026-12-05 | #958 | The Witness Roads (3D Hex & 5e RPG) | — | Merge pull request #958 from 0xAell/feat/v03-bioluminescent-grotto-models |
| `0.0.1153` | `25c5cb00` | 2026-12-05 | #959 | The Witness Roads (3D Hex & 5e RPG) | — | Merge pull request #959 from 0xAell/feat/v03-characters-npcs-enemies |
| `0.0.1154` | `b6071c93` | 2026-12-05 | #960 | The Witness Roads (3D Hex & 5e RPG) | `0.3.3 (v0.3)` | Merge pull request #960 from 0xAell/v0.3/vale-art-direction |
| `0.0.1155` | `aac83489` | 2026-12-05 | #961 | The Witness Roads (3D Hex & 5e RPG) | `0.3.4 (v0.3)` | Merge pull request #961 from 0xAell/v0.3/hex-frontier |
| `0.0.1156` | `2a370197` | 2026-12-05 | #962 | The Witness Roads (3D Hex & 5e RPG) | `0.3.5 (v0.3)` | Merge pull request #962 from 0xAell/v0.3/contextual-actions |
| `0.0.1157` | `e4059c17` | 2026-12-05 | #964 | The Witness Roads (3D Hex & 5e RPG) | `0.3.6 (v0.3)` | Merge pull request #964 from 0xAell/v0.3/scenery-clearance |
| `0.0.1158` | `234d891a` | 2026-12-05 | #965 | The Witness Roads (3D Hex & 5e RPG) | `0.3.7 (v0.3)` | Merge pull request #965 from 0xAell/v0.3/river-wading |
| `0.0.1159` | `6e94690a` | 2026-12-05 | #966 | The Witness Roads (3D Hex & 5e RPG) | `0.3.8 (v0.3)` | Merge pull request #966 from 0xAell/v0.3/simplify-audio-controls |
| `0.0.1160` | `158962b8` | 2026-12-05 | #967 | The Witness Roads (3D Hex & 5e RPG) | `0.3.9 (v0.3)` | Merge pull request #967 from 0xAell/v0.3/natural-lights |
| `0.0.1161` | `ec3d91d7` | 2026-12-05 | #968 | The Witness Roads (3D Hex & 5e RPG) | `0.3.10 (v0.3)` | Merge pull request #968 from 0xAell/v0.3/voices-of-the-vale |
| `0.0.1162` | `320794be` | 2026-12-05 | #969 | The Witness Roads (3D Hex & 5e RPG) | `0.3.11 (v0.3)` | Merge pull request #969 from 0xAell/v0.3/clean-dialogue |
| `0.0.1163` | `1f4eba2c` | 2026-12-05 | #971 | The Witness Roads (3D Hex & 5e RPG) | `0.3.12 (v0.3)` | Merge pull request #971 from 0xAell/v0.3/bitcraft-fieldwork |
| `0.0.1164` | `79a5e79f` | 2026-12-05 | #972 | The Witness Roads (3D Hex & 5e RPG) | `0.4.0 (v0.3)` | Merge pull request #972 from 0xAell/v0.4/turn-based-combat |
| `0.0.1165` | `d15ec4d4` | 2026-12-05 | #974 | The Witness Roads (3D Hex & 5e RPG) | — | Merge pull request #974 from 0xAell/v0.4/stabilize-playthrough |
| `0.0.1166` | `c4fa59ab` | 2026-12-05 | #975 | The Witness Roads (3D Hex & 5e RPG) | `0.4.1 (v0.3)` | Merge pull request #975 from 0xAell/v0.4/warm-dialogue-audio |
| `0.0.1167` | `37cd379e` | 2026-12-05 | #976 | The Witness Roads (3D Hex & 5e RPG) | `0.4.2 (v0.3)` | Merge pull request #976 from 0xAell/release/vale-cohesion |
| `0.0.1168` | `90e14d89` | 2026-12-05 | #977 | The Witness Roads (3D Hex & 5e RPG) | `0.5.0 (v0.3)` | Merge pull request #977 from 0xAell/feature/vale-spellcraft |
| `0.0.1169` | `d9fae1e5` | 2026-12-05 | #978 | The Witness Roads (3D Hex & 5e RPG) | `0.6.0 (v0.3)` | Merge pull request #978 from 0xAell/feature/vale-residents |
| `0.0.1170` | `6682d4aa` | 2026-12-05 | #979 | The Witness Roads (3D Hex & 5e RPG) | `0.6.1 (v0.3)` | Merge pull request #979 from 0xAell/feature/vale-voice-and-foley |
| `0.0.1171` | `bc3b54bf` | 2026-12-05 | #980 | The Witness Roads (3D Hex & 5e RPG) | `0.6.2 (v0.3)` | Merge pull request #980 from 0xAell/feature/vale-action-colors |
| `0.0.1172` | `4a70b8e6` | 2026-12-05 | #981 | The Witness Roads (3D Hex & 5e RPG) | `0.7.0 (v0.3)` | Merge pull request #981 from 0xAell/feature/bitcraft-world-simulation |
| `0.0.1173` | `9e163795` | 2026-12-05 | #982 | The Witness Roads (3D Hex & 5e RPG) | `0.7.1 (v0.3)` | Merge pull request #982 from 0xAell/feature/rivervale-felling |
| `0.0.1174` | `16a3d218` | 2026-12-05 | #983 | The Witness Roads (3D Hex & 5e RPG) | `0.7.2 (v0.3)` | Merge pull request #983 from 0xAell/feature/clear-dialogue-hex-combat |
| `0.0.1175` | `5c7e1300` | 2026-12-05 | #984 | The Witness Roads (3D Hex & 5e RPG) | `0.3.13 (v0.3)` | Merge pull request #984 from 0xAell/fix/vale-witness-consequences |
| `0.0.1176` | `c8152fe4` | 2026-12-05 | #986 | The Witness Roads (3D Hex & 5e RPG) | `0.3.14 (v0.3)` | Merge pull request #986 from 0xAell/feature/rillford-first-town |
| `0.0.1177` | `c86f69a9` | 2026-12-05 | #988 | The Witness Roads (3D Hex & 5e RPG) | `0.3.15 (v0.3)` | Tervain 0.3.15 — Port BitCraft movement and work cadence (#988) |
| `0.0.1178` | `3b31e40d` | 2026-12-05 | #985 | Repository Docs, CI & Tooling | — | Merge Neon’s Tervain narrative and campaign bible (#985) |
| `0.0.1179` | `787ab5c9` | 2026-12-06 | #989 | The Witness Roads (3D Hex & 5e RPG) | `0.3.16 (v0.3)` | Tervain 0.3.16 — The Witness Roads (#989) |
| `0.0.1180` | `88572d2d` | 2026-12-06 | #990 | The Witness Roads (3D Hex & 5e RPG) | `0.3.17 (v0.3)` | Tervain 0.3.17 — Bell Night (#990) |
| `0.0.1181` | `a387fa19` | 2026-12-06 | #994 | The Witness Roads (3D Hex & 5e RPG) | `0.3.28 (v0.3)` | Merge pull request #994 from 0xAell/feature/tervain-geometry |
| `0.0.1182` | `7f300353` | 2026-12-06 | #996 | The Witness Roads (3D Hex & 5e RPG) | `0.3.29 (v0.3)` | Merge pull request #996 from 0xAell/feature/tervain-0.3.29-craft-feel |
| `0.0.1183` | `f0d1639f` | 2026-12-06 | #998 | The Witness Roads (3D Hex & 5e RPG) | `0.3.30 (v0.3)` | Merge pull request #998 from 0xAell/feature/tervain-0.3.30-ten-out-of-ten |
| `0.0.1184` | `21453f00` | 2026-12-06 | #999 | The Witness Roads (3D Hex & 5e RPG) | `0.3.31 (v0.3)` | Merge pull request #999 from 0xAell/feature/tervain-0.3.31-people-journal-polish |
| `0.0.1185` | `0805cdf1` | 2026-12-06 | #1000 | Repository Docs, CI & Tooling | — | docs: polish README into Steam-ready portfolio showcase with live 0.3 screenshots (#1000) |
| `0.0.1186` | `35f2da7f` | 2026-12-07 | #1002 | Rillbank Commons (Hex Homesteading) | — | Add the Rillbank single-player settlement sandbox (#1002) |
| `0.0.1187` | `d895a3b6` | 2026-12-07 | #1003 | Rillbank Commons (Hex Homesteading) | — | Add Rillbank trade, workshop queues, and land work (#1003) |
| `0.0.1188` | `1b8bfe86` | 2026-12-07 | #1004 | Rillbank Commons (Hex Homesteading) | — | Add reed punt travel and fishing to Rillbank (#1004) |

</details>

<details open>
<summary><b>VIII · Maritime & Continental Synthesis — Wandering Isle, Six-Realms Atlas & Sundered Accord (0.0.1189–0.0.1192)</b> — <code>4</code> builds (<code>0.0.1189</code> to <code>0.0.1192</code>)</summary>

| Canonical Version | Commit | Date | PR | Lineage | Former Label | Summary |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `0.0.1189` | `9ab56d6d` | 2026-12-12 | #1007 | The Wandering Isle (Tidal Voyage) | `0.4.0 (v0.4)` | Tervain 0.4 · The Wandering Isle (#1007) |
| `0.0.1190` | `4914526c` | 2026-12-14 | #1010 | Multi-Edition Integration & Portfolio | `0.0.1`, `0.0.2 (v0.0.2)`, `0.0.3 (v0.0.3)`, `0.0.4 (v0.0.4)` | Merge pull request #1010 from 0xAell/integration/tervain-realms-20261214 |
| `0.0.1191` | `60c770ef` | 2026-12-14 | #1012 | The Sundered Accord (Six-Realm Charter) | `0.0.5 (v0.0.5)` | Merge pull request #1012 from 0xAell/integration/sundered-accord-20261214 |
| `0.0.1192` | `1e03a6c6` | 2026-12-14 | #1013 | The Sundered Accord (Six-Realm Charter) | — | Merge pull request #1013 from 0xAell/polish/portfolio-showcase-and-readme |

</details>
