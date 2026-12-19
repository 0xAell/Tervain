// The assembled world: land, settlements, people, routes, gatherables and the collision they share.
import { openYards } from './workyards.js'
import { setFoundations } from './grade.js'
import { mailRoutes } from './caravan.js'
import { deckHeight, layApproaches } from './crossings.js'
import { installSignals } from './signals.js'
import { reserveOutposts } from './relics.js'
import { Landscape } from './landscape.js'
import { surveySluice } from './sluice.js'
import { reserveMoot } from './moot.js'
import { connect } from './itinerary.js'
import { commons } from './commons.js'
import { placePosts } from './posts.js'
import { Terrain } from './terrain.js'
import { layoutSettlement, pushOut, onSurface } from './settlements.js'
import { buildRoutes, vesselPose } from './routes.js'
import { rng, stringSeed, polylineDistance, hash } from './noise.js'

const GRID = 32
const gkey = (x, z) => (Math.floor(x / GRID) + 2048) * 4096 + (Math.floor(z / GRID) + 2048)

export class World {
  constructor(data, chronicle) {
    this.data = data
    this.chronicle = chronicle
    this.terrain = new Terrain(data)
    const T = this.terrain
    this.realms = T.realms
    this.realmById = T.byId
    this.towns = T.towns
    this.townById = T.townById
    this.places = T.places
    this.items = data.items
    this.creatureTypes = data.creatures
    this.factions = Object.fromEntries(data.factions.map((f) => [f.id, f]))
    this.quests = Object.fromEntries(chronicle.quests.map((q) => [q.id, q]))

    this.plans = {}
    for (const town of this.towns) this.plans[town.id] = layoutSettlement(T, town)
    this.routes = buildRoutes(this)
    this.routeById = Object.fromEntries(this.routes.map((r) => [r.id, r]))
    for (const r of this.routes)
      if (r.kind === 'sky') {
        r.berthA.yawIn = r.legs[1] && arrivalYaw(r.legs[1])
        r.berthB.yawIn = r.legs[0] && arrivalYaw(r.legs[0])
      }

    // Collision and walkable surfaces in one spatial hash.
    this.colGrid = new Map()
    this.surfaces = []
    for (const [owner, plan] of Object.entries(this.plans)) {
      for (const c of plan.colliders) this.addCollider(c)
      for (const s of plan.surfaces) {
        s.owner = owner
        this.surfaces.push(s)
      }
    }
    for (const b of T.bridges) {
      const a = b.pts[0]
      const z = b.pts[b.pts.length - 1]
      const len = Math.hypot(z[0] - a[0], z[1] - a[1])
      this.surfaces.push({
        kind: 'bridge',
        x: (a[0] + z[0]) / 2,
        z: (a[1] + z[1]) / 2,
        yaw: Math.atan2(z[0] - a[0], z[1] - a[1]),
        hw: 2.8,
        hd: len / 2 + 2,
        y: b.deck,
        bridge: b,
      })
    }
    this.sluice = surveySluice(this)
    this.surfaces.push(this.sluice.path)
    // The race has a solid masonry wall. The downstream parapet stops
    // short of either bank, leaving a route out of the water.
    for (const [v, hw, hd] of [[0, 41, 1.03], [4.89, 36, 0.08]]) {
      this.addCollider({ ...this.sluice.point(0, v), yaw: this.sluice.yaw, type: 'box', hw, hd })
    }
    this.surfGrid = new Map()
    for (const s of this.surfaces) {
      const r = Math.hypot(s.hw, s.hd)
      this.addToGrid(this.surfGrid, s.x, s.z, r, s)
    }

    this.placeNpcs()
    this.placeObjects()
    reserveMoot(this)
    this.placeGatherables()
    this.placeCreatures()
    this.placeResidents()
    this.loreStones = data.lore_stones.map((l) => {
      const p = l.place ? this.places[l.place] : this.plans[l.town].anchors[l.anchor]
      const x = p.x + 3.5
      const z = p.z - 2.5
      return { ...l, x, z, y: this.groundAt(x, z) }
    })
    placePosts(this)
    commons(this)
    this.network = connect(this)
    reserveOutposts(this)
    installSignals(this)
    T.gradeRoads()
    layApproaches(this)
    T.cutShelves(this.nodes)
    setFoundations(this)
    openYards(this)
    this.landscape = new Landscape(this)
    this.mailRoutes = mailRoutes(this)
    this.trains = this.mailRoutes.map((route) => route.courier)
    this.courierById = Object.fromEntries(this.trains.map((c) => [c.id, c]))
  }

  addToGrid(grid, x, z, r, item) {
    for (let ix = Math.floor((x - r) / GRID); ix <= Math.floor((x + r) / GRID); ix++)
      for (let iz = Math.floor((z - r) / GRID); iz <= Math.floor((z + r) / GRID); iz++) {
        const k = (ix + 2048) * 4096 + (iz + 2048)
        let l = grid.get(k)
        if (!l) grid.set(k, (l = []))
        l.push(item)
      }
  }

  addCollider(c) {
    const r = c.type === 'circle' ? c.r : Math.hypot(c.hw, c.hd)
    this.addToGrid(this.colGrid, c.x, c.z, r + 1, c)
  }

  collidersNear(x, z) {
    return this.colGrid.get(gkey(x, z)) || []
  }

  // Ground under a walker: terrain, or a pier, stage or bridge deck within a step of their feet.
  groundAt(x, z, feet = null) {
    let h = this.terrain.height(x, z)
    const list = this.surfGrid.get(gkey(x, z))
    if (list)
      for (const s of list) {
        if (!onSurface(s, x, z)) continue
        const level = deckHeight(s, x, z)
        if (feet != null && level > feet + 0.75) continue
        h = Math.max(h, level)
      }
    return h
  }

  surfaceAt(x, z) {
    const list = this.surfGrid.get(gkey(x, z))
    if (list) for (const s of list) if (onSurface(s, x, z)) return s
    return null
  }

  resolve(x, z, radius, out = {}) {
    pushOut(this.collidersNear(x, z), x, z, radius, out)
    if (this.landscape) this.landscape.resolve(out.x,out.z,radius,out)
    return out
  }

  placeNpcs() {
    this.npcs = []
    this.npcById = {}
    const used = {}
    for (const n of this.data.npcs) {
      const plan = this.plans[n.town]
      const a = plan.anchors[n.anchor] || plan.anchors.plaza
      const k = n.town + ':' + n.anchor
      const i = (used[k] = (used[k] || 0) + 1) - 1
      const side = i % 2 ? -1 : 1
      const off = Math.ceil(i / 2) * 1.8 * side
      // Keep the market marker on the goods, with traders in the open aisle
      // where they can greet the runner without a canopy hiding either face.
      const aisle = n.anchor === 'market' && plan.props.some((o) => o.kind === 'stall') ? 4.6 : 0
      const x = a.x + Math.cos(a.yaw) * off + Math.sin(a.yaw) * aisle
      const z = a.z - Math.sin(a.yaw) * off + Math.cos(a.yaw) * aisle
      const facing =
        (n.anchor === 'smithy' || n.anchor === 'alchemy') && plan.props.some((o) => o.station === n.anchor)
          ? a.yaw + Math.PI
          : a.yaw
      const npc = {
        ...n,
        x,
        z,
        y: a.y ?? this.groundAt(x, z),
        yaw: facing,
        realm: this.townById[n.town].realm,
        named: true,
      }
      this.npcs.push(npc)
      this.npcById[n.id] = npc
    }
    // Every vessel has a captain at the helm.
    for (const r of this.routes)
      for (const ship of r.ships) {
        const id = `captain_${r.id}_${ship.k}`
        const npc = {
          id,
          name: ship.captain,
          title: (r.kind === 'sea' ? 'Captain of the ' : 'Master of the ') + ship.name,
          vessel: r.id,
          ship: ship.k,
          captain: true,
          look: {
            outfit: r.kind === 'sea' ? 'sailor' : 'skycrew',
            hair: ['#5a4a3a', '#2a221c', '#b89a6a'][ship.k % 3],
            build: 'broad',
          },
          about: `${r.name} runs between ${r.A.name} and ${r.B.name}. I've sailed it since the storms stilled.`,
          greeting: 'Welcome aboard. Mind the lines.',
          named: true,
        }
        this.npcs.push(npc)
        this.npcById[id] = npc
      }
  }

  placeObjects() {
    this.objects = []
    this.objectById = {}
    for (const o of this.data.objects) {
      let x
      let z
      if (o.place) {
        const p = this.places[o.place]
        x = p.x
        z = p.z
      } else if (o.town) {
        const a = this.plans[o.town].anchors.object
        x = a.x
        z = a.z
      } else if (o.road) {
        const R = this.realmById[this.townById[o.road[0]].realm]
        const road = R.roads.find(
          (r) => (r.from === o.road[0] && r.to === o.road[1]) || (r.from === o.road[1] && r.to === o.road[0]),
        )
        const pts = road.from === o.road[0] ? road.pts : [...road.pts].reverse()
        const i = Math.round(o.at * (pts.length - 1))
        const p = pts[i]
        const q = pts[Math.min(pts.length - 1, i + 1)]
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
        x = p[0] + ((q[1] - p[1]) / len) * 3.6
        z = p[1] - ((q[0] - p[0]) / len) * 3.6
      }
      const obj = { ...o, x, z, y: this.groundAt(x, z) }
      if (o.id === 'rill_sluice') {
        // Keep the map pin on the old channel. Reach the mechanism
        // from the adjacent deck instead of diving to the riverbed.
        obj.y = this.sluice.deck
        obj.yaw = this.sluice.yaw
      }
      this.objects.push(obj)
      this.objectById[o.id] = obj
    }
    // Crafting stations from the settlement plans.
    this.stations = []
    for (const plan of Object.values(this.plans))
      for (const p of plan.props)
        if (p.station) this.stations.push({ kind: p.station, x: p.x, z: p.z, y: p.y, town: plan.id })
  }

  placeGatherables() {
    this.nodes = []
    const T = this.terrain
    for (const R of this.realms) {
      if (R.id === 'moot') continue
      const r = rng(stringSeed('gather:' + R.id))
      const area = (R.hx * R.hz) / 1e6
      const herbs = Math.round(26 + area * 4)
      const ores = Math.round(12 + area * 1.6)
      const place = (count, kind, item, test) => {
        let made = 0
        for (let tries = 0; tries < count * 60 && made < count; tries++) {
          const [x, z] = T.toWorld(R, (r() * 2 - 1) * 0.95, (r() * 2 - 1) * 0.95)
          const s = T.sample(x, z)
          // The raised banks are new. Keep the floodplain out of the
          // seed sequence so existing saves still identify the same ore.
          if (s.realm !== R || s.h < s.water + 1.2 || s.town || s.road > 0.05 || s.river > 0) continue
          // A slope check samples four neighbours into the same scratch record.
          const y = s.h
          if (!test(x, z, s)) continue
          this.nodes.push({ id: `${kind}:${R.id}:${made}`, kind, item, realm: R.id, x, z, y })
          made++
        }
      }
      place(herbs, 'herb', R.herb, (x, z) => T.slope(x, z) < 0.45)
      if (R.veins) {
        // The first Rillmarch survey is part of the save contract. A
        // smoother valley should change the height of a seam, never its
        // number, location or which deposits a returning player can mine.
        for (const [index, [x, z]] of R.veins.entries()) {
          this.nodes.push({
            id: `ore:${R.id}:${index}`,
            kind: 'ore', item: R.ore, realm: R.id, x, z, y: T.height(x, z),
          })
        }
      } else if (R.ore === 'obsidian') {
        const V = R.volcano
        // The caldera rim carries most of the obsidian.
        let made = 0
        for (let i = 0; made < 12 && i < 200; i++) {
          const a = r() * Math.PI * 2
          const d = V.crater * (1.15 + r() * 0.9)
          const x = V.x + Math.cos(a) * d
          const z = V.z + Math.sin(a) * d
          const y = T.height(x, z)
          if (T.slope(x, z) > 0.9) continue
          this.nodes.push({ id: `ore:${R.id}:rim${made}`, kind: 'ore', item: 'obsidian', realm: R.id, x, z, y })
          made++
        }
        place(Math.round(ores / 2), 'ore', 'iron_ore', (x, z) => T.slope(x, z) > 0.15)
      } else if (R.ore === 'salt_crystal') {
        const S = R.saltflat
        let made = 0
        for (let i = 0; made < 16 && i < 300; i++) {
          const a = r() * Math.PI * 2
          const d = Math.sqrt(r()) * S.radius * 0.75
          const x = S.x + Math.cos(a) * d
          const z = S.z + Math.sin(a) * d
          const s = T.sample(x, z)
          if (s.town || s.h < 1.5) continue
          this.nodes.push({
            id: `ore:${R.id}:salt${made}`,
            kind: 'ore',
            item: 'salt_crystal',
            realm: R.id,
            x,
            z,
            y: s.h,
          })
          made++
        }
        place(Math.round(ores / 2), 'ore', 'iron_ore', (x, z) => T.slope(x, z) > 0.2)
      } else place(ores, 'ore', R.ore, (x, z) => T.slope(x, z) > 0.18 || R.biome === 'fen')
    }
    // A few herbs near every town, so the first gathering is never a trek.
    for (const town of this.towns) {
      const R = this.realmById[town.realm]
      if (R.id === 'moot') continue
      const r = rng(stringSeed('near:' + town.id))
      let made = 0
      for (let i = 0; made < 4 && i < 80; i++) {
        const a = r() * Math.PI * 2
        const d = town.R * (1.15 + r() * 0.8)
        const x = town.x + Math.cos(a) * d
        const z = town.z + Math.sin(a) * d
        const s = T.sample(x, z)
        if (s.realm !== R || s.h < s.water + 1.2 || s.road > 0.05 || s.town) continue
        this.nodes.push({
          id: `herb:${town.id}:${made}`,
          kind: 'herb',
          item: R.herb,
          realm: R.id,
          x,
          z,
          y: s.h,
        })
        made++
      }
    }
    this.nodeById = Object.fromEntries(this.nodes.map((n) => [n.id, n]))
  }

  placeCreatures() {
    this.zones = []
    const T = this.terrain
    for (const R of this.realms) {
      const src = this.data.realms.find((r) => r.id === R.id).creatures || []
      src.forEach((zdef, zi) => {
        let x
        let z
        if (zdef.town) {
          const t = this.townById[zdef.town]
          x = t.x + zdef.at[0]
          z = t.z + zdef.at[1]
        } else if (zdef.place) {
          const p = this.places[zdef.place]
          x = p.x + zdef.at[0]
          z = p.z + zdef.at[1]
        } else [x, z] = T.toWorld(R, zdef.uv[0], zdef.uv[1])
        const r = rng(stringSeed(`zone:${R.id}:${zi}`))
        const spawns = []
        for (let tries = 0; tries < 200 && spawns.length < zdef.count; tries++) {
          const a = r() * Math.PI * 2
          const d = Math.sqrt(r()) * zdef.radius
          const sx = x + Math.cos(a) * d
          const sz = z + Math.sin(a) * d
          const s = T.sample(sx, sz)
          const flying = this.creatureTypes[zdef.type].flying
          if (!flying && (s.h < s.water + 0.3 || T.slope(sx, sz) > 0.9)) continue
          if (s.pave > 0.3) continue
          spawns.push([sx, sz])
        }
        this.zones.push({
          id: `${R.id}:${zi}`,
          realm: R.id,
          type: zdef.type,
          x,
          z,
          radius: zdef.radius,
          spawns,
        })
      })
    }
  }

  placeResidents() {
    this.residents = []
    const outfits = {
      heartland: ['villager', 'worker', 'merchant'],
      fjord: ['villager', 'worker', 'sailor'],
      ember: ['smith', 'worker', 'villager'],
      highland: ['monk', 'villager', 'skycrew'],
      desert: ['merchant', 'villager', 'dancer'],
      fen: ['villager', 'worker', 'hunter'],
      isle: ['villager'],
    }
    const per = { city: 25, town: 16, village: 10, hamlet: 6, outpost: 3, monastery: 9 }
    for (const town of this.towns) {
      const plan = this.plans[town.id]
      const R = this.realmById[town.realm]
      const n = Math.min(per[town.kind] || 0, plan.nodes.length)
      const r = rng(stringSeed('res:' + town.id))
      for (let i = 0; i < n; i++) {
        const o = outfits[R.biome]
        this.residents.push({
          id: `res:${town.id}:${i}`,
          town: town.id,
          realm: town.realm,
          look: {
            outfit: o[Math.floor(r() * o.length)],
            hair: ['#2a211b', '#5b4630', '#a88a5a', '#d8cfc0', '#7a3b20', '#141210'][Math.floor(r() * 6)],
            build: r() < 0.3 ? 'broad' : r() < 0.5 ? 'tall' : 'plain',
            seed: Math.floor(r() * 1e6),
          },
          night: i % 5 === 0,
        })
        // Skip the two old wandering draws so the same people keep their outfits.
        r()
        r()
      }
    }
  }

  // Which realm and settlement a point belongs to, for labels and the chart.
  locate(x, z) {
    const R = this.terrain.realmAt(x, z)
    let town = null
    let best = Infinity
    for (const t of this.towns) {
      const d = Math.hypot(t.x - x, t.z - z)
      if (d < t.R * 1.3 && d < best) {
        best = d
        town = t
      }
    }
    // Several long piers extend well beyond the old circular town
    // boundary. The full deck still belongs to the harbour for waiting.
    if (!town) town = this.townById[this.surfaceAt(x, z)?.owner] || null
    return { realm: R, town }
  }

  // A coarse grid of bare heights over the whole map, for the sea's depth and the chart. Built once.
  heightGrid(tw = 1024) {
    if (this._grid && this._grid.tw === tw) return this._grid
    const [x0, z0, x1, z1] = this.data.bounds
    const W = x1 - x0
    const D = z1 - z0
    const th = Math.round((tw * D) / W)
    const h = new Float32Array(tw * th)
    const realm = new Int8Array(tw * th)
    const T = this.terrain
    for (let j = 0; j < th; j++)
      for (let i = 0; i < tw; i++) {
        const k = j * tw + i
        h[k] = T.raw(x0 + ((i + 0.5) / tw) * W, z0 + ((j + 0.5) / th) * D)
        realm[k] = T._realm && T._edgeBest > -0.35 ? T._realm.index : -1
      }
    this._grid = { h, realm, tw, th, x0, z0, W, D }
    return this._grid
  }

  vessel(routeId, t, out, k = 0) {
    return vesselPose(this.routeById[routeId], t, out, k)
  }

  spawnPoint(townId, anchor = 'plaza') {
    const a = this.plans[townId].anchors[anchor] || this.plans[townId].anchors.plaza
    return { x: a.x, z: a.z, y: a.y ?? this.groundAt(a.x, a.z), yaw: a.yaw || 0 }
  }
}

function arrivalYaw(leg) {
  const p = leg.tab.pts
  const n = p.length
  const a = p[Math.max(0, n - 4)]
  const b = p[n - 1]
  return Math.atan2(b[0] - a[0], b[2] - a[2])
}

export { polylineDistance, hash }
