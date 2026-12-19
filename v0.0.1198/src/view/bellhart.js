// A high-stepping working deer. A split, upturned rack leaves a gap for the
// lantern arch. Pendants, the two letter boxes and the ears all swing separately.
import { Actor, Pattern, tint, dye, TAU, damp, ease } from './figure-mesh.js'
import { limbLinks, strideAnimal } from './figures.js'

const ivory = 0xffe8bb,
  brass = 0xf7b648,
  hoof = 0x36231e,
  leather = 0x71351c
const harness = {
  rillmarch: [0x9a4d24, 0x097778],
  saltreach: [0xb9aa98, 0x285386],
  ember: [0x4e3128, 0xab3725],
  skyreach: [0xd6c8b2, 0x613581],
  sunmere: [0xb96831, 0x077877],
  lanternfen: [0x6d483a, 0x37744a],
}
const cache = new Map()

function rack(m, h, s) {
  const antler = 0xb27440
  const fork = (a, b, r, t, c = antler, d = ivory) =>
    m.tube(h, c, [s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], r, t, 6, d)
  const brow = [0.09, 1.828, 0.789]
  const base = [0.162, 1.999, 0.722],
    beam = [0.312, 2.14, 0.55],
    elbow = [0.465, 2.26, 0.487]
  fork(brow, base, 0.046, 0.038, hoof, antler)
  fork(base, beam, 0.042, 0.035, antler, antler)
  fork(beam, elbow, 0.034, 0.023, antler, 0xe7be7d)
  fork(elbow, [0.516, 2.5, 0.594], 0.024, 0.004, 0xe7be7d)
  fork(elbow, [0.611, 2.394, 0.413], 0.023, 0.003, 0xe7be7d)
  fork(base, [0.191, 2.159, 0.858], 0.028, 0.005)
  fork(beam, [0.322, 2.399, 0.671], 0.026, 0.004)
  fork([0.111, 1.88, 0.764], [0.134, 1.933, 0.747], 0.045, 0.044, brass, brass)
}
function letters(m, j, s, livery) {
  const x = 0.328 * s
  const ink = tint(livery, 0.55)
  // Brass-framed leather box with a striped flap, buckle, wax seal and a tube.
  m.box(j, leather, x, 1.023, -0.086, 0.238, 0.44, 0.675)
  m.box(j, ink, x + s * 0.024, 1.03, -0.086, 0.219, 0.38, 0.62)
  m.box(j, livery, x + s * 0.037, 1.153, -0.086, 0.228, 0.212, 0.682)
  m.box(j, brass, x + s * 0.042, 1.06, -0.086, 0.232, 0.028, 0.678)
  for (const z of [-0.329, 0.156]) {
    m.box(j, leather, x + s * 0.057, 1.058, z, 0.209, 0.435, 0.05)
    m.box(j, brass, x + s * 0.157, 1.074, z, 0.033, 0.06, 0.064)
  }
  m.bead(j, brass, x + s * 0.159, 1.06, -0.086, 0.018, 0.064, 0.064, 8)
  m.bead(j, 0xb52818, x + s * 0.17, 1.06, -0.086, 0.019, 0.041, 0.041, 8)
  m.tube(j, ivory, [x, 1.305, -0.482], [x, 1.305, 0.265], 0.068)
  for (const z of [-0.331, 0.151]) m.tube(j, leather, [x, 1.305, z], [x, 1.305, z + 0.049], 0.073)
}
function legs(m, spine, i, coat) {
  const s = i % 2 ? 1 : -1,
    back = i >= 2
  const x = (back ? 0.165 : 0.14) * s
  const z = back ? -0.425 : 0.404
  const kneez = z + (back ? 0.17 : -0.115)
  const footz = z + (back ? -0.085 : 0.056)
  const leg = m.joint('leg' + i, spine, x, 1.015, z)
  const knee = m.joint('knee' + i, leg, x, 0.641, kneez)
  const foot = m.joint('foot' + i, knee, x, 0.107, footz)
  m.loft(
    leg,
    coat,
    [
      [0.589, 0.065, 0.066, kneez, x, coat, [leg, knee, 0.8]],
      [0.68, 0.085, 0.08, kneez, x],
      [0.91, back ? 0.123 : 0.091, back ? 0.184 : 0.125, z, x],
      [1.094, 0.092, 0.123, z, x],
    ],
    7,
  )
  const hock = back ? z - 0.128 : z + 0.009
  m.loft(
    knee,
    coat,
    [
      [0.081, 0.042, 0.044, footz, x, ivory],
      [0.185, 0.037, 0.036, footz - 0.013, x, ivory],
      [0.217, 0.037, 0.044, footz - 0.019, x, tint(coat, 0.58)],
      [0.398, 0.049, 0.056, hock, x, tint(coat, 0.71)],
      [0.46, 0.055, 0.069, (hock * 2 + kneez) / 3, x],
      [0.645, 0.068, 0.074, kneez, x],
    ],
    7,
  )
  m.loft(
    foot,
    hoof,
    [
      [0.006, 0.057, 0.089, footz + 0.021, x],
      [0.07, 0.054, 0.075, footz + 0.008, x],
      [0.124, 0.043, 0.049, footz, x],
    ],
    6,
  )
}

function shape(realm) {
  if (cache.has(realm)) return cache.get(realm)
  const [coat, livery] = harness[realm]
  const m = new Pattern()
  const spine = m.joint('spine', -1, 0, 1, 0)
  const neck = m.joint('neck', spine, 0, 1.134, 0.41)
  const head = m.joint('head', neck, 0, 1.698, 0.715)
  const tail = m.joint('tail', spine, 0, 1.125, -0.606)
  const bell = m.joint('bell', neck, 0, 1.228, 0.749)
  const bib = dye(coat, ivory, 0.79)
  // Barrel, shoulder and pale rump.
  m.loft(
    spine,
    coat,
    [
      [-0.701, 0.072, 0.12, 1.036, 0, bib],
      [-0.571, 0.219, 0.218, 1.01],
      [-0.373, 0.259, 0.245, 0.988],
      [-0.063, 0.271, 0.271, 0.98],
      [0.311, 0.253, 0.304, 0.997],
      [0.478, 0.202, 0.274, 1.025],
      [0.611, 0.129, 0.17, 1.069, 0, bib],
    ],
    10,
    true,
  )
  m.loft(
    tail,
    bib,
    [
      [0.902, 0.025, 0.038, -0.814],
      [1.009, 0.09, 0.066, -0.757],
      [1.139, 0.068, 0.072, -0.609, 0, coat],
    ],
    7,
  )
  m.loft(
    neck,
    coat,
    [
      [1.015, 0.192, 0.165, 0.454, 0, coat, [spine, neck, 0.2]],
      [1.214, 0.184, 0.211, 0.502],
      [1.523, 0.119, 0.159, 0.637],
      [1.718, 0.102, 0.128, 0.719],
    ],
    9,
  )
  m.loft(
    neck,
    bib,
    [
      [1.021, 0.022, 0.033, 0.607],
      [1.23, 0.125, 0.064, 0.666],
      [1.509, 0.082, 0.044, 0.763],
      [1.693, 0.063, 0.044, 0.829],
    ],
    7,
  )
  m.loft(neck, livery, [
    [1.217, 0.193, 0.249, 0.509],
    [1.238, 0.199, 0.25, 0.516, 0, brass],
    [1.354, 0.179, 0.226, 0.567, 0, livery],
    [1.376, 0.179, 0.223, 0.574, 0, brass],
  ])
  m.tube(bell, leather, [0, 1.265, 0.732], [0, 1.156, 0.783], 0.019)
  m.loft(bell, brass, [
    [1.022, 0.101, 0.101, 0.781],
    [1.067, 0.08, 0.08, 0.781],
    [1.147, 0.057, 0.057, 0.781],
    [1.169, 0.017, 0.017, 0.781],
  ])
  m.bead(bell, hoof, 0, 1.013, 0.781, 0.028, 0.03, 0.028)
  m.loft(
    head,
    coat,
    [
      [0.614, 0.094, 0.083, 1.746],
      [0.708, 0.15, 0.172, 1.743],
      [0.826, 0.158, 0.164, 1.712],
      [0.938, 0.102, 0.102, 1.648, 0, bib],
      [1.083, 0.087, 0.079, 1.58, 0, bib],
      [1.138, 0.057, 0.045, 1.583, 0, hoof],
    ],
    9,
    true,
  )
  m.bead(head, hoof, 0, 1.608, 1.103, 0.09, 0.05, 0.057, 8)
  m.tube(head, ivory, [0, 1.884, 0.802], [0, 1.719, 0.982], 0.038, 0.014)
  for (const s of [-1, 1]) {
    const n = s === -1 ? 0 : 1
    const ear = m.joint('ear' + n, head, s * 0.087, 1.795, 0.717)
    m.tube(ear, coat, [0.079 * s, 1.788, 0.718], [0.262 * s, 1.89, 0.657], 0.036, 0.075)
    m.tube(ear, coat, [0.261 * s, 1.89, 0.657], [0.349 * s, 1.965, 0.632], 0.076, 0.009, 6, ivory)
    m.tube(ear, 0xe1a483, [s * 0.159, 1.818, 0.738], [s * 0.319, 1.954, 0.685], 0.038, 0.004)
    m.bead(head, hoof, s * 0.141, 1.745, 0.844, 0.034, 0.042, 0.049)
    m.bead(head, ivory, s * 0.164, 1.763, 0.861, 0.011)
    rack(m, head, s)
    const pannier = m.joint('pannier' + n, spine, s * 0.229, 1.239, -0.09)
    letters(m, pannier, s, livery)
  }
  m.loft(
    spine,
    tint(livery, 0.8),
    [
      [-0.432, 0.164, 0.078, 1.205],
      [0.237, 0.196, 0.127, 1.208],
    ],
    8,
    true,
  )
  for (let i = 0; i < 4; i++) legs(m, spine, i, coat)
  const pattern = m.finish()
  cache.set(realm, pattern)
  return pattern
}

export class Bellhart extends Actor {
  constructor(realm, seed = 0) {
    super(shape(realm), 1, 2.35)
    this.root.name = 'Bellhart'
    this.t = seed % 161
    this.phase = this.move = this.alert = 0
    this.legs = Array.from({ length: 4 }, (_, i) => {
      const leg = this.joints['leg' + i],
        knee = this.joints['knee' + i],
        foot = this.joints['foot' + i]
      return { leg, knee, foot, links: limbLinks(knee, foot, i < 2 ? -1 : 1) }
    })
  }

  animate(dt, speed, rise, attentive) {
    const { spine, neck, head, tail, bell, ear0, ear1, pannier0, pannier1 } = this.joints
    const { sin, cos } = Math
    const t = (this.t += dt)
    const move = (this.move = damp(this.move, ease(0, 1, speed), 15, dt))
    const alert = (this.alert = damp(this.alert, +attentive, 5, dt))
    // A four-beat walk with the hind hoof landing just before the fore.
    const stride = 1.369
    this.phase = (this.phase + (dt * speed) / stride) % 1
    const wave = this.phase * TAU
    const idle = (1 - move) * (1 - Math.abs(alert))
    const nod = sin(wave * 2 - 0.75) * move
    const heave = 0.006 * sin(3 * t) - 0.014 * move + 0.013 * nod
    spine.position.y = 1 + heave
    spine.rotation.x = damp(spine.rotation.x, -Math.atan(rise) + 0.027 * nod, 11, dt)
    spine.rotation.z = move * 0.035 * sin(wave)
    neck.rotation.x =
      -0.44 * spine.rotation.x + 0.053 * nod + idle * (0.23 + 0.23 * sin(1.16 * t)) - 0.048 * alert
    neck.rotation.y = -alert * 0.37 + 0.092 * sin(1.56 * t) * idle
    head.rotation.x = -0.18 * spine.rotation.x + 0.034 * sin(t * 3) + 0.027 * nod
    head.rotation.y = 0.071 * cos(t * 1.8) + 0.027 * sin(wave)
    tail.rotation.y = sin(t * 3.72) * 0.27 + 0.1 * sin(wave)
    tail.rotation.x = idle * sin(2 * t) * 0.18 + 0.06 * nod
    const twitch = Math.max(0, cos(1.57 * t)) ** 11
    ear0.rotation.y = -0.2 * alert + 0.48 * twitch * cos(t * 22)
    ear1.rotation.y = 0.2 * alert - 0.28 * twitch * sin(t * 31)
    pannier0.rotation.z = 0.09 * move * (0.54 + 0.46 * sin(wave + 0.4))
    pannier1.rotation.z = -0.09 * move * (0.54 - 0.46 * sin(wave + 0.4))
    bell.rotation.x = -neck.rotation.x - spine.rotation.x + move * 0.32 * sin(2 * wave + 0.3)
    bell.rotation.z = 0.34 * move * sin(wave - 0.47) + 0.05 * sin(t * 2)
    for (let i = 0; i < 4; i++) {
      const { leg, knee, foot, links } = this.legs[i]
      const cycle = this.phase + (i % 2) * 0.5 + (i < 2 ? 0 : 0.234)
      const offset = leg.position.z + links.offset
      const lift = heave + leg.position.x * sin(spine.rotation.z) - offset * (sin(spine.rotation.x) + rise)
      strideAnimal(leg, knee, foot, links, cycle, stride, move, 0, lift)
      leg.rotation.x -= spine.rotation.x
    }
  }
}
