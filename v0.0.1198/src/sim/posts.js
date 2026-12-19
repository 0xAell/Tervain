import { marketRule } from './letters.js'
import { RECEIPTS, measure, balanced } from '../data/measures.js'
// The post road is laid out *on* the same paths as the terrain. No artist
// coordinates, timer callbacks or second clock are involved in the simulation.
import { HOUSES, CREW, GOODS, VERSES } from '../data/houses.js'
import { hash, stringSeed } from './noise.js'

export const METRES = 164
const siteNames = {
  camp: 'Travellers’ fire',
  song: 'Singing stone',
  cairn: 'Toll cairn',
  cache: 'Roadside stores',
  well: 'Wayside spring',
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const menu = ['camp', 'song', 'cairn', 'cache', 'well']
const passable = (W, x, z) => {
  const p = W.resolve(x, z, 0.9)
  if (Math.hypot(x - p.x, z - p.z) > 0.05 || W.surfaceAt(x, z)) return false
  const t = W.terrain.sample(x, z)
  return t.h > Math.max(0.4, t.water + 0.25) && W.terrain.slope(x, z) < 0.52 && t.glow < 0.08
}
function booth(W, t) {
  const a = W.plans[t.id].anchors
  const obstacles = [
    ...W.objects,
    ...W.npcs.filter((n) => n.town === t.id),
    ...W.stations,
    ...W.loreStones,
    ...W.plans[t.id].props,
  ]
  for (const hub of [a.market, a.plaza, a.tavern]) {
    for (let r = 4; r <= 18; r += 1.5)
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12,
          x = hub.x + Math.sin(angle) * r,
          z = hub.z + Math.cos(angle) * r
        if (!passable(W, x, z) || obstacles.some((o) => distance({ x, z }, o) < 3)) continue
        const yaw = angle + Math.PI
        if (!passable(W, x + 1.8 * Math.sin(yaw), z + 1.8 * Math.cos(yaw))) continue
        return {
          id: 'post:' + t.id,
          kind: 'post',
          town: t.id,
          realm: t.realm,
          name: HOUSES[t.id].name,
          x,
          y: W.groundAt(x, z),
          z,
          yaw,
        }
      }
  }
  throw new Error('No room for post in ' + t.id)
}
export function placePosts(W) {
  W.posts = Object.fromEntries(W.towns.map((t) => [t.id, booth(W, t)]))
  W.sites = Object.values(W.posts)
  for (const R of W.realms) {
    const inRealm = []
    let verse = 0
    for (const r of R.roads) {
      const n = r.pts.length
      const offset = stringSeed(r.from + '-' + r.to)
      const begin = Math.ceil((W.townById[r.from].R * 1.35) / 12) + 2
      const end = n - Math.ceil((W.townById[r.to].R * 1.35) / 12) - 2
      const count = Math.max(1, Math.round(((end - begin) * 12) / METRES))
      for (let k = 0; k < count; k++) {
        const m = Math.round(begin + ((end - begin) * (k + 0.5)) / count)
        search: for (const shift of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
          const i = m + shift
          if (i < begin || i >= end || r.bridge[i]) continue
          const [ax, az] = r.pts[i],
            [bx, bz] = r.pts[i + 1]
          const bearing = Math.atan2(bx - ax, bz - az)
          const side = hash(offset, k, 44) > 0.5 ? 1 : -1
          for (const bank of [side, -side]) {
            const yaw = bearing + (bank * Math.PI) / 2
            const x = ax - 4.25 * Math.sin(yaw),
              z = az - 4.25 * Math.cos(yaw)
            if (
              !passable(W, x, z) ||
              W.terrain.realmAt(x, z) !== R ||
              inRealm.some((p) => distance({ x, z }, p) < 84)
            )
              continue
            const id = 'road:' + r.from + ':' + r.to + ':' + k
            const kind = menu[(inRealm.length + R.index) % menu.length]
            const site = {
              id,
              x,
              z,
              y: W.groundAt(x, z),
              yaw,
              realm: R.id,
              from: r.from,
              to: r.to,
              kind,
              name: siteNames[kind],
            }
            if (kind === 'song') {
              site.verse = verse++ % 3
              site.notes = [1, 2, 3, 4].map((j) => Math.floor(hash(offset, k, j) * 3))
            }
            W.sites.push(site)
            inRealm.push(site)
            break search
          }
        }
      }
    }
    // Short cliff roads have fewer lay-bys. Every playable shore must
    // offer all three lines, even if a bridge removes an intended stone.
    if (VERSES[R.id] && verse < 3) {
      const candidates = inRealm.filter((s) => s.kind !== 'song')
      while (verse < 3) {
        const s = candidates.shift()
        if (!s) throw new Error('Missing verse in ' + R.id)
        Object.assign(s, {
          kind: 'song',
          name: siteNames.song,
          verse: verse++,
          notes: [0, 1, 2, 3].map((j) => Math.floor(hash(stringSeed(s.id), j, 99) * 3)),
        })
      }
    }
  }
  W.siteById = Object.fromEntries(W.sites.map((p) => [p.id, p]))
  // The walkway in front stays usable. Prevent people and the chase
  // camera from walking through the counter or the central standing stone.
  for (const site of W.sites) {
    const { x, z, yaw } = site
    W.addCollider(
      site.kind === 'post'
        ? { type: 'box', x, z, yaw, hw: 1.46, hd: 0.68 }
        : { type: 'circle', x, z, r: site.kind === 'well' ? 1.02 : 0.75 },
    )
  }
  W.roadLength = W.realms
    .flatMap((r) => r.roads)
    .reduce(
      (n, r) =>
        n + r.pts.slice(1).reduce((s, [x, z], i) => s + Math.hypot(r.pts[i][0] - x, r.pts[i][1] - z), 0),
      0,
    )
}

export function freshPost() {
  return {
    helped: {},
    leads: {},
    crew: {},
    partner: null,
    completed: {},
    stock: {},
    holds: [],
    landmarks: {},
    lines: {},
    focus: null,
    bells: 0,
    sales: 0,
    profit: 0,
  }
}

export function cargoCapacity(post, partner = post.partner) {
  return (
    4 +
    (partner === 'wellcross' ? 2 : 0) +
    (post.bells >= 6 ? 2 : 0) +
    Math.floor(Object.keys(post.letters ?? {}).length / 3)
  )
}

export class PostRoad {
  constructor(game) {
    this.g = game
    this.W = game.world
    this.s = game.s.post ||= freshPost()
    this.s.letters ||= {}
    this.s.stamps ||= {}
    this.s.proofs ||= {}
  }
  get serviceCount() {
    return Object.keys(this.s.proofs).length
  }
  measure(id) {
    return measure(id)
  }
  invited(id) {
    return !!this.s.helped[id] && this.canUse(id)
  }
  weigh(id, mask) {
    if (!this.invited(id)) return { ok: false, why: 'Help this household first.' }
    if (this.s.stamps[id]) return { ok: false, why: 'This scale already bears your mark.' }
    if (!balanced(id, mask)) return { ok: false, why: 'Bring both pans level first.' }
    if (this.s.holds.length >= this.capacity)
      return { ok: false, why: 'Your pack is full. Unload a bundle and return.' }
    this.s.stamps[id] = mask
    const good = HOUSES[id].supply
    this.s.holds.push({ from: id, good, cost: 0 })
    this.g.tick(15)
    this.g.gainXp(25)
    return this.result(
      'The scales agree. One bundle of ' +
        GOODS[good].name.toLowerCase() +
        ' is yours. Look in the ledger to find a buyer.',
    )
  }
  receipt(lot, id) {
    const { good, from } = lot
    if (this.s.proofs[good] || !this.s.stamps[from] || HOUSES[id].demand !== good) return
    this.s.proofs[good] = { from, to: id }
    this.g.reward({ coin: 8, xp: 45, lp: 1 })
    this.g.emit('post', { text: RECEIPTS[good] + '  +8 coin · +1 LP' })
    if (this.serviceCount === Object.keys(GOODS).length) {
      this.g.reward({ coin: 75, xp: 220, lp: 3 })
      this.g.emit('post', { text: 'All six trades signed. The common measure now travels with the charter.' })
    }
  }
  lodge(id, when) {
    if (!this.invited(id)) return { ok: false, why: 'You need a place to stay.' }
    if (!['hour', 'dawn', 'dusk'].includes(when)) return { ok: false, why: 'Choose when to wake.' }
    const gap = ((when === 'dawn' ? 6 : 18) - this.g.hour() + 24) % 24
    const hours = when === 'hour' ? 1 : gap < 1e-5 ? 24 : gap
    this.g.tick(hours * 60)
    this.g.p.hp = this.g.maxHp()
    this.g.p.sp = this.g.maxSp()
    return this.result('Rested at ' + this.W.townById[id].name + '. Health and stamina restored.')
  }
  get day() {
    return Math.floor((this.g.s.t + 450) / 1440)
  }
  get capacity() {
    return cargoCapacity(this.s)
  }
  get projectCount() {
    return Object.keys(this.s.helped).length
  }
  get verseCount() {
    return Object.keys(this.s.lines).length
  }
  get realmCount() {
    return Object.keys(VERSES).filter((r) => this.hasSong(r)).length
  }
  hasSong(r) {
    return [0, 1, 2].every((i) => this.s.lines[r + ':' + i])
  }
  get witnessed() {
    return this.s.helped.rillford && this.s.helped.millrest
  }
  near(site) {
    return (
      site &&
      !this.g.s.onboard &&
      this.g.p.hp > 0 &&
      distance(this.g.p, site) <= 5 &&
      Math.abs(site.y - this.g.p.y) < 3
    )
  }
  canUse(id) {
    return this.near(this.W.posts[id])
  }
  // Willa can brace the old axle for light work. Arno's forged hub lets
  // the crew take twice the load. The sluice sets the actual working day.
  mill() {
    const { flags, quests } = this.g.s
    const forged = quests.side_mill_wheel?.state === 'done'
    const sound = !!(forged || this.s.helped.millrest)
    const day = this.day,
      h = this.g.hour()
    let open = 6,
      close = 18,
      flows = [0, 2, 5].includes(day % 7)
    let rule = 'Warden ration. Days 1, 3 and 6 of each week, 06–18.'
    if (flags.wells_free) {
      flows = true
      open = 0
      close = 24
      rule = 'The open sluice runs day and night.'
    } else if (flags.wells_turn) {
      flows = true
      close = 12
      if (day % 3 === 2 && h >= 20) {
        open = 20
        close = 24
      }
      rule = 'Shared water. Daily 06–12, with a 20–24 shift every third day.'
    } else if (flags.wells_kept) {
      flows = true
      close = 12
      rule = 'Warden ledger. The mill draws water daily, 06–12.'
    }
    const hasWater = flows && h >= open && h < close
    const running = sound && hasWater
    const available = running && h + 0.5 <= close && this.s.millDay !== day
    const pay = forged ? 8 : 4
    const report = !sound
      ? 'The hub is cracked. Help Willa or bring iron to Arno.'
      : !running
        ? 'The wheel is still.'
        : this.s.millDay === day
          ? 'You have earned your share today.'
          : !available
            ? 'Too late for another shift.'
            : forged
              ? 'The new iron hub carries a full load.'
              : 'Willa’s brace takes half a load. Arno can forge a stronger hub.'
    return { hasWater, running, available, forged, pay, report, rule }
  }
  grind() {
    if (!this.canUse('millrest')) return { ok: false, why: 'Ask Willa at the Millrest post.' }
    const m = this.mill()
    if (!m.available) return { ok: false, why: m.report }
    this.s.millDay = this.day
    this.g.tick(30)
    this.g.reward({ coin: m.pay })
    return this.result(
      'A dusting of flour on your sleeves and ' + m.pay + ' coin for the shift. Come back another day.',
    )
  }
  quota(id) {
    return (this.s.helped[id] ? 5 : 3) + (marketRule(this.g, id) === 'stock' ? 2 : 0)
  }
  stock(id) {
    const now = this.day,
      saved = this.s.stock[id]
    return saved?.day === now ? saved.left : this.quota(id)
  }
  price(id, good) {
    const h = HOUSES[id]
    const closed = this.s.helped[id] ? 0 : 1
    const rule = marketRule(this.g, id)
    if (good === h.supply) return GOODS[good].base + closed - (rule === 'buy' ? 1 : 0)
    if (good === h.demand)
      return GOODS[good].base + 9 - closed + (this.s.completed[id] ? 2 : 0) + (rule === 'offer' ? 2 : 0)
    return Math.max(1, GOODS[good].base - 3)
  }
  result(text) {
    this.g.emit('post', { text })
    return { ok: true, text }
  }
  clearPin(id) {
    if (this.s.focus !== id) return
    this.g.s.waypoint = null
    this.s.focus = null
  }
  work(id, method) {
    if (!this.canUse(id) || this.s.helped[id])
      return { ok: false, why: 'This work is already done, or too far away.' }
    const h = HOUSES[id]
    if (method === 'freight') {
      const i = this.s.holds.findIndex((x) => x.good === h.demand)
      if (i < 0) return { ok: false, why: 'No matching freight.' }
      this.receipt(this.s.holds.splice(i, 1)[0], id)
    } else if (method === 'time') {
      // Stay with the keeper until the work is done. A watch and a half
      // may cost a departure. The post remains usable even with no money.
      this.g.tick(90)
    } else return { ok: false, why: 'Choose a shift or bring supplies.' }
    const left = this.stock(id)
    this.s.helped[id] = method
    this.s.stock[id] = {
      day: this.day,
      left: Math.min(this.quota(id), left + 2),
    }
    const f = this.W.townById[id].faction
    this.g.reward({
      coin: method === 'time' ? 6 : GOODS[h.demand].base + 14,
      xp: 45,
      standing: f ? { [f]: 3 } : {},
    })
    this.clearPin('post:' + id)
    return this.result(h.after)
  }
  buy(id) {
    if (!this.canUse(id)) return { ok: false, why: 'Go to the post first.' }
    const good = HOUSES[id].supply,
      cost = this.price(id, good),
      left = this.stock(id)
    if (!left) return { ok: false, why: 'The next load comes at midnight.' }
    if (this.s.holds.length >= this.capacity) return { ok: false, why: 'Your pack is full.' }
    if (this.g.p.coin < cost) return { ok: false, why: 'Not enough coin.' }
    this.g.p.coin -= cost
    this.s.holds.push({ from: id, good, cost })
    this.s.stock[id] = { day: this.day, left: left - 1 }
    return this.result(GOODS[good].name + ' loaded for ' + cost + ' coin.')
  }
  sell(id, i) {
    const lot = this.s.holds[i]
    if (!this.canUse(id) || !lot || !Number.isInteger(i)) return { ok: false, why: 'That lot is unavailable.' }
    const income = this.price(id, lot.good)
    this.receipt(lot, id)
    this.s.holds.splice(i, 1)
    this.g.p.coin += income
    this.s.sales = (this.s.sales || 0) + 1
    this.s.profit = (this.s.profit || 0) + income - lot.cost
    if (lot.good === HOUSES[id].demand) {
      this.s.leads[id] = (this.s.leads[id] || 0) + 1
      if (this.s.leads[id] === 1) this.g.gainXp(20)
    }
    return this.result(GOODS[lot.good].name + ' sold for ' + income + ' coin.')
  }
  join(id) {
    if (!CREW[id] || !this.s.helped[id] || !this.canUse(id))
      return { ok: false, why: 'Finish the local work first.' }
    return this.swap(id, true)
  }
  swap(id, recruit = false) {
    if (
      id !== null &&
      (!Object.hasOwn(CREW, id) || !(this.s.crew[id] || (recruit && this.s.helped[id] && this.canUse(id))))
    )
      return { ok: false, why: 'Meet them at their post first.' }
    if (this.g.s.onboard || !this.W.locate(this.g.p.x, this.g.p.z).town)
      return { ok: false, why: 'Change travelling companions in town.' }
    if (this.s.holds.length > cargoCapacity(this.s, id))
      return { ok: false, why: 'Unload the extra bundles first.' }
    if (id !== null) this.s.crew[id] = true
    this.s.partner = id
    return this.result(id ? CREW[id].name + ' joins you.' : 'You set out alone.')
  }
  arrive(id) {
    const from = this.s.partner,
      c = CREW[from]
    if (!c || c.to !== id || !this.canUse(id) || this.s.completed[from])
      return { ok: false, why: 'No travelling errand here.' }
    this.s.completed[from] = true
    this.clearPin('post:' + id)
    this.g.reward({ xp: 95, lp: 2, coin: 18 })
    return this.result(c.end)
  }
  reach(site, notes) {
    if (!this.near(site) || this.W.siteById[site.id] !== site || site.kind === 'post')
      return { ok: false, why: 'Out of reach.' }
    if (this.s.landmarks[site.id]) return { ok: false, why: 'You have already visited this stop.' }
    const R = this.W.realmById[site.realm]
    let line
    switch (site.kind) {
      case 'song': {
        if (!Array.isArray(notes) || notes.length !== 4 || notes.some((x, i) => x !== site.notes[i]))
          return { ok: false, why: 'The last note falls flat. Try the carved pattern again.' }
        const key = R.id + ':' + site.verse
        this.s.lines[key] = VERSES[R.id][site.verse]
        this.s.bells += this.s.partner === 'aerie' ? 2 : 1
        line = this.s.lines[key]
        this.g.reward({ xp: 35, coin: 6 })
        break
      }
      case 'well':
        this.g.p.hp = this.g.maxHp()
        this.g.p.sp = this.g.maxSp()
        line = 'Cold water. You recover your strength.'
        break
      case 'camp':
        this.g.give('healing_draught', this.s.partner === 'stiltwater' ? 2 : 1)
        line = 'Pick up the broth by the fire. A draught is tucked into your pack.'
        break
      case 'cairn':
        this.g.reward({ coin: 9, lp: 1 })
        line = 'The old toll box still holds a runner’s fee.'
        break
      case 'cache':
        this.g.give(R.herb, 2)
        this.g.give(R.ore, 1)
        line = 'The pack is dry beneath the oiled cloth.'
        break
      default:
        return { ok: false, why: 'Nothing here.' }
    }
    this.s.landmarks[site.id] = true
    this.clearPin(site.id)
    this.g.gainXp(10)
    return this.result(line)
  }
  // A post cart is only available on a direct road, from dry ground in
  // town. Sea and sky journeys always require boarding a scheduled vessel.
  cart(id, commit = false) {
    const g = this.g,
      W = this.W,
      t = W.locate(g.p.x, g.p.z).town
    const dest = W.townById[id]
    if (!dest || !t || g.s.onboard || g.p.hp <= 0 || g.p.y < 0.3)
      return { ok: false, why: 'Find a post cart in town.' }
    if (t.id === id) return { ok: false, why: 'Already here.' }
    const road = W.realmById[t.realm].roads.find(
      (r) => (r.from === id && r.to === t.id) || (r.to === id && r.from === t.id),
    )
    if (!road) return { ok: false, why: 'No direct post road.' }
    const pass = g.s.flags['watch:' + t.realm + ':cart']
    const fare = pass || this.s.partner === 'hoarhaven' || (this.s.helped[t.id] && this.s.helped[id]) ? 0 : 4
    const time = Math.ceil((road.pts.length * 12) / 10)
    const cost = fare ? fare + ' coin' : 'free'
    const description = 'Post cart · ' + cost + ' · ' + time + ' min'
    if (g.p.coin < fare) return { ok: false, why: 'The post cart costs ' + cost + '.' }
    if (commit) {
      g.p.coin -= fare
      g.tick(time)
      const sp = W.spawnPoint(id, 'plaza')
      Object.assign(g.p, { x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw })
      g.visit(dest.realm, id)
      this.result('Post cart to ' + dest.name + '.')
    }
    return { ok: true, description, time, fare }
  }
}
