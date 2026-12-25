// Faces are built around brow, cheek and jaw planes. A cap or hood replaces the
// crown of the hair, leaving the forelock and sideburns visible below the brim.
import { tint, dye } from './figure-mesh.js'

const brass = 0xd7a458,
  iron = 0x52606a

function headdress(m, j, { job, hat, coat, trim, hair }) {
  const band = (lo, hi, r, d, c) =>
    m.loft(
      j,
      c,
      [
        [lo, r, d],
        [hi, r, d],
      ],
      12,
    )
  switch (hat) {
    case 'helm':
      m.loft(
        j,
        0x89949a,
        [
          [1.695, 0.137, 0.143],
          [1.747, 0.13, 0.14],
          [1.79, 0.113, 0.124],
          [1.832, 0.048, 0.082],
        ],
        10,
      )
      band(1.698, 1.728, 0.142, 0.15, iron)
      band(1.721, 1.73, 0.143, 0.151, brass)
      m.tube(j, brass, [0, 1.73, 0.14], [0, 1.84, 0.051], 0.012, 0.014, 5)
      m.tube(j, brass, [0, 1.84, 0.051], [0, 1.785, -0.117], 0.015, 0.012, 5)
      for (const s of [-1, 1]) {
        m.loft(j, iron, [
          [1.57, 0.016, 0.033, 0.048, s * 0.102],
          [1.653, 0.023, 0.063, 0.038, s * 0.116],
          [1.715, 0.02, 0.068, 0.022, s * 0.115],
        ])
        m.bead(j, brass, s * 0.12, 1.686, 0.09, 0.012)
      }
      break
    case 'brim':
      m.place([0, 1.738, -0.014], [-0.055, 0.02, 0.065], () => {
        m.loft(
          j,
          coat,
          [
            [-0.018, 0.235, 0.222],
            [0.006, 0.244, 0.225, 0, 0, trim],
            [0.013, 0.16, 0.15],
            [0.04, 0.139, 0.143],
            [0.122, 0.114, 0.122, -0.023],
          ],
          14,
        )
        m.loft(
          j,
          trim,
          [
            [0.015, 0.16, 0.157],
            [0.052, 0.148, 0.152, -0.003],
          ],
          14,
        )
        m.tube(j, 0xf1e0b5, [0.117, 0.023, 0.094], [0.181, 0.19, -0.086], 0.026, 0.002, 5, 0xba7444)
        m.bead(j, brass, 0.117, 0.036, 0.096, 0.023)
      })
      break
    case 'cap':
    case 'knit': {
      const cap = job === 'scholar' ? coat : trim
      const r = hat === 'knit' ? 0.136 : 0.165
      m.loft(
        j,
        cap,
        [
          [1.709, 0.115, 0.123],
          [1.763, r, 0.139, -0.008, 0.011],
          [1.807, r * 0.86, 0.115, -0.02, 0.022],
          [1.848, 0.052, 0.06, -0.044, 0.033],
        ],
        11,
      )
      band(1.706, 1.749, 0.131, 0.142, tint(cap, 0.65))
      band(1.71, 1.718, 0.133, 0.144, job === 'worker' ? tint(cap, 1.5) : 0xe4c891)
      if (job === 'scholar') m.bead(j, brass, -0.089, 1.727, 0.104, 0.019)
      break
    }
    case 'goggles':
      band(1.708, 1.741, 0.126, 0.133, 0x4e3224)
      m.box(j, brass, 0, 1.726, 0.127, 0.076, 0.011, 0.012)
      for (const s of [-1, 1]) {
        m.tube(j, brass, [s * 0.05, 1.729, 0.103], [s * 0.054, 1.729, 0.145], 0.046, 0.048, 10)
        m.tube(j, 0x35656d, [s * 0.054, 1.729, 0.145], [s * 0.056, 1.729, 0.153], 0.036, 0.032, 10, 0x68a5a3)
        m.bead(j, 0xe1f1da, s * 0.055 - 0.012, 1.742, 0.154, 0.007)
      }
      break
    case 'hood':
      // An undivided back and an open, deep shadow around the face.
      m.loft(
        j,
        coat,
        [
          [1.488, 0.177, 0.112, -0.063],
          [1.605, 0.145, 0.111, -0.066],
          [1.76, 0.143, 0.121, -0.046],
          [1.832, 0.117, 0.123, -0.022],
          [1.875, 0.046, 0.07, -0.076],
        ],
        10,
      )
      for (const s of [-1, 1]) {
        m.loft(j, coat, [
          [1.491, 0.079, 0.106, 0.044, s * 0.119],
          [1.595, 0.047, 0.087, 0.045, s * 0.118],
          [1.708, 0.039, 0.103, 0.036, s * 0.116],
          [1.783, 0.053, 0.121, 0.042, s * 0.081],
        ])
        m.tube(j, trim, [s * 0.099, 1.55, 0.122], [s * 0.085, 1.735, 0.132], 0.011, 0.014)
        m.tube(j, trim, [s * 0.085, 1.735, 0.132], [0, 1.78, 0.157], 0.014, 0.01)
      }
      m.loft(
        j,
        coat,
        [
          [1.746, 0.119, 0.144, 0.023],
          [1.81, 0.129, 0.145, 0.006],
          [1.861, 0.066, 0.092, -0.023],
        ],
        10,
      )
      break
    case 'veil':
      m.loft(j, coat, [
        [1.495, 0.166, 0.047, -0.109],
        [1.75, 0.139, 0.076, -0.077],
        [1.82, 0.107, 0.109, -0.02],
        [1.85, 0.041, 0.06, -0.014],
      ])
    // The dancer's headband and pendants share the noble's chased metalwork.
    // falls through
    case 'circlet':
      band(1.712, 1.736, 0.123, 0.132, brass)
      m.bead(j, trim, 0, 1.723, 0.135, 0.02, 0.034, 0.011)
      for (const s of [-1, 1]) {
        m.bead(j, brass, s * 0.109, 1.603, 0.04, 0.014, 0.036, 0.012)
        m.bead(j, trim, s * 0.109, 1.579, 0.04, 0.01)
      }
      break
    default:
      if (job === 'warden') {
        m.bead(j, hair, 0, 1.725, -0.121, 0.076, 0.072, 0.07, 9)
        m.tube(j, brass, [-0.113, 1.766, -0.098], [0.1, 1.718, -0.123], 0.008, 0.01)
      }
  }
}

export function face(m, j, look) {
  const { skin, hair, seed, hat, job, broad, hero } = look
  const chin = m.joint('chin', j, 0, 1.615, 0.016)
  const lids = m.joint('lids', j, 0, 1.673, 0.108)
  const jaw = broad ? 0.087 : hero ? 0.077 : 0.061 + 0.005 * (seed % 4)
  const brow = hero ? 0.004 : -0.006 + 0.003 * ((seed >>> 5) % 5)
  const shadow = tint(skin, 0.73),
    blush = dye(skin, 0xc66841, 0.15)
  const hairShade = tint(hair, 0.56)
  m.loft(
    j,
    skin,
    [
      [1.541, 0.046, 0.052, 0.047, 0, shadow, chin],
      [1.566, jaw, 0.083, 0.022, 0, shadow, chin],
      [1.606, 0.088, 0.103, 0.011, 0, skin],
      [1.647, 0.099, 0.106, 0.012, 0, blush],
      [1.681, 0.097, 0.1, 0.012, 0, shadow],
      [1.705, 0.101, 0.109, 0.01],
      [1.766, 0.093, 0.105],
      [1.8, 0.052, 0.063, -0.007],
    ],
    12,
  )
  for (const s of [-1, 1]) {
    m.bead(j, blush, s * 0.097, 1.642, 0.008, 0.021, 0.036, 0.022)
    m.bead(j, shadow, s * 0.105, 1.646, 0.02, 0.011, 0.019, 0.012)
    // Hooded lids and a deep iris, sized to remain legible at conversation distance.
    m.bead(lids, 0x472c24, s * 0.041, 1.674, 0.106, 0.025, 0.009, 0.006)
    m.bead(lids, 0xe2c6a0, s * 0.041, 1.672, 0.108, 0.02, 0.006, 0.005)
    m.bead(lids, 0x25201d, s * 0.039, 1.673, 0.112, 0.009, 0.008, 0.005)
    const arch = m.joint(s < 0 ? 'brow0' : 'brow1', j, s * 0.043, 1.691, 0.108)
    m.tube(arch, hairShade, [s * 0.013, 1.691 - brow, 0.119], [s * 0.059, 1.694 + brow, 0.102], 0.01, 0.008, 5)
    m.tube(arch, hairShade, [s * 0.059, 1.694 + brow, 0.102], [s * 0.076, 1.687, 0.084], 0.008, 0.003, 5)
    m.tube(j, hair, [s * 0.093, 1.718, 0.047], [s * 0.094, 1.636, 0.04], 0.023, 0.008, 5, hairShade)
  }
  m.loft(
    j,
    skin,
    [
      [1.621, 0.016, 0.017, 0.121, 0, shadow],
      [1.634, 0.018 + 0.002 * (seed % 3), 0.026 + 0.003 * ((seed >>> 4) % 3), 0.125, 0, blush],
      [1.695, 0.011, 0.01, 0.11],
    ],
    5,
  )
  m.bead(j, tint(blush, 0.44), 0, 1.593, 0.114, 0.033, 0.005, 0.004)
  m.bead(chin, blush, 0, 1.587, 0.113, 0.022, 0.005, 0.003)
  m.tube(chin, tint(blush, 0.46), [-0.03, 1.591, 0.111], [0.03, 1.591, 0.111], 0.0035, 0.0035, 5)
  const beard = broad && seed % 3 !== 0 && !['noble', 'dancer'].includes(job)
  if (beard || hero) {
    const c = hero ? dye(hairShade, skin, 0.24) : hairShade
    m.loft(
      chin,
      c,
      [
        [beard ? 1.48 : 1.531, 0.033, 0.03, 0.066],
        [1.561, jaw + 0.003, 0.093, 0.023],
        [1.584, jaw + 0.008, 0.092, 0.022, 0, beard ? hair : c],
      ],
      9,
    )
    for (const s of [-1, 1]) {
      m.tube(j, c, [s * 0.09, 1.64, 0.04], [s * 0.06, 1.565, 0.075], 0.013, 0.024)
      m.tube(j, c, [s * 0.005, 1.608, 0.118], [s * 0.049, 1.588, 0.101], 0.008, 0.011)
    }
  }
  // The nape is separate from the crown, with uneven locks following the part.
  m.loft(
    j,
    hairShade,
    [
      [1.56, 0.077, 0.056, -0.062],
      [1.674, 0.109, 0.092, -0.045],
      [1.762, 0.1, 0.093, -0.023],
    ],
    10,
  )
  if (!['hood', 'helm', 'cap', 'knit', 'brim'].includes(hat)) {
    m.loft(
      j,
      hair,
      [
        [1.71, 0.104, 0.113, 0.003, 0, hairShade],
        [1.767, 0.115, 0.125],
        [1.806, 0.089, 0.105, -0.012],
        [1.821, 0.048, 0.066, -0.02],
      ],
      10,
    )
    const long = !broad && (['circlet', 'veil', 'goggles'].includes(hat) || (!hat && !hero && seed % 3 === 1))
    if (long)
      m.loft(j, hair, [
        [1.461, 0.109, 0.053, -0.097],
        [1.638, 0.118, 0.082, -0.069],
        [1.74, 0.103, 0.082, -0.041],
      ])
    if (!hat || ['goggles', 'circlet'].includes(hat)) {
      const part = seed % 2 ? 1 : -1
      for (let i = -3; i <= 3; i++) {
        const r = i * 0.03
        const fall = (0.024 * Math.abs(i)) / 3
        const low = i % 2 === 0 ? 0.012 : 0
        m.tube(
          j,
          tint(hair, i % 2 ? 1.32 : 0.89),
          [r - 0.018 * part, 1.792 - fall, 0.047],
          [r + 0.019 * part, 1.705 - fall + low, 0.134 - Math.abs(i) * 0.023],
          0.034,
          0.003,
          5,
        )
        m.tube(
          j,
          tint(hair, i % 2 ? 0.78 : 1.18),
          [r, 1.755 - fall, -0.092 + fall],
          [r + 0.013, 1.576 + low + fall, -0.125 + fall],
          0.03,
          0.002,
          5,
          hairShade,
        )
      }
    }
  }
  headdress(m, j, look)
}
