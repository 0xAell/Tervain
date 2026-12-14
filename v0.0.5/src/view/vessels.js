// Packet ships and sky-barges, with sails that furl at the quay, turning fans and lit lanterns.
import * as THREE from 'three'
import { Kit, G } from './kit.js'
import { swaying } from './materials.js'
import { Figure } from './figures.js'

const SAILS = [0xe8e0cc, 0xb8442e, 0x2e5a8a, 0xd8a030, 0x4a6a3a, 0xe0d8c0, 0x6a2e3a, 0xd0c8b0]
const ENVELOPE = [0xc8a070, 0x8a3a2a, 0x3a5a7a, 0xd8c8a0, 0x6a7a4a, 0x9a6a3a]

function hullGeometry(L, W, depth, above) {
  // A box with many rows along its length, pinched to a bow and rounded below.
  const g = new THREE.BoxGeometry(W, depth + above, L, 6, 6, 32)
  g.translate(0, (above - depth) / 2, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const t = z / (L / 2)
    const bow = t > 0 ? 1 - Math.pow(t, 2.2) : 1 - Math.pow(-t, 3) * 0.55
    const keel = 1 - Math.pow(Math.max(0, -y) / depth, 1.6) * 0.85
    x *= Math.max(0.02, bow) * keel
    const sheer = Math.pow(Math.abs(t), 2) * 1.1
    p.setXYZ(i, x, y > 0 ? y + sheer : y * (1 - 0.25 * Math.abs(t)), z)
  }
  g.computeVertexNormals()
  return g
}

export class Vessels {
  constructor(world, scene) {
    this.world = world
    this.scene = scene
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
    this.sailMat = swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 0.15)
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true })
    this.list = []
    let i = 0
    for (const r of world.routes)
      for (const ship of r.ships) {
        const v = r.kind === 'sea' ? this.ship(i) : this.barge(i)
        v.route = r
        v.k = ship.k
        v.name = ship.name
        scene.add(v.root)
        this.list.push(v)
        i++
      }
  }

  ship(i) {
    const root = new THREE.Group()
    const kit = new Kit()
    const wood = new THREE.Color(0x5a3e28)
    const dark = new THREE.Color(0x2e2218)
    const L = 32
    kit.add('m', hullGeometry(L, 7.2, 3.4, 0.9), wood)
    kit.add('m', G.box(6.2, 0.12, L - 3), new THREE.Color(0x9a7a52), [0, -0.1, -0.6])
    // Rails, stern cabin roof, bowsprit, helm.
    for (const s of [-1, 1]) kit.add('m', G.box(0.15, 0.9, L - 5), dark, [s * 3.15, 0, -1])
    kit.add('m', G.box(5.6, 2.2, 3.2), wood.clone().multiplyScalar(1.15), [0, 0, -14.2])
    kit.add('m', G.box(6, 0.2, 3.6), dark, [0, 2.2, -14.2])
    kit.add('m', G.cyl(0.12, 0.2, 9, 6).rotateX(Math.PI / 2 - 0.25), dark, [0, 0.6, 15])
    kit.add('m', G.torus(0.5, 0.05, Math.PI * 2, 12), dark, [0, 1.3, -11.6])
    kit.add('m', G.cyl(0.06, 0.06, 1.2, 5), dark, [0, 0, -11.6])
    for (const [z, h] of [[-5.5, 21], [4.5, 18]]) {
      kit.add('m', G.cyl(0.18, 0.28, h, 8), dark, [0, -1, z])
      kit.add('m', G.cyl(0.1, 0.1, 9, 6).rotateZ(Math.PI / 2), dark, [4.5, h * 0.42, z])
      kit.add('m', G.cyl(0.08, 0.08, 7, 6).rotateZ(Math.PI / 2), dark, [3.5, h * 0.82, z])
      kit.add('m', G.cyl(0.4, 0.4, 0.3, 8), dark, [0, h * 0.66, z])
      // Shrouds down to the rails.
      for (const s of [-1, 1]) for (const dz of [-1.2, 0, 1.2]) {
        const a = new THREE.Vector3(s * 3.1, 0.8, z + dz)
        const b = new THREE.Vector3(0, h * 0.66, z)
        const len = a.distanceTo(b)
        const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0))
        const geo = G.cyl(0.02, 0.02, len, 3).rotateX(-Math.PI / 2)
        geo.applyMatrix4(m)
        geo.translate(a.x, a.y, a.z)
        kit.add('m', geo, dark)
      }
    }
    const lamp = new Kit()
    lamp.add('g', G.box(0.4, 0.5, 0.4), 0xffc070, [0, 2.4, -15.8])
    lamp.add('g', G.box(0.3, 0.4, 0.3), 0xffc070, [0, 1.6, 16])
    root.add(kit.build({ m: this.mat }))
    root.add(lamp.build({ g: this.glowMat }))
    const sails = []
    const colr = new THREE.Color(SAILS[i % SAILS.length])
    for (const [z, h] of [[-5.5, 21], [4.5, 18]]) {
      for (const [y0, y1, w] of [[h * 0.42, h * 0.8, 8.4], [h * 0.82, h * 0.98, 6.6]]) {
        const s = new Kit()
        const geo = new THREE.PlaneGeometry(w, y1 - y0, 6, 4)
        const p = geo.attributes.position
        for (let k = 0; k < p.count; k++) p.setZ(k, (1 - (p.getX(k) / (w / 2)) ** 2) * 0.9)
        geo.translate(0, -(y1 - y0) / 2, 0)
        s.add('m', geo, colr.clone().lerp(new THREE.Color(0xffffff), y0 > h * 0.8 ? 0.15 : 0))
        const mesh = s.build({ m: this.sailMat }).children[0]
        mesh.position.set(0, y1 - 0.1, z + 0.25)
        mesh.userData.full = y1 - y0
        mesh.castShadow = true
        root.add(mesh)
        sails.push(mesh)
      }
    }
    // A pennant and a pair of deckhands.
    const crew = [new Figure({ outfit: 'sailor', hair: '#3a2a1a', seed: i * 3 + 1 }), new Figure({ outfit: 'sailor', hair: '#8a6a3a', seed: i * 3 + 2 })]
    crew[0].root.position.set(2, 0, 6)
    crew[1].root.position.set(-2.2, 0, -3)
    crew[1].root.rotation.y = Math.PI / 2
    for (const c of crew) root.add(c.root)
    return { kind: 'sea', root, sails, crew, fans: [] }
  }

  barge(i) {
    const root = new THREE.Group()
    const kit = new Kit()
    const wood = new THREE.Color(0x6a4a2e)
    const dark = new THREE.Color(0x2e2218)
    const env = new THREE.Color(ENVELOPE[i % ENVELOPE.length])
    kit.add('m', hullGeometry(17, 5, 1.6, 0.4), wood)
    kit.add('m', G.box(4.4, 0.1, 15.4), new THREE.Color(0x9a7a52), [0, -0.08, 0])
    for (const s of [-1, 1]) {
      kit.add('m', G.box(0.1, 1, 15), dark, [s * 2.25, 0, 0])
      for (let z = -7; z <= 7; z += 1.75) kit.add('m', G.box(0.08, 1, 0.08), dark, [s * 2.25, 0, z])
    }
    kit.add('m', G.box(3.2, 2.2, 2.8), wood.clone().multiplyScalar(1.2), [0, 0, -6.2])
    kit.add('m', G.hip(3.8, 1, 3.4), dark, [0, 2.2, -6.2])
    // Envelope, ribs, fins and rigging.
    kit.add('m', new THREE.SphereGeometry(1, 24, 14), env, [0, 13, 0, 0, 6.2, 5.6, 17])
    for (let z = -12; z <= 12; z += 4) {
      const r = Math.sqrt(Math.max(0, 1 - (z / 17) ** 2))
      kit.add('m', G.torus(1, 0.012, Math.PI * 2, 24), dark, [0, 13, z, 0, 6.25 * r, 5.65 * r, 1])
    }
    for (const [x, y, rz] of [[0, 18.5, 0], [4.5, 13, Math.PI / 2], [-4.5, 13, -Math.PI / 2]]) kit.add('m', G.box(0.12, 3.6, 4.2), env.clone().multiplyScalar(0.75), [x, y, -16.5, 0, 1, 1, 1, 0, rz])
    for (const s of [-1, 1])
      for (const z of [-6, -2, 2, 6]) {
        const a = new THREE.Vector3(s * 2.2, 0.9, z)
        const b = new THREE.Vector3(s * 3.8, 8.4, z * 1.3)
        const len = a.distanceTo(b)
        const geo = G.cyl(0.025, 0.025, len, 3).rotateX(-Math.PI / 2)
        geo.applyMatrix4(new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0)))
        geo.translate(a.x, a.y, a.z)
        kit.add('m', geo, dark)
      }
    // Fan nacelles either side.
    for (const s of [-1, 1]) kit.add('m', G.cyl(0.6, 0.6, 2.2, 10).rotateX(Math.PI / 2), dark, [s * 4.2, 2, -4])
    for (const s of [-1, 1]) kit.add('m', G.box(2, 0.2, 0.2), dark, [s * 3.2, 2, -4])
    const lamp = new Kit()
    for (const z of [-8, 8]) lamp.add('g', G.sphere(0.25, 8, 6), 0xffc070, [0, 1.4, z])
    lamp.add('g', G.box(0.5, 0.5, 0.5), 0xffd090, [0, 7.4, 0])
    root.add(kit.build({ m: this.mat }))
    root.add(lamp.build({ g: this.glowMat }))
    const fans = [-1, 1].map((s) => {
      const f = new Kit()
      for (let b = 0; b < 4; b++) f.add('m', G.box(0.25, 1.5, 0.05).translate(0, 0.75, 0), new THREE.Color(0xb0a080), [0, 0, 0, 0, 1, 1, 1, 0, (b * Math.PI) / 2])
      const m = f.build({ m: this.mat }).children[0]
      m.position.set(s * 4.2, 2, -5.2)
      root.add(m)
      return m
    })
    const crew = [new Figure({ outfit: 'skycrew', hair: '#4a3a2a', seed: i * 5 })]
    crew[0].root.position.set(1.2, 0, 5)
    for (const c of crew) root.add(c.root)
    return { kind: 'sky', root, sails: [], crew, fans }
  }

  update(dt, poses, cam) {
    for (const v of this.list) {
      const p = poses.find((q) => q.route === v.route && q.ship === v.k)
      if (!p) continue
      v.pose = p
      v.root.position.set(p.x, p.y, p.z)
      v.root.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ')
      const d = Math.hypot(p.x - cam.x, p.z - cam.z)
      v.root.visible = d < 9000
      const open = p.phase === 'underway' || p.phase === 'arriving' ? 1 : p.phase === 'leaving' ? 0.6 : 0.08
      for (const s of v.sails) {
        s.scale.y += (open - s.scale.y) * Math.min(1, dt * 0.8)
      }
      for (const f of v.fans) f.rotation.z += dt * (p.phase === 'docked' ? 0.6 : 14)
      if (d < 200) for (const c of v.crew) c.animate(dt, 0, { talk: p.phase === 'docked' })
    }
  }
}
