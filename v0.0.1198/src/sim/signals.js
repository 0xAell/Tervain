import { WATCHES } from '../data/watches.js'

// Columns of the vertical runs, rows of the horizontal runs. The third
// station on each line doubles back once. A beam may cross its own path.
const cuts = [
  [
    ['2', '03'],
    ['13', '302'],
    ['314', '0312'],
  ],
  [
    ['3', '31'],
    ['24', '130'],
    ['204', '3201'],
  ],
  [
    ['1', '20'],
    ['03', '213'],
    ['213', '2031'],
  ],
  [
    ['0', '13'],
    ['14', '023'],
    ['304', '1230'],
  ],
  [
    ['4', '02'],
    ['02', '312'],
    ['104', '3102'],
  ],
  [
    ['2', '21'],
    ['04', '201'],
    ['103', '0213'],
  ],
]
export const COLS = 5,
  ROWS = 4
function grind([columns, rows], n) {
  const mirrors = [...columns]
    .flatMap((x, i) => [
      { x: +x, y: +rows[i] },
      { x: +x, y: +rows[i + 1] },
    ])
    .sort((a, b) => a.y - b.y || a.x - b.x)
  const glass = { start: +rows[0], end: +rows.at(-1), mirrors }
  // Begin with the light actually touching a mirror and at least one
  // adjustment required. The first lamp on each coast teaches one turn.
  const right = solve(glass)
  glass.initial =
    right ^
    (mirrors.length === 2
      ? 1 << (n % 2)
      : mirrors.length === 4
        ? [5, 3, 9, 6, 12, 10][n]
        : [29, 39, 54, 43, 46, 57][n])
  return glass
}

// Bit k toggles mirror k between / (0) and backslash (1). The returned
// polyline includes the entrance and the precise edge where light exits.
export function trace(glass, mask) {
  const { start, end, mirrors } = glass
  let x = -1,
    y = start,
    dx = 1,
    dy = 0
  const points = [{ x: -0.5, y }],
    struck = []
  if (!Number.isInteger(mask) || mask < 0 || mask >= 1 << mirrors.length) return { ok: false, points, struck }
  // There are only four possible incident directions at each cell.
  for (let i = 0; i <= 4 * COLS * ROWS; i++) {
    x += dx
    y += dy
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) {
      points.push({ x: x - dx * 0.5, y: y - dy * 0.5 })
      return { ok: x === COLS && y === end, points, struck }
    }
    const k = mirrors.findIndex((m) => m.x === x && m.y === y)
    if (k === -1) continue
    points.push({ x, y })
    struck.push(k)
    const sign = mask & (1 << k) ? 1 : -1
    ;[dx, dy] = [sign * dy, sign * dx]
  }
  return { ok: false, points, struck }
}

export function solve(glass) {
  for (let i = 0; i < 1 << glass.mirrors.length; i++) if (trace(glass, i).ok) return i
  throw Error('Unreachable lamp')
}

export function advice(glass, mask) {
  const path = trace(glass, mask)
  if (path.ok) return null
  const solution = solve(glass)
  return path.struck.find((i) => (solution ^ mask) & (1 << i))
}

export function installSignals(W) {
  W.lamps = []
  W.watches = WATCHES.map((w, n) => {
    let previous = W.posts[w.home]
    const lamps = w.lamps.map(([name, x, z, note], i) => {
      const lamp = {
        kind: 'lamp',
        id: 'lamp:' + w.realm + ':' + i,
        name,
        x,
        z,
        y: W.groundAt(x, z),
        home: w.home,
        realm: w.realm,
        index: i,
        tint: w.tint,
        note,
        yaw: Math.atan2(previous.x - x, previous.z - z),
        glass: grind(cuts[n][i], n),
      }
      previous = lamp
      W.addCollider({ type: 'circle', x, z, r: 1.03 })
      W.lamps.push(lamp)
      return lamp
    })
    return { ...w, lamps }
  })
  W.lampById = Object.fromEntries(W.lamps.map((l) => [l.id, l]))
  W.watchByRealm = Object.fromEntries(W.watches.map((w) => [w.realm, w]))
}

export function lineState(g, w) {
  const flags = g.s.flags
  const dark = w.lamps.filter((l) => !flags[l.id])
  const paid = flags['watch:' + w.realm + ':cart']
    ? 'cart'
    : flags['watch:' + w.realm + ':purse']
      ? 'purse'
      : null
  return { count: w.lamps.length - dark.length, next: dark[0] || null, paid }
}

function reachable(g, lamp) {
  return !!lamp && g.world.lampById[lamp.id] === lamp && g.post.near(lamp) && g.p.y > 0.3
}

export function sendLight(g, lamp, mask) {
  if (!reachable(g, lamp)) return { ok: false, why: 'Stand beside the lamp on dry ground.' }
  if (g.s.flags[lamp.id]) return { ok: false, why: 'This lamp is already lit.' }
  if (!trace(lamp.glass, mask).ok)
    return { ok: false, why: 'Turn the mirrors until the light reaches the receiver.' }
  g.s.flags[lamp.id] = true
  g.post.clearPin(lamp.id)
  g.gainXp(15)
  return g.post.result('Lit ' + lamp.name + ' · 15 XP')
}

export function settleLine(g, w, choice) {
  if (!w || g.world.watchByRealm[w.realm] !== w || !g.post.canUse(w.home))
    return { ok: false, why: 'Visit the keeper at the head of this line.' }
  const { next, paid } = lineState(g, w)
  if (next || paid || !['cart', 'purse'].includes(choice)) return { ok: false, why: 'No wages due.' }
  g.s.flags['watch:' + w.realm + ':' + choice] = true
  g.post.clearPin('post:' + w.home)
  g.reward({ xp: 60, lp: 1, coin: choice === 'purse' ? 48 : 0 })
  return g.post.result(
    choice === 'purse'
      ? 'Your watch pay · 48 coin, 60 XP, 1 learning point.'
      : 'Keeper’s pass · free post carts in ' + g.world.realmById[w.realm].name + ', 60 XP, 1 learning point.',
  )
}

// A downhill trip with the watch is optional. It takes time and only
// returns a runner standing at one of the three lamps to their own post.
export function returnWithWatch(g, lamp, commit = false) {
  if (!reachable(g, lamp)) return { ok: false, why: 'Meet the watch at a lamp.' }
  const w = g.world.watchByRealm[lamp.realm]
  if (lineState(g, w).next) return { ok: false, why: 'Light all three lamps first.' }
  const post = g.world.posts[w.home],
    town = g.world.townById[w.home]
  const time = Math.ceil(Math.hypot(lamp.x - post.x, lamp.z - post.z) / 10) + 8
  if (commit) {
    g.tick(time)
    const p = g.world.spawnPoint(town.id, 'plaza')
    Object.assign(g.p, { x: p.x, y: p.y, z: p.z, yaw: p.yaw })
    g.visit(town.realm, town.id)
    g.post.result('Back with the watch at ' + town.name + '.')
  }
  return {
    ok: true,
    time,
    home: town.id,
    description: 'Return to ' + town.name + ' with the watch · ' + time + ' min',
  }
}
