// Skinned-character avatars: GLB load/cache, per-entity clone, animation crossfade,
// hurt-flash material bookkeeping, and the single facing-yaw correction point.
// Loading is async (preloadAvatars); once resolved, Avatar construction is synchronous
// (reads the resolved cache) so gameplay code never awaits per-entity.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js'

export type AvatarKind = 'Knight' | 'Mage' | 'Skeleton_Minion' | 'Skeleton_Mage' | 'Skeleton_Warrior' | 'Skeleton_Rogue'

const MODEL_URL: Record<AvatarKind, string> = {
  Knight: `${import.meta.env.BASE_URL}models/char/Knight.glb`,
  Mage: `${import.meta.env.BASE_URL}models/char/Mage.glb`,
  Skeleton_Minion: `${import.meta.env.BASE_URL}models/char/Skeleton_Minion.glb`,
  Skeleton_Mage: `${import.meta.env.BASE_URL}models/char/Skeleton_Mage.glb`,
  Skeleton_Warrior: `${import.meta.env.BASE_URL}models/char/Skeleton_Warrior.glb`,
  Skeleton_Rogue: `${import.meta.env.BASE_URL}models/char/Skeleton_Rogue.glb`,
}

// Standing (T-pose) heights, meters — normalized at load so every kind reads at a
// consistent, art-directed scale before the sim's own e.def.scale multiplier applies.
const STAND_HEIGHT: Record<AvatarKind, number> = {
  Knight: 1.85,
  Mage: 1.85,
  Skeleton_Minion: 1.5,
  Skeleton_Mage: 1.75,
  Skeleton_Warrior: 1.9,
  // Measured T-pose bbox height 2.31m (node measure vs Minion 2.17m/Warrior 2.59m/Mage
  // 2.63m raw), scaled by Minion's raw->target ratio (~0.69) — a leaner rogue build,
  // taller than the Minion husk but shy of the bulkier Warrior/Mage robes.
  Skeleton_Rogue: 1.65,
}

// Verified empirically against sim facing (see facing-QA below): with offset 0 a
// character given sim faceZ=+1 (the causeway's "deeper in" direction, what bots walk)
// shows its front toward that world direction, and faceZ=-1 shows its back — i.e. the
// KayKit rig's authored bind-pose forward already matches the sim's facing convention
// with no correction needed. If a future model swap mirrors this, fix it HERE only —
// never in sim.
const FACING_YAW_OFFSET: Record<AvatarKind, number> = {
  Knight: 0,
  Mage: 0,
  Skeleton_Minion: 0,
  Skeleton_Mage: 0,
  Skeleton_Warrior: 0,
  Skeleton_Rogue: 0,
}

// Attachment-variant meshes to hide per kind (KayKit ships every weapon/shield option
// as a sibling node; only one of each slot should render).
const HIDE_NODES: Partial<Record<AvatarKind, string[]>> = {
  // Reaver reads sword + shield: keep 1H_Sword + Round_Shield, drop the rest.
  Knight: ['1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Spike_Shield', '2H_Sword'],
  // Vessel reads a raised staff, not a closed spellbook or one-hand wand.
  Mage: ['Spellbook', 'Spellbook_open', '1H_Wand'],
}

// The KayKit skeletons ship bare-handed; the pack's separate weapon meshes are authored
// to sit at the rig's handslot nodes with an identity transform. Same-pack native units,
// so the instance's normalized scale carries the weapon along with the hand.
// NOTE: GLTFLoader sanitizes node names — the rig's `handslot.r` arrives as `handslotr`.
const WEAPON_ATTACH: Partial<Record<AvatarKind, { file: string; socket: string }>> = {
  Skeleton_Warrior: { file: 'Skeleton_Blade.gltf', socket: 'handslotr' },
  Skeleton_Mage: { file: 'Skeleton_Staff.gltf', socket: 'handslotr' },
}
const weaponScenes = new Map<string, THREE.Group | null>()

// Every clip the renderer's state machine can request, per kind. Validated against the
// actual model at load time — a rename in a future asset swap surfaces as a console.error,
// which the shot gate (zero console errors) turns into a hard QA failure.
const REQUIRED_CLIPS: Record<AvatarKind, string[]> = {
  // NOTE: Adventurers GLBs ship no Idle_Combat (skeleton pack does) — renderer falls back to Idle.
  Knight: ['Idle', 'Running_A', 'Dodge_Forward', 'Block', 'Block_Hit', '1H_Melee_Attack_Slice_Diagonal', 'Use_Item', 'Death_A'],
  Mage: ['Idle', 'Running_A', 'Dodge_Forward', 'Block', 'Block_Hit', 'Spellcast_Shoot', 'Use_Item', 'Death_A'],
  Skeleton_Minion: ['Idle', 'Running_A', 'Unarmed_Melee_Attack_Punch_A', 'Death_A'],
  Skeleton_Mage: ['Idle', 'Walking_A', 'Spellcast_Shoot', 'Death_A'],
  Skeleton_Warrior: ['Idle', 'Running_A', '1H_Melee_Attack_Slice_Horizontal', '2H_Melee_Attack_Chop', 'Spellcast_Shoot', 'Death_A'],
  // Wight is unarmed (no weapon attach) — verified against Skeleton_Rogue.glb's actual
  // animations (same clip set as the other skeleton packs).
  Skeleton_Rogue: ['Idle', 'Running_A', 'Unarmed_Melee_Attack_Punch_A', 'Death_A'],
}

interface LoadedAvatar {
  scene: THREE.Group
  animations: THREE.AnimationClip[]
  normScale: number
}

const resolved = new Map<AvatarKind, LoadedAvatar | null>()
let loader: GLTFLoader | null = null

function getLoader(): GLTFLoader {
  if (!loader) loader = new GLTFLoader()
  return loader
}

function loadOne(kind: AvatarKind): Promise<void> {
  return new Promise((res) => {
    getLoader().load(
      MODEL_URL[kind],
      (gltf) => {
        const scene = gltf.scene
        const hide = HIDE_NODES[kind]
        if (hide) scene.traverse((o) => { if (hide.includes(o.name)) o.visible = false })
        const box = new THREE.Box3().setFromObject(scene)
        const height = box.max.y - box.min.y
        const normScale = height > 1e-4 ? STAND_HEIGHT[kind] / height : 1
        if (import.meta.env.DEV) {
          const names: string[] = []
          scene.traverse((o) => names.push(o.name || o.type))
          console.log(`[avatar] ${kind} loaded — height=${height.toFixed(2)}m clips=${gltf.animations.length} nodes:`, names)
        }
        const clipNames = new Set(gltf.animations.map((c) => c.name))
        const missing = REQUIRED_CLIPS[kind].filter((n) => !clipNames.has(n))
        if (missing.length) console.error(`[avatar] ${kind} is missing required clips: ${missing.join(', ')}`)
        resolved.set(kind, { scene, animations: gltf.animations, normScale })
        res()
      },
      undefined,
      (err) => {
        console.error(`[avatar] failed to load ${kind} from ${MODEL_URL[kind]}`, err)
        resolved.set(kind, null)
        res()
      },
    )
  })
}

function loadWeapon(file: string): Promise<void> {
  return new Promise((res) => {
    getLoader().load(
      `${import.meta.env.BASE_URL}models/char/${file}`,
      (gltf) => { weaponScenes.set(file, gltf.scene); res() },
      undefined,
      (err) => {
        console.error(`[avatar] failed to load weapon ${file}`, err)
        weaponScenes.set(file, null)
        res()
      },
    )
  })
}

let preloadPromise: Promise<void> | null = null
export function preloadAvatars(): Promise<void> {
  if (!preloadPromise) {
    const weaponFiles = [...new Set(Object.values(WEAPON_ATTACH).map((w) => w.file))]
    preloadPromise = Promise.all([
      ...(Object.keys(MODEL_URL) as AvatarKind[]).map(loadOne),
      ...weaponFiles.map(loadWeapon),
    ]).then(() => undefined)
  }
  return preloadPromise
}

export interface PlayOpts {
  once?: boolean
  fadeSec?: number
  timeScale?: number
  clampWhenFinished?: boolean
}

export class Avatar {
  readonly root = new THREE.Group()       // caller sets position on this
  private readonly yawGroup = new THREE.Group() // facing lives here — single correction point
  private mixer: THREE.AnimationMixer | null = null
  private clips = new Map<string, THREE.AnimationClip>()
  private currentAction: THREE.AnimationAction | null = null
  private currentClip: string | null = null
  private materials: THREE.MeshStandardMaterial[] = []
  private offset: number
  private lastYaw: number | null = null
  private bank = 0
  readonly isPlaceholder: boolean

  constructor(kind: AvatarKind, scaleMul = 1) {
    this.root.add(this.yawGroup)
    this.offset = FACING_YAW_OFFSET[kind]
    const loaded = resolved.get(kind)
    if (loaded) {
      this.isPlaceholder = false
      const inst = skeletonClone(loaded.scene) as THREE.Group
      inst.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        const src = mesh.material
        if (Array.isArray(src)) {
          mesh.material = src.map((m) => this.cloneMat(m as THREE.MeshStandardMaterial))
        } else {
          mesh.material = this.cloneMat(src as THREE.MeshStandardMaterial)
        }
      })
      inst.scale.setScalar(loaded.normScale * scaleMul)
      // Pack-native weapon into the rig's hand socket (skeletons ship bare-handed).
      const attach = WEAPON_ATTACH[kind]
      if (attach) {
        const weapon = weaponScenes.get(attach.file)
        const socket = weapon ? inst.getObjectByName(attach.socket) : null
        if (weapon && socket) {
          const w = weapon.clone(true)
          w.traverse((o) => {
            const mesh = o as THREE.Mesh
            if (!mesh.isMesh) return
            const src = mesh.material
            mesh.material = Array.isArray(src)
              ? src.map((m) => this.cloneMat(m as THREE.MeshStandardMaterial))
              : this.cloneMat(src as THREE.MeshStandardMaterial)
          })
          socket.add(w)
        }
      }
      this.yawGroup.add(inst)
      this.mixer = new THREE.AnimationMixer(inst)
      for (const c of loaded.animations) this.clips.set(c.name, c)
    } else {
      this.isPlaceholder = true
      const mat = new THREE.MeshStandardMaterial({ color: 0x8892a0, roughness: 0.9 })
      this.materials.push(mat)
      const h = STAND_HEIGHT[kind] * scaleMul
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(h * 0.19, h * 0.62, 4, 8), mat)
      mesh.position.y = h * 0.5
      this.yawGroup.add(mesh)
    }
  }

  private cloneMat(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    const c = src.clone()
    this.materials.push(c)
    return c
  }

  hasClip(name: string): boolean { return this.clips.has(name) }

  clipDuration(name: string): number { return this.clips.get(name)?.duration ?? 1 }

  /** QA/debug read only — animation ownership stays inside Avatar. */
  currentClipName(): string | null { return this.currentClip }

  /** World-space facing angle (atan2(faceX, faceZ) convention used across sim). */
  setFacing(angleRad: number, dt = 0, moving = false, reduced = false): void {
    const yaw = angleRad + this.offset
    if (!reduced && this.lastYaw !== null && dt > 0.0005 && moving) {
      const turn = Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw)) / dt
      const targetBank = Math.max(-0.11, Math.min(0.11, -turn * 0.02))
      this.bank += (targetBank - this.bank) * (1 - Math.exp(-12 * dt))
    } else {
      this.bank = reduced ? 0 : this.bank * Math.exp(-12 * Math.max(0, dt))
    }
    this.lastYaw = yaw
    this.yawGroup.rotation.order = 'YXZ'
    this.yawGroup.rotation.y = yaw
    this.yawGroup.rotation.z = this.bank
  }

  play(name: string, opts: PlayOpts = {}): void {
    if (!this.mixer) return
    const clip = this.clips.get(name)
    if (!clip) return
    if (this.currentClip === name && this.currentAction) {
      if (opts.timeScale !== undefined) this.currentAction.timeScale = opts.timeScale
      return
    }
    const isGait = (n: string | null) => n === 'Running_A' || n === 'Walking_A'
    const strideSync = isGait(this.currentClip) && isGait(name) && this.currentAction
    const phase = strideSync
      ? (this.currentAction!.time / Math.max(0.01, this.currentAction!.getClip().duration)) % 1
      : 0
    const fastOnset = name.includes('Attack') || name.includes('Dodge') || name.includes('Block') || name === 'Spellcast_Shoot'
    const fade = opts.fadeSec ?? (fastOnset ? 0.07 : strideSync ? 0.16 : 0.13)
    const action = this.mixer.clipAction(clip)
    action.reset()
    action.setLoop(opts.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
    action.clampWhenFinished = !!opts.clampWhenFinished
    action.time = phase * clip.duration
    if (opts.timeScale !== undefined) action.timeScale = opts.timeScale
    action.fadeIn(fade)
    action.play()
    if (this.currentAction && this.currentAction !== action) this.currentAction.fadeOut(fade)
    this.currentAction = action
    this.currentClip = name
  }

  update(dt: number): void { this.mixer?.update(dt) }

  flash(on: boolean): void {
    for (const m of this.materials) {
      m.emissive.setHex(on ? 0xff5040 : 0x000000)
      m.emissiveIntensity = on ? 0.9 : 0
    }
  }

  dispose(): void {
    this.root.removeFromParent()
    for (const m of this.materials) m.dispose()
  }
}
