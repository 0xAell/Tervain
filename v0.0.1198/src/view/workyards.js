// Five working instruments. Each has its own local axes, a solid base
// made with the town kit, and just a few moving batches on pivots.
import * as THREE from 'three'
import { G, Kit } from './kit.js'
import { usedArtifact } from '../sim/workyards.js'

const tau = 2 * Math.PI,
  half = Math.PI / 2,
  sides = [-1, 1]
const gold = 0xe7b757,
  bronze = 0xb57339,
  iron = 0x31323a,
  steel = 0x808799,
  wine = 0x852729,
  slate = 0x29475d,
  fir = 0x316d65,
  ash = 0x745344,
  pine = 0x4f3026,
  bone = 0xe2d7ad,
  deep = 0x101c27,
  flame = 0xff7b29,
  heart = 0xffed94,
  ember = 0xd93611,
  lime = 0xc3fb93

function slab(k, c, x, y, z, w, h, d, roll = 0, bucket = 'solid') {
  k.add(bucket, G.box(w, h, d), c, [x, y, z, 0, 1, 1, 1, 0, roll])
}
function pipe(k, c, x, y, z, r, h, rt = r, n = 12, bucket = 'solid') {
  k.add(bucket, G.cyl(rt, r, h, n), c, [x, y, z])
}
function bezel(k, c, x, y, z, r, width, dial = true) {
  const g = G.torus(r, width, tau, 24)
  if (!dial) g.rotateX(half)
  k.add('solid', g, c, [x, y, z])
}
function knob(k, c, x, y, z, r, bucket = 'solid') {
  k.add(bucket, G.sphere(r, 8, 6), c, [x, y, z])
}
function rod(k, c, a, b, r = 0.06) {
  const p = new THREE.Vector3(...a),
    v = new THREE.Vector3(...b).sub(p)
  const geometry = G.cyl(r, r, v.length(), 8)
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()))
  k.add('solid', geometry, c, a)
}
function turner(root, mats, name, x, y, z, sculpt) {
  const k = new Kit()
  sculpt(k)
  const body = k.build(mats)
  body.position.set(x, y, z)
  body.name = name
  root.add(body)
  return body
}
function plate(k, r, theme) {
  pipe(k, slate, 0, -0.36, 0, r + 0.22, 0.415, r + 0.12, 12, 'masonry')
  pipe(k, bronze, 0, 0.047, 0, r + 0.13, 0.045, r + 0.11, 12)
  pipe(k, theme, 0, 0.085, 0, r + 0.055, 0.035, r + 0.055, 12, 'paving')
  for (let i = 0; i < 12; i++) {
    const a = (tau * (i + 0.5)) / 12
    k.add('solid', G.box(0.073, 0.035, 0.23), gold, [
      Math.sin(a) * (r - 0.18),
      0.117,
      Math.cos(a) * (r - 0.18),
      a,
    ])
  }
}
function aureole(k, r, c) {
  bezel(k, bronze, 0, 0, 0, r, 0.065)
  bezel(k, gold, 0, 0, 0.035, r - 0.068, 0.022)
  for (let i = 0; i < 12; i++) {
    const t = (tau * i) / 12,
      d = i % 3 ? 0.084 : 0.2
    slab(k, i % 3 ? gold : c, -Math.sin(t) * r, Math.cos(t) * r, 0, 0.066, d, 0.115, t)
  }
}

export function hearth(k, b) {
  const f = b.d / 2
  for (const s of sides) {
    const x = s * 5.15
    const z = f + 0.36
    // Firebricks frame the opening, with a grille and a pan of coals.
    slab(k, iron, x, 0, z, 3.39, 2.54, 0.63)
    for (const q of sides) {
      for (let i = 0; i < 6; i++)
        slab(k, i % 2 ? ash : 0x895547, x + q * 1.45, 0.27 + i * 0.344, z + 0.32, 0.52, 0.323, 0.48)
      slab(k, bronze, x + q * 1.45, 0.24, z + 0.55, 0.092, 2.17, 0.12)
    }
    slab(k, slate, x, 0, z + 0.24, 3.79, 0.35, 1.35, 0, 'masonry')
    slab(k, bronze, x, 0.35, z + 0.24, 3.38, 0.14, 1.38)
    slab(k, deep, x, 0.51, z + 0.31, 2.34, 1.62, 0.062)
    for (let i = -5; i <= 5; i++) {
      const h = 0.65 + 0.27 * Math.sin(i * 3.89) + 0.06 * i
      k.add('glow', G.cone(0.29, h, 6), i % 2 ? ember : flame, [x + i * 0.18, 0.54, z + 0.49, 0.18])
      k.add('glow', new THREE.OctahedronGeometry(0.132), i % 2 ? flame : heart, [x + i * 0.188, 0.64, z + 0.59])
    }
    for (let i = -4; i <= 4; i++) slab(k, iron, x + 0.25 * i, 0.52, z + 0.71, 0.052, 0.93, 0.08)
    slab(k, bronze, x, 0.95, z + 0.74, 2.33, 0.074, 0.09)
    for (let j = 0; j < 3; j++)
      slab(k, j === 1 ? bronze : slate, x, 2.33 + 0.21 * j, z + 0.23, 3.83 - 0.19 * j, 0.21, 1.16 - j * 0.19)
    knob(k, gold, x, 2.56, z + 0.76, 0.17)
    // Banded stacks are visible above the roof from the market.
    const a = s * b.w * 0.3
    slab(k, ash, a, 0, -b.d * 0.25, 2, b.h + 7, 2, 0, 'masonry')
    for (const m of [3.7, 5.93, 6.53]) slab(k, iron, a, b.h + m, -b.d * 0.25, 2.22, 0.27, 2.22)
    for (const m of [-1, 1]) pipe(k, bronze, a + m * 0.51, b.h + 6.9, -b.d * 0.25, 0.39, 1.31)
    slab(k, ember, a, b.h + 7.08, -b.d * 0.25, 1.39, 0.093, 1.39, 0, 'glow')
  }
}

function smith(k, root, mats) {
  // Ram and countermass travel in opposite directions. The guide stops
  // just above the nail, and sparks leave the actual impact point.
  slab(k, slate, 0, -0.48, 0, 3.82, 0.59, 2.29, 0, 'masonry')
  slab(k, bronze, 0, 0.105, 0, 3.61, 0.076, 2.04)
  slab(k, pine, 0, 0.18, 0, 3.52, 0.059, 1.98, 0, 'plank')
  for (const s of sides) {
    const x = 1.27 * s
    slab(k, iron, x, 0.19, -0.53, 0.34, 2.86, 0.4)
    slab(k, bronze, x, 0.38, -0.314, 0.182, 2.46, 0.042)
    for (const y of [0.25, 0.64, 2.36, 2.84]) slab(k, steel, x, y, -0.53, 0.48, 0.124, 0.49)
    rod(k, ash, [x, 0.64, -0.46], [x * 1.23, 0.31, 0.8], 0.1)
    slab(k, iron, x, 2.05, -0.5, 0.17, 1.05, 0.19, s * -0.71)
    slab(k, gold, s * 0.38, 1.46, -0.37, 0.079, 1.34, 0.1)
    knob(k, gold, x, 2.9, -0.26, 0.12)
  }
  slab(k, pine, 0, 2.83, -0.22, 3.24, 0.36, 1.03, 0, 'plank')
  slab(k, wine, 0, 2.89, 0.35, 2.31, 0.21, 0.05)
  for (const s of sides) slab(k, bronze, 1.1 * s, 2.81, -0.22, 0.2, 0.43, 1.15)
  pipe(k, ash, 0, 0.22, 0.25, 0.57, 0.54, 0.49, 10, 'plank')
  for (const y of [0.25, 0.59]) pipe(k, iron, 0, y, 0.25, 0.6, 0.085, 0.57, 10)
  slab(k, steel, 0, 0.75, 0.25, 1.01, 0.104, 0.66)
  slab(k, iron, 0, 0.84, 0.25, 0.55, 0.27, 0.53)
  slab(k, steel, -0.14, 1.09, 0.25, 1.33, 0.155, 0.65)
  k.add('solid', G.cone(0.204, 0.56, 9).rotateZ(-half), steel, [0.5, 1.158, 0.25])
  slab(k, flame, 0, 1.247, 0.24, 1.2, 0.082, 0.131, 0, 'glow')
  slab(k, heart, -0.47, 1.24, 0.24, 0.19, 0.101, 0.27, 0, 'glow')
  const striker = turner(root, mats, 'drop-hammer', 0, 1.332, 0.25, (m) => {
    slab(m, steel, 0, 0, 0, 0.47, 0.24, 0.47)
    slab(m, iron, 0, 0.205, -0.083, 0.66, 0.29, 0.7)
    slab(m, bronze, 0, 0.302, -0.036, 0.7, 0.1, 0.71)
    slab(m, steel, 0, 0.44, -0.054, 0.275, 1.46, 0.281)
    slab(m, gold, 0, 1.78, -0.054, 0.35, 0.195, 0.35)
  })
  const weight = turner(root, mats, 'counterweight', -0.85, 2.2, -0.63, (m) => {
    pipe(m, iron, 0, 0.33, 0, 0.038, 1.5)
    pipe(m, slate, 0, 0, 0, 0.21, 0.38)
    pipe(m, gold, 0, 0.08, 0, 0.219, 0.046)
  })
  const sparks = turner(root, mats, 'impact', 0, 1.337, 0.25, (m) => {
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4,
        r = 0.37 + (i % 7) * 0.12
      m.add('glow', new THREE.OctahedronGeometry(0.035), i % 2 ? heart : flame, [
        r * Math.sin(a),
        0.25 + (0.5 * ((i * 11) % 13)) / 13,
        0.62 * r * Math.cos(a),
        a,
        1,
        2.15,
        1,
        0.73,
      ])
    }
  })
  const stamp = turner(root, mats, 'accord-mark', 0, 3.01, 0.42, (m) => {
    knob(m, wine, 0, 0, 0, 0.31)
    bezel(m, gold, 0, 0, 0.1, 0.32, 0.051)
    for (const side of sides) slab(m, heart, 0, -0.17, 0.29, 0.056, 0.34, 0.052, 0.56 * side, 'glow')
  })
  return (used, t) => {
    stamp.visible = used
    const phase = (t * 0.62) % 1
    const lift =
      phase < 0.65
        ? 0.5 - 0.5 * Math.cos((Math.PI * phase) / 0.65)
        : phase < 0.8
          ? 1 - ((phase - 0.65) / 0.15) ** 2
          : 0
    striker.position.y = 1.332 + lift * 0.63
    weight.position.y = 2.23 - lift * 0.63
    const f = (phase - 0.8) * 4.8
    sparks.visible = f >= 0 && f < 1
    if (sparks.visible) {
      sparks.scale.set(f, f * (1 - f) * 4, f)
      sparks.position.y = 1.34 + 0.39 * f * (1 - f)
    }
  }
}

function still(k, root, mats) {
  const x = -0.52,
    copper = 0xbc5a36
  slab(k, slate, 0, -0.43, 0, 3.1, 0.56, 2.29, 0, 'masonry')
  slab(k, gold, 0, 0.127, 0, 3.06, 0.068, 2.19)
  pipe(k, pine, x, 0.17, 0, 0.836, 0.5, 0.8, 16, 'masonry')
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.23
    k.add('glow', G.box(0.12, 0.24, 0.075), i % 2 ? flame : heart, [
      x + Math.sin(a) * 0.804,
      0.28,
      Math.cos(a) * 0.804,
      a,
    ])
  }
  pipe(k, iron, x, 0.59, 0, 0.89, 0.076, 0.89, 16)
  k.add('solid', G.sphere(0.77, 16, 10), copper, [x, 1.21, 0])
  for (const y of [1.048, 1.25, 1.423]) bezel(k, gold, x, y, 0, 0.77, 0.036, false)
  pipe(k, bronze, x, 1.68, 0, 0.67, 0.084, 0.68, 16)
  pipe(k, copper, x, 1.77, 0, 0.64, 0.33, 0.27, 16)
  pipe(k, bronze, x, 2.09, 0, 0.219, 0.5)
  bezel(k, gold, x, 2.22, 0, 0.214, 0.043, false)
  // One continuous copper worm winds down into the receiver.
  const points = [
    [x, 2.57, 0],
    [x, 2.8, 0],
    [x + 0.18, 2.93, 0],
    [0.7, 2.93, 0],
    [1.12, 2.7, 0],
  ]
  for (let i = 0; i <= 68; i++) {
    const a = (tau * 4 * i) / 68
    points.push([0.83 + Math.cos(a) * 0.347, 2.54 - (1.18 * i) / 68, Math.sin(a) * 0.347])
  }
  points.push([1.17, 1.25, 0.26], [0.85, 1.128, 0.31], [0.85, 1.02, 0.31])
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  k.add('solid', new THREE.TubeGeometry(curve, 125, 0.053, 7, false), gold, [0, 0, 0])
  for (const side of sides) {
    rod(k, pine, [0.85 + 0.522 * side, 0.2, -0.48], [0.85 + 0.522 * side, 2.77, -0.48], 0.078)
    knob(k, bronze, 0.85 + 0.522 * side, 2.82, -0.48, 0.123)
  }
  slab(k, ash, 0.83, 2.56, -0.46, 1.24, 0.145, 0.32)
  for (const s of sides) {
    slab(k, ash, 0.83 + s * 0.46, 0.18, 0.13, 0.18, 0.285, 0.91)
  }
  slab(k, pine, 0.83, 0.44, 0.19, 1.23, 0.074, 0.92, 0, 'plank')
  pipe(k, fir, 0.85, 0.52, 0.31, 0.31, 0.18, 0.274)
  pipe(k, gold, 0.85, 0.69, 0.31, 0.31, 0.06, 0.31)
  pipe(k, lime, 0.85, 0.747, 0.31, 0.258, 0.021, 0.258, 16, 'glow')
  const drop = turner(root, mats, 'tincture', 0.85, 1, 0.31, (m) => {
    m.add('glow', new THREE.OctahedronGeometry(0.049), lime, [0, 0, 0, 0, 1, 1.71, 1])
  })
  const bottles = turner(root, mats, 'remedy', 0, 0, 0, (m) => {
    for (const u of [0.32, 0.59, 1.19]) {
      pipe(m, fir, u, 0.527, 0.531, 0.109, 0.21)
      pipe(m, bronze, u, 0.73, 0.531, 0.046, 0.135)
      pipe(m, lime, u, 0.57, 0.531, 0.117, 0.087, 0.117, 8, 'glow')
      knob(m, bone, u, 0.863, 0.531, 0.05)
    }
  })
  return (used, t) => {
    const f = (t * 1.23) % 1
    drop.position.y = 1.017 - 0.3 * f * f
    drop.scale.setScalar(Math.min(1, f * 5))
    bottles.visible = used
  }
}
function jewel(m, r) {
  aureole(m, r, gold)
  for (const s of sides) slab(m, gold, s * r, -0.09, 0, 0.18, 0.18, 0.18)
  m.add('solid', G.sphere(1, 16, 9), 0x2679a3, [0, 0, 0, 0, r - 0.07, r - 0.07, 0.14])
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const l = Math.cos((i - 2) * 0.37) * (r - 0.12)
      slab(
        m,
        [0x41ace5, 0x7aeada, 0xfde7ac, 0xf8906b, 0xe575a8][i],
        -0.32 * l - 0.15 * (i - 2),
        -0.935 * l + 0.052 * (i - 2),
        s * 0.132,
        0.046,
        l * 2,
        0.027,
        -0.329,
        'glow',
      )
    }
  }
}

function nest(k, root, mats) {
  plate(k, 1.01, slate)
  pipe(k, slate, 0, 0.114, 0, 0.69, 0.64, 0.48, 12, 'masonry')
  pipe(k, bronze, 0, 0.68, 0, 0.53, 0.1)
  pipe(k, bone, 0, 0.78, 0, 0.52, 0.24, 0.78, 12, 'masonry')
  pipe(k, gold, 0, 1.02, 0, 0.81, 0.089, 0.81)
  for (let i = 0; i < 35; i++) {
    const a = i * 2.4,
      r = 0.69 + 0.09 * Math.sin(i * 1.7)
    const y = 1.149 + (i % 6) * 0.049
    const tip = a + 0.5
    rod(
      k,
      i % 2 ? ash : pine,
      [r * Math.sin(a), y - 0.069, r * Math.cos(a)],
      [r * Math.sin(tip), y + 0.039, r * Math.cos(tip)],
      0.047,
    )
    if (i % 3 === 0) knob(k, bone, 0.451 * Math.sin(a), 1.31, 0.451 * Math.cos(a), 0.171)
  }
  for (const s of sides) {
    rod(k, bronze, [s * 0.61, 0.831, 0], [s * 0.744, 1.741, 0])
    knob(k, gold, s * 0.744, 1.741, 0, 0.097)
  }
  const lens = turner(root, mats, 'windglass', 0, 1.74, 0, (m) => jewel(m, 0.67))
  return (used, t) => {
    lens.visible = !used
    lens.rotation.x = -0.28 + Math.sin(t) * 0.09
  }
}
function gallery(k, root, mats) {
  for (const s of sides) {
    const x = s * 4.7
    slab(k, bone, x, -0.32, 0, 1.26, 0.86, 1.37, 0, 'masonry')
    slab(k, ash, x, 0.51, 0, 0.64, 6.34, 0.75, 0, 'plank')
    slab(k, fir, x, 0.53, 0.39, 0.37, 5.8, 0.046)
    for (const u of [0.48, 1.24, 3.31, 5.71, 6.58]) slab(k, gold, x, u, 0, 0.89, 0.145, 0.95)
    for (const u of [2.23, 4.43]) slab(k, gold, x, u - 0.22, 0.45, 0.28, 0.38, 0.047, 0.76)
    slab(k, pine, x, 4.65, 0, 0.39, 2.42, 0.45, s * 0.82)
    rod(k, bronze, [x, 0.71, 0.51], [x, 5.69, 0.51])
    knob(k, gold, x, 6.93, 0, 0.26)
  }
  slab(k, slate, 0, 6.22, 0, 10.9, 0.53, 1.16, 0, 'plank')
  slab(k, gold, 0, 6.32, 0, 11, 0.081, 1.19)
  k.add('slate', G.gable(11.37, 2.58, 1.09), fir, [0, 6.76, 0])
  slab(k, bronze, 0, 7.8, 0, 11.46, 0.19, 0.21)
  for (const x of [-4.7, 0, 4.7]) {
    pipe(k, gold, x, 7.8, 0, 0.165, 0.43, 0.066)
    knob(k, gold, x, 8.27, 0, 0.11)
  }
  const bells = [],
    clappers = []
  for (let n = 0; n < 5; n++) {
    const x = (n - 2) * 1.7,
      size = 1 - Math.abs(n - 2) * 0.107
    slab(k, bronze, x, 5.91, 0, 0.26, 0.4, 0.43)
    const bell = turner(root, mats, 'bell-' + n, x, 6, 0, (m) => {
      pipe(m, iron, 0, -0.49, 0, 0.084, 0.51)
      pipe(m, gold, 0, -0.55, 0, 0.44, 0.133, 0.17, 20)
      pipe(m, bronze, 0, -1.14, 0, 0.538, 0.63, 0.35, 20)
      pipe(m, gold, 0, -1.33, 0, 0.688, 0.2, 0.53, 20)
      pipe(m, bronze, 0, -1.43, 0, 0.71, 0.11, 0.69, 20)
      for (const y of [-0.62, -0.93, -1.09]) bezel(m, gold, 0, y, 0, 0.396 + (-y - 0.6) * 0.28, 0.032, false)
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        m.add('solid', new THREE.OctahedronGeometry(0.08), bone, [
          0.46 * Math.sin(a),
          -0.771,
          0.46 * Math.cos(a),
          a,
        ])
      }
    })
    bell.scale.setScalar(size)
    const clapper = turner(bell, mats, 'tongue-' + n, 0, -0.62, 0, (m) => {
      pipe(m, iron, 0, -1, 0, 0.044, 1)
      knob(m, iron, 0, -1, 0, 0.172)
    })
    bells.push(bell)
    clappers.push(clapper)
  }
  const ring = turner(root, mats, 'setting', 0, 6.53, 0.81, (m) => aureole(m, 1.18, bronze))
  const lens = turner(ring, mats, 'windglass', 0, 0, 0, (m) => jewel(m, 1))
  const rays = turner(lens, mats, 'signal', 0, 0, 0, (m) => {
    for (let i = 0; i < 12; i++) {
      const t = (i * tau) / 12
      slab(
        m,
        i % 2 ? heart : 0x87effd,
        -Math.sin(t) * 1.16,
        Math.cos(t) * 1.16,
        0,
        0.076,
        i % 2 ? 0.41 : 0.72,
        0.073,
        t,
        'glow',
      )
    }
  })
  return (used, t) => {
    lens.visible = used
    lens.rotation.y = Math.sin(t * 0.54) * 0.296
    rays.rotation.z = t * 0.26
    for (let j = 0; j < 5; j++) {
      const a = t * (2.54 + 0.12 * j) + j * 1.16
      bells[j].rotation.z = Math.sin(a) * (used ? 0.41 : 0.044)
      clappers[j].rotation.z = Math.cos(a) * (used ? 0.327 : 0.074)
    }
  }
}

function brazier(k, root, mats, o) {
  const high = o.kind === 'beacon'
  if (high) {
    plate(k, 0.81, slate)
    pipe(k, ash, 0, 0.12, 0, 0.55, 0.83, 0.47, 12, 'masonry')
    pipe(k, iron, 0, 0.88, 0, 0.64, 0.31, 0.83, 12)
    for (const y of [0.24, 0.78, 1.17]) bezel(k, gold, 0, y, 0, y === 1.17 ? 0.83 : 0.54, 0.043, false)
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10
      k.add('solid', G.box(0.084, 0.42, 0.107), bronze, [
        Math.cos(a) * 0.78,
        1.16,
        Math.sin(a) * 0.78,
        a,
        1,
        1,
        1,
        0.19,
      ])
      k.add('solid', new THREE.DodecahedronGeometry(0.22), iron, [
        Math.cos(a) * 0.51,
        1.218,
        Math.sin(a) * 0.51,
      ])
    }
  } else {
    pipe(k, slate, 0, -0.82, 0, 0.45, 1.77, 0.33, 8, 'masonry')
    pipe(k, pine, 0, 0.94, 0, 0.184, 2.1, 0.16, 8, 'plank')
    for (const y of [0.07, 0.82, 1.38, 2.67, 2.91])
      pipe(k, bronze, 0, y, 0, y < 0.95 ? 0.42 : 0.238, 0.12, 0.2, 8)
    pipe(k, slate, 0, 2.94, 0, 0.23, 0.3, 0.536, 6)
    pipe(k, gold, 0, 3.22, 0, 0.56, 0.085, 0.56, 6)
    for (let i = 0; i < 6; i++)
      pipe(k, iron, Math.sin((i * tau) / 6) * 0.49, 3.24, Math.cos((i * tau) / 6) * 0.49, 0.038, 0.96)
    pipe(k, fir, 0, 4.17, 0, 0.69, 0.51, 0.11, 6)
    knob(k, gold, 0, 4.76, 0, 0.114)
  }
  const fire = turner(root, mats, 'fire', 0, high ? 1.21 : 3.3, 0, (m) => {
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7
      m.add('glow', new THREE.OctahedronGeometry(1), i % 3 ? flame : heart, [
        Math.sin(a) * 0.29,
        0.34,
        Math.cos(a) * 0.31,
        a,
        0.252,
        0.47 + 0.28 * Math.sin(i * 1.75),
        0.27,
        0.25,
      ])
    }
    m.add('glow', G.cone(0.32, 1.16, 7), heart, [0, 0.02, 0])
  })
  const upper = high
    ? turner(root, mats, 'crown', -3.82, 18.6, -8.18, (m) => {
        pipe(m, flame, 0, 0, 0, 1.82, 1.62, 1.29, 12, 'glow')
        for (const s of sides) knob(m, heart, s * 0.54, 0.81, 1.18, 0.65, 'glow')
      })
    : null
  return (used, t) => {
    fire.visible = used
    if (upper) {
      upper.visible = used
      upper.rotation.y = t * 1.84
    }
    const scale = high ? 1 : 0.652
    fire.scale.set(scale, scale * (1 + Math.sin(t * 13) * 0.089), scale)
    fire.rotation.y = t * 0.79
  }
}

const designs = { anvil: smith, still, lens: nest, bells: gallery, beacon: brazier, lantern: brazier }
export function workyard(o, mats) {
  const k = new Kit(),
    root = new THREE.Group()
  root.name = o.id
  root.position.set(o.x, o.y, o.z)
  root.rotation.y = o.yaw || 0
  const animate = designs[o.kind](k, root, mats, o)
  root.add(k.build(mats))
  root.userData.update = (game, t) => animate(usedArtifact(game, o), t)
  animate(false, 0)
  return root
}
