// The upper flume overshoots the left bank of the wheel. The return trough
// catches the spray below the axle. All measurements are in the mill frame.
import * as THREE from 'three'
import { Kit, G } from './kit.js'
import { local } from '../sim/commons.js'

const beam = 0x503126,
  warm = 0x885032,
  gold = 0xd09138,
  iron = 0x243d46,
  verdigris = 0x24665d
const tau = Math.PI * 2

function wheelModel(mats) {
  const k = new Kit(),
    hubKit = new Kit()
  for (const side of [-1, 1]) {
    k.add('solid', G.torus(3.27, 0.175, tau, 32), beam, [0, 0, 0.56 * side])
    k.add('solid', G.torus(2.96, 0.098, tau, 32), warm, [0, 0, 0.58 * side])
    k.add('solid', G.torus(1.17, 0.099, tau, 20), verdigris, [0, 0, 0.523 * side])
    k.add('solid', G.torus(0.74, 0.142, tau, 20), iron, [0, 0, 0.55 * side])
  }
  k.add('solid', G.cyl(0.51, 0.54, 2.12, 12).rotateX(Math.PI / 2), beam, [0, 0, -1.36])
  k.add('solid', G.cyl(0.22, 0.29, 0.14, 8).rotateX(Math.PI / 2), gold, [0, 0, 0.75])
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24,
      c = Math.cos(a),
      s = Math.sin(a)
    k.add('plank', G.box(0.65, 0.16, 1.39), i % 2 ? warm : 0xac7041, [s * 3.25, c * 3.25, 0, 0, 1, 1, 1, 0, -a])
    k.add('solid', G.box(0.56, 0.13, 0.086), verdigris, [s * 3.28, c * 3.28, 0.701, 0, 1, 1, 1, 0, -a])
    k.add('solid', new THREE.OctahedronGeometry(0.09), gold, [s * 3.31, c * 3.31, 0.761])
    if (i % 2 === 0) {
      for (const side of [-1, 1])
        k.add('plank', G.box(0.222, 3.42, 0.248), warm, [0, 0, 0.44 * side, 0, 1, 1, 1, 0, -a])
      hubKit.add('solid', new THREE.IcosahedronGeometry(0.079), gold, [s * 0.56, c * 0.56, 0.943])
    }
  }
  const wheel = k.build(mats)
  hubKit.add('solid', G.cyl(0.688, 0.723, 0.201, 12).rotateX(Math.PI / 2), iron, [0, 0, 0.712])
  hubKit.add('solid', G.torus(0.383, 0.071, tau, 12), gold, [0, 0, 0.952])
  const hub = hubKit.build(mats)
  wheel.position.y = 5.31
  wheel.add(hub)
  return { wheel, hub }
}

export function buildMillrace(group, b, mats) {
  const s = local(b, 0, b.d * 0.5 + 1)
  const k = new Kit(),
    river = new Kit()
  const box = (tone, x, y, z, w, h, d, roll = 0) =>
    k.add('solid', G.box(w, h, d), tone, [x, y, z, 0, 1, 1, 1, 0, roll])
  for (const q of [-1, 1]) {
    box(beam, -4.38, 8.96, q * 0.72, 3.9, 0.39, 0.12, -0.06)
    box(verdigris, -4.38, 9.26, q * 0.73, 3.97, 0.105, 0.16, -0.06)
    box(beam, -4.86, 0, 0.633 * q, 0.32, 8.91, 0.29)
    for (const y of [1.5, 3.9, 6.2, 8.61]) box(iron, -4.86, y, 0.633 * q, 0.421, 0.217, 0.364)
    box(beam, -4.86, 6.76, 0.61 * q, 0.253, 2.55, 0.24, -0.608)
    k.add('masonry', G.box(3.77, 0.82, 0.28), 0x8e806c, [-3.65, 0, q * 0.873])
    k.add('solid', G.box(3.85, 0.15, 0.32), 0xc2aa7f, [-3.65, 0.82, q * 0.873])
    k.add('masonry', G.box(0.39, 0.97, 1.71), 0xa3957c, [-3.65 + 1.71 * q, 0, 0])
  }
  box(beam, -4.38, 8.83, 0, 3.93, 0.148, 1.47, -0.06)
  box(beam, -5.93, 8.83, -0.69, 0.751, 1.14, 1.46)
  box(iron, -5.93, 9.88, -0.69, 0.82, 0.18, 1.55)
  for (let i = 0; i < 4; i++) box(gold, -6 + i, 8.89, 0.8, 0.122, 0.43, 0.064)
  // Thin, faceted ribbons. At the high point water moves to the right.
  // Below the buckets the visible return runs down the left-hand face.
  river.add('water', G.box(3.5, 0.11, 1.22), 0x5dc8c8, [-4.07, 9.058, 0])
  river.add('water', G.box(3.14, 0.13, 1.56), 0x5dc8c8, [-3.65, 0.634, 0])
  const fall = (u, v) => [-2.36 + 0.84 * u + 0.03 * Math.sin(v * 13), 9.14 - 1.21 * u * u, v * 0.99 - 0.49]
  const run = (u, v) => [
    -3.4 - 0.33 * Math.sin(u * 4) - 0.27 * u,
    6.42 - 5.68 * u,
    0.73 + 0.036 * Math.sin(6 * u + v * 19) + 0.12 * v,
  ]
  const ribbon = (point, width, count) => {
    for (let i = 0; i < count; i++) {
      const a = point(i / count, 0.5),
        b = point((i + 1) / count, 0.5)
      const dis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
      const geo = G.box(width, dis.length() + 0.048, point === fall ? 1 : 0.386)
      geo.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dis.normalize()),
      )
      river.add('water', geo, 0x61ced9, a)
    }
  }
  ribbon(fall, 0.117, 7)
  ribbon(run, 0.182, 15)
  const race = k.build(mats),
    flow = river.build(mats)
  const { wheel, hub } = wheelModel(mats)
  race.position.set(s.x, b.base, s.z)
  race.rotation.y = b.yaw
  race.add(wheel, flow)
  group.add(race)
  const spray = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), mats.glow, 96)
  spray.geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({ length: spray.geometry.attributes.position.count }, () => [0.68, 0.94, 1]).flat(),
      3,
    ),
  )
  spray.frustumCulled = false
  flow.add(spray)
  const drop = new THREE.Object3D()
  let last = 0
  return function turnMill(game, time) {
    const m = game?.post.mill()
    const dt = Math.max(0, Math.min(0.15, time - last))
    last = time
    hub.visible = !!m?.forged
    flow.visible = !!m?.running
    if (!flow.visible) return
    wheel.rotation.z += dt * (m.forged ? 0.44 : 0.262)
    for (let i = 0; i < spray.count; i++) {
      const u = (time * (i < 13 ? 2 : 0.86) + 0.618 * i) % 1,
        v = (0.384 * i) % 1
      const radius = 0.028 + 0.049 * ((0.391 * i) % 1)
      if (i < 56) {
        const p = i < 13 ? fall(u, v) : run(u, v)
        drop.position.set(...p)
        if (i >= 13) {
          drop.position.z += 0.092
          drop.position.x += (v - 0.5) * 0.523
        }
        drop.scale.set(radius, radius * 2.7, radius)
      } else {
        const a = i * 2.39
        drop.position.set(
          -3.433 + Math.cos(a) * u * 0.933,
          0.765 + (1.36 + v * 1.77) * u * (1 - u),
          0.55 + 0.52 * u * Math.sin(a),
        )
        drop.scale.setScalar(radius * (1 - 0.65 * u))
      }
      drop.updateMatrix()
      spray.setMatrixAt(i, drop.matrix)
    }
    spray.instanceMatrix.needsUpdate = true
  }
}
