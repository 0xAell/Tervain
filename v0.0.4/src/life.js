import * as T from 'three'
import {
  Paint,
  group,
  put,
  blooms,
  scenery,
  bell,
  gold,
  light,
  timber,
  cedar,
  night,
  seaGreen,
  red,
  ivory,
  blend,
} from './paint.js'
import { TAU, deckY, random, people, plans } from './world.js'

const jade = 0x208778,
  deep = 0x11575d,
  sage = 0x7da445,
  cream = 0xffdf94
export function mallow(root) {
  const rng = random(7024),
    k = new Paint()
  k.round(deep, 0, -0.16, 0, 7.74, 2.68, 8.92)
  k.round(0x8f542f, 0, 1.21, 0, 8.26, 2.19, 9.2)
  k.round(0x32735e, 0, 1.72, 0, 8.22, 1.8, 9.32)
  for (let j = 0; j < 30; j++) {
    const a = (j * TAU) / 30,
      x = Math.sin(a),
      z = Math.cos(a)
    k.oval(0xde983b, x * 7.64, 1.46, z * 8.75, 1.12, 0.41, 0.97, 0.2, a)
    k.oval(j % 2 ? 0x145e59 : 0x1a7066, x * 7.39, 1.98, z * 8.54, 1.22, 0.74, 1.13, 0.2, a)
    k.oval(0xe9ac41, x * 8.33, 2.03, z * 9.48, 0.17, 0.24, 0.14, 0.22, a, 0.76)
    k.oval(j % 2 ? 0x658d28 : 0x749732, x * 6.79, 2.62, z * 7.91, 1.36, 0.64, 1.31, 0.2, a)
  }
  // The foot surface and rim use the very same elliptical profile.
  const vertex = (t, a) => [7.64 * t * Math.sin(a), 3.7 - 0.36 * t * t, 8.85 * t * Math.cos(a)]
  for (let j = 0; j < 46; j++)
    for (let n = 0; n < 9; n++) {
      const a = (TAU * j) / 46,
        b = a + TAU / 46,
        r = n / 9,
        t = (n + 1) / 9
      const col = blend(0xb3ce3b, 0x76ae35, t * 0.88 + 0.09 * rng())
      k.tri(vertex(r, a), vertex(t, a), vertex(t, b), col)
      if (n) k.tri(vertex(r, a), vertex(t, b), vertex(r, b), col)
      if (n === 8) {
        const c = vertex(t, a),
          d = vertex(t, b)
        k.tri(c, d, [d[0], 2.24, d[2]], 0x668e25)
        k.tri(c, [d[0], 2.24, d[2]], [c[0], 2.24, c[2]], 0x668e25)
      }
    }
  for (let j = 0; j < 98; j++) {
    const a = rng() * TAU,
      x = Math.sin(a) * (6.3 + rng()),
      z = Math.cos(a) * (7.38 + rng())
    if (Math.abs(x) < 1.6 && z > 0) continue
    const y = deckY(x, z)
    if (j % 5 === 1) k.oval(0x50972e, x, y, z, 0.73, 0.6, 0.7)
    blooms(k, x, y, z, 1 + rng(), [ivory, gold, 0xff7940][j % 3], rng)
  }
  for (let j = 0; j < 10; j++) {
    const z = 5.7 - j * 0.69,
      x = Math.sin(z) * 0.3
    k.oval(j % 3 ? 0xe7bc68 : 0xf3d681, x, deckY(x, z), z, 0.65 + rng() * 0.43, 0.07, 0.52)
  }
  k.round(jade, 0, 0.14, 8.32, 2.53, 1.78, 2.74, -0.26)
  k.oval(jade, 0, -0.3, -9, 1.36, 0.59, 1.9)
  put(root, k.mesh())
  const head = group(root, 0, 1.15, 10.22),
    face = new Paint()
  face.round(cream, 0, -0.45, 0.67, 2.29, 1.28, 2.37)
  face.round(jade, 0, 0.34, 0.34, 2.46, 1.77, 2.53)
  face.round(0x58a86c, 0, 0.09, 1.78, 1.9, 1.13, 1.46)
  face.round(cream, 0, -0.56, 1.48, 2.1, 0.81, 1.72)
  for (let j = 0; j < 13; j++) {
    const x = rng() * 2.6 - 1.3,
      z = rng() * 2.8 - 1
    face.oval(
      rng() > 0.4 ? 0x52a557 : 0x168774,
      x,
      2.07 - x * x * 0.15 - z * z * 0.14,
      z,
      0.42,
      0.104,
      0.53,
      0.25 * z,
      0,
      -0.22 * x,
    )
  }
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.29,
      dx = x + 0.29
    face.line(
      0x573c31,
      x,
      -0.41 + x * x * 0.08,
      3.188 - x * x * 0.227,
      dx,
      -0.41 + dx * dx * 0.08,
      3.188 - dx * dx * 0.227,
      0.037,
    )
  }
  for (let j of [-1, 1]) {
    face.oval(deep, j * 0.52, 0.41, 3.02, 0.14, 0.095, 0.095, 0.1, j * 0.22)
    face.oval(0x238b68, j * 1.91, 1.21, 1.25, 0.54, 0.24, 0.88, 0.18, -0.41 * j, -0.23 * j)
    for (let a = 0; a < 7; a++)
      face.oval(
        a % 2 ? 0xffc754 : 0x98bf46,
        (2.43 - (a % 2) * 0.12 - 0.04 * (a - 2) ** 2) * j,
        0.37 - (a % 3) * 0.19,
        0.48 - a * 0.38,
        0.09,
        0.1 + rng() * 0.13,
        0.16,
      )
    for (let a = 0; a < 4; a++)
      face.oval(
        gold,
        j * (0.84 + a * 0.24),
        0.1 + a * 0.09,
        3.12 - 0.13 * (a + 1) - 0.028 * a * a,
        0.066,
        0.065,
        0.065,
      )
    face.ring(gold, 2.29 * j, -0.54, 0.13, 0.42, 0.074, 0.1, j * 0.72)
    face.oval(gold, 2.29 * j, -1, 0.13, 0.13, 0.23, 0.13)
    blooms(face, j * 0.98, 1.78, -0.31, 1.33, ivory, rng)
  }
  put(head, face.mesh())
  const eyes = [],
    fins = []
  for (const j of [-1, 1]) {
    const e = new Paint()
    e.round(deep, 0, 0, 0, 0.54, 0.58, 0.39)
    e.round(0xfa9a19, 0, 0, 0.086, 0.461, 0.47, 0.39)
    e.round(0x1f2431, 0.01 * j, 0.028, 0.19, 0.377, 0.423, 0.334)
    e.oval(0xffffff, -0.102, 0.198, 0.48, 0.108)
    e.oval(ivory, 0.117, -0.09, 0.51, 0.049)
    eyes.push(put(head, e.mesh(), j * 2.03, 0.66, 1.52, 1, j * 0.974))
    for (const f of [1, -1]) {
      const o = group(root, j * 5.16, -0.3, f * 4.96)
      const fin = new Paint()
      fin.round(0x247c74, j * 3.1, 0, -0.56, 4.75, 0.64, 1.89, 0.05, 0.27 * j)
      fin.round(0xffd075, j * 3.13, -0.23, -0.56, 4.75, 0.49, 1.85, 0.05, 0.27 * j)
      for (let n = 0; n < 9; n++) {
        const x = 1.75 + n * 0.56
        fin.oval(
          n % 3 ? 0x149486 : 0x68b67a,
          x * j,
          0.58 - Math.max(x - 4, 0) * 0.091,
          -x * 0.24 + (n % 2) * 1.12,
          0.51,
          0.15,
          0.64,
        )
      }
      put(o, fin.mesh(), 0, 0, 0, f > 0 ? 1 : 0.64, -0.35 * j * f)
      fins.push({ o, j, f })
    }
  }
  let headTurn = 0
  return (time, speed, turnRate = 0, reduced = false) => {
    if (reduced) {
      for (const { o, j, f } of fins) {
        o.rotation.set(0, j * (f < 0 ? 0.18 : -0.04), j * 0.04)
        o.position.y = 0.21
      }
      for (const e of eyes) e.scale.y = 1
      head.position.y = 1.24
      head.rotation.set(0, 0, 0)
      return
    }
    const swimFactor = Math.min(1, speed / 15)
    const freq = 1.35 + swimFactor * 1.15
    const t = time * freq + speed * 0.024
    headTurn += (Math.max(-0.32, Math.min(0.32, turnRate * 0.42)) - headTurn) * 0.08
    for (const { o, j, f } of fins) {
      // Fore-flippers drive a figure-eight hydrofoil stroke; hind-flippers trail and rudder into turns.
      const phase = t + (f > 0 ? 0 : -1.18)
      const s = Math.sin(phase),
        c = Math.cos(phase)
      const amp = (f > 0 ? 0.16 : 0.11) + swimFactor * (f > 0 ? 0.20 : 0.12)
      const rudder = f < 0 ? Math.max(-0.18, Math.min(0.18, turnRate * 0.25 * j)) : 0
      o.rotation.order = 'YXZ'
      o.rotation.z = j * (0.04 + s * amp)
      o.rotation.y = j * (c * (0.16 + swimFactor * 0.14) + (f < 0 ? 0.23 : -0.05)) + rudder
      o.rotation.x = (f > 0 ? -0.22 : -0.12) * c * (0.35 + 0.65 * swimFactor)
      o.position.y = 0.21 + (0.18 + 0.12 * swimFactor) * s
    }
    for (const e of eyes) e.scale.y = 0.04 + 0.96 * Math.min(1, Math.abs(Math.sin(time * 0.72 + 0.45)) * 14)
    head.position.y = 1.24 + 0.15 * Math.sin(time * 1.18) + swimFactor * 0.08
    head.rotation.x = 0.052 * Math.sin(time * 1.32) - swimFactor * 0.04
    head.rotation.y = 0.085 * Math.sin(time * 0.61) + headTurn
    head.rotation.z = -headTurn * 0.28
  }
}
export function sailor(parent, n = -1) {
  const root = group(parent),
    body = group(root)
  const coat =
    [0x364068, 0x136559, 0x7a9b30, 0x36365f, 0xd73221, 0x32866f, 0xc33429, 0x258c87, 0x829645, 0x454078][n] ??
    0xf79c1b
  const hat = people[n]?.color || 0xffbd2d
  const skin =
    [0xce7c4b, 0x934b31, 0xffb373, 0xc5824b, 0xb96936, 0, 0xb96433, 0xf5af71, 0x6b351f, 0xe4a267][n] ??
    0xffb66e
  const hair =
    [0xe6dcca, 0x33212a, 0xb6361c, 0x1f1924, 0x201e23, 0, 0x442620, 0xb74621, 0x331d18, 0x8d91ae][n] ??
    0x452431
  const k = new Paint()
  k.tube(coat, 0, 0.91, 0, 0.4, 0.72, 0.245)
  k.tube(timber, 0, 0.79, 0, 0.391, 0.091, 0.37)
  k.box(gold, 0, 0.79, 0.39, 0.17, 0.11, 0.04)
  k.oval(hair, 0, 1.65, -0.085, 0.494, 0.529, 0.45)
  k.round(skin, 0, 1.65, 0.08, 0.418, 0.446, 0.409)
  for (let j of [-1, 1]) {
    k.oval(night, j * 0.177, 1.65, 0.454, 0.045, 0.075, 0.035)
    k.oval(hair, j * 0.22, 1.92, 0.31, 0.234, 0.13, 0.12, 0.1, 0, j * 0.52)
    k.oval(hair, j * 0.391, 1.68, 0.086, 0.093, 0.238, 0.131)
    k.oval(skin, j * 0.418, 1.59, 0.04, 0.075, 0.114, 0.084)
    if (n === 3) k.ring(gold, j * 0.176, 1.66, 0.479, 0.154, 0.025, 0)
  }
  k.oval(skin, 0, 1.565, 0.47, 0.069, 0.06, 0.06)
  if (n === 3 || n === 7) k.oval(hair, 0, 1.346, 0.232, 0.391, 0.342, 0.34)
  if (n === 6) k.tube(red, 0, 1.93, -0.03, 0.49, 0.12)
  if (n === 8) k.box(cedar, 0, 1.05, -0.37, 0.63, 0.61, 0.35)
  if (n === 9) for (const a of [-1, 1]) k.ring(gold, 0.18 * a, 1.98, 0.31, 0.144, 0.041, 0)
  if (n === 0 || n === 8) k.oval(hair, 0, 2.08, -0.18, 0.265)
  if (n === -1 || n === 4) {
    k.oval(hat, 0, 1.78, -0.154, 0.556, 0.602, 0.534)
    k.oval(hat, 0, 2.051, 0.16, 0.528, 0.236, 0.365)
    k.oval(hat, 0, 1.96, -0.49, 0.29, 0.24, 0.36)
    k.box(timber, 0, 0.955, -0.36, 0.54, 0.53, 0.23)
    k.box(0xe18540, 0, 1.061, -0.48, 0.59, 0.25, 0.118)
    k.box(gold, 0, 0.961, -0.546, 0.125, 0.18, 0.048)
  }
  if (n === 1 || n === 2) {
    k.oval(hat, 0, 2.06, -0.02, 0.51, 0.32, 0.5)
    k.tube(n === 1 ? gold : 0xf6c369, 0, 1.98, 0, n === 1 ? 0.534 : 0.786, 0.12)
  }
  k.oval(n === -1 ? red : hat, 0, 1.276, 0, 0.432, 0.141, 0.425)
  const legs = []
  for (let j of [-1, 1]) {
    const foot = new Paint()
    foot.line(night, 0, 0, 0, 0, -0.39, 0, 0.12, 0.108)
    foot.tube(timber, 0, -0.445, 0, 0.142, 0.24)
    foot.oval(0x4b2d28, 0, -0.56, 0.05, 0.146, 0.114, 0.202)
    legs.push(put(root, foot.mesh(), j * 0.165, 0.672, 0))
  }
  put(body, k.mesh())
  const arms = []
  for (let j of [-1, 1]) {
    const limb = new Paint()
    limb.line(coat, 0, 0, 0, j * 0.19, -0.41, 0.05, 0.16, 0.124)
    limb.oval(skin, j * 0.2, -0.477, 0.07, 0.128, 0.145, 0.131)
    arms.push(put(body, limb.mesh(), j * 0.29, 1.2, 0))
  }
  const cloth = new Paint()
  cloth.box(red, 0, 0, -0.48, 0.18, 0.046, 0.971, 0.05)
  cloth.box(0xff743a, 0, 0.04, -1.13, 0.18, 0.046, 0.41, -0.09)
  const scarf = put(body, cloth.mesh(), -0.14, 1.29, -0.31)
  scarf.visible = n === -1
  let lastYaw, bank = 0
  return {
    root,
    body,
    arms,
    legs,
    scarf,
    pose(t, d, moving, dash, opts = {}) {
      const reduced = !!opts.reduced
      const phase = n * 1.73
      if (reduced) {
        body.position.y = 0
        body.rotation.set(0, 0, 0)
        legs.forEach((l) => l.rotation.set(0, 0, 0))
        arms.forEach((a, idx) => a.rotation.set(opts.fishing && idx === 1 ? -0.75 : 0, 0, 0))
        scarf.rotation.set(-0.45, 0, 0)
        return
      }
      const yaw = root.rotation.y
      const turnDelta = lastYaw === undefined ? 0 : Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw))
      lastYaw = yaw
      const targetBank = moving ? Math.max(-0.14, Math.min(0.14, -turnDelta * 2.2)) : 0
      bank += (targetBank - bank) * 0.18

      const stride = d * 2.83
      const stepSin = Math.sin(stride)
      const breath = Math.sin(2.42 * t + phase)
      body.position.y = 0.036 * breath + (moving ? 0.094 * Math.abs(stepSin) : 0)
      body.rotation.order = 'YXZ'
      body.rotation.x = dash ? 0.39 : moving ? 0.14 : opts.talking ? 0.04 * Math.sin(t * 4.2 + phase) : 0.015 * breath
      body.rotation.z = bank + (moving ? -0.045 * stepSin : 0.018 * Math.sin(t * 0.9 + phase))
      body.rotation.y = moving ? 0.065 * stepSin : 0

      legs.forEach((l, j) => {
        const sign = j ? -1 : 1
        l.rotation.x = moving ? sign * (dash ? 0.82 : 0.62) * stepSin : 0
        l.rotation.z = bank * 0.35
      })

      const [armL, armR] = arms
      if (dash) {
        armL.rotation.set(0.58, 0, -0.18)
        armR.rotation.set(0.58, 0, 0.18)
      } else if (opts.strike) {
        armL.rotation.set(-0.42, 0, -0.22)
        armR.rotation.set(-1.35, 0, 0.25)
      } else if (opts.fishing) {
        const tug = opts.splash ? 0.28 * Math.sin(t * 16) : 0.05 * Math.sin(t * 2.6)
        armR.rotation.set(-0.88 - tug, -0.1, 0.06)
        armL.rotation.set(-0.26, 0.12, -0.05)
      } else if (moving) {
        // Opposite-phase arm swing counterbalances the legs.
        armL.rotation.set(-0.52 * stepSin, 0, -0.04 - 0.03 * Math.abs(stepSin))
        armR.rotation.set(0.52 * stepSin, 0, 0.04 + 0.03 * Math.abs(stepSin))
      } else if (opts.talking) {
        const g1 = Math.sin(t * 3.8 + phase),
          g2 = Math.max(0, Math.sin(t * 2.3 + phase * 1.4))
        armR.rotation.set(-0.48 - 0.26 * g1, -0.14 * g1, 0.12)
        armL.rotation.set(-0.24 - 0.22 * g2, 0.12 * g2, -0.08)
      } else if (opts.greeting) {
        // Warm islander greeting wave as the Keeper approaches.
        armR.rotation.set(-1.55, 0, 0.26 + 0.28 * Math.sin(t * 6.8 + phase))
        armL.rotation.set(0.04 * breath, 0, -0.04)
      } else if (opts.working) {
        const w = Math.sin(t * 3.6 + phase)
        armL.rotation.set(-0.52 + 0.18 * w, 0.14, -0.05)
        armR.rotation.set(-0.52 - 0.18 * w, -0.14, 0.05)
      } else {
        armL.rotation.set(0.03 * breath, 0, -0.025 * (1 + breath))
        armR.rotation.set(-0.03 * breath, 0, 0.025 * (1 + breath))
      }

      scarf.rotation.x = dash
        ? 0.34 + 0.22 * Math.sin(t * 17)
        : moving
          ? 0.18 + 0.175 * Math.sin(t * 12)
          : -0.56 + 0.12 * Math.sin(t * 3.65)
      scarf.rotation.y = (moving ? 0.38 : 0.24) * Math.sin(t * (dash ? 9 : 4.2)) - bank * 1.4
    },
  }
}
export function ray(big = false) {
  const root = new T.Group(),
    core = new Paint(),
    c = big ? 0x582069 : 0x233058
  core.oval(c, 0, 0, 0, 0.95, 0.51, 1.56)
  core.oval(0x776eff, 0, -0.18, 0.24, 0.77, 0.41, 1.29)
  for (let j of [-1, 1]) {
    core.oval(0xff4739, j * 0.41, 0.32, 0.76, 0.144, 0.14, 0.16)
    if (big) core.line(gold, j * 0.46, 0.23, 0.54, j * 1.05, 1.4, -0.38, 0.21, 0.01)
  }
  const bodyMesh = put(root, core.mesh())
  const wings = [-1, 1].map((j) => {
    const w = new Paint()
    w.tri([0, 0, 1.41], [j * 2.41, 0.56, -0.88], [j * 0.15, 0, -1.27], c, 0x9864f7, c)
    w.line(0x9455ed, j * 0.12, 0, 1.08, j * 2.41, 0.56, -0.88, 0.17, 0.046)
    const mesh = put(root, w.mesh(), j * 0.25, 0, 0)
    return { mesh, j }
  })
  const tailPaint = new Paint()
  tailPaint.line(c, 0, 0, 0, 0, 0.54, -2.6, 0.19, 0.02)
  const tailMesh = put(root, tailPaint.mesh(), 0, 0, -0.4)
  return {
    root,
    wings,
    tail: tailMesh,
    pose(t, phase, id, reduced = false) {
      if (reduced) {
        root.position.y = phase === 'dive' ? 0.94 : phase === 'stunned' ? 0.69 : 2.01
        root.rotation.set(0, 0, 0)
        for (const { mesh } of wings) mesh.rotation.set(0, 0, 0)
        tailMesh.rotation.set(0, 0, 0)
        return
      }
      const fast = phase === 'aim' ? 9.5 : phase === 'dive' ? 6.5 : phase === 'stunned' ? 2.4 : 4.2
      const beat = t * fast + id * 1.7
      const wave = Math.sin(beat)
      root.position.y =
        (phase === 'dive' ? 0.94 : phase === 'stunned' ? 0.69 : 2.01) + Math.sin(t * 4 + id) * (phase === 'stunned' ? 0.12 : 0.31)
      root.rotation.z = Math.sin(t * 4 + id) * (phase === 'stunned' ? 0.32 : 0.16)
      root.rotation.x = phase === 'dive' ? 0.18 : phase === 'aim' ? -0.14 : 0.05 * Math.cos(beat)
      const amp = phase === 'aim' ? 0.38 : phase === 'dive' ? 0.18 : phase === 'stunned' ? 0.14 : 0.32
      const liftBias = phase === 'aim' ? 0.24 : phase === 'dive' ? -0.08 : 0
      for (const { mesh, j } of wings) {
        mesh.rotation.z = j * (liftBias + wave * amp)
        mesh.rotation.x = -0.12 * Math.cos(beat)
      }
      tailMesh.rotation.y = 0.22 * Math.sin(beat - 0.9)
      tailMesh.rotation.x = -0.14 * wave
    },
    dispose() {
      bodyMesh.geometry.dispose()
      for (const { mesh } of wings) mesh.geometry.dispose()
      tailMesh.geometry.dispose()
    },
  }
}
export function building(n) {
  const k = new Paint()
  if (n === 0) scenery(k, 'mill', random(60), 0)
  if (n === 1) {
    k.box(cedar, 0, 0.24, 0, 2.13, 0.37, 2.31)
    k.tube(timber, 0, 0.85, 0, 0.19, 1.43)
    k.oval(0x80b936, 0, 1.71, 0, 1.12, 0.94, 1.085)
    for (let i = 0; i < 9; i++)
      k.oval(
        gold,
        Math.cos(i * 2.47) * 0.951,
        1.61 + 0.52 * Math.sin(i * 5),
        Math.sin(i * 2.47) * 0.947,
        0.186,
      )
  }
  if (n === 2) {
    k.tube(timber, 0, 2.1, 0, 0.36, 4.4, 0.195)
    k.tube(cedar, 0, 4.34, 0, 0.79, 0.26)
    k.oval(gold, 0, 5.05, 0, 0.62, 1, 0.62)
    k.tube(red, 0, 5.99, 0, 0.97, 1.06, 0)
    k.ring(light, 0, 5.08, 0, 0.94, 0.046)
  }
  if (n === 3) scenery(k, 'market', random(72), 0)
  return k.mesh()
}
