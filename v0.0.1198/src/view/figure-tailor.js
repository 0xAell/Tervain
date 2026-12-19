import * as THREE from 'three'
import { Pattern, tint, dye } from './figure-mesh.js'
import { travelGear } from './figure-cloth.js'
import { face } from './figure-head.js'

// Dyed coat, hose, facing, head covering and length. Each trade has a readable
// silhouette at street distance, with a handful of different cloth lots.
const outfits = {
  villager: [0x92805a, 0x5a4a3a, 0xd4bd8b],
  worker: [0x84603e, 0x4a4036, 0xb58245, 'cap'],
  merchant: [0x8c3442, 0x3a3030, 0xeaac4a, 'brim', true],
  sailor: [0xd8d0b6, 0x34455d, 0x356a8b, 'knit'],
  skycrew: [0x815136, 0x484030, 0xe4a145, 'goggles'],
  smith: [0x787269, 0x3a322a, 0x874c2b],
  monk: [0x756750, 0x6a6050, 0xe2c995, 'hood', true],
  dancer: [0xab3054, 0xd6a454, 0xf7c95e, 'veil', true],
  hunter: [0x4c6742, 0x3e3a2a, 0xaa8a4c, 'hood'],
  soldier: [0x74858e, 0x3e3a36, 0xa33226, 'helm'],
  warden: [0x31527c, 0x373947, 0xe4ba6b],
  noble: [0x583774, 0x32243a, 0xf3bd55, 'circlet', true],
  scholar: [0x624632, 0x3a3028, 0xc69857, 'cap', true],
  runner: [0x325367, 0x4b4141, 0xd79a50],
}
const skinTones = [0xe6bd97, 0xc99167, 0xaa6c48, 0x975e40, 0xefcaab, 0x704330]
const lots = [0x507478, 0xbd914b, 0x8f533d, 0x79916b, 0x8e7e8e]
const brass = 0xe8b965,
  hide = 0x64361e,
  leather = 0x88502e,
  boots = 0x452e23
const patterns = new Map()

function seedFor(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

function trunk(m, pelvis, chest, look) {
  const { coat, trim, job, hero, width: w, plate, robe } = look
  m.loft(chest, look.skin, [
    [1.411, 0.081, 0.08],
    [1.58, 0.065, 0.072, 0.016],
  ])
  // A fitted vest with a gathered shirt at the hips, over a moving skirt.
  const lining = tint(coat, 0.56)
  m.loft(
    chest,
    coat,
    [
      [0.997, 0.175 * w, 0.121, 0, 0, lining, pelvis],
      [1.09, 0.152 * w, 0.107, -0.006, 0, coat, [pelvis, chest, 0.69]],
      [1.234, 0.178 * w, 0.125, 0.005],
      [1.375, 0.21 * w, 0.14, 0.001, 0, tint(coat, 1.22)],
      [1.44, 0.236 * w, 0.11, -0.002],
      [1.482, 0.123 * w, 0.095],
    ],
    12,
  )
  const drop = robe ? 0.307 : 0.797
  const skirt = m.joint('skirt', pelvis, 0, 0.97, 0)
  const r = robe ? 0.312 : 0.237
  // The split skirts ride on each thigh when taking a long step.
  const drape = (side) => [
    skirt,
    side < 0 ? look.hips[0] : look.hips[1],
    Math.min(robe ? 0.61 : 0.92, Math.abs(side) * 1.64),
  ]
  m.loft(
    pelvis,
    coat,
    [
      [drop, r * w, r * 0.78, 0, 0, lining, drape],
      [drop + 0.023, (r - 0.002) * w, r * 0.78, 0, 0, trim, drape],
      [drop + 0.043, (r - 0.006) * w, r * 0.77, 0, 0, coat, drape],
      [0.924, 0.218 * w, 0.162, 0, 0, coat, [pelvis, skirt, 0.28]],
      [1.042, 0.17 * w, 0.117, 0, 0, lining],
    ],
    12,
  )
  // The double belt, cast buckle and pouch stay with the hips.
  m.loft(
    pelvis,
    hide,
    [
      [0.974, 0.191 * w, 0.145],
      [0.984, 0.193 * w, 0.146, 0, 0, leather],
      [1.036, 0.182 * w, 0.13],
      [1.042, 0.18 * w, 0.129, 0, 0, leather],
    ],
    12,
  )
  m.box(pelvis, brass, 0, 1.008, 0.145, 0.098, 0.058, 0.012)
  m.box(pelvis, hide, 0, 1.008, 0.154, 0.072, 0.035, 0.01)
  m.box(pelvis, brass, 0.024, 1.008, 0.16, 0.045, 0.009, 0.008)
  m.place([-0.148 * w, 0.959, 0.104], [0, -0.53, 0.12], () => {
    m.box(pelvis, hide, 0, 0, 0, 0.102, 0.131, 0.06)
    m.box(pelvis, leather, 0, 0.023, 0.026, 0.112, 0.074, 0.028)
    m.bead(pelvis, brass, 0, 0.002, 0.045, 0.012)
  })
  if (!hero) {
    const lapel = job === 'sailor' || job === 'monk' ? 0.155 : 0.104
    m.loft(
      chest,
      trim,
      [
        [1.411, 0.177 * w, 0.138],
        [1.463, 0.19 * w, 0.126],
        [1.52, 0.11, 0.108],
      ],
      10,
    )
    for (const s of [-1, 1]) {
      m.tube(chest, trim, [s * lapel, 1.44, 0.122], [s * lapel * 0.51, 1.363, 0.151], 0.019, 0.015, 5)
      m.tube(chest, trim, [s * lapel * 0.51, 1.363, 0.151], [0, 1.298, 0.149], 0.015, 0.014, 5)
      if (robe) m.tube(chest, trim, [s * 0.023, 1.312, 0.134], [s * 0.024, 1.06, 0.115], 0.008, 0.006, 5)
    }
    m.bead(chest, brass, 0, 1.296, 0.149, 0.026, 0.033, 0.01, 8)
    if (job === 'smith' || job === 'worker') {
      const apron = job === 'smith' ? 0x573121 : tint(coat, 0.62)
      m.box(chest, apron, 0, 1.213, 0.124, 0.246, 0.326, 0.037)
      for (const s of [-1, 1]) {
        m.tube(chest, hide, [s * 0.133, 1.478, 0.047], [s * 0.096, 1.324, 0.15], 0.017, 0.014, 5)
        m.bead(chest, brass, s * 0.096, 1.324, 0.157, 0.012)
      }
      m.loft(skirt, apron, [
        [0.634, 0.129, 0.021, 0.186],
        [0.674, 0.164, 0.033, 0.192],
        [0.82, 0.171, 0.026, 0.18],
        [0.965, 0.15, 0.027, 0.137],
      ])
      m.box(chest, leather, 0, 1.156, 0.15, 0.142, 0.107, 0.011)
    }
    if (job === 'hunter' || job === 'skycrew' || job === 'scholar') {
      m.tube(chest, hide, [-0.165, 1.458, 0.095], [0.119, 1.047, 0.106], 0.033, 0.029, 6)
      m.tube(chest, hide, [0.109, 1.063, -0.099], [-0.165, 1.458, -0.083], 0.033, 0.029, 6)
      if (job === 'hunter') {
        m.tube(chest, hide, [0.118, 1, -0.148], [-0.182, 1.505, -0.146], 0.079, 0.072, 8)
        for (let i = 0; i < 4; i++) {
          const z = -0.18 + 0.021 * i
          m.tube(
            chest,
            brass,
            [-0.163, 1.469, z],
            [-0.256, 1.626 + 0.018 * (i % 3), z],
            0.007,
            0.013,
            5,
            0xf4e0b6,
          )
        }
      }
    }
  }
  if (plate) {
    for (let i = 0; i < 3; i++) {
      const y = 1.121 + 0.088 * i
      m.loft(
        chest,
        job === 'soldier' ? 0x80929a : 0x465c66,
        [
          [y, 0.18 * w + i * 0.013, 0.133 + i * 0.008, 0.008, 0, 0x303f4a],
          [y + 0.02, 0.186 * w + i * 0.013, 0.134 + i * 0.008, 0.008],
          [y + 0.092, 0.174 * w + i * 0.013, 0.124 + i * 0.008, 0.008],
        ],
        10,
      )
    }
    m.bead(chest, trim, 0, 1.317, 0.168, 0.047, 0.076, 0.014, 6)
    m.bead(chest, brass, 0, 1.321, 0.18, 0.023, 0.045, 0.008, 5)
  }
}

function limb(m, pelvis, chest, side, i, look) {
  const { skin, hose, coat, trim, plate, hero, robe, width: w } = look
  const x = 0.101 * w * side
  const hip = look.hips[i]
  const knee = m.joint('knee' + i, hip, x, 0.5, 0)
  const ankle = m.joint('ankle' + i, knee, x, 0.084, 0)
  // Continuous cloth over the knee. A folded leather cuff caps the boot.
  m.loft(hip, hose, [
    [0.378, 0.065, 0.068, 0, x, hose, knee],
    [0.444, 0.081, 0.088, -0.008, x, tint(hose, 1.2), knee],
    [0.501, 0.071, 0.076, 0.01, x, hose, [hip, knee, 0.51]],
    [0.566, 0.077, 0.081, 0, x, tint(hose, 1.13)],
    [0.749, 0.096 * w, 0.103, -0.01, x],
    [0.877, 0.091 * w, 0.098, 0, x, tint(hose, 0.7)],
    [0.954, 0.09, 0.09, 0, x, hose, pelvis],
  ])
  m.loft(knee, boots, [
    [0.078, 0.055, 0.062, 0, x, boots, [knee, ankle, 0.55]],
    [0.172, 0.058, 0.07, -0.009, x],
    [0.308, 0.076, 0.09, -0.015, x, leather],
    [0.381, 0.077, 0.082, -0.009, x, boots],
    [0.39, 0.086, 0.093, -0.01, x, hide],
    [0.427, 0.084, 0.091, -0.01, x, leather],
  ])
  m.loft(ankle, boots, [
    [0, 0.068, 0.139, 0.054, x, 0x281e19],
    [0.028, 0.073, 0.145, 0.052, x, 0x301e17],
    [0.038, 0.074, 0.145, 0.052, x, 0x97603b],
    [0.079, 0.069, 0.136, 0.05, x, boots],
    [0.103, 0.066, 0.116, 0.035, x],
    [0.136, 0.053, 0.071, 0.001, x],
  ])
  if (hero || plate) {
    m.loft(knee, hide, [
      [0.155, 0.073, 0.079, 0, x],
      [0.176, 0.074, 0.082, 0, x, leather],
    ])
    m.box(knee, brass, x + 0.063 * side, 0.166, 0.016, 0.013, 0.035, 0.037)
    m.tube(knee, leather, [x - 0.061 * side, 0.251, 0.046], [x, 0.304, 0.083], 0.014, 0.014, 5)
    m.tube(knee, leather, [x, 0.304, 0.083], [x + 0.061 * side, 0.357, 0.048], 0.014, 0.014, 5)
    m.bead(knee, plate ? 0x8a9596 : hide, x, 0.483, 0.056, 0.076, 0.084, 0.038, 7)
    m.bead(knee, brass, x, 0.488, 0.092, 0.017, 0.027, 0.006, 5)
  }
  const a = 0.222 * w * side
  const arm = m.joint('arm' + i, chest, a, 1.416, 0)
  const elbow = m.joint('elbow' + i, arm, a, 1.103, 0)
  const wrist = m.joint('wrist' + i, elbow, a, 0.832, 0)
  const sleeve = robe ? tint(coat, 0.83) : skin
  m.loft(arm, coat, [
    [0.819, 0.044, 0.046, 0, a, sleeve, elbow],
    [1.02, 0.057, 0.059, 0, a, sleeve, elbow],
    [1.104, 0.054, 0.061, 0, a, sleeve, [arm, elbow, 0.54]],
    [1.151, 0.065, 0.069, 0, a, trim],
    [1.177, 0.071, 0.072, 0, a, trim],
    [1.209, 0.076, 0.078, 0, a, tint(coat, 0.76)],
    [1.338, 0.077, 0.086, 0, a],
    [1.422, 0.085, 0.092, 0, a],
    [1.466, 0.071, 0.066, 0, a, coat, [chest, arm, 0.62]],
  ])
  const gloved = hero || plate || look.job === 'smith'
  if (gloved || look.job === 'hunter') {
    m.loft(elbow, hide, [
      [0.822, 0.051, 0.051, 0, a, boots],
      [0.857, 0.054, 0.054, 0, a, leather],
      [0.976, 0.06, 0.063, 0, a, hide],
      [1.041, 0.071, 0.073, 0, a, leather],
      [1.064, 0.068, 0.071, 0, a, trim],
    ])
    for (const y of [0.879, 0.956])
      m.loft(elbow, boots, [
        [y, 0.062, 0.065, 0, a],
        [y + 0.021, 0.064, 0.067, 0, a],
      ])
  }
  if (hero || plate) {
    const shoulder = plate ? 0x819598 : side < 0 ? 0x92502c : 0x625142
    for (let k = 0; k < 2; k++) {
      const y = 1.32 + k * 0.065
      const r = 0.103 + k * 0.007
      m.loft(
        arm,
        shoulder,
        [
          [y, r, 0.12, 0, a, hide],
          [y + 0.014, r + 0.002, 0.123, 0, a, brass],
          [y + 0.023, r, 0.121, 0, a],
          [y + 0.091, 0.083, 0.094, 0, a],
          [y + 0.107, 0.041, 0.05, 0, a],
        ],
        10,
      )
    }
    for (const dz of [-0.068, 0, 0.068])
      m.bead(arm, brass, a + (0.101 - Math.abs(dz) * 0.29) * side, 1.429, dz, 0.009)
  }
  const glove = gloved ? boots : skin
  m.bead(wrist, glove, a, 0.786, 0, 0.043, 0.071, 0.052)
  m.bead(wrist, glove, a - side * 0.031, 0.786, 0.034, 0.021, 0.041, 0.029)
  for (let k = 0; k < 4; k++) {
    const z = -0.034 + k * 0.022
    m.tube(
      wrist,
      glove,
      [a + 0.023 * side, 0.779, z],
      [a + 0.012 * side, 0.712 + 0.007 * Math.abs(1.5 - k), z],
      0.016,
      0.012,
      5,
      tint(glove, 0.74),
    )
  }
}

export function person(appearance) {
  const job = Object.hasOwn(outfits, appearance.outfit) ? appearance.outfit : 'villager'
  const key = [job, appearance.hair, appearance.build, appearance.seed].join('|')
  if (patterns.has(key)) return patterns.get(key)
  const [cloth, hose, trim, hat, robe] = outfits[job]
  const seed = (appearance.seed ?? seedFor(key)) >>> 0
  const hero = job === 'runner'
  const broad = appearance.build === 'broad'
  const tall = appearance.build === 'tall'
  const width = broad ? 1.14 : tall ? 0.97 : 1
  const plate = job === 'soldier' || job === 'warden'
  const coat =
    hero || plate ? cloth : dye(cloth, lots[(seed >>> 3) % lots.length], job === 'villager' ? 0.62 : 0.16)
  const look = {
    width,
    hero,
    broad,
    job,
    plate,
    robe,
    seed,
    coat,
    hose,
    trim,
    hat,
    skin: skinTones[seed % skinTones.length],
    hair: new THREE.Color(appearance.hair || '#513823').getHex(),
  }
  const m = new Pattern()
  const pelvis = m.joint('pelvis', null, 0, 0.93, 0)
  const chest = m.joint('chest', pelvis, 0, 1.035, 0)
  const head = m.joint('head', chest, 0, 1.545, 0)
  look.hips = [-1, 1].map((s, i) => m.joint('hip' + i, pelvis, s * 0.101 * width, 0.93, 0))
  trunk(m, pelvis, chest, look)
  limb(m, pelvis, chest, -1, 0, look)
  limb(m, pelvis, chest, 1, 1, look)
  face(m, head, look)
  if (hero || job === 'warden') travelGear(m, chest, look)
  const height = hero ? 1 : tall ? 1.055 : job === 'dancer' ? 0.96 : 0.966 + (seed % 8) * 0.008
  const model = { ...m.finish(), seed, height, robe, hero }
  patterns.set(key, model)
  return model
}

let weapon
export function sword() {
  if (!weapon) {
    const m = new Pattern()
    const steel = 0xc3d1d5
    // The diamond-section blade starts at the crossguard. A pair of copper
    // quillons and a wrapped grip keep the hand clear of the sharpened edge.
    m.loft(
      0,
      steel,
      [
        [0.093, 0.039, 0.009],
        [0.208, 0.04, 0.012],
        [0.844, 0.023, 0.006],
        [0.98, 0.002, 0.001],
      ],
      4,
    )
    for (const s of [-1, 1]) {
      m.tube(0, 0x667881, [0, 0.123, s * 0.012], [0, 0.784, s * 0.007], 0.006, 0.002, 4)
      m.tube(0, brass, [0, 0.089, 0], [s * 0.124, 0.065, 0], 0.024, 0.012, 6)
      m.bead(0, brass, s * 0.123, 0.065, 0, 0.019)
    }
    m.tube(0, hide, [0, -0.117, 0], [0, 0.086, 0], 0.022, 0.019, 8)
    m.bead(0, brass, 0, -0.119, 0, 0.034, 0.04, 0.031, 8)
    m.bead(0, brass, 0, 0.091, 0, 0.045, 0.037, 0.023, 8)
    m.bead(0, 0x8b3020, 0, 0.094, -0.021, 0.017)
    weapon = m.finish().geo
  }
  return weapon
}

// The fighting edge, spine and guard keep the smith's signature, even on
// the hip. A shared pair of geometries per item keeps changing kit cheap.
const smiths = {
  worn_blade: [0xb7c5ca, 0x825032, 0.98, 0.04, 0],
  arming_sword: [0xc8dae2, 0xb24f31, 1.044, 0.051, 0],
  fjord_longsword: [0x9ec0d3, 0x285454, 1.22, 0.047, 0.018],
  halcyran_sabre: [0xffdc9d, 0x7b3823, 1.013, 0.045, 0.156],
  ember_blade: [0x362735, 0xf57125, 1.064, 0.073, 0.03],
  skysteel_sabre: [0xa4f1f6, 0x3376a7, 1.18, 0.044, 0.211],
}
const racks = new Map()
export function armament(name) {
  const id = Object.hasOwn(smiths, name) ? name : 'worn_blade'
  if (racks.has(id)) return racks.get(id)
  const [steel, wrap, len, w, arc] = smiths[id]
  const gear = (sheathed) => {
    if (!sheathed && id === 'worn_blade') return sword()
    const m = new Pattern()
    const profile = (t) => [0.093 + (len - 0.093) * t, arc * t * t]
    const rows = [0, 0.13, 0.55, 0.81, 0.926, 1].map((t) => {
      const [h, x] = profile(t)
      return [
        h,
        w * (sheathed ? 0.99 : 1) * (t > 0.925 ? 0.27 : t > 0.8 ? 0.67 : 1) + (sheathed ? 0.019 : 0),
        sheathed ? 0.029 : 0.012,
        0,
        x,
        t === 1 ? brass : sheathed ? hide : steel,
      ]
    })
    m.loft(0, steel, rows, sheathed ? 8 : 4)
    for (const s of [-1, 1]) {
      m.tube(0, brass, [0, 0.087, 0], [s * 0.134, 0.054 + arc * 0.23, 0], 0.021, 0.015, 6)
      m.bead(0, wrap, s * 0.131, 0.053 + arc * 0.23, 0, 0.027)
      if (!sheathed)
        for (let i = 0; i < 3; i++) {
          const [y0, x0] = profile(i * 0.26),
            [y1, x1] = profile(i * 0.26 + 0.26)
          m.tube(0, wrap, [x0, y0, 0.012 * s], [x1, y1, 0.012 * s], 0.007, 0.005, 4)
        }
    }
    if (sheathed)
      for (const t of [0, 0.13, 0.855]) {
        const [y, x] = profile(t)
        const size = (t > 0.8 ? 0.76 : 1) * w + 0.025
        m.loft(
          0,
          brass,
          [
            [y, size, 0.035, 0, x],
            [y + 0.041, size, 0.035, 0, x],
          ],
          8,
        )
      }
    if (arc > 0.06) m.tube(0, brass, [0.12, 0.067, 0], [0.051, -0.11, 0], 0.013, 0.012, 6)
    m.tube(0, wrap, [0, -0.131, 0], [0, 0.086, 0], 0.025, 0.021, 8)
    m.bead(0, brass, 0, -0.137, 0, 0.037, 0.049, 0.037)
    m.bead(0, brass, 0, 0.094, 0, 0.055, 0.038, 0.036)
    m.bead(0, wrap, 0, 0.094, 0.034, 0.017)
    return m.finish().geo
  }
  const result = { blade: gear(false), sheath: gear(true) }
  racks.set(id, result)
  return result
}
