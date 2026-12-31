// Scene directions are data. A take never contains executable actions, progress or saves.
// Time is in seconds, offsets in metres, lens and orbit in degrees.
export const controls = {
  seconds: [1, 18, 0.1],
  hour: [0, 23.9, 0.1],
  angle: [-85, 85, 1],
  arc: [-60, 60, 1],
  distance: [0.75, 8, 0.05],
  push: [-0.5, 0.5, 0.01],
  fov: [24, 72, 1],
  brows: [-1, 1, 0.01],
  eyes: [0.15, 1, 0.01],
  jaw: [0, 1, 0.01],
}
export function readTake(text, actors) {
  if (typeof text !== 'string' || text.length > 65536 || new TextEncoder().encode(text).length > 65536)
    throw Error('Select a scene up to 64 KiB.')
  let take
  try {
    take = JSON.parse(text)
  } catch {
    throw Error('That file is not JSON.')
  }
  function exact(o, keys) {
    return (
      o &&
      typeof o === 'object' &&
      !Array.isArray(o) &&
      Object.keys(o).length === keys.length &&
      keys.every((k) => Object.hasOwn(o, k))
    )
  }
  if (
    !exact(take, ['format', 'title', 'cues']) ||
    take.format !== 'tidebound.take/1' ||
    typeof take.title !== 'string' ||
    !take.title.trim() ||
    take.title.length > 60 ||
    !Array.isArray(take.cues) ||
    !take.cues.length ||
    take.cues.length > 32
  )
    throw Error('Choose a Tidebound take with 1–32 shots.')
  for (const [i, cue] of take.cues.entries()) {
    if (
      !exact(cue, ['actor', 'line', ...Object.keys(controls)]) ||
      !actors.includes(cue.actor) ||
      typeof cue.line !== 'string' ||
      !cue.line.trim() ||
      cue.line.length > 240
    )
      throw Error('Check the actor and line in shot ' + (i + 1) + '.')
    for (const [key, [lo, hi]] of Object.entries(controls)) {
      if (!Number.isFinite(cue[key]) || cue[key] < lo || cue[key] > hi)
        throw Error('Check ' + key + ' in shot ' + (i + 1) + '.')
    }
  }
  return take
}
export function duration(take) {
  return take.cues.reduce((t, c) => t + c.seconds, 0)
}
export function locate(take, time) {
  let at = 0
  for (let i = 0; i < take.cues.length; i++) {
    const cue = take.cues[i]
    if (time < at + cue.seconds || i === take.cues.length - 1)
      return { index: i, elapsed: Math.max(0, Math.min(cue.seconds, time - at)), at }
    at += cue.seconds
  }
}
export function delivery(take, id, line) {
  return take.cues.find((c) => c.actor === id && c.line === line) || null
}
export function sampleCue(cue, t, still = false) {
  const f = still ? 0.5 : Math.min(1, Math.max(0, t / cue.seconds))
  const u = f * f * (3 - 2 * f)
  return {
    turn: ((cue.angle + (u - 0.5) * cue.arc) * Math.PI) / 180,
    distance: cue.distance * (1 - u * cue.push),
  }
}
export function frameAt(world, n, cue, t, still = false) {
  const { turn, distance } = sampleCue(cue, t, still)
  const facing = (n.yaw ?? 0) + turn
  const sx = Math.sin(facing),
    sz = Math.cos(facing)
  // Cast from the subject to avoid pulling the lens through a market wall.
  let reach = distance
  for (let r = 0.45; r <= distance + 0.09; r += 0.09) {
    const d = Math.min(r, distance)
    const x = n.x + sx * d,
      z = n.z + sz * d
    const free = world.resolve(x, z, 0.09)
    if (Math.hypot(free.x - x, free.z - z) > 0.015 || world.terrain.height(x, z) > n.y + 1.35) {
      reach = Math.max(0.43, d - 0.15)
      break
    }
  }
  const x = n.x + sx * reach,
    z = n.z + sz * reach
  const focus = n.look.build === 'tall' ? 1.68 : 1.57
  const y = Math.max(world.terrain.height(x, z) + 0.32, n.y + focus + 0.05 + 0.065 * reach)
  return { pos: [x, y, z], look: [n.x, n.y + focus - Math.min(0.55, 0.09 * reach), n.z] }
}

// Fixed storage. Trigger by travel or foot contact, never by refresh rate.
export class FrameTrail {
  constructor() {
    this.marks = Array.from({ length: 6 }, () => ({ x: 0, z: 0, age: 0, strength: 0 }))
    this.slot = 0
    this.wet = false
  }
  update(dt, p, level, swim, dry, step = false) {
    const jump = this.lastX !== undefined && Math.hypot(p.x - this.lastX, p.z - this.lastZ) > 8
    this.lastX = p.x
    this.lastZ = p.z
    for (const m of this.marks) {
      if (jump || (m.age += dt) >= 1.45) m.strength = 0
    }
    const wet = !dry && Number.isFinite(level) && p.y <= level + 0.04 && p.y >= level - 2.5
    const enter = wet && (!this.wet || jump)
    this.wet = wet
    if (!wet || !(enter || step || (swim && Math.hypot(p.x - this.x, p.z - this.z) > 0.47))) return false
    Object.assign(this.marks[this.slot], { x: p.x, z: p.z, age: 0, strength: enter ? 1 : swim ? 0.68 : 0.38 })
    this.slot = (this.slot + 1) % this.marks.length
    this.x = p.x
    this.z = p.z
    return true
  }
}
