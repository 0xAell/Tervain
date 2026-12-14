// People and creatures, built from simple parts and animated by hand: a walk, an idle, a swing, a guard.
import * as THREE from 'three'
import { Kit, G } from './kit.js'

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
const SKIN = [0xe8c4a0, 0xd8a880, 0xb07a52, 0x8a5a3a, 0xf0d2b4, 0x6a4430]

// Outfit: [tunic, trousers, boots, accent, robe?, hat]
const OUTFIT = {
  villager: [0x8a7a5a, 0x5a4a3a, 0x3a2a1e, 0xb0a080, false, null],
  worker: [0x7a6a4a, 0x4a4036, 0x2e241c, 0x9a7a4a, false, 'cap'],
  merchant: [0x6a2e3a, 0x3a3030, 0x2a201a, 0xd0a040, true, 'brim'],
  sailor: [0xd8d4c8, 0x2e3e5a, 0x2a201a, 0x2e5a8a, false, 'knit'],
  skycrew: [0x7a5a3a, 0x4a3e30, 0x2a201a, 0xc08a3a, false, 'goggles'],
  smith: [0x5a4a40, 0x3a322a, 0x221a14, 0x6a4a2a, false, 'apron'],
  monk: [0x8a8070, 0x6a6050, 0x3a3026, 0xe0d8c0, true, 'hood'],
  dancer: [0xb83a5a, 0xd8a040, 0x6a3a2a, 0xe8d060, true, 'veil'],
  hunter: [0x4a5a36, 0x3e3a2a, 0x2a2218, 0x6a5a3a, false, 'hood'],
  soldier: [0x7a7e84, 0x3e3a36, 0x2a2420, 0x8a2a2a, false, 'helm'],
  warden: [0x2e4a6a, 0x3a3430, 0x2a2018, 0xc8b070, false, 'cloak'],
  noble: [0x3a2a5a, 0x2a2430, 0x1e1a1a, 0xd8b060, true, 'circlet'],
  scholar: [0x4a3a2a, 0x3a3028, 0x2a201a, 0xb0a070, true, 'cap'],
  runner: [0x5a6a3e, 0x4a3e30, 0x3a2a1e, 0xb07a3a, false, 'cloak'],
}

const cache = new Map()

function partsFor(look) {
  const key = JSON.stringify(look)
  if (cache.has(key)) return cache.get(key)
  const o = OUTFIT[look.outfit] || OUTFIT.villager
  const [tunic, trousers, boots, accent, robe, hat] = o
  const skin = SKIN[(look.seed ?? hashStr(key)) % SKIN.length]
  const hair = new THREE.Color(look.hair || '#4a3a2a')
  const broad = look.build === 'broad' ? 1.15 : 1
  const tall = look.build === 'tall' ? 1.06 : 1
  // Body: torso, head, hair and hat in one mesh.
  const body = new Kit()
  body.add('m', new THREE.CylinderGeometry(0.2 * broad, 0.16 * broad, 0.56, 8).translate(0, 0.28, 0), tunic, [0, 0.95, 0, 0, 1, 1, 0.65])
  body.add('m', new THREE.CylinderGeometry(0.17 * broad, 0.17, 0.12, 8).translate(0, 0.06, 0), accent, [0, 0.92, 0, 0, 1, 1, 0.7])
  if (robe) body.add('m', new THREE.CylinderGeometry(0.19, 0.3, 0.7, 10).translate(0, -0.35, 0), tunic, [0, 0.98, 0, 0, broad, 1, 0.75])
  else body.add('m', new THREE.CylinderGeometry(0.18 * broad, 0.22 * broad, 0.22, 8).translate(0, -0.11, 0), tunic, [0, 0.98, 0, 0, 1, 1, 0.7])
  body.add('m', G.cyl(0.055, 0.06, 0.1, 6), skin, [0, 1.5, 0])
  body.add('m', new THREE.SphereGeometry(0.115, 12, 10), skin, [0, 1.66, 0.01, 0, 1, 1.1, 1])
  body.add('m', new THREE.SphereGeometry(0.02, 4, 3), 0x1a1410, [0.042, 1.68, 0.11])
  body.add('m', new THREE.SphereGeometry(0.02, 4, 3), 0x1a1410, [-0.042, 1.68, 0.11])
  body.add('m', new THREE.ConeGeometry(0.02, 0.05, 4).rotateX(Math.PI / 2), skin, [0, 1.65, 0.125])
  body.add('m', new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, [0, 1.67, -0.01, 0, 1, 1.05, 1.05])
  if (look.build === 'tall' || hashStr(key) % 3 === 0) body.add('m', new THREE.SphereGeometry(0.1, 8, 6), hair, [0, 1.6, -0.07, 0, 1, 1.2, 0.7])
  switch (hat) {
    case 'helm':
      body.add('m', new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0x9a9ea4, [0, 1.68, 0])
      body.add('m', G.box(0.03, 0.12, 0.05), 0x9a9ea4, [0, 1.6, 0.125])
      break
    case 'brim':
      body.add('m', G.cyl(0.24, 0.24, 0.02, 14), accent, [0, 1.74, 0])
      body.add('m', G.cyl(0.11, 0.12, 0.12, 12), accent, [0, 1.74, 0])
      break
    case 'knit':
      body.add('m', new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), accent, [0, 1.7, 0, 0, 1, 1.2, 1])
      break
    case 'goggles':
      body.add('m', G.torus(0.122, 0.015, Math.PI * 2, 16).rotateX(Math.PI / 2), 0x3a2a1a, [0, 1.71, 0])
      body.add('m', G.cyl(0.035, 0.035, 0.03, 8).rotateX(Math.PI / 2), 0xc0a060, [0.045, 1.72, 0.11])
      body.add('m', G.cyl(0.035, 0.035, 0.03, 8).rotateX(Math.PI / 2), 0xc0a060, [-0.045, 1.72, 0.11])
      break
    case 'hood':
      body.add('m', new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), tunic, [0, 1.65, -0.02, 0, 1, 1.15, 1.1])
      break
    case 'veil':
      body.add('m', new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), accent, [0, 1.69, -0.01])
      break
    case 'circlet':
      body.add('m', G.torus(0.118, 0.012, Math.PI * 2, 16).rotateX(Math.PI / 2), 0xe0c060, [0, 1.72, 0])
      break
    case 'cap':
      body.add('m', new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), accent, [0, 1.71, 0])
      break
    case 'apron':
      body.add('m', G.box(0.32, 0.7, 0.03), 0x3a2a1e, [0, 0.62, 0.13])
      break
  }
  if (hat === 'cloak') {
    body.add('m', new THREE.CylinderGeometry(0.24 * broad, 0.36, 1.2, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8).translate(0, -0.6, 0), accent === 0xc8b070 ? 0x22364e : 0x3a4a2a, [0, 1.48, -0.02])
    body.add('m', G.torus(0.17 * broad, 0.04, Math.PI * 2, 14).rotateX(Math.PI / 2), tunic, [0, 1.47, 0])
  }
  if (look.outfit === 'soldier' || look.outfit === 'warden') body.add('m', G.box(0.42 * broad, 0.08, 0.26), 0x9a9ea4, [0, 1.42, 0])
  const leg = new Kit()
  leg.add('m', G.cyl(0.075, 0.09, 0.5, 7).rotateX(Math.PI), trousers, [0, 0.0, 0])
  leg.add('m', G.cyl(0.06, 0.075, 0.42, 7).rotateX(Math.PI), trousers, [0, -0.48, 0])
  leg.add('m', G.box(0.11, 0.1, 0.22), boots, [0, -0.95, 0.04])
  leg.add('m', G.cyl(0.07, 0.07, 0.18, 7), boots, [0, -0.92, 0])
  const arm = new Kit()
  arm.add('m', G.cyl(0.055, 0.065, 0.34, 7).rotateX(Math.PI), tunic, [0, 0, 0])
  arm.add('m', G.cyl(0.045, 0.055, 0.3, 7).rotateX(Math.PI), robe ? tunic : skin, [0, -0.32, 0])
  arm.add('m', new THREE.SphereGeometry(0.05, 6, 5), skin, [0, -0.64, 0])
  const geos = {
    body: body.build({ m: MAT }).children[0].geometry,
    leg: leg.build({ m: MAT }).children[0].geometry,
    arm: arm.build({ m: MAT }).children[0].geometry,
    tall: tall * (look.outfit === 'dancer' ? 0.96 : 1),
  }
  cache.set(key, geos)
  return geos
}

function hashStr(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

let swordGeo = null
function sword() {
  if (swordGeo) return swordGeo
  const k = new Kit()
  k.add('m', G.box(0.05, 0.9, 0.015), 0xc8ccd2, [0, 0.12, 0])
  k.add('m', G.box(0.22, 0.035, 0.05), 0x6a5a3a, [0, 0.1, 0])
  k.add('m', G.cyl(0.02, 0.02, 0.16, 6), 0x3a2a1a, [0, -0.06, 0])
  k.add('m', new THREE.SphereGeometry(0.03, 6, 4), 0xb09040, [0, -0.08, 0])
  swordGeo = k.build({ m: MAT }).children[0].geometry
  return swordGeo
}

export class Figure {
  constructor(look, opts = {}) {
    const g = partsFor(look)
    this.root = new THREE.Group()
    this.inner = new THREE.Group()
    this.inner.scale.setScalar(g.tall)
    this.root.add(this.inner)
    const mesh = (geo) => {
      const m = new THREE.Mesh(geo, MAT)
      m.castShadow = true
      return m
    }
    this.body = mesh(g.body)
    this.inner.add(this.body)
    this.legs = [-1, 1].map((s) => {
      const p = new THREE.Group()
      p.position.set(s * 0.1, 0.97, 0)
      p.add(mesh(g.leg))
      this.inner.add(p)
      return p
    })
    this.arms = [-1, 1].map((s) => {
      const p = new THREE.Group()
      p.position.set(s * 0.23, 1.44, 0)
      p.rotation.z = s * 0.08
      p.add(mesh(g.arm))
      this.inner.add(p)
      return p
    })
    if (opts.sword) {
      this.blade = mesh(sword())
      this.blade.position.set(0, -0.64, 0.02)
      this.blade.rotation.x = Math.PI / 2
      this.arms[1].add(this.blade)
    }
    this.phase = Math.random() * 10
    this.swing = 0
    this.talk = 0
  }

  // speed in m/s; guard and swing for the runner; talk for conversation.
  animate(dt, speed, state = {}) {
    this.phase += dt * (2.2 + speed * 1.3)
    const k = Math.min(1, speed / 5)
    const s = Math.sin(this.phase)
    const amp = 0.25 + k * 0.45
    const moving = speed > 0.2
    this.legs[0].rotation.x = moving ? s * amp : 0
    this.legs[1].rotation.x = moving ? -s * amp : 0
    this.inner.position.y = moving ? Math.abs(Math.cos(this.phase)) * 0.05 * k : Math.sin(this.phase * 0.4) * 0.006
    this.inner.rotation.x = moving ? k * 0.08 : 0
    let la = moving ? -s * amp * 0.8 : Math.sin(this.phase * 0.5) * 0.03
    let ra = moving ? s * amp * 0.8 : -Math.sin(this.phase * 0.5) * 0.03
    let rz = 0.08
    if (state.talk) {
      ra = -0.5 - Math.max(0, Math.sin(this.phase * 0.9)) * 0.5
      rz = 0.25
    }
    if (state.swim) {
      la = Math.sin(this.phase * 1.4) * 1.2 - 1.6
      ra = -Math.sin(this.phase * 1.4) * 1.2 - 1.6
      this.legs[0].rotation.x = Math.sin(this.phase * 2) * 0.3
      this.legs[1].rotation.x = -Math.sin(this.phase * 2) * 0.3
      this.inner.rotation.x = 1.1
    }
    if (state.guard) {
      ra = -1.25
      rz = -0.6
      la = -0.5
    }
    if (state.swing > 0) {
      // A diagonal cut: raise, strike across, follow through.
      const t = 1 - state.swing
      const up = Math.min(1, t / 0.3)
      const cut = Math.max(0, Math.min(1, (t - 0.3) / 0.35))
      ra = -2.4 * up + 2.2 * cut
      rz = 0.1 - 0.9 * cut
      this.inner.rotation.y = -0.4 * up + 0.8 * cut
    } else this.inner.rotation.y *= 0.8
    this.arms[0].rotation.x = la
    this.arms[1].rotation.x = ra
    this.arms[1].rotation.z = -rz
    if (this.blade) this.blade.rotation.x = state.guard ? Math.PI / 2 + 0.3 : Math.PI / 2
  }
}

// ----- creatures -----
const CMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
const ccache = new Map()

function creatureParts(def) {
  if (ccache.has(def.body + def.color)) return ccache.get(def.body + def.color)
  const c = new THREE.Color(def.color)
  const dark = c.clone().multiplyScalar(0.6)
  const light = c.clone().lerp(new THREE.Color(0xffffff), 0.25)
  const body = new Kit()
  const leg = new Kit()
  let legs = []
  let wing = null
  switch (def.body) {
    case 'wolf':
      body.add('m', new THREE.SphereGeometry(0.42, 12, 8), c, [0, 0.82, 0, 0, 0.75, 0.75, 1.6])
      body.add('m', new THREE.SphereGeometry(0.3, 10, 8), light, [0, 0.9, 0.5, 0, 1, 1, 1.1])
      body.add('m', new THREE.SphereGeometry(0.2, 10, 8), c, [0, 1.05, 0.88])
      body.add('m', new THREE.ConeGeometry(0.1, 0.32, 8).rotateX(Math.PI / 2), dark, [0, 1.0, 1.1])
      body.add('m', new THREE.ConeGeometry(0.06, 0.16, 4), dark, [0.09, 1.24, 0.84])
      body.add('m', new THREE.ConeGeometry(0.06, 0.16, 4), dark, [-0.09, 1.24, 0.84])
      body.add('m', new THREE.SphereGeometry(0.025, 4, 3), 0xffd040, [0.08, 1.1, 1.02])
      body.add('m', new THREE.SphereGeometry(0.025, 4, 3), 0xffd040, [-0.08, 1.1, 1.02])
      body.add('m', new THREE.ConeGeometry(0.09, 0.6, 6).rotateX(-Math.PI / 2 - 0.5), c, [0, 0.9, -0.75])
      leg.add('m', G.cyl(0.05, 0.07, 0.62, 6).rotateX(Math.PI), dark, [0, 0, 0])
      legs = [[0.16, 0.62, 0.42], [-0.16, 0.62, 0.42], [0.16, 0.62, -0.42], [-0.16, 0.62, -0.42]]
      break
    case 'boar':
      body.add('m', new THREE.SphereGeometry(0.5, 12, 8), c, [0, 0.72, 0, 0, 0.9, 0.85, 1.5])
      body.add('m', G.box(0.1, 0.2, 1.1), dark, [0, 1.1, -0.1])
      body.add('m', new THREE.SphereGeometry(0.28, 10, 8), c, [0, 0.66, 0.72])
      body.add('m', G.cyl(0.12, 0.14, 0.2, 8).rotateX(Math.PI / 2), 0xb08a7a, [0, 0.6, 0.98])
      for (const s of [-1, 1]) body.add('m', new THREE.ConeGeometry(0.035, 0.22, 5).rotateZ(s * 0.5), 0xeee6d0, [s * 0.14, 0.58, 0.92])
      leg.add('m', G.cyl(0.06, 0.07, 0.42, 6).rotateX(Math.PI), dark, [0, 0, 0])
      legs = [[0.22, 0.42, 0.4], [-0.22, 0.42, 0.4], [0.22, 0.42, -0.4], [-0.22, 0.42, -0.4]]
      break
    case 'stalker':
      for (let i = 0; i < 3; i++) body.add('m', new THREE.SphereGeometry(0.34 - i * 0.04, 10, 8), i % 2 ? c : light, [0, 0.55, 0.45 - i * 0.45, 0, 1.2, 0.6, 1])
      for (let i = 0; i < 5; i++) body.add('m', new THREE.SphereGeometry(0.15 - i * 0.015, 8, 6), c, [0, 0.7 + i * 0.25, -0.9 - Math.sin(i * 0.5) * 0.3])
      body.add('m', new THREE.ConeGeometry(0.07, 0.3, 6).rotateX(Math.PI * 0.8), 0x3a1a10, [0, 1.95, -0.6])
      for (const s of [-1, 1]) body.add('m', G.box(0.12, 0.1, 0.5), dark, [s * 0.32, 0.55, 0.9, s * 0.3])
      leg.add('m', G.cyl(0.03, 0.05, 0.6, 5).rotateX(Math.PI).rotateZ(0.6), dark, [0, 0, 0])
      legs = [[0.32, 0.55, 0.35], [-0.32, 0.55, 0.35], [0.36, 0.55, 0], [-0.36, 0.55, 0], [0.32, 0.55, -0.35], [-0.32, 0.55, -0.35]]
      break
    case 'lizard':
      body.add('m', new THREE.SphereGeometry(0.4, 12, 8), c, [0, 0.38, 0, 0, 0.9, 0.45, 2])
      body.add('m', new THREE.SphereGeometry(0.22, 10, 8), c, [0, 0.4, 0.9, 0, 1, 0.6, 1.8])
      body.add('m', new THREE.ConeGeometry(0.18, 1.6, 8).rotateX(-Math.PI / 2), c, [0, 0.32, -1.5, 0, 1, 0.5, 1])
      for (let i = 0; i < 8; i++) body.add('m', new THREE.ConeGeometry(0.05, 0.14, 4), dark, [0, 0.58 - i * 0.02, 0.5 - i * 0.25])
      body.add('m', new THREE.SphereGeometry(0.03, 4, 3), 0xd0e040, [0.12, 0.5, 1.0])
      body.add('m', new THREE.SphereGeometry(0.03, 4, 3), 0xd0e040, [-0.12, 0.5, 1.0])
      leg.add('m', G.cyl(0.05, 0.06, 0.4, 6).rotateX(Math.PI).rotateZ(0.9), dark, [0, 0, 0])
      legs = [[0.3, 0.35, 0.5], [-0.3, 0.35, 0.5], [0.3, 0.35, -0.5], [-0.3, 0.35, -0.5]]
      break
    case 'bird':
      body.add('m', new THREE.SphereGeometry(0.22, 10, 8), c, [0, 0, 0, 0, 1, 0.9, 1.8])
      body.add('m', new THREE.SphereGeometry(0.12, 8, 6), light, [0, 0.1, 0.36])
      body.add('m', new THREE.ConeGeometry(0.04, 0.14, 5).rotateX(Math.PI / 2 + 0.4), 0xd0a030, [0, 0.06, 0.5])
      body.add('m', G.box(0.36, 0.03, 0.4).translate(0, 0, -0.2), dark, [0, 0, -0.3])
      wing = new Kit()
      wing.add('m', G.box(1.0, 0.03, 0.42).translate(0.5, 0, 0), c, [0, 0, 0])
      wing.add('m', G.box(0.6, 0.025, 0.32).translate(0.3, 0, 0), dark, [0.95, 0, -0.05, 0, 1, 1, 1, 0, -0.15])
      break
    case 'crab':
      body.add('m', new THREE.SphereGeometry(0.42, 12, 8), c, [0, 0.4, 0, 0, 1.3, 0.45, 1])
      for (const s of [-1, 1]) {
        body.add('m', G.cyl(0.04, 0.05, 0.34, 5).rotateZ(-s * 1.1), c, [s * 0.3, 0.42, 0.3])
        body.add('m', new THREE.SphereGeometry(0.15, 8, 6), light, [s * 0.58, 0.55, 0.42, 0, 1.3, 0.6, 1])
        body.add('m', G.cyl(0.02, 0.02, 0.14, 4), dark, [s * 0.1, 0.52, 0.32])
      }
      leg.add('m', G.cyl(0.025, 0.04, 0.5, 5).rotateX(Math.PI).rotateZ(1.0), dark, [0, 0, 0])
      legs = [[0.36, 0.38, 0.15], [-0.36, 0.38, 0.15], [0.4, 0.38, -0.05], [-0.4, 0.38, -0.05], [0.36, 0.38, -0.22], [-0.36, 0.38, -0.22]]
      break
  }
  const parts = {
    body: body.build({ m: CMAT }).children[0].geometry,
    leg: legs.length ? leg.build({ m: CMAT }).children[0].geometry : null,
    legs,
    wing: wing ? wing.build({ m: CMAT }).children[0].geometry : null,
  }
  ccache.set(def.body + def.color, parts)
  return parts
}

export class Beast {
  constructor(def) {
    const P = creatureParts(def)
    this.def = def
    this.root = new THREE.Group()
    this.inner = new THREE.Group()
    this.inner.scale.setScalar(def.scale)
    this.root.add(this.inner)
    const body = new THREE.Mesh(P.body, CMAT)
    body.castShadow = true
    this.inner.add(body)
    this.body = body
    this.legs = P.legs.map(([x, y, z], i) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      const m = new THREE.Mesh(P.leg, CMAT)
      m.castShadow = true
      if (x < 0) m.scale.x = -1
      g.add(m)
      g.userData.side = i % 2 ? -1 : 1
      this.inner.add(g)
      return g
    })
    this.wings = P.wing
      ? [-1, 1].map((s) => {
          const m = new THREE.Mesh(P.wing, CMAT)
          m.scale.x = s
          m.castShadow = true
          m.position.set(s * 0.15, 0.05, 0)
          this.inner.add(m)
          return m
        })
      : []
    this.phase = Math.random() * 10
    this.flash = new THREE.Color()
  }

  animate(dt, c) {
    const speed = c.speed
    this.phase += dt * (3 + speed * 1.6)
    const s = Math.sin(this.phase)
    this.legs.forEach((g, i) => {
      const pair = Math.floor(i / 2) % 2 ? -1 : 1
      g.rotation.x = speed > 0.2 ? s * 0.6 * pair * g.userData.side : 0
    })
    for (const w of this.wings) w.rotation.z = Math.sin(this.phase * 2.2) * 0.7 * Math.sign(w.scale.x)
    if (c.state === 'attack' && c.wind > 0) this.inner.rotation.x = -0.25 * (1 - c.wind / 0.42)
    else if (c.state === 'attack' && c.cd > 1) this.inner.rotation.x = 0.2
    else this.inner.rotation.x *= 0.85
    if (c.state === 'dead') {
      this.inner.rotation.z = Math.min(Math.PI / 2, this.inner.rotation.z + dt * 4)
      this.inner.position.y = Math.max(-0.2 * this.def.scale, this.inner.position.y - dt)
    }
    this.body.material = CMAT
    this.root.visible = !(c.state === 'dead' && c.dead > 8)
  }
}
