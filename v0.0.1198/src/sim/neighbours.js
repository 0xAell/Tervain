import { mandate } from './letters.js'
import { HOUSES, GOODS } from '../data/houses.js'
import { rng, stringSeed } from './noise.js'

// Enough names for the largest city. Keep names independent of visitation
// order and the positions of the patrols independent of render intervals.
const given =
  'Asta Toben Iver Ossa Pella Fenn Janne Beck Hilla Leona Hedd Nemi Avel Miro Vesna Tallis Rian Tova Grell Adra Cale Pym Vito Linn Jorn'.split(
    ' ',
  )
const house =
  'Reed Windlass Pike Knotter Runn Belter Combe Linnet Durn Trivet Anders Dane Voss Spindle Kelder West Elk Bram Orrel Meer Till Cross Thern Fell Law'.split(
    ' ',
  )
const dayJobs = [
  [
    'Letter carrier',
    'I know each gate on the road by how it swings. This one sticks in wet weather.',
    'market',
  ],
  ['Tally clerk', 'If I forget a name, I remember what they bought.', 'post'],
  ['Bell keeper', 'The bell carries further at dawn. We only need to ring it once.', 'landmark'],
  ['Water carrier', 'Mind the yoke. The weight shifts when you stop.', 'well'],
  ['Joiner', 'Looking for a place to sit? I made half the stools in town.', 'yard'],
  ['Street cook', 'I have a pot on for the next crew. They expect me back.', 'market'],
  ['Runner', 'I can take a letter as far as the post. They know the rest of the road.', 'post'],
]
const nightJobs = [
  ['Lamplighter', 'I count the flames on the way out and the shadows on the way home.', 'gate'],
  ['Night watch', 'Easy now. The town sleeps. Some of us work better this way.', 'landmark'],
  ['Oil tender', 'The wicks will last till dawn if the wind holds.', 'post'],
]
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// The stamped streets include a ring and radial lines. Reject any chord
// that cuts a real corner, then cache shortest paths over the remaining
// lanes. An isolated point behind a wall is never used as a destination.
function streets(W, t) {
  const plan = W.plans[t.id]
  const points = []
  const clear = (x, z, r) => {
    const p = W.resolve(x, z, r)
    return Math.abs(p.x - x) + Math.abs(p.z - z) < 0.001
  }
  const add = (x, z) => {
    const p = { x, z, id: points.length }
    if (!clear(x, z, 0.49) || W.groundAt(x, z) < 0.25 || points.some((q) => dist(p, q) < 1.15)) return
    points.push(p)
  }
  for (const [x, z] of plan.nodes) add(x, z)
  for (const r of [5, 10, 15])
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      add(t.x + r * Math.sin(a), t.z + r * Math.cos(a))
    }
  const n = points.length,
    cost = new Float64Array(n * n).fill(Infinity),
    next = new Int16Array(n * n).fill(-1)
  for (let i = 0; i < n; i++) {
    cost[i * n + i] = 0
    const a = points[i]
    for (let j = 0; j < i; j++) {
      const b = points[j],
        d = dist(a, b)
      if (d > 23) continue
      let open = true
      const count = Math.ceil(d / 0.52)
      for (let k = 1; k < count; k++) {
        const x = a.x + ((b.x - a.x) * k) / count,
          z = a.z + ((b.z - a.z) * k) / count
        if (!clear(x, z, 0.46) || (k % 8 === 0 && W.groundAt(x, z) < 0.25)) {
          open = false
          break
        }
      }
      if (!open) continue
      cost[i * n + j] = cost[j * n + i] = d
      next[i * n + j] = j
      next[j * n + i] = i
    }
  }
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const left = cost[i * n + k]
      if (left === Infinity) continue
      for (let j = 0; j < n; j++) {
        const through = left + cost[k * n + j]
        if (through < cost[i * n + j]) {
          cost[i * n + j] = through
          next[i * n + j] = next[i * n + k]
        }
      }
    }
  // Keep the busy routes in the heart of town. Runners at the gate have
  // a home to return to instead of disappearing at the end of a street.
  const centre = points.reduce((a, b) => (dist(a, t) < dist(b, t) ? a : b))
  const lanes = points.filter((a) => cost[centre.id * n + a.id] < 102)
  const nearby = (at, count) => [...lanes].sort((a, b) => dist(a, at) - dist(b, at)).slice(0, count)
  const path = (a, b) => {
    const route = []
    while (a !== b) {
      a = points[next[a.id * n + b.id]]
      if (!a || route.length >= n) throw Error('Disconnected path at ' + t.name)
      route.push(a)
    }
    return route
  }
  // Never park two workers on one street node. Claim a clear spot by
  // the lane (reused across shifts only by the same person). A brief
  // walk off the path keeps through traffic away from waiting workers.
  const waiting = [
    ...W.npcs.filter((a) => a.town === t.id && Number.isFinite(a.x)),
    W.posts[t.id],
    ...W.stations.filter((a) => a.town === t.id),
  ]
  function stand(candidates, rng) {
    const turn = rng() * Math.PI * 2
    for (const node of candidates)
      for (let i = 0; i < 64; i++) {
        const radius = 1.14 + Math.floor(i / 16) * 0.78,
          a = turn + i * 2.399963
        const p = { x: node.x + radius * Math.sin(a), z: node.z + radius * Math.cos(a), id: n + waiting.length }
        if (
          waiting.some((q) => dist(p, q) < 1.26) ||
          lanes.some((q) => dist(p, q) < 0.85) ||
          W.groundAt(p.x, p.z) < 0.3
        )
          continue
        let open = true
        for (let j = 1; j <= 8; j++) {
          if (!clear(node.x + ((p.x - node.x) * j) / 8, node.z + ((p.z - node.z) * j) / 8, 0.52)) {
            open = false
            break
          }
        }
        if (!open) continue
        waiting.push(p)
        return { node, p }
      }
    throw Error('No space to stand in ' + t.name)
  }
  return { lanes, nearby, path, stand }
}

function workday(W, local, index, person, roads) {
  const name = given[(index * 7 + local * 3) % given.length] + ' ' + house[(index * 3 + local) % house.length]
  const night = person.night,
    jobs = night ? nightJobs : dayJobs
  const [title, greeting, anchor] = jobs[((night ? index / 5 : index) + local) % jobs.length]
  const random = rng(stringSeed('round:' + person.id))
  const t = W.townById[person.town],
    plan = W.plans[t.id]
  const closest = (key, count = 12) =>
    roads.nearby(key === 'post' ? W.posts[t.id] : plan.anchors[key] || t, count)
  const choose = (list) => {
    const skip = Math.floor(random() * list.length)
    return roads.stand([...list.slice(skip), ...list.slice(0, skip)], random)
  }
  const edge = [...roads.lanes]
    .sort((a, b) => dist(b, t) - dist(a, t))
    .slice(0, Math.max(6, Math.ceil(roads.lanes.length * 0.44)))
  const home = choose(edge),
    work = choose(closest(anchor))
  let last = home.p
  const dest = [
    work,
    choose(closest('market', 19)),
    choose(roads.lanes),
    choose(closest('post', 16)),
    work,
    home,
  ]
  const speed = 1.13 + 0.39 * random()
  const begin = (night ? 1020 : 308) + Math.floor(random() * 82)
  const length = night ? 814 : 841
  const legs = []
  const leg = (to, units, job, walking) => {
    legs.push({ from: last, to, units, job, walking })
    last = to
  }
  let stop = home
  for (const [i, to] of dest.entries()) {
    const job = i === 1 ? 'market' : i === 2 ? 'street' : i === 3 ? 'post' : i === 5 ? 'home' : anchor
    leg(stop.node, dist(last, stop.node), job, true)
    for (const step of roads.path(last, to.node)) leg(step, dist(last, step), job, true)
    leg(to.p, dist(last, to.p), job, true)
    stop = to
    if (to !== home) leg(to.p, 0.5 + random(), job, false)
  }
  const sum = (walking) => legs.filter((l) => l.walking === walking).reduce((a, b) => a + b.units, 0)
  const walk = Math.max(speed, sum(true) / (length * 0.87))
  const pause = (length - sum(true) / walk) / sum(false)
  let cursor = 0
  for (const l of legs) {
    l.speed = l.walking ? walk : 0
    l.start = cursor
    cursor += l.walking ? l.units / walk : l.units * pause
    l.end = Math.min(cursor, length)
    l.yaw = l.walking
      ? Math.atan2(l.to.x - l.from.x, l.to.z - l.from.z)
      : Math.atan2(t.x - l.from.x, t.z - l.from.z)
  }
  return {
    id: person.id,
    town: t.id,
    realm: t.realm,
    look: person.look,
    name,
    night,
    begin,
    length,
    legs,
    title,
    greeting,
  }
}

export function townRounds(W, t, rounds) {
  const i = W.towns.indexOf(t)
  const roads = streets(W, t)
  W.residents.filter((r) => r.town === t.id).forEach((r, j) => rounds.set(r.id, workday(W, i, j, r, roads)))
}
export function planRounds(W) {
  const rounds = new Map()
  for (const t of W.towns) townRounds(W, t, rounds)
  return rounds
}

// Sample absolute game time so a night watch, a pause and a reload agree.
// Reuse the same object near the camera to avoid allocations every frame.
export function watchAt(round, hour, out = {}) {
  const time = (((hour * 60 - round.begin) % 1440) + 1440) % 1440
  if (time >= round.length) return null
  const l = round.legs.find((leg) => time < leg.end) || round.legs.at(-1)
  const t = (time - l.start) / (l.end - l.start)
  out.x = l.from.x + t * (l.to.x - l.from.x)
  out.z = l.from.z + t * (l.to.z - l.from.z)
  out.yaw = l.yaw
  out.job = l.job
  out.speed = l.speed
  return out
}

export function residentTopics(game, q) {
  const post = game.post,
    town = q.town,
    h = HOUSES[town]
  const where = post.s.helped[town] ? h.after : h.ask
  const lines = [
    {
      prompt: 'Whose post is this?',
      answer: h.name + ' keeps this post. Last word from the house was “' + where + '”',
    },
  ]
  if (town === 'millrest' || town === 'rillford') {
    const work = post.mill()
    lines.push({
      prompt: 'Is the wheel turning?',
      answer:
        (work.running ? 'The mill is running. ' : 'Quiet just now. ') +
        work.rule +
        ' ' +
        work.report +
        ' Half an hour pays ' +
        work.pay +
        ' coins.',
    })
  }
  lines.push({
    prompt: 'What should I carry?',
    answer:
      'Here we send out ' +
      GOODS[h.supply].name.toLowerCase() +
      '. ' +
      post.stock(town) +
      ' bundles left, ' +
      post.price(town, h.supply) +
      ' coins each. For ' +
      GOODS[h.demand].name.toLowerCase() +
      ' the house pays ' +
      post.price(town, h.demand) +
      ' coins.',
  })
  const act = mandate(game, game.world.townById[town].realm)
  if (act) {
    lines.push({
      prompt: 'Did word of the ruling reach you?',
      answer: act.sent
        ? act.house.name + ' wrote, “' + act.reply + '” ' + act.reward
        : 'We heard a rumour. Take the letter to ' +
          act.house.name +
          ' in ' +
          game.world.townById[act.town].name + ', or flag down a bellhart on our roads.',
    })
  }
  const line = game.world.watchByRealm[game.world.townById[town].realm]
  if (line) {
    const lit = line.lamps.filter((l) => game.s.flags[l.id]).length
    lines.push({
      prompt: 'What are the lights for?',
      answer: lit === 3 ? line.reply : line.need + ' Ask at the post in ' + game.world.townById[line.home].name + '.',
    })
  }
  return lines
}
