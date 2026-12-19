// A single patch can hold grasses, stalks or flowers. Only three instanced
// draws, even in the flax. Each seed head and petal bends with its stem.
import * as THREE from 'three'
import { shared } from './materials.js'
import { hash, noise } from '../sim/noise.js'
import { planting, crops } from '../sim/holdings.js'

const tau = Math.PI * 2,
  cellSize = 10
const up = new THREE.Vector3(0, 1, 0)
const names = ['grass', 'flower', 'oats']
const geometryCapacity = [10000, 4300, 7400]

export function tuft(kind) {
  const pos = [],
    colour = [],
    tip = [],
    normal = []
  const vertex = (x, y, z, light, head = 0) => {
    pos.push(x, y, z)
    colour.push(light, light, light)
    tip.push(head)
    normal.push(0, 1, 0)
  }
  const blade = (x, z, a, w, h, d) => {
    const u = Math.cos(a) * w,
      v = Math.sin(a) * w
    vertex(x + u, -0.04, z + v, 0.48)
    vertex(x - u, -0.04, z - v, 0.56)
    vertex(x + Math.sin(a) * d, h, z - Math.cos(a) * d, 1.34)
  }
  const count = kind === 'grass' ? 18 : kind === 'oats' ? 17 : 10
  for (let i = 0; i < count; i++) {
    const a = 2.39996 * i,
      r = 0.58 * Math.sqrt((i + 0.5) / count)
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    const scale = hash(i, 37, 128) * 0.32 + 0.75
    const h = (0.54 - 0.41 * r) * scale
    blade(x, z, a + hash(i, 70, 42) * 2, 0.048 + 0.041 * hash(i, 29, 32), h, h * 0.55)
  }
  const heads = kind === 'grass' ? 0 : kind === 'oats' ? 6 : 4
  for (let k = 0; k < heads; k++) {
    const a = k * 2.39996,
      r = 0.08 + 0.35 * Math.sqrt(k / heads)
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    const y = (0.57 + hash(k, 26, 38) * 0.2) * (kind === 'oats' ? 1 : 0.73)
    const u = Math.cos(a) * 0.019,
      v = Math.sin(a) * 0.019
    vertex(x - u, -0.035, z - v, 0.43)
    vertex(x + u, -0.035, z + v, 0.48)
    vertex(x, y + 0.02, z, 1)
    if (kind === 'oats') {
      const w = 2.18
      vertex(x, y - 0.17, z, 0.86, 1)
      vertex(x + u * w, y, z + v * w, 1.1, 1)
      vertex(x + 0.046, y + 0.096, z - 0.02, 1.4, 1)
      vertex(x, y - 0.17, z, 0.81, 1)
      vertex(x - u * w, y, z - v * w, 0.99, 1)
      vertex(x + 0.046, y + 0.096, z - 0.02, 1.42, 1)
    } else {
      for (let j = 0; j < 5; j++) {
        const b = a + (tau * j) / 5
        const cx = x + Math.cos(b) * 0.081,
          cz = z + Math.sin(b) * 0.081
        const dy = y + 0.034 + 0.041 * Math.sin(b * 3)
        vertex(x, y - 0.016, z, 0.71, 1)
        vertex(cx - 0.047 * Math.sin(b), dy, cz + 0.047 * Math.cos(b), 1.33, 1)
        vertex(cx + 0.047 * Math.sin(b), dy, cz - 0.047 * Math.cos(b), 1.19, 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [key, arr, n] of [
    ['position', pos, 3],
    ['color', colour, 3],
    ['normal', normal, 3],
    ['aHead', tip, 1],
  ]) {
    g.setAttribute(key, new THREE.Float32BufferAttribute(arr, n))
  }
  return g
}

function wind(radius) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uFieldTime: shared.time,
      uFieldWind: shared.wind,
      uFieldPlayer: shared.player,
      uFieldRadius: radius,
    })
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
     attribute float aHead;
     attribute vec3 aPetal;
     uniform float uFieldTime, uFieldRadius;
     uniform vec2 uFieldWind;
     uniform vec3 uFieldPlayer;`,
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
     vColor.xyz=mix(vColor.xyz, color.xyz*aPetal, aHead);`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
     vec2 root = instanceMatrix[3].xz;
     vec2 offset = root-uFieldPlayer.xz;
     float reach = length(offset);
     float blade=max(0.,position.y);
     float windPhase=dot(root,vec2(.21,.38))-uFieldTime*1.72;
     float gust=.55*sin(windPhase)+.32*sin(.4*windPhase+root.y*.38-uFieldTime*.9);
     vec2 drift=uFieldWind*(.24+gust)*blade*blade*.51;
     float stepOn=1.-smoothstep(.18,1.30,reach);
     drift+=offset/max(reach,.001)*stepOn*blade*.88;
     // Bring the world wind and the footfall into the rotated blade.
     transformed.xz+=vec2(dot(drift,normalize(instanceMatrix[0].xz)),dot(drift,normalize(instanceMatrix[2].xz)));
     transformed.y-=stepOn*blade*.6;
     float span=1.-smoothstep(uFieldRadius*.58,uFieldRadius-4.5,reach);
     // Clear a narrow sightline when the chase camera dips below the
     // seed heads. At normal eye height the field keeps its full height.
     vec3 sight=uFieldPlayer+vec3(0.,1.45,0.)-cameraPosition;
     float t=clamp(dot(root-cameraPosition.xz,sight.xz)/max(.001,dot(sight.xz,sight.xz)),0.,1.);
     vec3 path=cameraPosition+t*sight;
     float edge=smoothstep(.45,1.85,distance(root,path.xz));
     float shoulder=smoothstep(.42,1.8,path.y-instanceMatrix[3].y);
     span*=max(edge,shoulder);
     transformed.y=transformed.y*span-.08*(1.-span);
     transformed.xz*=min(1.,span*2.);
     vColor.xyz*=.96+.14*gust;
    `,
      )
    // Double-sided blades use one sky-facing normal on either side.
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
     normal*=faceDirection;`,
    )
  }
  return mat
}

export class Meadow {
  constructor(world, scene, palettes, blocked) {
    this.W = world
    this.palettes = palettes
    this.blocked = blocked
    this.radius = { value: 0 }
    this.cells = new Map()
    this.center = null
    const material = wind(this.radius)
    this.meshes = names.map((kind, i) => {
      const count = geometryCapacity[i]
      const geometry = tuft(kind)
      const petal = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3)
      geometry.setAttribute('aPetal', petal.setUsage(THREE.DynamicDrawUsage))
      const mesh = new THREE.InstancedMesh(geometry, material, count)
      mesh.name = 'Meadow · ' + kind
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.setColorAt(0, new THREE.Color())
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.count = 0
      scene.add(mesh)
      return mesh
    })
  }
  setQuality(q) {
    this.radius.value = q.grass ? (q.pixel > 1 ? 63 : 49) : 31
    this.center = null
  }
  cell(i, j) {
    const key = i * 100000 + j
    if (this.cells.has(key)) return this.cells.get(key)
    const list = [],
      T = this.W.terrain,
      plot = {},
      sample = {}
    const hall = this.W.places.moot_stone
    // One jittered planting per square prevents barren pockets close to
    // the camera without adding a grid. Use the site's height throughout.
    for (let k = 0; k < 64; k++) {
      const x = (i + ((k & 7) + hash(i, j, k * 7 + 12)) / 8) * cellSize
      const z = (j + ((k >> 3) + hash(i, j, k * 7 + 13)) / 8) * cellSize
      if (Math.abs(hall.x - x) < 21 && Math.hypot(x - hall.x, z - hall.z) < 21) continue
      const s = T.sample(x, z, sample)
      if (!s.realm || s.road > 0.065 || s.pave > 0.01 || s.glow > 0 || s.yard > 0.8) continue
      if (s.h - s.water < (s.biome === 5 ? 0.32 : 1.7)) continue
      if ((s.biome === 1 && s.h > 344) || (s.biome === 3 && s.h > 540)) continue
      const seed = hash(i, j, k * 7 + 14)
      const density =
        s.biome === 4 ? (s.forest > 0.1 ? 0.75 : 0.074) : s.biome === 2 ? 0.27 : s.biome === 1 ? 0.63 : 0.93
      if (seed > density * (1 - 0.28 * s.forest - s.yard * 0.62) || this.blocked(x, z)) continue
      const dx = (T.height(x + 0.55, z) - s.h) / 0.55,
        dz = (T.height(x, z + 0.55) - s.h) / 0.55
      const slope = Math.hypot(dx, dz)
      if (slope > 0.73) continue
      const B = this.palettes[s.biome] || this.palettes[6]
      const kind = planting(s, x, z, slope, plot)
      const patch = noise(x * 0.084, z * 0.084, 173)
      const crop = plot.cover > 0.42 && seed < plot.cover ? crops[kind] : null
      const scatter = hash(i, j, k * 7 + 15)
      const flower = !!crop || scatter < 0.019 + Math.max(0, patch - 0.05) * 0.73
      const index = crop === crops[1] ? 2 : flower ? 1 : 0
      const group = Math.floor(Math.abs(noise(x * 0.026, z * 0.026, 711) * 5)) % Math.max(1, B.flowers.length)
      const hue = crop?.head ?? B.flowers[group] ?? 0xf2c976
      const tint = crop?.leaf ?? B.grass[patch + 0.46 * seed > 0.21 ? 1 : 0]
      const height = (crop?.size ?? (s.biome === 5 ? 1.28 : 0.88)) * (0.8 + 0.53 * scatter + patch * 0.48)
      const angle = hash(i, j, k * 7 + 16) * tau
      const leaf = new THREE.Color(tint).multiplyScalar(0.79 + 0.43 * seed + patch * 0.21)
      list.push({ x, z, y: s.h, dx, dz, angle, height, leaf, hue, index })
    }
    this.cells.set(key, list)
    // Evict by area, so a crossing cannot fill the heap with coastline.
    if (this.cells.size > 480) this.cells.delete(this.cells.keys().next().value)
    return list
  }
  update(focus, force) {
    if (!force && this.center && Math.hypot(focus.x - this.center.x, focus.z - this.center.z) < 4) return
    this.center = { x: focus.x, z: focus.z }
    const m = new THREE.Matrix4(),
      v = new THREE.Vector3(),
      n = new THREE.Vector3(),
      scale = new THREE.Vector3()
    const q = new THREE.Quaternion(),
      r = new THREE.Quaternion(),
      col = new THREE.Color()
    const R = this.radius.value
    for (const mesh of this.meshes) mesh.count = 0
    for (let i = Math.floor((focus.x - R) / cellSize); i <= Math.floor((focus.x + R) / cellSize); i++)
      for (let j = Math.floor((focus.z - R) / cellSize); j <= Math.floor((focus.z + R) / cellSize); j++) {
        if (Math.hypot((i + 0.5) * cellSize - focus.x, (j + 0.5) * cellSize - focus.z) > R + cellSize) continue
        for (const t of this.cell(i, j)) {
          if ((t.x - focus.x) ** 2 + (t.z - focus.z) ** 2 > R * R) continue
          const mesh = this.meshes[t.index],
            k = mesh.count
          if (k >= mesh.instanceMatrix.count) continue
          const wide = t.index === 2 ? 1.53 : 1.27
          n.set(-t.dx, 1, -t.dz).normalize()
          q.setFromUnitVectors(up, n).multiply(r.setFromAxisAngle(up, t.angle))
          mesh.setMatrixAt(k, m.compose(v.set(t.x, t.y - 0.037, t.z), q, scale.set(wide, t.height, wide)))
          mesh.setColorAt(k, t.leaf)
          col.setHex(t.hue)
          mesh.geometry.attributes.aPetal.setXYZ(k, col.r, col.g, col.b)
          mesh.count++
        }
      }
    for (const mesh of this.meshes) {
      if (!mesh.count) continue
      for (const att of [mesh.instanceMatrix, mesh.instanceColor, mesh.geometry.attributes.aPetal]) {
        att.clearUpdateRanges()
        att.addUpdateRange(0, mesh.count * att.itemSize)
        att.needsUpdate = true
      }
    }
  }
}
