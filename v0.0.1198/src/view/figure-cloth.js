// Travel gear. The shoulders take the load of the bag. Below it the mantle is
// free to swing in two sections, independently of the weighted scarf ends.
import { tint, mix } from './figure-mesh.js'

const brass = 0xf1ba64,
  hide = 0x784024,
  edging = 0xc88545
const scarf = 0xe14621,
  sun = 0xff8c32

function mantle(m, chest, look) {
  const { hero, job, width, coat } = look
  const train = m.joint('train', chest, 0, 1.08, -0.18)
  const hem = m.joint('hem', train, 0, 0.772, -0.238)
  const blue = hero ? 0x326273 : job === 'warden' ? 0x30496b : coat
  const binding = hero ? 0xd69a4c : look.trim
  // Broad shoulders, box pleats, then a hand-cut and twice-bound hem.
  const rows = [
    [1.499, 0.159, 0.082, chest, 0.85],
    [1.432, 0.279, 0.135, chest, 1.25],
    [1.278, 0.244, 0.169, chest, 1.04],
    [1.036, 0.234, 0.19, [chest, train, 0.28], 0.82],
    [0.825, 0.264, 0.234, [train, hem, 0.2], 0.99],
    [0.622, 0.302, 0.271, hem, 1.06],
    [0.592, 0.306, 0.28, hem, 0.56],
    [0.578, 0.309, 0.284, hem, 1, binding],
    [0.56, 0.311, 0.289, hem, 1, blue],
    [0.552, 0.312, 0.292, hem, 1, binding],
    [0.528, 0.316, 0.3, hem, 0.54],
  ]
  const pleats = [
    -0.02, 0.001, 0.025, -0.009, -0.026, 0.008, 0.018, -0.026, -0.012, 0.02, 0.011, -0.017, -0.028, 0.015,
    0.019, -0.008, -0.018,
  ]
  let prev
  for (const [y, r, back, bone, value, colour] of rows) {
    const start = m.xyz.length / 3
    const drape = Math.min(1, (1.5 - y) * 1.1)
    for (let i = 0; i < pleats.length; i++) {
      const k = (i / (pleats.length - 1)) * 2 - 1
      const fold = pleats[i] * (0.4 + drape)
      const rise = (k * k * 0.09 - k * 0.04 + fold * 0.59) * drape * drape
      const z = -back + fold + k * k * (0.079 + 0.012 * drape)
      const wear = y < 0.64 ? 0.9 + 0.21 * Math.sin(i * 2.91 + y * 13) : 1
      const shade = value * wear * (0.99 - fold * 7.2)
      m.point(bone, tint(colour || blue, shade), k * r * width, y + rise, z)
    }
    if (prev != null) m.bridge(prev, start, pleats.length, false)
    prev = start
  }
  // Copper piping on the edges, secured under the shoulder clasp.
  for (const s of [-1, 1]) {
    let prev
    for (const [y, r, back, bone] of rows) {
      const d = Math.min(1, (1.5 - y) * 1.1)
      const fold = (s < 0 ? pleats[0] : pleats.at(-1)) * (0.4 + d)
      const start = m.point(
        bone,
        binding,
        s * r * width,
        y + (0.09 - s * 0.04 + fold * 0.59) * d * d,
        -back + fold + 0.075 + 0.012 * d,
      )
      m.point(
        bone,
        binding,
        s * (r - 0.009) * width,
        y + (0.085 - s * 0.04 + fold * 0.59) * d * d,
        -back + fold + 0.065 + 0.012 * d,
      )
      if (prev != null) m.bridge(prev, start, 2, false)
      prev = start
    }
  }
}

function pack(m, chest) {
  const bag = m.joint('bag', chest, 0.094, 1.257, -0.21)
  // The strap crosses front and back and disappears under the collar.
  const strap = [
    [-0.183, 1.365, -0.162],
    [-0.168, 1.476, -0.083],
    [-0.155, 1.479, 0.078],
    [-0.103, 1.361, 0.148],
    [0.025, 1.219, 0.147],
    [0.174, 1.057, 0.073],
  ]
  function leather(a, b) {
    const z = a[2] < 0 ? -0.007 : 0.007
    const start = m.point(chest, hide, a[0] - 0.028, a[1], a[2])
    m.point(chest, hide, a[0] + 0.028, a[1], a[2])
    m.point(chest, hide, b[0] - 0.028, b[1], b[2])
    m.point(chest, hide, b[0] + 0.028, b[1], b[2])
    m.bridge(start, start + 2, 2, false)
    for (const s of [-1, 1])
      m.tube(
        chest,
        edging,
        [a[0] + s * 0.026, a[1], a[2] + z],
        [b[0] + s * 0.026, b[1], b[2] + z],
        0.004,
        0.004,
        4,
      )
  }
  for (let i = 1; i < strap.length; i++) leather(strap[i - 1], strap[i])
  leather(strap[0], [-0.01, 1.238, -0.224])
  m.bead(chest, brass, -0.102, 1.354, 0.152, 0.032, 0.032, 0.009, 8)
  m.bead(chest, 0x315668, -0.102, 1.354, 0.161, 0.016, 0.016, 0.005, 6)
  m.place([0.085, 1.13, -0.239], [0.04, 0.079, -0.115], () => {
    // A tooled hide case with side gussets, double keepers and a rolled chart.
    m.loft(
      bag,
      hide,
      [
        [-0.14, 0.121, 0.05],
        [-0.114, 0.155, 0.066],
        [0.065, 0.156, 0.069],
        [0.105, 0.139, 0.053],
      ],
      10,
    )
    m.box(bag, 0x99502b, 0, -0.037, -0.042, 0.278, 0.158, 0.057)
    m.loft(bag, 0x65311d, [
      [-0.052, 0.057, 0.014, -0.074],
      [-0.012, 0.142, 0.027, -0.061],
      [0.085, 0.154, 0.05, -0.038],
      [0.111, 0.125, 0.054, -0.014],
    ])
    m.loft(bag, 0xb56532, [
      [-0.043, 0.055, 0.013, -0.083],
      [-0.004, 0.139, 0.021, -0.073],
      [0.08, 0.149, 0.04, -0.056],
      [0.109, 0.127, 0.052, -0.031],
    ])
    for (const s of [-1, 1]) {
      m.tube(bag, edging, [s * 0.13, -0.01, -0.088], [0, -0.056, -0.099], 0.004, 0.005, 4)
      m.box(bag, 0x5a321f, s * 0.101, -0.038, -0.085, 0.025, 0.173, 0.017)
      m.box(bag, brass, s * 0.101, -0.052, -0.096, 0.038, 0.028, 0.009)
      m.box(bag, hide, s * 0.101, -0.052, -0.102, 0.021, 0.013, 0.006)
      m.bead(bag, brass, s * 0.101, 0.006, -0.099, 0.007)
    }
    // Short, uneven lengths of saddle stitch along the lower seam.
    for (let k = -5; k <= 5; k++) {
      const x = k * 0.021
      m.box(bag, k % 3 ? 0xd39758 : 0xa97545, x, -0.103 + 0.0015 * Math.sin(k), -0.072, 0.013, 0.003, 0.003)
    }
    m.bead(bag, 0x562918, 0, -0.039, -0.096, 0.041, 0.043, 0.009, 8)
    m.bead(bag, brass, 0, -0.039, -0.107, 0.031, 0.033, 0.007, 8)
    m.bead(bag, 0x9f3925, 0, -0.039, -0.115, 0.018, 0.019, 0.004, 8)
    m.tube(bag, 0xdfbd7b, [-0.199, 0.145, -0.027], [0.2, 0.145, -0.027], 0.046, 0.044, 9, 0xf2d391)
    for (const s of [-1, 1]) {
      m.tube(bag, hide, [s * 0.078, 0.145, -0.027], [s * 0.109, 0.145, -0.027], 0.051, 0.051, 9)
      m.tube(bag, 0x6e4229, [s * 0.198, 0.145, -0.027], [s * 0.201, 0.145, -0.027], 0.028, 0.028, 9)
      m.tube(bag, 0xf2d391, [s * 0.201, 0.145, -0.027], [s * 0.204, 0.145, -0.027], 0.017, 0.017, 9)
    }
  })
}

function neckerchief(m, chest) {
  // Three biased folds and a knotted, forked tail. The bias keeps the neck
  // clear and the warm stripe visible even from a high follow camera.
  m.place([0, 1.487, 0], [0.09, -0.08, -0.118], () => {
    m.loft(
      chest,
      0xa62318,
      [
        [-0.048, 0.183, 0.171],
        [-0.014, 0.205, 0.177, 0, 0, scarf],
        [0.035, 0.166, 0.155],
      ],
      12,
    )
  })
  m.place([0, 1.518, 0], [-0.126, 0.04, 0.108], () => {
    m.loft(
      chest,
      scarf,
      [
        [-0.041, 0.167, 0.145],
        [-0.016, 0.201, 0.175, 0, 0, sun],
        [0.001, 0.18, 0.158],
        [0.035, 0.168, 0.148, 0, 0, 0xf25521],
      ],
      12,
    )
  })
  m.loft(
    chest,
    scarf,
    [
      [1.518, 0.161, 0.145, -0.008],
      [1.564, 0.159, 0.141, -0.006, 0, 0xea4220],
      [1.579, 0.136, 0.13, -0.011, 0, 0xff7527],
    ],
    12,
  )
  m.bead(chest, 0xdb3618, -0.144, 1.502, -0.107, 0.081, 0.059, 0.067, 8)
  const tail = m.joint('scarf', chest, -0.148, 1.515, -0.138)
  const tip = m.joint('fringe', tail, -0.262, 1.306, -0.259)
  for (const side of [0, 1]) {
    let prev
    for (const t of [0, 0.21, 0.39, 0.56, 0.74, 0.795, 0.84, 0.88, 0.925, 1]) {
      const length = t * (side ? 0.44 : 0.6)
      const bone = t < 0.21 ? chest : t < 0.39 ? [chest, tail, 0.77] : t < 0.6 ? [tail, tip, 0.35] : tip
      const x = -0.146 - (0.28 + side * 0.22) * length - 0.037 * Math.sin(5 * length) - side * 0.046 * t
      const z = -0.141 - 0.265 * (1 - Math.exp(-6 * length)) + side * 0.055 * t
      const y = 1.528 - length
      const r = mix(0.05, 0.038, t) * (side ? 0.79 : 1)
      const col = t === 0.795 || t === 0.88 ? 0xffbd51 : side ? 0xc83715 : scarf
      const start = m.point(bone, tint(col, 0.77), x - r, y - 0.009, z + 0.01)
      m.point(bone, tint(col, 1.38), x, y + (t === 1 ? 0.05 : 0.012), z - 0.01)
      m.point(bone, col, x + r, y + 0.02, z + 0.008)
      if (prev != null) m.bridge(prev, start, 3, false)
      prev = start
    }
  }
}

export function travelGear(m, chest, look) {
  mantle(m, chest, look)
  if (look.hero) {
    pack(m, chest)
    neckerchief(m, chest)
  }
}
