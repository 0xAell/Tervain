// At conversation distance the cargo should explain a keeper's business.
// All the stock for one region is merged once and shared by its households.
import * as THREE from 'three'
import { G, placeMatrix } from './kit.js'
import { GOODS } from '../data/houses.js'

const wood = 0x8b4d2d,
  oak = 0x5b311d,
  dark = 0x372622,
  gold = 0xe4ab52,
  rope = 0xf7cc86
const teal = 0x174550,
  red = 0xb83b21,
  linen = 0xffe8b2,
  black = 0x1d302f
const bar = (k, x, y, z, w, h, d, c = wood, kind = 'solid') => k.add(kind, G.box(w, h, d), c, [x, y, z])
const rod = (k, x, y, z, r, h, c = gold) => k.add('solid', G.cyl(r, r, h, 8), c, [x, y, z])
const circ = (k, x, y, z, r, t, c = gold) => k.add('solid', G.torus(r, t, Math.PI * 2, 14), c, [x, y, z])

function twine(k, a, b, r, c = rope) {
  const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
  k.add(
    'solid',
    G.cyl(r, r, axis.length(), 5).applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
    ),
    c,
    a,
  )
}

function parcel(k, x, y, z, w, h, d, c, angle = 0) {
  k.group(null, placeMatrix(x, y, z, angle), () => {
    bar(k, 0, 0, 0, w, h, d, c)
    bar(k, 0, h * 0.78, 0, w + 0.01, 0.011, d + 0.01, dark)
    for (const side of [-1, 1]) bar(k, w * 0.31 * side, -0.002, 0, 0.037, h + 0.009, d + 0.012, rope)
    bar(k, 0, -0.003, 0, w + 0.013, h + 0.013, 0.024, rope)
    rod(k, 0.03, h + 0.01, 0.035, 0.049, 0.022, red)
  })
}

function scales(k) {
  rod(k, 0, 0, 0, 0.125, 0.044, black)
  rod(k, 0, 0.035, 0, 0.081, 0.056, gold)
  rod(k, 0, 0.08, 0, 0.023, 0.5, gold)
  k.add('solid', G.sphere(0.044, 8, 5), gold, [0, 0.595, 0])
  twine(k, [-0.3, 0.49, 0], [0.3, 0.552, 0], 0.016, gold)
  for (const side of [-1, 1]) {
    const x = 0.26 * side,
      y = 0.15 + side * 0.027
    k.add('solid', G.cyl(0.146, 0.11, 0.038, 10), gold, [x, y, 0])
    k.add('solid', G.cyl(0.126, 0.12, 0.011, 10), oak, [x, y + 0.038, 0])
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3
      twine(k, [x + 0.139 * Math.sin(a), y + 0.032, 0.139 * Math.cos(a)], [x, y + 0.371, 0], 0.005, dark)
    }
    if (side === -1) rod(k, x, y + 0.049, 0, 0.05, 0.081, black)
  }
}

function ledger(k) {
  bar(k, 0, 0, 0, 0.48, 0.023, 0.34, teal)
  for (const side of [-1, 1]) {
    const x = side * 0.11
    bar(k, x, 0.022, 0, 0.201, 0.021, 0.31, linen)
    for (let i = 0; i < 6; i++)
      bar(k, x, 0.043, i * 0.035 - 0.09, i % 3 ? 0.149 : 0.093, 0.003, 0.007, i === 0 ? red : oak)
  }
  rod(k, -0.33, 0, 0, 0.061, 0.074, black)
  rod(k, -0.33, 0.074, 0, 0.044, 0.032, gold)
  twine(k, [-0.33, 0.094, 0], [-0.2, 0.37, -0.107], 0.007, linen)
  k.add(
    'solid',
    new THREE.OctahedronGeometry(1),
    0xfef5d4,
    [-0.214, 0.343, -0.09, 0, 0.043, 0.142, 0.03, -0.35, -0.43],
  )
  bar(k, 0, 0.041, 0.066, 0.015, 0.007, 0.32, red)
  rod(k, 0.127, 0.047, 0.1, 0.035, 0.008, red)
}

function goods(k, kind) {
  const tint = GOODS[kind].color
  if (kind === 'linen' || kind === 'reed') {
    for (let i = 0; i < 3; i++) {
      const x = i < 2 ? (i - 0.5) * 0.233 : 0,
        y = i < 2 ? 0.111 : 0.312
      if (kind === 'linen') {
        const col = [tint, teal, red][i]
        k.add('solid', G.cyl(0.113, 0.113, 0.43, 12).rotateX(Math.PI / 2), col, [x, y, -0.215])
        circ(k, x, y, 0.22, 0.069, 0.009, linen)
        circ(k, x, y, 0.222, 0.033, 0.008, linen)
        circ(k, x, y, 0.071, 0.116, 0.011)
      } else for (let j = 0; j < 5; j++) circ(k, x, y, j * 0.054 - 0.11, 0.098, 0.029, j % 2 ? tint : rope)
    }
  } else if (kind === 'steel') {
    for (let i = 0; i < 6; i++) {
      const h = i < 3 ? 0 : i < 5 ? 1 : 2
      const x = i - [1, 3.5, 5][h]
      bar(k, x * 0.158, h * 0.09, 0, 0.154, 0.085, 0.429, i % 2 ? tint : 0xb1bbc1)
      bar(k, x * 0.158, h * 0.09 + 0.005, 0.1, 0.16, 0.089, 0.029, dark)
    }
  } else if (kind === 'salt') {
    for (let i = -1; i <= 1; i += 2) {
      k.add('solid', G.cyl(0.14, 0.112, 0.26, 10), i < 0 ? wood : teal, [i * 0.158, 0, 0])
      k.add('solid', new THREE.IcosahedronGeometry(0.139, 1), tint, [i * 0.158, 0.259, 0, 0, 1, 0.64, 1])
      rod(k, i * 0.158, 0.224, 0, 0.144, 0.021)
    }
  } else {
    for (let i = -1; i <= 1; i++) {
      const h = i === 0 ? 0.31 : 0.21,
        x = i * 0.205
      k.add('solid', G.cyl(0.085, 0.094, h, 8), tint, [x, 0, 0])
      k.add('solid', G.cyl(0.047, 0.085, 0.061, 8), tint, [x, h, 0])
      rod(k, x, h + 0.057, 0, 0.047, 0.061, teal)
      rod(k, x, h + 0.115, 0, 0.041, 0.027, rope)
      rod(k, x, 0.08, 0, 0.095, 0.067, i === 0 ? red : linen)
    }
  }
}

function canopy(k, tint) {
  // A shallow sag along the seams, then a rolled lip and scalloped edge.
  const fabric = (i) => (i % 2 === 0 ? tint : linen)
  const y = (z) => 2.38 - 0.23 * z + 0.136 * z * z
  for (let i = -5; i <= 5; i++) {
    const x = 0.302 * i,
      col = fabric(i)
    for (let j = 0; j < 5; j++) {
      const z = -1.25 + j * 0.47,
        dy = y(z + 0.47) - y(z)
      k.add('solid', G.box(0.303, 0.025, Math.hypot(0.47, dy) + 0.013), col, [
        x,
        y(z) + dy * 0.5,
        z + 0.235,
        0,
        1,
        1,
        1,
        Math.atan2(-dy, 0.47),
      ])
      if (i !== 5) twine(k, [x + 0.15, y(z) + 0.018, z], [x + 0.15, y(z + 0.47) + 0.018, z + 0.47], 0.012, tint)
    }
    bar(k, x, 2.113, 1.09, 0.302, 0.184, 0.032, col)
    k.add('solid', G.cyl(0.151, 0.151, 0.033, 12).rotateX(Math.PI / 2), col, [x, 2.113, 1.073])
    if (i % 2 === 0) {
      k.add('solid', new THREE.OctahedronGeometry(0.064), gold, [x, 2.112, 1.125, 0, 1, 1.38, 0.22])
      k.add('solid', G.sphere(0.027, 6, 4), gold, [x, 1.978, 1.088])
    }
  }
  twine(k, [-1.7, 2.3, 1.081], [1.7, 2.3, 1.081], 0.036, gold)
  for (const side of [-1, 1]) {
    const x = 1.477 * side
    rod(k, x, -0.66, -0.64, 0.083, 3.78, oak)
    rod(k, x, -0.54, 0.756, 0.075, 2.85, wood)
    for (const h of [0.04, 0.77, 1.86, 2.08, 2.19]) rod(k, x, h, 0.756, 0.082, 0.04)
    twine(k, [x, 1.71, 0.76], [x, 2.326, 0.185], 0.055, oak)
    twine(k, [x, 2.84, -0.64], [x, 2.24, 1.13], 0.053, wood)
    k.add('solid', G.sphere(0.1, 8, 4), gold, [x, 3.09, -0.64])
  }
}

export function freighthouse(k, tint, kind) {
  canopy(k, tint)
  for (let i = -5; i <= 5; i++)
    bar(k, 0.287 * i, -0.31, 0.637, 0.278, 1.15, 0.105, i % 2 ? wood : 0x82462b, 'plank')
  for (let i = -2; i <= 2; i++)
    bar(k, 0, 0.819, 0.426 + i * 0.134, 3.29, 0.094, 0.133, i % 2 ? wood : 0x995531, 'plank')
  for (const h of [0.09, 0.763]) bar(k, 0, h, 0.684, 3.12, 0.056, 0.059, gold)
  bar(k, 0, 0.344, 0.705, 3.01, 0.224, 0.052, tint)
  for (let j = -6; j <= 6; j++)
    k.add('solid', new THREE.OctahedronGeometry(0.063), gold, [0.21 * j, 0.456, 0.744, 0, 0.93, 1.14, 0.3])
  for (const sign of [-1, 1]) {
    bar(k, sign * 1.22, -0.59, 0.435, 0.179, 1.419, 0.193, oak, 'plank')
    bar(k, sign * 1.32, -0.29, -0.76, 0.271, 1.026, 0.22, oak)
  }
  bar(k, 0, 0.3, -1.056, 3.03, 0.509, 0.076, wood, 'plank')
  bar(k, 0, 0.796, -0.974, 3.12, 0.104, 0.312, oak)
  parcel(k, -0.985, 0.9, -0.968, 0.6, 0.37, 0.37, teal)
  parcel(k, -0.58, 0.9, -0.954, 0.36, 0.209, 0.305, tint, -0.06)
  parcel(k, 0.87, 0.9, -0.94, 0.74, 0.26, 0.358, 0xb88250)
  parcel(k, 1.03, 1.165, -0.94, 0.43, 0.224, 0.35, tint, 0.24)
  k.group(null, placeMatrix(0.965, 0.913, 0.493, -0.14), () => scales(k))
  k.group(null, placeMatrix(0.125, 0.913, 0.447, 0.21), () => ledger(k))
  k.group(null, placeMatrix(-0.944, 0.913, 0.435, 0.11), () => goods(k, kind))
  parcel(k, -0.49, 0.913, 0.402, 0.34, 0.128, 0.417, 0xc39258, 0.08)
  // A brass cage and oil lamp, hung clear of the keeper's face.
  rod(k, 1.243, 1.984, 0.231, 0.014, 0.316, black)
  rod(k, 1.243, 1.57, 0.231, 0.13, 0.045, black)
  k.add('glow', G.cyl(0.098, 0.106, 0.286, 7), 0xffd689, [1.243, 1.614, 0.231])
  k.add('solid', G.cone(0.162, 0.134, 8), teal, [1.243, 1.9, 0.231])
  for (let i = 0; i < 4; i++)
    rod(k, 1.243 + 0.107 * Math.cos(i * 1.57), 1.614, 0.231 + 0.107 * Math.sin(i * 1.57), 0.012, 0.31, black)
  rod(k, -1.487, 2.871, -0.64, 0.047, 1.7, black)
  k.add('solid', G.cone(0.128, 0.29, 6), gold, [-1.487, 4.56, -0.64])
  bar(k, -1.092, 3.629, -0.64, 0.79, 0.755, 0.053, tint, 'cloth')
  k.add('solid', new THREE.OctahedronGeometry(0.208), rope, [-1.082, 4.03, -0.584, 0, 1, 1.32, 0.24])
}
