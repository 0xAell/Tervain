// A small geometry kit: add coloured primitives with a transform, then merge into one mesh per material.
import { project, isCraft } from './crafts.js'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const m4 = new THREE.Matrix4()
const q = new THREE.Quaternion()
const e = new THREE.Euler()
const v = new THREE.Vector3()
const s = new THREE.Vector3()

export class Kit {
  constructor() {
    this.parts = {}
  }

  // Add geometry g (consumed) in colour c to bucket, placed by a matrix or [x, y, z, yaw, sx, sy, sz, pitch, roll].
  add(bucket, g, c, place) {
    let geo = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(geo.attributes))
      if (k !== 'position' && k !== 'normal' && !(k === 'color' && c == null)) geo.deleteAttribute(k)
    if (!geo.attributes.normal) geo.computeVertexNormals()
    if (bucket === 'canopy') {
      const p = geo.attributes.position
      const height = new Float32Array(p.count)
      for (let i = 0; i < p.count; i++) height[i] = Math.max(0, p.getY(i))
      geo.setAttribute('localHeight', new THREE.BufferAttribute(height, 1))
    }
    const window = bucket === 'glass' || bucket === 'pane'
    if (isCraft(bucket) || window) {
      project(geo, window ? 'pane' : bucket)
      if (!window) bucket = 'craft'
    }
    if (place) {
      if (place.isMatrix4) geo.applyMatrix4(place)
      else {
        const [x = 0, y = 0, z = 0, yaw = 0, sx = 1, sy = 1, sz = 1, pitch = 0, roll = 0] = place
        e.set(pitch, yaw, roll, 'YXZ')
        q.setFromEuler(e)
        m4.compose(v.set(x, y, z), q, s.set(sx, sy, sz))
        geo.applyMatrix4(m4)
      }
    }
    if (c != null) {
      const col = c instanceof THREE.Color ? c : new THREE.Color(c)
      const n = geo.attributes.position.count
      const arr = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        arr[i * 3] = col.r
        arr[i * 3 + 1] = col.g
        arr[i * 3 + 2] = col.b
      }
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    } else if (!geo.hasAttribute('color')) throw new Error('A pre-painted mesh needs vertex colours')
    ;(this.parts[bucket] ||= []).push(geo)
    return geo
  }

  // Apply a parent transform to everything added by fn.
  group(bucketFilter, matrix, fn) {
    const before = {}
    for (const k in this.parts) before[k] = this.parts[k].length
    fn()
    for (const k in this.parts)
      for (let i = before[k] || 0; i < this.parts[k].length; i++) this.parts[k][i].applyMatrix4(matrix)
  }

  build(materials) {
    const batches = this.batches(materials)
    let step
    do step = batches.next()
    while (!step.done)
    return step.value
  }

  // A streaming builder can yield between merges without attaching half a town.
  *batches(materials) {
    const out = new THREE.Group()
    for (const [k, list] of Object.entries(this.parts)) {
      if (!list.length || !materials[k]) continue
      for (let i = 0; i < list.length; i += 4000) {
        const g = mergeGeometries(list.slice(i, i + 4000))
        const mesh = new THREE.Mesh(g, materials[k])
        mesh.castShadow = k !== 'glow' && k !== 'glass' && k !== 'water'
        mesh.receiveShadow = k !== 'glow'
        mesh.name = k
        out.add(mesh)
        yield
      }
      for (const g of list) g.dispose()
    }
    this.parts = {}
    return out
  }
}

export function placeMatrix(x, y, z, yaw = 0, sc = 1) {
  e.set(0, yaw, 0)
  q.setFromEuler(e)
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sc, sc, sc))
}

export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0),
  cyl: (r0, r1, h, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg, 1).translate(0, h / 2, 0),
  cone: (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg, 1).translate(0, h / 2, 0),
  sphere: (r, ws = 12, hs = 8, half = false) =>
    new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI),
  // Gable prism: ridge along x, width w (x), depth d (z), height h above its base.
  gable: (w, d, h) => {
    const sh = new THREE.Shape()
    sh.moveTo(-d / 2, 0)
    sh.lineTo(d / 2, 0)
    sh.lineTo(0, h)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false })
    g.translate(0, 0, -w / 2)
    g.rotateY(Math.PI / 2)
    return g
  },
  hip: (w, d, h) =>
    new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1)
      .rotateY(Math.PI / 4)
      .translate(0, 0.5, 0)
      .scale(w, h, d),
  torus: (r, t, arc = Math.PI * 2, seg = 16) => new THREE.TorusGeometry(r, t, 6, seg, arc),
}
