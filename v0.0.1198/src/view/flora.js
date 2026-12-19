// Trees, bushes, rocks and grass around the camera, instanced and cached per cell.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SPECIES, woodland } from './woodland.js'
import { swaying } from './materials.js'
import { Meadow } from './meadow.js'
import { hash } from '../sim/noise.js'
import { BIOME, CELL } from '../sim/landscape.js'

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
  orchard: (near) => woodland('oak', near, [0x403421, 0x765022, 0xc4772d, 0xf9b84c], 2),
  hedge: (near) => {
    const clods = []
    const count = near ? 4 : 2
    for (let i = 0; i < count; i++) {
      const mound = new THREE.IcosahedronGeometry(1, near && i < 2 ? 1 : 0)
      const cut = i < 2
      lumpy(mound, 0.51, 216 + i)
        .scale(cut ? 1.31 : 0.72, cut ? 0.89 : 0.57, cut ? 0.94 : 0.68)
        .translate((i % 2 ? 1 : -1) * (cut ? 0.81 : 0.37), cut ? 0.49 : 0.96, cut ? 0 : i % 2 ? 0.3 : -0.27)
      clods.push(paint(mound, [0x65792d, 0x556d24, 0x70882d, 0x8a9235][i], 0.4, 117 + i))
    }
    return merge(clods)
  },
  sheaf: (near) => {
    const hay = [
      paint(cyl(0.45, 1.02, 1.54, 9), 0xc28836, 0.32, 88),
      paint(cyl(0.18, 0.5, 0.59, 8).translate(0, 1.45, 0), 0xf1b245, 0.28, 89),
      paint(cyl(0.63, 0.67, 0.13, 9).translate(0, 1.1, 0), 0x875128, 0.23),
    ]
    if (near)
      for (let k = 0; k < 9; k++) {
        hay.push(
          paint(
            cyl(0.077, 0.263, 1.9 + hash(k, 11, 20) * 0.24, 5)
              .rotateZ(0.329)
              .translate(0.78, -0.05, 0)
              .rotateY((k * 2 * Math.PI) / 9),
            k % 2 ? 0xd29231 : 0xefad44,
            0.22,
            30 + k,
          ),
        )
      }
    return merge(hay)
  },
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
  rock: (near) =>
    paint(
      lumpy(new THREE.DodecahedronGeometry(1.2, near ? 1 : 0), 0.5, 40)
        .scale(1.3, 0.75, 1)
        .translate(0, 0.35, 0),
      0x87807a,
      0.3,
      40,
    ),
  boulder: (near) =>
    paint(
      lumpy(new THREE.DodecahedronGeometry(2.4, near ? 1 : 0), 0.45, 41)
        .scale(1.2, 0.8, 1)
        .translate(0, 0.8, 0),
      0x7b746c,
      0.3,
      41,
    ),
}

const CAP = {
  orchard: 900,
  hedge: 4500,
  sheaf: 1800,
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

export class Flora {
  constructor(world, scene, quality) {
    this.world = world
    this.country = world.landscape
    this.scene = scene
    this.center = null
    this.mat = swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 1)
    this.rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
    this.meshes = {}
    for (const [k, make] of Object.entries(KINDS)) {
      const g = make(true)
      const rocky = k === 'rock' || k === 'boulder'
      const near = new THREE.InstancedMesh(g, rocky ? this.rockMat : this.mat, Math.round(CAP[k] * 0.35))
      const far = new THREE.InstancedMesh(
        k === 'reeds' ? g : make(false),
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
    this.meadow = new Meadow(world, scene, BIOME, (x, z) => this.country.blocked(x, z))
    this.setQuality(quality)
  }

  setQuality(Q) {
    this.radius = Q.flora
    this.meadow.setQuality(Q)
    this.center = null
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
          for (const t of this.country.cell(ci, cj).plants) {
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
          if (!M.count) continue
          for (const attribute of [M.instanceColor, M.instanceMatrix]) {
            attribute.clearUpdateRanges()
            attribute.addUpdateRange(0, M.count * attribute.itemSize)
            attribute.needsUpdate = true
          }
        }
    }
    this.meadow.update(focus, force)
  }
}
