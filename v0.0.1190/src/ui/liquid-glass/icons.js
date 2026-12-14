/**
 * Crisp inline vector icon primitives for Tervain 0.3 Liquid Glass UI.
 * Constructed via createElementNS (zero innerHTML parsing, zero external sprite requests).
 * Crafted with Neon 4 (Google DeepMind Antigravity).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const PATHS = {
  sword: [
    ['path', { d: 'M18.5 3.5L9.5 12.5M18.5 3.5L15 3.5M18.5 3.5L18.5 7' }],
    ['path', { d: 'M7 10L12 15M8.5 13.5L4.5 17.5M3.5 16.5L5.5 18.5' }],
  ],
  shield: [
    ['path', { d: 'M12 3L19 6V11.5C19 16 15.8 19.6 12 21C8.2 19.6 5 16 5 11.5V6L12 3Z' }],
    ['path', { d: 'M12 7V16' }],
  ],
  springRite: [
    ['path', { d: 'M12 3C12 3 6.5 9.6 6.5 13.8A5.5 5.5 0 0 0 17.5 13.8C17.5 9.6 12 3 12 3Z' }],
    ['path', { d: 'M9.8 14.5C10.2 16 11.4 16.8 12.8 16.8' }],
  ],
  dash: [
    ['path', { d: 'M4 15L9 11L13 13L19 7' }],
    ['path', { d: 'M14 7H19V12' }],
  ],
  bow: [
    ['path', { d: 'M6 4C12.5 5.5 15 10 15 12C15 14 12.5 18.5 6 20' }],
    ['path', { d: 'M6 4V20M5 12H19M16 9L19 12L16 15' }],
  ],
  lantern: [
    ['path', { d: 'M9 6H15L16.5 14.5C16.5 16.8 14.5 18.5 12 18.5C9.5 18.5 7.5 16.8 7.5 14.5L9 6Z' }],
    ['path', { d: 'M10 6V4.5A2 2 0 0 1 14 4.5V6M12 10.5V14' }],
  ],
  potion: [
    ['path', { d: 'M10 3H14M10.5 3V7.5L6.5 14.5A3.5 3.5 0 0 0 9.5 19.5H14.5A3.5 3.5 0 0 0 17.5 14.5L13.5 7.5V3' }],
    ['path', { d: 'M8 14.5H16' }],
  ],
  spark: [
    ['path', { d: 'M12 2.5L14.2 9.2L21 11.5L14.2 13.8L12 20.5L9.8 13.8L3 11.5L9.8 9.2L12 2.5Z' }],
  ],
  hourglass: [
    ['path', { d: 'M7 3H17M7 21H17M8 3V6.5L12 11L16 6.5V3M8 21V17.5L12 13L16 17.5V21' }],
  ],
  camp: [
    ['path', { d: 'M12 4C14.5 7.2 16 9.5 16 12A4 4 0 0 1 8 12C8 9.5 9.5 7.2 12 4Z' }],
    ['path', { d: 'M5 20L19 16M5 16L19 20' }],
  ],
  scroll: [
    ['path', { d: 'M6 4.5H16A2.5 2.5 0 0 1 18.5 7V17.5A2 2 0 0 1 16.5 19.5H8A2 2 0 0 1 6 17.5V4.5Z' }],
    ['path', { d: 'M9 9H15M9 12.5H14M9 16H12.5' }],
  ],
  dice: [
    ['polygon', { points: '12,2.5 20,7 20,17 12,21.5 4,17 4,7' }],
    ['path', { d: 'M12 2.5L7.5 9.5L12 16.5L16.5 9.5L12 2.5ZM4 7L7.5 9.5M20 7L16.5 9.5M12 16.5V21.5' }],
  ],
  eye: [
    ['path', { d: 'M2.5 12C5 7.5 8.5 5.5 12 5.5C15.5 5.5 19 7.5 21.5 12C19 16.5 15.5 18.5 12 18.5C8.5 18.5 5 16.5 2.5 12Z' }],
    ['circle', { cx: '12', cy: '12', r: '3' }],
  ],
  log: [
    ['path', { d: 'M5 6H19M5 12H15M5 18H19' }],
  ],
  hammer: [
    ['path', { d: 'M14.5 4.5L19.5 9.5L16.5 12.5L11.5 7.5L14.5 4.5ZM13 9L5 17L7 19L15 11' }],
  ],
};

export function createIcon(name, className = 'lg-icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);

  const spec = PATHS[name] ?? PATHS.spark;
  for (const [tag, attrs] of spec) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  }
  return svg;
}

/** Sculpted geometric icosahedron D20 SVG used inside the Liquid Glass Dice Roller modal. */
export function createD20Graphic() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'lg-d20-svg');
  svg.setAttribute('aria-hidden', 'true');

  const defs = document.createElementNS(SVG_NS, 'defs');
  const grad = document.createElementNS(SVG_NS, 'linearGradient');
  grad.setAttribute('id', 'lg-d20-glass-grad');
  grad.setAttribute('x1', '15%');
  grad.setAttribute('y1', '10%');
  grad.setAttribute('x2', '85%');
  grad.setAttribute('y2', '90%');
  for (const [offset, color, opacity] of [
    ['0%', '#fffaf0', '0.42'],
    ['46%', '#6baea6', '0.28'],
    ['100%', '#1a2f32', '0.68'],
  ]) {
    const stop = document.createElementNS(SVG_NS, 'stop');
    stop.setAttribute('offset', offset);
    stop.setAttribute('stop-color', color);
    stop.setAttribute('stop-opacity', opacity);
    grad.appendChild(stop);
  }
  defs.appendChild(grad);
  svg.appendChild(defs);

  const outer = document.createElementNS(SVG_NS, 'polygon');
  outer.setAttribute('points', '50,5 90,27 90,73 50,95 10,73 10,27');
  outer.setAttribute('fill', 'url(#lg-d20-glass-grad)');
  outer.setAttribute('stroke', 'rgba(255,250,238,0.68)');
  outer.setAttribute('stroke-width', '1.8');
  svg.appendChild(outer);

  const innerTri = document.createElementNS(SVG_NS, 'polygon');
  innerTri.setAttribute('points', '50,21 76,65 24,65');
  innerTri.setAttribute('fill', 'rgba(255,252,244,0.12)');
  innerTri.setAttribute('stroke', 'rgba(230,199,146,0.66)');
  innerTri.setAttribute('stroke-width', '1.35');
  svg.appendChild(innerTri);

  const facets = [
    'M50,5 L50,21 M10,27 L50,21 M90,27 L50,21',
    'M10,27 L24,65 M90,27 L76,65',
    'M10,73 L24,65 M90,73 L76,65',
    'M50,95 L24,65 M50,95 L76,65',
  ];
  for (const d of facets) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('stroke', 'rgba(255,250,238,0.34)');
    p.setAttribute('stroke-width', '1.15');
    p.setAttribute('fill', 'none');
    svg.appendChild(p);
  }
  return svg;
}
