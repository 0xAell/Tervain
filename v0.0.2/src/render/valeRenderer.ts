import { Atlas } from '../../../src/isometric/atlas'
import { Scene, type SceneCast } from '../../../src/isometric/scene'
import type { Valley } from '../../../src/isometric/simulation'
import type { Stamp } from '../../../src/isometric/reflections'
import { groundProject, supportHeight } from '../../../src/isometric/relief'
import { CONTACT_TIME, type Contact } from '../../../src/isometric/fieldcraft'
import { drawBootDust } from '../../../src/isometric/fieldEffects'
import { wetPoint } from '../../../src/isometric/water'
import { BOSS, PLAYER, ZONE } from '../sim/content'
import { enemyAttackTiming, enemyMeleeThreat, type Enemy, type Sim, type SimEvent } from '../sim/sim'
import { combatHero, enemyStamp, prepareCombatArt } from './valeCombatArt'

type Point = { x: number; z: number }
type Wave = Point & { born: number; kind: 'nova' | 'slam' | 'cleave' | 'dodge'; direction: number; radius: number }
const travel = (a: Point | undefined, b: Point, t: number): Point =>
  !a || t === 1 || Math.hypot(a.x - b.x, a.z - b.z) > 8 ? b
    : { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }

// A world-space arc follows the same bearing, ground height, range and spread as its hit test.
function sector(ctx: CanvasRenderingContext2D, at: Point, radius: number, angle: number, half: number,
  color: string, progress: number, ox: number, oy: number) {
  const circle = half >= Math.PI
  ctx.save()
  ctx.beginPath()
  const foot = groundProject(at)
  if (!circle) ctx.moveTo(Math.round(foot.x) + ox, Math.round(foot.y) + oy)
  for (let i = 0; i <= 24; i++) {
    const a = angle - half + 2 * half * i / 24
    const end = groundProject({ x: at.x + Math.sin(a) * radius, z: at.z + Math.cos(a) * radius })
    if (circle && i === 0) ctx.moveTo(Math.round(end.x) + ox, Math.round(end.y) + oy)
    else ctx.lineTo(Math.round(end.x) + ox, Math.round(end.y) + oy)
  }
  ctx.closePath()
  ctx.fillStyle = color; ctx.globalAlpha = 0.06 + 0.12 * progress; ctx.fill()
  ctx.strokeStyle = color; ctx.globalAlpha = 0.40 + 0.44 * progress
  ctx.lineWidth = 1; ctx.stroke()
  ctx.restore()
}

function warning(ctx: CanvasRenderingContext2D, e: Enemy, s: Sim, ox: number, oy: number) {
  const timing = enemyAttackTiming(e, s)
  const progress = Math.min(1, e.t / timing.windup)
  const direction = Math.atan2(e.lockX, e.lockZ)
  const color = e.kind === 'barrow' ? '#f99e74' : '#ffd088'
  if (e.attack === 'slam') {
    sector(ctx, e, BOSS.slamRadius, 0, Math.PI, color, progress, ox, oy)
  } else if (e.attack === 'rush') {
    sector(ctx, e, BOSS.rushActive * BOSS.rushSpeed + e.def.radius, Math.atan2(e.lockX, e.lockZ),
      BOSS.rushTelegraphHalfDeg * Math.PI / 180, color, progress, ox, oy)
  } else if (e.attack === 'bolt' || e.attack === 'volley') {
    const angle = Math.atan2(e.lockX - e.x, e.lockZ - e.z)
    const radius = Math.max(3, Math.min(11, Math.hypot(e.lockX - e.x, e.lockZ - e.z)))
    sector(ctx, e, radius, angle, e.attack === 'volley' ? BOSS.volleySpreadDeg * Math.PI / 360 : 0.055,
      '#dba7c5', progress, ox, oy)
  } else {
    const shape = enemyMeleeThreat(e)
    sector(ctx, e, shape.range, direction, shape.halfAngle, color, progress, ox, oy)
  }
}

export class ValeRenderer {
  private canvas = document.createElement('canvas')
  private scene?: Scene
  private valley?: Valley
  private loading?: Promise<void>
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private viewedFeet?: Point
  private prevHero?: Point
  private prevEnemies = new Map<number, Point>()
  private prevBolts = new Map<number, Point>()
  private contacts: Contact[] = []
  private waves: Wave[] = []
  private aim?: Point
  private zoom = 1
  private lastSim?: Sim
  private enemyPins: Stamp[] = []
  private heroKey = ''
  private relicKey: string | null = null
  private bolts = 0
  private effects = 0
  private parryFeedback = -Infinity
  private displaySimTime = 0

  constructor(container: HTMLElement) {
    this.canvas.style.cssText = 'position:absolute;image-rendering:pixelated;pointer-events:auto;'
    this.canvas.setAttribute('aria-label', 'Bellwether Vale')
    container.appendChild(this.canvas)
    this.canvas.addEventListener('wheel', e => {
      e.preventDefault()
      this.zoom = Math.max(0.75, Math.min(1.6, this.zoom * Math.exp(-e.deltaY * 0.001)))
      this.scene?.setZoom(this.zoom)
    }, { passive: false })
  }
  preloadAssets(): Promise<void> {
    return this.loading ??= Atlas.load().then(atlas => {
      prepareCombatArt(atlas)
      this.scene = new Scene(this.canvas, atlas)
      this.scene.setZoom(this.zoom)
    })
  }
  setValley(valley: Valley) {
    this.valley = valley
    this.prevHero = undefined
    this.prevEnemies.clear(); this.prevBolts.clear()
    this.contacts.length = 0; this.waves.length = 0
    this.enemyPins.length = 0
    this.parryFeedback = -Infinity
    this.scene?.resetCamera()
  }
  drawMap(canvas: HTMLCanvasElement) {
    if (this.valley && this.scene) this.scene.drawMap(canvas, this.valley)
  }
  beforeTick(s: Sim) {
    this.prevHero = { x: s.px, z: s.pz }
    this.prevEnemies.clear(); this.prevBolts.clear()
    for (const e of s.enemies) this.prevEnemies.set(e.id, { x: e.x, z: e.z })
    for (const p of s.projs) this.prevBolts.set(p.id, { x: p.x, z: p.z })
  }
  setAimMarker(at: Point | null) { this.aim = at ?? undefined }
  groundPoint(x: number, y: number): Point | null {
    if (!this.scene) return null
    // Hitting a visible figure's torso aims at its feet, just as clicking its footprint would.
    const scale = this.canvas.getBoundingClientRect().width / this.canvas.width
    for (let i = this.enemyPins.length - 1; i >= 0; i--) {
      const pin = this.enemyPins[i]!, p = this.scene.screenAt(pin)
      const dh = (p.y - y) / scale
      if (Math.abs(x - p.x) < pin.width * scale * 0.27 && dh > 0 && dh < pin.width * 0.94) return pin
    }
    return this.scene.pointAt(x, y)
  }
  worldToScreen(x: number, y: number, z: number) {
    return this.scene?.screenAt({ x, z }, y) ?? { x: -1000, y: -1000 }
  }
  onEvents(events: SimEvent[], s: Sim) {
    const born = this.valley?.time ?? 0
    for (const ev of events) {
      const at = { x: ev.x ?? s.px, z: ev.z ?? s.pz }
      if (ev.t === 'parry') this.parryFeedback = s.time
      if (ev.t === 'dodge' || ev.t === 'nova' || ev.t === 'cleave' || ev.t === 'slam') {
        this.waves.push({ ...at, kind: ev.t, born, radius: ev.t === 'slam' ? BOSS.slamRadius : s.cls.skillRange,
          direction: Math.atan2(s.faceX, s.faceZ) })
      }
      if (!['hit', 'playerHit', 'parry', 'projHit', 'reflect', 'kill'].includes(ev.t)) continue
      this.contacts.push({ ...at, born, height: supportHeight(at) + 2,
        dx: s.faceX, dz: s.faceZ, actorId: ev.t === 'playerHit' ? 'player' : String(ev.id),
        kind: ev.t === 'parry' || ev.t === 'reflect' ? 'parry' : ev.t === 'playerHit' ? 'body' : s.cls.melee ? 'blade' : 'focused',
        heavy: (ev.n ?? 0) > 20, defeated: ev.t === 'kill' })
    }
  }
  private cast(s: Sim, valley: Valley, scene: Scene, alpha: number): SceneCast {
    const feet = travel(this.prevHero, { x: s.px, z: s.pz }, alpha)
    const walking = valley.walk || !!this.prevHero && Math.hypot(s.px - this.prevHero.x, s.pz - this.prevHero.z) > 0.001
    const hero = combatHero(s, valley, scene.atlas, feet, walking, s.time - this.parryFeedback, this.reduced.matches)
    const stamps: Stamp[] = []
    if (s.dodgeT >= 0 && !this.reduced.matches) {
      const fade = Math.max(0, 1 - s.dodgeT / PLAYER.dodgeTime)
      for (let i = 2; i >= 1; i--) {
        stamps.push({
          ...hero,
          x: feet.x - s.dodgeDX * i * 0.34,
          z: feet.z - s.dodgeDZ * i * 0.34,
          hero: false,
          tint: '#b8c9ba',
          alpha: (0.22 - i * 0.06) * fade,
          reflect: false,
          wakeId: undefined,
        })
      }
    }
    const telegraphs: Enemy[] = []
    let opponent: Stamp | undefined
    let nearest = 16
    this.enemyPins.length = 0
    for (const e of s.enemies) {
      if (Math.abs(e.x - feet.x) + Math.abs(e.z - feet.z) > 190) continue
      const stamp = enemyStamp(e, s, travel(this.prevEnemies.get(e.id), e, alpha), this.reduced.matches)
      if (!stamp) continue
      stamps.push(stamp)
      if (e.state !== 'dead') {
        this.enemyPins.push(stamp)
        const distance = Math.hypot(e.x - feet.x, e.z - feet.z)
        if (distance < nearest) { nearest = distance; opponent = stamp }
      }
      if (e.state === 'windup') telegraphs.push(e)
    }
    this.enemyPins.sort((a, b) => a.x + a.z - b.x - b.z)
    for (const shrine of ZONE.shrines) {
      if (Math.hypot(feet.x - shrine.x, feet.z - shrine.z) > 70) continue
      // A mossy waystone carries a votive light at each rest stop.
      stamps.push({ ...shrine, key: 'marker', width: 13 })
      if (s.checkpoint === shrine.id) stamps.push({ x: shrine.x + 0.01, z: shrine.z + 0.01,
        key: 'furniture_candle', width: 5, lift: 8, reflect: false })
    }
    for (const p of s.projs) {
      const at = travel(this.prevBolts.get(p.id), p, alpha)
      const key = p.from === 'player' ? 'ford-ice' : 'ford-ember'
      const speed = Math.hypot(p.vx, p.vz) || 1
      if (!this.reduced.matches) {
        for (let i = 2; i > 0; i--) stamps.push({ x: at.x - p.vx / speed * i * 0.32, z: at.z - p.vz / speed * i * 0.32,
          key, width: 5 - i, lift: 15, anchor: 0.5, alpha: 0.65 - i * 0.15, reflect: false })
      }
      stamps.push({ ...at, key, width: 6, lift: 15, anchor: 0.5, reflect: false })
    }
    const id = s.inventory.equipped.relic
    this.relicKey = id && !s.dead ? 'relic-' + id : null
    if (this.relicKey) {
      const crown = id === 'barrow-crown'
      stamps.push({ x: feet.x + 0.018, z: feet.z + 0.018, key: this.relicKey,
        width: crown ? 10 : 5, lift: crown ? 32 : 20, reflect: false })
    }
    const now = valley.time
    this.contacts = this.contacts.filter(h => now - h.born < CONTACT_TIME)
    this.waves = this.waves.filter(w => now - w.born < 0.32)
    for (const contact of this.contacts) stamps.push({ ...contact, key: 'field_arrow', width: 1,
      elevation: contact.height, contact, reflect: false })
    this.heroKey = hero.key; this.bolts = s.projs.length; this.effects = this.contacts.length + this.waves.length
    return { hero: { ...hero, hero: true }, opponent, stamps, impact: this.contacts.at(-1), drawGround: (ctx, ox, oy) => {
      if (s.bossState === 'active') {
        const b = ZONE.arenaBounds
        // As the player nears a sealed edge of the ford, trace its position over the actual relief.
        const edges = [[b.x0, b.z0, b.x1, b.z0, feet.z - b.z0], [b.x0, b.z1, b.x1, b.z1, b.z1 - feet.z],
          [b.x0, b.z0, b.x0, b.z1, feet.x - b.x0], [b.x1, b.z0, b.x1, b.z1, b.x1 - feet.x]] as const
        ctx.save()
        for (const [x0, z0, x1, z1, distance] of edges) {
          if (distance > 5 || distance < -1) continue
          ctx.globalAlpha = Math.max(0.12, 0.8 - Math.max(0, distance) / 7)
          for (let i = 0; i <= 30; i++) {
            const t = i / 30
            const peg = groundProject({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t })
            const top = this.reduced.matches ? 2 : Math.round(2 + Math.sin(i * 2 + s.time * 5))
            ctx.fillStyle = '#efbd88'; ctx.fillRect(Math.round(peg.x) + ox, Math.round(peg.y) + oy - top, 2, top)
          }
        }
        ctx.restore()
      }
      for (const e of telegraphs) warning(ctx, e, s, ox, oy)
      for (const wave of this.waves) {
        const age = Math.max(0, now - wave.born), t = Math.min(1, age / 0.32)
        if (wave.kind === 'dodge') {
          if (!this.reduced.matches) {
            const foot = groundProject(wave)
            drawBootDust(ctx, foot.x + ox, foot.y + oy, age, !!wetPoint(wave.x, wave.z))
          }
        } else {
          sector(ctx, wave, wave.radius * (this.reduced.matches ? 1 : 0.3 + 0.7 * t), wave.direction,
            wave.kind === 'cleave' ? 1.45 : Math.PI, wave.kind === 'nova' ? '#dcfaec' : '#eccd88', 1 - t, ox, oy)
        }
      }
      if (this.aim && s.atk === 'idle' && Math.hypot(this.aim.x - feet.x, this.aim.z - feet.z) < 45) {
        const at = groundProject(this.aim)
        const ax = Math.round(at.x) + ox, ay = Math.round(at.y) + oy
        ctx.save(); ctx.fillStyle = '#f4deb3'; ctx.globalAlpha = 0.72
        ctx.fillRect(ax - 3, ay, 2, 1); ctx.fillRect(ax + 2, ay, 2, 1)
        ctx.fillRect(ax - 1, ay - 1, 3, 1); ctx.fillRect(ax - 1, ay + 1, 3, 1)
        ctx.restore()
      }
    } }
  }
  sync(s: Sim, dt: number, _now: number, alpha = 1) {
    if (!this.scene || !this.valley) return
    if (this.lastSim !== s || this.viewedFeet && Math.hypot(s.px - this.viewedFeet.x, s.pz - this.viewedFeet.z) > 12) {
      this.scene.resetCamera()
      this.prevHero = undefined
      this.contacts.length = 0; this.waves.length = 0
      this.lastSim = s
    }
    this.viewedFeet = { x: s.px, z: s.pz }
    this.displaySimTime = s.time
    const actors = this.valley.room ? undefined : this.cast(s, this.valley, this.scene, alpha)
    if (!actors) { this.enemyPins.length = 0; this.heroKey = 'interior'; this.relicKey = null; this.bolts = 0; this.effects = 0 }
    this.scene.render(this.valley, dt, undefined, actors)
  }
  debugWorld() {
    const water = this.scene?.waterView
    return { renderer: 'Bellwether Vale', heroKey: this.heroKey, relicKey: this.relicKey,
      enemies: this.enemyPins.map(e => e.key), bolts: this.bolts, effects: this.effects,
      heroDrawn: this.scene?.heroDrawn ?? false, draws: this.scene?.lastDraws ?? 0,
      room: this.valley?.roomKey, waterBackend: water?.accelerated ? 'WebGL2' : 'Canvas2D',
      hasWater: water?.visible ?? false, reflections: water?.reflections ?? 0, wakes: water?.wakes ?? 0,
      perfectParry: this.displaySimTime - this.parryFeedback < PLAYER.parryStagger }
  }
}
