// The broken Concord Bell. The rings and notes are a second way to read
// the Charter. On a return trip the hall reflects the actual saved decision.
import * as THREE from 'three'
import { Kit, G, placeMatrix } from './kit.js'
import { meetingState, posts, stones } from '../sim/moot.js'

const tau = Math.PI * 2,
  half = Math.PI / 2
const brass = 0xe1a24b,
  gold = 0xffd377,
  light = 0xffdb83,
  iron = 0x222e3e,
  slate = 0x304355
const ash = 0x716966,
  marble = 0xe5d2ad,
  ink = 0x433028,
  copper = 0xa4592c,
  larch = 0x6a3929
const sea = 0x116d70,
  linen = 0xffedc5,
  wine = 0x9c3030
const flatRing = (r, t) => G.torus(r, t, tau, 64).rotateX(half)
const box = (k, m, c, x, y, z, w, h, d, yaw = 0, roll = 0) =>
  k.add(m, G.box(w, h, d), c, [x, y, z, yaw, 1, 1, 1, 0, roll])
const pipe = (k, c, r, y, h, base = r) => k.add('solid', G.cyl(r, base, h, 40), c, [0, y, 0])
const angle = (a, r) => [r * Math.sin(a), r * Math.cos(a)]

function floorOfMoot(k, height) {
  // Inlaid pavement follows the hill. It never floats above a step.
  const annulus = (lo, hi, c, raised = 0, s = 0, arc = tau) => {
    const m = new THREE.RingGeometry(
      lo,
      hi,
      Math.max(4, Math.ceil((64 * arc) / tau)),
      Math.max(1, Math.ceil(hi - lo)),
      s,
      arc,
    ).rotateX(-half)
    const p = m.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, 0.04 + raised + height(p.getX(i), p.getZ(i)))
    m.computeVertexNormals()
    k.add('paving', m, c)
  }
  annulus(0, 11.65, 0x7a6954)
  annulus(0.02, 4.5, 0x283b47, 0.02)
  for (const r of [2.4, 2.6, 4.52, 5.18, 10.4, 11.4]) annulus(r - 0.055, r + 0.055, brass, 0.034)
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32
    annulus(
      5.29,
      10.27,
      i % 4 === 0 ? 0xd8b585 : i % 2 ? 0xb39d83 : 0xbfa88a,
      0.018,
      a + 0.003,
      tau / 32 - 0.006,
    )
    annulus(10.52, 11.28, slate, 0.022, a + 0.002, tau / 32 - 0.004)
    for (let j = 0; j < 3; j++) annulus(10.6, 11.11 - (j ? 0.22 : 0), gold, 0.04, a + (j * tau) / 96, 0.009)
    if (i % 4 === 0) annulus(2.68, 5.16, marble, 0.043, a - 0.037, 0.074)
  }
}
function altar(k) {
  box(k, 'masonry', slate, 0, -0.65, 0, 3.54, 0.98, 1.97)
  box(k, 'solid', brass, 0, 0.28, 0, 3.58, 0.09, 2)
  box(k, 'masonry', marble, 0, 0.35, 0, 3.23, 0.56, 1.76)
  box(k, 'solid', iron, 0, 0.83, 0, 3.7, 0.16, 2.04)
  box(k, 'solid', gold, 0, 0.99, 0, 3.64, 0.044, 2)
  box(k, 'masonry', slate, 0, 1.03, 0, 3.84, 0.15, 2.2)
  for (const side of [-1, 1]) {
    box(k, 'solid', sea, 0, 0.36, side * 0.895, 1.18, 0.51, 0.08)
    box(k, 'solid', gold, 0, 0.36, side * 0.94, 0.54, 0.54, 0.06, 0, Math.PI / 4)
    k.add('solid', G.cyl(0.068, 0.068, 1.55, 10).rotateX(half), linen, [side * 1.14, 1.25, -0.78])
    for (const edge of [-1, 1]) k.add('solid', G.sphere(0.09), brass, [side * 1.14, 1.25, edge * 0.83])
  }
  box(k, 'solid', linen, 0, 1.19, 0, 2.31, 0.04, 1.53)
  for (let i = 0; i < 7; i++)
    box(k, 'solid', ink, -0.17 * (i % 3) * 0.5, 1.23, -0.55 + i * 0.117, 1.48 - 0.21 * (i % 3), 0.006, 0.024)
}
function frame(k) {
  for (const x of posts) {
    const dir = -Math.sign(x)
    box(k, 'masonry', ash, x, -1, 0, 1.8, 2.14, 1.64)
    box(k, 'masonry', marble, x, 1.1, 0, 1.42, 8.22, 1.2)
    for (const y of [0.84, 1.24, 6.07, 6.58, 8.44, 9.1]) {
      box(k, 'solid', slate, x, y, 0, 1.63, 0.28, 1.54)
      box(k, 'solid', gold, x, y + 0.12, 0, 1.66, 0.045, 1.56)
    }
    for (const side of [-1, 1]) {
      const z = side * 0.638
      box(k, 'solid', sea, x, 1.5, z, 0.88, 4.56, 0.065)
      for (const dx of [-0.47, 0.47]) box(k, 'solid', brass, x + dx, 1.45, z, 0.092, 4.72, 0.09)
      for (let j = 0; j < 3; j++) {
        box(k, 'solid', j === 1 ? brass : linen, x, 2.25 + j * 1.14, z * 1.08, 0.5, 0.5, 0.08, 0, Math.PI / 4)
      }
      box(k, 'plank', larch, x, 6.59, side * 0.5, 0.38, 3.87, 0.43, 0, -dir * 0.826)
      box(k, 'solid', brass, x + dir * 0.56, 7.15, side * 0.76, 0.14, 2.86, 0.1, 0, -dir * 0.827)
    }
    k.add('masonry', G.cyl(1.26, 1.06, 0.55, 8), marble, [x, 9.64, 0])
    k.add('slate', G.cone(1.44, 2.64, 8), sea, [x, 10.15, 0])
    k.add('solid', G.cone(0.21, 1.73, 8), brass, [x, 12.35, 0])
    k.add('glow', new THREE.OctahedronGeometry(0.24), gold, [x, 13, 0])
  }
  for (const side of [-1, 1]) box(k, 'plank', larch, 0, 9.03, side * 0.37, 13.6, 0.9, 0.56)
  for (const x of [-6.51, -3.4, -1.7, 0, 1.7, 3.4, 6.51]) {
    box(k, 'solid', iron, x, 8.94, 0, 0.34, 1.13, 1.48)
    for (const s of [-1, 1]) k.add('solid', G.sphere(0.115, 8, 6), gold, [x, 9.44, s * 0.755])
  }
  box(k, 'solid', brass, 0, 9.88, 0, 12.83, 0.14, 1.68)
  box(k, 'slate', slate, 0, 10, 0, 11.48, 0.23, 1.85)
  for (const z of [-0.37, 0.37]) {
    k.add('solid', G.torus(0.68, 0.145, tau, 24), brass, [0, 10.93, z])
    box(k, 'solid', iron, 0, 10.16, z, 0.12, 1.48, 0.13)
  }
}

function brokenBell(mats) {
  const k = new Kit()
  // A bell founder's section, revolved about the spindle. A wedge is
  // absent on both faces of the sound bow.
  const shell = (profile, c, start = 0, span = tau) => {
    const points = profile.map(([x, y]) => new THREE.Vector2(x, y))
    k.add('solid', new THREE.LatheGeometry(points, 52, start, span), c)
  }
  shell(
    [
      [1.45, -3.28],
      [1.33, -2.97],
      [1.22, -2.45],
      [1.15, -2],
      [0.99, -1.69],
      [0.51, -1.49],
      [0.33, -1.25],
      [0.01, -1.25],
    ],
    0xb46633,
  )
  const sides = [0.11, Math.PI + 0.11]
  for (const a of sides) {
    shell(
      [
        [2.34, -4.87],
        [2.43, -4.75],
        [2.44, -4.56],
        [2.24, -4.47],
        [1.95, -4.24],
        [1.6, -3.72],
        [1.41, -3.19],
      ],
      0xb9723c,
      a,
      Math.PI - 0.22,
    )
    shell(
      [
        [1.39, -3.19],
        [1.55, -3.73],
        [2.17, -4.55],
        [2.27, -4.87],
        [2.34, -4.87],
      ],
      0x542820,
      a,
      Math.PI - 0.22,
    )
    shell(
      [
        [2.45, -4.71],
        [2.46, -4.59],
      ],
      gold,
      a,
      Math.PI - 0.22,
    )
  }
  for (const [y, r, d] of [
    [-1.7, 0.97, 0.08],
    [-2.02, 1.145, 0.077],
    [-2.14, 1.16, 0.032],
    [-3.11, 1.37, 0.065],
    [-3.26, 1.43, 0.087],
  ])
    k.add('solid', flatRing(r, d), brass, [0, y, 0])
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12,
      [x, z] = angle(a, 1.28)
    box(k, 'solid', sea, x, -2.99, z, 0.52, 0.52, 0.13, a, Math.PI / 4)
    box(k, 'solid', gold, x, -2.91, z, 0.36, 0.36, 0.16, a, Math.PI / 4)
  }
  pipe(k, iron, 0.114, -4.82, 3.89)
  k.add('solid', G.sphere(0.42, 15, 10), iron, [0, -4.75, 0])
  k.add('solid', G.torus(0.52, 0.14, tau, 22), brass, [0, -0.83, 0])
  k.add('solid', G.torus(0.4, 0.115, tau, 22), iron, [0, -0.28, 0, half])
  const bell = k.build(mats)
  bell.position.y = 9.1
  return bell
}
function standingStone(k, source, h, mats, index) {
  const { x, z, color, yaw } = source
  const placement = placeMatrix(x, h, z, yaw + Math.PI)
  const desk = new Kit()
  k.group(null, placement, () => {
    box(k, 'masonry', ash, 0, -0.64, 0, 2.47, 1.15, 1.65)
    box(k, 'masonry', iron, 0, 0.5, 0, 1.95, 4.74, 1.33)
    for (const y of [0.48, 0.92, 4.48, 5.12]) {
      box(k, 'solid', brass, 0, y, 0, 2.16, 0.09, 1.49)
      box(k, 'solid', marble, 0, y + 0.09, 0, 2.18, 0.18, 1.55)
    }
    for (const s of [-1, 1]) {
      box(k, 'solid', color, 0, 1.21, s * 0.681, 1.56, 3.28, 0.053)
      for (const dx of [-0.8, 0.8]) box(k, 'solid', gold, dx, 1.22, s * 0.69, 0.045, 3.27, 0.065)
      k.add('solid', G.torus(0.53, 0.062, tau, 24), brass, [0, 3.24, s * 0.75])
      const count = index + 1
      for (let i = 0; i < count; i++)
        box(k, 'solid', linen, (i - count * 0.5 + 0.5) * 0.156, 2.03, s * 0.74, 0.081, 0.37, 0.05)
    }
    box(k, 'masonry', slate, 0, 5.4, 0, 1.69, 0.49, 1.22)
    k.add('solid', G.cyl(0.74, 0.38, 0.35, 10), brass, [0, 5.88, 0])
    k.add('solid', G.torus(0.14, 0.04), gold, [0, 5.66, 0])
  })
  desk.add('glow', G.sphere(0.46, 8, 7), light, [0, 6.25, 0, 0, 1, 1.36, 1])
  desk.add('glow', new THREE.OctahedronGeometry(0.42), gold, [0, 3.24, 0.78])
  const group = new THREE.Group()
  group.applyMatrix4(placement)
  const flame = desk.build(mats)
  group.add(flame)
  const notes = []
  for (const dx of [-0.44, 0, 0.44]) {
    const part = new Kit()
    part.add('glow', G.sphere(0.125, 7, 5), light, [dx, 1.6, 0.79])
    const n = part.build(mats)
    notes.push(n)
    group.add(n)
  }
  return { source, group, flame, notes }
}
function reading(color, mats, style) {
  const k = new Kit()
  // A single crown, six independent pendants or the keys of the seventh chair.
  const n = [1, 6, 7][style]
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n,
      rad = style === 0 ? 0.9 : 1.76
    const [x, z] = angle(a, rad)
    k.group(null, placeMatrix(x, 0, z, a), () => {
      if (style === 2) {
        k.add('glow', G.torus(0.245, 0.041, tau, 16), color, [0, 3.22, 0])
        box(k, 'solid', gold, 0, 2.31, 0, 0.081, 0.74, 0.08)
        box(k, 'glow', gold, 0.087, 2.39, 0, 0.2, 0.08, 0.078)
        box(k, 'glow', gold, 0.062, 2.52, 0, 0.142, 0.079, 0.079)
      } else if (style === 1) {
        k.add('glow', new THREE.OctahedronGeometry(0.32), color, [0, 2.94, 0, 0, 0.72, 1.59, 0.72])
      } else {
        k.add('glow', G.torus(0.7, 0.035, tau, 24), color, [0, 2.93, 0])
        for (let j = 0; j < 8; j++)
          box(k, 'glow', gold, 0, 2.93, 0, 0.08, j % 2 ? 0.44 : 0.86, 0.049, 0, (j * tau) / 8)
      }
    })
  }
  k.add('glow', flatRing(style === 0 ? 1 : 1.76, 0.025), color, [0, 2.26, 0])
  return k.build(mats)
}

export class MootHall {
  constructor(world, mats) {
    const o = world.objectById.moot_stone
    const root = (this.root = new THREE.Group())
    root.name = 'The broken Concord Bell'
    root.position.set(o.x, o.y, o.z)
    const height = (x, z) => world.terrain.height(o.x + x, o.z + z) - o.y
    const k = new Kit()
    floorOfMoot(k, height)
    frame(k)
    altar(k)
    this.bell = brokenBell(mats)
    root.add(this.bell)
    this.stones = stones.map((s, i) => {
      const p = standingStone(k, s, height(s.x, s.z), mats, i)
      const seal = new Kit()
      seal.add('solid', G.cyl(0.114, 0.132, 0.038, 12), s.color, [(i - 2.5) * 0.298, 1.245, 0.48])
      seal.add('glow', G.cyl(0.04, 0.04, 0.028, 8), gold, [(i - 2.5) * 0.298, 1.275, 0.48])
      p.token = seal.build(mats)
      root.add(p.group, p.token)
      return p
    })
    root.add(k.build(mats))
    this.choices = ['written', 'amended', 'common'].map((key, i) => {
      const group = reading([0xbee6ff, 0x8afbea, 0xffd269][i], mats, i)
      root.add(group)
      return { group, key }
    })
    this.wake = null
  }

  update(game, time) {
    const ended = game?.done('main_moot')
    if (ended) this.wake ??= time
    else this.wake = null
    const age = ended ? Math.max(0, time - this.wake) : 0
    this.bell.rotation.z = ended
      ? 0.36 * Math.exp(-age * 0.17) * Math.sin(age * 2.25)
      : 0.016 * Math.sin(time * 0.63)
    this.bell.rotation.y = 0.12 + 0.025 * Math.sin(time * 0.56)
    for (const [i, stone] of this.stones.entries()) {
      const state = game && meetingState(game, stone.source)
      stone.token.visible = stone.flame.visible = !!state?.signed
      stone.flame.scale.y = 1 + 0.011 * Math.sin(time * 7 + i)
      stone.notes.forEach((n, j) => (n.visible = !!state?.notes[j]))
    }
    for (const { key, group } of this.choices) {
      group.visible = !!ended && !!game.s.flags[key]
      if (group.visible) {
        group.rotation.y = time * 0.23
        group.position.y = 0.099 * Math.sin(time * 1.64)
        group.scale.setScalar(1 - Math.exp(-age * 2.76))
      }
    }
  }
}
