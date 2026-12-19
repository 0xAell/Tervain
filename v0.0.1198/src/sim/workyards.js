// Metres along the front of the landmark, out from its door, then the
// solid half-width and depth. Leave the middle of each square for a
// conversation, and an aisle between the shopkeeper and their counter.
const stalls = {
  anvil: [-4.75, 4.95, 1.79, 1.11],
  still: [4, 4.41, 1.43, 1.01],
  lens: [-3.85, 4.48, 1.04, 1.05],
  bells: [0, 5.47, 0.55, 0.62],
  beacon: [3.82, 4.18, 0.86, 0.87],
}
export function yardPoint(o, u, v) {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw)
  return { x: o.x + c * u + s * v, z: o.z - s * u + c * v }
}
// Reserve both the work area and the chase camera's approach before
// gardens are planted. Colliders themselves follow the final road grade.
export function inSightline(hall, kind, x, z) {
  const stall = stalls[kind]
  if (!stall) return false
  const [u, v] = stall
  const c = Math.cos(hall.yaw)
  const s = Math.sin(hall.yaw)
  const across = c * (x - hall.x) - s * (z - hall.z) - u
  const along = s * (x - hall.x) + c * (z - hall.z) - hall.d / 2 - v
  return along > -1.8 && along < 11 && Math.abs(across) < (kind === 'bells' ? 4.9 : 3.25)
}
export function openYards(world) {
  world.yards = []
  for (const o of world.objects) {
    const stall = stalls[o.kind]
    if (!stall) continue
    const landmark = world.plans[o.town].buildings.find((b) => b.kind === 'landmark')
    const [u, v, hw, hd] = stall
    const p = yardPoint(landmark, u, v + landmark.d / 2)
    Object.assign(o, p, { y: world.groundAt(p.x, p.z), yaw: landmark.yaw })
    const piers = o.kind === 'bells' ? [-4.7, 4.7] : [0]
    for (const across of piers) {
      world.addCollider({ type: 'box', ...yardPoint(o, across, 0), yaw: o.yaw, hw, hd })
    }
    world.yards.push(o)
  }
}
export function usedArtifact(g, o) {
  if (o.kind === 'beacon' || o.kind === 'lantern') return !!g.s.flags['lit:' + o.id]
  const quest = {
    anvil: 'main_forge',
    still: 'main_lanterns',
    lens: 'main_winds',
    bells: 'main_winds',
  }[o.kind]
  const stage = g.qs(quest)
  if (!stage) return false
  const step = g.quest(quest).steps.findIndex((st) => st.goal.object === o.id)
  return step >= 0 && stage.step > step
}
