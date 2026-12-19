// The ground: a quadtree of tiles, finest near the camera, coloured from the same samples the simulation uses.
import * as THREE from 'three'
import { crops, planting } from '../sim/holdings.js'
import { terrainMaterial } from './materials.js'
import { smoothstep, clamp, fbm } from '../sim/noise.js'

const N = 32
const ROOT = 4096
const MIN = 64
const SPLIT = 2.15
const SKIRT = 14

const col = (h) => new THREE.Color(h)
// Per biome: grass, lush, forest floor, rock, high rock, snow line, sand, road, paving.
const PAL = [
  {
    grass: col(0x5d7a2e),
    lush: col(0x7f9440),
    floor: col(0x3b4e22),
    rock: col(0x7b7262),
    high: col(0x8f877a),
    snow: 9999,
    sand: col(0xcbb68a),
    road: col(0x8a7254),
    pave: col(0x958a76),
  },
  {
    grass: col(0x56683e),
    lush: col(0x6c7a4c),
    floor: col(0x2f3d26),
    rock: col(0x66686a),
    high: col(0x7c8084),
    snow: 360,
    sand: col(0x8a8474),
    road: col(0x7a7366),
    pave: col(0x8a8a86),
  },
  {
    grass: col(0x4e4a40),
    lush: col(0x5e5840),
    floor: col(0x302a26),
    rock: col(0x3b3431),
    high: col(0x4a4140),
    snow: 9999,
    sand: col(0x4c4640),
    road: col(0x6a5a4c),
    pave: col(0x5e5650),
  },
  {
    grass: col(0x758a48),
    lush: col(0x8e9c58),
    floor: col(0x3e4c2a),
    rock: col(0x8c8476),
    high: col(0xa49c90),
    snow: 545,
    sand: col(0x9a907a),
    road: col(0x8e7c60),
    pave: col(0xa29a8e),
  },
  {
    grass: col(0xa89a5a),
    lush: col(0x7c8a3a),
    floor: col(0x5c6a2c),
    rock: col(0xb06a48),
    high: col(0xc08058),
    snow: 9999,
    sand: col(0xdcbc80),
    road: col(0xc2a274),
    pave: col(0xd6c09a),
  },
  {
    grass: col(0x4f6530),
    lush: col(0x6a7838),
    floor: col(0x33401f),
    rock: col(0x5a5a48),
    high: col(0x6a6a58),
    snow: 9999,
    sand: col(0x5a5236),
    road: col(0x6a5034),
    pave: col(0x7a6e58),
  },
  {
    grass: col(0x6a8a44),
    lush: col(0x82a050),
    floor: col(0x3e5a28),
    rock: col(0x8a8a80),
    high: col(0x9a9a90),
    snow: 9999,
    sand: col(0xc8b88e),
    road: col(0x8a7a5c),
    pave: col(0x9c968a),
  },
]
const SEABED = col(0x8a8064)
const DEEP = col(0x3a4a48)
const SNOW = col(0xeef1f4)
const DUNE = col(0xe4c890)
const SALT = col(0xeee8da)
const ASH = col(0x2a2624)
const tmp = new THREE.Color()
const soil = crops.map((c) => c && col(c.soil))
const bankGreen = col(0x3a7349)
const grassShadow = col(0x385b35)
const heath = col(0x945a68)
const samphire = col(0x647f71)
const rust = col(0x823f27)
const mica = col(0xbe8857)
const tarn = col(0x2a5c51)

export function groundColour(t, s, x, z, slope, out, plot = {}) {
  const P = PAL[s.biome] || PAL[6]
  const h = s.h
  plot.cover = 0
  if (h < s.water - 0.2 || (h < 0.4 && s.water <= 0)) {
    out.copy(SEABED).lerp(DEEP, smoothstep(-1, -26, h - s.water))
    if (s.river || s.water > 0) out.lerp(P.floor, 0.35)
    return out
  }
  const n = fbm(x / 60, z / 60, 2, 9)
  // Beaches and banks.
  const shore = smoothstep(2.4, 0.6, h - Math.max(s.water, 0))
  out.copy(P.grass).lerp(P.lush, clamp(0.5 + n * 1.6, 0, 1))
  if (!s.town && s.realm) {
    const wash = fbm(x / 166, z / 166, 2, 147)
    const bloom = smoothstep(0.01, 0.46, wash + n * 0.38)
    if (s.biome === 0) {
      out.lerp(wash < -0.09 ? bankGreen : grassShadow, clamp(0.27 - wash, 0, 0.62))
      const crop = planting(s, x, z, slope, plot)
      if (crop) out.lerp(soil[crop], plot.cover * (0.84 + n * 0.24))
    } else if (s.biome === 1) out.lerp(samphire, bloom * 0.87)
    else if (s.biome === 2) out.lerp(rust, bloom * 0.72)
    else if (s.biome === 3) out.lerp(heath, bloom * 0.68)
    else if (s.biome === 5) out.lerp(tarn, bloom * 0.85)
  }
  if (s.biome === 4) {
    // Sunmere: sand everywhere but the oases and riverbanks.
    out.copy(P.sand).lerp(DUNE, clamp(0.5 + n * 2, 0, 1))
    out.lerp(mica, smoothstep(0.02, 0.55, fbm(x / 135, z / 135, 2, 43)) * 0.67)
    const R = s.realm
    if (R?.saltflat) {
      const d = Math.hypot(x - R.saltflat.x, z - R.saltflat.z)
      out.lerp(SALT, smoothstep(R.saltflat.radius, R.saltflat.radius * 0.72, d) * smoothstep(6, 3.5, h))
    }
    if (h > 40) out.lerp(P.rock, smoothstep(40, 70, h) * 0.85)
  }
  if (s.biome === 2) out.lerp(ASH, smoothstep(80, 260, h) * 0.6)
  out.lerp(P.floor, s.forest * 0.75)
  out.lerp(P.sand, shore * (s.biome === 5 ? 0.5 : 0.85))
  // Rock on steep ground and high up.
  const rocky = smoothstep(0.55, 1.05, slope) + smoothstep(P.snow - 160, P.snow - 20, h) * 0.6
  if (rocky > 0) out.lerp(tmp.copy(P.rock).lerp(P.high, clamp(0.5 + n * 2, 0, 1)), clamp(rocky, 0, 1))
  if (h > P.snow) out.lerp(SNOW, smoothstep(P.snow, P.snow + 50, h) * smoothstep(1.3, 0.7, slope))
  if (s.biome === 1 && h > P.snow - 60)
    out.lerp(SNOW, smoothstep(P.snow - 60, P.snow + 40, h) * 0.5 * smoothstep(1.4, 0.8, slope))
  out.lerp(tmp.copy(P.road).lerp(P.grass, 0.25), s.yard * 0.55 * (0.7 + n))
  out.lerp(P.pave, s.pave * 0.85)
  out.lerp(P.road, s.road * 0.95)
  return out
}

class Tile {
  constructor(level, i, j, size) {
    this.level = level
    this.i = i
    this.j = j
    this.size = size
    this.key = level + ':' + i + ':' + j
    this.mesh = null
    this.used = 0
  }
}

export class Land {
  constructor(world, scene) {
    this.world = world
    this.terrain = world.terrain
    this.scene = scene
    this.material = terrainMaterial()
    this.group = new THREE.Group()
    scene.add(this.group)
    const [x0, z0, x1, z1] = world.data.bounds
    this.x0 = x0
    this.z0 = z0
    this.ni = Math.ceil((x1 - x0) / ROOT)
    this.nj = Math.ceil((z1 - z0) / ROOT)
    this.cache = new Map()
    this.frame = 0
    this.index = new Uint32Array(this.makeIndex())
    this.heights = new Float32Array((N + 3) ** 2)
    this.samples = Array.from({ length: (N + 1) ** 2 }, () => ({ h: 0 }))
  }

  makeIndex() {
    const idx = []
    const V = N + 1
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * V + i
        idx.push(a, a + V, a + 1, a + 1, a + V, a + V + 1)
      }
    // Skirts: a ring of vertices dropped below each edge.
    const base = V * V
    const edge = []
    for (let i = 0; i < N; i++) edge.push(i)
    for (let j = 0; j < N; j++) edge.push(j * V + N)
    for (let i = N; i > 0; i--) edge.push(N * V + i)
    for (let j = N; j > 0; j--) edge.push(j * V)
    for (let k = 0; k < edge.length; k++) {
      const a = edge[k]
      const b = edge[(k + 1) % edge.length]
      const sa = base + k
      const sb = base + ((k + 1) % edge.length)
      idx.push(a, sa, b, b, sa, sb)
    }
    this.edge = edge
    return idx
  }

  build(tile) {
    const V = N + 1
    const ox = this.x0 + tile.i * tile.size
    const oz = this.z0 + tile.j * tile.size
    const step = tile.size / N
    const cx = ox + tile.size / 2
    const cz = oz + tile.size / 2
    const nv = V * V + this.edge.length
    const pos = new Float32Array(nv * 3)
    const colr = new Float32Array(nv * 3)
    const flags = new Float32Array(nv)
    const crop = new Float32Array(nv)
    const glow = new Float32Array(nv)
    const hs = this.heights
    const T = this.terrain
    // Heights with a one-sample border for slopes and normals.
    for (let j = -1; j <= V; j++)
      for (let i = -1; i <= V; i++) {
        const dest = i >= 0 && i < V && j >= 0 && j < V ? this.samples[j * V + i] : undefined
        hs[(j + 1) * (V + 2) + (i + 1)] = T.sample(ox + i * step, oz + j * step, dest).h
      }
    const H = (i, j) => hs[(j + 1) * (V + 2) + (i + 1)]
    const c = new THREE.Color(),
      plot = {}
    const nor = new Float32Array(nv * 3)
    let minY = Infinity
    let maxY = -Infinity
    for (let j = 0; j < V; j++)
      for (let i = 0; i < V; i++) {
        const x = ox + i * step
        const z = oz + j * step
        const k = j * V + i
        const s = this.samples[k]
        const dx = (H(i + 1, j) - H(i - 1, j)) / (2 * step)
        const dz = (H(i, j + 1) - H(i, j - 1)) / (2 * step)
        const slope = Math.hypot(dx, dz)
        groundColour(tile, s, x, z, slope, c, plot)
        pos[k * 3] = x - cx
        pos[k * 3 + 1] = s.h
        pos[k * 3 + 2] = z - cz
        const l = Math.hypot(dx, 1, dz)
        nor[k * 3] = -dx / l
        nor[k * 3 + 1] = 1 / l
        nor[k * 3 + 2] = -dz / l
        colr[k * 3] = c.r
        colr[k * 3 + 1] = c.g
        colr[k * 3 + 2] = c.b
        flags[k] = Math.max(s.yard * 0.58, s.road * 0.92, s.pave || 0)
        crop[k] = plot.cover
        glow[k] = s.glow
        minY = Math.min(minY, s.h)
        maxY = Math.max(maxY, s.h)
      }
    const drop = SKIRT * (1 + tile.size / 512)
    for (let k = 0; k < this.edge.length; k++) {
      const a = this.edge[k]
      const d = V * V + k
      pos[d * 3] = pos[a * 3]
      pos[d * 3 + 1] = pos[a * 3 + 1] - drop
      pos[d * 3 + 2] = pos[a * 3 + 2]
      for (let q = 0; q < 3; q++) {
        colr[d * 3 + q] = colr[a * 3 + q]
        nor[d * 3 + q] = nor[a * 3 + q]
      }
      flags[d] = flags[a]
      crop[d] = crop[a]
      glow[d] = glow[a]
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('color', new THREE.BufferAttribute(colr, 3))
    g.setAttribute('aRoad', new THREE.BufferAttribute(flags, 1))
    g.setAttribute('aCrop', new THREE.BufferAttribute(crop, 1))
    g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1))
    g.setIndex(new THREE.BufferAttribute(this.index, 1))
    g.boundingBox = new THREE.Box3(
      new THREE.Vector3(-tile.size / 2, minY - drop, -tile.size / 2),
      new THREE.Vector3(tile.size / 2, maxY, tile.size / 2),
    )
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere())
    const m = new THREE.Mesh(g, this.material)
    m.position.set(cx, 0, cz)
    m.receiveShadow = true
    m.matrixAutoUpdate = false
    m.updateMatrix()
    tile.mesh = m
    tile.minY = minY
    tile.maxY = maxY
  }

  tile(level, i, j) {
    const key = level + ':' + i + ':' + j
    let t = this.cache.get(key)
    if (!t) {
      t = new Tile(level, i, j, ROOT / 2 ** level)
      this.cache.set(key, t)
    }
    return t
  }

  // The leaves wanted for a camera position.
  wanted(cam) {
    const out = []
    const visit = (level, i, j) => {
      const size = ROOT / 2 ** level
      const x0 = this.x0 + i * size
      const z0 = this.z0 + j * size
      const dx = Math.max(x0 - cam.x, 0, cam.x - (x0 + size))
      const dz = Math.max(z0 - cam.z, 0, cam.z - (z0 + size))
      const dy = Math.max(0, cam.y - 300)
      const d = Math.hypot(dx, dz, dy * 0.6)
      if (size > MIN && d < size * SPLIT) {
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          visit(level + 1, i * 2 + a, j * 2 + b)
      } else out.push([level, i, j, d])
    }
    for (let i = 0; i < this.ni; i++) for (let j = 0; j < this.nj; j++) visit(0, i, j)
    return out
  }

  // Build within a time budget, nearest first, and show for each wanted leaf the best tile that is ready.
  update(cam, budgetMs = 6) {
    this.frame++
    const want = this.wanted(cam).sort((a, b) => a[3] - b[3])
    const t0 = performance.now()
    for (const [l, i, j] of want) {
      const t = this.tile(l, i, j)
      // A fall-back parent can cover a child while its siblings load.
      // The child is still needed, even before it is first shown.
      t.used = this.frame
      if (!t.mesh && performance.now() - t0 < budgetMs) this.build(t)
    }
    const show = new Set()
    for (const [l, i, j] of want) {
      const t = this.tile(l, i, j)
      if (t.mesh) {
        show.add(t)
        continue
      }
      // An ancestor that is ready, or else the ready children.
      let found = null
      for (let L = l - 1, a = i >> 1, b = j >> 1; L >= 0; L--, a >>= 1, b >>= 1) {
        const p = this.cache.get(L + ':' + a + ':' + b)
        if (p?.mesh) {
          found = p
          break
        }
      }
      if (found) show.add(found)
      else this.readyBelow(l, i, j, show, 3)
    }
    // Drop tiles whose ancestor is also shown.
    for (const t of [...show]) {
      for (let L = t.level - 1, a = t.i >> 1, b = t.j >> 1; L >= 0; L--, a >>= 1, b >>= 1) {
        const p = this.cache.get(L + ':' + a + ':' + b)
        if (p && show.has(p)) {
          show.delete(t)
          break
        }
      }
    }
    for (const t of this.cache.values()) {
      const on = show.has(t)
      if (on) t.used = this.frame
      if (t.mesh) {
        if (on && !t.mesh.parent) this.group.add(t.mesh)
        else if (!on && t.mesh.parent) this.group.remove(t.mesh)
      }
    }
    // Keep a warm fringe while bounding memory after several rapid crossings.
    // Leave both requested and temporary fallback meshes alone.
    if (this.cache.size > 900) {
      const old = [...this.cache.values()].filter((t) => t.used !== this.frame).sort((a, b) => a.used - b.used)
      for (const t of old) {
        if (this.cache.size <= 720 && this.frame - t.used <= 600) break
        t.mesh?.geometry.dispose()
        this.cache.delete(t.key)
      }
    }
    return want.length
  }

  readyBelow(l, i, j, show, depth) {
    if (depth <= 0) return
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const c = this.cache.get(l + 1 + ':' + (i * 2 + a) + ':' + (j * 2 + b))
      if (c?.mesh) show.add(c)
      else this.readyBelow(l + 1, i * 2 + a, j * 2 + b, show, depth - 1)
    }
  }

  // Build everything wanted now, for the first frame after loading or a teleport.
  settle(cam) {
    for (let k = 0; k < 50; k++) {
      const want = this.wanted(cam)
      let missing = 0
      for (const [l, i, j] of want) if (!this.tile(l, i, j).mesh) missing++
      if (!missing) break
      this.update(cam, 400)
    }
    this.update(cam, 0)
  }
}
