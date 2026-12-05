/**
 * Tervain 0.3 — Apple Liquid Glass Tactical RPG UI Kit
 * Zero-dependency, lightweight, GPU-composited UI primitives for DnD/BG3 combat & dialogue.
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

export * from './core.js';
export { createIcon, createD20Graphic } from './icons.js';
export { el, attachLiquidSheen, createSegmentedTabs, createToastStack } from './surface.js';
export { createInitiativeRail } from './initiative-rail.js';
export { createActionDock } from './action-dock.js';
export { createDialoguePanel } from './dialogue-panel.js';
export { createDiceRoller } from './dice-roller.js';
export { createTooltipController, createTargetCard } from './tooltip.js';
export { createCombatLog, spawnCombatFloat } from './combat-log.js';
