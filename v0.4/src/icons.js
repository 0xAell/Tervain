const glyph = {
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',
  book: 'M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',
  bag: 'M4 10Q4 5 12 5t8 5v9q0 2-2 2H6q-2 0-2-2zM9 5Q9 1 12 1t3 4M8 20v-6h8v6M5 10q7 4 14 0',
  bell: 'M4 17q3-2 3-8a5 5 0 0110 0q0 6 3 8z M10 20q2 3 4 0M12 2v2',
  wind: 'M2 8h11a3 3 0 10-3-3M2 12h17a3 3 0 10-3-3M4 16h10a3 3 0 11-3 3',
  fire: 'M9 3Q21 9 19 16a7 7 0 01-14-1q0-4 3-6l2 2q2-3-1-8ZM12 21q-4-2 0-7 4 5 0 7Z',
  leaf: 'M4 20L17 7M6 18Q-1 4 21 3 21 24 6 18Z',
  star: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  crew: 'M16 8a4 4 0 11-8 0 4 4 0 118 0M4 21q0-7 8-7t8 7M18 4q6 4 0 7M2 15q1-2 4-2',
  tool: 'M3 19L14 8l2 2L5 21zM9 6l4-4 8 8-4 4-3-4M9 6l3 3',
  compass: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0M16 7l-2 7-7 3 3-7z',
  go: 'M3 12h17m-6-6 6 6-6 6',
  wave: 'M2 9q3-4 6 0t6 0 7 0M2 15q3-4 6 0t6 0 7 0',
  fish: 'M2 12Q9 1 17 11L22 7v10l-5-4Q9 23 2 12Zm6-1v.1M11 6l-3-3',
  x: 'M5 5l14 14M5 19L19 5',
  sound: 'M3 9h4l5-5v16l-5-5H3zM15 9q3 3 0 6M18 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  pause: 'M8 5v14m8-14v14',
  check: 'M4 12l5 5L20 6',
  moon: 'M20 15A9 9 0 019 3a9 9 0 1011 12Z',
  sun: 'M17 12a5 5 0 11-10 0 5 5 0 1110 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  wood: 'M3 17L16 4l4 4L7 21zM6 14l4 4m4-12 4 4M9 10V5l2 1v2',
  fruit: 'M12 9C0 2 1 24 12 20 23 24 24 3 12 9Zm0 0Q10 2 6 2m6 5q2-6 8-5-3 5-8 5Z',
  glass: 'M3 9l5-6h8l5 6-9 12zM3 9h18M8 3l4 18 4-18',
  pearl: 'M20 12a8 8 0 11-16 0 8 8 0 1116 0M8 12q0-4 4-4',
  sail: 'M12 3v13H3zM15 6l6 10h-6zM2 19q12 4 20 0',
  down: 'M5 9l7 7 7-7',
  heart: 'M12 21C-5 12 5-1 12 7 19-1 29 12 12 21Z',
}
export function icon(name) {
  return (
    '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (name === 'heart' ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="' +
    (name === 'pause' ? 3.7 : 1.7) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    glyph[name] +
    '"/></svg>'
  )
}
export const crest = `<svg class="crest" viewBox="0 0 194 76" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
<path d="M2 48Q21 57 45 50T78 51M192 48Q173 57 149 50T116 51M23 56Q37 59 53 55T84 57M171 56Q157 59 141 55T110 57M54 65Q72 59 87 63T140 65M73 40a24 24 0 0 1 48 0M66 42a31 31 0 0 1 62 0"/>
<path fill="currentColor" stroke="none" d="M97 0l2 8 8 2-8 2-2 8-2-8-8-2 8-2zM97 22c-12 1-7 18-15 21h30c-8-3-3-20-15-21zm-16 23h32v3H81zm12 5a4 4 0 0 0 8 0zM49 32l2 4 4 2-4 1-2 5-1-5-5-1 5-2zM145 32l2 4 4 2-4 1-2 5-1-5-5-1 5-2z"/>
</svg>`
