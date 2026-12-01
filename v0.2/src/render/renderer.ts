// Three.js view layer. Reads sim state each frame; never mutates gameplay.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Rng } from '../sim/rng'
import { ZONE, BOSS, ELITE, PLAYER } from '../sim/content'
import {
  ENEMY_MELEE_HALF_ANGLE, enemyAttackTiming, enemyMeleeThreat,
  type Sim, type SimEvent, type Enemy, type EnemyState,
} from '../sim/sim'
import { Vfx } from './vfx'
import { Avatar, preloadAvatars, type AvatarKind } from './avatar'
import { EnvKit } from './environment'

const COL = {
  fog: 0x142534,
  waterDeep: 0x14293c,
  stone: 0x6e7984,
  stoneDark: 0x555f69,
  bone: 0xb7b09b,
  amber: 0xffb35c,
  cyan: 0x6fe3d4,
  huskBody: 0x5b6a5c,
  wardenBody: 0x49546a,
  barrowBody: 0x3e4654,
  brass: 0x77653a,
  blood: 0xc2453a,
}

function mat(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.04, ...opts })
}
function box(w: number, h: number, d: number, m: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  return mesh
}

// ---- enemy kind -> GLB avatar + attack-clip mapping (view-only; reads sim, never mutates it) ----
function enemyAvatarKind(kind: Enemy['kind']): AvatarKind {
  if (kind === 'husk') return 'Skeleton_Minion'
  if (kind === 'warden') return 'Skeleton_Mage'
  if (kind === 'wight') return 'Skeleton_Rogue'
  return 'Skeleton_Warrior'
}
function enemyAttackClipName(e: Enemy): string {
  if (e.kind === 'husk') return 'Unarmed_Melee_Attack_Punch_A'
  if (e.kind === 'warden') return 'Spellcast_Shoot'
  if (e.kind === 'wight') return 'Unarmed_Melee_Attack_Punch_A' // unarmed rogue-type undead
  if (e.attack === 'slam') return '2H_Melee_Attack_Chop'
  if (e.attack === 'volley') return 'Spellcast_Shoot'
  return '1H_Melee_Attack_Slice_Horizontal' // boss swing
}

interface EnemyView {
  root: THREE.Group
  avatar: Avatar
  telegraph: THREE.Mesh
  telegraphArc: THREE.Mesh
  telegraphFan: THREE.Mesh
  telegraphRush: THREE.Mesh
  shadow: THREE.Mesh
  eliteRing: THREE.Mesh | null
  deadT: number
  prevState: EnemyState
}

export class Renderer {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly three: THREE.WebGLRenderer
  readonly vfx: Vfx
  private playerRoot = new THREE.Group()
  private playerAvatar: Avatar | null = null
  private playerShadow!: THREE.Mesh
  private prevAtk: Sim['atk'] = 'idle'
  private prevDodging = false
  private prevSipping = false
  private prevParrying = false
  private prevParrySuccess = false
  private parryPoseT = 0
  private parrySuccessT = 0
  // Fixed-timestep render interpolation: the sim steps at 60Hz but displays run at up to
  // 120Hz+. Rendering raw tick positions exposes sample-and-hold judder (a tracked
  // character doubles/ghosts on ProMotion). We capture tick N-1 positions before each
  // step and render prev→current lerped by alpha = acc/SIM_DT.
  private interpPrev: {
    px: number; pz: number
    enemies: Map<number, { x: number; z: number }>
    projs: Map<number, { x: number; z: number }>
  } | null = null
  // Equipped-relic visual: the boon should be readable on the character, not only in
  // the stat sheet. Edge changes the weapon; heart/crown/idol add distinct body rigs.
  private relicFx: {
    id: string | null
    group: THREE.Group | null
    weapon: { mesh: THREE.Mesh; orig: THREE.Material | THREE.Material[] } | null
  } = { id: null, group: null, weapon: null }
  private enemyViews = new Map<number, EnemyView>()
  private gateBars: THREE.Group | null = null
  private gateOpenT = 0
  private zone2Gate: THREE.Group | null = null
  private zone2GateOpenT = 0
  private fogGate: THREE.Mesh | null = null
  private fogGateT = 0 // 0..1 fade driver
  private shrineRunes: { mesh: THREE.Mesh; light: THREE.PointLight; id: string }[] = []
  private lanternLights: { light: THREE.PointLight; base: number; phase: number }[] = []
  private camTarget = new THREE.Vector3()
  private aimMarker: THREE.Mesh | null = null
  private shake = 0
  private zoom = 1
  readonly reducedMotion: boolean
  private vrng = new Rng(777) // visual-only rng, never touches sim

  constructor(container: HTMLElement) {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.three = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.three.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.three.setSize(window.innerWidth, window.innerHeight)
    this.three.outputColorSpace = THREE.SRGBColorSpace
    this.three.toneMapping = THREE.ACESFilmicToneMapping
    this.three.toneMappingExposure = 1.18 // locked exposure for all look QA shots
    container.appendChild(this.three.domElement)

    this.camera = new THREE.PerspectiveCamera(33, window.innerWidth / window.innerHeight, 1, 160)
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight
      this.camera.updateProjectionMatrix()
      this.three.setSize(window.innerWidth, window.innerHeight)
    })
    window.addEventListener('wheel', (e) => {
      this.zoom = Math.max(0.72, Math.min(1.5, this.zoom + Math.sign(e.deltaY) * 0.08))
    }, { passive: true })

    this.scene.fog = new THREE.Fog(COL.fog, 30, 88)
    this.scene.background = new THREE.Color(COL.fog)

    const hemi = new THREE.HemisphereLight(0x41607a, 0x141a20, 1.55)
    this.scene.add(hemi)
    const moon = new THREE.DirectionalLight(0xaebfd8, 1.35)
    moon.position.set(-18, 30, -8)
    this.scene.add(moon)

    this.buildWorld()
    this.buildPlayer()
    this.vfx = new Vfx(this.scene, this.reducedMotion)

    // aim cursor: small ground ring that always shows where the game thinks you point
    this.aimMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.38, 24),
      new THREE.MeshBasicMaterial({ color: COL.amber, transparent: true, opacity: 0.55, depthWrite: false }),
    )
    this.aimMarker.rotation.x = -Math.PI / 2
    this.aimMarker.position.y = 0.09
    this.aimMarker.visible = false
    this.scene.add(this.aimMarker)
  }

  /** Load all character GLBs + environment prop kit once, before gameplay starts.
   * Never rejects — a character-model failure falls back to a capsule placeholder
   * (see avatar.ts), an EnvKit failure falls back to the procedural props. */
  preloadAssets(): Promise<void> {
    return Promise.all([
      preloadAvatars(),
      this.vfx.preload(),
      EnvKit.load().catch((err) => { console.error('[env] prop kit failed to load', err); return null }),
    ]).then(([, , kit]) => { this.buildProps(kit) })
  }

  setAimMarker(p: { x: number; z: number } | null): void {
    if (!this.aimMarker) return
    this.aimMarker.visible = !!p
    if (p) this.aimMarker.position.set(p.x, 0.09, p.z)
  }

  // ---------------- world ----------------
  private buildWorld(): void {
    const r = this.vrng
    // mere water
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: COL.waterDeep, roughness: 0.14, metalness: 0.55, transparent: true, opacity: 0.94 }),
    )
    water.rotation.x = -Math.PI / 2
    water.position.y = -0.55
    this.scene.add(water)

    // walk slabs
    const stoneM = mat(COL.stone)
    for (const rect of ZONE.walk) {
      // Explicit ranges, not a z1-threshold check: zone-2 rects (corridor/ossuary/sanctum,
      // all z0>=76) share the arena's high z-range but must NOT read as arena floor.
      const isArena = rect.z0 >= 50 && rect.z1 <= 78 // barrow arena: cold violet-grey
      const isZone2 = !isArena && rect.z0 >= 76 // sunken stair / ossuary / sanctum: bone-pale cold tint
      const w = rect.x1 - rect.x0, d = rect.z1 - rect.z0
      const slab = box(w, 1.1, d, stoneM)
      slab.position.set((rect.x0 + rect.x1) / 2, -0.55, (rect.z0 + rect.z1) / 2)
      this.scene.add(slab)
      // flagstone grid: aligned tiles with per-tile value jitter, merged to 1 draw call
      const tiles: THREE.BufferGeometry[] = []
      const T = 1.85, GAP = 0.14
      const base = new THREE.Color(isArena ? 0x5d5a74 : isZone2 ? 0x646a60 : COL.stone)
      for (let x = rect.x0; x < rect.x1 - 0.05; x += T) {
        for (let z = rect.z0; z < rect.z1 - 0.05; z += T) {
          const tw = Math.min(T, rect.x1 - x) - GAP
          const td = Math.min(T, rect.z1 - z) - GAP
          if (tw < 0.3 || td < 0.3) continue
          const g = new THREE.BoxGeometry(tw, 0.05, td)
          g.translate(x + GAP / 2 + tw / 2, 0.015 + r.range(0, 0.02), z + GAP / 2 + td / 2)
          const c = base.clone().multiplyScalar(r.range(0.8, 1.06))
          const count = g.getAttribute('position')!.count
          const arr = new Float32Array(count * 3)
          for (let i = 0; i < count; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b }
          g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
          tiles.push(g)
        }
      }
      const merged = mergeGeometries(tiles)
      if (merged) {
        this.scene.add(new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.03 })))
      }
      // rim stones along edges — but only on TRUE outer edges. Walk rects overlap (the
      // causeway spine runs into the arena), and a rim row on an interior seam reads as
      // a line of debris cutting across the floor (it sat beside the boss spawn until
      // v0.3.3). Skip stones whose spot lies inside any other walk rect.
      const rim = mat(COL.stoneDark)
      const interior = (x: number, z: number): boolean =>
        ZONE.walk.some(o => o !== rect && x > o.x0 + 0.3 && x < o.x1 - 0.3 && z > o.z0 + 0.3 && z < o.z1 - 0.3)
      const edgeN = Math.floor((w + d) / 2.2)
      for (let i = 0; i < edgeN; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(r.range(0.4, 0.8), r.range(0.25, 0.5), r.range(0.4, 0.8)), rim)
        const side = Math.floor(r.next() * 4)
        const t = r.next()
        if (side === 0) s.position.set(rect.x0 + 0.15, 0.1, rect.z0 + t * d)
        else if (side === 1) s.position.set(rect.x1 - 0.15, 0.1, rect.z0 + t * d)
        else if (side === 2) s.position.set(rect.x0 + t * w, 0.1, rect.z0 + 0.15)
        else s.position.set(rect.x0 + t * w, 0.1, rect.z1 - 0.15)
        s.rotation.y = r.range(0, Math.PI)
        if (interior(s.position.x, s.position.z)) continue
        this.scene.add(s)
      }
    }

    // reeds in the water near platform edges (mood)
    const reedM = mat(0x415547, { roughness: 1 })
    for (let i = 0; i < 90; i++) {
      const rect = ZONE.walk[Math.floor(r.next() * ZONE.walk.length)]!
      const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, r.range(0.7, 1.5), 4), reedM)
      const side = r.next() < 0.5
      reed.position.set(
        side ? (r.next() < 0.5 ? rect.x0 - r.range(0.4, 2.4) : rect.x1 + r.range(0.4, 2.4)) : rect.x0 + r.next() * (rect.x1 - rect.x0),
        -0.2,
        side ? rect.z0 + r.next() * (rect.z1 - rect.z0) : (r.next() < 0.5 ? rect.z0 - r.range(0.4, 2.4) : rect.z1 + r.range(0.4, 2.4)),
      )
      reed.rotation.z = r.range(-0.12, 0.12)
      this.scene.add(reed)
    }

    // shrines
    for (const sh of ZONE.shrines) {
      const g = new THREE.Group()
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.8, 7), mat(COL.stone))
      basin.position.y = 0.4
      const rune = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28),
        new THREE.MeshStandardMaterial({ color: COL.cyan, emissive: COL.cyan, emissiveIntensity: 1.6 }),
      )
      rune.position.y = 1.5
      const light = new THREE.PointLight(COL.cyan, 14, 11, 1.8)
      light.position.y = 1.6
      g.add(basin, rune, light)
      g.position.set(sh.x, 0, sh.z)
      this.scene.add(g)
      this.shrineRunes.push({ mesh: rune, light, id: sh.id })
    }

    // boss gate portcullis
    const gate = new THREE.Group()
    const barM = mat(0x23282e, { metalness: 0.5, roughness: 0.5 })
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 5), barM)
      b.position.set(-2.1 + i * 0.7, 1.6, 0)
      gate.add(b)
    }
    const cross = box(4.8, 0.22, 0.16, barM); cross.position.set(0, 2.4, 0); gate.add(cross)
    const cross2 = box(4.8, 0.22, 0.16, barM); cross2.position.set(0, 0.8, 0); gate.add(cross2)
    gate.position.set(0, 0, ZONE.bossGateZ)
    this.scene.add(gate)
    this.gateBars = gate

    // zone-2 deep gate: same portcullis pattern/material, bars the sunken stair corridor
    // (spine width, same as the boss gate) until the Barrow Knight is dead.
    const gate2 = new THREE.Group()
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 5), barM)
      b.position.set(-2.1 + i * 0.7, 1.6, 0)
      gate2.add(b)
    }
    const cross3 = box(4.8, 0.22, 0.16, barM); cross3.position.set(0, 2.4, 0); gate2.add(cross3)
    const cross4 = box(4.8, 0.22, 0.16, barM); cross4.position.set(0, 0.8, 0); gate2.add(cross4)
    gate2.position.set(0, 0, ZONE.zone2GateZ)
    this.scene.add(gate2)
    this.zone2Gate = gate2
  }

  /** Obstacles, lanterns and ground decor — KayKit props when the EnvKit loaded,
   * the original procedural stand-ins when it did not. Called once from preloadAssets(). */
  private buildProps(kit: EnvKit | null): void {
    const r = this.vrng

    // barrow ritual floor: a faint violet double-ring around the boss spawn.
    // Inner ring radius = BOSS.slamRadius, so the fight's slam telegraph size is
    // pre-read into the arena floor itself. (Unconditional — built for kit AND fallback.)
    const ritualM = new THREE.MeshBasicMaterial({
      color: 0x9a6fe0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
    })
    const ringOuter = new THREE.Mesh(new THREE.RingGeometry(5.35, 5.55, 64), ritualM)
    const ringInner = new THREE.Mesh(new THREE.RingGeometry(BOSS.slamRadius - 0.08, BOSS.slamRadius + 0.08, 48), ritualM)
    for (const ring of [ringOuter, ringInner]) {
      ring.rotation.x = -Math.PI / 2
      ring.position.set(ZONE.bossSpawn.x, 0.078, ZONE.bossSpawn.z)
      this.scene.add(ring)
    }

    // fog gate: sealed arena entrance while the boss lives (visual for sim's arenaLock).
    // From the high iso camera a short flat sheet compresses into an ambiguous "bright
    // floor band" — so: tall (5m), vertical light-streak curtain, additive, untonemapped.
    const fogTex = ((): THREE.CanvasTexture => {
      const c = document.createElement('canvas')
      c.width = 256; c.height = 128
      const g2 = c.getContext('2d')!
      const grad = g2.createLinearGradient(0, 128, 0, 0)
      grad.addColorStop(0, 'rgba(178,136,255,0.9)')
      grad.addColorStop(0.45, 'rgba(164,120,244,0.5)')
      grad.addColorStop(1, 'rgba(154,111,224,0)')
      g2.fillStyle = grad
      g2.fillRect(0, 0, 256, 128)
      // curtain streaks: vertical bars of varying alpha give it a "wall of souls" read
      const sr = new Rng(4242)
      for (let i = 0; i < 90; i++) {
        const x = sr.next() * 256, wdt = sr.range(1.5, 6), hgt = sr.range(40, 126)
        g2.fillStyle = `rgba(198,164,255,${sr.range(0.08, 0.3).toFixed(2)})`
        g2.fillRect(x, 128 - hgt, wdt, hgt)
      }
      const tex = new THREE.CanvasTexture(c)
      tex.wrapS = THREE.RepeatWrapping
      return tex
    })()
    this.fogGate = new THREE.Mesh(
      new THREE.PlaneGeometry(ZONE.arenaTrigger.x1 - ZONE.arenaTrigger.x0, 5),
      new THREE.MeshBasicMaterial({
        map: fogTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, toneMapped: false,
      }),
    )
    this.fogGate.position.set(0, 2.5, ZONE.arenaLockZ)
    this.fogGate.visible = false
    this.scene.add(this.fogGate)
    if (kit) {
      // obstacles from the prop kit — deterministic variant per obstacle index
      let oi = 0
      for (const o of ZONE.obstacles) {
        const prop = kit.makeObstacle(o.kind, oi++)
        prop.position.set(o.x, 0, o.z)
        if (o.kind !== 'arch') prop.rotation.y = r.range(0, Math.PI * 2)
        if (o.kind === 'grave') prop.rotation.z = r.range(-0.12, 0.12)
        this.scene.add(prop)
      }
      // lantern posts (kit mesh, renderer-owned amber light at the cage height)
      for (const ln of ZONE.lanterns) {
        const { group, lightY } = kit.makeLanternPost()
        group.position.set(ln.x, 0, ln.z)
        // face the causeway center so the hanging arm reads consistently
        group.rotation.y = Math.atan2(-ln.x, 0.001) + r.range(-0.3, 0.3)
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 8, 8),
          new THREE.MeshStandardMaterial({ color: COL.amber, emissive: COL.amber, emissiveIntensity: 2.4 }),
        )
        core.position.y = lightY
        const light = new THREE.PointLight(COL.amber, 22, 14, 1.8)
        light.position.y = lightY + 0.05
        group.add(core, light)
        this.scene.add(group)
        this.lanternLights.push({ light, base: 22, phase: r.range(0, 6.28) })
      }
      // scatter: bones/skulls around the barrow arena (ribcage dropped — its stacked
      // rings read as a spiral shell from the top-down camera, not as remains)
      for (let i = 0; i < 10; i++) {
        const skull = i % 3 === 2
        const s = kit.makeScatter(skull ? 3 : 0) // skull : bone_A
        if (skull) s.scale.multiplyScalar(0.45)  // native skull reads as a boulder at iso distance
        const a = r.range(0, 6.28), rad = r.range(2.5, 10)
        s.position.set(ZONE.bossSpawn.x + Math.sin(a) * rad, 0.02, ZONE.bossSpawn.z + Math.cos(a) * rad)
        s.rotation.y = r.range(0, 6.28)
        this.scene.add(s)
      }
      // coffins beside pocket graves + a few dead trees for the barrow mood
      const decor: { kind: number; x: number; z: number; rot?: number; scale?: number }[] = [
        { kind: 2, x: -6.8, z: 21.8, rot: 0.5, scale: 0.6 },   // coffin, pocket 1
        { kind: 2, x: 6.4, z: 41.2, rot: -1.1, scale: 0.6 },   // coffin, pocket 2
        { kind: 5, x: -6.2, z: 7.2 },              // dead tree, plaza edge
        { kind: 5, x: 11.4, z: 60.5 },             // dead tree, arena east
        { kind: 5, x: -11.6, z: 72.5 },            // dead tree, arena west
      ]
      for (const d of decor) {
        const s = kit.makeScatter(d.kind)
        if (d.scale) s.scale.multiplyScalar(d.scale)
        s.position.set(d.x, 0.02, d.z)
        s.rotation.y = d.rot ?? r.range(0, 6.28)
        this.scene.add(s)
      }
      // fence runs along the narrow causeway spine (skip pocket/arch spans)
      for (const span of [{ z0: 9.5, z1: 14 }, { z0: 46.5, z1: 49 }, { z0: 80, z1: 94 }]) {
        for (let z = span.z0; z <= span.z1; z += 1.6) {
          for (const x of [-2.05, 2.05]) {
            const f = kit.makeScatter(4)
            f.position.set(x, 0.02, z)
            f.rotation.y = Math.PI / 2
            this.scene.add(f)
          }
        }
      }

      // ---- zone 2: sunken stair corridor -> ossuary (p3) -> deep-stair sanctum ----
      // Ossuary bone-yard: denser scatter than the barrow arena's ring (this is the
      // graveyard's literal ossuary), kept clear of the gate approach (x within ±1.6 at
      // the south edge) and the ossuary-gate shrine at (0,93).
      for (let i = 0; i < 24; i++) {
        const skull = i % 3 === 2
        const s = kit.makeScatter(skull ? 3 : 0) // skull : bone_A
        if (skull) s.scale.multiplyScalar(0.45)
        const x = -8.3 + r.next() * 16.6
        const z = 96.5 + r.next() * 12.5
        if (Math.abs(x) < 1.6 && z < 98) continue // keep the gate approach clear
        s.position.set(x, 0.02, z)
        s.rotation.y = r.range(0, 6.28)
        this.scene.add(s)
      }
      const ossuaryDecor: { kind: number; x: number; z: number; rot?: number; scale?: number }[] = [
        { kind: 2, x: -7.6, z: 98.6, rot: 0.4, scale: 0.6 },   // coffin, ossuary west
        { kind: 2, x: 7.3, z: 102.2, rot: -0.8, scale: 0.6 }, // coffin, ossuary east
        { kind: 2, x: -6.9, z: 106.4, rot: 1.1, scale: 0.6 }, // coffin, ossuary north
        { kind: 5, x: -8.1, z: 104.3 },  // dead tree, ossuary west
        { kind: 5, x: 8.2, z: 99.2 },    // dead tree, ossuary east
      ]
      for (const d of ossuaryDecor) {
        const s = kit.makeScatter(d.kind)
        if (d.scale) s.scale.multiplyScalar(d.scale)
        s.position.set(d.x, 0.02, d.z)
        s.rotation.y = d.rot ?? r.range(0, 6.28)
        this.scene.add(s)
      }

      // Deep-stair sanctum: sparser than the ossuary — the run is winding down, not
      // building up. Bones only, no coffins/trees.
      for (let i = 0; i < 6; i++) {
        const skull = i % 2 === 1
        const s = kit.makeScatter(skull ? 3 : 0)
        if (skull) s.scale.multiplyScalar(0.45)
        const x = -5.3 + r.next() * 10.6
        const z = 110.5 + r.next() * 7.5
        s.position.set(x, 0.02, z)
        s.rotation.y = r.range(0, 6.28)
        this.scene.add(s)
      }
      // Descending-stair focal (existing primitives only, no new assets): a dark stone
      // stair sinking toward the victory trigger, ending in an unlit pit — "the deep is
      // quiet" is meant to read as an absence of light, not another shrine.
      // True descending geometry would sink into the solid floor slab and vanish —
      // instead fake the descent 2.5D-style: flat steps just above the tiles, each
      // darker than the last, ending in a pure-black mouth. Reads as "down" at iso.
      const stairGroup = new THREE.Group()
      const STAIR_STEPS = 7
      const top = new THREE.Color(0x6b7264)
      const bottom = new THREE.Color(0x090b0e)
      for (let i = 0; i < STAIR_STEPS; i++) {
        const k = i / (STAIR_STEPS - 1)
        const stepW = 4.2 - i * 0.28
        const c = top.clone().lerp(bottom, Math.pow(k, 0.8))
        const step = box(stepW, 0.05, 0.82, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }))
        step.position.set(0, 0.1 + i * 0.006, 116.6 + i * 0.82)
        stairGroup.add(step)
      }
      const mouth = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 1.9),
        new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }),
      )
      mouth.rotation.x = -Math.PI / 2
      mouth.position.set(0, 0.1 + STAIR_STEPS * 0.006 + 0.004, 116.6 + STAIR_STEPS * 0.82 + 0.6)
      stairGroup.add(mouth)
      this.scene.add(stairGroup)
      return
    }

    // ---- procedural fallback (pre-kit look) ----
    for (const o of ZONE.obstacles) {
      if (o.kind === 'pillar') {
        const g = new THREE.Group()
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(o.r * 0.8, o.r, 2.6, 7), mat(COL.stone))
        shaft.position.y = 1.3
        const cap = box(o.r * 2.3, 0.3, o.r * 2.3, mat(COL.stoneDark))
        cap.position.y = 2.7
        g.add(shaft, cap)
        g.position.set(o.x, 0, o.z)
        g.rotation.y = r.range(0, Math.PI)
        this.scene.add(g)
      } else if (o.kind === 'grave') {
        const slab = box(o.r * 1.6, r.range(1, 1.5), 0.24, mat(COL.stoneDark))
        slab.position.set(o.x, 0.55, o.z)
        slab.rotation.y = r.range(0, Math.PI)
        slab.rotation.z = r.range(-0.16, 0.16)
        this.scene.add(slab)
      } else if (o.kind === 'stone') {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(o.r * 1.15, 0), mat(COL.stoneDark))
        s.position.set(o.x, o.r * 0.6, o.z)
        s.rotation.set(r.range(0, 3), r.range(0, 3), r.range(0, 3))
        this.scene.add(s)
      } else if (o.kind === 'arch') {
        const g = new THREE.Group()
        const m = mat(COL.stoneDark)
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 3.6, 6), m); l.position.set(-1.7, 1.8, 0)
        const rr = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 3.0, 6), m); rr.position.set(1.7, 1.5, 0)
        const lintel = box(2.2, 0.5, 0.7, m); lintel.position.set(-0.8, 3.7, 0); lintel.rotation.z = -0.12
        g.add(l, rr, lintel)
        g.position.set(o.x, 0, o.z)
        this.scene.add(g)
      }
    }

    // lanterns
    for (const ln of ZONE.lanterns) {
      const g = new THREE.Group()
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.1, 5), mat(0x2b2723))
      post.position.y = 1.05
      const cage = box(0.34, 0.4, 0.34, mat(0x1d1a16, { roughness: 0.6 }))
      cage.position.y = 2.05
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshStandardMaterial({ color: COL.amber, emissive: COL.amber, emissiveIntensity: 2.4 }),
      )
      core.position.y = 2.05
      const light = new THREE.PointLight(COL.amber, 22, 14, 1.8)
      light.position.y = 2.1
      g.add(post, cage, core, light)
      g.position.set(ln.x, 0, ln.z)
      this.scene.add(g)
      this.lanternLights.push({ light, base: 22, phase: r.range(0, 6.28) })
    }

    // standing stones ring hint at arena center + bone piles
    const boneM = mat(COL.bone, { roughness: 1 })
    for (let i = 0; i < 14; i++) {
      const b = box(r.range(0.15, 0.4), 0.12, r.range(0.15, 0.5), boneM)
      const a = r.range(0, 6.28), rad = r.range(2, 9)
      b.position.set(ZONE.bossSpawn.x + Math.sin(a) * rad, 0.03, ZONE.bossSpawn.z + Math.cos(a) * rad)
      b.rotation.y = r.range(0, 3)
      this.scene.add(b)
    }
  }

  // ---------------- characters ----------------
  private makeShadow(radius: number): THREE.Mesh {
    const s = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }),
    )
    s.rotation.x = -Math.PI / 2
    s.position.y = 0.075
    return s
  }

  private buildPlayer(): void {
    this.playerRoot = new THREE.Group()
    this.playerShadow = this.makeShadow(0.5)
    this.playerRoot.add(this.playerShadow)
    this.scene.add(this.playerRoot)
  }

  // tint is kept in the signature for call-site compatibility (was used to color the old
  // procedural rig); the KayKit GLBs carry their own painted palette texture instead.
  setClass(classId: 'reaver' | 'vessel', _tint: number): void {
    this.playerAvatar?.dispose()
    const kind: AvatarKind = classId === 'reaver' ? 'Knight' : 'Mage'
    this.playerAvatar = new Avatar(kind)
    this.playerRoot.add(this.playerAvatar.root)
    this.prevAtk = 'idle'
    this.prevDodging = false
    this.prevSipping = false
    this.prevParrying = false
    this.prevParrySuccess = false
    this.parryPoseT = 0
    this.parrySuccessT = 0
    this.interpPrev = null
    // old avatar (and its weapon mesh) is gone — force the relic visual to rebuild
    if (this.relicFx.group) this.playerRoot.remove(this.relicFx.group)
    this.relicFx = { id: null, group: null, weapon: null }
  }

  private syncRelicVisual(sim: Sim, t: number): void {
    const id = sim.inventory.equipped.relic
    if (id !== this.relicFx.id) {
      if (this.relicFx.group) {
        this.playerRoot.remove(this.relicFx.group)
        this.relicFx.group.traverse((o) => {
          if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
        })
      }
      if (this.relicFx.weapon) this.relicFx.weapon.mesh.material = this.relicFx.weapon.orig
      this.relicFx = { id, group: null, weapon: null }
      if (id === 'mourning-edge') {
        // "a blade-chip that hums" — the class weapon glows cold cyan + carries a light
        let wm: THREE.Mesh | null = null
        this.playerRoot.traverse((o) => {
          if (!wm && o instanceof THREE.Mesh && (o.name === '1H_Sword' || o.name === '2H_Staff')) wm = o
        })
        if (wm !== null) {
          const mesh = wm as THREE.Mesh
          const orig = mesh.material
          const m = (Array.isArray(orig) ? orig[0]! : orig).clone() as THREE.MeshStandardMaterial
          m.emissive = new THREE.Color(0x6fe3d4)
          m.emissiveIntensity = 2.2
          m.toneMapped = false
          mesh.material = m
          this.relicFx.weapon = { mesh, orig }
          const g = new THREE.Group()
          const light = new THREE.PointLight(0x6fe3d4, 5, 3.5)
          light.position.set(0.35, 0.9, 0.25)
          g.add(light)
          this.playerRoot.add(g)
          this.relicFx.group = g
        }
      } else if (id === 'barrow-heart') {
        // "one stubborn ember" — amber ember at the chest + warm personal light
        const g = new THREE.Group()
        const ember = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xffb35c, toneMapped: false }),
        )
        ember.position.set(0, 1.05, 0.36)
        const light = new THREE.PointLight(0xff8c3a, 9, 5)
        light.position.copy(ember.position)
        g.add(ember, light)
        this.playerRoot.add(g)
        this.relicFx.group = g
      } else if (id === 'barrow-crown') {
        // Boss trophy: a grave-iron circlet with five violet oath-spikes.
        // It sits above both class rigs, so the reward reads at the gameplay camera.
        const g = new THREE.Group()
        g.name = 'relic-barrow-crown'
        const makeMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({
          color: 0x403753,
          metalness: 0.78,
          roughness: 0.28,
          emissive: 0x8f79ff,
          emissiveIntensity: 1.8,
          toneMapped: false,
        })
        const circlet = new THREE.Mesh(
          new THREE.TorusGeometry(0.25, 0.035, 6, 18),
          makeMaterial(),
        )
        circlet.name = 'barrow-crown-circlet'
        circlet.rotation.x = Math.PI / 2
        circlet.position.y = 1.68
        g.add(circlet)
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2
          const spike = new THREE.Mesh(
            new THREE.ConeGeometry(0.045, 0.2 + (i % 2) * 0.05, 5),
            makeMaterial(),
          )
          spike.name = `barrow-crown-spike-${i}`
          spike.position.set(Math.cos(a) * 0.21, 1.79 + (i % 2) * 0.025, Math.sin(a) * 0.21)
          g.add(spike)
        }
        const light = new THREE.PointLight(0x8f79ff, 8, 4.5)
        light.name = 'barrow-crown-light'
        light.position.set(0, 1.78, 0)
        g.add(light)
        this.playerRoot.add(g)
        this.relicFx.group = g
      } else if (id === 'drowned-idol') {
        // pale grave-mote orbiting the bearer
        const g = new THREE.Group()
        const mote = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xe6ffd8, toneMapped: false }),
        )
        const light = new THREE.PointLight(0xa8d0a0, 6, 4)
        g.add(mote, light)
        this.playerRoot.add(g)
        this.relicFx.group = g
      }
    }
    if (this.relicFx.id === 'mourning-edge' && this.relicFx.weapon) {
      const m = this.relicFx.weapon.mesh.material as THREE.MeshStandardMaterial
      m.emissiveIntensity = this.reducedMotion ? 2.2 : 1.7 + 0.8 * Math.sin(t * 5)
    } else if (this.relicFx.id === 'barrow-heart' && this.relicFx.group) {
      const light = this.relicFx.group.children[1] as THREE.PointLight
      light.intensity = this.reducedMotion ? 9 : 8 + 2.5 * Math.sin(t * 3.2)
    } else if (this.relicFx.id === 'barrow-crown' && this.relicFx.group) {
      this.relicFx.group.rotation.y = this.reducedMotion ? 0 : Math.sin(t * 0.8) * 0.12
      const light = this.relicFx.group.getObjectByName('barrow-crown-light') as THREE.PointLight
      light.intensity = this.reducedMotion ? 8 : 7 + 2 * Math.sin(t * 2.6)
    } else if (this.relicFx.id === 'drowned-idol' && this.relicFx.group) {
      const a = this.reducedMotion ? 0 : t * 1.7
      const mote = this.relicFx.group.children[0] as THREE.Mesh
      const light = this.relicFx.group.children[1] as THREE.PointLight
      mote.position.set(Math.sin(a) * 0.6, 1.55 + Math.sin(t * 2.3) * 0.08, Math.cos(a) * 0.6)
      light.position.copy(mote.position)
    }
  }

  /** View-only combat choreography. The sim owns the parry result; these short
   *  timers keep its authored Block/Block_Hit clips visible after contact consumes
   *  the 0.22s mechanical window. */
  onEvents(events: SimEvent[]): void {
    for (const event of events) {
      if (event.t === 'parryStart') this.parryPoseT = Math.max(this.parryPoseT, 0.48)
      if (event.t === 'parry') {
        this.parryPoseT = Math.max(this.parryPoseT, 0.5)
        this.parrySuccessT = Math.max(this.parrySuccessT, 0.5)
      }
    }
  }

  /** Browser QA probe: proves the body clip, not merely the ring/VFX event. */
  debugPlayerMotion(): { clip: string | null; parrying: boolean; success: boolean } {
    return {
      clip: this.playerAvatar?.currentClipName() ?? null,
      parrying: this.parryPoseT > 0,
      success: this.parrySuccessT > 0,
    }
  }

  debugRelicVisual(): { id: string | null; group: string | null; parts: number; weaponGlow: boolean } {
    return {
      id: this.relicFx.id,
      group: this.relicFx.group?.name || null,
      parts: this.relicFx.group?.children.length ?? 0,
      weaponGlow: this.relicFx.weapon !== null,
    }
  }

  /** Called by the main loop right before each sim step — snapshots tick N-1 positions
   * so sync() can interpolate. Cheap: ids + two floats per entity. */
  beforeTick(sim: Sim): void {
    const enemies = new Map<number, { x: number; z: number }>()
    for (const e of sim.enemies) enemies.set(e.id, { x: e.x, z: e.z })
    const projs = new Map<number, { x: number; z: number }>()
    for (const p of sim.projs) projs.set(p.id, { x: p.x, z: p.z })
    this.interpPrev = { px: sim.px, pz: sim.pz, enemies, projs }
  }

  private makeEnemyView(e: Enemy): EnemyView {
    const root = new THREE.Group()
    const avatar = new Avatar(enemyAvatarKind(e.kind), e.def.scale * (e.elite ? ELITE.scaleMul : 1))
    root.add(avatar.root)

    // Elites: bigger silhouette + a persistent amber ground ring so the threat reads
    // before the first hit lands (same visual grammar as telegraphs, calmer color).
    let eliteRing: THREE.Mesh | null = null
    if (e.elite) {
      eliteRing = new THREE.Mesh(
        new THREE.RingGeometry(e.def.radius + 0.35, e.def.radius + 0.5, 28),
        new THREE.MeshBasicMaterial({ color: COL.amber, transparent: true, opacity: 0.3, depthWrite: false }),
      )
      eliteRing.rotation.x = -Math.PI / 2
      eliteRing.position.y = 0.085
      this.scene.add(eliteRing)
    }

    // ground telegraphs
    const telegraph = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 1, 28),
      new THREE.MeshBasicMaterial({ color: COL.blood, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    )
    telegraph.rotation.x = -Math.PI / 2
    telegraph.position.y = 0.09
    this.scene.add(telegraph)
    const telegraphArc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24, -ENEMY_MELEE_HALF_ANGLE, ENEMY_MELEE_HALF_ANGLE * 2),
      new THREE.MeshBasicMaterial({ color: COL.blood, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    )
    telegraphArc.rotation.x = -Math.PI / 2
    telegraphArc.position.y = 0.09
    this.scene.add(telegraphArc)
    const volleySpread = (BOSS.volleySpreadDeg * Math.PI) / 180
    const telegraphFan = new THREE.Mesh(
      new THREE.CircleGeometry(1, 32, -volleySpread / 2, volleySpread),
      new THREE.MeshBasicMaterial({
        color: COL.blood,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    )
    telegraphFan.name = 'enemy-volley-telegraph'
    telegraphFan.rotation.x = -Math.PI / 2
    telegraphFan.position.y = 0.1
    this.scene.add(telegraphFan)
    const rushHalf = (BOSS.rushTelegraphHalfDeg * Math.PI) / 180
    const telegraphRush = new THREE.Mesh(
      new THREE.CircleGeometry(1, 28, -rushHalf, rushHalf * 2),
      new THREE.MeshBasicMaterial({
        color: COL.blood,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    )
    telegraphRush.name = 'enemy-rush-telegraph'
    telegraphRush.rotation.x = -Math.PI / 2
    telegraphRush.position.y = 0.105
    this.scene.add(telegraphRush)

    const shadow = this.makeShadow(e.def.radius + 0.15)
    root.add(shadow)
    this.scene.add(root)
    return { root, avatar, telegraph, telegraphArc, telegraphFan, telegraphRush, shadow, eliteRing, deadT: 0, prevState: 'idle' }
  }

  // ---------------- per-frame sync ----------------
  sync(sim: Sim, dtReal: number, timeMs: number, alpha = 1): void {
    const t = timeMs / 1000

    // Interpolated positions (see interpPrev). Teleports (respawn, QA fixtures) must
    // snap, not sweep — any jump beyond SNAP renders at the current position directly.
    const SNAP = 3
    const prev = this.interpPrev
    const lerp1 = (a: number, b: number): number => (Math.abs(b - a) > SNAP ? b : a + (b - a) * alpha)
    const ppx = prev ? lerp1(prev.px, sim.px) : sim.px
    const ppz = prev ? lerp1(prev.pz, sim.pz) : sim.pz

    // player transform + pose
    this.playerRoot.position.set(ppx, 0, ppz)
    const face = Math.atan2(sim.faceX, sim.faceZ)
    this.playerAvatar?.setFacing(face)
    this.syncRelicVisual(sim, t)

    const dodging = sim.dodgeT >= 0
    const sipping = sim.sipT >= 0
    this.parryPoseT = Math.max(0, this.parryPoseT - dtReal)
    this.parrySuccessT = Math.max(0, this.parrySuccessT - dtReal)
    const parrying = sim.parryT >= 0 || this.parryPoseT > 0
    const parrySuccess = this.parrySuccessT > 0
    // Locomotion state from the tick delta (prev vs current sim position), NOT the
    // per-render-frame delta: at 120fps only every other frame carries a tick, and a
    // frame-delta test flip-flops Idle/Running crossfades into a mushy ghost pose.
    const moving = !!prev && Math.hypot(sim.px - prev.px, sim.pz - prev.pz) > 1e-4

    if (this.playerAvatar) {
      const av = this.playerAvatar
      if (sim.dead) {
        av.play('Death_A', { once: true, clampWhenFinished: true, fadeSec: 0.15 })
      } else if (dodging) {
        if (!this.prevDodging) {
          const dur = av.clipDuration('Dodge_Forward')
          av.play('Dodge_Forward', { once: true, fadeSec: 0.06, timeScale: dur / Math.max(0.05, PLAYER.dodgeTime) })
        }
      } else if (parrySuccess) {
        if (!this.prevParrySuccess) {
          const dur = av.clipDuration('Block_Hit')
          av.play('Block_Hit', { once: true, clampWhenFinished: true, fadeSec: 0.04, timeScale: dur / 0.38 })
        }
      } else if (parrying) {
        if (!this.prevParrying) {
          const dur = av.clipDuration('Block')
          av.play('Block', { once: true, clampWhenFinished: true, fadeSec: 0.05, timeScale: dur / 0.3 })
        }
      } else if (sim.atk !== 'idle') {
        if (this.prevAtk === 'idle') {
          const clipName = sim.cls.melee ? '1H_Melee_Attack_Slice_Diagonal' : 'Spellcast_Shoot'
          const total = sim.cls.windup + sim.cls.active + sim.cls.recover
          const dur = av.clipDuration(clipName)
          av.play(clipName, { once: true, clampWhenFinished: true, fadeSec: 0.08, timeScale: dur / Math.max(0.05, total) })
        }
      } else if (sipping) {
        if (!this.prevSipping) {
          const dur = av.clipDuration('Use_Item')
          av.play('Use_Item', { once: true, clampWhenFinished: true, fadeSec: 0.1, timeScale: dur / Math.max(0.05, PLAYER.flaskSip) })
        }
      } else if (moving) {
        av.play('Running_A', { fadeSec: 0.15 })
      } else {
        const engaged = sim.enemies.some(en => en.state !== 'idle' && en.state !== 'dead')
        // Adventurers pack has no Idle_Combat (skeletons do) — fall back, never no-op
        av.play(engaged && av.hasClip('Idle_Combat') ? 'Idle_Combat' : 'Idle', { fadeSec: 0.15 })
      }
      av.update(dtReal)
    }
    this.prevAtk = sim.atk
    this.prevDodging = dodging
    this.prevSipping = sipping
    this.prevParrying = parrying
    this.prevParrySuccess = parrySuccess

    // enemies
    const seen = new Set<number>()
    for (const e of sim.enemies) {
      seen.add(e.id)
      let v = this.enemyViews.get(e.id)
      if (!v) { v = this.makeEnemyView(e); this.enemyViews.set(e.id, v) }
      const pe = prev?.enemies.get(e.id)
      const ex = pe ? lerp1(pe.x, e.x) : e.x
      const ez = pe ? lerp1(pe.z, e.z) : e.z
      v.root.position.set(ex, 0, ez)
      v.avatar.setFacing(Math.atan2(e.faceX, e.faceZ))
      v.avatar.flash(e.hurtT > 0)

      if (e.state === 'dead') {
        v.avatar.play('Death_A', { once: true, clampWhenFinished: true, fadeSec: 0.15 })
        v.avatar.update(dtReal)
        v.deadT += dtReal
        const k = Math.min(1, v.deadT / 0.9)
        v.root.scale.setScalar(1 - k * 0.85)
        v.root.position.y = -k * 0.9
        ;(v.telegraph.material as THREE.MeshBasicMaterial).opacity = 0
        ;(v.telegraphArc.material as THREE.MeshBasicMaterial).opacity = 0
        ;(v.telegraphFan.material as THREE.MeshBasicMaterial).opacity = 0
        ;(v.telegraphRush.material as THREE.MeshBasicMaterial).opacity = 0
        v.shadow.visible = false
        if (v.eliteRing) v.eliteRing.visible = false
        v.root.visible = k < 1
        v.prevState = e.state
        continue
      }

      if (v.eliteRing) {
        v.eliteRing.position.set(ex, 0.085, ez)
        ;(v.eliteRing.material as THREE.MeshBasicMaterial).opacity = 0.24 + 0.08 * Math.sin(t * 2.6)
      }

      // animation state machine — attack clip is triggered once on entering 'windup' and
      // stretched (timeScale) across the exact windup+active+recover the sim will take;
      // active/recover let that same clip ride out (no re-trigger).
      const enteringWindup = e.state === 'windup' && v.prevState !== 'windup'
      if (e.state === 'windup') {
        if (enteringWindup) {
          const timing = enemyAttackTiming(e, sim)
          const total = timing.windup + timing.active + timing.recover
          const clipName = enemyAttackClipName(e)
          const dur = v.avatar.clipDuration(clipName)
          v.avatar.play(clipName, { once: true, clampWhenFinished: true, fadeSec: 0.1, timeScale: dur / Math.max(0.05, total) })
        }
      } else if (e.state === 'active' || e.state === 'recover') {
        // clip already playing from the windup entry above — nothing to trigger
      } else if (e.state === 'chase' || e.state === 'return') {
        v.avatar.play(e.kind === 'warden' ? 'Walking_A' : 'Running_A', { fadeSec: 0.15 })
      } else {
        v.avatar.play('Idle', { fadeSec: 0.15 })
      }
      v.avatar.update(dtReal)
      v.prevState = e.state

      // Windup pose + ground-space counterplay telegraphs.
      const tm = v.telegraph.material as THREE.MeshBasicMaterial
      const am = v.telegraphArc.material as THREE.MeshBasicMaterial
      const fm = v.telegraphFan.material as THREE.MeshBasicMaterial
      const rm = v.telegraphRush.material as THREE.MeshBasicMaterial
      tm.opacity = 0; am.opacity = 0; fm.opacity = 0; rm.opacity = 0
      if (e.state === 'windup') {
        const k = Math.min(1, e.t / enemyAttackTiming(e, sim).windup)
        const pulse = 0.5 + 0.25 * Math.sin(t * 16) + 0.35 * k
        if (e.attack === 'slam') {
          v.telegraph.position.set(ex, 0.09, ez)
          v.telegraph.scale.setScalar(BOSS.slamRadius)
          tm.opacity = pulse * 0.8
        } else if (e.attack === 'strike' || e.attack === 'swing') {
          const threat = enemyMeleeThreat(e)
          v.telegraphArc.position.set(ex, 0.09, ez)
          v.telegraphArc.scale.setScalar(threat.range)
          // flat-sector yaw (see vfx swing note): φ = atan2(-z, x) of the locked strike dir
          v.telegraphArc.rotation.z = Math.atan2(-e.lockZ, e.lockX)
          am.opacity = pulse * 0.8
        } else if (e.attack === 'rush') {
          v.telegraphRush.position.set(ex, 0.105, ez)
          v.telegraphRush.scale.setScalar(BOSS.rushMaxRange)
          v.telegraphRush.rotation.z = Math.atan2(-e.lockZ, e.lockX)
          rm.opacity = pulse * 0.55
        } else if (e.attack === 'volley') {
          const dx = e.lockX - ex
          const dz = e.lockZ - ez
          v.telegraph.position.set(ex, 0.09, ez)
          v.telegraph.scale.setScalar(1.1)
          tm.opacity = pulse * 0.6
          v.telegraphFan.position.set(ex, 0.1, ez)
          v.telegraphFan.scale.setScalar(BOSS.volleyProjSpeed * BOSS.volleyProjTtl)
          // Fan geometry points along local +X; rotate to the locked world-space target.
          v.telegraphFan.rotation.z = Math.atan2(-dz, dx)
          fm.opacity = pulse * 0.25
        } else {
          // Single bolt: small ring under caster.
          v.telegraph.position.set(ex, 0.09, ez)
          v.telegraph.scale.setScalar(1.1)
          tm.opacity = pulse * 0.7
        }
      }
    }
    // cull removed enemies (respawn resets)
    for (const [id, v] of this.enemyViews) {
      if (!seen.has(id)) {
        this.scene.remove(v.root, v.telegraph, v.telegraphArc, v.telegraphFan, v.telegraphRush)
        if (v.eliteRing) this.scene.remove(v.eliteRing)
        this.enemyViews.delete(id)
      }
    }

    // projectiles via vfx pool (interpolated like everything else — bolts judder worst)
    this.vfx.syncProjectiles(sim, (p) => {
      const pp = prev?.projs.get(p.id)
      return pp ? { x: lerp1(pp.x, p.x), z: lerp1(pp.z, p.z) } : { x: p.x, z: p.z }
    })

    // gate animation
    if (this.gateBars) {
      if (sim.gateOpen && this.gateOpenT < 1) {
        this.gateOpenT = Math.min(1, this.gateOpenT + dtReal * 0.5)
        this.gateBars.position.y = -3.4 * this.gateOpenT
      }
    }
    // zone-2 deep gate: opens once the Barrow Knight is dead (bossDown), independent of
    // the boss-arena gateOpen state.
    if (this.zone2Gate) {
      if (sim.bossState === 'dead' && this.zone2GateOpenT < 1) {
        this.zone2GateOpenT = Math.min(1, this.zone2GateOpenT + dtReal * 0.5)
        this.zone2Gate.position.y = -3.4 * this.zone2GateOpenT
      }
    }

    // fog gate follows sim's arena lock (bossState active = sealed)
    if (this.fogGate) {
      const want = sim.bossState === 'active' ? 1 : 0
      this.fogGateT += (want - this.fogGateT) * Math.min(1, dtReal * 2.4)
      const m = this.fogGate.material as THREE.MeshBasicMaterial
      const pulse = this.reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(t * 2.1)
      m.opacity = this.fogGateT * 0.85 * pulse
      this.fogGate.visible = this.fogGateT > 0.02
    }

    // shrine highlight (current checkpoint burns brighter) + rune spin
    for (const s of this.shrineRunes) {
      s.mesh.rotation.y += dtReal * 1.2
      s.mesh.position.y = 1.5 + Math.sin(t * 2 + (s.id === 'barrow-door' ? 2 : 0)) * 0.08
      const active = sim.checkpoint === s.id
      s.light.intensity = active ? 18 : 9
      ;(s.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = active ? 2.4 : 1.2
    }

    // lantern flicker
    for (const l of this.lanternLights) {
      l.light.intensity = l.base * (0.92 + 0.08 * Math.sin(t * 9 + l.phase) * Math.sin(t * 3.7 + l.phase * 2))
    }

    // vfx step
    this.vfx.step(dtReal)

    // camera: isometric follow + zoom + shake
    const off = new THREE.Vector3(10.5, 14.5, 10.5).multiplyScalar(this.zoom)
    this.camTarget.lerp(new THREE.Vector3(ppx, 0, ppz), Math.min(1, dtReal * 6))
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dtReal * 2.2)
    const sh = this.reducedMotion ? 0 : this.shake
    const shx = sh * 0.25 * Math.sin(timeMs * 0.09)
    const shz = sh * 0.25 * Math.cos(timeMs * 0.11)
    this.camera.position.set(this.camTarget.x + off.x + shx, off.y, this.camTarget.z + off.z + shz)
    this.camera.lookAt(this.camTarget.x + shx, 0, this.camTarget.z + shz)

    this.three.render(this.scene, this.camera)
  }

  addShake(n: number): void { this.shake = Math.min(1.2, this.shake + n) }

  worldToScreen(x: number, y: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, z).project(this.camera)
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight }
  }

  groundPoint(clientX: number, clientY: number): { x: number; z: number } | null {
    const ndc = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1)
    const ray = new THREE.Raycaster()
    ray.setFromCamera(ndc, this.camera)
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const hit = new THREE.Vector3()
    return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null
  }
}
