// The bestiary uses the same one-mesh rigs as the people. Every species has a
// different spine profile, foot placement, attack organ and resting posture.
import { Pattern, tint, dye } from './figure-mesh.js'

const cache = new Map()
const ivory = 0xf3dfb2,
  ink = 0x241e1d
const sides = [-1, 1]

function eyes(m, head, x, y, z, iris, r) {
  for (const s of sides) {
    m.bead(head, ink, s * x, y, z, r * 1.39, r * 1.13, r)
    m.bead(head, iris, s * (x + r * 0.26), y, z + r * 0.39, r, r * 0.83, r)
    m.bead(head, ink, s * (x + r * 0.41), y, z + r * 1.13, r * 0.26, r * 0.61, r * 0.29)
    m.bead(head, ivory, s * x - r * 0.16, y + r * 0.31, z + r * 1.18, r * 0.17)
  }
}

function wolf(m, spine, { coat, shade, light, blaze, ember }) {
  const head = m.joint('head', spine, 0, 0.949, 0.531)
  const jaw = m.joint('jaw', head, 0, 0.948, 0.848)
  const tail = m.joint('tail', spine, 0, 0.876, -0.538)
  const tip = m.joint('tip', tail, 0, 0.623, -0.918)
  const collar = dye(coat, ivory, ember ? 0.06 : 0.39)
  // A tucked waist, deep brisket and raised hackles.
  m.loft(
    spine,
    coat,
    [
      [-0.665, 0.112, 0.148, 0.764],
      [-0.479, 0.241, 0.256, 0.763],
      [-0.205, 0.192, 0.213, 0.798],
      [0.098, 0.229, 0.268, 0.779],
      [0.337, 0.279, 0.322, 0.783],
      [0.513, 0.234, 0.307, 0.838, 0, light],
      [0.695, 0.203, 0.235, 0.935, 0, collar, [spine, head, 0.55]],
      [0.804, 0.125, 0.153, 1.003, 0, collar, head],
    ],
    10,
    true,
  )
  for (let k = 0; k < 7; k++) {
    const z = -0.46 + 0.154 * k
    const y = 1.003 + Math.max(0, z + 0.081) * 0.28
    m.tube(
      spine,
      shade,
      [0, y - 0.051, z + 0.062],
      [0, y + 0.059 + 0.016 * (k % 2), z - 0.14],
      0.091,
      0.005,
      5,
      ember && k % 2 ? blaze : shade,
    )
  }
  for (const s of sides) {
    for (let k = 0; k < 3; k++) {
      const y = 1.07 - k * 0.106
      m.tube(
        spine,
        k === 2 ? collar : coat,
        [s * 0.144, y, 0.543],
        [s * (0.294 - 0.025 * k), y - 0.139, 0.276],
        0.103,
        0.003,
        6,
        k === 1 ? shade : light,
      )
    }
    m.tube(spine, collar, [s * 0.076, 0.861, 0.604], [s * 0.076, 0.521, 0.482], 0.116, 0.008, 6, light)
    m.tube(head, light, [s * 0.104, 1.039, 0.824], [s * 0.221, 0.922, 0.692], 0.076, 0.003, 6, collar)
    const ear = m.joint(s < 0 ? 'ear0' : 'ear1', head, s * 0.107, 1.142, 0.805)
    m.loft(
      ear,
      shade,
      [
        [1.106, 0.085, 0.066, 0.805, s * 0.091],
        [1.215, 0.063, 0.039, 0.798, s * 0.123],
        [1.344, 0.007, 0.009, 0.758, s * 0.146],
      ],
      6,
    )
    m.tube(ear, light, [s * 0.119, 1.169, 0.846], [s * 0.143, 1.291, 0.793], 0.046, 0.005, 4, shade)
  }
  m.loft(
    head,
    coat,
    [
      [0.628, 0.154, 0.155, 1.041],
      [0.79, 0.197, 0.19, 1.039],
      [0.912, 0.171, 0.164, 1.043],
      [1.002, 0.121, 0.118, 1.032, 0, light],
      [1.128, 0.092, 0.082, 0.998, 0, collar],
      [1.198, 0.074, 0.054, 0.993, 0, collar],
    ],
    10,
    true,
  )
  m.loft(
    jaw,
    light,
    [
      [0.859, 0.144, 0.076, 0.929],
      [1.074, 0.098, 0.044, 0.922],
      [1.182, 0.066, 0.027, 0.933, 0, shade],
    ],
    8,
    true,
  )
  m.tube(jaw, ink, [0, 0.956, 0.957], [0, 0.954, 1.164], 0.049, 0.036, 6)
  m.bead(head, ink, 0, 1.013, 1.177, 0.089, 0.052, 0.055, 8)
  eyes(m, head, 0.111, 1.075, 0.999, blaze, 0.024)
  for (const s of sides) {
    m.tube(head, shade, [s * 0.063, 1.095, 1.036], [s * 0.153, 1.132, 0.931], 0.024, 0.041, 6)
    m.tube(head, ivory, [s * 0.077, 0.964, 1.117], [s * 0.079, 0.893, 1.115], 0.016, 0.001, 5)
    if (ember) {
      m.tube(head, blaze, [s * 0.126, 1.088, 0.976], [s * 0.187, 1.124, 0.841], 0.012, 0.004, 5)
      m.tube(spine, blaze, [s * 0.262, 0.887, 0.29], [s * 0.216, 0.982, 0.461], 0.018, 0.006, 5)
    }
    m.tube(tail, coat, [s * 0.03, 0.786, -0.789], [s * 0.126, 0.54, -0.931], 0.083, 0.008, 6, shade)
  }
  m.loft(
    tail,
    coat,
    [
      [-1.218, 0.019, 0.017, 0.305, 0, light, tip],
      [-1.104, 0.091, 0.096, 0.381, 0, light, tip],
      [-0.973, 0.127, 0.129, 0.543, 0, shade, [tail, tip, 0.76]],
      [-0.836, 0.123, 0.121, 0.715],
      [-0.678, 0.089, 0.095, 0.83],
      [-0.503, 0.103, 0.09, 0.88],
    ],
    8,
    true,
  )
}

function boar(m, spine, { coat, shade, light }) {
  const head = m.joint('head', spine, 0, 0.68, 0.415)
  const jaw = m.joint('jaw', head, 0, 0.585, 0.79)
  const tail = m.joint('tail', spine, 0, 0.762, -0.608)
  m.loft(
    spine,
    coat,
    [
      [-0.729, 0.172, 0.219, 0.668],
      [-0.563, 0.337, 0.341, 0.687],
      [-0.132, 0.398, 0.402, 0.674],
      [0.247, 0.433, 0.448, 0.699, 0, light],
      [0.491, 0.377, 0.392, 0.725],
      [0.665, 0.271, 0.308, 0.712, 0, shade, [spine, head, 0.56]],
    ],
    12,
    true,
  )
  for (let i = 0; i < 12; i++) {
    const z = -0.582 + i * 0.093
    const y = 1.102 + 0.125 * z - 0.158 * z * z
    m.tube(spine, shade, [0, y - 0.061, z], [0, y + 0.126 + 0.033 * (i % 2), z - 0.121], 0.122, 0.011, 5, light)
  }
  m.loft(
    head,
    coat,
    [
      [0.447, 0.31, 0.303, 0.693],
      [0.69, 0.292, 0.268, 0.683],
      [0.837, 0.217, 0.188, 0.614, 0, shade],
      [1.061, 0.123, 0.106, 0.537, 0, light],
      [1.133, 0.108, 0.091, 0.553, 0, shade],
    ],
    10,
    true,
  )
  m.bead(head, 0xaf7664, 0, 0.551, 1.131, 0.139, 0.096, 0.049, 10)
  m.loft(
    jaw,
    shade,
    [
      [0.691, 0.195, 0.102, 0.516],
      [0.863, 0.169, 0.069, 0.468],
      [1.067, 0.084, 0.051, 0.465],
    ],
    8,
    true,
  )
  eyes(m, head, 0.196, 0.698, 0.855, 0xe99939, 0.026)
  for (const s of sides) {
    m.bead(head, ink, s * 0.055, 0.559, 1.174, 0.026, 0.032, 0.008)
    m.tube(head, shade, [s * 0.166, 0.745, 0.874], [s * 0.255, 0.814, 0.689], 0.037, 0.069)
    const ear = m.joint(s < 0 ? 'ear0' : 'ear1', head, s * 0.212, 0.851, 0.633)
    m.loft(
      ear,
      shade,
      [
        [0.791, 0.081, 0.086, 0.639, s * 0.205],
        [0.943, 0.096, 0.055, 0.602, s * 0.265],
        [1.056, 0.012, 0.016, 0.597, s * 0.387],
      ],
      6,
    )
    m.tube(ear, 0x9b614b, [s * 0.238, 0.88, 0.695], [s * 0.354, 1.021, 0.63], 0.057, 0.01, 4, shade)
    m.loft(
      jaw,
      ivory,
      [
        [0.452, 0.054, 0.049, 0.92, s * 0.128, 0x9c764f],
        [0.482, 0.051, 0.047, 0.979, s * 0.179],
        [0.566, 0.037, 0.036, 1.028, s * 0.225],
        [0.661, 0.023, 0.025, 1.032, s * 0.231],
        [0.746, 0.003, 0.002, 0.998, s * 0.203],
      ],
      7,
    )
    for (let k = 0; k < 3; k++)
      m.tube(
        head,
        coat,
        [s * 0.22, 0.662 + k * 0.081, 0.624],
        [s * 0.334, 0.48 + k * 0.079, 0.538],
        0.086,
        0.008,
        5,
        shade,
      )
  }
  m.tube(tail, shade, [0, 0.788, -0.626], [0, 0.848, -0.904], 0.045, 0.021)
  m.tube(tail, shade, [0, 0.848, -0.904], [0, 0.996, -0.912], 0.028, 0.049, 6, light)
}

function lizard(m, spine, { coat, shade, light }) {
  const head = m.joint('head', spine, 0, 0.364, 0.506)
  const jaw = m.joint('jaw', head, 0, 0.348, 0.847)
  const tail = m.joint('tail', spine, 0, 0.343, -0.538)
  const tip = m.joint('tip', tail, 0, 0.211, -1.27)
  m.loft(
    spine,
    coat,
    [
      [-0.764, 0.224, 0.132, 0.337],
      [-0.402, 0.369, 0.18, 0.335],
      [0.045, 0.387, 0.191, 0.332],
      [0.417, 0.329, 0.174, 0.364],
      [0.668, 0.19, 0.13, 0.387, 0, light, [spine, head, 0.61]],
    ],
    10,
    true,
  )
  m.loft(
    head,
    coat,
    [
      [0.554, 0.147, 0.123, 0.382],
      [0.761, 0.254, 0.158, 0.416],
      [0.884, 0.237, 0.139, 0.407],
      [1.02, 0.143, 0.102, 0.379],
      [1.248, 0.129, 0.065, 0.376, 0, light],
      [1.315, 0.091, 0.061, 0.387, 0, shade],
    ],
    10,
    true,
  )
  m.loft(
    jaw,
    light,
    [
      [0.667, 0.192, 0.05, 0.31],
      [0.831, 0.226, 0.07, 0.294],
      [1.29, 0.112, 0.039, 0.302],
    ],
    8,
    true,
  )
  m.loft(
    tail,
    coat,
    [
      [-2.083, 0.01, 0.009, 0.083, 0, shade, tip],
      [-1.69, 0.078, 0.071, 0.128, 0, light, tip],
      [-1.224, 0.129, 0.106, 0.207, 0, coat, [tail, tip, 0.52]],
      [-0.88, 0.193, 0.125, 0.309],
      [-0.57, 0.254, 0.143, 0.358],
    ],
    8,
    true,
  )
  eyes(m, head, 0.164, 0.499, 0.96, 0xe6d852, 0.035)
  for (const s of sides) {
    m.bead(head, shade, s * 0.145, 0.517, 0.872, 0.092, 0.064, 0.104, 7)
    m.bead(head, ink, s * 0.076, 0.429, 1.27, 0.024, 0.012, 0.028)
    for (let k = 0; k < 8; k++) {
      const z = 0.971 + 0.039 * k
      m.tube(
        head,
        ivory,
        [s * (0.166 - 0.007 * k), 0.336, z],
        [s * (0.17 - 0.007 * k), 0.287 + 0.012 * (k % 2), z],
        0.012,
        0.002,
        4,
      )
    }
    for (let k = 0; k < 10; k++) {
      const z = 0.61 - 0.244 * k
      const j = k < 5 ? spine : k < 8 ? tail : tip
      const h = 0.494 + Math.min(0, z + 0.47) * 0.281
      const r = Math.max(0.035, 0.126 + Math.min(0, z + 0.44) * 0.071)
      m.tube(
        j,
        k % 2 ? light : shade,
        [s * r, h, z],
        [s * r, h + r * 1.28, z - 0.104],
        r * 0.66,
        0.004,
        5,
        0x9b984a,
      )
    }
  }
}

// A bent foreleg and a folded hock have different resting angles. Position
// each foot on the same plane and retain those lengths for the gait solver.
function quadruped(m, spine, type, { coat, shade, light }) {
  const pig = type === 'boar'
  for (let i = 0; i < 4; i++) {
    const s = sides[i % 2],
      front = i < 2
    const x = s * (pig ? 0.231 : 0.163)
    const y = pig ? 0.607 : 0.765
    const z = front ? 0.385 : -0.429
    const kneeY = y * 0.56,
      kneeZ = z + (front ? -0.093 : 0.177) * (pig ? 0.69 : 1)
    const ankleZ = z + (front ? 0.031 : -0.052),
      ankleY = 0.083
    const hip = m.joint('leg' + i, spine, x, y, z)
    const knee = m.joint('knee' + i, hip, x, kneeY, kneeZ)
    const foot = m.joint('foot' + i, knee, x, ankleY, ankleZ)
    const r = pig ? 0.168 : front ? 0.117 : 0.148
    m.loft(
      hip,
      coat,
      [
        [kneeY - 0.041, 0.065, 0.069, kneeZ, x, shade, knee],
        [kneeY + 0.009, 0.081, 0.092, kneeZ, x, coat, [hip, knee, 0.5]],
        [y - 0.145, r * 0.84, r * 1.21, z + (front ? -0.027 : 0.074), x],
        [y + 0.018, r, r * 1.37, z, x, front ? light : coat],
        [y + 0.179, r * 0.69, r * 0.72, z, x, coat, [spine, hip, 0.41]],
      ],
      8,
    )
    m.loft(
      knee,
      shade,
      [
        [0.061, 0.052, 0.054, ankleZ, x, shade, [foot, knee, 0.5]],
        [0.152, 0.044, 0.053, ankleZ - (front ? 0 : 0.029), x],
        [kneeY * 0.651, 0.06, 0.072, (ankleZ + kneeZ) * 0.5 - (front ? 0 : 0.076), x, coat],
        [kneeY + 0.049, 0.069, 0.076, kneeZ, x],
      ],
      7,
    )
    if (pig) {
      for (const d of sides)
        m.loft(foot, ink, [
          [0, 0.045, 0.079, ankleZ + 0.025, x + 0.043 * d],
          [0.084, 0.035, 0.051, ankleZ, x + 0.036 * d],
        ])
    } else {
      m.loft(foot, shade, [
        [0, 0.078, 0.103, ankleZ + 0.043, x],
        [0.056, 0.081, 0.118, ankleZ + 0.043, x, light],
        [0.112, 0.054, 0.059, ankleZ, x],
      ])
      for (let k = -1; k <= 1; k++)
        m.bead(foot, ink, x + k * 0.037, 0.034, ankleZ + 0.139, 0.014, 0.013, 0.038, 5)
    }
  }
}

// Each limb emerges from the side. The shank and the outside of the foot
// rotate about the high joint, leaving room for the belly under the shell.
function splayed(m, spine, type, { coat, shade, light }) {
  const reptile = type === 'lizard',
    crab = type === 'crab'
  const pairs = reptile ? 2 : 4
  for (let k = 0; k < pairs; k++) {
    const ratio = k / (pairs - 1)
    const z = (0.5 - ratio) * (reptile ? 0.89 : crab ? 0.51 : 1.06)
    const reach = (0.5 - ratio) * (reptile ? 0.53 : 0.47)
    for (let i = 0; i < 2; i++) {
      const s = sides[i],
        id = k * 2 + i
      const x = (reptile ? 0.234 : crab ? 0.36 : 0.303) * s
      const y = reptile ? 0.331 : crab ? 0.342 : 0.465
      const mx = x + 0.291 * s,
        my = y + (reptile ? -0.081 : 0.124)
      const mz = z + reach
      const fx = mx + (reptile ? 0.091 : 0.18) * s
      const fz = mz + (reptile ? (k === 0 ? 0.22 : -0.13) : reach * 0.31)
      const leg = m.joint('leg' + id, spine, x, y, z)
      const knee = m.joint('knee' + id, leg, mx, my, mz)
      const foot = m.joint('foot' + id, knee, fx, 0.055, fz)
      m.tube(leg, coat, [x, y, z], [mx, my, mz], reptile ? 0.113 : 0.078, 0.064, 6, light)
      m.bead([leg, knee, 0.51], shade, mx, my, mz, 0.078, 0.079, 0.081)
      const heel = [fx - 0.043 * s, 0.162, fz - 0.027]
      m.tube(knee, light, [mx, my, mz], heel, 0.062, 0.043, 6, coat)
      m.tube(knee, shade, heel, [fx, 0.054, fz], 0.048, 0.029, 6)
      if (reptile) {
        m.bead(foot, coat, fx, 0.052, fz, 0.093, 0.049, 0.107, 6)
        for (let n = -1; n <= 1; n++)
          m.tube(
            foot,
            light,
            [fx, 0.045, fz + 0.039],
            [fx + 0.085 * n, 0.012, fz + 0.145],
            0.032,
            0.011,
            5,
            shade,
          )
      } else m.tube(foot, shade, [fx, 0.088, fz], [fx + 0.032 * s, 0.008, fz + 0.047], 0.038, 0.009, 5, ink)
    }
  }
}

function shell(m, spine, type, { coat, shade, light }) {
  const crab = type === 'crab'
  const head = m.joint('head', spine, 0, crab ? 0.45 : 0.52, crab ? 0.201 : 0.45)
  const front = crab ? 0.279 : 0.605,
    high = crab ? 0.554 : 0.689
  if (crab) {
    m.loft(
      spine,
      coat,
      [
        [0.19, 0.32, 0.266, 0, 0, 0xd9ad78],
        [0.274, 0.514, 0.357, 0, 0, light],
        [0.389, 0.56, 0.42],
        [0.436, 0.577, 0.424, 0, 0, shade],
        [0.464, 0.568, 0.41, 0, 0, light],
        [0.577, 0.434, 0.323],
        [0.623, 0.196, 0.177],
      ],
      12,
    )
    for (const s of sides) {
      m.tube(spine, light, [s * 0.448, 0.449, -0.077], [s * 0.648, 0.543, -0.173], 0.111, 0.004, 5)
      m.tube(head, shade, [s * 0.128, 0.471, 0.296], [s * 0.156, 0.654, 0.375], 0.036, 0.026)
      m.bead(head, ink, s * 0.16, 0.674, 0.386, 0.049, 0.054, 0.043)
      m.bead(head, ivory, s * 0.166, 0.691, 0.424, 0.014)
      for (let k = 0; k < 3; k++)
        m.bead(spine, light, s * (0.166 + 0.072 * k), 0.603 - 0.028 * k, -0.116 + 0.05 * k, 0.025, 0.024, 0.023)
    }
  } else {
    m.loft(
      spine,
      shade,
      [
        [-0.748, 0.193, 0.11, 0.508],
        [0, 0.343, 0.153, 0.492],
        [0.565, 0.351, 0.178, 0.517],
      ],
      9,
      true,
    )
    for (let k = 0; k < 6; k++) {
      const r = 0.399 - 0.026 * k
      m.loft(
        k === 0 ? head : spine,
        coat,
        [
          [0.237 - k * 0.181, r * 0.78, 0.169, 0.512, 0, shade],
          [0.344 - k * 0.181, r, 0.215, 0.519],
          [0.465 - k * 0.181, r, 0.206, 0.523, 0, light],
          [0.561 - k * 0.181, r * 0.83, 0.176, 0.515, 0, shade],
        ],
        9,
        true,
      )
    }
    eyes(m, head, 0.109, 0.637, 0.607, 0xe64214, 0.036)
    const tail = m.joint('tail', spine, 0, 0.517, -0.604)
    const tip = m.joint('tip', tail, 0, 1.252, -1.058)
    const sting = m.joint('sting', tip, 0, 1.667, -0.716)
    const curve = [
      [0.53, -0.593],
      [0.651, -0.898],
      [0.94, -1.065],
      [1.232, -1.058],
      [1.493, -0.966],
      [1.669, -0.728],
      [1.683, -0.44],
    ]
    for (let k = 1; k < curve.length; k++) {
      const [y, z] = curve[k - 1],
        [ny, nz] = curve[k]
      const j = k <= 3 ? tail : k <= 5 ? tip : sting
      const r = 0.16 - k * 0.009
      m.tube(j, coat, [0, y, z], [0, ny, nz], r, r * 0.76, 8, shade)
      m.bead(j, light, 0, ny, nz, r * 0.84, r * 0.84, r * 0.85, 7)
    }
    m.bead(sting, shade, 0, 1.68, -0.391, 0.137, 0.141, 0.147, 8)
    m.tube(sting, ink, [0, 1.699, -0.331], [0, 1.564, -0.131], 0.096, 0.054, 6)
    m.tube(sting, ink, [0, 1.564, -0.131], [0, 1.319, -0.079], 0.059, 0.004, 6, 0x98261b)
  }

  for (let i = 0; i < 2; i++) {
    const s = sides[i]
    const q = m.joint('claw' + i, spine, s * 0.282, high - 0.167, front - 0.082)
    const p = m.joint('pincer' + i, q, s * 0.589, high, front + 0.371)
    m.tube(
      q,
      shade,
      [s * 0.282, high - 0.167, front - 0.082],
      [s * 0.51, high - 0.158, front + 0.169],
      0.105,
      0.091,
    )
    m.tube(q, coat, [s * 0.51, high - 0.158, front + 0.169], [s * 0.56, high, front + 0.309], 0.088, 0.119)
    m.loft(
      q,
      coat,
      [
        [front + 0.187, 0.068, 0.084, high - 0.041, s * 0.536, shade],
        [front + 0.304, 0.176, 0.15, high, s * 0.59, light],
        [front + 0.419, 0.161, 0.142, high, s * 0.625],
        [front + 0.512, 0.099, 0.112, high, s * 0.687],
        [front + 0.634, 0.047, 0.061, high, s * 0.666, shade],
        [front + 0.712, 0.009, 0.009, high + 0.012, s * 0.573, ink],
      ],
      8,
      true,
    )
    m.tube(
      p,
      light,
      [s * 0.553, high, front + 0.383],
      [s * 0.459, high + 0.054, front + 0.571],
      0.089,
      0.054,
      6,
      coat,
    )
    m.tube(
      p,
      coat,
      [s * 0.459, high + 0.054, front + 0.571],
      [s * 0.511, high, front + 0.691],
      0.055,
      0.005,
      6,
      ink,
    )
    m.tube(
      head,
      shade,
      [s * 0.078, high - 0.116, front + 0.041],
      [s * 0.041, high - 0.176, front + 0.175],
      0.048,
      0.016,
    )
  }
}

function harrier(m, spine, { coat, shade, light }) {
  const head = m.joint('head', spine, 0, 0.092, 0.261)
  const tail = m.joint('tail', spine, 0, 0.02, -0.172)
  const jaw = m.joint('jaw', head, 0, 0.045, 0.413)
  const breast = dye(coat, ivory, 0.57)
  m.loft(
    spine,
    coat,
    [
      [-0.408, 0.071, 0.068, 0.006],
      [-0.243, 0.152, 0.134, 0.008],
      [0.083, 0.187, 0.181, -0.014, 0, breast],
      [0.239, 0.146, 0.137, 0.016, 0, light],
      [0.327, 0.092, 0.087, 0.081, 0, breast, [spine, head, 0.57]],
    ],
    10,
    true,
  )
  m.loft(
    head,
    breast,
    [
      [0.225, 0.088, 0.086, 0.112],
      [0.34, 0.138, 0.126, 0.128],
      [0.424, 0.116, 0.104, 0.122],
      [0.481, 0.061, 0.054, 0.099],
    ],
    9,
    true,
  )
  m.tube(head, 0xd8952d, [0, 0.101, 0.44], [0, 0.082, 0.585], 0.059, 0.036, 6, 0xe5af3e)
  m.tube(head, 0xe5af3e, [0, 0.082, 0.585], [0, 0.005, 0.569], 0.038, 0.003, 5, ink)
  m.tube(jaw, 0xb77027, [0, 0.051, 0.449], [0, 0.035, 0.563], 0.035, 0.009, 5)
  eyes(m, head, 0.085, 0.138, 0.45, 0xeb9d31, 0.021)
  // A spreading fan with dark subterminal bars.
  for (let n = -4; n <= 4; n++) {
    const z = -0.839 + Math.abs(n) * 0.026
    m.loft(
      tail,
      coat,
      [
        [z, 0.034, 0.009, 0.029, n * 0.055, light],
        [z + 0.061, 0.051, 0.014, 0.034, n * 0.051, shade],
        [z + 0.147, 0.061, 0.016, 0.041, n * 0.047, shade],
        [-0.193, 0.032, 0.025, 0.021, n * 0.012],
      ],
      5,
      true,
    )
  }
  for (let i = 0; i < 2; i++) {
    const s = sides[i]
    m.tube(head, shade, [s * 0.064, 0.153, 0.473], [s * 0.117, 0.197, 0.321], 0.018, 0.029, 5)
    m.tube(spine, shade, [s * 0.117, -0.065, 0.016], [s * 0.106, -0.131, -0.193], 0.064, 0.041)
    for (let k = -1; k <= 1; k++)
      m.tube(
        spine,
        0xca892c,
        [s * 0.106, -0.128, -0.196],
        [s * (0.105 + 0.029 * k), -0.145, -0.254],
        0.011,
        0.003,
        4,
      )
    const wing = m.joint('wing' + i, spine, s * 0.116, 0.033, 0.104)
    const wrist = m.joint('wrist' + i, wing, s * 0.821, 0.064, 0.077)
    // Rows run from the leading edge to a notched trailing edge. Inner and
    // outer primaries flex at the wrist on the recovery stroke.
    let prev
    for (let k = 0; k <= 15; k++) {
      const f = k / 15
      const x = 0.08 + f * 1.446
      const y = 0.038 + 0.026 * Math.sin(f * Math.PI)
      const z = 0.193 - 0.097 * Math.sin(f * Math.PI * 1.8) - 0.396 * f * f
      const chord = 0.456 + 0.047 * Math.sin(f * Math.PI) - 0.404 * f ** 4
      const j = k < 6 ? wing : k > 9 ? wrist : [wing, wrist, (k - 5) / 5]
      const start = m.point(j, light, s * x, y, z)
      m.point(j, coat, s * x, y + 0.057, z - 0.22 * chord)
      m.point(j, k > 10 ? shade : light, s * x, y + 0.029, z - 0.56 * chord)
      m.point(j, shade, s * (x + 0.063), y, z - chord)
      if (prev != null) m.bridge(prev, start, 4, false)
      prev = start
      if (k > 1) {
        const end = z - chord - (k % 2 ? 0.094 : 0.132)
        m.loft(
          j,
          k > 9 ? shade : coat,
          [
            [end, 0.03, 0.007, y - 0.012, s * (x + 0.101), k > 9 ? ink : light],
            [end + 0.091, 0.074, 0.013, y + 0.013, s * (x + 0.071), shade],
            [z - 0.53 * chord, 0.068, 0.018, y + 0.028, s * x],
          ],
          5,
          true,
        )
      }
    }
  }
}

export function creature(def) {
  const key = [def.body, def.color, def.glow].join('|')
  if (cache.has(key)) return cache.get(key)
  const m = new Pattern()
  const type = def.body
  const coat = def.color
  const fur = {
    coat,
    shade: tint(coat, 0.46),
    light: tint(coat, 1.66),
    blaze: def.glow || 0xffb438,
    ember: !!def.glow,
  }
  const heights = { wolf: 0.771, boar: 0.668, bird: 0, stalker: 0.515, crab: 0.404, lizard: 0.352 }
  const spine = m.joint('spine', null, 0, heights[type], 0)
  if (type === 'wolf' || type === 'boar') {
    if (type === 'wolf') wolf(m, spine, fur)
    else boar(m, spine, fur)
    quadruped(m, spine, type, fur)
  } else if (type === 'bird') harrier(m, spine, fur)
  else {
    if (type === 'lizard') lizard(m, spine, fur)
    else shell(m, spine, type, fur)
    splayed(m, spine, type, fur)
  }
  const data = { ...m.finish(), height: heights[type] }
  cache.set(key, data)
  return data
}
