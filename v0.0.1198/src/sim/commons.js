// A walkable ring of small gardens around squares and along the outside of
// streets. These trunks exist even if detail rendering is turned down.
import { inSightline } from './workyards.js'
import { hash, stringSeed } from './noise.js'

export function local(s, x, z) {
  return {
    x: s.x + x * Math.cos(s.yaw) + z * Math.sin(s.yaw),
    z: s.z - x * Math.sin(s.yaw) + z * Math.cos(s.yaw),
  }
}

export function commons(world) {
  const occupied = [...world.npcs, ...world.sites, ...world.objects, ...world.loreStones]
  for (const town of world.towns) {
    const plan = world.plans[town.id],
      seed = stringSeed(town.id)
    const avenues = (plan.gardens = [])
    const avoid = Object.values(plan.anchors).concat(
      occupied.filter((o) => Math.hypot(town.x - o.x, town.z - o.z) < town.R * 2.6),
    )
    // Frame the hall with the gardens. Keep space behind the viewer as
    // well as in front of them, so the camera can pull back in the square.
    const plaza = plan.anchors.plaza
    const hall = plan.buildings.find((b) => b.kind === 'landmark')
    const instrument = world.objects.find((o) => o.town === town.id && o.anchor)?.kind
    const length = Math.hypot(hall.x - plaza.x, hall.z - plaza.z)
    const ux = (hall.x - plaza.x) / length,
      uz = (hall.z - plaza.z) / length
    const plant = (x, z, j) => {
      const along = (x - plaza.x) * ux + (z - plaza.z) * uz
      const width = Math.abs((z - plaza.z) * ux - (x - plaza.x) * uz)
      const nearHall = along >= -14.25 && along <= length
      if (nearHall && width < 2.65) return
      if (inSightline(hall, instrument, x, z)) return

      if (world.surfaceAt(x, z) || world.terrain.slope(x, z) > 0.28) return
      if (plan.surfaces.some((s) => s.kind === 'pier' && Math.hypot(x - s.x, z - s.z) < s.hd + 4)) return
      const ground = world.terrain.sample(x, z)
      if (ground.h < ground.water + 1) return
      const a = world.resolve(x, z, 1.8)
      if (
        Math.hypot(a.x - x, a.z - z) > 0.01 ||
        avoid.some((o) => Math.hypot(o.x - x, o.z - z) < 3.8) ||
        avenues.some((o) => Math.hypot(o.x - x, o.z - z) < 8)
      )
        return
      const size = 0.71 + hash(seed, j, 22) * 0.63
      avenues.push({ x, y: ground.h, z, size, kind: nearHall && width < 5.15 ? 0 : j % 4, seed: j + seed })
      world.addCollider({ x, z, type: 'circle', r: 0.72 * size })
    }
    let j = 0
    for (const r of [7, 13, 24])
      for (let i = 0; i < 10; i++) {
        const a = i * 0.6283 + plaza.yaw + 0.34
        plant(plaza.x + Math.sin(a) * r, plaza.z + Math.cos(a) * r, j++)
      }
    for (const path of plan.streets)
      for (let i = 1; i < path.length; i++) {
        const [x, z] = path[i - 1],
          [xx, zz] = path[i],
          len = Math.hypot(x - xx, z - zz)
        const bearing = Math.atan2(xx - x, zz - z)
        for (let k = 5; k < len; k += 14) {
          const off = (j % 2 ? 1 : -1) * (3.9 + hash(j, seed) * 1.8)
          const a = local({ x, z, yaw: bearing }, off, k)
          plant(a.x, a.z, j++)
        }
      }
    const pier = plan.surfaces.find((s) => s.kind === 'pier')
    if (!pier) continue
    // Keep the last thirty metres open to the gangways and the turning ships.
    if (town.id === 'wellcross') {
      // The customs slope admits a cart between the paired lamps. A few
      // wind-shaped trees shelter the footings on either side of that lane.
      plan.orchard = []
      for (const [off, rise, size, kind] of [
        [-8, 11, 1.39, 'oak'],
        [6, 16, 1.52, 'birch'],
        [-6.3, 32, 1.59, 'birch'],
        [9.6, 33, 1.96, 'oak'],
        [5, 46, 1.08, 'birch'],
        [-9.7, 51, 1.25, 'oak'],
        [-5, 66, 1, 'birch'],
        [10, 71, 1.51, 'oak'],
      ]) {
        const o = local(pier, off, -pier.hd - rise)
        const a = world.resolve(o.x, o.z, 1.3)
        if (
          Math.hypot(o.x - a.x, o.z - a.z) > 0.01 ||
          avoid.some((p) => Math.hypot(p.x - o.x, p.z - o.z) < 2.5)
        )
          continue
        world.addCollider({ ...o, type: 'circle', r: 0.32 * size })
        plan.orchard.push({ ...o, y: world.terrain.height(o.x, o.z), size, kind })
      }
      plan.lantern = local(pier, 38, 7)
      world.addCollider({ ...plan.lantern, type: 'circle', r: 6.8 })
    }
    plan.cargo = []
    for (let k = -pier.hd + 4; k < pier.hd - 34; k += 9.2) {
      const side = hash(seed, j++, 31) > 0.5 ? 1 : -1
      const p = local(pier, side * (pier.hw - 0.59), k)
      if (avoid.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.2)) continue
      plan.cargo.push({ x: side * (pier.hw - 0.59), z: k, kind: j % 3 })
      world.addCollider({ ...p, type: 'circle', r: 0.51 })
    }
  }
}
