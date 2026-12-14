import * as T from 'three'
import {
  islands,
  home,
  terrain,
  deckY,
  dist,
  point,
  local,
  polar,
  clamp,
  turn,
  TAU,
  mix,
  random,
  plans,
  shoals,
  race,
} from './world.js'
import { Paint, put, group, sails, gold, light, ivory, red } from './paint.js'
import { mallow, sailor, ray, building } from './life.js'
import { landscape, token, noteColors } from './coast.js'
import { ocean } from './tides.js'
import { harbor, tackle } from './harbor.js'

const v = new T.Vector3(),
  q = new T.Vector3()
const pale = new T.Color(0xfff3df),
  cool = new T.Color(0xbec0ff)
const afternoon = new T.Color(0xb7e6eb),
  twilight = new T.Color(0x7d87c3)
function halo(r, w, c) {
  const o = new T.Mesh(
    new T.RingGeometry(r - w, r, 64),
    new T.MeshBasicMaterial({
      color: c,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  )
  o.rotation.x = -Math.PI / 2
  return o
}
function waterY(g, p) {
  return g.water + 0.11 * Math.sin(p.x * 0.62 + p.z * 0.21 + g.s.time * 1.44)
}
function baseHeight(g, p) {
  if (g.ship) return g.water + 0.22
  if (g.deck) return deckY(p.x, p.z)
  return Math.max(g.water - 0.68, terrain(g.current, p.x, p.z))
}
function cutaway() {
  const mask = { value: new T.Vector4() }
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.cut = mask
    shader.fragmentShader =
      'uniform vec4 cut;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
      #include <clipping_planes_fragment>
      if(gl_FragCoord.w*cut.z>1.0){
        vec2 d=(gl_FragCoord.xy-cut.xy)*vec2(1.,.86);
        float cover=1.-smoothstep(.33*cut.w,cut.w,length(d));
        if(fract(dot(floor(gl_FragCoord.xy),vec2(.25,.5)))<cover) discard;
      }`,
      )
  }
  return { mask, mat }
}
export class View {
  constructor(canvas) {
    this.canvas = canvas
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    }))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const scene = (this.scene = new T.Scene())
    scene.background = afternoon
    scene.fog = new T.Fog(afternoon, 44, 175)
    const camera = (this.camera = new T.PerspectiveCamera(42, 1, 0.22, 580))
    this.hemi = new T.HemisphereLight(0xfff8e1, 0xabbdcd, 1.86)
    scene.add(this.hemi)
    this.sun = new T.DirectionalLight(0xffe0ac, 2.18)
    const sun = this.sun
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 8, far: 160 })
    sun.shadow.mapSize.set(1536, 1536)
    sun.shadow.normalBias = 0.047
    sun.shadow.bias = -0.00031
    sun.shadow.radius = 2
    scene.add(sun, sun.target)
    this.ocean = ocean(scene)
    this.cut = cutaway()
    this.anim = []
    this.objects = []
    this.spinners = []
    this.sites = []
    this.shell = group(scene)
    this.swim = mallow(this.shell)
    this.harbor = harbor(scene, this.shell)
    this.tackle = tackle(scene, this.shell)
    this.buildings = plans.map((p, n) => {
      const s = [0.48, 1, 1, 0.6][n]
      const mesh = put(this.shell, building(n), p.x, deckY(p.x, p.z) - 0.05, p.z, s, -0.36)
      mesh.material = this.cut.mat
      if (!n) this.spinners.push(put(mesh, sails(), 0, 6.58, 2.21, 0.74))
      return mesh
    })
    for (const i of [...islands, home]) {
      const root = i === home ? this.shell : group(scene)
      if (i !== home) this.sites.push({ root, i })
      landscape(root, i, this.spinners).material = this.cut.mat
      for (const o of i.objects) {
        const npc = o.kind === 'npc' || o.kind === 'merchant' ? sailor(root, o.who) : null
        const obj = npc?.root ?? put(root, token(o))
        const y = i === home ? deckY(o.x, o.z) : terrain(i, o.x, o.z)
        obj.position.set(o.x, y, o.z)
        if (i === home && npc) obj.rotation.y = o.x > 0 ? -0.94 : 1.14
        this.objects.push({ obj, o, npc, y })
      }
    }
    const library = {}
    this.drift = shoals.map((o) => {
      if (!library[o.kind]) library[o.kind] = token(o)
      return { o, obj: put(scene, library[o.kind].clone(), o.x, 0, o.z, 1.4) }
    })
    this.hero = sailor(scene)
    this.focus = new T.Vector3()
    this.yaw = 0
    this.pitch = 0.73
    this.zoom = 1
    this.radius = 46
    this.aim = null
    this.hover = null
    this.cursor = put(scene, halo(1, 0.07, 0xffea80))
    this.select = put(scene, halo(1, 0.053, 0xffffff))
    this.defense = put(scene, halo(1, 0.026, 0x6bf6ff))
    this.arena = put(scene, halo(11.88, 0.18, gold))
    this.buoy = put(scene, halo(6, 0.43, gold))
    this.enemies = new Map()
    this.raycaster = new T.Raycaster()
    this.effects = []
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false }
    this.lastBoatYaw = undefined
    this.boatTurnRate = 0
    this.resize()
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.max(1, Math.sqrt(2700000 / (w * h)))))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  world(g, p, at = g.s.at, y = 0) {
    if (at === -1) return this.shell.localToWorld(new T.Vector3(p.x, deckY(p.x, p.z) + y, p.z))
    return new T.Vector3(
      p.x,
      (at === -2 ? g.water + 0.26 : Math.max(terrain(islands[at], p.x, p.z), g.water + 0.04)) + y,
      p.z,
    )
  }
  project(pos) {
    const d = v.copy(pos).project(this.camera)
    return { x: (d.x + 1) * innerWidth * 0.5, y: (1 - d.y) * innerHeight * 0.5, behind: d.z > 1 }
  }
  draw(g, t, dt, title) {
    const { scene, camera, shell, sun } = this,
      s = g.s,
      p = g.actor,
      boat = s.boat
    const l = g.tide,
      reduced = !!this.reduced.matches,
      drift = reduced ? 0 : Math.sin(t * 0.97)
    const activeBoatYaw = title ? -0.13 + (reduced ? 0 : 0.08 * Math.sin(t * 0.28)) : boat.yaw
    if (this.lastBoatYaw !== undefined && dt > 0.0005 && !title) {
      const rawTurn = turn(this.lastBoatYaw, activeBoatYaw) / dt
      this.boatTurnRate = mix(this.boatTurnRate, clamp(rawTurn, -2.5, 2.5), 1 - Math.exp(-dt * 8))
    } else {
      this.boatTurnRate = mix(this.boatTurnRate, 0, 1 - Math.exp(-dt * 8))
    }
    this.lastBoatYaw = activeBoatYaw
    const activeSpeed = g.ship ? g.speed : s.piloted ? 16 : 0
    const turnRoll = reduced ? 0 : clamp(-this.boatTurnRate * 0.022 * clamp(activeSpeed / 14, 0, 1), -0.045, 0.045)
    shell.position.set(boat.x, g.water + 0.14 * drift, boat.z)
    shell.rotation.set(
      reduced ? 0 : 0.013 * Math.sin(t * 0.96) - clamp(activeSpeed / 18, 0, 1) * 0.012,
      activeBoatYaw,
      (reduced ? 0 : 0.017 * Math.sin(t * 0.84)) + turnRoll,
      'YXZ',
    )
    shell.updateMatrixWorld()
    this.swim(t, activeSpeed, this.boatTurnRate, reduced)
    this.buildings.forEach((b, j) => (b.visible = s.built[j]))
    const pos = this.world(g, p)
    const onFoot = !g.ship
    const hero = this.hero
    if (this.previousAt !== s.at) {
      if (this.previousAt !== undefined && Math.max(this.previousAt, s.at) >= 0 && this.initialized) {
        this.flight = { start: hero.root.position.clone(), age: 0 }
      }
      this.previousAt = s.at
    }
    if (g.ship) {
      hero.root.position.copy(this.world(g, { x: 0.05, z: 4.86 }, -1))
      hero.root.rotation.y = shell.rotation.y
    } else {
      hero.root.position.copy(pos)
      if (!g.deck) hero.root.position.y = baseHeight(g, p)
      hero.root.rotation.y = p.yaw + (g.deck ? boat.yaw : 0)
    }
    hero.pose(t, g.stride, onFoot && g.speed > 0.52, onFoot && g.dash > 0, {
      reduced,
      strike: onFoot && g.strike > 0,
      fishing: !!g.fishing,
      splash: !!g.fishing?.splash,
      talking: !!g.dialog,
    })
    if (this.flight) {
      const f = this.flight
      f.age = Math.min(1, f.age + dt * 1.44)
      const a = Math.sin(Math.PI * f.age)
      hero.root.position.lerp(f.start, 1 - f.age * f.age * (3 - 2 * f.age))
      hero.root.position.y += a * 6.5
      hero.root.rotation.x = -a * 0.31
      if (f.age >= 1) this.flight = null
    }
    const target = pos.clone()
    target.y += g.ship ? 2.93 : 1.35
    if (this.flight) target.lerp(hero.root.position, 0.65)
    let elevation = g.ship ? 0.68 : 0.82
    let radius = (g.ship ? 46 : g.deck ? 15.7 : 22) * this.zoom
    if (g.battle) radius = Math.max(36, radius)
    if (this.flight) radius = Math.max(radius, 35)
    let heading = this.yaw
    const aspect = camera.aspect
    if (title) {
      heading = 0.78
      elevation = 0.298
      radius = aspect > 1.16 ? Math.max(33, 53 / aspect) : Math.max(36, 37 / aspect)
      if (aspect > 1.16) {
        target.x -= radius * aspect * 0.132 * Math.cos(heading)
        target.z += radius * aspect * 0.132 * Math.sin(heading)
      }
      target.y += aspect > 1.16 ? -0.91 : radius * 0.058
    } else radius *= Math.max(1, Math.min(1.68, 0.93 / aspect))
    const k = this.initialized ? 1 - Math.exp(-dt * (title ? 8 : 4.8)) : 1
    this.focus.lerp(target, onFoot && this.wasFoot && this.initialized ? 1 - Math.exp(-dt * 12) : k)
    this.radius = mix(this.radius, radius, k)
    this.pitch = mix(this.pitch, elevation, k)
    this.rot = (this.rot ?? heading) + turn(this.rot ?? heading, heading) * (1 - Math.exp(-dt * 14))
    this.initialized = true
    this.wasFoot = onFoot
    const r = this.radius * Math.cos(this.pitch)
    camera.position
      .copy(this.focus)
      .add(v.set(Math.sin(this.rot) * r, this.radius * Math.sin(this.pitch), Math.cos(this.rot) * r))
    camera.lookAt(this.focus)
    camera.updateMatrixWorld()
    scene.fog.color.copy(afternoon).lerp(twilight, l)
    sun.color.copy(pale).lerp(cool, l)
    sun.intensity = 2.29 - l * 0.33
    this.hemi.color.copy(pale).lerp(cool, l)
    this.hemi.intensity = 1.78 - l * 0.21
    sun.target.position.copy(this.focus).round()
    sun.position.copy(sun.target.position).add(v.set(-37, 61, 28))
    this.ocean(g, camera, t)
    for (const { root, i } of this.sites) root.visible = dist(camera.position, i) < 186 + i.r
    for (const spinner of this.spinners) spinner.rotation.z = reduced ? 0 : t * 0.79
    for (const entry of this.objects) {
      const { obj, o, npc } = entry
      const d = dist(camera.position, o)
      obj.visible = g.active(o) && (o.site === -1 || d < 80)
      if (!obj.visible) continue
      if (npc) {
        const service = o.kind === 'merchant'
        const nearHero = o.site === s.at && dist(p, o) < 6
        const working = service && dist(g.actor, o) > 3.4 && !g.dialog
        const talking = g.dialog?.who === o.who
        const greeting = !talking && !working && nearHero && dist(p, o) < 4.4 && g.speed > 0.2
        const pace = reduced ? 0 : Math.sin(t * 0.98 + o.who)
        if (service) {
          obj.position.x = mix(obj.position.x, o.x + (working && !reduced ? 0.54 * pace : 0), 1 - Math.exp(-dt * 5))
          if (working && !reduced) obj.rotation.y = Math.cos(t * 0.98 + o.who) * 1.4
        }
        npc.pose(t + o.who * 4, pace * 1.25, working && !reduced && Math.abs(Math.cos(t * 0.98 + o.who)) > 0.35, false, {
          reduced,
          talking,
          greeting,
          working: working && !reduced,
        })
        if (nearHero)
          obj.rotation.y += turn(obj.rotation.y, Math.atan2(p.x - o.x, p.z - o.z)) * (1 - Math.exp(-dt * 6))
      }
      if (o.kind === 'cat') {
        const nearCat = o.site === s.at && dist(p, o) < 3.6
        if (nearCat) {
          obj.rotation.y += turn(obj.rotation.y, Math.atan2(p.x - o.x, p.z - o.z)) * (1 - Math.exp(-dt * 7))
          obj.scale.y = reduced ? 1 : 1 + 0.045 * Math.sin(t * 5.2)
        } else {
          obj.rotation.y = reduced ? 0.22 : 0.45 * Math.sin(t * 0.78) + 0.22
          obj.scale.y = reduced ? 1 : 1 + 0.022 * Math.sin(t * 2.3)
        }
      }
      if (o.kind === 'note' && !reduced) obj.rotation.y = t
      if (o.kind === 'final' || o.kind === 'fight') {
        obj.position.y = mix(
          obj.position.y,
          g.battle && s.at === o.site ? entry.y - 6 : entry.y,
          1 - Math.exp(-dt * 6),
        )
      }
    }
    for (const { o, obj } of this.drift) {
      obj.visible = dist(camera.position, o) < 85 && !(s.harvest[o.id] > s.time)
      if (obj.visible) {
        obj.position.y = waterY(g, o) + (reduced ? 0 : Math.sin(o.x + t * 2) * 0.08)
        obj.rotation.set(reduced ? 0 : 0.08 * Math.sin(t * 1.4 + o.x), o.x, reduced ? 0 : 0.08 * Math.sin(t + o.z))
      }
    }
    const goal = g.goal()
    this.cursor.visible = !!goal.obj && g.active(goal.obj) && !title
    if (this.cursor.visible) {
      this.cursor.position.copy(this.world(g, goal.p, s.at, 0.145))
      this.cursor.scale.setScalar(1.25 + 0.16 * Math.sin(t * 3))
    }
    this.select.visible = !!this.hover && !title
    if (this.hover) {
      this.select.position.copy(this.world(g, this.hover, s.at, 0.18))
      this.select.scale.setScalar(g.ship ? this.hover.r : 1.03)
    }
    this.buoy.visible = !!g.event
    if (g.event) this.buoy.position.copy(this.world(g, race[g.event.idx], -2, 0.24))
    this.updateEncounter(g, t, reduced)
    this.playFX(g, t, dt)
    this.harbor(g, t, dt, this.focus)
    this.tackle(g, t, this.hero.root, reduced)
    const pp = hero.root.position.clone()
    pp.y += 1.09
    const screen = this.project(pp),
      ratio = this.renderer.getPixelRatio()
    this.cut.mask.value.set(
      screen.x * ratio,
      (innerHeight - screen.y) * ratio,
      onFoot ? -pp.applyMatrix4(camera.matrixWorldInverse).z - 0.99 : 0,
      ratio * innerHeight * clamp(3.1 / this.radius, 0.12, 0.24),
    )
    this.renderer.render(scene, camera)
  }
  pointer(g, x, y) {
    const ray = this.raycaster
    ray.setFromCamera({ x: (x * 2) / innerWidth - 1, y: 1 - (y * 2) / innerHeight }, this.camera)
    const look = ray.ray
    const items = []
    if (!g.ship && !g.battle) {
      for (const { o, obj } of this.objects) {
        if (o.site !== g.s.at || !obj.visible || !g.active(o)) continue
        const hits = ray.intersectObject(o.station !== undefined ? this.buildings[o.station] : obj, true)
        if (hits.length) items.push({ o, d: hits[0].distance })
        else {
          const screen = this.project(this.world(g, o, o.site, 0.93))
          const d = Math.hypot(x - screen.x, y - screen.y)
          if (d < 26 && !screen.behind) items.push({ o, d: d + 80 })
        }
      }
    }
    const plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
      p = new T.Vector3()
    plane.constant = g.deck ? -this.shell.position.y - 3.56 : -g.water
    if (!look.intersectPlane(plane, p)) return {}
    if (g.ship) {
      for (const i of islands) if (dist(i, p) < i.r * 1.28) return { obj: i, p }
    } else if (g.deck) this.shell.worldToLocal(p)
    else
      for (let j = 0; j < 3; j++) {
        plane.constant = -Math.max(g.water, terrain(g.current, p.x, p.z))
        look.intersectPlane(plane, p)
      }
    return { obj: items.sort((a, b) => a.d - b.d)[0]?.o, p: point(p.x, p.z) }
  }
  updateEncounter(g, t, reduced = false) {
    this.defense.visible = this.arena.visible = !!g.battle
    if (g.battle) {
      this.defense.position.copy(this.world(g, g.actor, g.s.at, 0.18))
      this.defense.scale.setScalar(g.reachPulse)
      this.defense.material.opacity = g.battle.pulse ? 0.18 : 0.89
      this.defense.material.color.setHex(g.strike ? 0xffb32a : 0x6bf6ff)
      this.arena.position.copy(this.world(g, g.current, g.s.at, 0.38))
      this.arena.material.opacity = 0.6
    }
    const live = g.battle?.enemies ?? []
    for (const [id, e] of this.enemies)
      if (!live.some((b) => b.id === id)) {
        this.scene.remove(e.root)
        e.actor.dispose()
        e.strip.geometry.dispose()
        e.strip.material.dispose()
        this.enemies.delete(id)
      }
    for (const b of live) {
      if (!this.enemies.has(b.id)) {
        const root = group(this.scene),
          actor = ray(b.leader)
        put(root, actor.root, 0, 0, 0, b.leader ? 1.65 : 1)
        const strip = put(
          root,
          new T.Mesh(
            new T.BoxGeometry(b.leader ? 3.8 : 2.1, 0.041, 16),
            new T.MeshBasicMaterial({ color: red, transparent: true, opacity: 0.42 }),
          ),
          0,
          0,
          8,
        )
        this.enemies.set(b.id, { root, actor, strip })
      }
      const { root, actor, strip } = this.enemies.get(b.id)
      root.position.copy(this.world(g, b, g.s.at, 0.22))
      root.rotation.y = b.yaw
      actor.pose(t, b.phase, b.id, reduced)
      strip.visible = b.phase === 'aim'
      strip.position.y = 2.52 - root.position.y
      strip.material.opacity = reduced ? 0.48 : 0.38 + 0.18 * Math.sin(t * 19)
    }
  }
  effect(e, g) {
    const ring = halo(
      1,
      e.name === 'tide' ? 0.025 : 0.094,
      e.name === 'hurt' ? red : e.name === 'spark' ? gold : 0xb0fffc,
    )
    this.scene.add(ring)
    ring.position.copy(this.world(g, e.p, e.at, 0.31))
    this.effects.push({ ring, e, age: 0 })
  }
  playFX(g, t, dt) {
    this.effects = this.effects.filter((f) => {
      const { ring, e } = f
      f.age += dt * (e.name === 'tide' ? 0.54 : 2.06)
      if (f.age >= 1) {
        this.scene.remove(ring)
        ring.geometry.dispose()
        ring.material.dispose()
        return false
      }
      ring.scale.setScalar(e.r * (1 - (1 - f.age) ** 2))
      ring.material.opacity = 1 - f.age
      if (e.name === 'tide') ring.position.y = g.water + 0.29
      return true
    })
  }
}
