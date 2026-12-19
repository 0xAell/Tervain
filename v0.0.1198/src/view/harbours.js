// Cargo, pilot lights and the Wellcross tide clock. All pier coordinates
// share the shipwright's +z seaward frame from the navigation simulation.
import * as THREE from 'three'
import { G, placeMatrix } from './kit.js'
import { hash } from '../sim/noise.js'
import { pierSpacing } from '../sim/quay.js'
import { local } from '../sim/commons.js'

const beam = 0x573427,
  wood = 0x996242,
  straw = 0xdba863,
  enamel = 0x196168,
  coal = 0x263b40,
  bone = 0xf4e1b5,
  coral = 0xc44529
const tau = Math.PI * 2,
  inkBlue = 0x0e303b
export const CLOCK_FACES = [0, 3.64]
const polar = (i, n, r) => [Math.sin((tau * i) / n) * r, Math.cos((tau * i) / n) * r]
function cord(k, a, b, r = 0.035, col = beam) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
  const g = G.cyl(r, r, v.length(), 4)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()))
  k.add('solid', g, col, a)
}

export function barrel(k, x, y, z, size = 1) {
  k.group(null, placeMatrix(x, y, z, 0, size), () => {
    k.add('solid', G.cyl(0.49, 0.39, 0.5, 10), wood, [0, 0, 0])
    k.add('solid', G.cyl(0.39, 0.49, 0.48, 10), 0xa57146, [0, 0.5, 0])
    for (const [h, r] of [
      [0.08, 0.425],
      [0.41, 0.494],
      [0.78, 0.448],
      [0.93, 0.416],
    ])
      k.add('solid', G.cyl(r, r, 0.063, 10), coal, [0, h, 0])
    k.add('plank', G.cyl(0.36, 0.36, 0.058, 10), straw, [0, 0.96, 0])
    k.add('solid', G.cyl(0.05, 0.05, 0.045, 6), beam, [0.17, 1, 0.06])
  })
}
function box(k, x, y, z, s) {
  k.group(null, placeMatrix(x, y, z, 0.15, s), () => {
    k.add('plank', G.box(0.93, 0.89, 0.93), wood, [0, 0, 0])
    for (const b of [-1, 1]) {
      for (const a of [-1, 1]) k.add('solid', G.box(0.1, 0.92, 0.09), straw, [a * 0.441, 0, b * 0.438])
      k.add('solid', G.box(0.09, 0.945, 0.99), beam, [b * 0.29, 0, 0])
      k.add('solid', G.box(0.081, 1.17, 0.07), straw, [-0.41, 0.06, b * 0.458, 0, 1, 1, 1, 0, -0.77])
    }
  })
}
function tideClock(k) {
  k.group(null, placeMatrix(38, 0, 7, -1.8), () => {
    for (let i = 0; i < 47; i++) {
      const [x, z] = polar(i, 47, 5 + hash(i, 8) * 7)
      const h = 2.6 + hash(i, 6) * 4
      k.add('solid', new THREE.DodecahedronGeometry(1), [0x525860, 0x51493b, 0x6d665b, 0x594f42][i % 4], [
        x,
        -1.64,
        z,
        i,
        h * 0.65,
        h * 0.56,
        h * 0.46,
        0,
        i,
      ])
    }
    k.add('masonry', G.cyl(6, 8, 6.7, 14), 0x817366, [0, -3.9, 0])
    k.add('masonry', G.cyl(3, 4.5, 19, 16), 0xf1dbac, [0, 2.7, 0])
    k.add('solid', G.cyl(4.1, 4.3, 2.6, 16), coral, [0, 6.1, 0])
    k.add('solid', G.cyl(3.432, 3.65, 2.7, 16), coral, [0, 13.96, 0])
    for (let i = 0; i < 14; i++) {
      const r = 4.36 - i * 0.092,
        a = i * 0.55
      k.add('solid', G.box(0.8, 1.52, 0.31), inkBlue, [r * Math.sin(a), 4 + i * 1.17, r * Math.cos(a), a])
      k.add('solid', G.box(1.04, 0.14, 0.53), straw, [r * Math.sin(a), 3.96 + i * 1.17, r * Math.cos(a), a])
      k.add('glow', G.box(0.4, 0.91, 0.37), 0xffcf73, [r * Math.sin(a), 4.26 + i * 1.17, r * Math.cos(a), a])
    }
    k.add('solid', G.cyl(4.2, 3.28, 0.95, 16), coal, [0, 21.3, 0])
    for (let i = 0; i < 12; i++) {
      const [x, z] = polar(i, 12, 3.88)
      k.add('solid', G.cyl(0.07, 0.086, 1.2, 6), coal, [x, 22.25, z])
      if (i % 2 === 0) k.add('solid', G.cyl(0.15, 0.16, 4.22, 6), enamel, [x * 0.61, 22.25, z * 0.61])
    }
    k.add('solid', G.torus(3.88, 0.08, tau, 24).rotateX(-Math.PI / 2), coal, [0, 23.43, 0])
    k.add('glow', G.cyl(1.93, 1.93, 4.2, 12), 0xffdda0, [0, 22.25, 0])
    for (let i = 0; i < 3; i++) k.add('solid', G.cyl(2.16, 2.16, 0.124, 12), straw, [0, 23 + i * 1.17, 0])
    k.add('slate', G.cone(3.68, 3.91, 12), enamel, [0, 26.37, 0])
    k.add('solid', G.cyl(0.072, 0.13, 3.58, 6), straw, [0, 29.2, 0])
    for (let i = 0; i < 12; i++) {
      const u = i / 12,
        dy = 0.12 * Math.sin(u * tau)
      for (const up of [0, 1]) {
        const notch = Math.max(0, u - 0.64)
        k.add('cloth', G.box(0.31, 0.57 - notch, 0.052), i === 2 ? straw : coral, [
          0.155 + i * 0.292,
          31.51 + dy + up * (0.57 + notch),
          0.1 * Math.sin(u * 5),
        ])
      }
    }
    k.add('solid', G.sphere(0.18, 8, 6), straw, [0, 32.87, 0])
    // From each approach the keeper can read a full dial, even in the
    // dark. Headland animates the two pairs of brass hands in this frame.
    for (const a of CLOCK_FACES)
      k.group(null, placeMatrix(0, 0, 0, a), () => {
        k.add('solid', G.torus(2.08, 0.154, tau, 32), coal, [0, 18.12, 3.49])
        k.add('solid', G.torus(1.91, 0.134, tau, 32), straw, [0, 18.12, 3.58])
        k.add('solid', G.torus(1.69, 0.031, tau, 32), bone, [0, 18.12, 3.62])
        k.add('solid', G.cyl(2.08, 2.08, 0.96, 28).rotateX(Math.PI / 2), inkBlue, [0, 18.12, 2.63])
        for (let i = 0; i < 24; i++) {
          const [x, y] = polar(i, 24, i % 2 ? 1.57 : 1.45)
          k.add('glow', new THREE.OctahedronGeometry(i % 2 ? 0.043 : i % 6 ? 0.097 : 0.185), bone, [
            x,
            18.12 + y,
            3.65,
          ])
        }
        k.add('glow', G.sphere(0.17, 8, 5), straw, [0, 18.12, 3.93])
        for (const side of [-1, 1]) {
          k.add('solid', G.torus(0.91, 0.12, tau, 18), straw, [side * 1.05, 10.48, 4.1])
          k.add('solid', G.box(0.15, 1.64, 0.12), straw, [side * 1.05, 9.66, 4.16])
          k.add('solid', G.cyl(0.89, 0.89, 0.67, 16).rotateX(Math.PI / 2), enamel, [side * 1.05, 10.48, 3.46])
        }
      })
    k.add('solid', G.cyl(3.77, 3.89, 0.28, 16), straw, [0, 26.26, 0])
    k.add('solid', G.cyl(4.14, 4.29, 0.22, 16), straw, [0, 22.1, 0])
    k.add('solid', G.cyl(5.13, 5.28, 0.44, 16), coal, [0, 2.69, 0])
    k.add('solid', G.cyl(4.92, 5.19, 0.17, 16), straw, [0, 3.1, 0])
    k.group(null, placeMatrix(0, 0, 0, 3.12), () => {
      k.add('plank', G.box(1.57, 2.62, 0.34), enamel, [0, 3.27, 4.42])
      k.add('solid', G.box(1.78, 0.16, 0.68), beam, [0, 5.78, 4.42])
      for (const x of [-0.77, 0.77]) k.add('solid', G.box(0.16, 2.51, 0.37), beam, [x, 3.27, 4.42])
      k.add('solid', G.sphere(0.109), straw, [0.46, 4.49, 4.65])
    })
    for (const y of [5.97, 8.7, 13.88, 16.7, 20.9]) {
      k.add(
        'solid',
        G.torus(4.56 - ((y - 2.7) * 1.5) / 19, 0.067, tau, 32).rotateX(-Math.PI / 2),
        y > 20 ? coal : straw,
        [0, y, 0],
      )
    }
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11
      k.add('solid', G.box(0.25, 1.72, 0.26), enamel, [
        3.63 * Math.sin(a),
        20.34,
        3.63 * Math.cos(a),
        a,
        1,
        1,
        1,
        0.56,
      ])
    }
  })
}
function fishingDory(k, x, z, yaw, accent) {
  k.group(null, placeMatrix(x, 0, z, yaw), () => {
    // A narrow hull drawn up on the tideline.
    for (let i = -6; i <= 6; i++) {
      const width = 2.15 * (1 - 0.81 * (i / 6) ** 2)
      k.add('solid', G.box(width, 0.73 + 0.36 * (i / 6) ** 2, 0.7), i % 2 ? wood : beam, [0, -0.21, 0.67 * i])
      for (const side of [-1, 1])
        k.add('solid', G.box(0.1, 0.19, 0.75), accent, [
          side * width * 0.48,
          0.49 + 0.36 * (i / 6) ** 2,
          i * 0.67,
        ])
      if (i % 3 === 0)
        k.add('solid', G.box(width + 0.08, 0.076, 0.24), straw, [0, 0.7 + 0.36 * (i / 6) ** 2, 0.67 * i])
    }
    k.add('solid', G.cyl(0.048, 0.113, 7.8, 7), beam, [0, 0.37, 0.45])
    cord(k, [0, 8, 0.45], [0, 1, -4], 0.026, straw)
    cord(k, [0, 8, 0.45], [0, 1, 4], 0.026, straw)
    for (let i = 0; i < 10; i++) {
      const length = 0.29 + (9 - i) * 0.435
      k.add('cloth', G.box(0.056, 0.525, length), i === 2 || i === 8 ? accent : bone, [
        0.16,
        2.34 + 0.51 * i,
        1.16 - length * 0.5,
      ])
    }
    k.add('cloth', G.box(0.067, 0.46, 1.9), accent, [0, 7.68, -0.48])
  })
}

export function harbour(k, plan, W, style) {
  const s = plan.surfaces.find((s) => s.kind === 'pier')
  if (!s) return
  const tint = style.roof[0]
  k.group(null, placeMatrix(s.x, s.y, s.z, s.yaw), () => {
    for (const a of plan.cargo) {
      if (a.kind === 0) {
        box(k, a.x, 0, a.z, 1.02)
        box(k, a.x, 0.966, a.z, 0.7)
        barrel(k, a.x, 0, a.z + 1, 0.88)
      } else if (a.kind === 1) {
        barrel(k, a.x, 0, a.z)
        for (let j = 0; j < 3; j++)
          k.add('solid', G.torus(0.36 - j * 0.027, 0.049, tau, 12).rotateX(Math.PI / 2), straw, [
            a.x,
            0.06 + j * 0.081,
            a.z + 1,
          ])
      } else box(k, a.x, 0, a.z, 0.9)
    }
    const { n, pitch } = pierSpacing(s)
    for (const side of [-1, 1]) {
      const x = side * (s.hw - 0.2)
      for (let i = -n; i < n; i++) {
        const z = i * pitch
        // A line on every post puts recovery within a swimmer's reach.
        const end = x + side * 0.37
        cord(k, [x, 0.44, z], [end, 0.18, z], 0.054, straw)
        cord(k, [end, 0.18, z], [end, -s.y - 0.45, z], 0.047, straw)
        k.add('solid', G.cyl(0.11, 0.11, 0.32, 6), coral, [end, -s.y + 0.12, z])
        if (z > s.hd - 33) {
          const open = plan.surfaces.some(
            (g) =>
              g.kind === 'gangway' &&
              Math.hypot(
                g.x - (s.x + Math.cos(s.yaw) * x + Math.sin(s.yaw) * (z + pitch / 2)),
                g.z - (s.z - Math.sin(s.yaw) * x + Math.cos(s.yaw) * (z + pitch / 2)),
              ) < 2.5,
          )
          if (!open) cord(k, [x, 0.49, z], [x, 0.49, z + pitch], 0.041, straw)
          continue
        }
        const rope = (h) => [x, 0.52 - 0.68 * h * (1 - h), z + h * pitch]
        for (let j = 0; j < 3; j++) cord(k, rope(j / 3), rope((j + 1) / 3), 0.038, straw)
        k.add('solid', G.cyl(0.244, 0.244, 0.104, 8), straw, [x, 0.42, z])
        if ((i + n) % 6) continue
        k.add('solid', G.cyl(0.088, 0.137, 4.12, 6), beam, [x, 0.5, z])
        k.add('solid', G.cyl(0.16, 0.16, 0.19, 6), straw, [x, 4.55, z])
        k.add('solid', G.box(1.32, 0.116, 0.13), beam, [x + side * 0.43, 4.3, z])
        k.add('glow', G.cyl(0.21, 0.23, 0.54, 6), 0xffca67, [x + side * 0.87, 3.6, z])
        k.add('solid', G.cyl(0.25, 0.21, 0.14, 6), coal, [x + side * 0.87, 3.53, z])
        k.add('solid', G.cone(0.32, 0.25, 6), coal, [x + side * 0.87, 4.1, z])
        if (side === 1) {
          const line = (h) => [x * (2 * h - 1), 4.51 - 2.1 * h * (1 - h), z]
          for (let j = 0; j < 10; j++) {
            cord(k, line(j / 10), line((j + 1) / 10), 0.025, beam)
            const [xx, y] = line((j + 0.5) / 10)
            k.add('cloth', G.cone(0.26, 0.61, 4).rotateX(Math.PI), [enamel, bone, tint, straw][j % 4], [
              xx,
              y,
              z,
              Math.PI / 4,
              1,
              1,
              0.07,
            ])
          }
        }
      }
    }
  })
  if (plan.lantern)
    k.group(null, placeMatrix(s.x, 0, s.z, s.yaw), () => {
      tideClock(k)
      fishingDory(k, -13, -19, -0.96, tint)
      fishingDory(k, 12, -35, 1.12, enamel)
      fishingDory(k, -41, 8, 1.83, tint)
    })
  // Dunes outside both sides of the harbour mouth. Leave the paths and
  // landing surface clear, and ground every clump on the local heightfield.
  for (let i = 0; i < 128; i++) {
    const r = hash(i, s.x, 63),
      { x, z } = local(s, (5 + r * 41) * (i % 2 ? 1 : -1), -s.hd + hash(i, 12) * 59)
    const y = W.terrain.height(x, z)
    if (y < -0.3 || y > 5 || W.surfaceAt(x, z)) continue
    k.add('solid', new THREE.IcosahedronGeometry(1), [0x667274, 0x807561, 0x494747][i % 3], [
      x,
      y - 0.2,
      z,
      i,
      1.7 * r + 0.51,
      1.42 * r + 0.21,
      2.3 * r + 0.4,
      0.4,
      r,
    ])
    for (let j = 0; j < 6; j++) {
      const dx = (hash(i, j) - 0.5) * 2.6,
        dz = 1 + hash(j, i)
      k.add('solid', G.cone(0.153, 0.52 + r * 0.69, 4), [0xb9aa5a, 0x879044, 0x557348][j % 3], [
        x + dx,
        y - 0.16,
        z + dz,
        dx,
        1,
        1,
        1,
        0.28,
        dx * 0.5,
      ])
    }
  }
}
