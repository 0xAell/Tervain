// Hollowmere environment prop kit — CC0 KayKit meshes for the sunken-graveyard causeway.
// Self-contained: no sim imports, no lights created here (renderer owns lights), no
// side effects on import (network loads only happen inside EnvKit.load()).
//
// Source packs (see public/models/env/PROVENANCE.md for full attribution):
//   - KayKit Dungeon Remastered 1.0  (pillar, rubble — single-file .glb, embedded textures)
//   - KayKit Halloween Bits 1.0      (grave, arch, lantern, scatter — .gltf + .bin + shared PNG)
//
// ---------------------------------------------------------------------------------------
// Measured-once size table (native bbox from the source mesh, before any bake) and the
// scale factor baked into each template at EnvKit.load() time so its world-space height
// matches the role target. Native numbers were captured once via an offline glTF-JSON /
// GLB-chunk parse of the exact files under public/models/env/ (accessor min/max, walked
// through the node transform hierarchy) and are reproduced here for human reference only —
// the actual bake at runtime re-measures each template's THREE.Box3 live, so this table
// will not silently go stale if a source file is swapped.
//
//   role      file                        native H (m)   target H (m)   baked scale
//   --------  --------------------------  ------------   ------------   -----------
//   pillar    pillar.gltf.glb                   4.000          2.8         0.700
//   pillar    pillar_decorated.gltf.glb          4.000          2.8         0.700
//   grave     gravestone.gltf                    1.600          1.2         0.750
//   grave     gravemarker_A.gltf                 1.196          1.2         1.003
//   grave     gravemarker_B.gltf                 1.179          1.2         1.018
//   stone     rubble_large.gltf.glb              3.496          0.9         0.257
//   stone     rubble_half.gltf.glb               3.500          0.9         0.257
//   arch      arch.gltf                          4.414          3.8         Y=0.861
//             (native walk-through opening 2.273m at 30–75% height band)     XZ=1.100
//                                                                    -> opening 2.500m
//   lantern   post_lantern.gltf                  3.300          2.1         0.636
//             (post + hanging-lantern-on-arm combo; cage/lantern sub-mesh
//              world-space center measured at native y=2.396 -> baked lightY ≈ 1.52m)
//   scatter   bone_A / ribcage / coffin / skull / fence_seperate / tree_dead_small
//             (kept at native scale — all already sit in the 0.2–3.0m range that reads
//              correctly as ground clutter next to the player)
// ---------------------------------------------------------------------------------------

import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export type ObstacleKind = 'pillar' | 'grave' | 'arch' | 'stone'

const MODEL_BASE = './models/env/'

const PILLAR_FILES = ['pillar.gltf.glb', 'pillar_decorated.gltf.glb']
const GRAVE_FILES = ['gravestone.gltf', 'gravemarker_A.gltf', 'gravemarker_B.gltf']
const STONE_FILES = ['rubble_large.gltf.glb', 'rubble_half.gltf.glb']
const ARCH_FILE = 'arch.gltf'
const LANTERN_FILE = 'post_lantern.gltf'
// Scatter cycle: bone pile, ribcage (2nd bone-pile flavor), one coffin, a skull, a fence
// segment for the causeway spine edges, and a dead tree for barrow atmosphere. Kept to
// 6 kinds per the "restrained" brief; kitschy Halloween-party props (pumpkins etc.) skipped.
const SCATTER_FILES = ['bone_A.gltf', 'ribcage.gltf', 'coffin.gltf', 'skull.gltf', 'fence_seperate.gltf', 'tree_dead_small.gltf']

const TARGET_HEIGHT_PILLAR = 2.8
const TARGET_HEIGHT_GRAVE = 1.2
const TARGET_HEIGHT_STONE = 0.9
const TARGET_HEIGHT_ARCH = 3.8
const TARGET_ARCH_OPENING = 2.5
const TARGET_HEIGHT_LANTERN = 2.1

interface Template {
  /** Pre-scaled, recentered so local origin = ground-level bbox center. Ready to .clone(). */
  root: THREE.Object3D
}

/** Live THREE.Box3 of a whole hierarchy, world-space (object must not yet be parented under a moved ancestor). */
function measureBox(object: THREE.Object3D): THREE.Box3 {
  object.updateMatrixWorld(true)
  return new THREE.Box3().setFromObject(object)
}

/**
 * Estimate the walk-through opening width of an arch-shaped mesh by histogramming vertex
 * X positions inside a mid-height band (30%–75% of the model's height) and returning the
 * widest empty gap. Works directly off the loaded geometry so it stays correct if the
 * source arch mesh is ever swapped for a different one.
 */
function estimateOpeningWidth(root: THREE.Object3D): number {
  const box = measureBox(root)
  const bandLo = box.min.y + (box.max.y - box.min.y) * 0.3
  const bandHi = box.min.y + (box.max.y - box.min.y) * 0.75
  const xs: number[] = []
  const v = new THREE.Vector3()
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return
    mesh.updateMatrixWorld(true)
    const pos = mesh.geometry.getAttribute('position')
    if (!pos) return
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      v.applyMatrix4(mesh.matrixWorld)
      if (v.y >= bandLo && v.y <= bandHi) xs.push(v.x)
    }
  })
  xs.sort((a, b) => a - b)
  let maxGap = 0
  for (let i = 1; i < xs.length; i++) {
    const gap = (xs[i] as number) - (xs[i - 1] as number)
    if (gap > maxGap) maxGap = gap
  }
  return maxGap
}

/**
 * Recenter a loaded gltf scene so its local origin sits at ground level (min.y) and
 * horizontal bbox center, then wrap it in a scaled outer group. Instances are made by
 * cloning `root`; the bake (recenter + scale) happens once here, at load time.
 */
function bakeTemplate(scene: THREE.Object3D, scaleX: number, scaleY: number, scaleZ: number): Template {
  const box = measureBox(scene)
  const center = box.getCenter(new THREE.Vector3())
  scene.position.set(scene.position.x - center.x, scene.position.y - box.min.y, scene.position.z - center.z)
  const root = new THREE.Group()
  root.add(scene)
  root.scale.set(scaleX, scaleY, scaleZ)
  return { root }
}

function bakeUniform(scene: THREE.Object3D, targetHeight: number): Template {
  const box = measureBox(scene)
  const nativeHeight = box.max.y - box.min.y || 1
  const scale = targetHeight / nativeHeight
  return bakeTemplate(scene, scale, scale, scale)
}

/** Cheap deterministic hash so the same variantSeed always yields the same pick. */
function pickIndex(seed: number, count: number): number {
  const n = Math.floor(Math.abs(seed))
  return count > 0 ? n % count : 0
}

export class EnvKit {
  private constructor(
    private readonly pillars: Template[],
    private readonly graves: Template[],
    private readonly stones: Template[],
    private readonly arch: Template,
    private readonly lanternTemplate: Template,
    private readonly lanternLightY: number,
    private readonly scatter: Template[],
  ) {}

  static async load(): Promise<EnvKit> {
    const loader = new GLTFLoader()
    const loadScene = (file: string): Promise<THREE.Object3D> =>
      loader.loadAsync(MODEL_BASE + file).then((gltf) => gltf.scene)

    const [pillarScenes, graveScenes, stoneScenes, archScene, lanternScene, scatterScenes] = await Promise.all([
      Promise.all(PILLAR_FILES.map(loadScene)),
      Promise.all(GRAVE_FILES.map(loadScene)),
      Promise.all(STONE_FILES.map(loadScene)),
      loadScene(ARCH_FILE),
      loadScene(LANTERN_FILE),
      Promise.all(SCATTER_FILES.map(loadScene)),
    ])

    const pillars = pillarScenes.map((s) => bakeUniform(s, TARGET_HEIGHT_PILLAR))
    const graves = graveScenes.map((s) => bakeUniform(s, TARGET_HEIGHT_GRAVE))
    const stones = stoneScenes.map((s) => bakeUniform(s, TARGET_HEIGHT_STONE))

    // Arch: non-uniform bake — Y hits the target height, X/Z is widened so the
    // walk-through opening clears TARGET_ARCH_OPENING regardless of the height scale.
    const archBox = measureBox(archScene)
    const archNativeHeight = archBox.max.y - archBox.min.y || 1
    const archNativeOpening = estimateOpeningWidth(archScene) || archNativeHeight
    const archScaleY = TARGET_HEIGHT_ARCH / archNativeHeight
    const archScaleXZ = TARGET_ARCH_OPENING / archNativeOpening
    const arch = bakeTemplate(archScene, archScaleXZ, archScaleY, archScaleXZ)

    // Lantern: find the sub-mesh whose node name marks it as the lantern/cage part,
    // measure its world-space vertical center in native units, then bake alongside the
    // uniform post scale so lightY lands exactly where the model's own cage geometry is.
    const lanternBox = measureBox(lanternScene)
    const lanternNativeHeight = lanternBox.max.y - lanternBox.min.y || 1
    const lanternScale = TARGET_HEIGHT_LANTERN / lanternNativeHeight
    let cageBox: THREE.Box3 | null = null
    lanternScene.traverse((obj) => {
      if (/lantern/i.test(obj.name)) {
        const b = measureBox(obj)
        cageBox = cageBox ? cageBox.union(b) : b
      }
    })
    const cageCenterYNative = cageBox ? ((cageBox as THREE.Box3).min.y + (cageBox as THREE.Box3).max.y) / 2 : lanternNativeHeight * 0.9
    const lanternLightY = (cageCenterYNative - lanternBox.min.y) * lanternScale
    const lanternTemplate = bakeUniform(lanternScene, TARGET_HEIGHT_LANTERN)

    // Scatter props: left at native scale (already appropriately sized ground clutter).
    const scatter = scatterScenes.map((s) => bakeTemplate(s, 1, 1, 1))

    return new EnvKit(pillars, graves, stones, arch, lanternTemplate, lanternLightY, scatter)
  }

  /** Fresh clone of a role's mesh, deterministically variant-picked by seed. */
  makeObstacle(kind: ObstacleKind, variantSeed: number): THREE.Object3D {
    if (kind === 'arch') return this.arch.root.clone(true)
    const pool = kind === 'pillar' ? this.pillars : kind === 'grave' ? this.graves : this.stones
    const idx = pickIndex(variantSeed, pool.length)
    const template = pool[idx] ?? pool[0]
    return (template as Template).root.clone(true)
  }

  /** Fresh lantern-post clone plus the world-space Y (relative to the post's own base) where its cage/flame sits. */
  makeLanternPost(): { group: THREE.Object3D; lightY: number } {
    return { group: this.lanternTemplate.root.clone(true), lightY: this.lanternLightY }
  }

  /** Fresh scatter-decor clone, cycling deterministically through the available kinds. */
  makeScatter(kindIndex: number): THREE.Object3D {
    const idx = pickIndex(kindIndex, this.scatter.length)
    const template = this.scatter[idx] ?? this.scatter[0]
    return (template as Template).root.clone(true)
  }

  /** Number of distinct scatter kinds available (for callers driving a cycling index). */
  listScatterKinds(): number {
    return this.scatter.length
  }
}
