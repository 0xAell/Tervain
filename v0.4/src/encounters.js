import { islands, TAU, dist, point, polar, angle, clamp } from './world.js'
import { recruit, finale } from './story.js'
import { resolve } from './navigation.js'

export function begin(g) {
  const boss = g.s.at === 4
  const max = 5 + 2 * Number(g.s.built[1]) + Number(g.s.gift)
  if (g.s.gift) {
    g.s.gift = false
    g.commit()
  }
  g.battle = { max, hp: max, boss, wave: 0, enemies: [], rest: 1, shield: 0, pulse: 0, hits: 0 }
  g.message('Wait for the dive · Pulse when close')
  g.sound('danger')
}
function spawn(g) {
  const b = g.battle
  b.wave++
  if (b.wave > 1 && g.s.built[3]) b.hp = Math.min(b.max, b.hp + 1)
  const big = b.boss && b.wave === 3
  const count = big ? 3 : b.wave + Number(b.boss)
  const i = islands[g.s.at]
  const a = angle(i, g.s.feet) + Math.PI
  for (let j = 0; j < count; j++) {
    const leader = big && j === 0
    const p = polar(i, a + (TAU * j) / count, leader ? 11 : 10)
    b.enemies.push({
      ...p,
      id: b.wave * 10 + j,
      leader,
      hp: leader ? 3 : 1,
      phase: 'circle',
      yaw: a + Math.PI,
      time: 1.45 + j * 0.97,
      blink: 0,
    })
  }
  g.sound('danger')
}
export function pulse(g) {
  const b = g.battle
  if (!b || b.pulse > 0) return
  b.pulse = 0.85
  b.resonance = 0.3
  g.effect('pulse', g.s.feet, g.reachPulse)
  g.sound('pulse')
  resonate(g)
}
function resonate(g) {
  const b = g.battle
  const reach = g.reachPulse
  const p = g.s.feet
  // The leading edge of a pulse can catch more than one diving ray.
  for (const e of b.enemies) {
    if (dist(e, p) > reach + (e.leader ? 1.2 : 0) || e.phase === 'circle' || e.phase === 'stunned') continue
    if (e.leader && b.enemies.some((o) => !o.leader && o.hp > 0)) {
      if (!e.warned) g.message('Quiet the small rays first')
      e.warned = true
      continue
    }
    e.hp--
    b.hits++
    g.effect('spark', e, e.leader ? 4 : 2)
    g.sound('hit', b.hits % 4)
    e.phase = 'stunned'
    e.time = 0.84
    e.blink = 0.4
  }
}
export function encounter(g, dt) {
  const b = g.battle,
    p = g.s.feet
  const i = islands[g.s.at]
  b.shield = Math.max(0, b.shield - dt)
  b.pulse = Math.max(0, b.pulse - dt)
  if (b.resonance > 0) {
    b.resonance -= dt
    resonate(g)
  }
  b.enemies = b.enemies.filter((e) => e.hp > 0)
  if (!b.enemies.length) {
    if (b.wave === (b.boss ? 3 : 2)) {
      g.battle = null
      g.sound('join')
      if (b.boss) {
        g.s.won = true
        g.commit()
        finale(g)
      } else recruit(g, 1)
      return
    }
    b.rest -= dt
    if (b.rest <= 0) {
      spawn(g)
      b.rest = 1.4
    }
  }
  for (const e of b.enemies) {
    e.time -= dt
    e.blink = Math.max(0, e.blink - dt)
    if (e.phase === 'circle') {
      const d = dist(e, p)
      e.yaw = angle(e, p)
      const a = e.yaw + (e.id % 2 ? 1 : -1) * clamp((12 - d) * 0.36, 0, 2.7)
      Object.assign(e, polar(e, a, dt * (e.leader ? 5 : 4.1)))
      if (e.time <= 0 && d < 13) {
        e.phase = 'aim'
        e.time = e.leader ? 1.36 : 1
        g.sound('aim')
      }
    } else if (e.phase === 'aim') {
      if (e.time > 0.28) e.yaw = angle(e, p)
      if (e.time <= 0) {
        e.phase = 'dive'
        e.time = 0.94
        g.sound('rush')
      }
    } else if (e.phase === 'dive') {
      Object.assign(e, polar(e, e.yaw, dt * (e.leader ? 17 : 15)))
      if (b.shield === 0 && g.dash <= 0 && dist(e, p) < (e.leader ? 2.42 : 1.52)) {
        b.hp--
        b.shield = 1.54
        g.effect('hurt', p, 3)
        g.sound('hurt')
        if (b.hp <= 0) {
          g.battle = null
          g.s.feet = { ...point(i.x, i.z + 10), yaw: Math.PI }
          g.say(
            b.boss ? 4 : 1,
            'I’ve got you. Watch for the red line. A pulse at the last moment turns the dive into a song.',
            [['Try again.', () => begin(g)], ['Take a breath.']],
          )
          return
        }
      }
      if (e.time <= 0 || dist(e, i) > i.r * 0.94) {
        e.phase = 'stunned'
        e.time = 1.45
      }
    } else if (e.time <= 0) {
      e.phase = 'circle'
      e.time = 1.28 + (e.id % 3) * 0.45
    }
    if (dist(e, i) > 12.6) {
      Object.assign(e, polar(i, angle(i, e), 12.6))
      if (e.phase === 'dive') {
        e.phase = 'stunned'
        e.time = 1.4
      }
    }
  }
  if (dist(p, i) > 11.7) Object.assign(p, polar(i, angle(i, p), 11.7))
  resolve(p, g.zone)
}
export const species = [
  'Lantern sprat',
  'Sea bream',
  'Bluefin',
  'Glass eel',
  'Moon koi',
  'Sunscale',
  'Crownfin',
  'Ribbon ray',
]
export function cast(g) {
  const t = g.s.time
  const id = g.s.at
  g.s.feet.yaw = g.deck ? Math.PI / 2 : angle(g.current, g.s.feet)
  g.fishing = {
    age: 0,
    delay: 1.25 + Math.abs(Math.sin(t * 3)) * 0.94,
    target: id === 5 && !g.s.book[2] ? 2 : ((id + 1) * 3 + g.s.catchCount * 5 + Number(g.s.ebb)) % 8,
  }
  g.sound('cast')
}
export function reel(g) {
  const f = g.fishing
  if (!f) return
  g.fishing = null
  if (Math.abs(f.age - f.delay - 0.57) > 0.57) {
    g.message('Too soon · Wait for the splash')
    return
  }
  g.sound('join', 1)
  g.s.book[f.target] = true
  g.s.catchCount++
  g.gain('fish', 1)
  if (g.s.catchCount % 3 === 0) g.gain('pearl', 1)
  if (f.target === 2 && g.s.at === 5 && !g.s.letters[0])
    g.say(
      11,
      'A scrap of paper is tucked under a silver scale. The rest of the note is in the chest on Bluefin Key.',
      [
        [
          'Let it swim away.',
          () => {
            g.s.bag.fish--
            g.gain('pearl')
            g.commit()
          },
        ],
        ['Keep the catch.'],
      ],
    )
  else g.message(species[f.target] + ' caught!')
  g.effect('spark', g.s.feet, 2)
  g.commit()
}
