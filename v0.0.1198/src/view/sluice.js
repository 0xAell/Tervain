// The Upper Rill, in the local frame shared with the walkable causeway.
// The gate is controlled by the water rota. A damaged hub downstream can
// stop the mill while the sluice itself is still letting water through.
import { hash } from '../sim/noise.js'
import { G, Kit } from './kit.js'

const basalt = 0x45444a,
  limestone = 0xbbad92,
  cap = 0xe0c99c,
  cedar = 0x90472d,
  heartwood = 0x522e25,
  iron = 0x252d32,
  roof = 0x165160,
  enamel = 0x287f88,
  copper = 0xba6a38,
  brass = 0xf3bb57,
  red = 0xa33524
const pi = Math.PI
const box = (k, x, y, z, w, h, d, color, material = 'solid') =>
  k.add(material, G.box(w, h, d), color, [x, y, z])
const roll = (k, x, y, z, r, length, color) =>
  k.add('solid', G.cyl(r, r, length, 12), color, [x, y, z, 0, 1, 1, 1, 0, -pi / 2])

function lantern(k, x, y, z) {
  box(k, x, y, z, 0.42, 0.09, 0.42, iron)
  box(k, x, y + 0.09, z, 0.29, 0.43, 0.29, 0xffd889, 'glow')
  for (const a of [-0.16, 0.16])
    for (const b of [-0.16, 0.16]) box(k, x + a, y + 0.08, z + b, 0.034, 0.46, 0.034, iron)
  k.add('solid', G.cone(0.38, 0.29, 4), roof, [x, y + 0.53, z, pi / 4])
  k.add('solid', G.sphere(0.058), brass, [x, y + 0.84, z])
}

function passage(k, span) {
  // The depth below these timbers is still the original riverbed.
  box(k, 0, -0.43, 3, span * 2, 0.24, 3.78, heartwood)
  for (let i = -span * 2; i < span * 2; i++) {
    box(k, i * 0.5 + 0.25, -0.19, 3, 0.49, 0.19, 3.8, [0xa36442, 0xaf7048, 0x985d39, 0xb37a49][Math.abs(i) % 4])
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (9 + 6 * i)
      // The low wall repeats the marks on the gatehouse.
      box(k, x, -6.6, 0, 6.01, 6.87, 1.55, limestone)
      box(k, x, 0.27, 0, 6.01, 0.2, 1.74, cap)
      box(k, x, -1.65, 0.81, 6, 0.32, 0.13, basalt)
      box(k, x, -0.19, 0.9, 6, 0.25, 0.34, basalt)
      box(k, x, 0.45, 0, 6, 0.16, 0.75, iron)
      box(k, x, 0.61, 0, 6, 0.15, 0.83, cedar)
      const xp = side * (6 + i * 6)
      box(k, xp, -7, 0, 1.1, 8.01, 1.98, basalt)
      box(k, xp, 0.94, 0, 1.23, 0.29, 2.11, cap)
      box(k, xp, -5.6, 4.5, 0.6, 5.3, 0.62, heartwood)
      box(k, xp, -0.69, 2.97, 0.74, 0.34, 4.3, cedar)
      if (i % 2 === 1) lantern(k, xp, 1.23, 0)
    }
  }
  const z = 4.8
  for (let i = -12; i <= 12; i++) {
    box(k, i * 3, 0, z, 0.19, 1.01, 0.19, heartwood)
    box(k, i * 3, 1.01, z, 0.25, 0.08, 0.25, brass)
  }
  box(k, 0, 0.72, z, 72, 0.13, 0.16, cedar)
  box(k, 0, 0.34, z, 72, 0.08, 0.11, heartwood)
  box(k, 0, -0.24, z, 72, 0.29, 0.18, basalt)
}

// A red waymark on either bank faces the footpath. Keep the reeds and
// shingle outside the approaches so nothing hides the ends of the steps.
function shore(k, site, terrain) {
  const paving = [0x615959, 0x99836c, 0xd0ad80, 0x55534d, 0x807971]
  const plants = [0xb49344, 0xaec054, 0x507245, 0x858b3c, 0x47613a]
  const localHeight = (x, z) => {
    const p = site.point(x, z)
    return terrain.height(p.x, p.z) - site.deck
  }
  for (const side of [-1, 1]) {
    const rim = site.span * side
    const ground = localHeight(rim, 0)
    box(k, rim, ground - 0.65, 0, 1.4, 1.16, 1.43, basalt)
    box(k, rim, ground + 0.51, 0, 1.52, 0.2, 1.51, cap)
    k.add('solid', G.cyl(0.069, 0.119, 6), heartwood, [rim, ground + 0.71, 0])
    k.add('solid', G.sphere(0.19), brass, [rim, ground + 6.75, 0])
    roll(k, rim - 1.07, ground + 6.26, 0, 0.074, 2.14, brass)
    box(k, rim, ground + 3.73, 0, 1.61, 2.51, 0.11, red)
    for (const edge of [-0.73, 0.73]) box(k, rim + edge, ground + 3.73, 0, 0.053, 2.52, 0.12, brass)
    for (const face of [-1, 1]) {
      k.add('solid', G.torus(0.4, 0.075), brass, [rim, ground + 5.21, 0.105 * face])
      k.add('solid', G.box(0.45, 0.45, 0.11).translate(0, -0.225, 0), cap, [
        rim,
        ground + 4.47,
        0.109 * face,
        0,
        1,
        1,
        1,
        0,
        pi / 4,
      ])
    }
    for (let i = 0; i < 48; i++) {
      const rand = (n) => hash(i, n, 911 + side)
      const v = -83 + 164 * rand(0)
      if (v > -4 && v < 11) continue
      const u = side * (27 + rand(1) * 12)
      for (let j = 0; j < 4; j++) {
        const x = u + rand(8 * j + 2) * 3.6,
          z = v + rand(8 * j + 3) * 3.8
        const y = localHeight(x, z)
        const r = 0.2 + rand(8 * j + 4) * 0.94
        k.add('solid', G.sphere(1, 5, 4), paving[Math.floor(rand(8 * j + 5) * 5)], [
          x,
          y - 0.12,
          z,
          rand(8 * j + 6) * pi,
          r * 1.3,
          r * 0.75,
          r,
          0.22,
        ])
      }
      for (let j = 0; j < 9; j++) {
        const x = u + rand(40 + j) * 2.9,
          z = v + rand(50 + j) * 2.9
        const height = 0.73 + rand(60 + j) * 1.54
        k.add('solid', G.cone(0.123, height, 4), plants[j % 5], [
          x,
          localHeight(x, z) - 0.28,
          z,
          rand(70 + j) * pi * 2,
          1,
          1,
          1,
          0.32,
        ])
      }
    }
  }
}

function canopy(k) {
  for (const sign of [-1, 1]) {
    const x = sign * 5.2
    box(k, x, -7, 0, 2.1, 8.1, 2.6, basalt)
    box(k, x, 0.1, 0, 1.95, 6.64, 2.16, limestone)
    for (let j = 0; j < 7; j++) {
      box(k, x, 0.3 + j * 0.88, 0, 2.01, 0.068, 2.22, 0xa39883)
    }
    for (const [h, col] of [
      [0.1, cap],
      [0.45, basalt],
      [5.9, basalt],
      [6.26, cap],
      [6.62, cedar],
    ]) {
      box(k, x, h, 0, 2.36, 0.32, 2.5, col)
    }
    for (const side of [-1, 1]) {
      box(k, x, 1.06, 1.12 * side, 1.43, 4.6, 0.1, roof)
      box(k, x, 1.06, 1.18 * side, 0.96, 4.6, 0.08, enamel)
      for (const y of [1.24, 5.35]) box(k, x, y, 1.25 * side, 1.39, 0.09, 0.1, brass)
      k.add('solid', G.torus(0.45, 0.055), brass, [x, 4.24, 1.29 * side])
      k.add('solid', G.box(0.32, 0.32, 0.1).translate(0, -0.16, 0), brass, [
        x,
        4.24,
        1.33 * side,
        0,
        1,
        1,
        1,
        0,
        pi / 4,
      ])
      box(k, x, 2.28, 1.31 * side, 0.64, 0.11, 0.67, heartwood)
      lantern(k, x, 2.39, 1.46 * side)
    }
    k.add('solid', G.gable(2.96, 3.23, 1.38), roof, [x, 6.96, 0])
    box(k, x, 8.27, 0, 3.19, 0.14, 0.21, copper)
    k.add('solid', G.sphere(0.16), brass, [x, 8.49, 0])
    for (const z of [-1, 1]) box(k, sign * 4.19, -4, z * 0.42, 0.19, 10.56, 0.22, iron)
  }
  box(k, 0, 5.78, 0, 8.8, 0.43, 1.31, cedar)
  box(k, 0, 6.18, 0, 9.4, 0.18, 1.68, heartwood)
  k.add('solid', G.gable(9.13, 2.55, 0.91), roof, [0, 6.36, 0])
  for (const sign of [-1, 1]) box(k, 0, 6.33, 1.21 * sign, 9.27, 0.13, 0.15, copper)
  box(k, 0, 7.21, 0, 9.45, 0.16, 0.22, brass)
  for (let i = -4; i <= 4; i++) box(k, i, 5.48, 0, 0.18, 0.36, 1.57, heartwood)

  // Brass scale above the working pinion and the signed book beneath it.
  k.add('solid', G.torus(1.17, 0.075, pi, 24), brass, [0, 4.88, 1.01])
  for (let j = 0; j <= 10; j++) {
    const angle = (pi * j) / 10
    k.add('solid', G.box(0.052, 0.16, 0.075), cap, [
      Math.cos(angle) * 1.21,
      4.88 + Math.sin(angle) * 1.21,
      1.03,
      0,
      1,
      1,
      1,
      0,
      angle - pi / 2,
    ])
  }
  roll(k, -3.6, 4.86, 0, 0.19, 7.2, iron)
  for (const x of [-2.83, 2.83]) {
    roll(k, x - 0.41, 4.86, 0, 0.39, 0.82, copper)
    for (const offset of [-0.3, -0.14, 0.02, 0.18, 0.34]) roll(k, x + offset - 0.04, 4.86, 0, 0.4, 0.068, brass)
  }
  box(k, 0, -0.19, 1, 1.11, 1.12, 0.41, cedar)
  box(k, 0, 0.92, 1.05, 1.47, 0.15, 0.71, heartwood)
  for (const x of [-0.29, 0.29]) {
    box(k, x, 1.07, 1.1, 0.55, 0.037, 0.52, 0xffebc5)
    for (let i = 0; i < 5; i++) box(k, x, 1.108, 0.94 + 0.067 * i, 0.36, 0.008, 0.012, 0x603922)
  }
  k.add('solid', G.cyl(0.088, 0.088, 0.03), red, [0.39, 1.115, 1.23])
}

function mechanism(mats) {
  const screen = new Kit(),
    pinion = new Kit()
  for (let i = -6; i <= 6; i++) {
    box(screen, i * 0.61, -4, 0, 0.6, 5.12, 0.43, i % 2 ? cedar : 0x7c392a)
    if (i % 3 === 0) box(screen, i * 0.61, -3.98, 0, 0.112, 5.17, 0.55, iron)
  }
  for (const y of [-0.38, 0.7]) {
    box(screen, 0, y, 0, 8.1, 0.25, 0.62, iron)
    for (let i = -6; i <= 6; i++) pin(screen, i * 0.6, y + 0.12, 0.333, 0.052)
  }
  box(screen, 0, 1.06, 0, 8.05, 0.14, 0.64, copper)
  pinion.add('solid', G.torus(0.831, 0.091, 2 * pi, 24), brass, [0, 0, 0.09])
  pinion.add('solid', G.torus(0.516, 0.044, 2 * pi, 20), copper, [0, 0, 0.093])
  for (let i = 0; i < 16; i++) {
    const a = (i * pi) / 8
    pinion.add('solid', G.box(0.104, 0.171, 0.127), copper, [
      Math.cos(a) * 0.83,
      Math.sin(a) * 0.83,
      0.09,
      0,
      1,
      1,
      1,
      0,
      a - pi / 2,
    ])
    if (i % 2 === 0) pinion.add('solid', G.box(0.083, 0.83, 0.09), brass, [0, 0, 0.093, 0, 1, 1, 1, 0, a])
  }
  pin(pinion, 0, 0, 0.09, 0.21)
  const shutter = screen.build(mats)
  const wheel = pinion.build(mats)
  wheel.position.set(0, 4.88, 0.89)
  const cable = new Kit()
  for (const x of [-2.83, 2.83]) box(cable, x, -1, 0.386, 0.075, 1, 0.08, brass)
  const chains = cable.build(mats)
  chains.position.y = 4.86
  return { shutter, wheel, chains }
}

function pin(k, x, y, z, r) {
  k.add('solid', G.sphere(r, 8, 5), brass, [x, y, z])
}

export function upperSluice(site, mats, terrain) {
  const kit = new Kit()
  passage(kit, site.span)
  canopy(kit)
  shore(kit, site, terrain)
  const root = kit.build(mats)
  const { shutter, wheel, chains } = mechanism(mats)
  shutter.name = 'shutter'
  wheel.name = 'pinion'
  root.add(shutter, wheel, chains)
  root.position.set(site.origin.x, site.deck, site.origin.z)
  root.rotation.y = site.yaw
  let lift, last
  // Clock changes (including a rest or a fast journey) update the same
  // mechanism. On a real-time change, rotate the pinion as it takes up slack.
  root.userData.updateSluice = (game, time) => {
    const desired = game.post.mill().hasWater ? 1 : 0
    const dt = time - last
    lift =
      last == null || dt > 2 || dt < 0
        ? desired
        : lift + Math.sign(desired - lift) * Math.min(Math.abs(desired - lift), dt * 0.66)
    last = time
    shutter.position.y = lift * 3.72
    wheel.rotation.z = -shutter.position.y / 0.83
    chains.scale.y = 3.8 - shutter.position.y
    return lift
  }
  return root
}
