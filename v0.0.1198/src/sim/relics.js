// The two outlying quest sites share a coffer, but only Wreck Cove has
// ships' timbers. Survey their footprints after the original world has
// been seeded so the same save still leads to the same spawns and cargo.
import { hash } from './noise.js'

function ground(W, id, yaw) {
  const o = W.objectById[id]
  const a = Math.cos(yaw),
    b = Math.sin(yaw)
  const point = (u, v) => ({ x: o.x + a * u + b * v, z: o.z - b * u + a * v })
  const height = (u, v) => {
    const p = point(u, v)
    return W.terrain.height(p.x, p.z) - o.y
  }
  const blocks = []
  function solid(u, v, hw, hd = null, angle = 0) {
    const position = point(u, v)
    const volume = hd == null ? { type: 'circle', r: hw } : { type: 'box', hw, hd, yaw: yaw + angle }
    const collider = { ...position, ...volume }
    W.addCollider(collider)
    blocks.push(collider)
  }
  solid(0, 0, 0.83, 0.5)
  return { o, yaw, height, point, solid, blocks }
}

function archive(W) {
  const court = ground(W, 'archive_chest', 0.854)
  const shafts = [],
    gates = []
  // The central nave leads out under both ends of the sundial. Keep a
  // clear line from the south door to the hinge of the document chest.
  for (const sign of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      const x = sign * (row ? 14 : 6)
      for (let j = -3; j <= 4; j++) {
        const z = j * 6
        const sound = row
          ? hash(sign, j, 211) > 0.44
          : (j >= -1 && j <= 1) || j === 4 || j === -3 || hash(sign, j, 23) > 0.42
        const top = row ? 6.6 : 10.8
        const height = sound ? top : 1.1 + hash(sign, j, 75) * top * 0.46
        shafts.push({ sign, row, j, x, z, sound, height })
        court.solid(x, z, row ? 0.99 : 1.24)
      }
    }
    for (const v of [-19.5, 27]) {
      const x = sign * 9.7
      const top = v > 0 ? 17.7 : 11.8
      gates.push({ x, z: v, top, sign })
      court.solid(x, v, 1.96, 1.88)
    }
    // Small broken walls at the edges of reading rooms, with access
    // through a third arch and open cross-aisles on either side.
    for (const v of [-9, 9]) court.solid(sign * 14, v, 0.56, 2.3)
  }
  // Separate the fallen shafts from the standing column path.
  const fallen = [
    [-10, -4, 3.6, 0.39],
    [-11, 16, 4.4, -0.22],
    [10, 8, 4.1, -0.33],
    [17, -1, 5.4, 0.05],
    [21, -19, 7.4, 0.72],
    [21, 22, 5.7, 1.14],
    [-17, 26, 3.7, -0.73],
    [-20, 15, 5.9, 0.92],
    [-23, -7, 6.5, -0.7],
    [10, -12, 3.8, 0.16],
    [-5, 34, 5.1, 0.17],
  ]
  for (const [x, z, length, yaw] of fallen) court.solid(x, z, 0.87, length / 2, yaw)
  return { ...court, shafts, gates, fallen, clearing: 40 }
}

function whaler(W) {
  const hold = ground(W, 'wreck_chest', 1.55)
  const ribs = []
  // Two missing frames on the windward side are the way into the hold.
  // The end of the broken keel also leaves a straight route up the sand.
  for (const sign of [-1, 1]) {
    for (let j = -4; j <= 5; j++) {
      const z = j * 2.8
      const gap = sign === 1 ? j === -2 || j === -1 : j === 0 || j === 1
      const width = 4.86 - Math.pow(Math.abs(j - 0.2) / 5, 2) * 2.82
      const top = gap ? 0.18 : 1.87 + hash(j, sign, 139) * 2.11 + Math.abs(j) * 0.29
      ribs.push({ j, sign, width, top, z, gap })
      if (!gap) hold.solid(sign * (width - 0.26), z, 0.54, 1.39)
    }
  }
  hold.solid(-1.8, 7.7, 0.53)
  for (const side of [-1, 1]) {
    hold.solid(2.2 * side, -12.85, 0.52, 2.12, side * 0.56)
    hold.solid(1.78 * side, 15.93, 0.39, 2.43, -side * 0.36)
  }
  hold.solid(1.1, -8.3, 0.48)
  return { ...hold, ribs, clearing: 23 }
}

export function reserveOutposts(W) {
  W.outposts = { archive_chest: archive(W), wreck_chest: whaler(W) }
}

export function inRuins(W, x, z) {
  for (const id in W.outposts) {
    const { o, clearing } = W.outposts[id]
    if (Math.abs(x - o.x) < clearing && (x - o.x) ** 2 + (z - o.z) ** 2 < clearing ** 2) return true
  }
  return false
}

export function salvaged(g, id) {
  const archive = id === 'archive_chest'
  const q = g.qs(archive ? 'main_oases' : 'side_lost_net')
  return !!q && (q.state === 'done' || q.step > (archive ? 2 : 0))
}
