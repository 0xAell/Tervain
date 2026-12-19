// Street goods and a brass hand lantern. One shared mesh per kind.
// The handle follows the wrist. The load stays below it even when a
// worker turns to answer, with a small swing trailing the stride.
import * as THREE from 'three'
import { Pattern, cloth } from './figure-mesh.js'

const light = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
const hanger = new THREE.Quaternion(),
  move = new THREE.Euler()
const materials = new Map()
const brass = 0xd59d47,
  rim = 0x5a3224
function equipment(kind) {
  if (materials.has(kind)) return materials.get(kind)
  const m = new Pattern(),
    lamp = kind === 'lamp',
    r = lamp ? 0.084 : 0.14
  const tag = lamp ? brass : rim
  for (const s of [-1, 1]) {
    m.tube(0, tag, [0, 0, 0.047 * s], [0, -0.045, r * s], 0.008)
    m.tube(0, tag, [0, -0.045, r * s], [0, -0.162, r * s], 0.008)
  }
  m.tube(0, rim, [0, 0, -0.054], [0, 0, 0.054], 0.015)
  if (lamp) {
    m.loft(
      0,
      brass,
      [
        [-0.162, 0.102, 0.102],
        [-0.139, 0.082, 0.082],
        [-0.09, 0.023, 0.023],
      ],
      6,
    )
    m.loft(
      0,
      0xffe397,
      [
        [-0.316, 0.064, 0.064],
        [-0.227, 0.075, 0.075],
        [-0.161, 0.068, 0.068],
      ],
      6,
    )
    m.loft(
      0,
      rim,
      [
        [-0.34, 0.073, 0.073],
        [-0.328, 0.091, 0.091],
        [-0.31, 0.085, 0.085],
      ],
      8,
    )
    for (let i = 0; i < 6; i++) {
      const x = Math.sin((Math.PI * i) / 3) * 0.076,
        z = Math.cos((Math.PI * i) / 3) * 0.076
      m.tube(0, brass, [x, -0.319, z], [x, -0.16, z], 0.006)
    }
    m.bead(0, brass, 0, -0.346, 0, 0.022)
  } else {
    m.loft(
      0,
      0xb67e45,
      [
        [-0.343, 0.102, 0.102],
        [-0.164, 0.149, 0.149],
      ],
      10,
    )
    for (let i = 0; i < 4; i++) {
      const y = -0.336 + i * 0.056,
        rr = 0.111 + i * 0.015
      m.loft(
        0,
        i === 3 ? rim : 0x724826,
        [
          [y, rr, rr],
          [y + 0.012, rr, rr],
        ],
        10,
      )
    }
    if (kind === 'fruit') {
      for (let i = 0; i < 5; i++)
        m.bead(
          0,
          i % 2 ? 0xd95b30 : 0x93a03e,
          0.079 * Math.cos(i * 1.257),
          -0.158,
          0.079 * Math.sin(i * 1.257),
          0.045,
        )
      m.bead(0, 0xd45220, 0, -0.123, 0, 0.061)
    } else {
      for (let i = 0; i < 3; i++)
        m.tube(
          0,
          i === 1 ? 0xc79762 : 0xffedc1,
          [0.058 * Math.sin(i * 2.09), -0.18, 0.058 * Math.cos(i * 2.09)],
          [0.08 * Math.sin(i * 2.09), -0.092 + 0.013 * i, 0.066 * Math.cos(i * 2.09)],
          0.044,
        )
    }
  }
  const geo = m.finish().geo
  materials.set(kind, geo)
  return geo
}
export function carry(figure, kind) {
  const mesh = new THREE.Mesh(equipment(kind), kind === 'lamp' ? light : cloth)
  mesh.position.set(0, -0.052, 0.008)
  mesh.name = kind
  figure.hands[0].add(mesh)
  figure.load = mesh
}
export function sway(figure, step, breath) {
  const { pelvis, chest } = figure.joints
  hanger
    .copy(pelvis.quaternion)
    .multiply(chest.quaternion)
    .multiply(figure.arms[0].quaternion)
    .multiply(figure.elbows[0].quaternion)
    .multiply(figure.hands[0].quaternion)
    .invert()
  move.set(0.143 * step, 0.12 + 0.04 * step, -0.052 + 0.023 * breath)
  figure.load.quaternion.setFromEuler(move).premultiply(hanger)
}

// Six small enamel tokens sit below the brass clasp. A leather loop and
// a spare roll are fitted to the outside of the bag at each third delivery.
const enamel = {
  rillmarch: 0x12846a,
  saltreach: 0x2568ac,
  ember: 0xe73c17,
  skyreach: 0x9364ca,
  sunmere: 0xeab12e,
  lanternfen: 0x79a640,
}
export function receipts(figure, letters) {
  let mask = 0,
    i = 0
  for (const region in enamel) {
    if (letters[region]) mask |= 1 << i
    i++
  }
  if (mask === figure.letterMask) return
  figure.letterMask = mask
  if (!mask) {
    if (figure.seals) figure.seals.visible = false
    return
  }
  const key = 'letters:' + mask
  if (!materials.has(key)) {
    const m = new Pattern()
    let count = 0
    for (const [slot, color] of Object.values(enamel).entries()) {
      if (!(mask & (1 << slot))) continue
      const x = 0.043 * (slot - 2.5)
      m.bead(0, brass, x, -0.093, -0.092, 0.022, 0.023, 0.009, 8)
      m.bead(0, color, x, -0.093, -0.101, 0.016, 0.017, 0.006, 8)
      count++
    }
    for (let n = 1; n <= Math.floor(count / 3); n++) {
      const s = n === 1 ? 1 : -1
      const x = 0.168 * s
      m.tube(0, n === 1 ? 0xedd3a1 : 0x237075, [x, -0.106, -0.041], [x, 0.082, -0.041], 0.047)
      for (const y of [-0.073, 0.031]) {
        m.tube(0, rim, [x, y, -0.041], [x, y + 0.027, -0.041], 0.052)
        m.box(0, brass, x, y + 0.014, -0.095, 0.03, 0.021, 0.006)
      }
    }
    materials.set(key, m.finish().geo)
  }
  if (!figure.seals) {
    const badges = (figure.seals = new THREE.Mesh(materials.get(key), cloth))
    badges.position.set(-0.009, -0.127, -0.029)
    badges.rotation.set(0.04, 0.079, -0.115)
    badges.name = 'Six receipts'
    figure.joints.bag.add(badges)
  }
  figure.seals.geometry = materials.get(key)
  figure.seals.visible = true
}
