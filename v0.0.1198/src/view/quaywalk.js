// The first uphill walk from the packet to Wellcross. Distances run inland
// from the end of the pier. Fit every cap and patch of thrift to the terrain.
import * as THREE from 'three'
import { G, placeMatrix } from './kit.js'
import { woodland } from './woodland.js'
import { hash } from '../sim/noise.js'
import { local } from '../sim/commons.js'

const ochre = 0xeeab36,
  scarlet = 0xb33c20,
  white = 0xfff4bf,
  blue = 0x185861,
  slate = 0x324248
const grass = [0x516531, 0x608534, 0x889b37, 0x9eac38]
const stone = [0xb69f7f, 0xe2ce9d, 0xc6b18d, 0xdbbd8b]

export function quayWalk(k, plan, W) {
  const pier = plan.surfaces.find((s) => s.kind === 'pier')
  const start = local(pier, 0, -pier.hd)
  const slope = { ...start, yaw: pier.yaw }
  const sample = (x, d) => {
    const p = local(slope, x, -d)
    return W.terrain.height(p.x, p.z)
  }
  for (const [i, o] of plan.orchard.entries()) {
    const colour =
      o.kind === 'birch' ? [0x75402c, 0xb55224, 0xe88126, 0xffcb4a] : [0x255343, 0x608137, 0x84ab36, 0xbbc747]
    k.add('canopy', woodland(o.kind, true, colour, i % 4), null, [
      o.x,
      o.y - 0.22,
      o.z,
      1.57 * i,
      o.size,
      o.size,
      o.size,
    ])
  }
  k.group(null, placeMatrix(start.x, 0, start.z, pier.yaw), () => {
    // Each yard of the street is edged with a short run of limestone setts.
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 82; i++) {
        const x = sign * 1.93,
          start = 1.12 + i,
          end = start + 0.983
        const low = sample(x, start),
          high = sample(x, end)
        const depth = Math.hypot(end - start, high - low)
        const pitch = Math.atan2(high - low, end - start)
        k.add('solid', G.box(0.29, 0.32, depth), stone[(i + (sign + 1)) % 4], [
          x,
          (low + high) * 0.5 - 0.19,
          -(start + end) * 0.5 - 0.09 * Math.sin(pitch),
          0,
          1,
          1,
          1,
          pitch,
        ])
      }
      for (let i = 0; i < 112; i++) {
        const d = 3 + hash(i, sign, 3) * 77
        const x = sign * (2.18 + hash(i, sign, 13) ** 2 * 7.7)
        if ((d < 8 && Math.abs(x) > 3.1) || (Math.abs(d - 16) < 2 && Math.abs(x) > 7)) continue
        const h = sample(x, d)
        const size = 0.37 + 0.55 * hash(i, sign, 5)
        k.add('solid', new THREE.IcosahedronGeometry(size), grass[i % 4], [x, h - 0.13, -d, i, 1.37, 0.64, 1])
        if (i % 4 === 0 || d < 12) {
          const petal = [0xfb9933, 0xffbd31, 0xe74724, 0xfce8ba, 0xe88f81][i % 5]
          for (let j = 0; j < 5; j++) {
            const angle = j * 2.39 + i,
              rad = (0.63 * size * j) / 5
            k.add('solid', new THREE.OctahedronGeometry(0.075 + size * 0.055), petal, [
              x + rad * Math.cos(angle),
              h + (0.37 + 0.16 * hash(i, j)) * size,
              -d + rad * Math.sin(angle),
              i,
              1,
              1.46,
              1,
            ])
          }
        }
      }
      // Windward markers on the land side of the pier. Their blades match
      // the streamers on a ship flying the charter.
      for (const [index, d] of [9.2, 26, 48, 71].entries()) {
        const x = sign * 2.77,
          y = sample(x, d)
        const col = index % 2 ? scarlet : blue
        k.add('masonry', G.cyl(0.42, 0.56, 1.19, 8), 0xa29980, [x, y - 0.43, -d])
        k.add('solid', G.cyl(0.49, 0.47, 0.18, 8), stone[1], [x, y + 0.76, -d])
        k.add('solid', G.cyl(0.068, 0.11, 4.5, 8), slate, [x, y + 0.9, -d])
        for (const offset of [0.96, 1.26, 4.31, 4.92, 5.27])
          k.add('solid', G.cyl(0.125, 0.125, 0.106, 8), ochre, [x, y + offset, -d])
        k.add('solid', new THREE.OctahedronGeometry(0.18), ochre, [x, y + 5.55, -d, 0, 1, 1.64, 1])
        k.add('solid', G.box(1.49, 0.09, 0.091), slate, [x + sign * 0.49, y + 4.82, -d])
        const flag = x + sign * 0.684
        k.add('cloth', G.box(0.9, 2.67, 0.039), col, [flag, y + 2.13, -d])
        for (const h of [2.36, 2.51, 4.57]) k.add('cloth', G.box(0.911, 0.06, 0.053), ochre, [flag, y + h, -d])
        k.add('cloth', new THREE.OctahedronGeometry(0.23), white, [flag, y + 3.56, -d, 0, 1.09, 2.64, 0.33])
      }
    }
  })
}
