import {
  TAU,
  point,
  dist,
  angle,
  clamp,
  polar,
  mix,
  turn,
  islands,
  site,
  home,
  plans,
  people,
  names,
  notes,
  where,
  patterns,
  shoals,
  race,
  terrain,
  low,
} from './world.js'
import { region, resolve, path, landing, berth, afloat, sea } from './navigation.js'
import { converse, recruit, findLetter, finale } from './story.js'
import { trade } from './trade.js'
import { begin, pulse, encounter, cast, reel } from './encounters.js'

export const saveKey = 'tervain.wandering-isle.v1'
const flags = (n) => Array(n).fill(false)
export function fresh() {
  return {
    version: 1,
    boat: { x: 0, z: 0, yaw: Math.PI },
    feet: { x: 0, z: 4.25, yaw: Math.PI },
    at: sea,
    ebb: false,
    time: 0,
    built: flags(4),
    jobs: [0, 0, 0, 0],
    met: flags(5),
    joined: flags(5),
    letters: flags(3),
    seen: flags(8),
    book: flags(8),
    bag: { wood: 0, glass: 0, pearl: 0, fruit: 0, fish: 0 },
    harvest: {},
    tongue: false,
    seeds: 0,
    planted: false,
    target: null,
    piloted: false,
    ending: '',
    won: false,
    catchCount: 0,
    best: 0,
    pets: 0,
    distance: 0,
    listen: {},
    streak: {},
    gift: false,
  }
}
export function readSave(text) {
  try {
    const o = JSON.parse(text),
      base = fresh()
    if (o.version !== base.version || !Number.isInteger(o.at) || o.at < sea || o.at >= islands.length) return
    for (const [k, v] of Object.entries(base)) {
      if (k === 'at' || k === 'target') continue
      if (k === 'jobs') {
        if (!Array.isArray(o.jobs) || o.jobs.length !== 4 || o.jobs.some((j) => ![0, 1, 2].includes(j)))
          return
        continue
      }
      if (typeof v !== typeof o[k]) return
      if (
        Array.isArray(v) &&
        (!Array.isArray(o[k]) || o[k].length !== v.length || o[k].some((b) => typeof b !== 'boolean'))
      )
        return
      if (typeof v === 'number' && (!Number.isFinite(o[k]) || o[k] < 0)) return
      if (v && typeof v === 'object' && !o[k]) return
    }
    for (const p of [o.boat, o.feet]) if (![p.x, p.z, p.yaw].every(Number.isFinite)) return
    for (const k of Object.keys(base.bag)) if (!Number.isSafeInteger(o.bag[k]) || o.bag[k] < 0) return
    if (o.target !== null && (!Number.isInteger(o.target) || !islands[o.target])) return
    if (!['', 'way', 'home', 'chorus'].includes(o.ending)) return
    if (o.seeds > 3 || !Number.isInteger(o.seeds)) return
    for (const [id, j] of Object.entries(o.streak))
      if (!Array.isArray(patterns[id]) || !Number.isInteger(j) || j < 0 || j >= patterns[id].length) return
    return o
  } catch {
    return
  }
}
export const price = (p) =>
  Object.entries(p.needs)
    .map(([k, n]) => n + ' ' + where[k].toLowerCase())
    .join(' · ')
export class Voyage {
  constructor(s = fresh(), send = () => {}) {
    this.s = s
    // Restore routing without sending a save through a partly constructed game.
    this.send = () => {}
    this.tide = Number(s.ebb)
    this.water = low * this.tide
    this.speed = 0
    this.route = []
    this.actions = null
    this.refresh()
    this.dash = 0
    this.ready = 0
    this.rest = 0
    this.stride = 0
    this.lock = 0
    this.beat = 0
    this.autosaved = s.time
    resolve(this.actor, this.zone)
    this.openSea = region(sea, [])
    this.helm = []
    if (s.target !== null) {
      if (this.ship) this.sailTo(s.target)
      else if (this.deck && s.piloted) this.delegate()
    }
    this.send = send
  }
  get ship() {
    return this.s.at === sea
  }
  get deck() {
    return this.s.at === -1
  }
  get actor() {
    return this.ship ? this.s.boat : this.s.feet
  }
  get current() {
    return site(this.s.at)
  }
  get reach() {
    return this.deck ? 1.84 : 2.42
  }
  get port() {
    return islands.find((i) => dist(this.s.boat, i) < afloat(i) + 7)
  }
  get speedup() {
    return this.s.built[0] ? 1.35 : 1
  }
  refresh() {
    this.zone = region(this.s.at, this.s.built)
    if (!this.ship)
      for (const o of this.current.objects)
        if (this.active(o)) {
          const r = {
            npc: 0.95,
            merchant: 1.08,
            bench: 0.95,
            repair: 0.93,
            final: 0.96,
            fight: 0.96,
            garden: 1.62,
            // The garden already has a solid footprint through its building plan.
            helm: 0.81,
            note: 0.97,
          }[o.kind]
          if (r) this.zone.blocks.push({ ...o, r })
        }
  }
  commit() {
    this.send({ type: 'save' })
    this.autosaved = this.s.time
  }
  sound(name, n = 0) {
    this.send({ type: 'sound', name, n })
  }
  effect(name, p, r = 1) {
    this.send({ type: 'effect', name, p: point(p.x, p.z), r, at: this.s.at })
  }
  message(text) {
    this.send({ type: 'message', text })
  }
  say(who, text, options = [], title = '') {
    this.stop()
    this.speed = 0
    this.dialog = { who, text, title, options: options.length ? options : [['Continue.']] }
    this.sound('talk', who)
  }
  select(n) {
    const option = this.dialog?.options[n]
    if (!option) return
    this.dialog = null
    this.sound('click')
    option[1]?.()
  }
  stop() {
    this.route = []
    this.actions = null
  }
  gain(k, n = 1) {
    this.s.bag[k] += n
    this.send({ type: 'gain', key: k, n })
  }
  change(at, p) {
    this.stop()
    this.s.at = at
    this.dash = this.ready = this.speed = 0
    this.lock = 0.68
    this.fishing = this.sequence = null
    if (p) this.s.feet = { ...p, yaw: Math.PI }
    this.refresh()
    resolve(this.actor, this.zone)
    this.sound('land')
    this.send({ type: 'move', at })
    this.commit()
  }
  board() {
    if (this.battle || this.dialog || this.ship || this.event) return
    const course = this.s.piloted ? this.s.target : null
    this.s.piloted = false
    this.helm = []
    this.change(sea)
    if (course !== null) this.sailTo(course)
  }
  delegate() {
    const s = this.s,
      i = islands[s.target]
    if (!i || !s.joined[1]) return
    this.helm = path(s.boat, berth(s.boat, i), this.openSea)
    s.piloted = this.helm.length > 0
    this.commit()
  }
  crewTick(dt) {
    const s = this.s,
      b = s.boat,
      to = this.helm[0]
    if (!to) return
    const bearing = angle(b, to),
      d = Math.min(dist(b, to), dt * 14 * this.speedup)
    b.yaw += turn(b.yaw, bearing) * (1 - Math.exp(-dt * 4.6))
    Object.assign(b, polar(b, bearing, d))
    resolve(b, this.openSea)
    s.distance += d
    if (dist(b, to) < 0.15) this.helm.shift()
    if (!this.helm.length) {
      this.message('Nilo · Moored at ' + islands[s.target].name)
      this.sound('chime')
      s.piloted = false
      this.commit()
    }
  }
  walk() {
    if (this.battle || this.dialog || this.event) return
    if (this.ship) {
      const onward = this.actions?.land
      this.change(-1, point(0.2, 3.9))
      if (onward !== undefined && this.s.joined[1]) this.delegate()
    } else this.board()
  }
  land(i = this.port) {
    if (!this.ship || this.event || !i || i !== this.port) return
    const p = landing(this.actor, i)
    this.s.seen[i.id] = true
    this.s.target = null
    this.change(i.id, p)
    this.s.feet.yaw = angle(p, i)
    this.commit()
  }
  sailTo(n) {
    if (this.battle || this.event || this.dialog || !islands[n]) return
    if (!this.ship) this.board()
    this.s.target = n
    this.order(berth(this.actor, islands[n]), { land: n })
    this.commit()
  }
  order(p, actions = null) {
    if (this.dialog || this.fishing) return
    if (this.ship && actions?.land === undefined) this.s.target = null
    this.route = path(this.actor, p, this.zone)
    this.actions = actions
    if (this.route.length) this.effect('target', this.route.at(-1), this.ship ? 2 : 0.9)
  }
  follow() {
    const q = this.goal()
    if (q.action === 'music') {
      this.message('Select the chimes in the order shown')
      return
    }
    if (this.ship && q.island !== undefined) this.sailTo(q.island)
    else if (q.p) this.order(q.p, q.obj ? { obj: q.obj } : null)
    else if (q.action === 'tide') this.ring()
    else if (q.action === 'board') this.board()
  }
  active(o) {
    const s = this.s,
      i = o.site
    if (o.station !== undefined && !s.built[o.station]) return false
    if (o.tide && (!s.ebb || this.tide < 0.7)) return false
    if (s.harvest[o.id] > s.time) return false
    switch (o.kind) {
      case 'npc':
        return i === -1 ? s.joined[o.who] : !s.joined[o.who]
      case 'shell':
        return !s.tongue && !s.joined[0]
      case 'seed':
        return !s.planted
      case 'cat':
        return i < 0 ? s.joined[0] : !s.joined[0]
      default:
        return true
    }
  }
  get reachPulse() {
    return this.s.built[2] ? 8 : 5.9
  }
  get strike() {
    const b = this.battle
    return (
      !!b &&
      !b.pulse &&
      b.enemies.some(
        (e) =>
          e.hp > 0 &&
          (!e.leader || b.enemies.length === 1) &&
          ((e.phase === 'aim' && e.time < 0.23) || e.phase === 'dive') &&
          dist(e, this.actor) < this.reachPulse + (e.phase === 'dive' ? 2 : 0) + (e.leader ? 1.2 : 0),
      )
    )
  }
  get nearby() {
    if (this.ship || this.battle) return null
    let best = null,
      d = this.reach
    for (const o of this.current.objects)
      if (this.active(o)) {
        const m = dist(this.actor, o)
        if (m < d) {
          best = o
          d = m
        }
      }
    return best
  }
  label(o) {
    if (o.station === 0) return 'Plot a course'
    if (o.station === 2) return 'Light the beacon'
    if (o.station === 3) return this.s.gift ? 'Stew packed' : 'Cook sunpear stew'
    if (o.kind === 'merchant') return 'Trade with ' + people[o.who].name
    if (o.kind === 'npc') return 'Speak to ' + people[o.who].name
    if (o.kind === 'note') return 'Play ' + notes[o.note]
    if (
      (o.kind === 'fight' && this.s.joined[1]) ||
      (o.kind === 'final' && this.s.ending) ||
      (o.kind === 'repair' && this.s.joined[0])
    )
      return 'Ring the bell'
    if (o.kind === 'garden' && this.s.planted) return 'Tend the orchard'
    return names[o.kind] || o.kind
  }
  ring() {
    if (this.battle) return pulse(this)
    if (this.rest > 0 || this.dialog || this.fishing) return
    this.s.ebb = !this.s.ebb
    this.rest = 1.78
    this.effect('tide', this.actor, 48)
    this.sound('bell', +this.s.ebb)
    this.message(this.s.ebb ? 'Low tide · Reefs uncovered' : 'High tide · Channels filled')
    if (this.s.at === 2 && this.s.planted && !this.s.ebb && !this.s.joined[2]) recruit(this, 2)
    this.commit()
  }
  burst() {
    if (this.ready > 0 || this.fishing || this.dialog) return
    this.dash = this.ship ? 0.76 : 0.23
    this.ready = this.ship ? 3.8 / this.speedup : 1.03
    this.sound('rush')
    this.effect('dash', this.actor, this.ship ? 8 : 1.6)
  }
  build(j) {
    const b = plans[j],
      s = this.s
    if (
      this.battle ||
      !b ||
      s.built[j] ||
      !s.joined[0] ||
      Object.entries(b.needs).some(([k, n]) => s.bag[k] < n)
    )
      return false
    for (const [k, n] of Object.entries(b.needs)) s.bag[k] -= n
    s.built[j] = true
    this.refresh()
    resolve(this.actor, this.zone)
    this.sound('build')
    this.send({ type: 'built', n: j })
    this.message(b.name + ' built on Mallow')
    this.commit()
    return true
  }
  gather(o) {
    const s = this.s
    if (o.kind === 'cache') {
      this.gain('wood', 3)
      this.gain('glass', 2)
      this.gain('pearl')
      this.message('A chest full of salvage')
    } else this.gain(o.kind, o.kind === 'pearl' || o.site === undefined ? 1 : 2)
    s.harvest[o.id] = s.time + (o.kind === 'cache' ? 300 : 95)
    this.effect('spark', o, 1.85)
    this.sound('find', s.bag.wood % 4)
    this.commit()
  }
  interact(o = this.nearby) {
    if (this.dialog || this.battle || this.lock > 0.15) return
    if (this.fishing) return reel(this)
    if (this.ship) {
      if (this.port) this.land()
      else if (!this.event) this.walk()
      return
    }
    if (!o || o.site !== this.s.at || !this.active(o) || dist(o, this.actor) > this.reach + 0.05) return
    this.stop()
    this.speed = 0
    const s = this.s,
      id = s.at
    this.actor.yaw = angle(this.actor, o)
    if ((o.kind in where && o.kind !== 'fish') || o.kind === 'cache') {
      this.gather(o)
      return
    }
    if (o.kind === 'merchant') {
      trade(this, o)
      return
    }
    if (o.kind === 'npc') {
      converse(this, o.who)
      return
    }
    if (o.kind === 'helm') {
      this.board()
      return
    }
    if (o.station === 2) {
      this.effect('tide', o, 18)
      this.sound('bell')
      const nearest = shoals
        .filter((p) => !(s.harvest[p.id] > s.time) && islands.every((i) => dist(p, i) > afloat(i)))
        .sort((a, b) => dist(a, s.boat) - dist(b, s.boat))[0]
      if (!nearest) {
        this.message('The sea is clear')
        return
      }
      this.board()
      this.order(nearest)
      this.message('Beacon · Following ' + where[nearest.kind].toLowerCase())
      return
    }
    if (o.station === 3) {
      if (s.gift) this.message('Stew packed · One extra heart in your next fight')
      else if (!s.bag.fish || !s.bag.fruit) this.message('Stew needs a fish and a sunpear')
      else {
        s.bag.fish--
        s.bag.fruit--
        s.gift = true
        this.sound('build')
        this.message('Sunpear stew · One extra heart in your next fight')
        this.commit()
      }
      return
    }
    if (o.kind === 'bench' || o.station === 0) {
      this.send({ type: 'panel', page: o.station === 0 ? 'map' : 'build' })
      return
    }
    if (o.kind === 'cat') {
      this.sound('cat')
      s.pets++
      this.effect('spark', o, 1)
      if (s.pets === 1)
        this.say(
          10,
          'Pip presses a damp paw against your coat. The other paw is holding a pearl. He seems happy to trade it for a scratch.',
          [
            [
              'Scratch behind his ears.',
              () => {
                this.gain('pearl')
                this.commit()
              },
            ],
          ],
        )
      else this.message('Pip purrs and leans into your hand.')
    } else if (o.kind === 'fish') cast(this)
    else if (o.kind === 'nest' || (o.kind === 'garden' && s.joined[2])) {
      this.gain('fruit', 3)
      s.harvest[o.id] = s.time + 62
      this.sound('find')
    } else if (o.kind === 'record') {
      if (s.letters[0]) this.message('You’ve kept the letter.')
      else if (s.book[2]) findLetter(this, 0)
      else
        this.say(4, '“Fish by the blue flag here. The fattest bluefin has my letter, if you can catch it.”')
    } else if (o.kind === 'racing') {
      this.say(
        5,
        'Nine gold hoops, one circuit. Sail through them before the wind turns. Surge across the long stretches. The letter is yours if you finish in time.',
        [['Start the race.', () => this.startRace()], ['Later.']],
      )
    } else if (o.kind === 'listen' || o.kind === 'note') {
      if (id === 3 && !s.met[3]) return converse(this, 3)
      if (o.kind === 'listen') this.playPattern()
      else this.note(o.note)
    } else if (o.kind === 'shell') {
      s.tongue = true
      s.met[0] = true
      this.sound('find')
      this.message('Bronze tongue · Take it to the village bell')
    } else if (o.kind === 'repair') {
      if (s.joined[0]) this.ring()
      else if (s.tongue) recruit(this, 0)
      else converse(this, 0)
    } else if (!s.met[id] && !s.joined[id]) return converse(this, id)
    else if (o.kind === 'fight' || o.kind === 'final') {
      if (s.joined[id]) this.ring()
      else if (id === 4 && s.won) finale(this)
      else begin(this)
    } else if (o.kind === 'seed') {
      s.harvest[o.id] = Number.MAX_SAFE_INTEGER
      s.seeds++
      this.message('Orchard cutting · ' + s.seeds + ' / 3')
      this.sound('find', s.seeds)
    } else if (o.kind === 'garden') {
      if (s.seeds === 3) {
        s.planted = true
        this.sound('build')
        if (!s.ebb) recruit(this, 2)
        else this.message('Ring for high tide to water the roots')
      } else this.message('Find three cuttings at low tide')
    }
    this.commit()
  }
  playPattern() {
    const id = this.s.at
    this.s.listen[id] = true
    this.s.streak[id] = 0
    this.sequence = { idx: 0, left: 0.2 }
  }
  note(n) {
    const s = this.s,
      id = s.at,
      seq = patterns[id]
    if (this.sequence) return
    const j = s.streak[id] || 0
    this.sound('note', n)
    this.send({ type: 'note', n })
    if (!s.listen[id]) {
      this.message('Listen at the center disc first')
      return
    }
    if (seq[j] !== n) {
      s.streak[id] = 0
      this.sound('wrong')
      this.message('The pattern slipped · Try from the first note')
      return
    }
    s.streak[id] = j + 1
    if (j === seq.length - 1) {
      s.streak[id] = 0
      if (id === 3 && !s.joined[3]) recruit(this, 3)
      else if (id === 7 && !s.letters[2]) findLetter(this, 2)
      else this.message('The sky sings back')
    }
  }
  startRace() {
    this.board()
    this.stop()
    Object.assign(this.s.boat, { x: 102, z: 68, yaw: -2.87 })
    this.event = { idx: 0, left: 32 }
    this.send({ type: 'move', at: sea })
    this.sound('join')
  }
  updateEvent(dt) {
    const e = this.event
    e.left -= dt
    if (e.left <= 0) {
      this.event = null
      this.message('The wind turned · Try again at Kite Strait')
      return
    }
    if (dist(this.actor, race[e.idx]) < 7) {
      this.sound('note', e.idx % 3)
      this.effect('spark', race[e.idx], 6)
      if (++e.idx === race.length) {
        this.event = null
        this.s.best = Math.min(32 - e.left, this.s.best || Infinity)
        if (!this.s.letters[1]) findLetter(this, 1)
        else this.message('Circuit complete · ' + (32 - e.left).toFixed(1) + ' s')
        this.commit()
      }
    }
  }
  goal() {
    const s = this.s,
      id = s.at
    if (this.battle)
      return {
        title: this.battle.boss ? 'The undertow' : 'The stranded shoal',
        body: this.strike
          ? 'Pulse now!'
          : this.battle.enemies.some((e) => e.leader && this.battle.enemies.length > 1)
            ? 'Free the small rays first'
            : 'Pulse as they cross the ring',
      }
    if (this.event)
      return { title: 'Kite Strait', body: 'Pass through the gold hoops', p: race[this.event.idx] }
    if (this.fishing) return { title: 'A line in the water', body: 'Reel at the splash' }
    const next = !s.joined[0]
      ? 0
      : (s.target ??
        islands
          .slice(1, 4)
          .filter((i) => !s.joined[i.id])
          .sort((a, b) => dist(s.boat, a) - dist(s.boat, b))[0]?.id ??
        4)
    if (id === sea) {
      const n = s.target ?? (this.port && !s.joined[this.port.id] && s.joined[0] ? this.port.id : next)
      if (s.ending && s.target === null)
        return { title: 'Open waters', body: 'Explore the chart or tend your village' }
      const i = islands[n]
      return {
        title: i.name,
        body: this.port === i ? 'Go ashore' : !s.joined[0] ? 'Find Iva, the bellfounder' : i.byline,
        p: i,
        island: n,
      }
    }
    const title = this.current.name
    const jump = (body, kind, cond = () => true) => {
      const obj = this.current.objects
        .filter((o) => o.kind === kind && cond(o))
        .sort((a, b) => dist(this.actor, a) - dist(this.actor, b))[0]
      return { title, body, p: obj, obj }
    }
    const tide = (body) => ({ title, body, action: 'tide' })
    if (this.deck && s.piloted)
      return { title: 'Aboard Mallow', body: 'Nilo is sailing to ' + islands[s.target].name, action: 'board' }
    if (this.deck)
      return { title: 'Aboard Mallow', body: 'Visit your crew or take the helm', action: 'board' }
    if (id === 5 && !s.letters[0])
      return s.book[2] ? jump('Read Lark’s letter', 'record') : jump('Catch the bluefin', 'fish')
    if (id === 6 && !s.letters[1]) return jump('Ride the wind', 'racing')
    if (id < 5 && !s.met[id] && !s.joined[id]) return jump('Speak to ' + people[id].name, 'npc')
    if (id === 0 && !s.joined[0]) {
      if (s.tongue) return jump('Mend the village bell', 'repair')
      return s.ebb ? jump('Find the bronze tongue', 'shell') : tide('Ring to reveal the reef')
    }
    if (id === 1 && !s.joined[1]) return jump('Call the rays at the bell', 'fight')
    if (id === 2 && !s.joined[2]) {
      if (s.planted) return s.ebb ? tide('Bring back high tide') : jump('Tend the orchard', 'garden')
      if (s.seeds === 3) return jump('Plant at the old well', 'garden')
      return s.ebb
        ? jump('Gather cuttings · ' + s.seeds + '/3', 'seed', (o) => !s.harvest[o.id])
        : tide('Uncover the orchard reef')
    }
    if (id === 4 && !s.ending) return jump('Ring the great bell', 'final')
    if ((id === 3 && !s.joined[3]) || (id === 7 && !s.letters[2])) {
      if (!s.listen[id] || this.sequence) return jump('Listen at the center disc', 'listen')
      return { title, body: 'Play back the pattern', action: 'music' }
    }
    return { title, body: 'Explore or return to Mallow', action: 'board' }
  }
  tick(dt, x = 0, z = 0) {
    if (this.dialog) return
    const s = this.s,
      p = this.actor,
      ship = this.ship
    s.time += dt
    for (const k of ['rest', 'ready', 'dash', 'lock']) this[k] = Math.max(0, this[k] - dt)
    this.tide = mix(this.tide, Number(s.ebb), 1 - Math.exp(-dt * 2.5))
    this.water = low * this.tide
    if (this.deck && s.piloted) this.crewTick(dt)
    if (this.sequence) {
      const q = this.sequence,
        seq = patterns[s.at]
      q.left -= dt
      if (q.left < 0) {
        if (q.idx === seq.length) this.sequence = null
        else {
          const n = seq[q.idx++]
          q.left = 0.75
          this.sound('note', n)
          this.send({ type: 'note', n })
        }
      }
    }
    if (this.fishing) {
      const f = this.fishing
      f.age += dt
      if (f.age >= f.delay && !f.splash) {
        f.splash = true
        this.sound('splash')
      }
      if (f.age > f.delay + 1.14) {
        this.fishing = null
        this.message('It slipped away · Try again')
      }
      if (!x && !z) return
      this.fishing = null
    }
    if (this.lock > 0.38) return
    let input = Math.hypot(x, z)
    if (input > 0.03) {
      if (this.ship) s.target = null
      this.stop()
    }
    if (this.route.length) {
      const a = this.route[0]
      const d = dist(p, a)
      // The last step targets the edge of a solid prop. Allow just a little
      // slack there, otherwise a large garden can be out of reach at arrival.
      const lastStep = this.route.length === 1
      const slack = ship ? 1.1 : this.deck && lastStep ? 0.08 : 0.34
      const reached = this.actions?.obj && dist(p, this.actions.obj) < this.reach * 0.82
      if (d < slack || reached) {
        if ((lastStep || reached) && this.actions?.obj && this.lock > 0.15) return
        this.route.shift()
        if (!this.route.length || reached) {
          const act = this.actions
          this.stop()
          this.speed = 0
          this.dash = 0
          if (act?.obj) this.interact(act.obj)
          if (act?.land !== undefined && this.port?.id === act.land) this.land()
          return
        }
      }
      x = this.route[0].x - p.x
      z = this.route[0].z - p.z
      input = Math.hypot(x, z)
    }
    const water = !ship && !this.deck ? this.water - terrain(this.current, p.x, p.z) : -1
    const moving = input > 0.03
    const base = ship ? 15.4 * this.speedup : water > 0.42 ? 3.75 : water > 0 ? 5.3 : 6.85
    const top = this.dash > 0 ? (ship ? 33 : 20) : moving ? base * clamp(input, 0.35, 1) : 0
    this.speed = mix(this.speed, top, 1 - Math.exp(-dt * (this.dash > 0 ? 30 : ship ? 5.6 : 17)))
    const bearing = moving ? Math.atan2(x, z) : p.yaw
    p.yaw += turn(p.yaw, bearing) * (1 - Math.exp(-dt * (ship ? 7.3 : 19)))
    const dir = moving ? bearing : p.yaw
    const old = point(p.x, p.z)
    const travel = this.route.length ? Math.min(this.speed * dt, dist(p, this.route[0])) : this.speed * dt
    Object.assign(p, polar(p, dir, travel))
    resolve(p, this.zone)
    const moved = dist(old, p)
    if (this.route.length && moved < dt * 0.05) {
      this.stuck = (this.stuck || 0) + dt
      if (this.stuck > 0.36) this.stop()
    } else this.stuck = 0
    this.stride += moved
    if (ship || s.piloted) {
      for (const o of shoals)
        if (!(s.harvest[o.id] > s.time) && dist(s.boat, o) < (s.built[2] ? 15 : 8.5)) this.gather(o)
    }
    if (ship) {
      s.distance += moved
      if (this.event) this.updateEvent(dt)
    } else if (this.stride - this.beat > 0.39 + (water > 0 ? 0.41 : 0.75)) {
      this.beat = this.stride
      this.sound(water > 0 ? 'wade' : this.deck ? 'wood' : 'step')
      if (water > 0) this.effect('wade', p, 1.2)
    }
    if (this.battle) encounter(this, dt)
    if (s.time - this.autosaved > 7) this.commit()
  }
}
