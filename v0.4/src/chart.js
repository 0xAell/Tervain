import { islands, bounds, TAU, mix, random, home, site, clamp, dist, local, race } from './world.js'
import { icon } from './icons.js'
const water = '#143e4a',
  sand = '#efd59b',
  bronze = '#f9be54',
  paper = '#fff4d5'
function dot(c, x, y, r, color, line) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
  if (line) {
    c.strokeStyle = line
    c.lineWidth = 2
    c.stroke()
  }
}
function island(c, i, x, y, r, seen) {
  const rng = random(1483 + i.id)
  c.beginPath()
  for (let j = 0; j < 64; j++) {
    const a = (j * TAU) / 64
    const d =
      r *
      (1 +
        Math.sin(a * 5 + i.id) * 0.095 +
        Math.sin(a * 8 - i.id) * 0.055 +
        Math.sin(a * 3 + 1) * 0.115 +
        0.04 * rng())
    c.lineTo(x + Math.sin(a) * d, y + Math.cos(a) * d)
  }
  c.closePath()
  for (const [color, w] of [
    ['#39818788', 11],
    ['#68b0a791', 6],
    [sand, 2],
  ]) {
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  c.fillStyle = seen ? '#81a853' : '#478876'
  c.fill()
}
function turtle(c, x, y, a, r) {
  c.save()
  c.translate(x, y)
  c.rotate(-a)
  c.fillStyle = paper
  c.strokeStyle = water
  c.lineWidth = 1.7
  c.beginPath()
  c.moveTo(0, r * 1.42)
  c.lineTo(-r, -r)
  c.lineTo(0, -r * 0.52)
  c.lineTo(r, -r)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}
export function mini(canvas, g, view) {
  const c = canvas.getContext('2d'),
    w = canvas.width
  c.save()
  c.translate(w / 2, w / 2)
  c.scale(w / 110, w / 110)
  c.fillStyle = water
  c.fillRect(-55, -55, 110, 110)
  const compassAngle = view.rot - (g.deck ? g.s.boat.yaw : 0)
  c.rotate(compassAngle)
  const p = g.actor,
    s = g.s,
    k = g.ship ? 0.42 : g.deck ? 4.9 : 1.19
  for (const i of g.ship ? islands : [g.current]) {
    const x = (i.x - p.x) * k,
      z = (i.z - p.z) * k
    island(c, i, x, z, i.r * k, true)
    if (g.ship && s.joined[i.id]) dot(c, x, z, 2.5, paper)
  }
  if (!g.ship)
    for (const o of g.current.objects)
      if (g.active(o)) {
        const x = (o.x - p.x) * k,
          z = (o.z - p.z) * k
        dot(
          c,
          x,
          z,
          o.kind === 'npc' || o.kind === 'merchant' ? 2.7 : 1.62,
          o.kind === 'npc' ? paper : o.kind === 'merchant' ? '#fc8b62' : '#174954',
        )
      }
  for (const e of g.battle?.enemies ?? []) dot(c, (e.x - p.x) * k, (e.z - p.z) * k, 2.9, '#f35657')
  const target = g.goal().p
  if (target) {
    const q = Math.min(k, 44 / Math.max(0.01, dist(target, p)))
    dot(c, (target.x - p.x) * q, (target.z - p.z) * q, 3.6, bronze, '#53361d')
  }
  turtle(c, 0, 0, p.yaw, 6)
  c.rotate(-compassAngle)
  const n = -view.rot
  c.fillStyle = paper
  c.font = 'bold 11px sans-serif'
  c.textAlign = 'center'
  c.fillText('N', -Math.sin(n) * 46, 3 - Math.cos(n) * 46)
  c.restore()
}
const ux = (x) => 5 + (90 * (x - bounds.left)) / (bounds.right - bounds.left),
  uy = (z) => 4 + (92 * (z - bounds.top)) / (bounds.bottom - bounds.top)
export function mapHTML(s) {
  return `<div class="chart"><canvas id="chart" width="1100" height="920"></canvas>${islands.map((i) => `<button data-act="sail-${i.id}" class="port ${s.at === i.id ? 'here' : ''}" style="left:${ux(i.x)}%;top:${uy(i.z)}%" aria-label="Sail to ${i.name}">${icon(s.joined[i.id] || s.letters[i.id - 5] ? 'check' : i.id > 4 ? 'star' : 'bell')}<span>${i.name}</span></button>`).join('')}</div><p class="mapcaption">Choose an island to sail there. Steer to take over.</p>`
}
export function drawChart(canvas, s) {
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const X = (x) => ux(x) * 5.5,
    Z = (z) => uy(z) * 4.6
  c.fillStyle = '#133b49'
  c.fillRect(0, 0, 550, 460)
  c.strokeStyle = '#a1dfdd17'
  c.lineWidth = 0.75
  for (let i = 0; i <= 560; i += 35) {
    c.beginPath()
    c.moveTo(0, i)
    c.lineTo(550, i)
    c.moveTo(i, 0)
    c.lineTo(i, 460)
    c.stroke()
  }
  const rng = random(74)
  c.strokeStyle = '#8dc4bc52'
  for (let i = 0; i < 130; i++) {
    const x = rng() * 550,
      y = rng() * 460
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + 4, y - 3, x + 8, y)
    c.quadraticCurveTo(x + 12, y + 3, x + 16, y)
    c.stroke()
  }
  c.save()
  c.translate(276, 200)
  c.strokeStyle = '#f6dfa130'
  c.lineWidth = 1
  for (let n = 0; n < 2; n++) {
    c.beginPath()
    c.arc(0, 0, 48 + n * 7, 0, TAU)
    c.stroke()
  }
  for (let j = 0; j < 8; j++) {
    c.rotate(TAU / 8)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(8, 12)
    c.lineTo(0, j % 2 ? 70 : 43)
    c.closePath()
    c.fillStyle = '#d8e4ce26'
    c.fill()
    c.stroke()
  }
  c.fillStyle = '#ffdfa1'
  c.font = 'bold 12px serif'
  c.fillText('N', -4, -75)
  c.restore()
  c.setLineDash([4, 5])
  c.strokeStyle = '#d2ce8e64'
  c.lineWidth = 1.41
  for (const indices of [
    [0, 1, 4, 3, 2, 0, 5],
    [1, 6],
    [2, 7],
  ]) {
    c.beginPath()
    for (const j of indices) c.lineTo(X(islands[j].x), Z(islands[j].z))
    c.stroke()
  }
  c.setLineDash([])
  for (let i of islands) island(c, i, X(i.x), Z(i.z), i.r * 1.03, s.seen[i.id])
  dot(c, X(s.boat.x), Z(s.boat.z), 12, '#102b37', '#f8c268')
  turtle(c, X(s.boat.x), Z(s.boat.z), s.boat.yaw, 7)
}
