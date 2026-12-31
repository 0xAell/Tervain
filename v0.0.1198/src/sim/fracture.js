// One clock for the face-sized wedges, then their smaller chips. This presentation
// curve never integrates by frame and has no access to the game clock or inventory.
export function fragmentPose(p, seconds) {
  const t = Math.max(0, seconds)
  const g = 13.5
  const split = 0.16
  const v = p.lift
  if (t <= split) return { x: p.dx * t, y: t * (v - (g * t) / 2), z: p.dz * t, spin: 0, size: 1 }
  const y = split * (v - (g * split) / 2)
  const up = v - g * split + p.kick
  const floor = p.floor - p.center.y
  const impactSpeed = Math.sqrt(up * up + 2 * g * (y - floor))
  const fall = (up + impactSpeed) / g
  const flight = Math.min(t - split, fall)
  const rebound = impactSpeed * 0.22
  const hop = Math.min((2 * rebound) / g, Math.max(t - split - fall, 0))
  const travel = flight + 0.36 * hop
  return {
    x: p.dx * split + (p.dx + p.veerX) * travel,
    z: p.dz * split + (p.dz + p.veerZ) * travel,
    y: t - split < fall ? y + flight * (up - (g * flight) / 2) : floor + hop * (rebound - (g * hop) / 2),
    spin: p.spin * travel,
    size: (1 - 0.42 * Math.min(1, (t - split) / 0.4)) * (1 - Math.min(1, Math.max(0, (t - 1) / 0.4)) ** 2),
  }
}
