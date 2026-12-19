// Settlement plans: streets, buildings, walls, harbours, masts and the spots where people stand. Pure data, so the
// view builds meshes from it and the simulation uses the same footprints for collision and paths.
import { rng, stringSeed, clamp } from './noise.js'

const PLAZA = { city: 26, town: 18, village: 13, hamlet: 10, outpost: 6, monastery: 16 }
const STREETS = { city: 7, town: 5, village: 4, hamlet: 3, outpost: 1, monastery: 3 }
const HOUSES = { city: 74, town: 40, village: 18, hamlet: 9, outpost: 2, monastery: 8 }

const LANDMARK = {
  keep: { w: 20, d: 20, h: 13, roof: 'keep' },
  hall: { w: 22, d: 12, h: 7, roof: 'gable' },
  temple: { w: 16, d: 24, h: 11, roof: 'temple' },
  forge: { w: 20, d: 16, h: 7, roof: 'forge' },
  mill: { w: 12, d: 12, h: 9, roof: 'gable' },
  lodge: { w: 12, d: 9, h: 4.5, roof: 'gable' },
  beacon: { w: 8, d: 8, h: 18, roof: 'beacon' },
  works: { w: 18, d: 12, h: 7, roof: 'gable' },
  warehouse: { w: 22, d: 12, h: 8, roof: 'gable' },
  palace: { w: 30, d: 24, h: 12, roof: 'palace' },
  cistern: { w: 14, d: 14, h: 3.5, roof: 'cistern' },
  baths: { w: 18, d: 14, h: 3, roof: 'baths' },
  still: { w: 10, d: 10, h: 6, roof: 'cone' },
  gatehouse: { w: 14, d: 10, h: 10, roof: 'keep' },
  tower: { w: 9, d: 9, h: 18, roof: 'tower' },
  ruin: { w: 14, d: 10, h: 6, roof: 'ruin' },
}

function houseShape(style, r, kind) {
  switch (style) {
    case 'fjord':
      return { w: 6 + r() * 2, d: 10 + r() * 4, h: 3.2 + r() * 0.8, roof: 'steep' }
    case 'ember':
      return { w: 7 + r() * 3, d: 7 + r() * 3, h: 4 + r() * 2.5, roof: r() < 0.7 ? 'flat' : 'hip' }
    case 'desert':
      return { w: 6 + r() * 4, d: 6 + r() * 4, h: 4 + r() * 3.2, roof: r() < 0.22 ? 'dome' : 'flat' }
    case 'fen':
      return { w: 5 + r() * 2, d: 5 + r() * 2, h: 3 + r() * 0.6, roof: 'thatch', stilts: 1.7 }
    case 'highland':
      return r() < 0.45
        ? { w: 7, d: 7, h: 5 + r() * 3, roof: 'round' }
        : { w: 6 + r() * 2.5, d: 7 + r() * 2, h: 5 + r() * 2.5, roof: 'slate' }
    case 'isle':
      return { w: 6, d: 6, h: 3, roof: 'ruin' }
    default:
      return {
        w: 7 + r() * 3,
        d: 6 + r() * 2.5,
        h: kind === 'city' ? 5 + r() * 3 : 4.4 + r() * 1.8,
        roof: 'gable',
      }
  }
}

const STYLE = {
  heartland: 'heartland',
  fjord: 'fjord',
  ember: 'ember',
  highland: 'highland',
  desert: 'desert',
  fen: 'fen',
  isle: 'isle',
}

export function layoutSettlement(terrain, T) {
  const r = rng(stringSeed(T.id))
  const style = STYLE[T.realmRef.biome]
  const kind = T.kind
  const P = PLAZA[kind] || 12
  const R = T.R
  const cx = T.x
  const cz = T.z
  const out = {
    id: T.id,
    style,
    buildings: [],
    walls: [],
    towers: [],
    props: [],
    anchors: {},
    streets: [],
    nodes: [],
    colliders: [],
    surfaces: [],
    lights: [],
  }
  const ground = (x, z) => {
    const s = terrain.sample(x, z)
    return { h: s.h, water: s.water }
  }
  const dry = (x, z, margin = 0.6) => {
    const g = ground(x, z)
    return g.h > g.water + margin && g.h > 0.6
  }

  // Street directions: every road out of town, the pier, each mast, then fill the widest gaps.
  const dirs = []
  for (const road of T.realmRef.roads) {
    if (road.from !== T.id && road.to !== T.id) continue
    const pts = road.from === T.id ? road.pts : [...road.pts].reverse()
    const p = pts[Math.min(pts.length - 1, Math.ceil(R / 12))]
    dirs.push({ a: Math.atan2(p[0] - cx, p[1] - cz), road: true })
  }
  if (T.dock) dirs.push({ a: Math.atan2(T.dir[0], T.dir[1]), dock: true })
  for (const st of T.stages || []) dirs.push({ a: st.yaw, stage: true })
  const want = STREETS[kind] || 3
  while (dirs.length < want) {
    if (!dirs.length) {
      dirs.push({ a: r() * Math.PI * 2 })
      continue
    }
    dirs.sort((p, q) => p.a - q.a)
    let gi = 0
    let gap = 0
    for (let i = 0; i < dirs.length; i++) {
      const a = dirs[i].a
      const b = i + 1 < dirs.length ? dirs[i + 1].a : dirs[0].a + Math.PI * 2
      if (b - a > gap) {
        gap = b - a
        gi = i
      }
    }
    dirs.push({ a: dirs[gi].a + gap / 2 + (r() - 0.5) * 0.2 })
  }
  dirs.sort((p, q) => p.a - q.a)
  const gaps = dirs.map((d, i) => {
    const b = i + 1 < dirs.length ? dirs[i + 1].a : dirs[0].a + Math.PI * 2
    return { a: d.a + (b - d.a) / 2, size: b - d.a }
  })
  gaps.sort((p, q) => q.size - p.size)
  const streetLen = kind === 'outpost' ? R * 0.6 : R * 0.95
  const streetLines = dirs.map((d) => {
    const pts = []
    for (let s = 0; s <= streetLen; s += 12) pts.push([cx + Math.sin(d.a) * s, cz + Math.cos(d.a) * s])
    return { a: d.a, pts, dock: d.dock, stage: d.stage, road: d.road }
  })
  out.streets = streetLines.map((s) => s.pts)
  const nearStreet = (x, z, skip) => {
    let best = Infinity
    for (const s of streetLines) {
      if (s === skip) continue
      const dx = x - cx
      const dz = z - cz
      const along = dx * Math.sin(s.a) + dz * Math.cos(s.a)
      if (along < 0 || along > streetLen) continue
      best = Math.min(best, Math.abs(dx * Math.cos(s.a) - dz * Math.sin(s.a)))
    }
    return best
  }

  const placed = []
  const free = (x, z, rad) => {
    for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < p.rad + rad) return false
    return true
  }
  const reserve = (x, z, rad) => placed.push({ x, z, rad })
  reserve(cx, cz, P * 0.92)

  // Harbour and masts reserve their ground first.
  if (T.dock) {
    const D = T.dock
    const len = Math.hypot(D.x1 - D.x0, D.z1 - D.z0)
    out.surfaces.push({
      kind: 'pier',
      x: (D.x0 + D.x1) / 2,
      z: (D.z0 + D.z1) / 2,
      yaw: Math.atan2(D.dir[0], D.dir[1]),
      hw: D.half,
      hd: len / 2,
      y: D.deck,
    })
    // A gangway at each berth bridges the gap to a moored ship's rail.
    for (const side of [1, -1]) {
      const b = D.berth(side)
      const ax = b.x - D.perp[0] * side * 7.4
      const az = b.z - D.perp[1] * side * 7.4
      const gx = ax + D.perp[0] * side * (D.half + 1.15)
      const gz = az + D.perp[1] * side * (D.half + 1.15)
      out.surfaces.push({
        kind: 'gangway',
        x: gx,
        z: gz,
        yaw: Math.atan2(D.dir[0], D.dir[1]),
        hw: 1.2,
        hd: 0.9,
        y: D.deck + 0.12,
      })
    }
    for (let s = 6; s < len; s += 14) {
      const x = D.x0 + D.dir[0] * s
      const z = D.z0 + D.dir[1] * s
      out.props.push({ kind: 'bollard', x: x + D.perp[0] * 2.2, z: z + D.perp[1] * 2.2, y: D.deck })
      out.props.push({ kind: 'bollard', x: x - D.perp[0] * 2.2, z: z - D.perp[1] * 2.2, y: D.deck })
      if (s % 28 < 14) {
        out.props.push({ kind: 'lantern', x: x + D.perp[0] * 2.3, z: z + D.perp[1] * 2.3, y: D.deck })
        out.lights.push([x + D.perp[0] * 2.3, D.deck + 3.1, z + D.perp[1] * 2.3])
      }
    }
    const bx = D.x0 - D.dir[0] * 6
    const bz = D.z0 - D.dir[1] * 6
    out.props.push({
      kind: 'board',
      x: bx + D.perp[0] * 4.5,
      z: bz + D.perp[1] * 4.5,
      yaw: Math.atan2(-D.dir[0], -D.dir[1]),
      y: ground(bx, bz).h,
    })
    out.props.push({ kind: 'bell', x: bx - D.perp[0] * 4, z: bz - D.perp[1] * 4, yaw: 0, y: ground(bx, bz).h })
    out.anchors.pier = {
      x: D.x0 + D.dir[0] * 9 + D.perp[0] * 1.2,
      z: D.z0 + D.dir[1] * 9 + D.perp[1] * 1.2,
      y: D.deck,
      yaw: Math.atan2(-D.dir[0], -D.dir[1]),
    }
    out.anchors.board = {
      x: bx + D.perp[0] * 3.4,
      z: bz + D.perp[1] * 3.4,
      yaw: Math.atan2(D.perp[0], D.perp[1]),
    }
    // Keep a clear lane up from the pier.
    for (let s = 0; s < R; s += 10) reserve(D.x0 - D.dir[0] * s, D.z0 - D.dir[1] * s, 5)
    // Warehouses and a crane by the quay.
    for (const side of [1, -1]) {
      const x = D.x0 - D.dir[0] * 16 + D.perp[0] * side * 17
      const z = D.z0 - D.dir[1] * 16 + D.perp[1] * side * 17
      if (dry(x, z, 0.4) && free(x, z, 9)) {
        out.buildings.push({
          kind: 'warehouse',
          x,
          z,
          yaw: Math.atan2(D.perp[0] * -side, D.perp[1] * -side),
          w: 14,
          d: 9,
          h: 6,
          roof: style === 'desert' || style === 'ember' ? 'flat' : style === 'fjord' ? 'steep' : 'gable',
          base: ground(x, z).h,
          style,
        })
        reserve(x, z, 9)
      }
    }
    if (T.features?.includes('shipwright')) {
      const x = D.x0 - D.dir[0] * 12 - D.perp[0] * 34
      const z = D.z0 - D.dir[1] * 12 - D.perp[1] * 34
      out.props.push({ kind: 'hull', x, z, yaw: Math.atan2(D.dir[0], D.dir[1]), y: ground(x, z).h })
      out.anchors.shipwright = {
        x: x + D.perp[0] * 7,
        z: z + D.perp[1] * 7,
        yaw: Math.atan2(-D.perp[0], -D.perp[1]),
      }
      out.colliders.push({ type: 'box', x, z, yaw: Math.atan2(D.dir[0], D.dir[1]), hw: 4, hd: 16 })
      reserve(x, z, 17)
    }
  }
  for (const st of T.stages || []) {
    const perp = [st.dir[1], -st.dir[0]]
    out.surfaces.push({ kind: 'stage', x: st.x, z: st.z, yaw: st.yaw, hw: 4, hd: 9, y: st.h })
    const mx = st.x + st.dir[0] * 13
    const mz = st.z + st.dir[1] * 13
    out.props.push({ kind: 'mast', x: mx, z: mz, yaw: st.yaw, y: ground(mx, mz).h })
    out.colliders.push({ type: 'circle', x: mx, z: mz, r: 2.6 })
    const ax = st.x - st.dir[0] * 12
    const az = st.z - st.dir[1] * 12
    out.anchors.mast = out.anchors.mast || { x: ax + perp[0] * 2.5, z: az + perp[1] * 2.5, yaw: st.yaw }
    out.props.push({
      kind: 'board',
      x: ax - perp[0] * 3,
      z: az - perp[1] * 3,
      yaw: st.yaw + Math.PI,
      y: ground(ax, az).h,
    })
    st.berth = { x: st.x + perp[0] * 7.1, z: st.z + perp[1] * 7.1, yaw: st.yaw, y: st.h }
    out.surfaces.push({
      kind: 'gangway',
      x: st.x + perp[0] * 4.55,
      z: st.z + perp[1] * 4.55,
      yaw: st.yaw,
      hw: 0.8,
      hd: 1.1,
      y: st.h + 0.02,
    })
    out.lights.push([st.x + perp[0] * 3.8, st.h + 3, st.z + perp[1] * 3.8])
    out.props.push({ kind: 'lantern', x: st.x + perp[0] * 3.8, z: st.z + perp[1] * 3.8, y: st.h })
    reserve(st.x, st.z, 11)
    reserve(mx, mz, 6)
  }

  // Landmark at the plaza's widest gap, facing the well.
  const lm = LANDMARK[T.landmark] || LANDMARK.hall
  const la = gaps[0]?.a ?? 0
  const ld = P + lm.d / 2 + 2
  let lx = cx + Math.sin(la) * ld
  let lz = cz + Math.cos(la) * ld
  const lyaw = Math.atan2(cx - lx, cz - lz)
  out.buildings.push({
    kind: 'landmark',
    type: T.landmark,
    x: lx,
    z: lz,
    yaw: lyaw,
    w: lm.w,
    d: lm.d,
    h: lm.h,
    roof: lm.roof,
    base: ground(lx, lz).h,
    style,
    lit: true,
  })
  reserve(lx, lz, Math.hypot(lm.w, lm.d) * 0.5)
  const front = {
    x: lx - Math.sin(la) * (lm.d / 2 + 2.6),
    z: lz - Math.cos(la) * (lm.d / 2 + 2.6),
    yaw: lyaw + Math.PI,
  }
  out.anchors.landmark = { x: front.x, z: front.z, yaw: la + Math.PI }
  out.anchors.object = { x: lx - Math.sin(la) * (lm.d / 2 + 1.2), z: lz - Math.cos(la) * (lm.d / 2 + 1.2) }

  out.anchors.plaza = { x: cx + Math.sin(la + 1.9) * P * 0.45, z: cz + Math.cos(la + 1.9) * P * 0.45, yaw: la }
  if (dry(cx, cz)) {
    out.props.push({ kind: style === 'desert' ? 'fountain' : 'well', x: cx, z: cz, y: ground(cx, cz).h })
    out.colliders.push({ type: 'circle', x: cx, z: cz, r: style === 'desert' ? 3.2 : 1.5 })
  }
  out.anchors.well = { x: cx + 2.6, z: cz + 2.6, yaw: Math.atan2(-1, -1) }

  // Market stalls round the plaza's second gap.
  const ma = (gaps[1] || gaps[0]).a + (gaps.length < 2 ? Math.PI : 0)
  if (T.features?.includes('market') || kind === 'city') {
    const n = kind === 'city' ? 7 : 5
    for (let i = 0; i < n; i++) {
      const a = ma + ((i - (n - 1) / 2) * (0.34 * 26)) / P
      const x = cx + Math.sin(a) * (P - 4.5)
      const z = cz + Math.cos(a) * (P - 4.5)
      out.props.push({ kind: 'stall', x, z, yaw: Math.atan2(cx - x, cz - z), y: ground(x, z).h, hue: i })
      out.colliders.push({ type: 'box', x, z, yaw: Math.atan2(cx - x, cz - z), hw: 1.7, hd: 1.2 })
    }
  }
  out.anchors.market = { x: cx + Math.sin(ma) * (P - 2.2), z: cz + Math.cos(ma) * (P - 2.2), yaw: ma + Math.PI }

  // Training yard in the third gap, just off the plaza.
  const ya = (gaps[2] || gaps[1] || gaps[0]).a + (gaps.length < 3 ? 0.8 : 0)
  const yx = cx + Math.sin(ya) * (P + 9)
  const yz = cz + Math.cos(ya) * (P + 9)
  if (kind === 'city' || kind === 'town' || T.npcYard) {
    for (let i = 0; i < 3; i++) {
      const x = yx + Math.sin(ya + 1.57) * (i - 1) * 3.2
      const z = yz + Math.cos(ya + 1.57) * (i - 1) * 3.2
      out.props.push({ kind: 'dummy', x, z, yaw: ya + Math.PI, y: ground(x, z).h })
    }
    reserve(yx, yz, 7)
  }
  out.anchors.yard = { x: yx - Math.sin(ya) * 4.5, z: yz - Math.cos(ya) * 4.5, yaw: ya + Math.PI }

  // Houses along each street, facing it.
  const target = HOUSES[kind] || 10
  let special = []
  if (T.features?.includes('smithy')) special.push('smithy')
  if (T.features?.includes('alchemy')) special.push('alchemy')
  if (T.features?.includes('tavern')) special.push('tavern')
  if (T.features?.includes('temple') && T.landmark !== 'temple') special.push('temple')
  const ring = kind === 'city' ? [R * 0.56] : []
  let count = 0
  const tryHouse = (x, z, yaw, shape, street) => {
    const rad = Math.hypot(shape.w, shape.d) * 0.5
    if (Math.hypot(x - cx, z - cz) + rad > R * 0.97) return false
    if (!free(x, z, rad)) return false
    if (nearStreet(x, z, street) < rad + 2.8) return false
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    let lo = Infinity
    let hi = -Infinity
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
      [0, 0],
    ]) {
      const px = x + u * shape.w * 0.5 * c + v * shape.d * 0.5 * s
      const pz = z - u * shape.w * 0.5 * s + v * shape.d * 0.5 * c
      const g = ground(px, pz)
      if (g.h < g.water + 0.5 || g.h < 0.8) return false
      lo = Math.min(lo, g.h)
      hi = Math.max(hi, g.h)
    }
    if (hi - lo > (shape.stilts ? 3 : 3.4)) return false
    const b = { kind: 'house', x, z, yaw, ...shape, base: lo, style, lit: r() < 0.7 }
    if (special.length && Math.hypot(x - cx, z - cz) < P + 40) {
      b.kind = special.shift()
      if (b.kind === 'temple') Object.assign(b, { w: 12, d: 18, h: 9, roof: 'temple' })
      if (b.kind === 'tavern') Object.assign(b, { w: Math.max(b.w, 11), d: Math.max(b.d, 9) })
      const fx = x + Math.sin(yaw) * (b.d / 2 + 2.4)
      const fz = z + Math.cos(yaw) * (b.d / 2 + 2.4)
      out.anchors[b.kind] = { x: fx, z: fz, yaw: yaw + Math.PI }
      if (b.kind === 'smithy')
        out.props.push({
          kind: 'anvil',
          x: fx + Math.cos(yaw) * 2,
          z: fz - Math.sin(yaw) * 2,
          yaw,
          y: ground(fx, fz).h,
          station: 'smithy',
        })
      if (b.kind === 'alchemy')
        out.props.push({
          kind: 'table',
          x: fx - Math.cos(yaw) * 2,
          z: fz + Math.sin(yaw) * 2,
          yaw,
          y: ground(fx, fz).h,
          station: 'alchemy',
        })
    }
    out.buildings.push(b)
    reserve(x, z, rad)
    count++
    return true
  }
  for (let pass = 0; pass < 3 && count < target; pass++) {
    for (const street of streetLines) {
      if (count >= target) break
      const side0 = pass % 2 ? -1 : 1
      for (let s = P + 9 + pass * 4; s < streetLen - 4 && count < target; s += 11 + r() * 5) {
        for (const side of [side0, -side0]) {
          const shape = houseShape(style, r, kind)
          const off = (street.dock || street.road ? 4.2 : 3.2) + shape.d / 2 + 0.8
          const a = street.a
          const x = cx + Math.sin(a) * s + Math.cos(a) * side * off
          const z = cz + Math.cos(a) * s - Math.sin(a) * side * off
          const yaw = a + (side > 0 ? -Math.PI / 2 : Math.PI / 2)
          tryHouse(x, z, yaw + (r() - 0.5) * 0.08, shape, street)
        }
      }
    }
    for (const rr of ring) {
      for (let a = 0; a < Math.PI * 2 && count < target; a += 15 / rr) {
        for (const side of [1, -1]) {
          const shape = houseShape(style, r, kind)
          const d = rr + side * (4 + shape.d / 2)
          const x = cx + Math.sin(a) * d
          const z = cz + Math.cos(a) * d
          tryHouse(x, z, a + (side > 0 ? Math.PI : 0), shape, null)
        }
      }
    }
  }
  // Fill any service the town needs but no street gave it.
  for (const k of ['smithy', 'alchemy', 'tavern', 'shipwright', 'temple'])
    if (!out.anchors[k]) out.anchors[k] = { ...out.anchors.plaza }

  // City walls with gates on every street, open to the harbour.
  if (T.walls) {
    const RW = R * 0.99
    const n = Math.max(14, Math.round((Math.PI * 2 * RW) / 34))
    const gate = (a) => {
      for (const s of streetLines) {
        let d = Math.abs(((a - s.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
        if (d * RW < 9) return true
      }
      return false
    }
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2
      const a1 = ((i + 1) / n) * Math.PI * 2
      const am = (a0 + a1) / 2
      const ax = cx + Math.sin(a0) * RW
      const az = cz + Math.cos(a0) * RW
      const bx = cx + Math.sin(a1) * RW
      const bz = cz + Math.cos(a1) * RW
      const mx = (ax + bx) / 2
      const mz = (az + bz) / 2
      if (T.dock && (mx - cx) * T.dir[0] + (mz - cz) * T.dir[1] > R * 0.18) continue
      if (!dry(mx, mz, 0.2) || !dry(ax, az, 0.2) || !dry(bx, bz, 0.2)) continue
      const ga = ground(ax, az).h
      const gb = ground(bx, bz).h
      if (gate(am)) {
        out.towers.push({ x: ax, z: az, r: 3.4, h: 11, base: ga - 1 })
        out.towers.push({ x: bx, z: bz, r: 3.4, h: 11, base: gb - 1 })
        continue
      }
      out.walls.push({ ax, az, bx, bz, h: 7, t: 2.2, base: Math.min(ga, gb) - 1.2, top: Math.max(ga, gb) + 6 })
      out.towers.push({ x: ax, z: az, r: 3.1, h: 10, base: ga - 1 })
      const yaw = Math.atan2(bx - ax, bz - az)
      out.colliders.push({ type: 'box', x: mx, z: mz, yaw, hw: 1.3, hd: Math.hypot(bx - ax, bz - az) / 2 })
    }
    for (const t of out.towers) out.colliders.push({ type: 'circle', x: t.x, z: t.z, r: t.r })
  }

  // Lanterns along the streets and round the plaza; they light at dusk.
  for (const s of streetLines) {
    for (let d = P + 4, i = 0; d < streetLen; d += 21, i++) {
      const side = i % 2 ? 1 : -1
      const x = cx + Math.sin(s.a) * d + Math.cos(s.a) * side * 3.4
      const z = cz + Math.cos(s.a) * d - Math.sin(s.a) * side * 3.4
      if (!dry(x, z)) continue
      const y = ground(x, z).h
      out.props.push({ kind: 'lantern', x, z, y })
      out.lights.push([x, y + 3.1, z])
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3
    const x = cx + Math.sin(a) * (P + 1.5)
    const z = cz + Math.cos(a) * (P + 1.5)
    if (!dry(x, z)) continue
    const y = ground(x, z).h
    out.props.push({ kind: 'lantern', x, z, y })
    out.lights.push([x, y + 3.1, z])
  }

  // Walkable nodes for residents: a ring round the plaza and points down each street.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const x = cx + Math.sin(a) * P * 0.62
    const z = cz + Math.cos(a) * P * 0.62
    if (dry(x, z)) out.nodes.push([x, z])
  }
  for (const s of streetLines)
    for (let d = P + 6; d < streetLen * 0.9; d += 16) {
      const x = cx + Math.sin(s.a) * d
      const z = cz + Math.cos(s.a) * d
      if (dry(x, z)) out.nodes.push([x, z])
    }
  const ga = streetLines.find((s) => s.road) || streetLines[0]
  out.anchors.gate = {
    x: cx + Math.sin(ga.a) * R * 0.82 + Math.cos(ga.a) * 4,
    z: cz + Math.cos(ga.a) * R * 0.82 - Math.sin(ga.a) * 4,
    yaw: ga.a + Math.PI,
  }
  const ea = streetLines[streetLines.length - 1]
  out.anchors.edge = {
    x: cx + Math.sin(ea.a) * R * 0.7 + Math.cos(ea.a) * 4,
    z: cz + Math.cos(ea.a) * R * 0.7 - Math.sin(ea.a) * 4,
    yaw: ea.a + Math.PI,
  }
  if (!out.anchors.pier) out.anchors.pier = { ...out.anchors.plaza }
  if (!out.anchors.mast) out.anchors.mast = { ...out.anchors.plaza }
  if (!out.anchors.board) out.anchors.board = out.anchors.mast

  if (T.id === 'millrest') {
    const b = out.buildings.find((o) => o.type === 'mill')
    const c = Math.cos(b.yaw),
      s = Math.sin(b.yaw)
    const x = b.x - 3.65 * c + (b.d * 0.5 + 1) * s,
      z = b.z + 3.65 * s + (b.d * 0.5 + 1) * c
    out.colliders.push({ type: 'box', x, z, yaw: b.yaw, hw: 1.94, hd: 1.04 })
    // Clear the blade arc and the flume on the public face.
    out.props = out.props.filter(
      (p) =>
        p.kind !== 'lantern' ||
        Math.hypot(p.x - b.x - s * (b.d * 0.5 + 1), p.z - b.z - c * (b.d * 0.5 + 1)) > 4.43,
    )
  }
  for (const b of out.buildings) {
    const hw = b.w / 2
    const hd = b.d / 2
    if (b.kind === 'landmark' && (b.roof === 'cistern' || b.roof === 'baths')) continue
    out.colliders.push({
      type: b.roof === 'round' || b.roof === 'beacon' || b.roof === 'tower' ? 'circle' : 'box',
      x: b.x,
      z: b.z,
      yaw: b.yaw,
      hw,
      hd,
      r: Math.max(hw, hd),
    })
  }
  for (const a of Object.values(out.anchors)) {
    if (a.y == null) a.y = ground(a.x, a.z).h
  }
  return out
}

// Collision helpers shared by the player, residents and creatures.
export function pushOut(colliders, x, z, radius, out) {
  out.x = x
  out.z = z
  for (const c of colliders) {
    if (c.type === 'circle') {
      const dx = out.x - c.x
      const dz = out.z - c.z
      const d = Math.hypot(dx, dz)
      const m = c.r + radius
      if (d < 1e-6) out.x = c.x + m
      else if (d < m) {
        out.x = c.x + (dx / d) * m
        out.z = c.z + (dz / d) * m
      }
    } else {
      const co = Math.cos(c.yaw)
      const si = Math.sin(c.yaw)
      const dx = out.x - c.x
      const dz = out.z - c.z
      let lx = dx * co - dz * si
      let lz = dx * si + dz * co
      const ex = c.hw + radius
      const ez = c.hd + radius
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const px = ex - Math.abs(lx)
        const pz = ez - Math.abs(lz)
        if (px < pz) lx = Math.sign(lx || 1) * ex
        else lz = Math.sign(lz || 1) * ez
        out.x = c.x + lx * co + lz * si
        out.z = c.z - lx * si + lz * co
      }
    }
  }
  return out
}

export function onSurface(surface, x, z, margin = 0) {
  const co = Math.cos(surface.yaw)
  const si = Math.sin(surface.yaw)
  const dx = x - surface.x
  const dz = z - surface.z
  const lx = dx * co - dz * si
  const lz = dx * si + dz * co
  return Math.abs(lx) <= surface.hw + margin && Math.abs(lz) <= surface.hd + margin
}

export const clampPlan = clamp
