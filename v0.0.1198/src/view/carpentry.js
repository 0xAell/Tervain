// A small, open-front wayhouse. The street game and the rooms share
// timber, cut stone, paint, character rigs and the goods at the counter.
import * as THREE from 'three'
import { Kit, G, placeMatrix } from './kit.js'
import { barrel } from './harbours.js'
import { hash } from '../sim/noise.js'

const oak = 0x653923,
  walnut = 0x3c251e,
  cedar = 0x995232,
  honey = 0xb6763f,
  brass = 0xe29b3a
const cream = 0xf9deb2,
  warm = 0xd6a268,
  blue = 0x1f5559,
  iron = 0x24313a,
  poppy = 0xad3420
export const dyes = {
  linen: 0xa83324,
  lamp: 0x225562,
  steel: 0x743538,
  glass: 0x53467f,
  salt: 0x107471,
  reed: 0x355f39,
}

class Joiner {
  k = new Kit()
  box(c, x, y, z, w, h, d, angle = 0, material = 'solid') {
    this.k.add(material, G.box(w, h, d), c, [x, y, z, angle])
  }
  peg(c, x, y, z, r, h, s = 1, n = 10, material = 'solid') {
    this.k.add(material, G.cyl(r * s, r, h, n), c, [x, y, z])
  }
  dot(c, x, y, z, r, s = 1, material = 'solid') {
    this.k.add(material, new THREE.IcosahedronGeometry(r), c, [x, y, z, 0, 1, s, 1])
  }
  stick(c, a, b, r) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    this.k.add(
      'solid',
      G.cyl(r, r, v.length(), 6).applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()),
      ),
      c,
      a,
    )
  }
  orient(x, y, z, yaw, f) {
    this.k.group(null, placeMatrix(x, y, z, yaw), f)
  }
  candle(x, y, z, n = 0.25) {
    this.peg(brass, x, y, z, 0.112, 0.048)
    this.peg(cream, x, y + 0.041, z, 0.055, n)
    this.dot(0xffd787, x, y + n + 0.123, z, 0.055, 2.11, 'glow')
  }
  flask(c, x, y, z, r) {
    this.peg(c, x, y, z, r, r * 1.9, 0.91, 8)
    this.peg(c, x, y + r * 1.88, z, r * 0.91, r * 0.45, 0.37, 8)
    this.peg(c, x, y + r * 2.31, z, r * 0.37, r * 0.74)
    this.peg(warm, x, y + r * 3, z, r * 0.351, r * 0.25)
    this.peg(cream, x, y + r * 0.52, z, r * 1.016, r * 0.84, 0.96, 8)
  }
  table(x, z, w, d) {
    this.box(walnut, x, 0.639, z, w - 0.18, 0.21, d - 0.12)
    this.box(cedar, x, 0.84, z, w, 0.12, d, 0, 'plank')
    this.box(honey, x, 0.942, z, w + 0.011, 0.024, d + 0.01)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const a = x + s * (w * 0.5 - 0.155),
          b = z + t * (d * 0.5 - 0.141)
        this.peg(oak, a, 0, b, 0.071, 0.78, 1.42, 8)
        this.peg(brass, a, 0.161, b, 0.088, 0.066, 1, 8)
      }
  }
  pile(x, y, z, c, spin) {
    this.orient(x, y, z, spin, () => {
      this.box(c, 0, 0, 0, 0.44, 0.092, 0.32)
      this.box(cream, 0.014, 0.012, 0.006, 0.415, 0.058, 0.321)
      this.box(brass, -0.16, 0.091, 0.016, 0.021, 0.004, 0.255)
      this.box(brass, 0.156, 0.091, 0.016, 0.021, 0.004, 0.255)
    })
  }
}

function room(b, tone) {
  // Foundation, stone shoes, sawn floorboards and projecting joists.
  b.box(walnut, 0, -0.61, 0, 11, 0.42, 7.94)
  b.box(oak, 0, -0.46, 0, 11.13, 0.16, 8.03)
  b.box(0xbb8449, 0, -0.481, 0, 11.2, 0.032, 8.08)
  for (let i = 0; i < 19; i++) {
    b.box(i % 3 ? 0xab693b : 0x975739, 0, -0.35, (i - 9) * 0.419, 10.93, 0.35, 0.408, 0, 'plank')
  }
  for (const s of [-1, 1]) {
    b.box(0xffcf90, s * 5.21, 0, 0, 0.21, 3.51, 7.76, 0, 'lime')
    b.box(walnut, s * 5.2, 3.41, 0, 0.42, 0.26, 7.91)
    for (const y of [0.04, 1.1, 2.93]) b.box(oak, s * 5.07, y, 0, 0.15, 0.16, 7.85)
    b.box(tone, s * 5.087, 0.16, 0, 0.13, 0.97, 7.8, 0, 'plank')
    for (const z of [-3.67, -0.67, 1.6, 3.7]) {
      b.box(walnut, s * 5.114, 0, z, 0.49, 3.52, 0.34)
      b.box(brass, s * 5.114, 0.26, z, 0.513, 0.062, 0.374)
      b.box(oak, s * 5.114, 3.23, z, 0.567, 0.17, 0.47)
    }
    b.box(oak, s * 3.45, -0.21, 3.87, 4.06, 0.36, 0.24)
    b.box(walnut, s * 3.51, 0.14, 3.86, 4.02, 0.099, 0.334)
    b.box(brass, s * 1.49, 0.235, 3.86, 0.116, 0.047, 0.31)
    b.stick(cedar, [s * 5.12, 3.19, -3.54], [s * 3.9, 3.19, 2.93], 0.067)
  }
  b.box(0xf9d08e, 0, 0, -3.78, 10.59, 3.95, 0.233, 0, 'lime')
  b.box(oak, 0, 0, -3.647, 10.6, 1.26, 0.16, 0, 'plank')
  for (const y of [0.04, 1.16, 3.81]) b.box(walnut, 0, y, -3.61, 10.73, 0.176, 0.26)
  for (const x of [-4.9, -2.18, 2.18, 4.9]) b.box(oak, x, 0, -3.59, 0.21, 3.92, 0.275)
  for (const q of [-1, 1]) {
    const x = q * 1.19
    // Deep mullions, sunlight, glazing and a pair of curtains tied back.
    b.box(oak, x, 1.41, -3.56, 1.82, 2.14, 0.25)
    b.box(0xffe1a2, x, 1.51, -3.396, 1.57, 1.94, 0.08, 0, 'glow')
    b.box(honey, x, 1.38, -3.446, 1.91, 0.173, 0.54)
    for (let i = -1; i <= 1; i++) b.box(cedar, x + i * 0.388, 1.485, -3.31, 0.061, 2.021, 0.073)
    for (let i = 0; i < 2; i++) b.box(cedar, x, 2.17 + i * 0.59, -3.286, 1.69, 0.064, 0.087)
    for (let i = 0; i < 3; i++) {
      b.stick(
        tone,
        [x + q * (0.791 - 0.154 * i), 3.51, -3.246],
        [x + q * (0.791 - 0.071 * i), 2.16, -3.214],
        0.139,
      )
      b.stick(
        tone,
        [x + q * (0.791 - 0.071 * i), 2.16, -3.214],
        [x + q * (0.8 - 0.131 * i), 1.494, -3.246],
        0.128,
      )
    }
    b.box(brass, x + q * 0.688, 2.12, -3.087, 0.49, 0.109, 0.078)
  }
  // Carpet, fringe, double border and a woven agreement of six diamonds.
  b.box(tone, 0, 0.004, 0.53, 5.73, 0.031, 4.23)
  for (const s of [-1, 1]) {
    for (const edge of [0, 0.203]) {
      b.box(cream, 0, 0.036, 0.53 + s * (1.962 - edge), 5.474, 0.01, 0.045)
      b.box(cream, s * (2.705 - edge), 0.036, 0.53, 0.046, 0.01, 3.944)
    }
    for (let i = -18; i <= 18; i++) b.box(warm, i * 0.15, 0.012, 0.53 + s * 2.18, 0.07, 0.03, 0.196)
    for (const z of [-1.335, 2.393])
      for (let i = 0; i < 13; i++) b.box(brass, (i + 0.5) * 0.2 * s, 0.041, z, 0.08, 0.014, 0.08, 0.785)
  }
  for (const size of [2.18, 1.99, 1.71, 0.87, 0.742]) {
    const j = [2.18, 1.99, 1.71, 0.87, 0.742].indexOf(size)
    b.box([warm, blue, tone, cream, blue][j], 0, 0.042 + j * 0.006, 0.53, size, 0.006, size, 0.785398)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    b.box(brass, Math.cos(a) * 0.78, 0.073, 0.53 + Math.sin(a) * 0.78, 0.2, 0.008, 0.2, a + 0.78)
  }
  for (let i = 0; i < 2; i++) b.box(cedar, 0, -0.32 - i * 0.19, 4.19 + i * 0.51, 2.85, 0.24, 0.51, 0, 'plank')
}

function hearth(b) {
  const x = -3.58
  b.box(0x857969, x, 0, -3.187, 2.05, 1.68, 0.992, 0, 'masonry')
  b.box(0xada082, x, 1.53, -3.283, 1.52, 2.84, 0.991, 0, 'masonry')
  b.box(0x4b3a2e, x, 4.32, -3.283, 1.73, 0.152, 1.185)
  b.box(walnut, x, 1.6, -3.113, 2.34, 0.17, 1.24)
  b.box(0x98775a, x, 0, -2.28, 2.07, 0.114, 0.88, 0, 'masonry')
  b.box(0x241621, x, 0.15, -2.65, 1.39, 1.093, 0.198)
  for (let i = -2; i <= 2; i++) {
    b.peg(iron, x + 0.251 * i, 0.14, -2.227, 0.037, 0.328)
    b.dot(0xffac33, x + 0.191 * i, 0.407 + hash(i, 3) * 0.23, -2.427, 0.157, 1.93, 'glow')
  }
  b.stick(iron, [x - 0.74, 0.323, -2.23], [x + 0.74, 0.323, -2.23], 0.046)
  b.candle(x - 0.71, 1.766, -2.78, 0.35)
  b.flask(blue, x + 0.754, 1.766, -2.782, 0.148)
  b.k.add('solid', G.torus(0.438, 0.069, Math.PI * 2, 18), brass, [x, 2.76, -2.711])
  b.stick(brass, [x, 2.216, -2.711], [x, 3.31, -2.711], 0.055)
  b.stick(brass, [x - 0.534, 2.76, -2.711], [x + 0.534, 2.76, -2.711], 0.055)
}

function lodge(b, tone) {
  const x = -4.039,
    z = 0.691
  b.box(oak, x, 0.29, z, 1.741, 0.312, 2.976, 0, 'plank')
  b.box(cream, x, 0.611, z, 1.58, 0.194, 2.846)
  b.box(0xffeac5, x, 0.825, z - 0.984, 1.217, 0.158, 0.53, -0.09)
  b.box(tone, x, 0.8, z + 0.414, 1.624, 0.123, 1.91)
  for (let i = 0; i < 3; i++)
    b.box(i === 1 ? brass : cream, x, 0.915, z + 0.739 + 0.151 * i, 1.64, 0.022, 0.054)
  for (const side of [-1, 1]) {
    b.box(walnut, x, 0.441, z + 1.468 * side, 1.687, 0.612 - 0.195 * side, 0.109)
    for (const j of [-1, 1]) {
      const px = x + j * 0.806,
        pz = z + 1.466 * side,
        y = 1.34 - 0.234 * side
      b.peg(oak, px, 0.024, pz, 0.093, y)
      b.dot(brass, px, y, pz, 0.145)
    }
  }
  b.peg(cedar, -4.08, 0.01, 2.922, 0.413, 0.65)
  b.candle(-4.064, 0.66, 2.945)
  b.pile(-4.58, 0.014, 3.233, tone, 0.45)
  b.pile(-4.51, 0.118, 3.239, cream, 0.17)
}

function desk(b, tone, stamps, proofs) {
  b.orient(4.131, 0, 0.477, -Math.PI / 2, () => {
    b.table(0, 0, 2.794, 1.391)
    b.pile(-0.93, 0.969, -0.294, tone, 0.24)
    b.pile(-0.93, 1.063, -0.293, cream, 0.074)
    b.pile(-0.938, 1.154, -0.286, blue, 0.031)
    b.candle(0.992, 0.97, -0.332, 0.434)
    b.box(poppy, 0, 0.97, 0.091, 1.13, 0.098, 0.834)
    for (const s of [-1, 1]) {
      b.box(cream, 0.263 * s, 1.047, 0.08, 0.513, 0.083, 0.78)
      for (let i = 0; i < 6; i++)
        b.box(
          i === 0 ? poppy : honey,
          s * 0.259,
          1.13,
          -0.14 + i * 0.087,
          i === 5 ? 0.173 : 0.355,
          0.005,
          0.014,
        )
    }
    b.peg(iron, 0.791, 0.978, 0.175, 0.118, 0.161)
    b.stick(cream, [0.791, 1.1, 0.175], [0.948, 1.58, 0.018], 0.025)
    b.dot(0xffecae, 1.007, 1.565, 0.018, 0.063, 2.3)
    b.box(walnut, 0, 1.56, -0.882, 2.89, 1.42, 0.166)
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 0.84,
        y = 1.926 + Math.floor(i / 3) * 0.656
      b.box(brass, x, y - 0.199, -0.783, 0.353, 0.356, 0.052)
      b.dot(proofs[i] ? tone : walnut, x, y, -0.707, 0.148)
    }
    if (stamps) b.peg(poppy, -0.701, 0.987, 0.292, 0.111, 0.09)
  })
  b.box(oak, 3.71, 0.05, 2.714, 1.85, 0.83, 1, 0, 'plank')
  b.box(cedar, 3.71, 0.881, 2.714, 1.917, 0.17, 1.047)
  for (const s of [-1, 1]) b.box(iron, 3.71 + s * 0.55, 0.057, 2.71, 0.162, 1.005, 1.086)
  b.box(brass, 3.71, 0.578, 3.26, 0.222, 0.313, 0.091)
}

function cupboard(b, good, tone) {
  const x = 3.503,
    z = -3.134
  b.box(oak, x, 0.1, z - 0.337, 2.28, 3.021, 0.176)
  for (const s of [-1, 1]) b.box(walnut, x + s * 1.1, 0.07, z, 0.164, 3.061, 0.872)
  for (let j = 0; j < 4; j++) {
    const y = 0.11 + 0.884 * j
    b.box(cedar, x, y, z, 2.426, 0.134, 0.88)
    if (j === 3) break
    for (let i = -2; i <= 2; i++) {
      const px = x + i * 0.385,
        h = y + 0.14,
        hue = [tone, blue, warm, cream, poppy][(i + j + 2) % 5]
      if (j === 0) {
        b.box(hue, px, h, z, 0.361, 0.47, 0.528)
        b.box(cream, px, h + 0.03, z + 0.24, 0.05, 0.471, 0.067)
      } else if (good === 'lamp' || good === 'glass') {
        b.flask(good === 'glass' ? (i % 2 ? 0x578db0 : 0x58b7af) : hue, px, h, z, 0.127 + hash(i, j) * 0.041)
      } else if (good === 'linen' || good === 'reed') {
        b.k.add('solid', G.cyl(0.17, 0.17, 0.594, 12).rotateX(Math.PI / 2), good === 'reed' ? warm : hue, [
          px,
          h + 0.196,
          z - 0.237,
        ])
        b.k.add('solid', G.torus(0.077, 0.026, Math.PI * 2, 10), good === 'reed' ? walnut : cream, [
          px,
          h + 0.196,
          z + 0.361,
        ])
      } else if (good === 'salt') {
        b.peg(warm, px, h, z, 0.158, 0.352, 0.77)
        b.dot(cream, px, h + 0.366, z, 0.154)
      } else
        for (let n = 0; n < 4; n++) b.box(n % 2 ? 0x687683 : iron, px, h + 0.128 * n, z, 0.315, 0.115, 0.522)
    }
  }
  b.candle(x + 0.72, 2.904, z)
  barrel(b.k, 3.047, 0, -1.88, 0.97)
  barrel(b.k, 4.253, 0, -1.717, 1.21)
}

export function wayhouse(mats, good, stamped, proofs) {
  const b = new Joiner(),
    tone = dyes[good]
  room(b, tone)
  hearth(b)
  lodge(b, tone)
  desk(b, tone, stamped, proofs)
  cupboard(b, good, tone)
  b.table(0, -2.47, 4.421, 1.73)
  b.candle(-1.927, 0.969, -2.92, 0.413)
  b.candle(-1.699, 0.969, -3.091, 0.271)
  b.pile(1.741, 0.967, -2.74, tone, -0.161)
  b.pile(1.78, 1.062, -2.71, blue, 0.21)
  b.box(tone, 0, 0.974, -2.451, 3.108, 0.018, 1.51)
  for (const s of [-1, 1]) b.box(brass, s * 1.44, 0.982, -2.451, 0.037, 0.021, 1.47)
  return b.k.build(mats)
}
export { Joiner }
