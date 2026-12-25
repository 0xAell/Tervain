// A kite tied to the pier head. The lines steer two angles on a 52 m sphere.
// Fixed 60 Hz steps keep the turn, banking inertia and signal dwell reproducible.
const bound = (x, max = 1) => Math.max(-max, Math.min(max, x))
const stepSeconds = 1 / 60
const courses = {
  wellcross: [
    [-0.57, 0.29],
    [0.61, 0.59],
    [0.19, -0.58],
  ],
  southwatch: [
    [0.3, -0.46],
    [-0.55, -0.06],
    [0.23, 0.65],
  ],
  hoarhaven: [
    [0.63, 0.2],
    [0, 0.74],
    [-0.42, -0.42],
  ],
  ashquay: [
    [-0.48, -0.18],
    [0.63, -0.52],
    [-0.15, 0.78],
  ],
  duneport: [
    [0.61, 0.27],
    [-0.44, 0.69],
    [-0.63, -0.57],
  ],
  stiltwater: [
    [0.34, 0.63],
    [-0.48, -0.44],
    [0.62, -0.22],
  ],
  moot_harbor: [
    [0, 0.52],
    [-0.64, -0.42],
    [0.64, -0.42],
  ],
}
export function signalCourse(port) {
  const course = Object.hasOwn(courses, port) ? courses[port] : null
  if (!course) throw Error('No kite station')
  return course.map((pair) => pair.slice())
}
export function flight(port) {
  return {
    course: signalCourse(port),
    tick: 0,
    carry: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    bank: 0,
    hold: 0,
    index: 0,
    wind: 0,
  }
}
function single(f, horizontal, vertical, trim) {
  const t = ++f.tick * stepSeconds
  const goal = f.course[f.index]
  const target = goal || [0, 0.06]
  const dx = target[0] - f.x,
    dy = target[1] - f.y
  const assist = trim || !goal
  // A gentle crosswind circulates. Steering bends the line. Holding trim
  // countersteers into a signal. Releasing the keys brakes rather than snaps.
  f.wind = 0.74 * Math.sin(1.58 * t) + 0.26 * Math.sin(4.7 * t + 0.82)
  const gust = 0.65 * Math.cos(1.21 * t) + 0.35 * Math.sin(3.23 * t)
  const a = assist ? bound(3.8 * dx - 0.16 * f.vx) : bound(horizontal)
  const b = assist ? bound(3.8 * dy - 0.16 * f.vy) : bound(vertical)
  const vx = a * 1.13 + 0.105 * f.wind - 0.035 * f.x
  const vy = b * 1.2 + 0.089 * gust - 0.065 * f.y - 0.052 * Math.abs(f.vx)
  f.vx += (vx - f.vx) * 0.108
  f.vy += (vy - f.vy) * 0.116
  f.x = bound(f.x + stepSeconds * f.vx)
  f.y = bound(f.y + stepSeconds * f.vy)
  if (Math.abs(f.x) === 1) f.vx *= 0.3
  if (Math.abs(f.y) === 1) f.vy *= 0.3
  f.bank += (bound(-0.46 * f.vx - 0.12 * f.wind, 0.62) - f.bank) * 0.1
  if (!goal) return
  // Hold for 36 consecutive ticks. Sweeping through does not set a flag.
  const onMark = (goal[0] - f.x) ** 2 + (goal[1] - f.y) ** 2 <= 0.17 ** 2
  f.hold = onMark && f.vx * f.vx + f.vy * f.vy < 0.25 ? f.hold + 1 : 0
  if (f.hold === 36) {
    f.index++
    f.hold = 0
  }
}
export function advance(f, dt, x, y, trim) {
  f.carry += Math.max(0, Math.min(0.1, dt))
  while (f.carry + 1e-9 >= stepSeconds) {
    single(f, x, y, trim)
    f.carry = Math.max(0, f.carry - stepSeconds)
  }
}
export function poseAt(f) {
  const azimuth = f.x * 0.48,
    elevation = 0.73 + f.y * 0.315,
    arm = 52 * Math.cos(elevation)
  return {
    x: arm * Math.sin(azimuth),
    y: 52 * Math.sin(elevation),
    z: arm * Math.cos(azimuth),
    yaw: azimuth * 0.7 + f.vx * 0.18,
    pitch: -0.35 + f.vy * 0.22,
    roll: f.bank,
  }
}
