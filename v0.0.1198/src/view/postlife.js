// Keep the simulation authoritative. This module reads the post road and
// owns only scenery, gestures and the travelling companion's visual trail.
import * as THREE from 'three'
import { freighthouse } from './freighthouse.js'
import { Figure } from './figures.js'
import { Kit, G } from './kit.js'
import { HOUSES, CREW } from '../data/houses.js'
import { stringSeed } from '../sim/noise.js'

const oak = 0x643a25,
  tar = 0x342723,
  brass = 0xe1aa51,
  pine = 0x21494c,
  flax = 0xf4cd91,
  ochre = 0xb34825
const swatches = {
  rillmarch: 0xab3826,
  saltreach: 0x355b71,
  ember: 0x94331c,
  skyreach: 0x44355f,
  sunmere: 0x167476,
  lanternfen: 0x7b5832,
  moot: 0x3f5346,
}

function build(name, mats, color = pine, stock) {
  const k = new Kit()
  const box = (c, x, y, z, w, h, d, roll = 0) =>
    k.add('solid', G.box(w, h, d), c, [x, y, z, 0, 1, 1, 1, 0, roll])
  const peg = (c, x, y, z, r, h) => k.add('solid', G.cyl(r, r * 1.07, h, 8), c, [x, y, z])
  const jewel = (c, x, y, z, r) => k.add('glow', new THREE.OctahedronGeometry(r), c, [x, y, z])
  if (name === 'post') {
    freighthouse(k, color, stock)
  } else if (name === 'helped') {
    for (let i = 0; i < 5; i++) {
      const x = i * 0.34 - 1.56
      box(i % 2 ? flax : ochre, x, 2.8 + Math.abs(i - 2) * 0.13, 0, 0.31, 0.32, 0.045)
      jewel(brass, x, 2.8 + Math.abs(i - 2) * 0.13, 0, 0.1)
    }
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2 - j; i++) {
        box(0x99673c, 1.88 + i * 0.68, 0.02 + j * 0.65, -0.1, 0.65, 0.64, 0.6)
        box(0x593822, 1.88 + i * 0.68, 0.28 + j * 0.65, 0.21, 0.84, 0.065, 0.05, 0.74)
      }
  } else if (name === 'pulse') {
    k.add('glow', G.torus(0.35, 0.024, Math.PI * 2, 22).rotateX(Math.PI / 2), 0xaaffec, [0, 0, 0])
    for (let i = 0; i < 8; i++) {
      const t = (i * Math.PI) / 4
      jewel(i % 2 ? flax : 0x8bffef, 0.39 * Math.sin(t), 0.18 * Math.cos(t * 3), 0.39 * Math.cos(t), 0.038)
    }
  } else if (name === 'song') {
    for (let i = -1; i <= 1; i++) {
      const height = 2.22 + i * 0.43
      peg(0x67635a, i * 0.56, -0.69, 0, 0.26, height + 0.69)
      peg(0xb6a477, i * 0.56, height - 0.32, 0, 0.27, 0.085)
      peg(0x295156, i * 0.56, height - 0.22, 0, 0.27, 0.1)
      for (const s of [-1, 1]) {
        box(brass, i * 0.56, 1.01, 0.267, 0.045, height - 1.34, 0.034, s * 0.13)
        box(0x145550, i * 0.56, height - 0.54, s * 0.259, 0.22, 0.22, 0.025, Math.PI / 4)
      }
      peg(brass, i * 0.56, height - 0.07, 0, 0.24, 0.074)
      jewel(0xaaffdc, i * 0.56, height + 0.21, 0, 0.145)
    }
    k.add('solid', G.torus(1.36, 0.035, Math.PI, 28), brass, [0, 1.44, -0.05])
  } else if (name === 'camp') {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      k.add('solid', new THREE.DodecahedronGeometry(0.21), 0x675c4c, [
        Math.cos(a) * 0.73,
        0.05,
        Math.sin(a) * 0.73,
        0,
        1.3,
        0.86,
        1.1,
      ])
    }
    for (let i = -1; i <= 1; i++) k.add('solid', G.box(0.21, 0.2, 1.14), oak, [0, 0.12 + i * 0.08, 0, i * 0.76])
    for (const d of [-1, 1]) box(oak, d * 1.05, -0.5, 0, 0.08, 2, 0.09, d * 0.14)
    box(tar, 0, 1.3, 0, 2.5, 0.085, 0.085)
    peg(tar, 0, 0.83, 0, 0.3, 0.3)
    k.add('glow', G.cone(0.39, 0.8, 6), 0xff8b2b, [0, 0.19, 0])
    jewel(0xffca59, 0, 0.47, 0.14, 0.24)
  } else if (name === 'cache') {
    for (const side of [-1, 1]) {
      box(0x855531, side * 0.46, -0.38, 0, 0.89, 1.2, 0.8)
      box(tar, side * 0.46, 0.33, 0.406, 1.12, 0.072, 0.08, side * 0.61)
      box(brass, side * 0.46, 0.7, 0, 0.93, 0.074, 0.82)
    }
    box(ochre, 0, 0.85, 0, 1.16, 0.41, 0.58)
    for (const side of [-1, 1]) box(flax, side * 0.3, 0.84, 0, 0.05, 0.44, 0.62)
  } else if (name === 'well') {
    for (let i = 0; i < 3; i++)
      peg(i === 1 ? 0x977f67 : 0x786852, 0, -0.25 + i * 0.33, 0, 1.05 - (i % 2) * 0.1, 0.34)
    k.add('water', G.cyl(0.85, 0.85, 0.04), 0x338b99, [0, 0.75, 0])
    for (const d of [-1, 1]) peg(oak, d * 0.92, 0.6, 0, 0.07, 1.8)
    box(oak, 0, 2.28, 0, 2.34, 0.14, 0.18)
    k.add('solid', G.gable(2.55, 1.8, 0.55), pine, [0, 2.4, 0])
    peg(brass, 0, 1.34, 0, 0.22, 0.34)
    peg(tar, 0, 1.67, 0, 0.024, 0.68)
  } else {
    for (let i = 0; i < 5; i++)
      k.add('solid', new THREE.DodecahedronGeometry(1), i % 2 ? 0x73675b : 0x9c917f, [
        0.1 * Math.sin(i * 2),
        0.1 + i * 0.32,
        0,
        i,
        0.91 - i * 0.11,
        0.32,
        0.78 - i * 0.1,
      ])
    peg(oak, 0, 0.1, 0, 0.05, 2.55)
    box(ochre, 0.29, 2.01, 0, 0.63, 0.4, 0.045)
    jewel(brass, 0, 2.74, 0, 0.12)
  }
  return k.build(mats)
}

export class PostLife {
  constructor(W, scene, mats) {
    this.W = W
    this.scene = scene
    this.mats = mats
    this.parts = new Map()
    this.active = new Map()
    this.partner = null
    this.tail = []
    this.time = 0
  }
  model(kind, tint, stock) {
    const key = kind + ':' + (tint || 0) + ':' + (stock || '')
    if (!this.parts.has(key)) this.parts.set(key, build(kind, this.mats, tint, stock))
    return this.parts.get(key).clone()
  }
  raise(site) {
    const root = this.model(site.kind, site.town ? swatches[site.realm] : undefined, HOUSES[site.town]?.supply)
    root.position.set(site.x, site.y, site.z)
    root.rotation.y = site.yaw
    this.scene.add(root)
    const entry = { root }
    if (site.town) {
      const h = HOUSES[site.town]
      const look = {
        outfit: ['worker', 'villager', 'sailor', 'hunter'][stringSeed(site.town) % 4],
        seed: stringSeed(site.town),
        hair: '#743e28',
      }
      const host = (entry.keeper = new Figure(look))
      host.root.position.set(0.1, 0.01, -0.17)
      root.add(host.root)
      entry.completed = this.model('helped')
      root.add(entry.completed)
      entry.completed.visible = false
      root.name = h.name
    } else {
      if (site.kind === 'song') {
        entry.tones = [0, 1, 2].map((i) => {
          const pulse = this.model('pulse')
          pulse.visible = false
          root.add(pulse)
          return { pulse, start: -2, index: i }
        })
      }
      const ring = (entry.ring = new THREE.Mesh(new THREE.OctahedronGeometry(0.116), this.mats.glow))
      const g = ring.geometry
      const n = g.getAttribute('position').count
      g.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0.64, 0.21]).flat(), 3),
      )
      ring.position.y =
        site.kind === 'song' ? 3.45 : site.kind === 'camp' ? 1.94 : site.kind === 'cache' ? 1.81 : 3.34
      ring.userData.home = ring.position.y
      root.add(ring)
    }
    this.active.set(site.id, entry)
    return entry
  }
  listen(id, notes) {
    this.phrase = { id, notes, index: 0, at: this.time + 0.28 }
  }
  strike(id, note) {
    this.phrase = null
    const tone = this.active.get(id)?.tones?.[note]
    if (tone) tone.start = this.time
  }
  update(dt, g, ui, sound) {
    this.time += dt
    const song = this.phrase
    if (song && ui.talk?.npc?.id !== song.id) this.phrase = null
    else if (song && this.time >= song.at) {
      const n = song.notes[song.index++]
      const tone = this.active.get(song.id)?.tones?.[n]
      if (tone) tone.start = this.time
      sound?.note(n)
      song.at += 0.43
      if (song.index === song.notes.length) this.phrase = null
    }
    const p = g.p,
      post = g.post.s
    for (const site of this.W.sites) {
      const d = Math.hypot(site.x - p.x, site.z - p.z)
      let view = this.active.get(site.id)
      if (d > 470) {
        if (view) {
          this.scene.remove(view.root)
          view.keeper?.dispose?.()
          view.ring?.geometry.dispose()
          this.active.delete(site.id)
        }
        continue
      }
      if (!view) view = this.raise(site)
      if (view.keeper) {
        const talk = ui.talk?.npc?.id === site.id
        view.completed.visible = !!post.helped[site.town]
        if (d < 90) {
          const yaw = d < 6 ? Math.atan2(p.x - site.x, p.z - site.z) - site.yaw : 0
          const r = view.keeper.root.rotation
          r.y += Math.atan2(Math.sin(yaw - r.y), Math.cos(yaw - r.y)) * Math.min(1, dt * 5)
          view.keeper.animate(dt, 0, { talk })
        }
      } else {
        if (view.tones)
          for (const { pulse, start, index } of view.tones) {
            const t = (this.time - start) / 0.94
            pulse.visible = t >= 0 && t < 1
            if (!pulse.visible) continue
            pulse.position.set((index - 1) * 0.56, 2.39 + (index - 1) * 0.43 + t * 0.78, 0)
            pulse.rotation.y = t * 3.7
            pulse.scale.setScalar(0.48 + 0.94 * Math.sin(t * 3.14) - 0.47 * t)
          }
        view.ring.visible = !post.landmarks[site.id] && ui.talk?.npc?.id !== site.id
        view.ring.position.y = view.ring.userData.home + 0.09 * Math.sin(this.time * 2)
        view.ring.rotation.y = this.time * 1.6
      }
    }
    if (this.partner !== post.partner) {
      if (this.friend) {
        this.scene.remove(this.friend.root)
        this.friend.dispose?.()
      }
      this.friend = null
      this.partner = post.partner
      this.tail = []
      if (this.partner) {
        const member = CREW[this.partner]
        this.friend = new Figure({ outfit: member.outfit, hair: member.hair, seed: stringSeed(member.name) })
        this.scene.add(this.friend.root)
      }
    }
    if (!this.friend) return
    const ob = g.s.onboard,
      r = this.friend.root,
      v = r.position
    if (ob) {
      const boat = this.W.vessel(ob.route, g.s.t, {}, ob.ship)
      v.set(boat.x + Math.cos(boat.yaw) * 1.25, boat.y, boat.z - Math.sin(boat.yaw) * 1.25)
      r.rotation.y = boat.yaw
      this.friend.animate(dt, 0, {})
      this.tail = []
      return
    }
    // Follow footsteps around bends rather than cutting through houses.
    const trail = this.tail
    if (trail.length === 0 || Math.hypot(p.x - v.x, p.z - v.z) > 24) {
      const spawn = this.W.resolve(p.x - Math.cos(p.yaw) * 1.6, p.z + Math.sin(p.yaw) * 1.6, 0.4)
      v.set(spawn.x, this.W.groundAt(spawn.x, spawn.z), spawn.z)
      trail.length = 0
      trail.push([p.x, p.z])
    }
    const last = trail[trail.length - 1]
    if (Math.hypot(p.x - last[0], p.z - last[1]) > 0.37) trail.push([p.x, p.z])
    if (trail.length > 28) trail.splice(0, trail.length - 28)
    const [x, z] = trail[0]
    const dx = x - v.x,
      dz = z - v.z,
      d = Math.hypot(dx, dz)
    const pace = trail.length > 5 ? Math.min(9, d / Math.max(0.001, dt), 2.5 + (trail.length - 5) * 1.2) : 0
    if (d > 0.015 && pace) {
      const pos = this.W.resolve(v.x + (dx / d) * pace * dt, v.z + (dz / d) * pace * dt, 0.38)
      v.x = pos.x
      v.z = pos.z
    }
    if (trail.length > 5 && (d < 0.23 || (trail.length > 12 && d < 0.6))) trail.shift()
    const yaw = Math.atan2(pace ? dx : p.x - v.x, pace ? dz : p.z - v.z) - r.rotation.y
    r.rotation.y += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * Math.min(1, dt * 8)
    const h = this.W.groundAt(v.x, v.z)
    const water = this.W.terrain.sample(v.x, v.z).water
    v.y = Math.max(h, water - 1.05)
    this.friend.animate(dt, pace, { swim: h < water - 1.05 })
  }
}
