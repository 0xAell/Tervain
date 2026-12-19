// Street-level models are streamed separately from roofs and silhouettes.
import * as THREE from 'three'
import { Kit, G, placeMatrix } from './kit.js'
import { buildMillrace } from './millrace.js'
import { quayWalk } from './quaywalk.js'
import { woodland } from './woodland.js'
import { hash } from '../sim/noise.js'
import { harbour, barrel } from './harbours.js'
import { shared } from './materials.js'

const ink = 0x273d40,
  timber = 0x5b3729,
  gold = 0xf4bc54,
  chalk = 0xf0e2b9,
  red = 0xc34930,
  jade = 0x1e6672
const leaves = {
  heartland: [0x225e45, 0x599443, 0x9daf37, 0xd2932e],
  fen: [0x235243, 0x4a763d, 0x739d5d, 0x69b888],
  fjord: [0x173941, 0x295755, 0x34796c, 0x82a662],
  highland: [0x233d49, 0x39656b, 0x4b8990, 0xd47555],
  desert: [0x235b4c, 0x33805a, 0x72943e, 0xa9bc43],
  ember: [0x4c3040, 0x903526, 0xc65a26, 0xdc8131],
  isle: [0x2b4350, 0x586678, 0x7e858a, 0xd2bbb0],
}
const tau = Math.PI * 2
const nursery = new Map()
function garden(k, o, S) {
  const c = leaves[S.name],
    pine = S.name === 'fjord' || S.name === 'highland'
  k.group(null, placeMatrix(o.x, o.y, o.z, o.kind * 1.317, o.size), () => {
    k.add('masonry', G.cyl(0.91, 1.07, 0.7, 8), S.base, [0, -0.32, 0])
    k.add('solid', G.cyl(0.97, 0.91, 0.14, 8), 0xb9aa85, [0, 0.37, 0])
    k.add('solid', G.cyl(0.83, 0.8, 0.069, 8), 0x624736, [0, 0.477, 0])
    if (o.kind !== 0) {
      const kind = pine
        ? 'spruce'
        : S.name === 'desert'
          ? 'palm'
          : S.name === 'fen'
            ? 'willow'
            : o.kind === 1
              ? 'birch'
              : 'oak'
      const autumn = o.kind === 1 && S.name === 'heartland'
      const tint = autumn ? [0x70473a, 0xad5227, 0xe48729, 0xf6c94e] : c
      const key = S.name + ':' + o.kind
      if (!nursery.has(key)) nursery.set(key, woodland(kind, true, tint, o.kind))
      const tree = nursery.get(key).clone()
      // The curb and garden collide as a single object. Anchor at soil level.
      k.add('canopy', tree, null, [0, 0.54, 0, 0, 0.704, 0.79, 0.704])
    }
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10,
        x = Math.sin(a) * 0.54,
        z = Math.cos(a) * 0.54
      k.add('solid', new THREE.IcosahedronGeometry(0.39), c[i % 3], [
        x,
        0.64,
        z,
        a,
        1.07,
        0.52 + hash(o.seed, i) * 0.67,
        1.06,
      ])
      if (i % 2 || !o.kind)
        k.add('solid', new THREE.OctahedronGeometry(0.117), [red, chalk, gold][Math.abs(o.seed % 3)], [
          x * 1.27,
          0.98,
          z * 1.27,
        ])
    }
  })
}

function house(k, b, S) {
  const h = b.h,
    w = b.w,
    d = b.d,
    f = d / 2 + 0.155
  const hue = [jade, red, 0x546131, 0x34556d][Math.floor(hash(b.x, b.z) * 4)]
  if (['round', 'tower', 'ruin', 'beacon', 'baths', 'cistern'].includes(b.roof)) return
  k.group(null, placeMatrix(b.x, b.base + (b.stilts || 0), b.z, b.yaw), () => {
    const box = (c, x, y, z, width, height, depth, roll = 0) =>
      k.add('solid', G.box(width, height, depth), c, [x, y, z, 0, 1, 1, 1, 0, roll])
    for (const side of [-1, 1]) {
      box(S.base, 0, 0.22, side * (d / 2 + 0.035), w + 0.19, 0.26, 0.17)
      box(S.trim, 0, h - 0.22, side * (d / 2 + 0.05), w + 0.56, 0.28, 0.23)
      box(S.trim, side * w * 0.5, h - 0.22, 0, 0.23, 0.29, d + 0.56)
      for (const q of [-1, 1]) {
        box(S.trim, q * w * 0.495, 0, side * d * 0.49, 0.26, h, 0.29)
        if (b.kind === 'landmark')
          for (let i = 0; i < h - 0.6; i += 1.7) box(S.base, q * w * 0.498, i, side * d * 0.5, 0.48, 0.65, 0.42)
      }
      box(S.base, side * 0.79, 0.16, f, 0.21, 2.23, 0.34)
      box(S.trim, side * 0.69, 0.19, f + 0.063, 0.109, 2.15, 0.14)
      box(S.trim, side * 0.65, 2.16, f, 0.17, 0.84, 0.16, side * 0.49)
    }
    box(S.base, 0, 2.36, f, 1.97, 0.24, 0.46)
    box(timber, 0, 2.17, f + 0.09, 1.47, 0.11, 0.23)
    box(ink, 0, 0.36, f + 0.049, 1.4, 0.128, 0.04)
    box(gold, 0.39, 1.01, f + 0.055, 0.1, 0.12, 0.14)
    const active = b.kind === 'landmark' || b.kind === 'warehouse'
    const dx = w * 0.5 - 0.71
    const ban = Math.min(5, h - 2.78)
    if (active && ban > 1)
      for (const q of [-1, 1]) {
        const x = q * (dx - (b.roof === 'keep' ? 2 : 0))
        box(ink, x, h - 0.77, f + 0.219, 1.68, 0.104, 0.15)
        k.add('cloth', G.box(1.36, ban, 0.046), jade, [x, h - 0.8 - ban, f + 0.25])
        k.add('solid', G.box(1.32, 0.105, 0.061), gold, [x, h - 0.8 - ban + 0.23, f + 0.254])
        k.add('solid', G.torus(0.344, 0.055, tau, 12), gold, [x, h - 0.92 - ban * 0.42, f + 0.35])
        k.add('solid', new THREE.OctahedronGeometry(0.244), chalk, [
          x,
          h - 0.92 - ban * 0.42,
          f + 0.35,
          0,
          0.73,
          1.82,
          0.46,
        ])
      }
    const floors = Math.min(3, Math.floor(h / 3)),
      count = Math.max(1, Math.floor(w / 3))
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * w) / count - w * 0.5
      for (let j = 0; j < floors; j++) {
        if (!j && Math.abs(x) < (b.roof === 'forge' ? 7.6 : 1.25)) continue
        const y = 1.2 + j * 3
        box(S.trim, x, y + 1.18, f - 0.072, 1.17, 0.13, 0.218)
        for (const q of [-1, 1]) box(hue, x + q * 0.6, y, f - 0.035, 0.28, 1.17, 0.097)
        if (j === 0 && i % 2 === 0) {
          box(timber, x, 0.86, f + 0.05, 1.34, 0.29, 0.4)
          for (let a = -2; a <= 2; a++)
            k.add('solid', new THREE.IcosahedronGeometry(0.23), a % 2 ? 0x719031 : 0x385732, [
              x + a * 0.22,
              1.22,
              f + 0.17,
            ])
          for (let a = -1; a < 2; a++)
            k.add('solid', new THREE.OctahedronGeometry(0.116), a ? red : gold, [x + a * 0.33, 1.39, f + 0.29])
        }
      }
    }
    // Side lights face the lanes. Warehouse shutters and hoist doors
    // also carry the heraldic blue of the packets out onto the quayside.
    const warehouse = b.kind === 'warehouse'
    const nz = Math.max(1, Math.floor(d / 3.5))
    if (warehouse || b.kind === 'house') {
      for (const side of [-1, 1]) {
        const x = side * (w / 2 + 0.092)
        if (warehouse) {
          box(S.trim, x, h * 0.5, 0, 0.19, 0.24, d + 0.2)
          box(S.base, x, 0.15, 0, 0.68, 0.32, d + 0.37)
          for (const q of [-1, 1]) {
            box(S.base, x, -3.91, q * (d * 0.5 - 0.52), 0.62, 4.06, 0.56)
            box(S.base, x, 0.1, q * (d * 0.5 - 0.52), 0.82, 0.48, 0.74)
          }
          if (S.name === 'heartland') {
            // Recessed, round-topped hatch at the foot of each store.
            for (const q of [-1, 1]) {
              const z = q * d * 0.235
              box(ink, x + side * 0.133, -3.7, z, 0.12, 2.32, 1.94)
              k.add('solid', new THREE.CylinderGeometry(0.97, 0.97, 0.12, 18).rotateZ(Math.PI / 2), ink, [
                x + side * 0.133,
                -1.38,
                z,
              ])
              for (let i = -3; i <= 3; i++) {
                const dz = i * 0.247
                box(timber, x + side * 0.2, -3.7, z + dz, 0.075, 2.22 + Math.sqrt(0.83 - dz * dz), 0.221)
              }
              for (const y of [-2.33, -1.45]) box(ink, x + side * 0.265, y, z, 0.084, 0.116, 1.88)
              for (let i = -4; i <= 4; i++) {
                const a = (i * Math.PI) / 9
                k.add('solid', new THREE.BoxGeometry(0.37, 0.247, 0.37), i ? 0xaf9d7f : chalk, [
                  x + side * 0.14,
                  -1.38 + 1.074 * Math.cos(a),
                  z + 1.074 * Math.sin(a),
                  0,
                  1,
                  1,
                  1,
                  a,
                ])
              }
              for (const q2 of [-1, 1])
                box(0xac987c, x + side * 0.14, -3.89, z + q2 * 1.077, 0.361, 2.52, 0.232)
            }
          }
        }
        for (let j = 0; j < floors; j++)
          for (let i = 0; i < nz; i++) {
            const z = ((i + 0.5) * d) / nz - d * 0.5,
              y = 1.2 + j * 3
            box(S.trim, x, y - 0.12, z, 0.24, 0.13, 1.32)
            box(S.trim, x, y + 1.18, z, 0.17, 0.12, 1.23)
            for (const q of [-1, 1]) box(warehouse ? jade : hue, x, y, z + q * 0.618, 0.095, 1.153, 0.316)
          }
      }
    }
    if (b.kind === 'house' && w > 4.9) {
      for (let i = -3; i <= 3; i++) {
        k.add('solid', G.box(0.35, 0.086, 1.1), i % 2 ? hue : chalk, [
          i * 0.35,
          2.634,
          f + 0.36,
          0,
          1,
          1,
          1,
          0.28,
        ])
        box(i % 2 ? hue : chalk, i * 0.35, 2.27, f + 0.88, 0.346, 0.256, 0.07)
      }
    } else if (b.kind === 'warehouse') barrel(k, -dx + 0.4, 0.1, f + 0.6)
    if (b.roof === 'gable' || b.roof === 'steep' || b.roof === 'slate') {
      const long = w >= d,
        span = long ? d : w
      const ht = span * (b.roof === 'steep' ? 0.85 : 0.55)
      if (long) box(S.trim, 0, h + ht - 0.16, 0, w + 1.18, 0.23, 0.32)
      else box(S.trim, 0, h + ht - 0.16, 0, 0.32, 0.23, d + 1.18)
    }
  })
}

export function district(W, town, S, mats) {
  const plan = W.plans[town.id]
  const k = new Kit()
  for (const o of plan.gardens) garden(k, o, S)
  for (const b of plan.buildings) house(k, b, S)
  harbour(k, plan, W, S)
  if (plan.orchard) quayWalk(k, plan, W)
  for (const p of plan.props)
    if (p.kind === 'lantern' && !W.surfaceAt(p.x, p.z)) {
      k.add('solid', G.cyl(0.171, 0.243, 0.37, 6), ink, [p.x, p.y - 0.02, p.z])
      k.add('solid', G.cyl(0.127, 0.134, 0.09, 6), gold, [p.x, p.y + 0.39, p.z])
      k.add('solid', G.cyl(0.14, 0.11, 0.124, 6), gold, [p.x, p.y + 2.78, p.z])
      k.add('solid', G.cyl(0.161, 0.196, 0.115, 6), ink, [p.x + 0.7, p.y + 2.43, p.z])
      k.add('solid', G.box(0.82, 0.074, 0.072), ink, [p.x, p.y + 2.26, p.z, 0, 1, 1, 1, 0, 0.59])
      if (hash(p.x, p.z) > 0.67) {
        k.add('cloth', G.box(0.47, 1.02, 0.071), S.roof[0], [p.x + 0.32, p.y + 1.43, p.z])
        k.add('solid', new THREE.OctahedronGeometry(0.148), gold, [p.x + 0.31, p.y + 2, p.z])
      }
    }
  const g = k.build(mats)
  g.name = 'district:' + town.id
  if (town.id === 'millrest')
    g.userData.turnMill = buildMillrace(
      g,
      plan.buildings.find((b) => b.type === 'mill'),
      mats,
    )
  return g
}

export function updateDistrict(group, game) {
  group.userData.turnMill?.(game, shared.time.value)
}
