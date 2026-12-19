// Build the grade after settlement layout. Older saves refer to individual
// plants, animals and camps by their index in the original seeded survey.
import { clamp, lerp, smoothstep } from './noise.js'

// A walking route needs a bounded rise metre by metre. Start with two
// envelopes over the old path. The first can only cut, the second can
// only fill. Meet halfway and keep both ends level with their own gates.
export function profile(road, A, B, height) {
  const { pts, hs } = road
  if (road.bridge.some(Boolean)) return null
  const last = pts.length - 1
  const runs = [0]
  for (let i = 1; i <= last; i++)
    runs.push(runs[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const distances = runs.map((d) => clamp(d - A.R, 0, runs[last] - A.R - B.R))
  const reach = distances[last]
  if (reach <= 0) return null
  const limit = Math.max(0.43, (Math.abs(A.padH - B.padH) / reach) * 1.05)
  const old = hs.map((h, i) => (!distances[i] ? A.padH : distances[i] === reach ? B.padH : h))
  const top = old.slice(),
    bottom = old.slice()
  function constrain(i, j) {
    const rise = limit * Math.abs(distances[j] - distances[i])
    top[i] = Math.min(top[i], top[j] + rise)
    bottom[i] = Math.max(bottom[i], bottom[j] - rise)
  }
  for (let i = 1; i <= last; i++) constrain(i, i - 1)
  for (let i = last - 1; i >= 0; i--) constrain(i, i + 1)
  const fit = (h, i) => {
    const left = limit * distances[i],
      right = limit * (reach - distances[i])
    return clamp(h, Math.max(A.padH - left, B.padH - right), Math.min(A.padH + left, B.padH + right))
  }
  const path = top.map((h, i) => fit((h + bottom[i]) * 0.5, i))
  // Relax corners without changing the grade cap on short spline segments.
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 1; i < last; i++) {
      const span = distances[i + 1] - distances[i - 1]
      if (span > 0)
        path[i] = fit(
          lerp(path[i], lerp(path[i - 1], path[i + 1], (distances[i] - distances[i - 1]) / span), 0.6),
          i,
        )
    }
  }
  const widths = path.map((y, i) => {
    const gap = height(pts[i][0], pts[i][1]) - y
    return Math.min(160, 10 + Math.abs(gap) * 1.12)
  })
  // Don't carve the same steep edge a few steps to the side. Carry the
  // wide shoulder of a pass into its neighbouring, less steep samples.
  for (let i = 1; i <= last; i++)
    widths[i] = Math.max(widths[i], widths[i - 1] - 0.62 * (runs[i] - runs[i - 1]))
  for (let i = last - 1; i >= 0; i--)
    widths[i] = Math.max(widths[i], widths[i + 1] - 0.62 * (runs[i + 1] - runs[i]))
  return { path, widths }
}

// Find the nearest point on each road once. Applying all segments in
// sequence used to push a walker back to each spline joint as they left it.
export function bench(cuts, x, z, h, segment, scratch) {
  let max = 0,
    total = 0,
    height = 0
  for (const band of cuts) {
    let best = Infinity,
      i = -1,
      t = 0
    for (const j of band.segments) {
      const a = band.pts[j],
        b = band.pts[j + 1]
      const dist = segment(a[0], a[1], b[0], b[1], x, z, scratch)
      if (dist < best) {
        best = dist
        i = j
        t = scratch.t
      }
    }
    const { path, widths } = band
    const distance = lerp(widths[i], widths[i + 1], t)
    if (best >= distance) continue
    const weight = smoothstep(distance, 3.35, best)
    const priority = (weight * weight) / (0.4 + best * best)
    max = Math.max(max, weight)
    height += priority * lerp(path[i], path[i + 1], t)
    total += priority
  }
  return total ? lerp(h, height / total, max) : h
}

// The foundations have to follow the cut on the edge of a town. Keep
// every street, shop and garden on its original plot, including its yaw.
export function setFoundations(W) {
  const T = W.terrain
  for (const plan of Object.values(W.plans)) {
    for (const b of plan.buildings) {
      if (b.kind !== 'house') continue
      const cs = Math.cos(b.yaw),
        sn = Math.sin(b.yaw)
      let low = T.height(b.x, b.z)
      for (const u of [-b.w / 2, b.w / 2])
        for (const v of [-b.d / 2, b.d / 2]) {
          low = Math.min(low, T.height(b.x + u * cs + v * sn, b.z - u * sn + v * cs))
        }
      b.base = low
    }
    for (const p of plan.gardens) p.y = T.height(p.x, p.z)
    for (const t of plan.towers) t.base = T.height(t.x, t.z) - 1
    for (const w of plan.walls) {
      const a = T.height(w.ax, w.az),
        b = T.height(w.bx, w.bz)
      w.base = Math.min(a, b) - 1.2
      w.top = Math.max(a, b) + 6
    }
    for (const p of plan.props)
      if (p.kind === 'lantern' && !W.surfaceAt(p.x, p.z)) {
        p.y = T.height(p.x, p.z)
        const light = plan.lights.find(([x, , z]) => x === p.x && z === p.z)
        if (light) light[1] = p.y + 3.1
      }
  }
  for (const list of [W.nodes, W.sites, W.loreStones, W.objects, W.lamps, Object.values(W.places)]) {
    for (const p of list) {
      if (p.id !== 'rill_sluice') p.y = W.groundAt(p.x, p.z)
    }
  }
}

// A saved runner can be high above (or buried under) a rebuilt pass.
// Snap only a character who stood on that particular old ground.
export function settleRunner(world, p) {
  const T = world.terrain
  const open = T.sample(p.x, p.z, {}, true)
  if (Math.abs(open.h - p.y) > 0.8 || open.h < open.water || world.surfaceAt(p.x, p.z)) return
  const h = T.height(p.x, p.z)
  if (Math.abs(p.y - h) > 0.4) p.y = h
}
