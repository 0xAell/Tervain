// Settlements, harbours, mooring masts, bridges, quest objects, lore stones and gathering spots.
import * as THREE from 'three'
import { buildCrossing } from './crossings.js'
import { outpost } from './relics.js'
import { upperSluice } from './sluice.js'
import { MootHall } from './moot.js'
import { Kit, G, placeMatrix } from './kit.js'
import { shared, swaying } from './materials.js'
import { craftMaterial, glassMaterial } from './crafts.js'
import { insignia, turnSeal } from './sealworks.js'
import { district, updateDistrict } from './district.js'
import { hash } from '../sim/noise.js'

const STYLE = {
  heartland: {
    name: 'heartland',
    wall: [0xd9ccb0, 0xcfc0a0, 0xe2d6bc],
    trim: 0x5a4030,
    roof: [0xb34f35, 0x964635, 0x3b6069, 0xcc6a40],
    base: 0x8a8478,
    door: 0x4a3222,
    timber: true,
  },
  fjord: {
    name: 'fjord',
    wall: [0x7a3226, 0xa07a3a, 0x3a3028, 0x5a6a6a],
    trim: 0xd8d0c0,
    roof: [0x56683a, 0x3c3e44, 0x4e5e36],
    base: 0x5e5e5c,
    door: 0x2a2420,
  },
  ember: {
    name: 'ember',
    wall: [0x4a4442, 0x5a504a, 0x3e3836],
    trim: 0x2a2220,
    roof: [0x6a3a2a, 0x4a3a34, 0x5a2a22],
    base: 0x2e2a28,
    door: 0x2a1e18,
  },
  highland: {
    name: 'highland',
    wall: [0xe6e2d8, 0xdcd6c8, 0xeeeae0],
    trim: 0x6a6a74,
    roof: [0x50586a, 0x5e6474, 0x484e5e],
    base: 0x9a948a,
    door: 0x3a4a6a,
  },
  desert: {
    name: 'desert',
    wall: [0xd8b88a, 0xc89a6a, 0xe8d4b0, 0xdcc49c],
    trim: 0x8a6a4a,
    roof: [0x2f8a86, 0xf0ead8, 0xb85a3a],
    base: 0xb09070,
    door: 0x5a3a2a,
  },
  fen: {
    name: 'fen',
    wall: [0x6a5434, 0x7a6440, 0x5a4a30],
    trim: 0x3a2e20,
    roof: [0x9a8a50, 0x8a7a44, 0xa69458],
    base: 0x4a3a28,
    door: 0x2e2418,
  },
  isle: {
    name: 'isle',
    wall: [0x8a8a80, 0x7e7e74],
    trim: 0x5a5a52,
    roof: [0x8a8a80],
    base: 0x6a6a62,
    door: 0x3a3a34,
  },
}
const C = (h) => new THREE.Color(h)
const AWNING = [0xb8442e, 0x2e6a8a, 0xd8a030, 0x4a7a3a, 0x8a3a6a, 0xe0d8c0]
const ITEM_COLOUR = {
  sunleaf: 0xf0d040,
  frostcap: 0xa8d8f0,
  emberroot: 0xe05020,
  duneflower: 0xf08ab0,
  fenmoss: 0x8ad070,
  skybell: 0x8aa0ff,
  iron_ore: 0x8a6a5a,
  obsidian: 0x241c2c,
  salt_crystal: 0xf4f0ea,
}

export class Towns {
  constructor(world, scene) {
    this.world = world
    this.scene = scene
    this.mats = {
      solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
      craft: craftMaterial(),
      canopy: swaying(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }),
        0.62,
        true,
      ),
      glass: glassMaterial(),
      pane: glassMaterial(),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }),
      cloth: swaying(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
        0.4,
      ),
      water: new THREE.MeshStandardMaterial({
        color: 0x2a5a66,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.85,
      }),
      fire: new THREE.MeshBasicMaterial({ color: 0xffa040, fog: true }),
    }
    this.built = {}
    this.blocks = new Map()
    this.lampsAt = []
    this.objectMeshes = {}
    this.nodeMeshes = null
    this.buildBridges()
    this.buildObjects()
    this.buildLore()
    this.buildNodes()
  }

  style(town) {
    return STYLE[this.world.realmById[town.realm].biome] || STYLE.heartland
  }

  // Only one unfinished town occupies memory. Start before the old 3.6 km
  // threshold and publish the whole silhouette together. A fast crossing
  // can move us into a job mid-build, so finish nearby geometry immediately.
  prepare(cam, budgetMs = 2) {
    let next = null
    let range = 3950
    for (const t of this.world.towns) {
      if (this.built[t.id]) continue
      const d = Math.hypot(t.x - cam.x, t.z - cam.z)
      if (d < 1350) {
        const active = this.job?.town === t
        const builder = active ? this.job.builder : this.buildTown(t)
        let step
        do step = builder.next()
        while (!step.done)
        this.built[t.id] = step.value
        if (active) this.job = null
      } else if (d < range) {
        next = t
        range = d
      }
    }
    if (!this.job && next) this.job = { town: next, builder: this.buildTown(next) }
    if (!this.job) return
    const until = performance.now() + budgetMs
    do {
      const step = this.job.builder.next()
      if (step.done) {
        this.built[this.job.town.id] = step.value
        this.job = null
        return
      }
    } while (performance.now() < until)
  }

  update(cam, night, game) {
    this.prepare(cam)
    for (const c of this.world.crossings) {
      const close = Math.hypot(c.x - cam.x, c.z - cam.z) < 1700
      let root = this.crossingViews.get(c)
      if (!root && close) {
        root = buildCrossing(c, this.mats, this.lampsAt)
        this.crossingViews.set(c, root)
        this.scene.add(root)
      }
      if (root) root.visible = close
    }
    for (const t of this.world.towns) {
      const d = Math.hypot(t.x - cam.x, t.z - cam.z)
      const g = this.built[t.id]
      if (g) g.visible = d < 4800
      if (g?.visible && g.userData.seal) turnSeal(g.userData.seal, game, shared.time.value)
      let block = this.blocks.get(t.id)
      if (!block && d < t.R + 380) {
        block = district(this.world, t, this.style(t), this.mats)
        this.blocks.set(t.id, block)
        g.add(block)
      }
      if (block) {
        block.visible = d < t.R + 400
        if (block.visible) updateDistrict(block, game)
        if (d > t.R + 950) {
          block.traverse((o) => {
            o.geometry?.dispose()
            if (o.isInstancedMesh) o.dispose()
          })
          g.remove(block)
          this.blocks.delete(t.id)
        }
      }
    }
    for(const [id,site] of Object.entries(this.world.outposts)){
      const d=Math.hypot(cam.x-site.o.x,cam.z-site.o.z)
      let relic=this.objectMeshes[id]
      if(!relic && d<1400){
        relic=this.objectMeshes[id]=outpost(site,this.mats)
        this.scene.add(relic)
      }
      if(relic){
        relic.visible=d<1400
        if(relic.visible&&game)relic.userData.update(game,shared.time.value)
      }
    }
    const sluice = this.objectMeshes.rill_sluice
    if (sluice) {
      sluice.visible = Math.hypot(cam.x - sluice.position.x, cam.z - sluice.position.z) < 2200
      if (sluice.visible && game) this.sluiceFlow = sluice.userData.updateSluice(game, shared.time.value)
    }
    const stone = this.world.objectById.moot_stone
    const atMoot = Math.hypot(cam.x - stone.x, cam.z - stone.z) < 850
    if (atMoot && !this.hall) {
      this.hall = new MootHall(this.world, this.mats)
      this.objectMeshes[stone.id].add(this.hall.root)
    }
    if (this.hall) {
      this.hall.root.visible = atMoot
      if (atMoot) this.hall.update(game, shared.time.value)
    }
    this.mats.glass.emissiveIntensity = 0.08 + night * 1.65
    this.mats.pane.emissiveIntensity = 0
    const lampCol = new THREE.Color(0x2a2418).lerp(new THREE.Color(0xffc070), night)
    this.mats.glow.color.copy(new THREE.Color(1, 1, 1).multiplyScalar(0.79 + night * 0.86))
    this.lampCol = lampCol
  }

  *buildTown(T) {
    const W = this.world
    const plan = W.plans[T.id]
    const S = this.style(T)
    const kit = new Kit()
    const r = (k) => hash(Math.round(T.x), Math.round(T.z), k)
    let k = 0
    for (const b of plan.buildings) {
      this.building(kit, b, S, r(k++), r(k++))
      yield
    }
    for (const w of plan.walls) {
      this.wall(kit, w, S)
      yield
    }
    for (const t of plan.towers) {
      this.tower(kit, t, S)
      yield
    }
    for (const p of plan.props) {
      this.prop(kit, p, S, T)
      yield
    }
    for (const s of plan.surfaces) {
      this.surface(kit, s, S, T)
      yield
    }
    yield* this.streets(kit, plan, S, T)
    const g = yield* kit.batches(this.mats)
    g.name = 'town:' + T.id
    const seal = insignia(plan, T, this.mats)
    if (seal) {
      g.add(seal.root)
      g.userData.seal = seal
    }
    this.scene.add(g)
    for (const L of plan.lights) this.lampsAt.push(L)
    return g
  }

  *streets(kit, plan, S, T) {
    const stone = C(S.base).lerp(
      C(S.name === 'desert' ? 0xd8c09a : S.name === 'ember' ? 0x4a4440 : 0x8a7c66),
      0.55,
    )
    for (const line of plan.streets) {
      for (let i = 0; i < line.length - 1; i++) {
        const [ax, az] = line[i]
        const [bx, bz] = line[i + 1]
        const len = Math.hypot(bx - ax, bz - az)
        // Draped paving. Sample the same heightfield across the road as
        // well as along it. A row of level blocks can float above a hill.
        if (len < 0.05) continue
        const n = Math.ceil(len / 1.25)
        const surface = new THREE.PlaneGeometry(3.62, len, 4, n).rotateX(-Math.PI / 2)
        const points = surface.attributes.position
        const yaw = Math.atan2(bx - ax, bz - az)
        const x = (ax + bx) / 2,
          z = (az + bz) / 2
        for (let m = 0; m < points.count; m++) {
          const u = points.getX(m),
            v = points.getZ(m)
          const px = x + u * Math.cos(yaw) + v * Math.sin(yaw)
          const pz = z - u * Math.sin(yaw) + v * Math.cos(yaw)
          const sample = this.world.terrain.sample(px, pz)
          const foot = this.world.surfaceAt(px, pz)
          const lift = foot || sample.h < sample.water + 0.12 ? -0.24 : 0.042 + 0.006 * (i % 3)
          points.setY(m, sample.h + lift)
        }
        // Record UV in road metres before placing the ribbon in the world.
        surface.computeVertexNormals()
        kit.add('paving', surface, stone, [x, 0, z, yaw])
        yield
      }
    }
  }

  building(kit, b, S, r1, r2) {
    const pick = (list, r) => C(list[Math.floor(r * list.length) % list.length])
    const wall = pick(S.wall, r1)
    const roofC = pick(S.roof, r2)
    const trim = C(S.trim)
    const M = placeMatrix(b.x, b.base, b.z, b.yaw)
    const w = b.w
    const d = b.d
    const h = b.h
    const stilts = b.stilts || 0
    kit.group(null, M, () => {
      // Plinth down into the slope.
      if (!stilts) {
        let basement = 1.4
        for (const u of [-0.52, 0.52])
          for (const v of [-0.52, 0.52]) {
            const x = b.x + u * w * Math.cos(b.yaw) + v * d * Math.sin(b.yaw)
            const z = b.z - u * w * Math.sin(b.yaw) + v * d * Math.cos(b.yaw)
            basement = Math.max(basement, b.base - this.world.terrain.height(x, z) + 0.74)
          }
        kit.add('masonry', G.box(w + 0.4, basement + 0.2, d + 0.4), C(S.base), [0, -basement, 0])
      } else
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
          [0, -1],
          [0, 1],
        ])
          kit.add('solid', G.cyl(0.18, 0.22, stilts + 2.5, 6), C(S.trim), [
            sx * (w / 2 - 0.3),
            -2.4,
            sz * (d / 2 - 0.3),
          ])
      const y0 = stilts
      if (stilts)
        kit.add('solid', G.box(w + 1.8, 0.25, d + 1.8), C(S.trim).multiplyScalar(1.3), [0, y0 - 0.25, 0])
      switch (b.roof) {
        case 'round':
        case 'tower': {
          const R = Math.min(w, d) / 2
          kit.add('solid', G.cyl(R, R * 1.05, h, 14), wall, [0, y0, 0])
          kit.add('solid', G.cone(R * 1.25, R * 1.6 + (b.roof === 'tower' ? 3 : 0), 14), roofC, [0, y0 + h, 0])
          this.windowsRound(kit, R, h, y0, b.lit)
          kit.add('solid', G.box(1.2, 2.1, 0.3), C(S.door), [0, y0, R + 0.05])
          return
        }
        case 'beacon': {
          kit.add('solid', G.cyl(w * 0.32, w * 0.5, h, 10), wall, [0, y0, 0])
          kit.add('solid', G.cyl(w * 0.45, w * 0.4, 0.6, 10), trim, [0, y0 + h, 0])
          for (let i = 0; i < 4; i++)
            kit.add('solid', G.box(0.25, 2, 0.25), trim, [
              Math.cos(i * 1.57) * w * 0.32,
              y0 + h + 0.6,
              Math.sin(i * 1.57) * w * 0.32,
            ])
          kit.add('solid', G.cone(w * 0.5, 1.6, 10), roofC, [0, y0 + h + 2.6, 0])
          kit.add('glow', G.sphere(0.9, 8, 6), 0xffa040, [0, y0 + h + 1.4, 0])
          this.lampsAt.push([b.x, b.base + h + 1.5, b.z])
          return
        }
        case 'cistern':
        case 'baths': {
          kit.add('solid', G.box(w, 1, 0.8), wall, [0, -0.2, d / 2 - 0.4])
          kit.add('solid', G.box(w, 1, 0.8), wall, [0, -0.2, -d / 2 + 0.4])
          kit.add('solid', G.box(0.8, 1, d), wall, [w / 2 - 0.4, -0.2, 0])
          kit.add('solid', G.box(0.8, 1, d), wall, [-w / 2 + 0.4, -0.2, 0])
          kit.add('water', G.box(w - 1.6, 0.1, d - 1.6), 0xffffff, [0, 0.35, 0])
          if (b.roof === 'baths')
            for (let i = -2; i <= 2; i++)
              for (const sz of [-1, 1])
                kit.add('solid', G.cyl(0.35, 0.4, 4.2, 8), C(0xeee4d0), [i * (w / 5), 0, sz * (d / 2 - 0.4)])
          if (b.roof === 'cistern') kit.add('solid', G.cyl(0.8, 1, 3.4, 10), trim, [0, 0, 0])
          return
        }
        case 'ruin': {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2
            const hh = h * (0.3 + hash(i, Math.round(b.x), 5) * 0.7)
            kit.add('solid', G.box(w * 0.4, hh, 0.9), wall.clone().multiplyScalar(0.9 + i * 0.03), [
              Math.sin(a) * w * 0.42,
              0,
              Math.cos(a) * d * 0.42,
              a,
            ])
          }
          return
        }
      }
      // Rectangular body.
      kit.add(h > 9 ? 'masonry' : 'lime', G.box(w, h, d), wall, [0, y0, 0])
      if (S.timber && (b.roof === 'gable' || b.kind === 'house')) this.timber(kit, w, d, h, y0, trim)
      kit.add('plank', G.box(1.3, 2.3, 0.25), C(S.door), [0, y0, d / 2 + 0.05])
      this.windows(kit, w, d, h, y0, b.lit, trim)
      const long = w >= d
      const span = long ? d : w
      const run = long ? w : d
      const rot = long ? 0 : Math.PI / 2
      switch (b.roof) {
        case 'gable':
        case 'slate':
        case 'steep':
        case 'temple': {
          const pitch = b.roof === 'steep' ? 0.85 : b.roof === 'temple' ? 0.5 : 0.55
          kit.add('slate', G.gable(run + 0.8, span + 1.2, span * pitch), roofC, [0, y0 + h, 0, rot])
          if (b.roof === 'gable' && hash(Math.round(b.x), Math.round(b.z), 9) < 0.6)
            kit.add('solid', G.box(0.8, span * pitch + 1.2, 0.8), C(S.base), [
              run * 0.25 * (long ? 1 : 0),
              y0 + h,
              run * 0.25 * (long ? 0 : 1),
            ])
          if (b.roof === 'temple') {
            const tz = d / 2 - 2.4
            kit.add('solid', G.box(4.4, h + 9, 4.4), wall, [0, y0, tz])
            kit.add('slate', G.hip(5.4, 7, 5.4), roofC, [0, y0 + h + 9, tz])
            kit.add('glass', G.box(1.4, 2.4, 4.6), 0x302820, [0, y0 + h + 5, tz])
          }
          break
        }
        case 'thatch':
        case 'hip':
          kit.add('slate', G.hip(w + 1.6, Math.min(w, d) * 0.75, d + 1.6), roofC, [0, y0 + h, 0])
          break
        case 'flat':
        case 'dome': {
          for (const [sx, sz, ww, dd] of [
            [0, d / 2, w, 0.4],
            [0, -d / 2, w, 0.4],
            [w / 2, 0, 0.4, d],
            [-w / 2, 0, 0.4, d],
          ])
            kit.add('solid', G.box(ww + 0.2, 0.7, dd + 0.2), wall.clone().multiplyScalar(0.94), [
              sx,
              y0 + h,
              sz,
            ])
          if (b.roof === 'dome')
            kit.add('solid', G.sphere(Math.min(w, d) * 0.36, 14, 8, true), roofC, [0, y0 + h, 0])
          else if (b.style === 'ember')
            kit.add('solid', G.box(1, 2.4, 1), C(0x2a2422), [w * 0.25, y0 + h, -d * 0.2])
          if (b.style === 'desert' && hash(Math.round(b.x), 3, 4) < 0.5)
            kit.add('cloth', G.box(w * 0.7, 0.06, 1.8), AWNING[Math.floor(hash(Math.round(b.z), 4, 5) * 6)], [
              0,
              y0 + 2.6,
              d / 2 + 0.9,
              0,
              1,
              1,
              1,
              -0.25,
            ])
          break
        }
        case 'keep': {
          for (let i = -1; i <= 1; i += 2)
            for (let j = -1; j <= 1; j += 2) {
              kit.add('masonry', G.cyl(2.2, 2.4, h + 4, 10), wall, [(i * w) / 2, y0, (j * d) / 2])
              kit.add('solid', G.cone(2.8, 4, 10), roofC, [(i * w) / 2, y0 + h + 4, (j * d) / 2])
            }
          this.merlons(kit, w, d, y0 + h, wall)
          kit.add('solid', G.box(w * 0.5, 5, d * 0.5), wall, [0, y0 + h, 0])
          kit.add('slate', G.hip(w * 0.6, 4, d * 0.6), roofC, [0, y0 + h + 5, 0])
          kit.add('cloth', G.box(0.06, 2, 3).translate(0, 0, 1.5), 0x2e5a8a, [0, y0 + h + 10, 0])
          kit.add('solid', G.cyl(0.08, 0.08, 4.5, 4), trim, [0, y0 + h + 8.5, 0])
          break
        }
        case 'palace': {
          kit.add('solid', G.box(w * 0.6, 5, d * 0.6), wall, [0, y0 + h, 0])
          kit.add('solid', G.sphere(w * 0.22, 18, 10, true), roofC, [0, y0 + h + 5, 0])
          kit.add('glow', G.sphere(0.5, 6, 4), 0xffd080, [0, y0 + h + 5 + w * 0.22, 0])
          for (let i = -1; i <= 1; i += 2)
            for (let j = -1; j <= 1; j += 2) {
              kit.add('solid', G.cyl(1.4, 1.7, h + 12, 10), wall, [(i * w) / 2, y0, (j * d) / 2])
              kit.add('solid', G.sphere(1.9, 10, 6, true), roofC, [(i * w) / 2, y0 + h + 12, (j * d) / 2])
            }
          this.merlons(kit, w, d, y0 + h, wall)
          for (let i = -2; i <= 2; i++)
            kit.add('solid', G.cyl(0.5, 0.6, h - 1, 10), C(0xf0e8d8), [(i * w) / 6, y0, d / 2 + 1.4])
          kit.add('solid', G.box(w * 0.9, 0.8, 2.4), wall, [0, y0 + h - 1, d / 2 + 1.2])
          break
        }
        case 'forge': {
          kit.add('slate', G.gable(run + 0.8, span + 1.2, span * 0.4), roofC, [0, y0 + h, 0, rot])
          for (const sx of [-0.3, 0.3]) {
            kit.add('solid', G.box(2, h + 7, 2), C(0x2a2422), [sx * w, y0, -d * 0.25])
            kit.add('glow', G.box(1.4, 0.3, 1.4), 0xff7a30, [sx * w, y0 + h + 7, -d * 0.25])
          }
          kit.add('glow', G.box(w * 0.5, 2.6, 0.2), 0xff6a20, [0, y0 + 0.2, d / 2 + 0.12])
          this.lampsAt.push([b.x, b.base + 3, b.z])
          break
        }
        case 'cone': {
          kit.add('solid', G.cone(Math.max(w, d) * 0.62, h * 0.9, 12), C(0x5a9a82), [0, y0 + h, 0])
          kit.add('solid', G.cyl(0.4, 0.4, 5, 6), C(0x8a6a3a), [w * 0.3, y0 + h, 0])
          kit.add('glow', G.sphere(0.6, 8, 6), 0x9aff9a, [w * 0.3, y0 + h + 5.2, 0])
          break
        }
      }
    })
  }

  timber(kit, w, d, h, y0, trim) {
    for (const sz of [-1, 1]) {
      kit.add('solid', G.box(w + 0.05, 0.25, 0.12), trim, [0, y0 + h * 0.5, sz * (d / 2 + 0.02)])
      for (let i = -2; i <= 2; i++)
        kit.add('solid', G.box(0.22, h, 0.12), trim, [i * (w / 4.4), y0, sz * (d / 2 + 0.02)])
      kit.add('solid', G.box(0.18, h * 0.55, 0.1), trim, [
        -w * 0.3,
        y0 + h * 0.5,
        sz * (d / 2 + 0.04),
        0,
        1,
        1,
        1,
        0,
        0.6,
      ])
    }
    for (const sx of [-1, 1])
      for (let i = -1; i <= 1; i++)
        kit.add('solid', G.box(0.12, h, 0.22), trim, [sx * (w / 2 + 0.02), y0, i * (d / 3.2)])
  }

  windows(kit, w, d, h, y0, lit, trim) {
    const floors = Math.max(1, Math.floor(h / 3))
    const bucket = lit ? 'glass' : 'pane'
    const colr = lit ? 0x8d7660 : 0x426677
    for (let f = 0; f < floors; f++) {
      const y = y0 + 1.2 + f * 3
      if (y + 1.2 > y0 + h) break
      const nx = Math.max(1, Math.floor(w / 3))
      for (let i = 0; i < nx; i++) {
        const x = -w / 2 + (i + 0.5) * (w / nx)
        if (f === 0 && Math.abs(x) < 1.2) continue
        for (const sz of [-1, 1]) {
          kit.add(bucket, G.box(0.9, 1.2, 0.12), colr, [x, y, sz * (d / 2 + 0.03)])
          kit.add('solid', G.box(1.1, 0.12, 0.2), trim, [x, y - 0.1, sz * (d / 2 + 0.06)])
        }
      }
      const nz = Math.max(1, Math.floor(d / 3.5))
      for (let i = 0; i < nz; i++) {
        const z = -d / 2 + (i + 0.5) * (d / nz)
        for (const sx of [-1, 1]) kit.add(bucket, G.box(0.12, 1.2, 0.9), colr, [sx * (w / 2 + 0.03), y, z])
      }
    }
  }

  windowsRound(kit, R, h, y0, lit) {
    for (let f = 0; f * 3 + 2.4 < h; f++)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + f * 0.7 + 0.4
        kit.add(lit ? 'glass' : 'solid', G.box(0.8, 1.1, 0.2), lit ? 0x3a3024 : 0x1e1a16, [
          Math.sin(a) * R,
          y0 + 1.3 + f * 3,
          Math.cos(a) * R,
          a,
        ])
      }
  }

  merlons(kit, w, d, y, c) {
    for (const [ax, az, bx, bz] of [
      [-w / 2, d / 2, w / 2, d / 2],
      [-w / 2, -d / 2, w / 2, -d / 2],
      [w / 2, -d / 2, w / 2, d / 2],
      [-w / 2, -d / 2, -w / 2, d / 2],
    ]) {
      const len = Math.hypot(bx - ax, bz - az)
      const n = Math.floor(len / 1.6)
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        kit.add('solid', G.box(0.8, 1, 0.8), c, [ax + (bx - ax) * t, y, az + (bz - az) * t])
      }
    }
  }

  wall(kit, w, S) {
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az)
    const yaw = Math.atan2(w.bx - w.ax, w.bz - w.az)
    const mx = (w.ax + w.bx) / 2
    const mz = (w.az + w.bz) / 2
    const col = C(S.name === 'desert' ? 0xd0b080 : S.base).lerp(C(0xa09888), 0.3)
    kit.add('masonry', G.box(w.t, w.top - w.base, len), col, [mx, w.base, mz, yaw])
    const n = Math.floor(len / 1.8)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      for (const side of [-1, 1])
        kit.add('solid', G.box(0.5, 1.1, 0.9), col, [
          w.ax + (w.bx - w.ax) * t + Math.cos(yaw) * side * (w.t / 2 - 0.25),
          w.top,
          w.az + (w.bz - w.az) * t - Math.sin(yaw) * side * (w.t / 2 - 0.25),
          yaw,
        ])
    }
  }

  tower(kit, t, S) {
    const col = C(S.base).lerp(C(0xa09888), 0.35)
    const top = t.base + t.h + 1
    kit.add('solid', G.cyl(t.r, t.r * 1.08, top - t.base, 12), col, [t.x, t.base, t.z])
    kit.add('solid', G.cone(t.r * 1.3, t.r * 1.5, 12), C(S.roof[0]), [t.x, top + 1, t.z])
    kit.add('solid', G.cyl(t.r * 1.12, t.r * 1.12, 1, 12), col, [t.x, top, t.z])
  }

  prop(kit, p, S, T) {
    const wood = C(0x6a5034)
    const iron = C(0x2e2c2a)
    switch (p.kind) {
      case 'bollard':
        kit.add('solid', G.cyl(0.22, 0.26, 0.8, 8), C(0x3a3028), [p.x, p.y, p.z])
        break
      case 'lantern':
        kit.add('solid', G.cyl(0.07, 0.1, 3, 6), iron, [p.x, p.y, p.z])
        kit.add('solid', G.box(0.9, 0.08, 0.08), iron, [p.x + 0.35, p.y + 2.95, p.z])
        kit.add('glow', G.box(0.32, 0.42, 0.32), 0xffc070, [p.x + 0.7, p.y + 2.5, p.z])
        kit.add('solid', G.cone(0.28, 0.25, 4), iron, [p.x + 0.7, p.y + 2.92, p.z])
        break
      case 'board':
        for (const s of [-1, 1])
          kit.add('solid', G.box(0.15, 2.6, 0.15), wood, [
            p.x + Math.cos(p.yaw) * s * 0.9,
            p.y,
            p.z - Math.sin(p.yaw) * s * 0.9,
          ])
        kit.add('solid', G.box(2, 1.2, 0.1), C(0x8a6a44), [p.x, p.y + 1.2, p.z, p.yaw])
        for (let i = 0; i < 4; i++)
          kit.add('solid', G.box(0.4, 0.5, 0.02), C(0xe8e0c8), [
            p.x + Math.cos(p.yaw) * (i - 1.5) * 0.45,
            p.y + 1.55 - (i % 2) * 0.4,
            p.z - Math.sin(p.yaw) * (i - 1.5) * 0.45 + Math.cos(p.yaw) * 0.06,
            p.yaw,
          ])
        kit.add('slate', G.gable(2.4, 0.8, 0.4), C(S.roof[0]), [p.x, p.y + 2.6, p.z, p.yaw])
        break
      case 'bell':
        kit.add('solid', G.box(0.2, 3, 0.2), wood, [p.x - 0.8, p.y, p.z])
        kit.add('solid', G.box(0.2, 3, 0.2), wood, [p.x + 0.8, p.y, p.z])
        kit.add('solid', G.box(1.9, 0.2, 0.25), wood, [p.x, p.y + 3, p.z])
        kit.add('solid', G.cyl(0.25, 0.5, 0.7, 10), C(0xb08a3a), [p.x, p.y + 2.2, p.z])
        break
      case 'hull':
        for (let i = -7; i <= 7; i++)
          kit.add('solid', G.torus(2.6, 0.12, Math.PI, 10).rotateZ(Math.PI), wood, [
            p.x + Math.sin(p.yaw) * i * 1.8,
            p.y + 3,
            p.z + Math.cos(p.yaw) * i * 1.8,
            p.yaw + Math.PI / 2,
            1 - Math.abs(i) * 0.04,
            1,
            1,
          ])
        kit.add('solid', G.box(0.4, 0.5, 28), C(0x4a3826), [p.x, p.y + 0.3, p.z, p.yaw])
        for (const s of [-1, 1])
          kit.add('solid', G.box(0.2, 4.4, 0.2), wood, [
            p.x + Math.cos(p.yaw) * s * 3.4,
            p.y,
            p.z - Math.sin(p.yaw) * s * 3.4,
          ])
        break
      case 'mast': {
        const H = 26
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          kit.add('solid', G.box(0.35, H, 0.35), wood, [
            p.x + sx * 1.2,
            p.y,
            p.z + sz * 1.2,
            0,
            1,
            1,
            1,
            sz * 0.03,
            -sx * 0.03,
          ])
        for (let y = 3; y < H; y += 4) {
          kit.add('solid', G.box(2.8, 0.2, 0.2), wood, [p.x, p.y + y, p.z + 1.15])
          kit.add('solid', G.box(2.8, 0.2, 0.2), wood, [p.x, p.y + y, p.z - 1.15])
          kit.add('solid', G.box(0.2, 0.2, 2.8), wood, [p.x + 1.15, p.y + y, p.z])
          kit.add('solid', G.box(0.2, 0.2, 2.8), wood, [p.x - 1.15, p.y + y, p.z])
        }
        kit.add('solid', G.box(4, 0.4, 4), wood, [p.x, p.y + H, p.z])
        kit.add('solid', G.cone(1.2, 2.2, 8), C(0x8a3a2a), [p.x, p.y + H + 0.4, p.z])
        kit.add('glow', G.sphere(0.45, 8, 6), 0xffd080, [p.x, p.y + H + 3, p.z])
        kit.add('solid', G.box(0.3, 0.3, 9), iron, [
          p.x + Math.sin(p.yaw) * 4,
          p.y + H - 1,
          p.z + Math.cos(p.yaw) * 4,
          p.yaw,
        ])
        this.lampsAt.push([p.x, p.y + H + 3, p.z])
        break
      }
      case 'well':
        kit.add('solid', G.cyl(1.3, 1.4, 0.9, 14), C(S.base), [p.x, p.y, p.z])
        kit.add('water', G.cyl(1.05, 1.05, 0.05, 14), 0xffffff, [p.x, p.y + 0.6, p.z])
        for (const s of [-1, 1]) kit.add('solid', G.box(0.15, 2.4, 0.15), wood, [p.x + s * 1.1, p.y, p.z])
        kit.add('slate', G.gable(2.8, 1.8, 0.8), C(S.roof[0]), [p.x, p.y + 2.4, p.z])
        break
      case 'fountain':
        kit.add('solid', G.cyl(3, 3.1, 0.8, 18), C(0xe4d4b4), [p.x, p.y, p.z])
        kit.add('water', G.cyl(2.7, 2.7, 0.05, 18), 0xffffff, [p.x, p.y + 0.55, p.z])
        kit.add('solid', G.cyl(0.4, 0.6, 2.2, 10), C(0xe4d4b4), [p.x, p.y, p.z])
        kit.add('solid', G.cyl(1.1, 0.3, 0.4, 12), C(0x2f8a86), [p.x, p.y + 2.2, p.z])
        break
      case 'stall': {
        const cloth = AWNING[(p.hue ?? 0) % AWNING.length]
        kit.add('plank', G.box(2.6, 0.9, 1.3), wood, [p.x, p.y, p.z, p.yaw])
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          kit.add('solid', G.box(0.1, 2.4, 0.1), wood, [
            p.x + Math.cos(p.yaw) * sx * 1.3 + Math.sin(p.yaw) * sz * 0.7,
            p.y,
            p.z - Math.sin(p.yaw) * sx * 1.3 + Math.cos(p.yaw) * sz * 0.7,
          ])
        kit.group(null, placeMatrix(p.x, p.y, p.z, p.yaw), () => {
          for (let i = -4; i <= 4; i++) {
            const c = i % 2 ? cloth : 0xefd9a5
            kit.add('solid', G.box(0.336, 0.054, 1.96), c, [i / 3, 2.42, 0, 0, 1, 1, 1, 0.18])
            kit.add('solid', G.box(0.334, 0.23, 0.038), c, [i / 3, 2.04, 0.96])
            kit.add('solid', G.cone(0.214, 0.18, 4).rotateX(Math.PI), c, [
              i / 3,
              2.04,
              0.96,
              Math.PI / 4,
              1,
              1,
              0.1,
            ])
          }
          for (let i = -1; i <= 1; i++) {
            kit.add('plank', G.box(0.74, 0.149, 1.01), 0x956446, [i * 0.79, 0.9, 0])
            for (let j = 0; j < 7; j++) {
              const ix = j === 6 ? 0 : ((j % 2) - 0.5) * 0.28,
                iz = j === 6 ? 0 : (Math.floor(j / 2) - 1) * 0.285
              kit.add(
                'solid',
                new THREE.IcosahedronGeometry(0.155),
                [0xd5442b, 0xeeb344, 0x8b9a32, 0xa16335][(i + 1 + (p.hue ?? 0)) % 4],
                [i * 0.79 + ix, j === 6 ? 1.353 : 1.153, iz, j],
              )
            }
          }
        })
        break
      }
      case 'dummy':
        kit.add('solid', G.cyl(0.08, 0.1, 1.9, 6), wood, [p.x, p.y, p.z])
        kit.add('solid', G.box(1.4, 0.12, 0.12), wood, [p.x, p.y + 1.45, p.z, p.yaw])
        kit.add('solid', G.cyl(0.32, 0.28, 0.8, 8), C(0xc8b080), [p.x, p.y + 1.1, p.z])
        kit.add('solid', G.sphere(0.22, 8, 6), C(0xc8b080), [p.x, p.y + 2.1, p.z])
        break
      case 'anvil':
        kit.add('solid', G.cyl(0.35, 0.45, 0.6, 8), wood, [p.x, p.y, p.z])
        kit.add('solid', G.box(1, 0.35, 0.45), iron, [p.x, p.y + 0.6, p.z, p.yaw])
        kit.add('glow', G.box(0.8, 0.5, 0.8), 0xff6a20, [
          p.x + Math.cos(p.yaw) * 1.5,
          p.y + 0.4,
          p.z - Math.sin(p.yaw) * 1.5,
        ])
        kit.add('solid', G.box(1.2, 0.4, 1.2), C(0x3a3230), [
          p.x + Math.cos(p.yaw) * 1.5,
          p.y,
          p.z - Math.sin(p.yaw) * 1.5,
        ])
        break
      case 'table':
        kit.add('solid', G.box(1.8, 0.9, 0.9), wood, [p.x, p.y, p.z, p.yaw])
        for (let i = 0; i < 4; i++)
          kit.add('glass', G.cyl(0.08, 0.12, 0.3, 6), [0x60c070, 0xc05060, 0x5070d0, 0xd0b040][i], [
            p.x + Math.cos(p.yaw) * (i - 1.5) * 0.35,
            p.y + 0.9,
            p.z - Math.sin(p.yaw) * (i - 1.5) * 0.35,
          ])
        kit.add('glow', G.sphere(0.12, 6, 4), 0x80ff90, [p.x, p.y + 1.25, p.z])
        break
    }
  }

  surface(kit, s, S, T) {
    const wood = C(0x7a6040)
    const dark = C(0x4a3a28)
    if (s.kind === 'pier') {
      kit.add('plank', G.box(s.hw * 2, 0.3, s.hd * 2), wood, [s.x, s.y - 0.3, s.z, s.yaw])
      const n = Math.ceil(s.hd / 3)
      for (let i = -n; i <= n; i++)
        for (const side of [-1, 1]) {
          const lx = side * (s.hw - 0.2)
          const lz = (i / n) * (s.hd - 0.3)
          const x = s.x + Math.cos(s.yaw) * lx + Math.sin(s.yaw) * lz
          const z = s.z - Math.sin(s.yaw) * lx + Math.cos(s.yaw) * lz
          const floor = Math.min(this.world.terrain.raw(x, z), -0.5)
          kit.add('solid', G.cyl(0.22, 0.26, s.y - floor + 0.6, 6), dark, [x, floor, z])
        }
    } else if (s.kind === 'stage') {
      kit.add('plank', G.box(s.hw * 2, 0.4, s.hd * 2), wood, [s.x, s.y - 0.4, s.z, s.yaw])
      kit.add('solid', G.box(s.hw * 2 + 0.6, 0.8, s.hd * 2 + 0.6), C(S.base), [s.x, s.y - 1.2, s.z, s.yaw])
      for (const side of [-1, 1])
        for (const e of [-1, 1]) {
          const lx = side * s.hw
          const lz = e * s.hd
          kit.add('solid', G.box(0.15, 1.1, 0.15), dark, [
            s.x + Math.cos(s.yaw) * lx + Math.sin(s.yaw) * lz,
            s.y,
            s.z - Math.sin(s.yaw) * lx + Math.cos(s.yaw) * lz,
          ])
        }
    } else if (s.kind === 'gangway') {
      kit.add('solid', G.box(s.hw * 2, 0.15, s.hd * 2), C(0x8a7050), [s.x, s.y - 0.15, s.z, s.yaw])
    }
  }

  buildBridges() {
    this.crossingViews = new Map()
    const kit = new Kit()
    for (const b of this.world.terrain.bridges) {
      if (this.world.surfaces.some((s) => s.bridge === b && s.crossing)) continue
      const a = b.pts[0]
      const z = b.pts[b.pts.length - 1]
      const len = Math.hypot(z[0] - a[0], z[1] - a[1])
      const yaw = Math.atan2(z[0] - a[0], z[1] - a[1])
      const mx = (a[0] + z[0]) / 2
      const mz = (a[1] + z[1]) / 2
      const R = this.world.realmById[b.realm]
      if (b.kind === 'river' || R.biome === 'highland' || R.biome === 'desert') {
        const stone = C(R.biome === 'desert' ? 0xd0b080 : 0x9a9284)
        kit.add('solid', G.box(5.6, 1, len + 4), stone, [mx, b.deck - 1, mz, yaw])
        for (const s of [-1, 1])
          kit.add('solid', G.box(0.5, 0.9, len + 4), stone.clone().multiplyScalar(0.9), [
            mx + Math.cos(yaw) * s * 2.6,
            b.deck,
            mz - Math.sin(yaw) * s * 2.6,
            yaw,
          ])
        const piers = Math.max(1, Math.round(len / 22))
        for (let i = 1; i < piers + 1; i++) {
          const t = i / (piers + 1)
          const x = a[0] + (z[0] - a[0]) * t
          const zz = a[1] + (z[1] - a[1]) * t
          const floor = this.world.terrain.height(x, zz) - 3
          kit.add('solid', G.box(4.6, b.deck - floor - 1, 3), stone.clone().multiplyScalar(0.85), [
            x,
            floor,
            zz,
            yaw,
          ])
        }
      } else {
        const wood = C(0x6a5034)
        kit.add('solid', G.box(5.4, 0.35, len + 4), wood, [mx, b.deck - 0.35, mz, yaw])
        for (let d = -len / 2; d <= len / 2; d += 6)
          for (const s of [-1, 1]) {
            const x = mx + Math.sin(yaw) * d + Math.cos(yaw) * s * 2.5
            const zz = mz + Math.cos(yaw) * d - Math.sin(yaw) * s * 2.5
            const floor = Math.min(this.world.terrain.raw(x, zz), b.deck - 2)
            kit.add('solid', G.cyl(0.2, 0.25, b.deck - floor + 1.1, 6), wood.clone().multiplyScalar(0.8), [
              x,
              floor,
              zz,
            ])
          }
        for (const s of [-1, 1])
          kit.add('solid', G.box(0.15, 0.15, len + 4), wood, [
            mx + Math.cos(yaw) * s * 2.5,
            b.deck + 1,
            mz - Math.sin(yaw) * s * 2.5,
            yaw,
          ])
      }
    }
    this.scene.add(kit.build(this.mats))
  }

  buildObjects() {
    for (const o of this.world.objects) {
      if (o.kind === 'chest') continue
      if (o.kind === 'sluice') {
        const g = upperSluice(this.world.sluice, this.mats, this.world.terrain)
        this.objectMeshes[o.id] = g
        this.scene.add(g)
        continue
      }
      const kit = new Kit()
      const { x, y, z } = o
      switch (o.kind) {
        case 'anvil':
          kit.add('solid', G.box(3, 1.6, 3), C(0x3a3230), [x, y, z])
          kit.add('solid', G.box(4.6, 1.4, 1.8), C(0x2a2826), [x, y + 1.6, z])
          kit.add('solid', G.cone(0.9, 2.2, 8).rotateZ(-Math.PI / 2), C(0x2a2826), [x + 2.3, y + 2.3, z])
          kit.add('glow', G.box(2.4, 0.2, 1.2), 0xff6a20, [x, y + 3.02, z])
          this.lampsAt.push([x, y + 3, z])
          break
        case 'still':
          kit.add('solid', G.sphere(1.6, 14, 10), C(0xb07040), [x, y + 1.6, z])
          kit.add('solid', G.cyl(0.25, 0.3, 3, 8), C(0xb07040), [x, y + 2.8, z])
          kit.add('solid', G.torus(1.6, 0.14, Math.PI * 1.5, 14), C(0xb07040), [
            x + 1,
            y + 2.2,
            z,
            0,
            1,
            1,
            1,
            Math.PI / 2,
          ])
          kit.add('glow', G.sphere(0.7, 10, 8), 0x9aff9a, [x, y + 0.6, z + 1.8])
          break
        case 'lens':
          for (let i = 0; i < 3; i++)
            kit.add('solid', G.cyl(0.08, 0.1, 3.2, 5), C(0x8a7a5a), [
              x + Math.cos(i * 2.1) * 0.8,
              y,
              z + Math.sin(i * 2.1) * 0.8,
              0,
              1,
              1,
              1,
              Math.sin(i * 2.1) * 0.25,
              -Math.cos(i * 2.1) * 0.25,
            ])
          kit.add('solid', G.torus(0.6, 0.08, Math.PI * 2, 20), C(0xb09a5a), [x, y + 3.2, z, 0, 1, 1, 1, 1.2])
          kit.add('glass', G.cyl(0.56, 0.56, 0.06, 20).rotateX(Math.PI / 2), 0x8ab0ff, [
            x,
            y + 3.2,
            z,
            0,
            1,
            1,
            1,
            1.2 - Math.PI / 2,
          ])
          break
        case 'bells':
          for (const s of [-1, 1]) kit.add('solid', G.box(0.5, 6, 0.5), C(0xe0dcd0), [x + s * 4, y, z])
          kit.add('solid', G.box(8.8, 0.5, 0.7), C(0xe0dcd0), [x, y + 6, z])
          for (let i = -2; i <= 2; i++)
            kit.add('solid', G.cyl(0.25, 0.55 + Math.abs(i) * -0.06, 0.9, 10), C(0xc0a050), [
              x + i * 1.5,
              y + 4.8,
              z,
            ])
          kit.add('slate', G.gable(9.4, 1.6, 1), C(0x50586a), [x, y + 6.5, z])
          break
        case 'lantern':
          kit.add('solid', G.cyl(0.1, 0.14, 3.6, 6), C(0x3a3028), [x, y, z])
          kit.add('solid', G.box(0.5, 0.6, 0.5), C(0x2a2418), [x, y + 3.6, z])
          kit.add('solid', G.cone(0.42, 0.35, 4), C(0x2a2418), [x, y + 4.2, z])
          break
        case 'beacon':
          break
      }
      const g = kit.build(this.mats)
      if (o.kind === 'lantern' || o.kind === 'beacon') {
        const flame = new THREE.Mesh(
          new THREE.SphereGeometry(o.kind === 'lantern' ? 0.28 : 1.6, 10, 8),
          this.mats.fire,
        )
        const plan = this.world.plans.greyhowe
        const lm = plan.buildings.find((b) => b.kind === 'landmark')
        if (o.kind === 'beacon' && lm) flame.position.set(lm.x, lm.base + lm.h + 1.4, lm.z)
        else flame.position.set(x, y + 3.9, z)
        flame.visible = false
        g.add(flame)
        g.userData.flame = flame
      }
      this.objectMeshes[o.id] = g
      this.scene.add(g)
    }
  }

  // Light or reveal quest objects as the story moves on.
  setObjectState(id, lit) {
    const g = this.objectMeshes[id]
    if (g?.userData.flame) g.userData.flame.visible = lit
  }

  buildLore() {
    const kit = new Kit()
    for (const s of this.world.loreStones) {
      kit.add('solid', G.box(1.1, 2.6, 0.5), C(0x7a7870), [
        s.x,
        s.y - 0.3,
        s.z,
        hash(Math.round(s.x), 1, 1) * 6,
        1,
        1,
        1,
        0,
        0.05,
      ])
      kit.add('glow', G.box(0.7, 1.4, 0.02), 0x9ac8ff, [s.x, s.y + 0.6, s.z + 0.27, 0])
      kit.add('glow', G.box(0.7, 1.4, 0.02), 0x9ac8ff, [s.x, s.y + 0.6, s.z - 0.27, 0])
    }
    this.scene.add(kit.build(this.mats))
  }

  buildNodes() {
    const herb = new THREE.Group()
    const stem = new THREE.CylinderGeometry(0.03, 0.04, 0.7, 4).translate(0, 0.35, 0)
    const bloom = new THREE.IcosahedronGeometry(0.16, 0)
    const ore = new THREE.DodecahedronGeometry(0.8, 0).scale(1, 0.7, 1)
    const crystal = new THREE.OctahedronGeometry(0.3, 0).scale(0.6, 1.4, 0.6)
    const n = this.world.nodes.length
    this.nodeParts = {
      stem: new THREE.InstancedMesh(stem, new THREE.MeshStandardMaterial({ color: 0x3e6a2a }), n * 5),
      bloom: new THREE.InstancedMesh(
        bloom,
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25 }),
        n * 5,
      ),
      ore: new THREE.InstancedMesh(ore, new THREE.MeshStandardMaterial({ color: 0x6a645c, roughness: 0.9 }), n),
      crystal: new THREE.InstancedMesh(
        crystal,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffffff,
          emissiveIntensity: 0.3,
          roughness: 0.2,
        }),
        n * 4,
      ),
    }
    for (const m of Object.values(this.nodeParts)) {
      m.count = 0
      m.castShadow = true
      m.setColorAt(0, new THREE.Color())
      herb.add(m)
    }
    this.scene.add(herb)
  }

  // Show gathering spots near the player that are ready to pick.
  updateNodes(focus, game) {
    const P = this.nodeParts
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const v = new THREE.Vector3()
    const s = new THREE.Vector3(1, 1, 1)
    const col = new THREE.Color()
    let ns = 0
    let nb = 0
    let no = 0
    let nc = 0
    const pulse = 0.9 + Math.sin(shared.time.value * 3) * 0.1
    for (const node of this.world.nodes) {
      if (Math.abs(node.x - focus.x) > 220 || Math.abs(node.z - focus.z) > 220) continue
      if (!game.canPick(node)) continue
      col.set(ITEM_COLOUR[node.item] || 0xffffff)
      if (node.kind === 'herb') {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26
          const r = 0.12 + (i % 2) * 0.14
          e.set(i % 2 ? 0.2 : -0.2, a, 0)
          q.setFromEuler(e)
          m.compose(
            v.set(node.x + Math.cos(a) * r, node.y - 0.05, node.z + Math.sin(a) * r),
            q,
            s.set(1, 0.8 + (i % 3) * 0.2, 1),
          )
          P.stem.setMatrixAt(ns++, m)
          m.compose(
            v.set(
              node.x + Math.cos(a) * (r + 0.1),
              node.y + 0.62 + (i % 3) * 0.12,
              node.z + Math.sin(a) * (r + 0.1),
            ),
            q,
            s.setScalar(pulse),
          )
          P.bloom.setMatrixAt(nb, m)
          P.bloom.setColorAt(nb++, col)
        }
      } else {
        e.set(0, node.x, 0)
        q.setFromEuler(e)
        m.compose(v.set(node.x, node.y + 0.1, node.z), q, s.set(1, 1, 1))
        P.ore.setMatrixAt(no, m)
        P.ore.setColorAt(no++, new THREE.Color(0x6a645c))
        for (let i = 0; i < 4; i++) {
          e.set((i - 1.5) * 0.3, i * 1.6, (i % 2) * 0.3)
          q.setFromEuler(e)
          m.compose(
            v.set(node.x + Math.cos(i * 1.6) * 0.4, node.y + 0.55, node.z + Math.sin(i * 1.6) * 0.4),
            q,
            s.setScalar(0.8 + (i % 2) * 0.4),
          )
          P.crystal.setMatrixAt(nc, m)
          P.crystal.setColorAt(nc++, col)
        }
      }
    }
    P.stem.count = ns
    P.bloom.count = nb
    P.ore.count = no
    P.crystal.count = nc
    for (const M of Object.values(P)) {
      M.instanceMatrix.needsUpdate = true
      if (M.instanceColor) M.instanceColor.needsUpdate = true
      M.computeBoundingSphere()
    }
  }
}
