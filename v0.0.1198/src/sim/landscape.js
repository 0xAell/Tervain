// Generate each patch once. The player, camera and all three levels of
// detail see the same trunks even before the artist's meshes are loaded.
import { inRuins } from './relics.js'
import { ROAD_HALF } from './terrain.js'
import { hash } from './noise.js'
import { planting, fieldEdges } from './holdings.js'
import { pushOut } from './settlements.js'

export const CELL = 128
// Per biome: forest kinds, open-country kinds, rock tint, and grass.
export const BIOME = [
  {
    forest: [
      ['oak', 5],
      ['birch', 2],
      ['bush', 2],
    ],
    open: [
      ['oak', 1],
      ['bush', 3],
      ['rock', 1],
    ],
    rocks: 0x8a8274,
    grass: [0x5e7e2c, 0x86983e],
    flowers: [0xe8d8a0, 0xc07ab8, 0xf0f0f0],
  },
  {
    forest: [
      ['spruce', 6],
      ['birch', 2],
      ['boulder', 1],
    ],
    open: [
      ['spruce', 1],
      ['juniper', 2],
      ['rock', 3],
      ['boulder', 1],
    ],
    rocks: 0x6e7072,
    grass: [0x5a6a3a, 0x75824c],
    flowers: [0xd8dce8, 0x8aa0d0],
  },
  {
    forest: [
      ['charred', 4],
      ['scrub', 2],
      ['rock', 2],
    ],
    open: [
      ['scrub', 1],
      ['rock', 3],
      ['boulder', 1],
    ],
    rocks: 0x3a3432,
    grass: [0x6a6638, 0x7a7240],
    flowers: [0xe07030],
  },
  {
    forest: [
      ['pine', 5],
      ['juniper', 3],
      ['rock', 1],
    ],
    open: [
      ['juniper', 2],
      ['rock', 3],
      ['boulder', 1],
    ],
    rocks: 0x938a7c,
    grass: [0x7a8c48, 0x9aa25a],
    flowers: [0xf0e070, 0xd0a0e0, 0xffffff],
  },
  {
    forest: [
      ['palm', 6],
      ['acacia', 2],
      ['scrub', 2],
    ],
    open: [
      ['scrub', 3],
      ['acacia', 1],
      ['rock', 2],
    ],
    rocks: 0xb87250,
    grass: [0x9a8c4a, 0xa89a58],
    flowers: [],
  },
  {
    forest: [
      ['willow', 4],
      ['cypress', 3],
      ['reeds', 4],
    ],
    open: [
      ['reeds', 5],
      ['bush', 1],
      ['cypress', 1],
    ],
    rocks: 0x5a5a48,
    grass: [0x4f6830, 0x6c7a38],
    flowers: [0xd8e070, 0xa0d0f0],
  },
  {
    forest: [
      ['oak', 2],
      ['bush', 2],
    ],
    open: [
      ['rock', 3],
      ['bush', 1],
    ],
    rocks: 0x8a8a80,
    grass: [0x6a8a44, 0x86a050],
    flowers: [0xf0f0f0],
  },
]
function pick(list, r) {
  let total = 0
  for (const [, w] of list) total += w
  let x = r * total
  for (const [k, w] of list) if ((x -= w) <= 0) return k
  return list[0][0]
}

// Only trunks and stone resist a walker. Reeds, brush and hay bend.
const radii = {
  birch: 0.25,
  oak: 0.45,
  spruce: 0.4,
  pine: 0.41,
  acacia: 0.31,
  palm: 0.35,
  willow: 0.49,
  cypress: 0.31,
  charred: 0.3,
  orchard: 0.36,
  rock: 1.14,
  boulder: 2.27,
}
const keyAt = (x, z) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)

export class Landscape {
  constructor(world) {
    this.world = world
    this.T = world.terrain
    this.hall = world.places.moot_stone
    this.cells = new Map()
    this.reserve = new Map()
    for (const p of [
      ...world.sites,
      ...world.nodes,
      ...world.npcs,
      ...world.objects,
      ...world.loreStones,
      ...world.stations,
      ...Object.values(world.places),
      ...(world.lamps || []),
    ])
      this.keepClear(p)
    for (const zone of world.zones) for (const [x, z] of zone.spawns) this.keepClear({ x, z })
  }

  keepClear(p) {
    const key = keyAt(p.x, p.z)
    if (!this.reserve.has(key)) this.reserve.set(key, [])
    this.reserve.get(key).push(p)
  }

  place(c, p) {
    const { x, z, kind, sc } = p
    const r = (radii[kind] || 0) * sc
    if (this.blocked(x, z, r + 2)) return
    const distance = r + 3.4
    for (let i = Math.floor((x - distance) / 32); i <= Math.floor((x + distance) / 32); i++) {
      for (let j = Math.floor((z - distance) / 32); j <= Math.floor((z + distance) / 32); j++) {
        const list = this.reserve.get(i * 100000 + j)
        if (list) for (const q of list) if ((q.x - x) ** 2 + (q.z - z) ** 2 < distance ** 2) return
      }
    }
    if (r) {
      for (const q of c.solid) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r + 1.5) ** 2) return
      c.solid.push({ type: 'circle', x, z, r })
    }
    c.plants.push(p)
  }

  fields(ci, cj, c) {
    // Most cells are in the open sea or far from the grain belt.
    const x = ci * CELL,
      z = cj * CELL
    if (
      !this.T.byId.rillmarch.towns.some(
        (t) => (t.x - x - CELL / 2) ** 2 + (t.z - z - CELL / 2) ** 2 < 1650 ** 2,
      )
    )
      return
    fieldEdges(this.T, x, z, CELL, (p) => this.place(c, p))
  }

  resolve(x, z, radius, out) {
    const extent = 3.1 + radius
    out.x = x
    out.z = z
    for (let i = Math.floor((x - extent) / CELL); i <= Math.floor((x + extent) / CELL); i++)
      for (let j = Math.floor((z - extent) / CELL); j <= Math.floor((z + extent) / CELL); j++) {
        const list = this.cell(i, j).solid
        pushOut(list, out.x, out.z, radius, out)
      }
    return out
  }

  cell(ci, cj) {
    const key = ci * 100000 + cj
    let c = this.cells.get(key)
    if (c) return c
    c = { plants: [], solid: [] }
    this.fields(ci, cj, c)
    const T = this.T
    const x0 = ci * CELL
    const z0 = cj * CELL
    // Slope reads nearby heights through Terrain’s reusable sample. Keep
    // the planting point alive instead of sinking trunks into the next hill.
    const sample = {},
      plot = {}
    const tries = 150
    for (let k = 0; k < tries; k++) {
      const x = x0 + hash(ci, cj, k * 3 + 1) * CELL
      const z = z0 + hash(ci, cj, k * 3 + 2) * CELL
      if (Math.abs(this.hall.x - x) < 21 && Math.hypot(this.hall.x - x, this.hall.z - z) < 21) continue
      const s = T.sample(x, z, sample)
      if (!s.realm || s.h < s.water + 0.4 || s.h < 0.5 || s.road > 0.02 || s.glow > 0.05) continue
      if (s.town && s.pave > 0.15) continue
      const r = hash(ci, cj, k * 3 + 3)
      const B = BIOME[s.biome] || BIOME[6]
      let kind = null
      if (r < s.forest * 0.85) kind = pick(B.forest, hash(ci, cj, k + 900))
      else if (r > 0.955) kind = pick(B.open, hash(ci, cj, k + 1900))
      if (!kind) continue
      if ((s.town || s.yard > 0.05) && kind !== 'bush' && kind !== 'reeds') continue
      if ((kind === 'reeds' || kind === 'willow') && s.biome === 5 && s.h > 4.2 && r > 0.5) kind = 'bush'
      const sl = T.slope(x, z)
      if (sl > 0.9 && kind !== 'rock' && kind !== 'boulder') continue
      if (s.biome === 0 && planting(s, x, z, sl, plot) && plot.cover > 0.2) continue
      const sc = 0.7 + hash(ci, cj, k + 77) * 0.65
      // A boulder may be centred in the verge but still cover the road.
      if (s.roadDistance < ROAD_HALF + (radii[kind] || 0) * sc) continue
      const tint = 0.82 + hash(ci, cj, k + 55) * 0.3
      this.place(c, { kind, x, y: s.h - 0.15, z, rot: hash(ci, cj, k + 33) * 6.283, sc, tint, rock: B.rocks })
    }
    this.cells.set(key, c)
    if (this.cells.size > 600) this.cells.delete(this.cells.keys().next().value)
    return c
  }

  // Keep vegetation off piers, walls and the footprint of buildings.
  blocked(x, z, pad = 2) {
    if (inRuins(this.world,x,z))return true
    const cs = this.world.collidersNear(x, z)
    if (cs)
      for (const c of cs) if (Math.hypot(c.x - x, c.z - z) < (c.r || Math.hypot(c.hw, c.hd)) + pad) return true
    return !!this.world.surfaceAt(x, z)
  }
}
