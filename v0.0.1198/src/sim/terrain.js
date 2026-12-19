// The world's land: one height function for every metre of the six realms and the sea between them.
// Rendering, collision, the chart, vegetation and the tests all sample this, so they always agree.
import { fbm, noise, ridged, smoothstep, clamp, lerp, polylineDistance, spline, hash } from './noise.js'

import { bench, profile } from './grade.js'

const DEG = Math.PI / 180
export const BIOMES = ['heartland', 'fjord', 'ember', 'highland', 'desert', 'fen', 'isle']
const CELL = 64
const key = (x, z) => (Math.floor(x / CELL) + 512) * 1024 + (Math.floor(z / CELL) + 512)
export const TOWN_RADIUS = { city: 210, town: 140, village: 95, hamlet: 70, outpost: 60, monastery: 110 }
export const ROAD_HALF = 2.6
const VALLEY = 430

function addToGrid(grid, x0, z0, x1, z1, item) {
  for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
    for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
      const k = (ix + 512) * 1024 + (iz + 512)
      let list = grid.get(k)
      if (!list) grid.set(k, (list = []))
      list.push(item)
    }
}

function segDistance(ax, az, bx, bz, x, z, out) {
  const dx = bx - ax
  const dz = bz - az
  const len2 = dx * dx + dz * dz
  let t = len2 > 0 ? ((x - ax) * dx + (z - az) * dz) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  out.t = t
  return Math.hypot(ax + dx * t - x, az + dz * t - z)
}

// An inlet or lava flow has a finite reach. The expanded box can reject
// distant samples without walking its entire spline, including under the sea.
function band(pts, width, reach) {
  const xs = pts.map((p) => p[0])
  const zs = pts.map((p) => p[1])
  const m = width * reach
  return {
    pts,
    width,
    x0: Math.min(...xs) - m,
    x1: Math.max(...xs) + m,
    z0: Math.min(...zs) - m,
    z1: Math.max(...zs) + m,
  }
}

function distanceToBand(b, x, z) {
  if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return Infinity
  return polylineDistance(b.pts, x, z)
}

export class Terrain {
  constructor(data) {
    this.data = data
    this.realms = data.realms.map((r, index) => this.prepare(r, index))
    this.byId = Object.fromEntries(this.realms.map((r) => [r.id, r]))
    this.s = { h: 0 }
    this._seg = { t: 0 }
    this.towns = []
    this.townById = {}
    this.bridges = []
    this.layout()
  }

  prepare(r, index) {
    const R = {
      ...r,
      index,
      cx: r.center[0],
      cz: r.center[1],
      hx: r.half[0],
      hz: r.half[1],
      c: Math.cos(r.rotation * DEG),
      s: Math.sin(r.rotation * DEG),
      p: r.shape,
      biomeIndex: BIOMES.indexOf(r.biome),
      towns: [],
      roads: [],
      lakes: [],
      roadGrid: new Map(),
    }
    const ext = Math.max(r.half[0], r.half[1]) * 1.75
    R.x0 = R.cx - ext
    R.x1 = R.cx + ext
    R.z0 = R.cz - ext
    R.z1 = R.cz + ext
    const W = (uv) => this.toWorld(R, uv[0], uv[1])
    R.ridgeLines = (r.ridges || []).map((g) => ({ ...band(g.uv.map(W), g.width, 2.6), height: g.height }))
    R.inletLines = (r.inlets || []).map((g) => band(spline(g.uv.map(W), 40), g.width, 2.6))
    R.flowLines = (r.flows || []).map((g) => band(spline(g.uv.map(W), 30), g.width, 1.6))
    if (r.volcano) {
      const [x, z] = W(r.volcano.uv)
      R.volcano = { x, z, ...r.volcano }
    }
    if (r.saltflat) {
      const [x, z] = W(r.saltflat.uv)
      R.saltflat = { x, z, radius: r.saltflat.radius }
    }
    return R
  }

  toWorld(R, u, v) {
    const lx = u * R.hx
    const lz = v * R.hz
    return [R.cx + lx * R.c - lz * R.s, R.cz + lx * R.s + lz * R.c]
  }

  toLocal(R, x, z) {
    const dx = x - R.cx
    const dz = z - R.cz
    return [(dx * R.c + dz * R.s) / R.hx, (-dx * R.s + dz * R.c) / R.hz]
  }

  // Height of one realm's landmass at (x, z) with no settlements, roads or rivers. Sets this._edge.
  realmHeight(R, x, z) {
    const dx = x - R.cx
    const dz = z - R.cz
    const lx = (dx * R.c + dz * R.s) / R.hx
    const lz = (-dx * R.s + dz * R.c) / R.hz
    const ax = lx < 0 ? -lx : lx
    const az = lz < 0 ? -lz : lz
    if (ax > 1.75 || az > 1.75) {
      this._edge = -2
      return -240
    }
    const rr = Math.pow(Math.pow(ax, R.p) + Math.pow(az, R.p), 1 / R.p)
    const edge =
      1 -
      rr +
      fbm(x * 0.00045, z * 0.00045, 4, R.seed) * 0.28 +
      noise(x * 0.0019, z * 0.0019, R.seed + 7) * 0.06
    this._edge = edge
    let h = edge <= 0 ? Math.max(edge * 300, -240) : edge * 38 + this.interior(R, x, z, edge)
    for (const I of R.inletLines) {
      const d = distanceToBand(I, x, z)
      if (d < I.width * 2.6) h = lerp(h, Math.min(h, -26), smoothstep(I.width * 2.6, I.width * 0.55, d))
    }
    // A river carves a broad valley down to its own water level.
    if (R.valley && edge > -0.05) {
      const list = R.valley.get(key(x, z))
      if (list) {
        const rv = R.river
        let best = Infinity
        let bt = 0
        let bi = 0
        for (const i of list) {
          const a = rv.pts[i]
          const b = rv.pts[i + 1]
          const d = segDistance(a[0], a[1], b[0], b[1], x, z, this._seg)
          if (d < best) {
            best = d
            bt = this._seg.t
            bi = i
          }
        }
        if (best < VALLEY) {
          const level = lerp(rv.level[bi], rv.level[bi + 1], bt)
          const q = best / VALLEY
          // Return gently to the ridge. A hard cut at the survey radius
          // left a circular cliff up to 97 m tall above the Upper Rill.
          const floor = level + 1.1 + q * q * 46 + q * 6 * (1 + noise(x / 140, z / 140, R.seed + 9))
          h = lerp(h, Math.min(h, floor), smoothstep(VALLEY, VALLEY * 0.54, best))
        }
      }
    }
    return h
  }

  interior(R, x, z, edge) {
    switch (R.biome) {
      case 'heartland': {
        const m = smoothstep(0.02, 0.32, edge)
        let h =
          m *
          Math.max(
            3,
            24 + fbm(x / 1300, z / 1300, 4, R.seed + 1) * 52 + fbm(x / 240, z / 240, 3, R.seed + 2) * 6,
          )
        for (const g of R.ridgeLines) {
          const d = distanceToBand(g, x, z)
          if (d < g.width * 2.6)
            h +=
              g.height *
              Math.exp(-((d / g.width) ** 2)) *
              (0.6 + 0.5 * ridged(x / 520, z / 520, 3, R.seed + 3)) *
              smoothstep(0, 0.2, edge)
        }
        return h
      }
      case 'fjord': {
        const m = smoothstep(0.03, 0.38, edge)
        const valley = smoothstep(-0.12, 0.28, fbm(x / 1700, z / 1700, 2, R.seed + 5))
        return (
          m *
          (26 + fbm(x / 300, z / 300, 3, R.seed + 2) * 18 + ridged(x / 950, z / 950, 5, R.seed) * 560 * valley)
        )
      }
      case 'ember': {
        const m = smoothstep(0.02, 0.3, edge)
        let h =
          m *
          (12 +
            fbm(x / 800, z / 800, 3, R.seed + 1) * 22 +
            ridged(x / 420, z / 420, 3, R.seed + 2) *
              26 *
              smoothstep(0, 0.4, fbm(x / 1500, z / 1500, 2, R.seed + 4)))
        const V = R.volcano
        if (V) {
          const d = Math.hypot(x - V.x, z - V.z)
          if (d < V.radius)
            h +=
              V.height *
              Math.pow(1 - d / V.radius, 1.7) *
              smoothstep(-0.02, 0.18, edge) *
              (0.94 + 0.06 * noise(x / 90, z / 90, R.seed))
          if (d < V.crater) {
            const rim = V.height * Math.pow(1 - V.crater / V.radius, 1.7)
            h = Math.min(h, V.floor + (rim - V.floor) * (d / V.crater) ** 2.2)
          }
        }
        for (const f of R.flowLines) {
          const d = distanceToBand(f, x, z)
          if (d < f.width * 1.6) h -= 2.4 * smoothstep(f.width * 1.6, f.width * 0.4, d)
        }
        return h
      }
      case 'highland': {
        const cliff = smoothstep(0.035, 0.105, edge)
        return (
          cliff * (338 + fbm(x / 700, z / 700, 3, R.seed + 1) * 36) +
          smoothstep(0.22, 0.7, edge) * ridged(x / 820, z / 820, 4, R.seed + 2) * 250 +
          fbm(x / 160, z / 160, 2, R.seed + 3) * 3 * cliff
        )
      }
      case 'desert': {
        const m = smoothstep(0.03, 0.3, edge)
        const phase = (x * 0.8 + z * 0.6) * 0.012 + fbm(x / 700, z / 700, 2, R.seed) * 5
        const dune =
          Math.pow(1 - Math.abs(Math.sin(phase)), 1.6) * (14 + 12 * fbm(x / 1500, z / 1500, 2, R.seed + 1))
        const duneMask = smoothstep(-0.05, 0.3, fbm(x / 2200, z / 2200, 2, R.seed + 3))
        const mm = fbm(x / 900, z / 900, 3, R.seed + 11)
        let h =
          m *
          (8 +
            fbm(x / 1000, z / 1000, 3, R.seed + 2) * 9 +
            dune * duneMask +
            92 * smoothstep(0.24, 0.27, mm) +
            52 * smoothstep(0.37, 0.39, mm))
        const S = R.saltflat
        if (S) {
          const d = Math.hypot(x - S.x, z - S.z) * (1 + 0.18 * noise(x / 300, z / 300, R.seed + 4))
          if (d < S.radius) h = lerp(h, 3.2, smoothstep(S.radius, S.radius * 0.7, d))
        }
        return h
      }
      case 'fen': {
        const m = smoothstep(0.02, 0.18, edge)
        let h = m * (2.7 + fbm(x / 500, z / 500, 3, R.seed) * 3.4)
        const ch = Math.abs(noise(x * 0.0018, z * 0.0018, R.seed + 5))
        if (ch < 0.075) h = lerp(-2.3, h, smoothstep(0.018, 0.075, ch))
        return h
      }
      case 'isle':
      default:
        return smoothstep(0, 0.7, edge) * 34 + fbm(x / 120, z / 120, 2, R.seed) * 3 * smoothstep(0, 0.3, edge)
    }
  }

  // The bare landform: the highest realm at this point. Sets this._realm and this._edge to the realm whose coast is nearest.
  raw(x, z) {
    let h = -240
    let bestEdge = -9
    let best = null
    for (const R of this.realms) {
      if (x < R.x0 || x > R.x1 || z < R.z0 || z > R.z1) continue
      const rh = this.realmHeight(R, x, z)
      if (rh > h) h = rh
      if (this._edge > bestEdge) {
        bestEdge = this._edge
        best = R
      }
    }
    this._realm = best
    this._edgeBest = bestEdge
    return h
  }

  height(x, z) {
    return this.sample(x, z).h
  }

  // Full sample: height, realm, water level and the surface marks used for colour and placement.
  // Most callers consume this.s immediately. Tile construction supplies reusable
  // destinations so neighbouring samples survive until their slopes are known.
  sample(x, z, s = this.s, oldSurvey = false) {
    let h = this.raw(x, z)
    const R = this._realm
    s.realm = R
    s.edge = this._edgeBest
    s.road = 0
    s.roadDistance = Infinity
    s.pave = 0
    s.glow = 0
    s.water = 0
    s.river = 0
    s.town = null
    s.yard = 0
    if (!R || s.edge < -0.12) {
      s.h = h
      s.biome = R ? R.biomeIndex : 6
      s.forest = 0
      return s
    }
    s.biome = R.biomeIndex
    const k = key(x, z)
    const roads = R.roadGrid.get(k)
    if (roads) {
      for (const it of roads) {
        if (it.kind === 'road') {
          const a = it.road.pts[it.i]
          const b = it.road.pts[it.i + 1]
          const d = segDistance(a[0], a[1], b[0], b[1], x, z, this._seg)
          if (d > ROAD_HALF * 3) continue
          s.roadDistance = Math.min(s.roadDistance, d)
          const hr = lerp(it.road.hs[it.i], it.road.hs[it.i + 1], this._seg.t)
          s.road = Math.max(s.road, smoothstep(ROAD_HALF * 1.15, ROAD_HALF * 0.55, d))
          if (it.road.bridge[it.i] && it.road.bridge[it.i + 1]) continue
          if (oldSurvey || !it.road.graded) h = lerp(h, hr, smoothstep(ROAD_HALF * 3, ROAD_HALF * 0.9, d))
        }
      }
    }
    for (const T of R.towns) {
      const d = Math.hypot(x - T.x, z - T.z)
      if (d > T.R * 1.5) continue
      let w = smoothstep(T.R * 1.5, T.R * 0.85, d)
      if (T.dock) {
        const proj = (x - T.x) * T.dir[0] + (z - T.z) * T.dir[1]
        w *= 1 - smoothstep(T.R * 0.3, T.R * 0.72, proj)
      }
      h = lerp(h, T.padH, w)
      if (w > 0.5) s.town = T
      // Paving at the heart of town; worn earth between the houses.
      s.pave = Math.max(s.pave, smoothstep(T.R * 0.3, T.R * 0.16, d) * T.paving)
      s.yard = Math.max(s.yard, smoothstep(T.R * 1.05, T.R * 0.6, d))
    }
    const works = !oldSurvey && R.earthworks?.get(k)
    if (works) h = bench(works, x, z, h, segDistance, this._seg)
    if (R.river && R.river.grid) {
      const list = R.river.grid.get(k)
      if (list) {
        let best = Infinity
        let bt = 0
        let bi = 0
        for (const i of list) {
          const a = R.river.pts[i]
          const b = R.river.pts[i + 1]
          const d = segDistance(a[0], a[1], b[0], b[1], x, z, this._seg)
          if (d < best) {
            best = d
            bt = this._seg.t
            bi = i
          }
        }
        const W = R.river.width
        if (best < W * 4) {
          const level = lerp(R.river.level[bi], R.river.level[bi + 1], bt)
          h = Math.min(h, lerp(h, level - 2.6, smoothstep(W * 2.2, W * 0.6, best)))
          // Where the valley falls away below the channel, roll up a
          // bank before the water mesh ends. Keep the channel bed, blend
          // into the existing hills and let the final reach join the sea.
          if (best > W * 0.8 && level > 0) {
            const shoulder = Math.max(0, W * 1.67 - best) * 0.31 + Math.max(0, best - W * 1.82) * 0.37
            const bank = level + 1.8 - shoulder
            const blend = smoothstep(0, 2.4, level) * smoothstep(W * 3.85, W * 2.4, best)
            if (h < bank) h = lerp(h, bank, blend * smoothstep(W * 0.8, W * 1.2, best))
          }
          if (best < W * 1.9) {
            s.water = Math.max(s.water, level)
            s.river = smoothstep(W * 1.9, W * 0.8, best)
          }
        }
      }
    }
    for (const L of R.lakes) {
      const d = Math.hypot(x - L.x, z - L.z)
      if (d > L.r * 1.2 || L.level == null) continue
      const basin =
        d < L.r ? L.level - 3.6 * (1 - (d / L.r) ** 2) - 0.4 : L.level - 0.4 + ((d - L.r) / (L.r * 0.2)) * 1.6
      h = Math.min(h, basin)
      if (d < L.r * 1.12) s.water = Math.max(s.water, L.level)
    }
    if (R.volcano) {
      const V = R.volcano
      const d = Math.hypot(x - V.x, z - V.z)
      if (d < V.crater * 0.72) s.glow = smoothstep(V.crater * 0.72, V.crater * 0.45, d)
      for (const f of R.flowLines) {
        const fd = distanceToBand(f, x, z)
        if (fd < f.width) s.glow = Math.max(s.glow, smoothstep(f.width, f.width * 0.3, fd) * 0.85)
      }
    }
    // A small shelf follows the contour by each steep ore vein or
    // alpine herb. Both its approaches taper into the parent rock.
    const ledges = !oldSurvey && this.shelves?.get(k)
    if (ledges) {
      for (const p of ledges) {
        const dx = x - p.x,
          dz = z - p.z
        const u = dx * p.nx + dz * p.nz,
          v = (dx * p.nz - dz * p.nx) * 0.62
        const distance = Math.hypot(u, v)
        if (distance < 8 && h > s.water + 0.5 && s.roadDistance > 3) {
          const mask = smoothstep(0.5, 1.5, h - s.water) * smoothstep(3, 7, s.roadDistance)
          h = lerp(h, p.y, mask * smoothstep(8, 3.8, distance))
        }
      }
    }
    s.h = h
    s.forest = this.forest(R, x, z, h, s)
    return s
  }

  forest(R, x, z, h, s) {
    if (h < s.water + 0.7 || s.road > 0.05 || s.pave > 0.02 || s.yard > 0.3 || s.glow > 0) return 0
    const n = fbm(x / 1100, z / 1100, 3, 501 + R.seed)
    switch (R.biome) {
      case 'heartland':
        return smoothstep(0.02, 0.24, n) * smoothstep(300, 220, h)
      case 'fjord':
        return smoothstep(-0.22, 0.12, n) * smoothstep(400, 300, h)
      case 'ember':
        return 0.22 * smoothstep(0.1, 0.35, n) * smoothstep(300, 150, h)
      case 'highland':
        return 0.55 * smoothstep(0.08, 0.3, n) * smoothstep(560, 420, h) * smoothstep(200, 300, h)
      case 'desert': {
        let f = h < 7 && s.edge < 0.1 ? 0.45 * smoothstep(-0.1, 0.2, n) : 0
        for (const L of R.lakes) {
          const d = Math.hypot(x - L.x, z - L.z)
          if (d < L.r * 2.6) f = Math.max(f, 0.8 * smoothstep(L.r * 2.6, L.r * 1.2, d))
        }
        return f
      }
      case 'fen':
        return smoothstep(-0.25, 0.15, n) * 0.85
      default:
        return 0.15
    }
  }

  slope(x, z) {
    const e = 1.5
    const hx = this.height(x + e, z) - this.height(x - e, z)
    const hz = this.height(x, z + e) - this.height(x, z - e)
    return Math.hypot(hx, hz) / (2 * e)
  }

  // Walk in from the open sea along a bearing to the first land: the outermost coast on that ray.
  coastAlong(R, bearing) {
    const dir = [Math.sin(bearing * DEG), -Math.cos(bearing * DEG)]
    const far = Math.max(R.hx, R.hz) * 1.9
    for (let d = far; d > 0; d -= 8) {
      const x = R.cx + dir[0] * d
      const z = R.cz + dir[1] * d
      if (this.raw(x, z) > 0.6) return { x, z, dir, d }
    }
    return { x: R.cx, z: R.cz, dir, d: 0 }
  }

  layout() {
    const data = this.data
    for (const R of this.realms) if (R.river) this.buildRiver(R)
    // Settlement centres and harbours.
    for (const t of data.towns) {
      const R = this.byId[t.realm]
      const T = { ...t, realmRef: R, R: TOWN_RADIUS[t.kind] || 100 }
      T.paving = t.kind === 'city' ? 1 : t.kind === 'town' ? 0.75 : t.kind === 'monastery' ? 0.8 : 0.45
      if (t.bearing != null) {
        const C = this.coastAlong(R, t.bearing)
        T.dir = C.dir
        T.coast = [C.x, C.z]
        const inland = t.coast ? T.R * 0.95 : T.R * 0.8
        T.x = C.x - C.dir[0] * inland
        T.z = C.z - C.dir[1] * inland
        if (!t.coast) T.dock = this.dock(T, C)
      } else {
        ;[T.x, T.z] = this.toWorld(R, t.uv[0], t.uv[1])
      }
      T.padH = Math.max(this.raw(T.x, T.z), 2.6)
      if (t.kind === 'outpost' && t.coast) T.padH = Math.max(T.padH, 8)
      R.towns.push(T)
      this.towns.push(T)
      this.townById[t.id] = T
    }
    // Mast stages for sky-barges: each faces the town at the other end of its lane.
    const lanes = data.routes.filter((r) => r.kind === 'sky')
    for (const T of this.towns) {
      if (!T.mast) continue
      T.stages = []
      for (const lane of lanes) {
        if (lane.from !== T.id && lane.to !== T.id) continue
        const other = this.townById[lane.from === T.id ? lane.to : lane.from]
        let ang = Math.atan2(other.x - T.x, other.z - T.z)
        ang += (T.stages.length % 2 ? 1 : -1) * 0.35 * Math.ceil(T.stages.length / 2)
        const dir = [Math.sin(ang), Math.cos(ang)]
        const d = T.R * 0.62
        const st = { route: lane.id, x: T.x + dir[0] * d, z: T.z + dir[1] * d, dir, yaw: ang }
        st.h = T.padH + 0.45
        T.stages.push(st)
      }
    }
    for (const R of this.realms) this.buildRoads(R)
    for (const R of this.realms) if (R.river) this.riverBridges(R)
    // Lakes need final ground around them, so they are levelled last.
    for (const T of this.towns) {
      if (!T.lake) continue
      const L = { x: T.x + T.lake.at[0], z: T.z + T.lake.at[1], r: T.lake.radius, level: null }
      T.realmRef.lakes.push(L)
    }
    for (const R of this.realms)
      for (const L of R.lakes) {
        let lo = Infinity
        for (let i = 0; i < 32; i++) {
          const a = (i / 32) * Math.PI * 2
          lo = Math.min(lo, this.height(L.x + Math.cos(a) * L.r * 1.18, L.z + Math.sin(a) * L.r * 1.18))
        }
        L.level = Math.max(0.4, lo - 1.1)
      }
    // Places off the town map.
    this.places = {}
    for (const p of data.places) {
      const R = this.byId[p.realm]
      let x
      let z
      if (p.bearing != null) {
        const C = this.coastAlong(R, p.bearing)
        x = C.x - C.dir[0] * 26
        z = C.z - C.dir[1] * 26
      } else [x, z] = this.toWorld(R, p.uv[0], p.uv[1])
      this.places[p.id] = { ...p, x, z, y: this.height(x, z) }
    }
  }

  dock(T, C) {
    const dir = C.dir
    let back = 0
    while (back < 90 && this.raw(C.x - dir[0] * back, C.z - dir[1] * back) < 1.9) back += 3
    const perp = [-dir[1], dir[0]]
    // Long enough that both berths float a whole hull.
    let L = 50
    const deep = (x, z, d) => this.raw(x, z) < d
    while (L < 420) {
      const tip = deep(C.x + dir[0] * L, C.z + dir[1] * L, -7.5)
      let ok = tip
      for (const side of [1, -1]) {
        for (const k of [-19, 0, 19]) {
          const s = L + 14 - 21 + k
          ok =
            ok && deep(C.x + dir[0] * s + perp[0] * side * 7.4, C.z + dir[1] * s + perp[1] * side * 7.4, -4.6)
        }
      }
      if (ok) break
      L += 6
    }
    L += 14
    return {
      x0: C.x - dir[0] * back,
      z0: C.z - dir[1] * back,
      x1: C.x + dir[0] * L,
      z1: C.z + dir[1] * L,
      length: L + back,
      deck: 2.1,
      half: 2.6,
      dir,
      perp,
      yaw: Math.atan2(-dir[0], -dir[1]),
      // Two berths, one each side of the pier, a ship-length from its end.
      berth: (side) => ({
        x: C.x + dir[0] * (L - 21) + perp[0] * side * 7.4,
        z: C.z + dir[1] * (L - 21) + perp[1] * side * 7.4,
      }),
    }
  }

  cutShelves(nodes) {
    const grid = new Map()
    for (const { x, z } of nodes) {
      const dx = this.height(x + 1.5, z) - this.height(x - 1.5, z)
      const dz = this.height(x, z + 1.5) - this.height(x, z - 1.5)
      const strength = Math.hypot(dx, dz)
      if (strength < 3 * 0.83) continue
      const y = this.height(x, z)
      addToGrid(grid, x - 13, z - 13, x + 13, z + 13, { x, y, z, nx: dx / strength, nz: dz / strength })
    }
    this.shelves = grid
  }

  gradeRoads() {
    for (const R of this.realms) {
      const grid = new Map()
      for (const road of R.roads) {
        const { pts, from, to } = road
        const work = profile(road, this.townById[from], this.townById[to], (x, z) => this.raw(x, z))
        if (!work) continue
        // Flat roads already follow the earth. Keep the original river
        // and fen earthworks wherever there's no hill to climb.
        if (
          road.hs.every(
            (h, i) =>
              Math.abs(h - work.path[i]) < 14 &&
              (i === 0 ||
                Math.abs(h - road.hs[i - 1]) <=
                  0.42 * Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])),
          )
        )
          continue
        road.graded = true
        for (let i = 1; i < pts.length; i++) {
          const [x, z] = pts[i - 1],
            [u, v] = pts[i]
          const m = Math.max(work.widths[i - 1], work.widths[i])
          addToGrid(grid, Math.min(x, u) - m, Math.min(z, v) - m, Math.max(x, u) + m, Math.max(z, v) + m, {
            pts,
            work,
            i: i - 1,
          })
        }
      }
      for (const [k, entries] of grid) {
        const spans = new Map()
        for (const { pts, work, i } of entries) {
          if (!spans.has(pts)) spans.set(pts, { pts, ...work, segments: [] })
          spans.get(pts).segments.push(i)
        }
        grid.set(k, [...spans.values()])
      }
      R.earthworks = grid
    }
  }

  buildRoads(R) {
    const routes = this.data.realms.find((r) => r.id === R.id).roads || []
    for (const [a, b] of routes) {
      const A = this.townById[a]
      const B = this.townById[b]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const len = Math.hypot(dx, dz)
      const px = -dz / len
      const pz = dx / len
      const j1 = (hash(A.x | 0, B.z | 0, 3) - 0.5) * 0.16 * len
      const j2 = (hash(B.x | 0, A.z | 0, 5) - 0.5) * 0.16 * len
      const ctrl = [
        [A.x, A.z],
        [A.x + dx * 0.33 + px * j1, A.z + dz * 0.33 + pz * j1],
        [A.x + dx * 0.66 + px * j2, A.z + dz * 0.66 + pz * j2],
        [B.x, B.z],
      ]
      const pts = spline(ctrl, 12)
      const raw = pts.map(([x, z]) => this.raw(x, z))
      const fen = R.biome === 'fen'
      const bridge = raw.map((h) => !fen && h < 0.7)
      const hs = raw.map((_, i) => {
        let s = 0
        let n = 0
        for (let k = -7; k <= 7; k++) {
          const v = raw[clamp(i + k, 0, raw.length - 1)]
          s += Math.max(v, fen ? 1.3 : 1.4)
          n++
        }
        return Math.max(s / n, fen ? 1.3 : 1.4)
      })
      // Bridges span the gap at the height of their banks.
      for (let i = 0; i < pts.length; i++) {
        if (!bridge[i]) continue
        let j = i
        while (j < pts.length && bridge[j]) j++
        const i0 = Math.max(0, i - 1)
        const j0 = Math.min(pts.length - 1, j)
        const deck = Math.max(hs[i0], hs[j0], 2) + 0.4
        for (let k = i0; k <= j0; k++) {
          hs[k] = deck
          bridge[k] = true
        }
        this.bridges.push({
          realm: R.id,
          kind: 'span',
          pts: pts.slice(i0, j0 + 1),
          deck,
          length: (j0 - i0) * 12,
        })
        i = j
      }
      const road = { from: a, to: b, pts, hs, bridge, realm: R.id }
      R.roads.push(road)
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i]
        const [bx, bz] = pts[i + 1]
        const m = ROAD_HALF * 3
        addToGrid(
          R.roadGrid,
          Math.min(ax, bx) - m,
          Math.min(az, bz) - m,
          Math.max(ax, bx) + m,
          Math.max(az, bz) + m,
          { kind: 'road', road, i },
        )
      }
    }
  }

  buildRiver(R) {
    const pts = spline(
      R.river.uv.map((uv) => this.toWorld(R, uv[0], uv[1])),
      15,
    )
    // Water falls from source to sea: a level that never rises downstream and meets the sea at zero.
    const ground = pts.map(([x, z]) => this.raw(x, z))
    const level = []
    for (let i = 0; i < pts.length; i++) {
      let s = 0
      let n = 0
      for (let k = -8; k <= 8; k++) {
        s += ground[clamp(i + k, 0, pts.length - 1)]
        n++
      }
      let v = s / n - 4
      if (i > 0) v = Math.min(v, level[i - 1] - 0.05)
      level.push(Math.max(0, v))
    }
    const W = R.river.width
    const grid = new Map()
    const valley = new Map()
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i]
      const [bx, bz] = pts[i + 1]
      const m = W * 4
      addToGrid(grid, Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, i)
      addToGrid(
        valley,
        Math.min(ax, bx) - VALLEY,
        Math.min(az, bz) - VALLEY,
        Math.max(ax, bx) + VALLEY,
        Math.max(az, bz) + VALLEY,
        i,
      )
    }
    R.river = { ...R.river, pts, level, grid, width: W }
    R.valley = valley
  }

  riverBridges(R) {
    const rp = R.river.pts
    for (const road of R.roads) {
      for (let i = 0; i < road.pts.length - 1; i++) {
        const [ax, az] = road.pts[i]
        const [bx, bz] = road.pts[i + 1]
        for (let j = 0; j < rp.length - 1; j++) {
          const [cx, cz] = rp[j]
          const [dx, dz] = rp[j + 1]
          const den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx)
          if (Math.abs(den) < 1e-9) continue
          const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den
          const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den
          if (t < 0 || t > 1 || u < 0 || u > 1) continue
          const x = ax + (bx - ax) * t
          const z = az + (bz - az) * t
          const len = Math.hypot(bx - ax, bz - az)
          const dir = [(bx - ax) / len, (bz - az) / len]
          const span = R.river.width * 3.2
          const deck = Math.max(lerp(road.hs[i], road.hs[i + 1], t), R.river.level[j] + 2.2)
          this.bridges.push({
            realm: R.id,
            kind: 'river',
            roadFrom: road.from,
            pts: [
              [x - dir[0] * span * 0.5, z - dir[1] * span * 0.5],
              [x + dir[0] * span * 0.5, z + dir[1] * span * 0.5],
            ],
            deck,
            length: span,
          })
        }
      }
    }
  }

  // Water surface height at (x, z): the sea, a river or a lake.
  waterLevel(x, z) {
    return this.sample(x, z).water
  }

  realmAt(x, z) {
    this.raw(x, z)
    return this._edgeBest > -0.35 ? this._realm : null
  }
}
