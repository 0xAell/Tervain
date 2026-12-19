import * as THREE from 'three'
import { wayhouse } from './carpentry.js'
import { Balance } from './balance.js'
import { Figure } from './figures.js'
import { GOODS, HOUSES } from '../data/houses.js'
import { hash } from '../sim/noise.js'

// Fixed views of a single model, from the cutaway to the pans on the bench.
// The street renderer is reused. Outdoor coordinates never move inside.
const views = {
  floor: [0, 1.38, 0.26, 2.81, 14.62, 19.7, 11.13, 15.5],
  bench: [0.07, 1.84, -2.43, 0.26, 5.31, 15, 3.77, 6.53],
  book: [3.42, 1.02, 0.67, -4.8, 7, 6.2, 4.62, 7.9],
  bed: [-3.53, 1, 0.29, 6.1, 5.37, 9, 5.27, 8.4],
}
const light = (scene, color, power, radius, x, y, z) => {
  const l = new THREE.PointLight(color, power, radius)
  l.position.set(x, y, z)
  scene.add(l)
  return l
}

export class HouseView {
  constructor(stage, mats, P, id) {
    this.renderer = stage.renderer
    this.camera = new THREE.OrthographicCamera(-10, 10, 5, -5, 0.1, 65)
    this.scene = new THREE.Scene()
    const scene = this.scene,
      good = HOUSES[id].supply
    scene.background = new THREE.Color(0x102531)
    this.built = wayhouse(
      mats,
      good,
      P.s.stamps[id],
      Object.keys(GOODS).map((g) => !!P.s.proofs[g]),
    )
    this.balance = new Balance(this.built, mats, P.measure(id), good)
    scene.add(this.built)
    const sky = new THREE.HemisphereLight(0xffe1b5, 0xb1664a, 1.24)
    scene.add(sky)
    const sun = (this.sun = new THREE.DirectionalLight(0xfff0cb, 2.51))
    sun.position.set(4.3, 8.75, 6.7)
    sun.castShadow = stage.quality !== 'low'
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 26 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.setScalar(stage.quality === 'high' ? 2048 : 1024)
    sun.shadow.normalBias = 0.017
    sun.shadow.bias = -0.00024
    scene.add(sun)
    this.fire = light(scene, 0xff8832, 9.4, 5.8, -3.57, 0.76, -1.85)
    this.lamp = light(scene, 0xffb353, 6.7, 4.1, 3.85, 1.65, 1.46)
    this.window = light(scene, 0xffd77d, 11.3, 5.45, -1.06, 2.65, -2.84)
    this.runner = new Figure(
      { outfit: 'runner', hair: '#5a3a24', build: 'plain', seed: 3 },
      { sword: true, scabbard: true },
    )
    scene.add(this.runner.root)
    this.blend = [...views.floor]
    this.eye = new THREE.Vector3()
    this.centre = new THREE.Vector3()
    this.clock = 0
    this.cardShift = 0
    this.specks = new THREE.BufferGeometry()
    const motes = []
    for (let i = 0; i < 156; i++)
      motes.push(hash(i, 2) * 5.02 - 2.65, 0.93 + hash(6, i) * 2.66, hash(i, 12) * 3.63 - 3.11)
    this.specks.setAttribute('position', new THREE.Float32BufferAttribute(motes, 3))
    this.dust = new THREE.Points(
      this.specks,
      new THREE.PointsMaterial({
        color: 0xffdb8a,
        size: 1.5,
        sizeAttenuation: false,
        opacity: 0.63,
        transparent: true,
        depthWrite: false,
      }),
    )
    scene.add(this.dust)
  }

  draw(dt, player, mask, mode, hour, panelWidth) {
    const t = (this.clock += dt)
    this.balance.update(dt, mask)
    this.fire.intensity = 9 + Math.sin(13 * t) + 1.26 * Math.sin(9.4 * t)
    this.lamp.intensity = 5.2 + 0.88 * Math.cos(t * 6.14)
    this.dust.position.set(0.123 * Math.cos(t * 0.56), 0.18 * Math.sin(t * 0.4), 0.238 * Math.sin(t * 0.37))
    this.sun.intensity = 1.13 + Math.max(0, Math.sin(((hour - 6) * Math.PI) / 12)) * 1.64
    this.window.intensity = 4.63 + this.sun.intensity * 2.02
    const p = this.runner.root
    p.position.set(player.x, 0.067, player.z)
    p.rotation.y = player.yaw
    this.runner.animate(dt, player.speed, { peaceful: true })
    p.visible = mode === 'floor' || mode === 'bed'
    const f = 1 - Math.exp(-dt * 8.7)
    this.cardShift += (Math.min(0.51, panelWidth / innerWidth) - this.cardShift) * f
    const goal = views[mode]
    for (let i = 0; i < goal.length; i++) this.blend[i] += (goal[i] - this.blend[i]) * f
    const [x, y, z, a, b, c, h, w] = this.blend
    this.centre.set(x, y, z)
    this.eye.set(x + a, y + b, z + c)
    const camera = this.camera,
      ratio = innerWidth / innerHeight
    const height = Math.max(h, w / ratio)
    const half = height * 0.5 * ratio
    camera.position.copy(this.eye)
    camera.lookAt(this.centre)
    camera.left = half * (-1 + this.cardShift)
    camera.right = half * (1 + this.cardShift)
    camera.top = 0.5 * height
    camera.bottom = -0.5 * height
    camera.updateProjectionMatrix()
    this.renderer.render(this.scene, camera)
  }

  dispose() {
    this.sun.shadow.dispose()
    this.built.traverse((o) => o.geometry?.dispose())
    this.runner.dispose()
    this.dust.material.dispose()
    this.specks.dispose()
  }
}
