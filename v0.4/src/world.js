// All measurements (including the collision circles) are in world metres. +Z is south.
export const TAU = Math.PI * 2
export const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const point = (x, z) => ({ x, z })
export const polar = (p, a, r) => point(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r)
export const local = (p, x, z) =>
  point(p.x + x * Math.cos(p.yaw) + z * Math.sin(p.yaw), p.z + z * Math.cos(p.yaw) - x * Math.sin(p.yaw))
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const people = [
  ['Iva', 'Bellfounder', '#fbb745', 'She cast the first bell from the spoons of a hundred families.'],
  ['Nilo', 'Shipwright', '#ffb623', 'He knows every hull in the drowned harbor by the sound of its boards.'],
  ['Fen', 'Orchard keeper', '#93bd47', 'She took a cutting from every garden the flood swallowed.'],
  ['Orr', 'Stargazer', '#545198', 'He can navigate without stars. He still misses them.'],
  [
    'Lark',
    'Your sister',
    '#e64434',
    'She climbed the Spire the night the sea rose. You’ve heard her bell ever since.',
  ],
  [
    'Mallow',
    'The wandering isle',
    '#217d6c',
    'When the river climbed the steps of the town hall, she put her chin on the sill.',
  ],
  ['Rosa', 'Market trader', '#eb4832', 'She keeps a second set of scales just for the children.'],
  ['Bran', 'Dockmaster', '#167978', 'He salvaged the village pier, nail by nail.'],
  ['Kit', 'Beekeeper', '#6d9f24', 'He brought six hives across on the last dry cart.'],
  ['Yun', 'Lens maker', '#425599', 'She used to make spectacles small enough for a mouse.'],
  ['Pip', 'Professional stowaway', '#f99442', 'Every ship deserves a cat.'],
  ['Bluefin', 'The letter carrier', '#49b8c8', 'There’s a folded note caught under one silver scale.'],
].map(([name, job, color, bio], id) => ({ id, name, job, color, bio }))

export const islands = [
  ['Bellhaven', 0, -60, 23, 0, 'Where the bells were born'],
  ['Cinder Quay', 137, -85, 25, 1, 'The broken fleet'],
  ['Pearfall', -128, -115, 24, 2, 'An orchard under the sea'],
  ['Starling Rise', -68, -253, 25, 3, 'The sky in pieces'],
  ['The Sunken Spire', 99, -260, 28, 4, 'The voice below'],
  ['Bluefin Key', -102, 43, 15, 5, 'A patient line'],
  ['Kite Strait', 134, 38, 16, 6, 'Follow the wind'],
  ['Mirror Shoal', -207, -235, 17, 7, 'The echo of a name'],
].map(([name, x, z, r, biome, byline], id) => ({
  id,
  name,
  x,
  z,
  r,
  biome,
  byline,
  props: [],
  objects: [],
  blocks: [],
}))
export const bounds = { left: -285, right: 235, top: -351, bottom: 136 }
export const high = 0,
  low = -2.3
// The renderer and the simulation share this continuous coast, including the tidal shelf.
export function terrain(i, x, z) {
  const dx = x - i.x,
    dz = z - i.z,
    a = Math.atan2(dx, dz),
    d = Math.hypot(dx, dz) / i.r
  const k =
    d +
    (Math.sin(a * 5 + i.id) * 0.032 + Math.sin(a * 8 - i.id) * 0.018 + Math.sin(a * 3 + 1) * 0.043) *
      smooth(0.4, 1, d)
  const undulate =
    (Math.sin(dx * 0.38 + i.id) * 0.26 + Math.sin(dz * 0.48 + dx * 0.18) * 0.21) * smooth(0.1, 0.6, k)
  return (
    2.38 +
    undulate * (1 - smooth(0.72, 1, k)) -
    1.44 * smooth(0.4, 0.8, k) -
    1.95 * smooth(0.73, 1.06, k) -
    0.53 * smooth(1.06, 1.3, k) -
    4 * smooth(1.3, 1.52, k)
  )
}
export const deckY = (x, z) => 3.7 - 0.36 * ((x * x) / 59 + (z * z) / 78)
export const home = { id: -1, name: 'Mallow', x: 0, z: 0, r: 7.6, props: [], blocks: [], objects: [] }
export const site = (id) => (id === -1 ? home : islands[id])
export const where = { wood: 'Driftwood', glass: 'Sea glass', fruit: 'Sunpear', fish: 'Fish', pearl: 'Pearl' }
export const plans = [
  {
    name: 'Windmill',
    needs: { wood: 4, glass: 2 },
    icon: 'wind',
    desc: 'Catch a tailwind. Sail 35% faster and surge more often.',
    x: 4,
    z: -2.4,
    r: 1.32,
  },
  {
    name: 'Pear garden',
    needs: { wood: 3, fruit: 3 },
    icon: 'leaf',
    desc: 'Grow sunpears at sea. Two extra hearts in every fight.',
    x: -4.2,
    z: 1.9,
    r: 1.2,
  },
  {
    name: 'Beacon',
    needs: { glass: 5, pearl: 2 },
    icon: 'star',
    desc: 'Draw salvage from afar. Widen the bell’s defensive pulse.',
    x: 0,
    z: -5.8,
    r: 0.88,
  },
  {
    name: 'Galley',
    needs: { wood: 4, fish: 2, fruit: 2 },
    icon: 'fire',
    desc: 'Cook for the crew. Recover one heart between waves.',
    x: 4.2,
    z: 2.6,
    r: 1.12,
  },
]
export const names = {
  wood: 'Gather driftwood',
  glass: 'Pick up sea glass',
  fruit: 'Pick sunpears',
  pearl: 'Lift pearl',
  fish: 'Cast a line',
  bench: 'Build on Mallow',
  record: 'Read the letter',
  seed: 'Gather a cutting',
  garden: 'Plant the cuttings',
  racing: 'Ride the wind',
  cache: 'Open the sea chest',
  cat: 'Pet Pip',
  nest: 'Tend the garden',
  helm: 'Take the helm',
  final: 'Ring the great bell',
  shell: 'Lift the bronze tongue',
  repair: 'Mend the bell',
  fight: 'Call the shoal',
  listen: 'Hear the pattern',
  lure: 'Ring the chimes',
}
function prop(i, kind, x, z, r, scale = 1, yaw = 0) {
  const p = { kind, x: x + i.x, z: z + i.z, r, scale, yaw }
  i.props.push(p)
  if (r) i.blocks.push(p)
}
function add(i, kind, x, z, opts = {}) {
  const p = { kind, x: x + i.x, z: z + i.z, id: i.id + '.' + i.objects.length, site: i.id, ...opts }
  i.objects.push(p)
  return p
}
function woodlot(i) {
  const rng = random(1352 + 234 * i.id)
  const clear = (x, z, r) =>
    [...i.objects, ...i.props].every(
      (p) => dist(p, { x: x + i.x, z: z + i.z }) > (p.reserve ?? p.r ?? 0.52) + r + 0.7,
    )
  for (let j = 0; j < 90; j++) {
    const a = rng() * TAU,
      d = (0.36 + rng() * 0.46) * i.r,
      x = Math.sin(a) * d,
      z = Math.cos(a) * d
    if (
      (i.id === 1 && d < 14) ||
      (i.id === 4 && d < 16) ||
      (Math.abs(x) < 3.5 && z > 0) ||
      !clear(x, z, 1.54)
    )
      continue
    const s = 0.75 + rng() * 0.7,
      kind =
        rng() < 0.22
          ? 'rock'
          : i.id === 3 || i.id === 7
            ? 'fir'
            : i.id === 1
              ? 'cypress'
              : i.id === 4
                ? 'pillar'
                : i.id === 5 || i.id === 6
                  ? 'palm'
                  : rng() < 0.68
                    ? 'oak'
                    : 'fir'
    prop(i, kind, x, z, kind === 'rock' ? s : 0.52 * s, s, rng() * TAU)
  }
  for (let j = 0; j < 85; j++) {
    const a = rng() * TAU,
      d = (0.66 + rng() * 0.32) * i.r,
      x = Math.sin(a) * d,
      z = Math.cos(a) * d
    if (clear(x, z, 0.6) && Math.abs(x) > 2)
      prop(
        i,
        rng() < 0.5 && terrain(i, x + i.x, z + i.z) > 0.32 ? 'bush' : 'rock',
        x,
        z,
        0.44,
        0.38 + rng() * 0.45,
        a,
      )
  }
}
for (const i of islands) {
  const id = i.id
  if (id < 4) {
    const [x, z] = [
      [-4.2, 8.3],
      [12.9, -4.4],
      [-6, 3.8],
      [-9.2, -8.6],
    ][id]
    add(i, 'merchant', x, z, { who: 6 + id, reserve: 1.53 })
  }
  if (id <= 4) add(i, 'npc', 0, i.r * 0.52, { who: id, reserve: 2 })
  if (id === 0) {
    add(i, 'shell', -14, 22, { tide: 1 })
    add(i, 'repair', 0, -3, { reserve: 2.4 })
    prop(i, 'house', -8, -2, 2.72, 1.12, 0.3)
    prop(i, 'house', 7, -7, 2.6, 1, -0.54)
    prop(i, 'mill', -5, -12, 2.25, 1.14, 0.3)
    prop(i, 'house', 10, 4, 2.32, 0.87, -0.97)
    prop(i, 'market', -7, 7, 1.9, 0.95, 0.64)
    add(i, 'cat', -4, 4)
    add(i, 'bench', 5, 1, { reserve: 1.85 })
  } else if (id === 1) {
    prop(i, 'wreck', -14, -8, 2.8, 1.4, 0.4)
    prop(i, 'house', 13, -8, 2.4, 0.95, -0.74)
    add(i, 'fight', 0, -2, { reserve: 2 })
  } else if (id === 2) {
    prop(i, 'house', -9, -8, 2.3, 1.01, 0.68)
    prop(i, 'mill', 11, -7, 1.9, 0.95, -0.68)
    add(i, 'garden', 0, 0, { reserve: 3 })
    for (const a of [-1.06, 2.93, 1.18]) add(i, 'seed', Math.sin(a) * 27.6, Math.cos(a) * 27.6, { tide: 1 })
  } else if (id === 3 || id === 7) {
    add(i, 'listen', 0, 0, { reserve: 2 })
    for (let n = 0; n < 3; n++) {
      const a = (n - 1) * 1.7
      add(i, 'note', Math.sin(a) * 8, -Math.cos(a) * 8, { note: n, reserve: 2 })
    }
    if (id === 3) prop(i, 'tower', -12, -11, 2.25, 1)
  } else if (id === 4) {
    add(i, 'final', 0, -6, { reserve: 2 })
    prop(i, 'spire', 0, -17, 3.65, 1.5)
    for (let j of [-1, 1]) prop(i, 'pillar', j * 14, -9, 1.45, 2)
  } else if (id === 5) {
    prop(i, 'house', -5, -3, 2.32, 0.9, 0.6)
    add(i, 'record', 3, -4, { reserve: 1 })
  } else if (id === 6) {
    add(i, 'racing', 0, 0, { reserve: 2 })
    prop(i, 'mill', -7, -4, 1.85, 0.85, 0.86)
  }
  add(i, 'fish', i.r * 0.79, i.r * 0.26, { reserve: 1 })
  for (let j = 0; j < 9; j++) {
    const a = ((j + 0.35 + id * 0.15) * TAU) / 9,
      r = i.r * (j % 3 === 2 ? 0.7 : 0.81)
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r
    if (
      ![...i.objects, ...i.props].some(
        (p) => dist(p, point(x + i.x, z + i.z)) < (p.reserve ?? p.r ?? 0.5) + 1.5,
      )
    )
      add(i, ['wood', 'glass', 'fruit'][j % 3], x, z)
  }
  add(i, 'pearl', -i.r * 1.09, -i.r * 0.36, { tide: 1 })
  add(i, 'cache', i.r * 0.36, -i.r * 1.06, { tide: 1 })
  woodlot(i)
}
prop(home, 'tower', -2.8, -2.7, 1.53, 0.65, 0.35)
prop(home, 'house', 0.9, -2.42, 1.45, 0.58, -0.12)
prop(home, 'fir', -5.82, -1.5, 0.34, 0.54, -0.12)
prop(home, 'oak', -4.97, -4.55, 0.43, 0.49, -0.12)
prop(home, 'fir', 2.6, -5.3, 0.38, 0.64, 0.4)
prop(home, 'fir', -1.98, -5.91, 0.28, 0.46, 0.3)
add(home, 'bench', -2.1, 0.55)
add(home, 'helm', 0, 5.85)
add(home, 'cat', 1.8, 2.3)
add(home, 'nest', -4.2, 1.9, { station: 1 })
for (const n of [0, 2, 3]) add(home, 'station', plans[n].x, plans[n].z, { station: n })
add(home, 'fish', 5.79, 0.07)
for (const [who, x, z] of [
  [0, -2.91, 3.62],
  [1, 3.88, -0.12],
  [2, -4.89, -0.13],
  [3, 1.59, 0.355],
  [4, 2.47, 4.82],
])
  add(home, 'npc', x, z, { who })
export const race = [
  [94, 38],
  [51, 58],
  [12, 87],
  [-34, 81],
  [-48, 41],
  [-25, 7],
  [20, -9],
  [64, 2],
  [91, 26],
].map((p) => point(...p))
export const patterns = { 3: [0, 2, 1, 2], 7: [1, 0, 2, 2, 0, 1] }
export const notes = ['Sun', 'Moon', 'Star']
export const shoals = []
const rng = random(823)
for (let j = 0; j < 250; j++) {
  const p = point(mix(bounds.left, bounds.right, rng()), mix(bounds.top, bounds.bottom, rng()))
  if (islands.some((i) => dist(i, p) < i.r + 12) || shoals.some((i) => dist(i, p) < 13)) continue
  shoals.push({ ...p, kind: ['wood', 'glass', 'fruit', 'wood', 'glass', 'pearl'][j % 6], id: 'd' + j })
}
for (let j = 0; j < 5; j++)
  shoals.push({
    x: (j % 2) * 5 - 2,
    z: -8 - j * 4,
    kind: ['wood', 'glass', 'wood', 'glass', 'wood'][j],
    id: 'start' + j,
  })
