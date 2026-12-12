import * as T from 'three'
import {
  Paint,
  scenery,
  group,
  put,
  sails,
  blooms,
  gold,
  ivory,
  light,
  night,
  bell,
  cedar,
  seaGreen,
  red,
  timber,
  blend,
} from './paint.js'
import { random, TAU, dist, terrain, deckY, notes, home, clamp } from './world.js'

export const noteColors = [0xff9900, 0x29cabd, 0xd55afa]
const soil = [0x91c84f, 0xc6833b, 0x91be37, 0x70ada7, 0x798699, 0x75bd4e, 0xc6bc36, 0x8d90b0]
const yAt = (i, x, z) => (i === home ? deckY(x, z) : terrain(i, x, z))
const s1 = new T.Color(),
  s2 = new T.Color()
function ground(i, k, rng) {
  const n = Math.ceil(i.r * 2.1),
    rows = []
  function make(x, z) {
    const y = terrain(i, x, z)
    const gravel = (Math.sin(x * 2) + Math.sin(z * 2) + rng()) * 0.06
    const path =
      (Math.abs(x - i.x + Math.sin(z * 0.44)) < 1.18 + gravel && z > i.z - 5) ||
      (Math.abs(z - i.z - 0.5) < 1.13 + gravel && Math.abs(x - i.x) < 0.47 * i.r)
    const c = y < -0.45 ? 0xddb474 : y < 0.67 ? 0xffdc88 : y < 0.96 || path ? 0xeac06f : soil[i.id]
    const tint = s1.set(c).multiplyScalar(0.9 + rng() * 0.16 + gravel)
    for (const p of i.props) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2
      if (d < (p.r + 2.3) ** 2) tint.multiplyScalar(0.67 + 0.33 * clamp(d / (p.r + 2.3) ** 2))
    }
    return [[x, y, z], tint.getHex()]
  }
  for (let a = -n; a <= n; a++) {
    const row = []
    for (let b = -n; b <= n; b++)
      row.push(make(i.x + (a + rng() * 0.48) * 0.77, i.z + (b + rng() * 0.48) * 0.77))
    rows.push(row)
  }
  const tri = (a, b, c) => {
    if (Math.max(a[0][1], b[0][1], c[0][1]) > -3.7) k.tri(a[0], b[0], c[0], a[1], b[1], c[1])
  }
  for (let a = 0; a < n * 2; a++)
    for (let b = 0; b < n * 2; b++) {
      const p = rows[a][b],
        q = rows[a][b + 1],
        r = rows[a + 1][b + 1],
        s = rows[a + 1][b]
      tri(p, q, s)
      tri(s, q, r)
    }
  for (let j = 0; j < i.r * 43; j++) {
    const a = rng() * TAU,
      d = Math.sqrt(rng()) * i.r * 1.25,
      x = i.x + Math.sin(a) * d,
      z = i.z + Math.cos(a) * d,
      y = terrain(i, x, z)
    if (y > 0.96 && Math.abs(x - i.x) > 2 && Math.abs(z - i.z) > 1.8) {
      if (j % 14 === 0) blooms(k, x, y, z, 0.88 + rng(), [ivory, red, gold][j % 3], rng)
      else {
        const h = 0.17 + 0.33 * rng()
        for (let a = 0; a < 3; a++) {
          const dx = Math.sin(a * 2) * 0.17
          k.tri(
            [x + dx - 0.07, y - 0.05, z],
            [x + dx + 0.06, y - 0.05, z],
            [x + dx * 1.67, y + h, z - 0.05],
            0x5d972c,
            0x5d972c,
            0xcada5d,
          )
        }
      }
    } else if (j % 3 === 1 && y < 1)
      k.stone(j % 2 ? 0xefca82 : 0xf9e5b7, x, y, z, 0.102 + rng() * 0.32, 0.085, 0.22)
  }
}
export function landscape(parent, i, spinners) {
  const rng = random(592 + i.id)
  const k = new Paint()
  if (i !== home) {
    const groundKit = new Paint()
    ground(i, groundKit, rng)
    const terrainMesh = put(parent, groundKit.mesh())
    terrainMesh.castShadow = false
  }
  for (const p of i.props) {
    const shell = new Paint()
    scenery(shell, p.kind, rng, Math.max(0, i.id))
    const y = yAt(i, p.x, p.z)
    const sink = p.kind === 'house' || p.kind === 'mill' || p.kind === 'tower' ? 0.14 : 0.08
    k.stamp(shell.geom(), ivory, p.x, y - sink, p.z, p.scale, p.scale, p.scale, 0, p.yaw)
    if (p.kind === 'mill') {
      const pivot = group(parent, p.x, y, p.z, p.scale, p.yaw)
      spinners.push(put(pivot, sails(), 0, 6.26, 2.19))
    }
  }
  const obj = k.mesh()
  obj.geometry.computeBoundingSphere()
  return put(parent, obj)
}
function flag(k, c = red) {
  k.tube(timber, 0, 1.64, 0, 0.079, 3.28)
  k.oval(gold, 0, 3.34, 0, 0.143)
  k.tri([0, 3.21, 0], [1.44, 2.85, 0.18], [0, 2.51, 0], c)
}
export function token(o) {
  const k = new Paint(),
    kind = o.kind,
    rng = random(93)
  if (kind === 'wood') {
    for (let a = 0; a < 3; a++) {
      const z = (a - 1) * 0.28
      k.line(a % 2 ? timber : cedar, -0.79, 0.16, z, 0.69, 0.19, z * 0.64, 0.167, 0.164)
      k.line(0xfbb459, 0.69, 0.19, z * 0.64, 0.72, 0.19, z * 0.64, 0.147)
    }
    for (let j of [-1, 1]) k.box(light, j * 0.42, 0.21, 0, 0.081, 0.31, 0.88)
  } else if (kind === 'glass') {
    for (let j = -1; j <= 1; j++)
      k.stone(j ? 0x00d8d6 : 0x7cfff3, j * 0.34, 0.36, 0, 0.28, j ? 0.52 : 0.86, 0.29, 0.21, 0.2, -j * 0.46)
  } else if (kind === 'fruit' || kind === 'seed') {
    if (o.site !== undefined) k.oval(0x52942b, 0, 0.27, 0, 0.83, 0.48, 0.72)
    for (let j = 0; j < 6; j++) {
      const x = 0.44 * Math.sin(2.4 * j),
        z = 0.48 * Math.cos(2.4 * j)
      k.oval(kind === 'seed' ? 0xff4379 : gold, x, 0.57 + (j % 2) * 0.14, z, 0.23, 0.29, 0.21)
    }
    if (kind === 'seed') flag(k, 0xff4379)
  } else if (kind === 'pearl' || kind === 'shell') {
    k.oval(0xd16f5a, 0, 0.15, 0, 0.86, 0.26, 0.69)
    k.oval(0xffce97, 0, 0.49, -0.41, 0.86, 0.16, 0.66, 0.94)
    k.oval(kind === 'shell' ? gold : ivory, 0, 0.6, 0.09, 0.47)
    if (kind === 'shell') k.tube(gold, 0, 0.99, 0, 0.14, 0.75)
  } else if (kind === 'fish') {
    for (let n = -2; n <= 2; n++) k.box(cedar, 0, 0.11, n * 0.43, 1.48, 0.14, 0.39)
    flag(k, 0x1390c6)
    k.ring(ivory, -0.21, 0.48, 0.3, 0.31, 0.09)
  } else if (kind === 'cat') {
    k.oval(0xd27228, 0, 0.279, 0, 0.219, 0.246, 0.46)
    k.oval(0xee8f2c, 0, 0.568, 0.29, 0.309, 0.265, 0.26)
    for (let j of [-1, 1]) {
      k.tube(0xd27228, j * 0.18, 0.818, 0.27, 0.118, 0.25, 0, 5)
      k.oval(night, j * 0.102, 0.59, 0.533, 0.035)
    }
    k.line(0xd27228, 0, 0.22, -0.37, 0.13, 0.767, -0.571, 0.068)
  } else if (kind === 'cache' || kind === 'record') {
    k.box(cedar, 0, 0.47, 0, 1.73, 0.88, 1.16)
    for (let j of [-1, 1]) k.box(gold, 0.58 * j, 0.49, 0, 0.14, 0.94, 1.22)
    k.box(timber, 0, 0.47, 0, 1.76, 0.094, 1.27)
    k.box(gold, 0, 0.44, 0.65, 0.21, 0.28, 0.056)
    if (kind === 'record') k.box(ivory, 0, 1, 0, 1.09, 0.061, 0.649, 0.1, 0.3)
  } else if (kind === 'bench') {
    for (let j of [-1, 1]) k.box(timber, j * 0.68, 0.44, 0, 0.2, 0.86, 0.74)
    k.box(cedar, 0, 0.88, 0, 1.84, 0.17, 0.96)
    k.box(ivory, 0.3, 1.04, 0, 0.74, 0.09, 0.56, 0, 0.22)
    k.box(gold, -0.39, 1.15, 0, 0.46, 0.33, 0.42)
  } else if (kind === 'helm') {
    k.tube(timber, 0, 0.71, 0, 0.16, 1.5)
    k.ring(gold, 0, 1.34, 0, 0.62, 0.078, 0)
    for (let j = 0; j < 4; j++) k.box(cedar, 0, 1.34, 0, 0.069, 1.61, 0.066, 0, 0, (j * Math.PI) / 4)
    k.oval(gold, 0, 1.34, 0.06, 0.164)
  } else if (kind === 'racing') flag(k)
  else if (kind === 'garden') {
    k.tube(0x8b614d, 0, 0.34, 0, 1.81, 0.69)
    k.ring(0xffdea1, 0, 0.7, 0, 1.58, 0.22)
    k.tube(0x159388, 0, 0.72, 0, 1.42, 0.14)
    for (let j = 0; j < 6; j++) blooms(k, Math.sin(j) * 1.45, 0.78, Math.cos(j) * 1.45, 2, 0xff4e6b, rng)
  } else if (kind === 'note' || kind === 'listen') {
    k.tube(0x385679, 0, 0.26, 0, 1.28, 0.57, 1.08)
    k.ring(gold, 0, 0.61, 0, 1.09, 0.061)
    if (kind === 'note') {
      k.tube(0x364061, 0, 1, 0, 0.44, 1.14, 0.29, 8)
      k.stone(noteColors[o.note], 0, 2.23, 0, 0.77, 1.06, 0.77)
      k.ring(light, 0, 2.11, 0, 0.89, 0.049, 0.48, 0.49)
    } else k.ring(gold, 0, 0.62, 0, 0.68, 0.1)
  } else if (o.station === undefined) {
    for (let j of [-1, 1]) {
      k.box(timber, 1.39 * j, 1.94, 0, 0.28, 3.88, 0.29)
      k.tube(0xd5a971, 1.39 * j, 0.29, 0, 0.38, 0.75, 0.33)
    }
    k.box(cedar, 0, 3.84, 0, 3.76, 0.37, 0.45)
    k.box(kind === 'fight' ? red : seaGreen, 0, 4.24, 0, 4, 0.41, 0.92)
    bell(k, 0, 1.87, 0, 1.59)
  }
  return k.mesh()
}
