// Trees, bushes, rocks and grass around the camera, instanced and cached per cell.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SPECIES, woodland } from './woodland.js'
import { swaying } from './materials.js'
import { hash, smoothstep } from '../sim/noise.js'

const CELL = 128
const GCELL = 12

function paint(g, color, jitter = 0, seed = 1) {
  const n = g.attributes.position.count
  const c = new Float32Array(n * 3)
  const base = new THREE.Color(color)
  const p = g.attributes.position
  for (let i = 0; i < n; i++) {
    const k =
      1 +
      (hash(Math.round(p.getX(i) * 10), Math.round(p.getZ(i) * 10), seed + Math.round(p.getY(i) * 10)) - 0.5) *
        jitter
    c[i * 3] = base.r * k
    c[i * 3 + 1] = base.g * k
    c[i * 3 + 2] = base.b * k
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return g
}

function lumpy(g, amount, seed) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const k = 1 + (hash(Math.round(x * 7), Math.round(y * 7) + Math.round(z * 7) * 31, seed) - 0.5) * amount
    p.setXYZ(i, x * k, y * (1 + (k - 1) * 0.6), z * k)
  }
  g.computeVertexNormals()
  return g
}

const cyl = (r0, r1, h, s = 6) => new THREE.CylinderGeometry(r0, r1, h, s, 1).translate(0, h / 2, 0)
const nonIndexed = (g) => (g.index ? g.toNonIndexed() : g)
const merge = (parts) =>
  mergeGeometries(
    parts.map((p) => {
      const g = nonIndexed(p)
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k)
      return g
    }),
  )

// Each kind: a few parts with colours. Heights are in metres at scale 1.
const KINDS = {
  ...Object.fromEntries(SPECIES.map((kind) => [kind, (near) => woodland(kind, near)])),
  reeds: () => {
    const parts = []
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4
      const r = 0.2 + (k % 3) * 0.25
      parts.push(
        paint(
          cyl(0.03, 0.05, 2 + (k % 4) * 0.4, 3)
            .rotateZ(((k % 3) - 1) * 0.12)
            .translate(Math.cos(a) * r, 0, Math.sin(a) * r),
          k % 2 ? 0x8a8a4a : 0x6a7a3a,
          0.3,
          30 + k,
        ),
      )
    }
    return merge(parts)
  },
  rock: () =>
    paint(
      lumpy(new THREE.DodecahedronGeometry(1.2, 1), 0.5, 40).scale(1.3, 0.75, 1).translate(0, 0.35, 0),
      0x87807a,
      0.3,
      40,
    ),
  boulder: () =>
    paint(
      lumpy(new THREE.DodecahedronGeometry(2.4, 1), 0.45, 41).scale(1.2, 0.8, 1).translate(0, 0.8, 0),
      0x7b746c,
      0.3,
      41,
    ),
}

// Per biome: forest kinds, open-country kinds, rock tint, and grass.
const BIOME = [
  {
    forest: [
      ['oak', 5],
      ['birch', 2],
      ['bush', 2],
    ],
    open: [
      ['oak', 1],
      ['bush', 3],
      ['rock', 1],
    ],
    rocks: 0x8a8274,
    grass: [0x5e7e2c, 0x86983e],
    flowers: [0xe8d8a0, 0xc07ab8, 0xf0f0f0],
  },
  {
    forest: [
      ['spruce', 6],
      ['birch', 2],
      ['boulder', 1],
    ],
    open: [
      ['spruce', 1],
      ['juniper', 2],
      ['rock', 3],
      ['boulder', 1],
    ],
    rocks: 0x6e7072,
    grass: [0x5a6a3a, 0x75824c],
    flowers: [0xd8dce8, 0x8aa0d0],
  },
  {
    forest: [
      ['charred', 4],
      ['scrub', 2],
      ['rock', 2],
    ],
    open: [
      ['scrub', 1],
      ['rock', 3],
      ['boulder', 1],
    ],
    rocks: 0x3a3432,
    grass: [0x6a6638, 0x7a7240],
    flowers: [0xe07030],
  },
  {
    forest: [
      ['pine', 5],
      ['juniper', 3],
      ['rock', 1],
    ],
    open: [
      ['juniper', 2],
      ['rock', 3],
      ['boulder', 1],
    ],
    rocks: 0x938a7c,
    grass: [0x7a8c48, 0x9aa25a],
    flowers: [0xf0e070, 0xd0a0e0, 0xffffff],
  },
  {
    forest: [
      ['palm', 6],
      ['acacia', 2],
      ['scrub', 2],
    ],
    open: [
      ['scrub', 3],
      ['acacia', 1],
      ['rock', 2],
    ],
    rocks: 0xb87250,
    grass: [0x9a8c4a, 0xa89a58],
    flowers: [],
  },
  {
    forest: [
      ['willow', 4],
      ['cypress', 3],
      ['reeds', 4],
    ],
    open: [
      ['reeds', 5],
      ['bush', 1],
      ['cypress', 1],
    ],
    rocks: 0x5a5a48,
    grass: [0x4f6830, 0x6c7a38],
    flowers: [0xd8e070, 0xa0d0f0],
  },
  {
    forest: [
      ['oak', 2],
      ['bush', 2],
    ],
    open: [
      ['rock', 3],
      ['bush', 1],
    ],
    rocks: 0x8a8a80,
    grass: [0x6a8a44, 0x86a050],
    flowers: [0xf0f0f0],
  },
]
const CAP = {
  oak: 6000,
  birch: 3000,
  spruce: 7000,
  pine: 5000,
  charred: 2500,
  acacia: 2000,
  palm: 2500,
  willow: 3500,
  cypress: 3000,
  bush: 6000,
  juniper: 4000,
  scrub: 4000,
  reeds: 6000,
  rock: 6000,
  boulder: 2500,
}

function pick(list, r) {
  let total = 0
  for (const [, w] of list) total += w
  let x = r * total
  for (const [k, w] of list) if ((x -= w) <= 0) return k
  return list[0][0]
}

export class Flora {
  constructor(world, scene, quality) {
    this.world = world
    this.hall = world.places.moot_stone
    this.T = world.terrain
    this.scene = scene
    this.cells = new Map()
    this.gcells = new Map()
    this.center = null
    this.gcenter = null
    this.mat = swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 1)
    this.rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
    this.meshes = {}
    for (const [k, make] of Object.entries(KINDS)) {
      const g = make(true)
      const rocky = k === 'rock' || k === 'boulder'
      const near = new THREE.InstancedMesh(g, rocky ? this.rockMat : this.mat, Math.round(CAP[k] * 0.35))
      const far = new THREE.InstancedMesh(
        SPECIES.includes(k) ? make(false) : g,
        rocky ? this.rockMat : this.mat,
        CAP[k],
      )
      for (const im of [near, far]) {
        im.count = 0
        im.frustumCulled = false
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        im.setColorAt(0, new THREE.Color())
        im.receiveShadow = true
        scene.add(im)
      }
      near.castShadow = true
      this.meshes[k] = { near, far }
    }
    this.grass = this.makeGrass()
    this.setQuality(quality)
  }

  setQuality(Q) {
    this.radius = Q.flora
    this.grassOn = !!Q.grass
    this.grass.visible = this.grassOn
    this.center = null
    this.gcenter = null
  }

  makeGrass() {
    const parts = []
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI
      const h = 0.3 + (k % 3) * 0.12
      const blade = new THREE.PlaneGeometry(0.07, h, 1, 2).translate(0, h / 2, 0)
      const p = blade.attributes.position
      for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.9) p.setX(i, 0)
      blade.rotateY(a).translate(Math.cos(a * 3) * 0.14, 0, Math.sin(a * 3) * 0.14)
      parts.push(paint(blade, 0xffffff, 0))
      // The back of the blade, wound the other way, so both sides face the light.
      const back = blade.clone()
      const idx = back.index.array
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]
      parts.push(paint(back, 0xffffff, 0))
    }
    const g = merge(parts)
    // Darker at the root.
    const c = g.attributes.color
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const k = 0.62 + Math.min(1, p.getY(i) / 0.5) * 0.45
      c.setXYZ(i, k, k, k)
    }
    g.computeVertexNormals()
    const n = g.attributes.normal
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
    const m = swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 1, true)
    const im = new THREE.InstancedMesh(g, m, 9000)
    im.count = 0
    im.frustumCulled = false
    im.setColorAt(0, new THREE.Color())
    im.receiveShadow = true
    this.scene.add(im)
    return im
  }

  cell(ci, cj) {
    const key = ci * 100000 + cj
    let c = this.cells.get(key)
    if (c) return c
    c = []
    const T = this.T
    const x0 = ci * CELL
    const z0 = cj * CELL
    const tries = 150
    for (let k = 0; k < tries; k++) {
      const x = x0 + hash(ci, cj, k * 3 + 1) * CELL
      const z = z0 + hash(ci, cj, k * 3 + 2) * CELL
      if (Math.abs(this.hall.x - x) < 21 && Math.hypot(this.hall.x - x, this.hall.z - z) < 21) continue
      const s = T.sample(x, z)
      if (!s.realm || s.h < s.water + 0.4 || s.h < 0.5 || s.road > 0.02 || s.glow > 0.05) continue
      if (s.town && s.pave > 0.15) continue
      const r = hash(ci, cj, k * 3 + 3)
      const B = BIOME[s.biome] || BIOME[6]
      let kind = null
      if (r < s.forest * 0.85) kind = pick(B.forest, hash(ci, cj, k + 900))
      else if (r > 0.955) kind = pick(B.open, hash(ci, cj, k + 1900))
      if (!kind) continue
      if (s.town && kind !== 'bush' && kind !== 'rock' && kind !== 'reeds') continue
      if ((kind === 'reeds' || kind === 'willow') && s.biome === 5 && s.h > 4.2 && r > 0.5) kind = 'bush'
      const sl = T.slope(x, z)
      if (sl > 0.9 && kind !== 'rock' && kind !== 'boulder') continue
      if (this.blocked(x, z)) continue
      const sc = 0.7 + hash(ci, cj, k + 77) * 0.65
      const tint = 0.82 + hash(ci, cj, k + 55) * 0.3
      c.push({ kind, x, y: s.h - 0.15, z, rot: hash(ci, cj, k + 33) * 6.283, sc, tint, rock: B.rocks })
    }
    this.cells.set(key, c)
    if (this.cells.size > 4000) this.cells.delete(this.cells.keys().next().value)
    return c
  }

  // Keep vegetation off piers, walls and the footprint of buildings.
  blocked(x, z) {
    const cs = this.world.collidersNear(x, z)
    if (cs)
      for (const c of cs) if (Math.hypot(c.x - x, c.z - z) < (c.r || Math.max(c.hw, c.hd)) + 2) return true
    return !!this.world.surfaceAt(x, z)
  }

  gcell(ci, cj) {
    const key = ci * 100000 + cj
    let c = this.gcells.get(key)
    if (c) return c
    c = []
    const T = this.T
    for (let k = 0; k < 34; k++) {
      const x = ci * GCELL + hash(ci, cj, k * 2 + 501) * GCELL
      const z = cj * GCELL + hash(ci, cj, k * 2 + 502) * GCELL
      if (Math.abs(this.hall.x - x) < 21 && Math.hypot(this.hall.x - x, this.hall.z - z) < 21) continue
      const s = T.sample(x, z)
      if (!s.realm || s.h < s.water + 0.25 || s.road > 0.3 || s.pave > 0.4 || s.glow > 0) continue
      if (s.biome !== 5 && s.h - Math.max(0, s.water) < 2.2) continue
      const B = BIOME[s.biome] || BIOME[6]
      const dens =
        s.biome === 4 ? (s.forest > 0.1 ? 0.8 : 0.05) : s.biome === 2 ? 0.25 : s.biome === 1 ? 0.55 : 0.92
      if (hash(ci, cj, k + 700) > dens) continue
      if (s.h > 330 && s.biome === 1) continue
      const sl = T.slope(x, z)
      if (sl > 0.8) continue
      const flower = B.flowers.length && hash(ci, cj, k + 800) < 0.06
      const col = new THREE.Color(
        flower
          ? B.flowers[Math.floor(hash(ci, cj, k + 801) * B.flowers.length)]
          : B.grass[hash(ci, cj, k + 802) < 0.5 ? 0 : 1],
      )
      if (!flower) col.multiplyScalar(0.85 + hash(ci, cj, k + 803) * 0.3)
      c.push({
        x,
        y: s.h,
        z,
        rot: hash(ci, cj, k + 804) * 6.28,
        sc: (flower ? 0.8 : 0.75 + hash(ci, cj, k + 805) * 0.7) * (s.biome === 5 ? 1.4 : 1),
        col,
      })
    }
    this.gcells.set(key, c)
    if (this.gcells.size > 6000) this.gcells.delete(this.gcells.keys().next().value)
    return c
  }

  update(focus, force = false) {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    const s = new THREE.Vector3()
    const col = new THREE.Color()
    const up = new THREE.Vector3(0, 1, 0)
    if (force || !this.center || Math.hypot(focus.x - this.center.x, focus.z - this.center.z) > 40) {
      this.center = { x: focus.x, z: focus.z }
      const counts = {}
      for (const k in this.meshes) counts[k] = { near: 0, far: 0 }
      const R = this.radius
      const c0 = Math.floor((focus.x - R) / CELL)
      const c1 = Math.floor((focus.x + R) / CELL)
      const d0 = Math.floor((focus.z - R) / CELL)
      const d1 = Math.floor((focus.z + R) / CELL)
      for (let ci = c0; ci <= c1; ci++)
        for (let cj = d0; cj <= d1; cj++) {
          const cx = (ci + 0.5) * CELL - focus.x
          const cz = (cj + 0.5) * CELL - focus.z
          if (Math.hypot(cx, cz) > R + CELL) continue
          for (const t of this.cell(ci, cj)) {
            const d = Math.hypot(t.x - focus.x, t.z - focus.z)
            if (d > R) continue
            const set = d < 150 ? 'near' : 'far'
            const M = this.meshes[t.kind][set]
            const n = counts[t.kind][set]
            if (n >= M.instanceMatrix.count) continue
            q.setFromAxisAngle(up, t.rot)
            s.setScalar(t.sc)
            m.compose(v.set(t.x, t.y, t.z), q, s)
            M.setMatrixAt(n, m)
            if (t.kind === 'rock' || t.kind === 'boulder') col.set(t.rock).multiplyScalar(t.tint * 1.1)
            else col.setRGB(t.tint, t.tint, t.tint * 0.95)
            M.setColorAt(n, col)
            counts[t.kind][set] = n + 1
          }
        }
      for (const k in this.meshes)
        for (const set of ['near', 'far']) {
          const M = this.meshes[k][set]
          M.count = counts[k][set]
          M.instanceMatrix.needsUpdate = true
          if (M.instanceColor) M.instanceColor.needsUpdate = true
        }
    }
    if (
      this.grassOn &&
      (force || !this.gcenter || Math.hypot(focus.x - this.gcenter.x, focus.z - this.gcenter.z) > 5)
    ) {
      this.gcenter = { x: focus.x, z: focus.z }
      const R = 46
      let n = 0
      const G = this.grass
      const max = G.instanceMatrix.count
      for (let ci = Math.floor((focus.x - R) / GCELL); ci <= Math.floor((focus.x + R) / GCELL); ci++)
        for (let cj = Math.floor((focus.z - R) / GCELL); cj <= Math.floor((focus.z + R) / GCELL); cj++)
          for (const t of this.gcell(ci, cj)) {
            if (n >= max) break
            const d = Math.hypot(t.x - focus.x, t.z - focus.z)
            if (d > R) continue
            q.setFromAxisAngle(up, t.rot)
            s.set(t.sc * 1.6, t.sc, t.sc * 1.6)
            m.compose(v.set(t.x, t.y - 0.04, t.z), q, s)
            G.setMatrixAt(n, m)
            G.setColorAt(n, t.col)
            n++
          }
      G.count = n
      G.instanceMatrix.needsUpdate = true
      if (G.instanceColor) G.instanceColor.needsUpdate = true
    }
    return smoothstep
  }
}
