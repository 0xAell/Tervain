// One graph for pins, the paper chart and the runner's compass. Edge
// weights are a guide to the journey, never a change to a ship's timetable.
import { nextDeparture, fmtTime } from './routes.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const nearest = (list, p) => list.reduce((a, b) => (!a || distance(b, p) < distance(a, p) ? b : a), null)
const title = { sea: 'Ship', sky: 'Barge', road: 'Post road' }

export function connect(world) {
  const exits = Object.fromEntries(world.towns.map((t) => [t.id, []]))
  const landings = []
  for (const realm of world.realms)
    for (const road of realm.roads) {
      for (const back of [false, true]) {
        const from = back ? road.to : road.from
        const to = back ? road.from : road.to
        exits[from].push({ kind: 'road', from, to, road, time: Math.ceil((road.pts.length * 12) / 10) })
      }
    }
  for (const r of world.routes)
    for (const back of [false, true]) {
      const from = back ? r.to : r.from
      const to = back ? r.from : r.to
      const berth = back ? r.berthB : r.berthA
      const gang = nearest(
        world.plans[from].surfaces.filter((s) => s.kind === 'gangway'),
        berth,
      )
      // Wait on the quay side of the gangway. A runner must be able to step
      // off the vessel without immediately walking back onto the same deck.
      const gap = distance(gang, berth)
      const x = gang.x + (1.95 * (gang.x - berth.x)) / gap
      const z = gang.z + (1.95 * (gang.z - berth.z)) / gap
      const landing = {
        kind: r.kind,
        from,
        to,
        x,
        z,
        y: world.groundAt(x, z, gang.y),
        id: r.id + ':' + from,
        route: r,
        gangway: gang,
        time: r.legs[back ? 1 : 0].T + r.dwell + 35,
      }
      exits[from].push(landing)
      landings.push(landing)
    }
  return { exits, landings, cache: new Map() }
}

export function routeBetween(W, from, to, flags) {
  if (!from || !to || from === to) return []
  const graph = W.network
  const key = from + ':' + to + ':' + (flags.moot_open ? 1 : 0)
  if (graph.cache.has(key)) return graph.cache.get(key)
  const open = [{ town: from, time: 0, legs: [] }]
  const seen = new Set()
  while (open.length) {
    open.sort((a, b) => a.time - b.time)
    const node = open.shift()
    if (node.town === to) {
      graph.cache.set(key, node.legs)
      return node.legs
    }
    if (seen.has(node.town)) continue
    seen.add(node.town)
    for (const leg of graph.exits[node.town]) {
      if (seen.has(leg.to) || (leg.route?.requires && !flags[leg.route.requires])) continue
      open.push({ town: leg.to, time: node.time + leg.time, legs: [...node.legs, leg] })
    }
  }
  graph.cache.set(key, null)
  return null
}

function closestTown(W, p) {
  const { town, realm } = W.locate(p.x, p.z)
  return town || nearest(realm ? W.towns.filter((t) => t.realm === realm.id) : W.towns, p)
}

export function dockFor(W, id, town) {
  return W.network.landings.find((l) => l.route.id === id && l.from === town)
}

export function guide(g, target) {
  const W = g.world,
    ob = g.s.onboard
  const goal = target && closestTown(W, target)
  let start = closestTown(W, g.p)
  let heading = '',
    point = target,
    riding = null
  if (ob) {
    const v = W.vessel(ob.route, g.s.t, {}, ob.ship)
    const to = v.leg === 0 ? v.route.B : v.route.A
    const exit = v.at && dockFor(W, ob.route, v.at)
    const back = exit && goal && routeBetween(W, v.at, goal.id, g.s.flags)?.[0]
    // If this ship is your first leg, stay on board during its departure.
    const ashore = exit && (!goal || back?.route !== v.route)
    start = ashore ? W.townById[v.at] : to
    riding = v
    point = ashore ? exit : null
    heading = ashore ? 'E · Step ashore at ' + start.name : 'T · Rest until ' + to.name
  }
  if (!goal) return { legs: [], heading, point, riding }
  // Wild places can be nearly equidistant from two posts. If the cart
  // would barely shorten this walk, stay on the path to the actual goal.
  if (
    !ob &&
    start.id !== goal.id &&
    start.realm === goal.realm &&
    !W.locate(target.x, target.z).town &&
    distance(g.p, target) <= distance(goal, target) * 1.18 + 120
  )
    return { legs: [], heading, point, riding }
  const legs = routeBetween(W, start.id, goal.id, g.s.flags)
  if (legs === null)
    return {
      legs: [],
      heading: 'Concord · Bring six seals to Iselde',
      point: g.npcPos('iselde_varr'),
      locked: true,
    }
  const first = legs[0]
  if (!ob && first && distance(g.p, target) > 300) {
    const name = W.townById[first.to].name
    if (first.kind === 'road') {
      const town = W.locate(g.p.x, g.p.z).town
      heading = town ? 'R · Post cart to ' + name : 'Road to ' + name
      // Within the last leg, preserve the exact location of roadside sites.
      if (legs.length > 1 && !target.from) point = W.posts[first.to]
    } else {
      point = first
      const next = nextDeparture(first.route, first.from, g.s.t)
      const ship = first.route.ships[next.ship].name
      const from = W.townById[first.from].name
      heading =
        distance(first, g.p) < 16
          ? ship +
            ' to ' +
            name +
            ' · ' +
            (next.docked ? 'leaves in ' : 'arrives in ') +
            fmtTime(next.docked ? next.in : next.arrivesIn)
          : from + ' · ' + title[first.kind] + ' to ' + name
    }
  }
  return { legs, point, heading, riding }
}

export function legText(W, leg) {
  return title[leg.kind] + ' to ' + W.townById[leg.to].name
}

export function currentGuide(g) {
  const q = g.tracked()
  return guide(g, g.s.waypoint || (q && g.target(q.id)))
}
