// A capital can be read from the silhouette of its hall. The mechanism
// wakes after the runner earns that realm's seal, even after a reload.
import * as THREE from 'three'
import { G, Kit } from './kit.js'

const bronze = 0xa25d2c,
  brass = 0xf4b548,
  salt = 0xffe7a9,
  iron = 0x213442,
  gilt = 0xffd77a,
  sea = 0x116069
const halls = {
  wellcross: ['wells', 0x087378, 0x82e1d0],
  hoarhaven: ['salt', 0x184766, 0xaadbff],
  cinderholt: ['forge', 0x762b24, 0xff7627],
  aerie: ['winds', 0x285574, 0x99efeb],
  halcyra: ['oases', 0x047369, 0xffbe42],
  stiltwater: ['lanterns', 0x653847, 0xff9e42],
}
const tau = Math.PI * 2
const polar = (angle, r) => [Math.sin(angle) * r, Math.cos(angle) * r]

export function insignia(plan, town, mats) {
  const design = halls[town.id]
  if (!design) return
  const [name, color, light] = design
  const b = plan.buildings.find((b) => b.kind === 'landmark')
  const root = new THREE.Group()
  root.position.set(b.x, b.base + (b.stilts || 0), b.z)
  root.rotation.y = b.yaw
  const k = new Kit(),
    wheel = new Kit(),
    lit = new Kit()
  const isForge = name === 'forge',
    isKeep = name === 'wells'
  const y = b.h + (name === 'oases' ? 7.4 : isKeep ? 4.45 : 3.82),
    z = b.d * 0.5 + (isForge ? 1.05 : 1.59)
  const r = isKeep ? 3.64 : name === 'oases' ? 4.46 : 3.06
  const face = (kit, c, x, y, z, w, h, d, roll = 0) =>
    kit.add('solid', G.box(w, h, d), c, [x, y, z, 0, 1, 1, 1, 0, roll])
  const ring = (kit, c, r, d, z, p = 0, a = tau) =>
    kit.add('solid', G.torus(r, d, a, 44).rotateZ(p), c, [0, 0, z])
  const cap = (x, y, z, w) => {
    k.add('solid', G.cyl(0.75 * w, w, 0.52, 10), brass, [x, y, z])
    k.add('slate', G.cone(0.81 * w, w * 1.9, 10), color, [x, y + 0.5, z])
    k.add('solid', G.cyl(0.043, 0.161, 1.4, 7), brass, [x, y + 0.26 + w * 1.7, z])
    k.add('glow', new THREE.OctahedronGeometry(0.29), gilt, [x, y + 1.58 + w * 1.7, z])
  }
  const posts = isKeep ? 2 : 3
  for (const side of [-1, 1]) {
    face(k, color, side * 1.17, b.h * 0.66, z - 0.9, 0.66, y - b.h * 0.66, 0.91)
    face(k, brass, side * 1.17, b.h * 0.66, z - 0.423, 0.09, y - b.h * 0.66, 0.05)
    const x = side * (b.w * 0.5 - 1.42)
    for (let i = 0; i < posts; i++) {
      const x1 = x - i * side * 1.64
      face(k, color, x1, b.h - 1.34, z - 1.23, 0.22, 3.54 - i * 0.32, 0.55)
      face(k, brass, x1, b.h + 1.68 - i * 0.32, z - 1.23, 0.56, 0.34, 0.82)
    }
    // The canopy, two small hung lanterns and an open gateway remain
    // outside the interaction point of the steward.
    const dx = side * 2.6
    face(k, iron, dx, 3.38, z - 1.04, 0.24, 2.56, 0.26)
    face(k, brass, dx, 3.62, z - 1.04, 0.72, 0.16, 0.73)
    k.add('glow', G.cyl(0.367, 0.274, 0.86, 7), gilt, [dx, 3.77, z - 1.04])
    k.add('solid', G.cone(0.528, 0.42, 7), color, [dx, 4.59, z - 1.04])
    if (name === 'winds' || name === 'lanterns' || name === 'salt') {
      k.add('masonry', G.cyl(1.63, 1.82, 6.35, 10), name === 'winds' ? 0xecead7 : 0x7b5743, [x, b.h, -1.5])
      for (let j = 0; j < 7; j++) {
        const [ax, az] = polar((j * tau) / 7, 1.65)
        k.add('glass', G.cyl(0.24, 0.26, 2.44, 6), light, [ax + x, b.h + 3.14, az - 1.5])
      }
      cap(x, b.h + 6.32, -1.5, 2.22)
    }
    if (name === 'forge') {
      for (const a of [5.51, 6.1, 6.71])
        face(k, bronze, side * b.w * 0.3, b.h + a, -b.d * 0.25, 2.34, 0.21, 2.34)
      for (let i = 0; i < 21; i++) {
        const angle = i * 2.39
        lit.add('glow', new THREE.OctahedronGeometry(0.08 + i * 0.005), i % 3 ? light : gilt, [
          side * b.w * 0.3 + Math.cos(angle) * 1.12,
          b.h + 7 + (i % 7) * 0.84,
          Math.sin(angle) * 1.4 - b.d * 0.25,
        ])
      }
    }
  }
  if (name === 'oases') {
    // Turquoise ribs over the palace dome.
    for (let i = 0; i < 16; i++) {
      const arc = G.torus(b.w * 0.222, 0.089, Math.PI * 0.5, 20).rotateY((i * tau) / 16)
      k.add('solid', arc, brass, [0, b.h + 5, 0])
    }
    k.add('solid', G.cyl(0.097, 0.24, 4.05, 9), brass, [0, b.h + 11.5, 0])
    k.add('solid', G.torus(1.12, 0.167, Math.PI * 1.61, 22), brass, [0, b.h + 15.35, 0, 0, 1, 1, 1, 0, -0.95])
  }
  if (isKeep) {
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        const x = u * b.w * 0.5,
          z = v * b.d * 0.5
        for (const h of [b.h - 2, b.h + 3.45]) k.add('solid', G.cyl(2.37, 2.37, 0.32, 10), bronze, [x, h, z])
        cap(x, b.h + 7.9, z, 0.54)
      }
  }
  face(k, iron, 0, b.h - 0.19, b.d * 0.5 + 0.44, b.w + 0.9, 0.39, 0.74)
  face(k, brass, 0, b.h + 0.12, b.d * 0.5 + 0.44, b.w + 0.95, 0.118, 0.72)
  k.add('slate', G.gable(7.25, 2.55, 1.53), color, [0, 5.15, b.d * 0.5 + 0.48])
  face(k, brass, 0, 5.1, b.d * 0.5 + 1.65, 7.32, 0.13, 0.21)
  // Each seal has a different construction, visible from either side.
  ring(wheel, iron, r + 0.07, 0.268, 0)
  ring(wheel, brass, r, 0.139, 0.22)
  ring(wheel, brass, r * 0.65, 0.082, 0.055)
  const n = { wells: 12, salt: 6, forge: 8, winds: 5, oases: 16, lanterns: 8 }[name]
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n,
      [x0, y0] = polar(a, r)
    const [x, y] = polar(a, r * 0.62)
    face(wheel, i % 2 ? bronze : brass, 0, 0, 0, 0.18, r, 0.154, -a)
    if (isKeep) {
      face(wheel, sea, x0, y0, -0.09, 0.73, 0.38, 0.84, -a)
    } else if (name === 'salt') {
      for (const dir of [-1, 1]) face(wheel, salt, x, y, 0.01, 0.133, 1.26, 0.14, -a + dir * 0.91)
      wheel.add('solid', new THREE.OctahedronGeometry(0.45), light, [x0, y0, 0.12, 0, 1, 1, 1, 0, -a])
    } else if (name === 'winds') {
      wheel.add('solid', new THREE.OctahedronGeometry(1), i % 2 ? color : salt, [
        x,
        y,
        0.08,
        0,
        0.62,
        r * 0.59,
        0.178,
        0,
        0.31 - a,
      ])
    } else if (isForge) {
      face(wheel, bronze, x0, y0, 0, 1.16, 0.58, 0.7, -a)
      face(wheel, iron, x, y, 0, 0.36, 1.6, 0.35, -a)
    } else if (name === 'oases') {
      wheel.add('solid', G.cone(0.32, i % 2 ? 0.93 : 1.69, 5), i % 2 ? brass : salt, [
        x0,
        y0,
        0,
        0,
        1,
        1,
        1,
        0,
        -a,
      ])
    } else {
      wheel.add('glow', G.sphere(0.43, 8, 6), i % 2 ? light : 0xe76340, [x0, y0, 0.16, 0, 1, 1.35, 1])
      face(wheel, brass, x0, y0 - 0.04, 0.17, 1, 0.109, 0.98)
    }
  }
  wheel.add('solid', G.cyl(0.84, 1.03, 0.75, 9).rotateX(Math.PI / 2), color, [0, 0, -0.45])
  wheel.add('glow', new THREE.OctahedronGeometry(0.5), gilt, [0, 0, 0.32])
  for (let i = 0; i < 12; i++) {
    const [x0, y0] = polar((i * tau) / 12, r * 1.23)
    lit.add('glow', new THREE.OctahedronGeometry(0.243), light, [x0, y0 + y, z + 0.21])
  }
  const rotor = wheel.build(mats),
    lamps = lit.build(mats)
  rotor.position.set(0, y, z)
  lamps.visible = false
  root.add(k.build(mats), rotor, lamps)
  return {
    root,
    rotor,
    lamps,
    name,
    rate: { wells: 0.21, salt: 0.057, forge: -0.29, winds: 0.37, oases: 0.037, lanterns: -0.11 }[name],
  }
}

export function turnSeal(set, g, t) {
  const signed = g?.done('main_' + set.name)
  set.rotor.rotation.z = set.rate * t * (signed ? 1 : 0.17)
  set.lamps.visible = !!signed
}
