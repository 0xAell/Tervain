# Tervain: Visual Cohesiveness & Art-Direction Playbook for Models

> **Status:** PROPOSED art-direction and visual-cohesiveness guide for AI models and contributors working on `v0.3` and beyond. Built directly from the live palette contract ([`v0.0.1190/art/vale.json`](../../v0.0.1190/art/vale.json)), procedural material system ([`v0.0.1190/src/art.js`](../../v0.0.1190/src/art.js)), cast and grotto packs ([`v0.0.1190/assets/models/CAST.md`](../../v0.0.1190/assets/models/CAST.md), [`v0.0.1190/assets/models/README.md`](../../v0.0.1190/assets/models/README.md)), and the Liquid Glass UI kit ([`v0.0.1190/src/ui/liquid-glass/`](../../v0.0.1190/src/ui/liquid-glass/README.md)).

When multiple models and contributors ship PRs in parallel — 3D assets in one branch, combat VFX in another, HUD panels and action tones in a third — small stylistic drifts accumulate fast: a neon lavender button creeps onto a mossy earth HUD, a smooth plastic plaster wall sits beside grained oak, or a hard-edged opaque tooltip hovers beside a frosted glass dialogue panel.

This document is the **shared visual compass** so every future PR makes Tervain look more like one authored world rather than a collage of separate features.

---

## 1. The Visual North Star: *BitCraft Clarity × Gothic 3 Soul*

Tervain sits deliberately on a narrow, high-craft bridge between two visual ideals:

| Keep From **BitCraft** | Keep From **Gothic 3** | Reject From Both |
| --- | --- | --- |
| Crisp faceted low-poly silhouettes that read cleanly at 14–21 m isometric/3rd-person camera range (`fov 38`). | Warm golden-hour atmosphere, lived-in wear, earthy moss/timber/iron restraint, and human scale. | Do **not** slide into toy-like neon candy saturation (over-bright pastel UI or plastic-shiny models). |
| Exact hex-grid grounding (`SmallHexTile` / `LargeHexTile`), baked vertex-color vertical gradients (`foot 0.89` → `crown 1.0`), and zero noisy micro-textures. | Asymmetric human detail: crooked lantern brackets, patched coats, uneven flagstones, tools resting on benches, warm cottage window spill at dusk. | Do **not** slide into muddy brown noise, heavy post-process bloom soup, or ultra-high-poly realism that breaks framerate and hex clarity. |

**One-sentence test for every visual PR:** *If you blur the screenshot to 25% resolution, do the terrain, characters, water, effects, and UI still look like they share the same sunlight, ink, and clay?*

---

## 2. Single Source of Truth: Palette & Material Discipline

[`v0.0.1190/art/vale.json`](../../v0.0.1190/art/vale.json) is the authoritative pigment and physical-finish contract across **Blender exports, Three.js shaders, VFX, and CSS**.

### Hard Rules for Models
1. **Never invent ad-hoc hex colors in JS/TS or Blender scripts.** Pull 3D, VFX, and world-overlay colors from `environment` and `pigment(name)` in [`v0.0.1190/src/art.js`](../../v0.0.1190/src/art.js), and pull CSS colors from the Vite-injected root tokens (`--ink`, `--paper`, `--gold`, `--pine`, `--linen`, `--danger`) or Vale-harmonized `color-mix()` derivations.
2. **Respect `v0.0.1190/tests/art.test.mjs`.** Never change an existing swatch's RGB or finish roughness/metalness in `vale.json` without regenerating the dependent GLB/FBX files and manifest hashes — `art.test.mjs` verifies exported vertex colors and PBR values byte-for-byte. Add **new** regional swatches instead when introducing a new biome.
3. **Keep roughness earthy (`0.82–0.96`) on natural materials.** Reserve low roughness strictly for wet water/glass (`0.53`), grotto mirror pools (`0.26`), and forged metals (`0.57–0.61`, low metalness `0.22–0.26` so steel reads painterly rather than mirror-chrome).
4. **Extend procedural micro-surface detail in `dressSurface()` (`art.js`), not heavy image textures.** `art.js` now gives derivative-filtered (`fwidth`) procedural grain to:
   - `timber` (`Wood`, `WoodLight`, `WoodDark`, `Driftwood`, `Bark`, `BarkPine`),
   - `mineral` (`Schist`, `Stone`, `StoneDark`, `Cobble`, `Sandstone`, `SandstoneDeep`, `Slate`, `SlateLight`, `CaveStone`),
   - `plaster` (`Plaster`, `PlasterWarm`),
   - `shingle` (`Shingle`, `Slate` on roofs) and `thatch` (`Thatch` on roofs).
   Future models adding new architectural materials (e.g., Rimeward bog-iron cladding or Saltward carved mudbrick) should add a lightweight derivative-filtered micro-pattern here rather than shipping multi-megabyte albedo maps.

### Regional Palette Direction (For Upcoming Regions)

Keep saturation restrained and anchor every region to the same shared neutral dark (`#2a3735` ink / `#f2e8d1` paper) so the UI never clashes when the player crosses borders:

| Region / Biome | Dominant Earth & Stone | Accent Pigments | Emissive / Light Temperature |
| --- | --- | --- | --- |
| **Alder Basin (Current)** | `LeafShade`, `Grass`, `Trail`, `Schist`, `Wood`, `Plaster` | `Cloak` teal, `ClothRed` russet, `Plum` Marcher cloth, `Ochre` | Warm tungsten lanterns (`#ffc78e`) & cottage windows (`#ffcf9c`) |
| **Under-Spring Grottoes** | `CaveDepth`, `CaveStone`, `DeepMoss`, `CavePool` | `CapNight` cyan, `CapViolet` amethyst, `CapAmber` honeycap | Cool bioluminescent `GlowCyan` / `GlowViolet` balanced by warm `RoseLight` blossom lanterns |
| **Rimeward Heights (Next)** | Wind-scoured `Slate` / `StoneDark`, snow-crusted `Quartz`, `BirchBark`, dark `BarkPine` | `SlateWool`, `Ivory` fur trim, `Ochre` scarves, bog-`Iron` | Deep hearth-`Ember` (`#ffa26b`) and forge-`Flame` against crisp pale blue alpine sky fill |
| **Saltward Expanse (Next)** | Sun-baked `Sandstone`, `SandstoneDeep`, `Sand`, bleached `Plaster` | `Cinnabar` terracotta, `Navy`/`ClothBlue` shade awnings, `Copper` & `Brass` instruments, cool `Water`/`Tonic` cisterns | Crisp high-key sun (`#fff0d4`), cool blue shadow bounce in recessed cistern stairs, brass oil-lamps at night |

---

## 3. Where to Take the Visual Direction Next (Advice for Future Models)

Below are the **six highest-leverage visual upgrades** Tervain should pursue next, ranked by impact-to-complexity ratio. Pick one per PR and verify visually in headless Chromium before opening the PR.

### Priority 1 — Atmospheric Time-of-Day & Sky Gradient (`scene.js` + `art.js`)
- **What's missing today:** `ResidentRoutines.cs` already simulates live time of day (`ResidentTimeHours`) so Mara and Torren move between work and dusk landing benches, **yet `scene.js` stays locked to a single static midday sun and flat solid `scene.background` color (`#a6c5cd`)**.
- **Where to take it:**
  1. Replace the flat solid `scene.background` with a lightweight procedural **sky dome shader** (3-stop vertical gradient: horizon mist → mid sky → zenith tint, plus subtle sun-disc scatter) so low camera tilts (`cameraTilt < 0.43`) show atmospheric depth instead of a flat cyan wall.
  2. Drive sun elevation, sun color, hemisphere fill, fog tint, and `PracticalLights` multiplier smoothly from `ResidentTimeHours` across four curated stops: **Morning Mist**, **High Noon**, **Golden Dusk** (where lantern glow on water and cottage windows truly sing — the iconic Gothic 3 mood!), and **Moonlit Night** (cool teal moonlight with warm `#ffc78e` pools around cottages and campfires).
  3. Keep `daylight()` intact as the deterministic midday preset for turntable previews and `art.test.mjs`.

### Priority 2 — Grounding Contact Shadows & Actor Readability (`scene.js` + `models.js`)
- **What's missing today:** In software-rendered or shadowed spots (e.g., under oaks or during overcast dusk), characters and props lose subtle foot-to-ground contact weight, and the floating objective octahedron (`this.marker`) reads slightly clinical compared to the handcrafted props below it.
- **Where to take it:**
  1. Add a single shared soft radial **contact-shadow disc** (one tiny procedural canvas alpha texture, `depthWrite: false`, `polygonOffset`) under every dynamic actor (`Traveler`, `Torren`, `Mara`, `Sentinel`, and future NPCs/enemies) scaled to shoulder width. Instant 30% jump in visual grounding at near-zero GPU cost.
  2. Replace the raw untoned objective octahedron with a gently rotating **brass compass-waymark ring or lantern-wisp** anchored in `vale.json` (`Gold` + subtle `Flame` core) so wayfinding feels diegetic.

### Priority 3 — Wire the Rigged Cast & Overworld/Grotto Models Into Live Play (`v0.0.1190/models.json`)
- **What's missing today:** Only `reeve` (`tervain_npc_mara_venn.glb`) is wired from the 18-actor rigged cast (`CAST.md`), and Bellwether landmarks like `tervain_watermill`, `tervain_spring_shrine`, `tervain_sluice_gate`, `tervain_quarry_crane`, and the entire 12-asset Under-Spring Grotto pack are already built, hash-verified, and painted to `vale.json`, waiting to enter playable scenes.
- **Where to take it:**
  1. Keep silhouette discipline when populating Rillford and Bellwether Vale: **never crowd a playable hex path** (`clearance` and `groundRadius` in `Scenery()` must keep movement readable).
  2. When wiring **Sister Edda**, **Darin Kest**, **Ila Rusk**, **Joss Merrin**, **Oren Halvek**, and **Sel Anrit**, preserve each character's distinct silhouette color anchor from `vale.json` (Edda = ivory/plum, Darin = leather/canvas, Ila = slate/ochre, Joss = sage/feathered hat, Oren = plum/gold, Sel = charcoal/amber spectacles) so players recognize them at a glance before hovering.
  3. Introduce the **Under-Spring Grotto** behind Bellwether Shrine as a separate nocturnal lighting rig (`CaveDepth` fog, dimmed sky fill, strong `GlowCyan`/`GlowViolet`/`GlowAmber` practical lights, mirror `CavePool` reflections) — never paste bright grotto mushrooms onto sunny overworld grass.

### Priority 4 — Graduate the Live HUD Toward Liquid Glass Cohesion (`v0.0.1190/src/` + `src/ui/liquid-glass/`)
- **What this PR accomplished:** Unified `backdrop-filter: blur(14px) saturate(1.24)`, refined corner radii (`10px` / `6px`), warm Fresnel top-rim highlights, GPU-only micro-transitions, Georgia serif titles on target/placement panels, and harmonized all 19 `action-colors.css` tones into Vale mineral/botanical pigments while keeping 100% `play.mjs` compatibility.
- **Where to take it next:**
  1. **Portrait medallions in dialogue & combat initiative:** Render tiny static pre-baked portrait badges (cropped from the cast turntable renders at `64×64` WebP) inside `.combat-actor` and `dialog.vale-dialogue` headers so conversations with Torren, Mara, and future NPCs feel unmistakably like BG3 / modern tactical CRPGs.
  2. **Animated D20 roll readout in `#dialogue-check` and `.combat-latest`:** Borrow the compact tumble/shimmer cue from `src/ui/liquid-glass/dice-roller.js` (respecting `prefers-reduced-motion: reduce`) when a Persuasion, Insight, Sleight of Hand, or Attack roll resolves.
  3. **One CSS surface system:** Slowly retire duplicate styles in `src/ui/liquid-glass/liquid-glass.css` as components graduate into live `v0.0.1190/src/`, keeping `--vale-glass`, `--vale-glass-raised`, `--vale-glass-rim`, and `--vale-motion` as the single live UI token layer.
  4. **Never add `-webkit-backdrop-filter` duplicates** (the web build standardizes on `backdrop-filter` alone) and always preserve `@media (prefers-reduced-transparency: reduce)`, `@media (prefers-reduced-motion: reduce)`, and `@media (forced-colors: active)`.

### Priority 5 — Living Micro-Details & Environmental Storytelling (`scene.js` + `river-life.js`)
- **What makes Gothic 3 unforgettable:** Small ambient life that never begs for attention.
- **Where to take it:**
  1. **Chimney smoke wisps** rising lazily from Rillford cottages (single instanced low-poly rising puff mesh matching `WoodcutEffects`, paused under `reduced-motion`).
  2. **Drifting dandelion seeds / birch pollen** in sunlit meadows, swapping to rising **bioluminescent gold/rose spores** inside the Under-Spring Grotto.
  3. **Animated ferry pennants** (apply a gentle vertex sine wave to `ferryPennant()` in `scene.js` driven by `this.wind` — matching the grass sway already in `scene.js`).
  4. **Visible quest-state world dressing:** When *The Dry Bell* settles, visually show the mill waterwheel turning vs. dry mud, quarry dust puffs vs. idle cranes, and posted paper sheets on the noticeboard.

### Priority 6 — Iconography & Typography Consistency
- **Icons (`v0.0.1190/public/icons/*.png`):** All 60+ live RPG icons share a clean, warm parchment-gold silhouette (`#f5e0b0` on transparent 128×128 PNG). Future models adding new icons **must match this exact single-tone warm parchment woodcut-cutout style** — never mix full-color glossy icons or thin 1px outline SVGs next to them.
- **Typography:**
  - **Georgia serif** (`--gold` or `--paper`): World titles, chapter lines, speaker names, target/structure headings, and spoken dialogue lines.
  - **`system-ui, sans-serif` with `font-variant-numeric: tabular-nums`**: Eyebrow tags (`uppercase`, `letter-spacing: 0.14–0.2em`), combat stats, HP/AC/hex counts, D20 check breakdowns, inventory quantities, and keyboard hints.

---

## 4. Pre-PR Visual Cohesiveness Checklist for Models

Before pushing any visual, UI, shader, or 3D asset PR:

- [ ] **Palette check:** Zero new random neon hex colors in CSS, Three.js materials, VFX, or Blender materials — every color traces back to `v0.0.1190/art/vale.json` or its mineral/botanical harmony.
- [ ] **Surface check:** Every floating HUD panel/tooltip/popover uses `--vale-glass` / `--vale-glass-raised`, `--vale-glass-rim`, `--vale-panel-radius`, and standard `backdrop-filter: var(--vale-glass-blur)`.
- [ ] **Accessibility check:** `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, `forced-colors: active`, and touch target sizing (`>= 44px` under `pointer: coarse`) remain intact.
- [ ] **Distinctness check (`play.mjs`):** All `[data-action-tone]` entries keep unique `--action-color` AND unique computed button fill colors with WCAG AA+ contrast.
- [ ] **Asset contract check (`art.test.mjs`):** Any new or edited GLB/FBX passes vertex-color pigment bounds, PBR roughness/metalness checks, bone/clip preservation, and SHA-256 manifest verification.
- [ ] **Visual proof:** Render or capture before/after screenshots whenever changing lighting, shaders, models, or HUD layout, and verify at both desktop (`1120×700`) and narrow mobile (`<= 540px`) viewports.
