# Tervain 0.3 — Apple Liquid Glass Tactical RPG UI Kit

> **Crafted with Neon 4 (Google DeepMind Antigravity)**

A lightweight, zero-dependency, GPU-composited **Apple Liquid Glass** UI component library built specifically for **Tervain 0.3**'s evolution toward deeper **D&D / Baldur's Gate 3-style tactical combat and branching dialogue**, harmonized with Tervain's [`v0.0.1190/art/vale.json`](../../../art/vale.json) palette and informed by `clockworklabs/BitCraftPublic`'s HUD structure (`ActionBar`, `CombatActionButton`, `PlayerStatusHUD`, `Dialogue`, `CombatTooltip`).

## Visual Preview (Captured Live in Chromium)

### Daytime Bellwether Vale — Tactical Combat HUD, Target Examine, Tooltip & Roll Log
![Daytime Tactical Combat HUD](previews/01-combat-day.webp)

### Branching Dialogue Sheet with Inline D&D Skill Checks
![Branching Dialogue Panel](previews/02-dialogue-day.webp)

### Animated Liquid Glass D20 Skill Check Modal
![Liquid Glass D20 Dice Roller](previews/03-dice-check.webp)

### Nocturnal Bioluminescent Grotto — Adaptive Refraction in Dark Scenes
![Nocturnal Grotto Combat HUD](previews/04-combat-grotto.webp)

---

## Design Principles

- **True Optical Liquid Glass:** Multi-stop translucent tinted glass gradients (`backdrop-filter: blur(22px) saturate(180%) brightness(1.05)`), razor-sharp Fresnel specular top/left rim highlights, subtle refracted cyan/gold underside edges, and a single rAF-throttled cursor-caustic sheen (`.lg-sheen`) that stays smooth alongside Three.js WebGL rendering.
- **Zero Dependencies & Tiny Footprint:** Pure ES modules + modern CSS (~2,000 lines total across all components and showcase, zero frameworks, zero external font or sprite network fetches; crisp inline SVG icons built safely via `createElementNS`).
- **Tactile Spring Motion (GPU-Only):** Every panel enter, segmented tab morph, hover lift, D20 tumble, HP bar transition, and floating combat popup animates strictly via `transform` and `opacity` with spring easing (`cubic-bezier(0.22, 1.22, 0.36, 1)`).
- **Accessible Out of the Box:** Full keyboard shortcuts (`1`–`6` ability slots & dialogue choices, `Space` End Turn), ARIA roles/labels, visible golden focus rings, and automatic OS + manual toggles for `prefers-reduced-motion` and `prefers-reduced-transparency`.

---

## Modules (`v0.0.1190/src/ui/liquid-glass/`)

| File | Purpose |
| --- | --- |
| `tokens.css` | Optical Liquid Glass material variables bridged directly to Tervain's `--ink`, `--paper`, `--gold`, `--pine`, `--linen`, `--danger` CSS tokens |
| `liquid-glass.css` | Surface tiers (`.lg-surface`, `.lg-pill`, `.lg-well`), Fresnel rims, cursor caustic sheen, spring keyframes, and responsive layout styles |
| `core.js` | Pure, DOM-free D&D/BG3 rules engines: `resolveD20Check` (Advantage/Disadvantage/Nat 20/Nat 1/bonus dice), `rollDamage`, `createTurnEconomy` / `spendAbility` / `startNextTurnEconomy` / `applyShortRest`, `createInitiativeState` / `advanceInitiative`, `createDialogueState` / `selectDialogueChoice`, `clampTooltipPosition` |
| `icons.js` | Safe `createElementNS` vector icons (`sword`, `shield`, `springRite`, `bow`, `lantern`, `dice`, `hourglass`, `camp`, etc.) + sculpted SVG icosahedron D20 |
| `surface.js` | Safe DOM builder `el()`, single delegated `attachLiquidSheen()`, Apple-style morphing `createSegmentedTabs()`, and `createToastStack()` |
| `initiative-rail.js` | BG3-style top Turn-Order Initiative Rail with Round badge, alliance portrait rings, HP micro-bars, and active-turn expansion |
| `action-dock.js` | BG3 × BitCraft Tactical Combat Action Bar (radial HP portrait orb, AC, status conditions, Action/Bonus/Reaction/Rite/Movement economy, morphing category tabs, 6 hotkeyed slots, End Turn & Short Rest) |
| `dialogue-panel.js` | Branching Dialogue Sheet with speaker medallion, faction subtitle, voice waveform indicator, numbered choices, and inline skill-check pills |
| `dice-roller.js` | Animated Liquid Glass D20 Skill Check Modal with interactive optional bonus chips (`+1d4 Spring Guidance`) and pass/fail/crit glow states |
| `tooltip.js` | Viewport-clamped `createTooltipController()` + top-center `createTargetCard()` (HP, AC, Hit %, conditions, resistances) |
| `combat-log.js` | Collapsible translucent `createCombatLog()` + floating upward combat numbers `spawnCombatFloat()` |
| `index.js` | Public ES module barrel export |
| `showcase.js` | Live interactive workbench powering [`v0.0.1190/ui-kit.html`](../../../ui-kit.html) |

---

## Quick Usage

### 1. Open the Interactive Workbench
From `v0.0.1190/`:

```sh
npm run dev
# Open http://127.0.0.1:5173/ui-kit.html
```

Or preview with any static HTTP server from `v0.0.1190/` (`python3 -m http.server`) and open `/ui-kit.html`.

### 2. Import Components in Tervain 0.3

```js
import './ui/liquid-glass/tokens.css';
import './ui/liquid-glass/liquid-glass.css';
import {
  attachLiquidSheen,
  createActionDock,
  createDialoguePanel,
  createDiceRoller,
  createInitiativeRail,
  createTargetCard,
  createTooltipController,
  createTurnEconomy,
} from './ui/liquid-glass/index.js';

attachLiquidSheen(document);
const tooltip = createTooltipController();
const dice = createDiceRoller();
```

### 3. Run Unit Tests

```sh
node --test v0.0.1190/tests/liquid-glass-ui.test.mjs
```
