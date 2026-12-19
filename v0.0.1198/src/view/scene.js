// Renderer, sky, sun and moon, fog and the day's light. Colours follow the hour and the realm underfoot.
import * as THREE from 'three'
import { sky } from './sky.js'
import { shared } from './materials.js'

export const QUALITY = {
  low: { pixel: 0.75, shadow: 1024, view: 2600, flora: 380, grass: 0, lights: 4 },
  medium: { pixel: 1, shadow: 2048, view: 4200, flora: 620, grass: 1, lights: 8 },
  high: { pixel: 1.5, shadow: 4096, view: 6500, flora: 900, grass: 1, lights: 12 },
}

// Haze per biome: [day colour, density at noon]. Ash hangs over the Ember Reach, dust over Sunmere, mist in the fen.
const HAZE = {
  heartland: [0xbfd2e0, 1.0],
  fjord: [0xc4d2dc, 1.15],
  ember: [0xb9a597, 1.9],
  highland: [0xcfdcea, 0.75],
  desert: [0xe0cda8, 1.3],
  fen: [0xb4c3b2, 2.0],
  isle: [0xc8d6e2, 1.0],
  sea: [0xc2d4e2, 0.9],
}

const c = (h) => new THREE.Color(h)
const lerpC = (a, b, t) => a.clone().lerp(b, t)

export class Stage {
  constructor(canvas, quality = 'medium') {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.62
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.25, 30000)
    this.scene.fog = new THREE.FogExp2(0xbfd2e0, 0.00022)

    this.sky = sky()
    this.scene.add(this.sky)

    this.stars = this.makeStars()
    this.stars.scale.setScalar(0.42)
    this.scene.add(this.stars)
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(206, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xe9ecf2, fog: false }),
    )
    this.scene.add(this.moon)

    this.hemi = new THREE.HemisphereLight(0xbcd6ff, 0x5a4a36, 0.9)
    this.scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3)
    this.sun.castShadow = true
    this.sun.shadow.bias = -0.00012
    this.sun.shadow.normalBias = 0.065
    const sc = this.sun.shadow.camera
    sc.left = -90
    sc.right = 90
    sc.top = 90
    sc.bottom = -90
    sc.near = 10
    sc.far = 900
    this.scene.add(this.sun, this.sun.target)
    this.fill = new THREE.DirectionalLight(0x9ab8ff, 0.25)
    this.scene.add(this.fill, this.fill.target)

    this.haze = { col: c(HAZE.heartland[0]), dens: HAZE.heartland[1] }
    this.setQuality(quality)
    this.resize()
    addEventListener('resize', () => this.resize())
  }

  setQuality(q) {
    this.quality = QUALITY[q] ? q : 'medium'
    const Q = QUALITY[this.quality]
    this.Q = Q
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pixel))
    this.sun.shadow.mapSize.set(Q.shadow, Q.shadow)
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose()
      this.sun.shadow.map = null
    }
    this.camera.far = Q.view * 4
    this.camera.updateProjectionMatrix()
  }

  resize() {
    const w = innerWidth
    const h = innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  makeStars() {
    const n = 1800
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    let seed = 7
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1
      const a = r() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const y = Math.abs(u)
      pos.set([Math.cos(a) * s * 20000, y * 20000 + 400, Math.sin(a) * s * 20000], i * 3)
      const b = 0.5 + r() * 0.5
      col.set([b, b * (0.9 + r() * 0.1), b * (0.85 + r() * 0.2)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const m = new THREE.PointsMaterial({
      size: 2.2,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    })
    return new THREE.Points(g, m)
  }

  // hour: 0..24; biome: the ground under the camera (or 'sea'); focus: where the shadows should be sharp.
  update(hour, biome, focus, dt) {
    const ang = ((hour - 6) / 24) * Math.PI * 2
    const sunDir = new THREE.Vector3(Math.cos(ang) * 0.82, Math.sin(ang), 0.42).normalize()
    const elev = sunDir.y
    const day = THREE.MathUtils.smoothstep(elev, -0.12, 0.18)
    const dusk = Math.max(0, 1 - Math.abs(elev - 0.055) / 0.43) * (elev > -0.2 ? 1 : 0)
    const night = 1 - day
    shared.night.value = night
    shared.sunDir.value.copy(elev > -0.05 ? sunDir : sunDir.clone().negate())

    const u = this.sky.material.uniforms
    u.sunPosition.value.copy(sunDir)
    u.twilight.value = dusk
    u.cover.value = biome === 'ember' ? 0.49 : biome === 'desert' ? 0.626 : biome === 'fen' ? 0.46 : 0.554
    this.sky.position.copy(this.camera.position)
    this.renderer.toneMappingExposure = 0.83 + night * 0.37

    this.stars.material.opacity = THREE.MathUtils.smoothstep(night, 0.55, 1) * 0.95
    const mAng = ang + Math.PI * 0.94
    this.moon.position
      .set(Math.cos(mAng) * 0.82, Math.sin(mAng), -0.35)
      .normalize()
      .multiplyScalar(8400)
      .add(this.camera.position)
    this.moon.visible = this.moon.position.y > this.camera.position.y + 120
    this.stars.position.copy(this.camera.position)

    const warm = c(0xffb070)
    const noon = c(0xfff4e2)
    const sunCol = lerpC(warm, noon, THREE.MathUtils.smoothstep(elev, 0.05, 0.54))
    shared.sunColor.value.copy(sunCol)
    this.sun.color.copy(elev > -0.05 ? sunCol : c(0x9ab4e8))
    this.sun.intensity = elev > -0.05 ? 0.4 + day * 3.36 : 1.34
    this.hemi.intensity = 1.93 + day * 0.53
    this.hemi.color.copy(lerpC(c(0x879dca), c(0xc6e4ff), day))
    this.hemi.groundColor.copy(lerpC(c(0x76676f), c(0xb39071), day))
    this.fill.intensity = 0.83 + day * 0.04

    // Shadows follow the focus point; snapped to texels so they do not swim.
    const light = elev > -0.05 ? sunDir : this.moon.position.clone().sub(this.camera.position).normalize()
    const snap = 180 / this.Q.shadow
    const fx = Math.round(focus.x / snap) * snap
    const fz = Math.round(focus.z / snap) * snap
    this.sun.target.position.set(fx, focus.y, fz)
    this.sun.position.set(fx + light.x * 400, focus.y + Math.max(light.y, 0.15) * 400, fz + light.z * 400)
    this.fill.position.set(focus.x - light.x * 100, focus.y + 100, focus.z - light.z * 100)
    this.fill.target.position.copy(this.sun.target.position)

    const want = HAZE[biome] || HAZE.heartland
    const k = Math.min(1, dt * 0.6)
    this.haze.col.lerp(c(want[0]), k)
    this.haze.dens += (want[1] - this.haze.dens) * k
    const hz = this.haze.col.clone()
    const nightFog = c(0x0c1220)
    const duskFog = c(0xffb472)
    let fogCol = lerpC(nightFog, hz, day)
    fogCol.lerp(duskFog, dusk * 0.69)
    this.scene.fog.color.copy(fogCol)
    const view = this.Q.view
    this.scene.fog.density = (1.6 / view) * this.haze.dens * (1 + night * 0.4)
    shared.horizon.value.copy(fogCol)
    shared.zenith.value.copy(lerpC(c(0x050c23), c(0x2766a3), day).lerp(c(0x686791), dusk * 0.63))
    this.renderer.setClearColor(fogCol)
    return { day, night, dusk, elev, fog: fogCol }
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }
}
