// Expressive Vale-palette SVG portrait medallions for dialogue headers and combat initiative cards.
// Pure function returning crisp, accessible inline SVG strings with distinct silhouettes & moods.

const castStyles = {
  traveler: { bg: '#263f3a', cloak: '#4d6f62', skin: '#dfb897', hair: '#4a3528', accent: '#e6c792', head: 'hood' },
  torren: { bg: '#233b42', cloak: '#426072', skin: '#d8ad89', hair: '#6a5b4f', accent: '#c9a66b', head: 'cap' },
  mara: { bg: '#37302d', cloak: '#7d443c', skin: '#e4c1a2', hair: '#3c2b24', accent: '#e6c792', head: 'braid' },
  aldric: { bg: '#2a3038', cloak: '#5b6673', skin: '#d6b394', hair: '#7c8288', accent: '#d8b66c', head: 'helm' },
  nella: { bg: '#3c2e28', cloak: '#9d4b3e', skin: '#e3bfa0', hair: '#8d5634', accent: '#f0d8a8', head: 'kerchief' },
  merrit: { bg: '#3b3228', cloak: '#c8bfa8', skin: '#d8aa86', hair: '#5a4332', accent: '#e4ac83', head: 'cap' },
  sorel: { bg: '#21352b', cloak: '#3f5f48', skin: '#dfc2a4', hair: '#4f3e2c', accent: '#a8c686', head: 'hood' },
  ossa: { bg: '#28313a', cloak: '#4d5d6e', skin: '#cf9f7c', hair: '#2e2926', accent: '#e6c792', head: 'helm' },
  anwen: { bg: '#233830', cloak: '#56785f', skin: '#e5c6a8', hair: '#694a30', accent: '#b7d48c', head: 'braid' },
  ruth: { bg: '#33302c', cloak: '#6d6255', skin: '#d8ae8d', hair: '#5c4d40', accent: '#c9b79c', head: 'kerchief' },
  tavian: { bg: '#2c372d', cloak: '#6e5a44', skin: '#8ea37e', hair: '#2f2b27', accent: '#e6c792', head: 'hood' },
  mira: { bg: '#302b36', cloak: '#6f5c7a', skin: '#99ab7c', hair: '#3b342d', accent: '#f1d293', head: 'hood' },
  pip: { bg: '#3a3226', cloak: '#9b7b4c', skin: '#9eb17e', hair: '#543c29', accent: '#e6c792', head: 'cap' },
  siva: { bg: '#3a292d', cloak: '#8f3f48', skin: '#92a67a', hair: '#352b29', accent: '#e6c792', head: 'kerchief' },
  idris: { bg: '#2f3235', cloak: '#565d63', skin: '#8a9e7a', hair: '#4a4540', accent: '#d6bb9d', head: 'cap' },
};

export function resolvePortraitKey(name = '') {
  const lower = String(name).toLowerCase();
  if (/traveler|wanderer|^you$/.test(lower)) return 'traveler';
  if (/torren|ferryman/.test(lower)) return 'torren';
  if (/mara|reeve/.test(lower)) return 'mara';
  if (/aldric|sentinel|barrow/.test(lower)) return 'aldric';
  if (/nella|flint|trader/.test(lower)) return 'nella';
  if (/merrit|baker/.test(lower)) return 'merrit';
  if (/sorel|hunter/.test(lower)) return 'sorel';
  if (/ossa|watch|guard/.test(lower)) return 'ossa';
  if (/anwen|herbalist/.test(lower)) return 'anwen';
  if (/ruth|wayfarer/.test(lower)) return 'ruth';
  if (/tavian|pilgrim/.test(lower)) return 'tavian';
  if (/mira|priest|shrine/.test(lower)) return 'mira';
  if (/pip|child/.test(lower)) return 'pip';
  if (/siva|weaver/.test(lower)) return 'siva';
  if (/idris|steward|landlord/.test(lower)) return 'idris';
  return 'traveler';
}

export function portraitMoodFromState(state) {
  if (!state) return 'neutral';
  if (state.disposition === 'hostile') return 'hostile';
  if (state.violenceMemory || state.reportPending) return 'worried';
  if (state.charmed || (state.trust ?? 0) >= 1) return 'warm';
  if ((state.trust ?? 0) < 0) return 'stern';
  return 'neutral';
}

export function portraitSvg(name, mood = 'neutral') {
  const key = resolvePortraitKey(name);
  const s = castStyles[key] ?? castStyles.traveler;
  const brows = mood === 'hostile'
    ? '<path d="M23 26l6 2M41 26l-6 2" stroke="#1d1815" stroke-width="2" stroke-linecap="round"/>'
    : mood === 'stern'
      ? '<path d="M23 27h6M35 27h6" stroke="#1d1815" stroke-width="1.8" stroke-linecap="round"/>'
      : mood === 'worried'
        ? '<path d="M23 28l6-2M41 28l-6-2" stroke="#1d1815" stroke-width="1.7" stroke-linecap="round"/>'
        : '<path d="M23 26.5q3-1.5 6 0M35 26.5q3-1.5 6 0" fill="none" stroke="#1d1815" stroke-width="1.5" stroke-linecap="round"/>';
  const mouth = mood === 'warm'
    ? '<path d="M28 38.5q4 3 8 0" fill="none" stroke="#3c261d" stroke-width="1.8" stroke-linecap="round"/>'
    : mood === 'hostile'
      ? '<path d="M28 40q4-2.8 8 0" fill="none" stroke="#3c261d" stroke-width="1.8" stroke-linecap="round"/>'
      : mood === 'worried'
        ? '<path d="M28.5 39.5q3.5-1.8 7 0" fill="none" stroke="#3c261d" stroke-width="1.6" stroke-linecap="round"/>'
        : '<path d="M29 39h6" fill="none" stroke="#3c261d" stroke-width="1.6" stroke-linecap="round"/>';
  const headgear = s.head === 'helm'
    ? `<path d="M18 28c0-10 6-16 14-16s14 6 14 16v3H18z" fill="#6f7882"/><path d="M31 12h2v17h-2z" fill="${s.accent}"/>`
    : s.head === 'hood'
      ? `<path d="M16 36c0-14 6-24 16-24s16 10 16 24l-4-2c0-10-4-16-12-16s-12 6-12 16z" fill="${s.cloak}"/>`
      : s.head === 'cap'
        ? `<path d="M19 25c1-8 6-12 13-12s12 4 13 12z" fill="${s.cloak}"/><rect x="18" y="23" width="28" height="3.5" rx="1.5" fill="${s.accent}"/>`
        : s.head === 'kerchief'
          ? `<path d="M18 27c1-9 6-14 14-14s13 5 14 14l-3-1c-2-6-5-9-11-9s-9 3-11 9z" fill="${s.accent}"/>`
          : `<path d="M19 28c0-9 5-15 13-15s13 6 13 15c-2-5-6-8-13-8s-11 3-13 8z" fill="${s.hair}"/>`;

  return `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true" focusable="false">` +
    `<rect width="64" height="64" rx="32" fill="${s.bg}"/>` +
    `<path d="M10 64c2-14 11-21 22-21s20 7 22 21z" fill="${s.cloak}"/>` +
    `<path d="M26 44l6 7 6-7" fill="none" stroke="${s.accent}" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="32" cy="31" r="12" fill="${s.skin}"/>` +
    headgear +
    `<circle cx="26.5" cy="31" r="1.6" fill="#1d1815"/><circle cx="37.5" cy="31" r="1.6" fill="#1d1815"/>` +
    brows + mouth +
    `<circle cx="32" cy="32" r="30.5" fill="none" stroke="${s.accent}" stroke-opacity="0.55" stroke-width="2"/>` +
    `</svg>`;
}
