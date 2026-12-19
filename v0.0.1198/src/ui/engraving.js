// Stamps cut for the charter. The same dies are used for the songs of each shore.
export const shores = {
  rillmarch: [
    'wells',
    '#16665a',
    'M9 16l11-8 11 8M11 15h18M13 16v10m14-10v10M10 24h20l-2 7H12zM20 15v4m-2 0h4v3h-4zM13 28h14',
  ],
  saltreach: [
    'salt',
    '#405863',
    'M8 28q3-3 6 0t6 0 6 0 6 0M12 31q2-2 4 0t4 0 4 0 4 0M19 24q-3-6-6-7-4-2-5-7 9 0 12 6 3-6 12-6-1 5-5 7-3 1-6 7zM14 14l3 2m9-2-3 2',
  ],
  ember: ['forge', '#9d4226', 'M12 11h16v5H12zM16 16l4 15 4-15M9 21l3 1M8 26l4-1m19-4-3 1m4 4-4-1M16 13h8'],
  skyreach: [
    'winds',
    '#596184',
    'M10 26q4-3 4-8 0-6 6-6t6 6q0 5 4 8zM17 29q3 4 6 0M19 12V9h2v3M12 22h16M7 18l2 1m22 0 2-1',
  ],
  sunmere: [
    'oases',
    '#235f84',
    'M9 28q3-3 6 0t6 0 6 0 5 0M13 31h14M18 26q-1-10 4-12M11 19q1-7 11-5-6 1-11 5zM22 14q2-6 8-4M22 14q-2-6-8-5M22 14q9-2 9 5M22 14q5 3 4 8',
  ],
  lanternfen: [
    'lanterns',
    '#975117',
    'M9 15h22l-9-4h-4zM19 11V8h2v3M12 16l3 12h10l3-12M15 28h10l2 3H13zM20 18q-5 6 0 7 5-1 0-7z',
  ],
}
export function stamp(realm, earned) {
  const [, color, design] = shores[realm]
  return `<svg class="seal-die${earned ? ' earned' : ''}" style="--wax:${color}" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="19" class="wax"/>
    <g stroke="currentColor" fill="none"><circle cx="20" cy="20" r="16" stroke-width=".7" stroke-dasharray="2.2 1.3"/>
    <path d="${design}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
}

const drawings = {
  weapon:
    '<path fill="#d8e0d7" d="M14 27L34 4l9-1-3 9-21 20z"/><path d="M16 29L40 6"/><path stroke="#8b5328" stroke-width="4" d="M5 41l11-11"/><path stroke="#d19a4e" stroke-width="4" d="M9 24l14 14"/><path d="M8 22l16 17"/><circle cx="5" cy="42" r="3" fill="#e5be73"/>',
  potion:
    '<path d="M17 7h14v6h-2v6q13 7 7 19c-5 9-19 9-24 0q-6-12 7-19v-6h-2z" fill="#c3ded1"/><path fill="#b15343" d="M13 29q5 2 12-1t10 0a11.6 12.5 0 1 1-22 1" stroke="none"/><path d="M18 13h11m-10-6-1-5h12l-1 5" fill="#ad6a37"/><path d="M18 15h12v4H18z" fill="#e6ae53"/><path d="M24 29v10m-5-5h10M19 22q-4 3-4 8" stroke="#fdf4d7" stroke-width="2.7"/>',
  herb: '<path d="M8 44L33 9M16 33Q-3 25 9 14q7 3 7 19M23 25Q11 13 21 5q6 5 2 20M28 15Q30 1 43 3q-1 13-15 12M15 34q15-9 23-2-11 13-23 2m8-10q14-11 20-6-5 9-20 6" fill="#83a263"/>',
  ore: '<path fill="#7396a0" d="M10 37L6 19l7-7 6 6 1-10 11-5 5 10-4 11 8-5 4 11-13 11-12 2z"/><path d="M19 18v25L31 3m-5 38 6-17M12 14l7 29-11-9m12-23 6 3 9-1" stroke="#d3e1d6"/>',
  quest:
    '<path fill="#e9c984" d="M6 8h33l-3 32H3z"/><path fill="#fff1c3" d="M10 6h32l-2 35H9z"/><path d="M15 14l21-1M15 19h19m-19 5h11m-11 6h5"/><path fill="#af4d39" d="M28 32l-2 12 5-3 4 3v-9"/><circle cx="31" cy="31" r="6" fill="#c4663c"/><path stroke="#ffe193" d="M28 31h6m-3-3v6"/>',
  trophy:
    '<path fill="#f7d896" d="M7 43Q29 33 25 7l6-4 11 6-3 8q-5 19-32 26z"/><path d="M26 7l13 10-4 7-9-7z" fill="#bd6e3b"/><path d="M13 40q16-8 17-19"/>',
  cargo:
    '<path fill="#ba7244" d="M4 11l18-7 22 6v25l-18 9-22-9z"/><path fill="#e3ae64" d="M4 11l22 7 18-8v25l-18 9-22-9z"/><path fill="#9e643c" d="M26 18v26l18-9V10z"/><path d="M13 15l1 23m20-24v25M13 14l19-7m3 7-22-6" stroke="#ffdf94" stroke-width="3"/><path d="M7 25l17 6m4 0 13-6"/>',
}
export function emblem(kind) {
  return (
    '<svg class="engraving" viewBox="0 0 48 48" fill="none" stroke="#224247" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (drawings[kind] || drawings.quest) +
    '</svg>'
  )
}
