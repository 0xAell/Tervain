import * as T from 'three'
import { put, group, Paint, gold, red, ivory, night, light, cedar, timber, seaGreen } from './paint.js'
import { islands, terrain, dist, TAU, random, clamp, local, mix, deckY, home, angle, polar } from './world.js'

const rng = random(94837)
function birds(scene) {
  const k = new Paint()
  k.oval(ivory, 0, 0, 0, 0.152, 0.131, 0.49)
  k.oval(ivory, 0, 0.12, 0.31, 0.123)
  k.line(gold, 0, 0.09, 0.4, 0, 0.07, 0.61, 0.072, 0)
  const body = k.mesh()
  const wing = new Paint()
  wing.tri([0, 0, -0.2], [0, 0, 0.25], [0.66, 0.16, 0.2], ivory)
  wing.tri([0, 0, -0.2], [0.66, 0.16, 0.2], [1.17, 0.09, -0.24], ivory, ivory, night)
  const half = wing.mesh()
  const flock = Array.from({ length: 8 }, (_, j) => {
    const bird = group(scene)
    put(bird, body.clone())
    const l = put(bird, half.clone()),
      r = put(bird, half.clone())
    r.scale.x = -1
    return { bird, l, r, j }
  })
  const center = new T.Vector3()
  return (p, t, dt) => {
    center.lerp(p, 1 - Math.exp(-dt * 0.96))
    for (const { bird, l, r, j } of flock) {
      const a = t * (j < 4 ? 0.157 : -0.098) + j * 0.17 + (j < 4 ? 0 : 2.82)
      const d = (j < 4 ? 19 : 33) + Math.sin(j * 14.49) * 5
      bird.position.set(
        center.x + Math.sin(a) * d,
        9 + 1.25 * j + Math.sin(t * 0.94 + j),
        center.z + Math.cos(a) * d,
      )
      bird.rotation.y = a + (j < 4 ? Math.PI / 2 : -Math.PI / 2)
      bird.rotation.z = -0.19 * Math.sin(a + j)
      l.rotation.z = 0.16 + 0.41 * Math.sin(t * 7.5 + j) * (Math.sin(t * 1.04 + j) > 0.04 ? 1 : 0.13)
      r.rotation.z = -l.rotation.z
    }
  }
}
function lampHaze(scene, shell) {
  const seats = []
  for (const i of [home, ...islands]) {
    for (const p of i.props) {
      const s = p.scale,
        b = i === home ? deckY(p.x, p.z) : terrain(i, p.x, p.z)
      const entry = (x, y, z, type) => {
        const a = local(p, x * s, z * s)
        seats.push({ x: a.x, z: a.z, y: b + y * s, type, s, on: i === home })
      }
      if (p.kind === 'house') {
        entry(1.24, 1.45, 2.16, 'glow')
        entry(-1.28, 5.72, -0.75, 'smoke')
        for (const j of [-1, 1]) entry(j * 2.47, 1.52, 0.99, 'glow')
      }
      if (p.kind === 'tower' || p.kind === 'spire') entry(0, 6.85, 0, 'flare')
    }
  }
  const n = seats.length * 5 + 210
  const geom = new T.BufferGeometry()
  const data = new Float32Array(n * 3),
    tints = new Float32Array(n * 3),
    sizes = new Float32Array(n)
  for (const [k, a, w] of [
    ['position', data, 3],
    ['tint', tints, 3],
    ['width', sizes, 1],
  ])
    geom.setAttribute(k, new T.BufferAttribute(a, w).setUsage(T.DynamicDrawUsage))
  const particles = new T.Points(
    geom,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float width;
    attribute vec3 tint;
    varying vec3 vTint;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(940.*width/gl_Position.w,1.,140.);
      vTint=tint;
    }`,
      fragmentShader: `varying vec3 vTint;
    void main(){
      float d=length(gl_PointCoord-vec2(.5))*2.;
      float f=pow(max(0.,1.-d),3.);
      gl_FragColor=vec4(vTint*f,1.);
    }`,
    }),
  )
  particles.frustumCulled = false
  scene.add(particles)
  const v = new T.Vector3()
  const dust = Array.from({ length: 194 }, () => [rng() * TAU, rng() * 25, rng() * 20, rng()])
  return (g, t, center) => {
    let count = 0
    function add(x, y, z, r, a, b, c) {
      const n = 3 * count
      data[n] = x
      data[n + 1] = y
      data[n + 2] = z
      sizes[count++] = r
      tints[n] = a
      tints[n + 1] = b
      tints[n + 2] = c
    }
    for (const l of seats) {
      v.set(l.x, l.y, l.z)
      if (l.on) shell.localToWorld(v)
      if (dist(v, center) > 61) continue
      if (l.type === 'smoke') {
        for (let j = 0; j < 5; j++) {
          const f = (t * 0.3 + j * 0.2) % 1,
            a = 0.25 * (1 - f)
          add(
            v.x + f * (2 + Math.sin(t + f * 4) * 0.54),
            v.y + f * 3,
            v.z + Math.sin(f * 3) * 0.45,
            l.s * (1.1 + f * 2.7),
            a,
            0.85 * a,
            0.75 * a,
          )
        }
      } else {
        const d = (0.25 + g.tide * 0.89) * (0.94 + 0.06 * Math.sin(t * 4 + l.x))
        add(v.x, v.y, v.z, (l.type === 'flare' ? 7 : 3) * l.s, d, 0.49 * d, 0.09 * d)
      }
    }
    const i = g.deck || g.ship ? home : g.current
    if (g.tide > 0.05 || g.s.ending) {
      for (const [theta, d, delay, a] of dust) {
        const x = i.x + d * Math.sin(theta) + 0.6 * Math.sin(delay + t),
          z = i.z + d * Math.cos(theta) + 0.55 * Math.cos(t + delay)
        const f = (0.5 + 0.5 * Math.sin(delay * 6 + t * 2)) * Math.max(g.tide, g.s.ending ? 0.75 : 0)
        v.set(
          x,
          (i === home ? g.water + (d < 8 ? 3.7 : 0.55) : Math.max(g.water, terrain(i, x, z))) +
            0.85 +
            Math.sin(delay + t * 0.65) * 0.65,
          z,
        )
        if (i === home) {
          v.x += g.s.boat.x
          v.z += g.s.boat.z
        }
        add(v.x, v.y, v.z, 0.13 + 0.28 * a, f * 0.88, f, a > 0.66 ? f : 0.28 * f)
      }
    }
    geom.setDrawRange(0, count)
    for (const a of Object.values(geom.attributes)) a.needsUpdate = true
  }
}
function smallFleet(scene) {
  const k = new Paint()
  k.oval(0x387c60, 0, 0.45, 0, 2.08, 0.91, 2.38)
  k.oval(gold, 0, 0.19, 0, 2.22, 0.45, 2.47)
  k.oval(seaGreen, 0, 0.53, 2.45, 0.72, 0.61, 0.87)
  k.oval(0xfcd389, 0, 0.32, 2.49, 0.72, 0.49, 0.89)
  for (let j of [-1, 1]) {
    k.oval(night, 0.51 * j, 0.72, 2.97, 0.108)
    k.oval(seaGreen, j * 2.22, 0.14, 1.28, 1.39, 0.29, 0.55, -0.16, j * 0.29)
    k.oval(seaGreen, j * 1.67, 0.04, -1.47, 0.89, 0.21, 0.38, 0, j * 0.41)
  }
  k.tube(cedar, 0, 2, 0, 0.082, 2.47)
  k.tri([0, 3.24, 0], [1.58, 2.26, 0.12], [0, 1.65, 0], 0xff4b31)
  k.ring(0x7dddce, 0, 0.14, 0, 2.53, 0.06)
  const turtle = k.mesh()
  const fleet = Array.from({ length: 5 }, (_, n) => put(scene, turtle.clone(), 0, 0, 0, 0.7 + rng() * 0.55))
  return (g, t) => {
    const b = g.s.boat
    for (let n = 0; n < fleet.length; n++) {
      const ship = fleet[n]
      ship.visible = ['way', 'chorus'].includes(g.s.ending)
      if (!ship.visible) continue
      const target = local(b, (n % 2 ? 1 : -1) * (9 + (n % 3) * 4) + Math.sin(t * 0.64 + n), -14 - n * 5)
      ship.visible = islands.every((i) => dist(i, target) > i.r * 1.36 + 2)
      ship.position.set(target.x, g.water + 0.15 * Math.sin(t * 2 + n), target.z)
      ship.rotation.set(Math.sin(t + n) * 0.064, b.yaw + 0.12 * Math.cos(t + n), 0.066 * Math.sin(t * 3 + n))
    }
  }
}
function returns(scene) {
  const k = new Paint()
  for (let j = -1; j <= 1; j++) {
    const x = j * 2.14,
      z = -1.18 + Math.abs(j) * 1.74,
      h = j === 0 ? 2.2 : 1.22
    k.line(timber, x, 0, z, x, h, z, 0.15, 0.073)
    k.oval(0x77b934, x, h, z, 1.4, 1.06, 1.39)
    for (let n = 0; n < 9; n++)
      k.oval(
        gold,
        x + Math.cos(n * 2.4) * 1.19,
        h + 0.53 * Math.sin(n * 7),
        z + Math.sin(n * 2.4) * 1.21,
        0.172,
        0.224,
        0.174,
      )
  }
  const orchard = put(scene, k.mesh(), islands[2].x, 3.12, islands[2].z)
  const line = new Paint(),
    i = islands[0]
  for (let n = 0; n < 2; n++) {
    const z = i.z + 3 + n * 6,
      y = terrain(i, 0, z)
    for (let j of [-1, 1]) line.tube(timber, j * 3.52, y + 1.81, z, 0.095, 4.1)
    for (let j = -6; j < 6; j++) {
      const x = j * 0.59,
        h = y + 3.21 + 0.048 * x * x
      line.line(cedar, x, h, z, x + 0.59, y + 3.21 + 0.048 * (x + 0.59) ** 2, z, 0.032)
      line.tri([x, h, z], [x + 0.48, h, z], [x + 0.28, h - 0.58, z + 0.16], j % 2 ? red : gold)
    }
  }
  const party = put(scene, line.mesh())
  return (g, dt) => {
    orchard.visible = g.s.planted
    if (orchard.visible)
      orchard.scale.setScalar(mix(orchard.scale.x, g.s.joined[2] ? 1 : 0.28, 1 - Math.exp(-dt * 2)))
    else orchard.scale.setScalar(0.01)
    party.visible = ['home', 'chorus'].includes(g.s.ending)
  }
}
export function harbor(scene, shell) {
  const gulls = birds(scene),
    haze = lampHaze(scene, shell),
    fleet = smallFleet(scene),
    change = returns(scene)
  return (g, t, dt, center) => {
    gulls(center, t, dt)
    haze(g, t, center)
    fleet(g, t)
    change(g, dt)
  }
}

// A real float and line in world coordinates, so a changing camera doesn't
// detach the line from the keeper's hand.
export function tackle(scene, shell) {
  const flagKit = new Paint()
  flagKit.tube(timber, 0, 4.12, 0, 0.062, 8.24)
  for (let j = 0; j < 5; j++) {
    const y = 8 - j * 0.39
    flagKit.tri([0, y, 0], [1.85 - j * 0.17, y - 0.16, 0.2], [0, y - 0.39, 0], j % 2 ? gold : red)
  }
  const flag = put(shell, flagKit.mesh(), -6.51, 3.51, 0.18)
  const k = new Paint()
  k.oval(red, 0, 0.07, 0, 0.24, 0.29, 0.24)
  k.tube(ivory, 0, 0.13, 0, 0.237, 0.118)
  k.tube(night, 0, 0.32, 0, 0.042, 0.34)
  const bob = put(scene, k.mesh())
  const points = Array.from({ length: 13 }, () => new T.Vector3())
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({ color: ivory }),
  )
  line.frustumCulled = false
  scene.add(line)
  const circle = put(
    scene,
    new T.Mesh(
      new T.RingGeometry(0.93, 1, 64),
      new T.MeshBasicMaterial({ color: ivory, side: T.DoubleSide }),
    ),
  )
  circle.rotation.x = -Math.PI / 2
  return (g, t, hero, reduced = false) => {
    const f = g.fishing
    flag.visible = g.s.jobs.every((j) => j === 2)
    if (flag.visible) flag.rotation.y = reduced ? 0 : 0.16 * Math.sin(t * 2.4) + 0.06 * Math.sin(t * 5.3)
    bob.visible = line.visible = circle.visible = !!f
    if (!f) return
    const p = g.actor,
      i = g.current
    const dest = g.deck ? local(g.s.boat, 12, 1) : polar(i, angle(i, p), i.r * (g.s.ebb ? 1.44 : 1.09))
    const start = hero.localToWorld(new T.Vector3(0.4, 0.89, 0.14))
    bob.position.set(dest.x, g.water + 0.13 + Math.sin(t * 6) * 0.067, dest.z)
    const r = clamp(f.age / 0.5)
    bob.position.lerp(start, 1 - r)
    bob.position.y += Math.sin(r * Math.PI) * 3
    circle.position.copy(bob.position)
    circle.position.y += 0.13
    circle.scale.setScalar(f.splash ? 1.18 + Math.sin(t * 19) * 0.34 : 0.59)
    for (let n = 0; n < points.length; n++) {
      const z = n / (points.length - 1)
      points[n].copy(start).lerp(bob.position, z)
      points[n].y += Math.sin(z * Math.PI) * 1.52
    }
    line.geometry.setFromPoints(points)
  }
}
