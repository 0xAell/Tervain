// Coordinates are in metres. All sections and joint pivots use the same model space,
// with +Z facing forward. Only bind poses are cached. Each actor owns its own bones.
import * as THREE from 'three'

export const TAU = Math.PI * 2
export const mix = (a, b, t) => a + (b - a) * t
export const ease = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b)
export const damp = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt))
const palette = new Map()
function colour(hex) {
  if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex))
  return palette.get(hex)
}
export const tint = (hex, factor) => colour(hex).clone().multiplyScalar(factor).getHex()
export const dye = (a, b, amount) => colour(a).clone().lerp(colour(b), amount).getHex()

// One small, mipmapped grain map shared by every costume and hide. Weave, scuffs
// and fibres follow rest-space coordinates, so they stay put as the joints bend.
function grain() {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  let seed = 12345
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const weave = ((x ^ y) & 1) * 9 + ((x + y) % 4 === 0 ? 6 : 0)
      const v = Math.min(255, 190 + weave + (seed >>> 26) + 6 * Math.sin(((x + 3 * y) * TAU) / 32))
      const i = (y * size + x) * 4
      pixels[i] = pixels[i + 1] = pixels[i + 2] = v
      pixels[i + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.needsUpdate = true
  return texture
}

export const cloth = new THREE.MeshStandardMaterial({
  map: grain(),
  vertexColors: true,
  roughness: 0.94,
  flatShading: true,
  side: THREE.DoubleSide,
})
cloth.color.setScalar(1.12)

export class Pattern {
  constructor() {
    this.joints = []
    this.xyz = []
    this.rgb = []
    this.indices = []
    this.bones = []
    this.weights = []
  }

  joint(name, parent, x, y, z) {
    const id = this.joints.length
    this.joints.push({ name, parent, x, y, z })
    return id
  }

  // A point can be attached to a single bone, or [parent, child, child's share].
  point(j, hex, x, y, z) {
    const id = this.xyz.length / 3
    const col = colour(hex)
    this.xyz.push(x, y, z)
    this.rgb.push(col.r, col.g, col.b)
    if (Array.isArray(j)) {
      const w = Math.round(j[2] * 255)
      this.bones.push(j[0], j[1], 0, 0)
      this.weights.push(255 - w, w, 0, 0)
    } else {
      this.bones.push(j, 0, 0, 0)
      this.weights.push(255, 0, 0, 0)
    }
    return id
  }

  quad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d)
  }

  bridge(a, b, n, closed = true) {
    for (let k = 0; k < (closed ? n : n - 1); k++) {
      const l = (k + 1) % n
      this.quad(a + k, a + l, b + l, b + k)
    }
  }

  cap(start, n, flip) {
    for (let k = 1; k < n - 1; k++) {
      if (flip) this.indices.push(start, start + k + 1, start + k)
      else this.indices.push(start, start + k, start + k + 1)
    }
  }

  // Each row describes a cross section: [height, width radius, depth radius,
  // centre Z, centre X, optional dye, optional skin]. For an animal's spine
  // 'alongZ' swaps height/depth, so cross sections progress from rump to nose.
  loft(j, col, rows, n = 8, alongZ = false) {
    let prev
    for (const [h, rx, rz, z = 0, x = 0, c = col, skin = j] of rows) {
      const start = this.xyz.length / 3
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n
        const off = Math.cos(a) * rz
        this.point(
          typeof skin === 'function' ? skin(Math.sin(a)) : skin,
          c,
          x + Math.sin(a) * rx,
          alongZ ? z - off : h,
          alongZ ? h : z + off,
        )
      }
      if (prev == null) this.cap(start, n, true)
      else this.bridge(prev, start, n)
      prev = start
    }
    this.cap(prev, n, false)
  }

  // Short tapered sections for straps, bone, feather shafts and fur tufts.
  tube(j, col, a, b, r, tip = r, n = 6, end = col) {
    const axis = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).normalize()
    const u = Math.abs(axis.x) < 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)
    const v = new THREE.Vector3().crossVectors(u, axis).normalize()
    u.crossVectors(axis, v)
    const start = this.xyz.length / 3
    for (const p of [a, b]) {
      const rad = p === a ? r : tip
      for (let i = 0; i < n; i++) {
        const l = Math.sin((i * TAU) / n) * rad
        const h = Math.cos((i * TAU) / n) * rad
        this.point(
          j,
          p === a ? col : end,
          p[0] + u.x * l + v.x * h,
          p[1] + u.y * l + v.y * h,
          p[2] + u.z * l + v.z * h,
        )
      }
    }
    this.cap(start, n, true)
    this.bridge(start, start + n, n)
    this.cap(start + n, n, false)
  }

  bead(j, c, x, y, z, rx, ry = rx, rz = rx, n = 6) {
    this.loft(
      j,
      c,
      [
        [y - ry, rx * 0.35, rz * 0.35, z, x],
        [y, rx, rz, z, x],
        [y + ry, rx * 0.38, rz * 0.38, z, x],
      ],
      n,
    )
  }

  box(j, c, x, y, z, w, h, d) {
    const start = this.xyz.length / 3
    for (const t of [-1, 1]) {
      for (const [u, v] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        this.point(j, c, x + (w * u) / 2, y + (t * h) / 2, z + (d * v) / 2)
      }
    }
    this.cap(start, 4, true)
    this.bridge(start, start + 4, 4)
    this.cap(start + 4, 4, false)
  }

  // Transform a small assembly (brasswork, a pack, a sloping brim) as one part.
  place(origin, rotation, build) {
    const start = this.xyz.length
    build()
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation))
    const v = new THREE.Vector3()
    for (let i = start; i < this.xyz.length; i += 3) {
      v.fromArray(this.xyz, i).applyQuaternion(q)
      this.xyz[i] = v.x + origin[0]
      this.xyz[i + 1] = v.y + origin[1]
      this.xyz[i + 2] = v.z + origin[2]
    }
  }

  finish() {
    const geo = new THREE.BufferGeometry()
    const uv = []
    for (let i = 0; i < this.xyz.length; i += 3) {
      const x = this.xyz[i],
        y = this.xyz[i + 1],
        z = this.xyz[i + 2]
      uv.push((x + 0.71 * z) * 2.2, (y - 0.58 * z) * 2.2)
    }
    geo.setIndex(this.indices)
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    if (this.joints.length) {
      geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.bones, 4))
      geo.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(this.weights, 4, true))
    }
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return { geo, joints: this.joints }
  }
}

export class Actor {
  constructor(pattern, scale, radius) {
    this.root = new THREE.Group()
    this.inner = new THREE.Group()
    this.root.add(this.inner)
    const mesh = (this.body = new THREE.SkinnedMesh(pattern.geo, cloth))
    mesh.castShadow = mesh.receiveShadow = true
    // A conservative bound includes the largest pose. No per-frame vertex scan.
    mesh.boundingSphere = pattern.geo.boundingSphere.clone()
    mesh.boundingSphere.radius = radius
    const joints = (this.joints = {})
    const bones = []
    for (const { name, parent, x, y, z } of pattern.joints) {
      const bone = new THREE.Bone()
      bone.name = name
      const p = pattern.joints[parent]
      if (p) bone.position.set(x - p.x, y - p.y, z - p.z)
      else bone.position.set(x, y, z)
      const anchor = bones[parent] || mesh
      anchor.add(bone)
      bones.push(bone)
      joints[name] = bone
    }
    mesh.updateMatrixWorld(true)
    mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld)
    this.inner.add(mesh)
    this.inner.scale.setScalar(scale)
    this.root.addEventListener('removed', () => this.dispose())
  }

  dispose() {
    // The bind-pose geometry and material can still be rendering on other actors.
    this.body.skeleton.dispose()
  }
}
