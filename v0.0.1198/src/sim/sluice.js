// A single survey drives the deck, the camera target, the collision
// walls and the sluice house. Local +z follows the river downstream.
export function surveySluice(world) {
  const origin = world.places.rill_sluice
  const river = world.realmById[origin.realm].river
  const pts = river.pts
  const distance = ([x, z]) => Math.hypot(x - origin.x, z - origin.z)
  const i = pts.reduce((near, p, i) => (distance(p) < distance(pts[near]) ? i : near), 0)
  const a = pts[Math.max(0, i - 1)],
    b = pts[Math.min(pts.length - 1, i + 1)]
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
  const co = Math.cos(yaw),
    si = Math.sin(yaw)
  const point = (u, v) => ({ x: origin.x + u * co + v * si, z: origin.z - u * si + v * co })
  const water = world.terrain.waterLevel(origin.x, origin.z)
  const deck = water + 0.75
  const span = 42.5
  const path = { kind: 'sluice', ...point(0, 3), hw: span, hd: 1.9, yaw, y: deck }
  // A swimmer saved in the original empty channel may now be inside
  // the stonework or beneath the walk. Retain their lateral position.
  function restore(p) {
    const dx = p.x - origin.x,
      dz = p.z - origin.z
    const u = dx * co - dz * si
    const v = dx * si + dz * co
    if (Math.abs(u) > span || v < -1.45 || v > 5.39) return
    const wall = Math.abs(u) < 41.42 && Math.abs(v) < 1.449
    const rail = Math.abs(u) < 36.42 && Math.abs(v - 4.89) < 0.499
    if (p.y >= deck - 0.75 && !wall && !rail) return
    const safe = point(u, 3)
    Object.assign(p, safe, { y: Math.max(deck, world.terrain.height(safe.x, safe.z)) })
  }
  return { origin, yaw, point, deck, water, span, path, restore }
}
