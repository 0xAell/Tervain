// The sea, the rivers and the lakes.
import * as THREE from 'three'
import { waterMaterial } from './materials.js'

export class Waters {
  constructor(world, scene) {
    this.world = world
    const [x0, z0, x1, z1] = world.data.bounds
    const W = x1 - x0
    const D = z1 - z0
    // Depth map for shore fades and foam: one byte per 31 m, 0.1 m steps down to 25.5 m.
    const grid = world.heightGrid()
    const tw = grid.tw
    const th = grid.th
    const data = new Uint8Array(tw * th)
    for (let k = 0; k < tw * th; k++) data[k] = Math.max(0, Math.min(255, Math.round(-grid.h[k] * 10)))
    const tex = new THREE.DataTexture(data, tw, th, THREE.RedFormat, THREE.UnsignedByteType)
    tex.magFilter = THREE.LinearFilter
    tex.minFilter = THREE.LinearFilter
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    tex.needsUpdate = true
    this.depthTex = tex
    this.depth = { data, tw, th, x0, z0, W, D }

    this.sea = waterMaterial(tex, [x0, z0, W, D])
    const lamp = world.plans.wellcross.lantern
    this.sea.uniforms.uLight.value.set(lamp.x, lamp.z)
    const g = new THREE.PlaneGeometry(W * 2.4, D * 2.4, 1, 1)
    g.rotateX(-Math.PI / 2)
    this.plane = new THREE.Mesh(g, this.sea)
    this.plane.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2)
    this.plane.renderOrder = 2
    this.plane.frustumCulled = false
    scene.add(this.plane)

    this.fresh = waterMaterial(tex, [x0, z0, W, D], true)
    const gate = world.sluice
    this.fresh.uniforms.uGate.value.set(gate.origin.x, gate.origin.z, gate.yaw, 0)
    for (const R of world.realms) {
      if (R.river?.pts) scene.add(this.ribbon(R.river))
      for (const L of R.lakes) {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(L.r * 1.14, 48).rotateX(-Math.PI / 2), this.fresh)
        disc.position.set(L.x, L.level, L.z)
        disc.renderOrder = 2
        scene.add(disc)
      }
    }
  }

  ribbon(river) {
    const pts = river.pts
    const W = river.width * 1.9
    const pos = []
    const idx = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      let dx = b[0] - a[0]
      let dz = b[1] - a[1]
      const l = Math.hypot(dx, dz) || 1
      dx /= l
      dz /= l
      const y = river.level[i] + 0.05
      pos.push(pts[i][0] - dz * W, y, pts[i][1] + dx * W, pts[i][0] + dz * W, y, pts[i][1] - dx * W)
      // Left bank, downstream left, right bank. +Y is up. Reversing
      // this order makes the single-sided water visible only from below.
      if (i) {
        const k = i * 2
        idx.push(k - 2, k, k - 1, k, k + 1, k - 1)
      }
    }
    // The river sample uses distance to a clamped segment. Cover the
    // half-disc before its first endpoint as well as the straight reach.
    const [x, z] = pts[0]
    const theta = Math.atan2(pts[1][0] - x, pts[1][1] - z)
    const center = pos.length / 3
    pos.push(x, river.level[0] + 0.05, z)
    let previous = 1
    for (let i = 1; i <= 32; i++) {
      const angle = theta + (i * Math.PI) / 32
      const next = i === 32 ? 0 : pos.length / 3
      if (next) pos.push(x + Math.cos(angle) * W, river.level[0] + 0.05, z - Math.sin(angle) * W)
      idx.push(center, previous, next)
      previous = next
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, this.fresh)
    m.renderOrder = 2
    return m
  }

  update(scene) {
    for (const m of [this.sea, this.fresh]) {
      m.uniforms.uFogColor.value.copy(scene.fog.color)
      m.uniforms.uFogDensity.value = scene.fog.density
    }
  }
}
