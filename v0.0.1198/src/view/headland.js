// Animated details on Wellcross light. World-space axes and the clock's
// local rotations are independent so both follow the working pier model.
import * as THREE from 'three'
import { CLOCK_FACES } from './harbours.js'
import { G, Kit } from './kit.js'
import { hash } from '../sim/noise.js'

const tau = Math.PI * 2

function gullGeometry() {
  const k = new Kit()
  const prim = (c, ...p) => k.add('solid', new THREE.OctahedronGeometry(1), c, p)
  prim(0xffefd4, 0, 0, 0, 0, 0.13, 0.135, 0.44)
  prim(0xfffaf0, 0, 0.085, 0.27, 0, 0.122, 0.13, 0.19)
  prim(0xdf8138, 0, 0.053, 0.456, 0, 0.04, 0.045, 0.143)
  prim(0x8193a1, 0, 0.03, -0.4, 0, 0.17, 0.033, 0.26)
  return k.build({ solid: new THREE.MeshBasicMaterial({ vertexColors: true }) })
}

// Shared, segmented flight surfaces. The inner wing sweeps up before the
// flexible outer feathers. Staggered glides hold the characteristic V.
function wingGeometry(side) {
  const strip = [
    [0, 0.16, -0.18],
    [0.39, 0.31, -0.082],
    [0.59, 0.27, -0.014],
    [0.825, 0.08, -0.25],
    [1.06, -0.18, -0.21],
  ]
  const pos = [],
    colors = []
  const push = (i, top) => {
    const [r, z1, z2] = strip[i]
    pos.push(side * r, 0, top ? z1 : z2)
    const color = new THREE.Color(i > 2 ? 0x283a4d : top ? 0xfff5df : 0xa2b3bf)
    colors.push(color.r, color.g, color.b)
  }
  for (let i = 0; i < strip.length - 1; i++) {
    push(i, 1)
    push(i + 1, 1)
    push(i, 0)
    push(i, 0)
    push(i + 1, 1)
    push(i + 1, 0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return g
}

function flock(root) {
  const prototype = gullGeometry()
  const wingMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const wings = [-1, 1].map(wingGeometry)
  const birds = Array.from({ length: 8 }, (_, i) => {
    const bird = prototype.clone()
    for (const wing of wings) bird.add(new THREE.Mesh(wing, wingMat))
    root.add(bird)
    bird.scale.setScalar(0.7 + hash(i, 51) * 0.32)
    return bird
  })
  return (t, night) => {
    for (const [i, b] of birds.entries()) {
      const phase = i * 1.37 + t * (0.164 + hash(i, 20) * 0.041)
      const r = 16 + hash(i, 13) * 19
      const lift = t * 0.53 + i * 3.1
      b.visible = night < 0.7
      if (!b.visible) continue
      b.position.set(
        Math.sin(phase) * r,
        7 + hash(i, 10) * 17 + Math.sin(lift) * 1.8,
        Math.cos(phase) * r * 0.77,
      )
      b.rotation.set(
        -0.12 * Math.cos(lift),
        Math.atan2(Math.cos(phase), -0.77 * Math.sin(phase)),
        -0.23 + 0.16 * Math.sin(lift * 0.7),
        'YXZ',
      )
      const flap = Math.max(0, Math.min(1, 3 * Math.sin(t * 1.25 + i) - 0.1))
      const a = 0.16 + 0.07 * Math.sin(lift) + 0.59 * Math.sin(t * 8.1 + i) * flap
      b.children[1].rotation.z = -a
      b.children[2].rotation.z = a
      b.children[1].rotation.x = b.children[2].rotation.x = 0.095 + flap * 0.17 * Math.cos(t * 8.1 + i)
    }
  }
}

function lightFan() {
  const g = new THREE.CylinderGeometry(7.5, 1.2, 132, 14, 1, true)
  g.translate(0, 66, 0).rotateX(Math.PI / 2)
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { strength: { value: 0 } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float strength;
      varying vec2 vUv;
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(1.,.78,.4,strength*pow(1.-vUv.y,2.4)*.135);
      }`,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.position.y = 24.3
  return mesh
}

export class Headland {
  constructor(W, scene, mats) {
    const pier = W.plans.wellcross.surfaces.find((s) => s.kind === 'pier')
    const light = W.plans.wellcross.lantern
    this.root = new THREE.Group()
    this.root.position.set(light.x, 0, light.z)
    this.root.rotation.y = pier.yaw - 1.8
    const needle = (length, w, depth) => {
      const k = new Kit()
      k.add('glow', G.box(w, length, 0.067), 0xffefbf, [0, -0.15, 0])
      k.add('glow', G.cone(w * 1.26, 0.3, 5), 0xffe2a3, [0, length - 0.21, 0])
      const hand = k.build(mats)
      hand.position.set(0, 18.12, depth)
      return hand
    }
    const short = needle(0.88, 0.17, 3.74),
      long = needle(1.36, 0.11, 3.83)
    this.faces = CLOCK_FACES.map((angle) => {
      const face = new THREE.Group()
      face.rotation.y = angle
      const hour = short.clone(),
        minute = long.clone()
      face.add(hour, minute)
      this.root.add(face)
      return { hour, minute }
    })
    this.beam = lightFan()
    this.root.add(this.beam)
    this.birds = flock(this.root)
    scene.add(this.root)
  }
  update(t, hour, night, cam) {
    const light = this.root.position
    this.root.visible = Math.hypot(light.x - cam.x, light.z - cam.z) < 980
    if (!this.root.visible) return
    for (const face of this.faces) {
      face.hour.rotation.z = (-hour * tau) / 12
      face.minute.rotation.z = -hour * tau
    }
    this.beam.material.uniforms.strength.value = night
    this.beam.visible = night > 0.06
    this.beam.rotation.y = t * 0.46
    this.birds(t, night)
  }
}
