// Line icons on a 24-unit grid, drawn for Tervain. They take the text colour; `fill` parts are solid.

import { h } from './core.js';

export const ICONS = {
  sword: { d: 'M18.5 3.5H21v2.5L10.5 16.5l-3-3zM6 12l6 6M8.5 15.5 4 20M3 19l2 2' },
  axe: { d: 'M4.5 20.5 13 12M11.5 7.5l5 5M12.8 6.2c1.8-1.9 4.8-2.9 7-2.2.7 2.2-.3 5.2-2.2 7z' },
  bow: { d: 'M5 3.5c8.5 1 14.5 7 15.5 15.5M5 3.5 20.5 19M3.5 20.5 15 9M15 9h-4M15 9v4' },
  shield: { d: 'M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM12 3v18' },
  dash: { d: 'M5 6l6 6-6 6M13 6l6 6-6 6' },
  dodge: { d: 'M4.5 15.5a8 8 0 0 1 14.5-5M19.5 5.5v5h-5M8 20h8' },
  shove: {
    d: 'M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-6.5a1.5 1.5 0 0 1 3 0V12m0-5a1.5 1.5 0 0 1 3 0v6c0 4-2.5 7-6.5 7S5 17 5 14v-2a1.5 1.5 0 0 1 3 0',
  },
  potion: { d: 'M9.5 3h5M10.5 3v5L6 15.5A3.5 3.5 0 0 0 9 21h6a3.5 3.5 0 0 0 3-5.5L13.5 8V3M7.2 14h9.6' },
  heart: { d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  d20: { d: 'M12 2.5 20.5 7.25v9.5L12 21.5l-8.5-4.75v-9.5zM12 7.5l4.5 8h-9zM12 2.5v5M3.5 7.25l4 8.25M20.5 7.25l-4 8.25M12 21.5l-4.5-6M12 21.5l4.5-6' },
  speak: { d: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z' },
  eye: { d: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z' },
  hourglass: { d: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9' },
  spark: { d: 'M12 3.5l1.9 6.6 6.6 1.9-6.6 1.9L12 20.5l-1.9-6.6L3.5 12l6.6-1.9z', fill: true },
  lock: { d: 'M6.5 11h11v9h-11zM8.75 11V8a3.25 3.25 0 0 1 6.5 0v3' },
  check: { d: 'M5 12.5l4.5 4.5L19 7.5' },
  close: { d: 'M6 6l12 12M18 6 6 18' },
  next: { d: 'M9 5l7 7-7 7' },
  down: { d: 'M6 9l6 6 6-6' },
  up: { d: 'M12 19V5M6 11l6-6 6 6' },
  fall: { d: 'M12 5v14M6 13l6 6 6-6' },
  flame: {
    d: 'M12 21c-3.5 0-6-2.5-6-6 0-3.5 3-5.5 3.5-9 2 1 3.5 3 3.5 5 1-1 1.5-2.5 1.5-3.5 2 1.5 3.5 4.5 3.5 7.5 0 3.5-2.5 6-6 6z',
  },
  bleed: { d: 'M12 3.5s6 6.5 6 10.5a6 6 0 0 1-12 0c0-4 6-10.5 6-10.5z' },
  bless: {
    d: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8',
  },
  skull: { d: 'M12 3.5a7 7 0 0 0-7 7c0 2.3 1.1 4 2.5 5V19.5h9V15.5c1.4-1 2.5-2.7 2.5-5a7 7 0 0 0-7-7zM9.25 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM14.75 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM10.5 19.5v-2M13.5 19.5v-2' },
  book: { d: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7h6' },
  hand: { d: 'M7 11.5V9a1.5 1.5 0 0 1 3 0v2.5M10 11V6a1.5 1.5 0 0 1 3 0v5M13 11V7a1.5 1.5 0 0 1 3 0v6c0 4-2.5 7.5-6 7.5-2.5 0-4-1.5-5.5-4L3 14' },
};

/** An icon as an SVG element. Decorative unless given a `title`. */
export function icon(name, { title, size } = {}) {
  const spec = ICONS[name];
  if (!spec) throw new Error(`No icon named ${name}`);
  const svg = h('svg:svg', {
    viewBox: '0 0 24 24',
    fill: spec.fill ? 'currentColor' : 'none',
    stroke: 'currentColor',
    'stroke-width': spec.fill ? 1 : 1.75,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    width: size,
    height: size,
    'aria-hidden': title ? null : 'true',
    role: title ? 'img' : null,
    'aria-label': title ?? null,
    focusable: 'false',
  });
  svg.append(h('svg:path', { d: spec.d }));
  return svg;
}
