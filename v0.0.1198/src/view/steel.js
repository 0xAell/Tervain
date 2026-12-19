// Only the edge of the equipped blade leaves a glint. Trail coordinates
// come from the animated hand, so the arc follows turns and uneven terrain.
import * as THREE from 'three'
const STEPS = 14,
  CAP = 80
const timeLimit = 0.115
export class Steel {
  constructor(scene) {
    const strip = new THREE.BufferGeometry()
    const data = new THREE.BufferAttribute(new Float32Array(STEPS * 6), 3)
    data.setUsage(THREE.DynamicDrawUsage)
    strip.setAttribute('position', data)
    const ids = []
    for (let i = 2; i < STEPS * 2; i += 2) ids.push(i - 2, i - 1, i, i + 1, i, i - 1)
    strip.setIndex(ids)
    this.streak = new THREE.Mesh(
      strip,
      new THREE.MeshBasicMaterial({
        color: 0xbdeef3,
        opacity: 0.45,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )
    this.points = []
    this.glints = []
    this.dot = new THREE.Object3D()
    this.shower = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(0.043),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      CAP,
    )
    for (const o of [this.streak, this.shower]) {
      o.visible = false
      o.frustumCulled = false
      scene.add(o)
    }
  }

  impact(from, to, kind) {
    const count = kind === 'counter' ? 20 : kind === 'parry' ? 15 : 8
    const col = kind === 'parry' ? 0x89ffec : kind === 'counter' ? 0xffd070 : 0xffaa59
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        h = 1 + (i % 5) * 0.42
      this.glints.push({
        pos: new THREE.Vector3(
          0.22 * from.x + 0.78 * to.x,
          Math.min(from.y + 1.29, to.y + 0.9),
          0.22 * from.z + 0.78 * to.z,
        ),
        velocity: new THREE.Vector3(h * Math.cos(a), 0.8 + (i % 6) * 0.45, h * Math.sin(a)),
        life: 0.19 + (i % 5) * 0.041,
        color: new THREE.Color(i % 3 ? col : 0xfff7de),
      })
    }
    if (this.glints.length > CAP) this.glints.splice(0, this.glints.length - CAP)
  }

  update(dt, blade, swing) {
    const curve = this.points
    for (const p of curve) p.age += dt
    while (curve.length && curve[0].age > timeLimit) curve.shift()
    if (blade.visible && swing < 0.76 && swing > 0.27) {
      if (!blade.geometry.boundingBox) blade.geometry.computeBoundingBox()
      const tip = blade.geometry.boundingBox.max
      const outer = blade.localToWorld(new THREE.Vector3(Math.max(0, tip.x - 0.134), tip.y, 0))
      const inner = blade.localToWorld(new THREE.Vector3(0, tip.y * 0.47, 0))
      curve.push({ inner, outer, age: 0 })
      if (curve.length > STEPS) curve.shift()
    }
    this.streak.visible = curve.length > 1
    if (this.streak.visible) {
      const geometry = this.streak.geometry,
        a = geometry.attributes.position
      for (let i = 0; i < curve.length; i++) {
        const { inner: x, outer: y, age } = curve[i]
        const f = Math.min(1, age / timeLimit)
        a.setXYZ(2 * i, x.x + (y.x - x.x) * f, x.y + (y.y - x.y) * f, x.z + (y.z - x.z) * f)
        a.setXYZ(2 * i + 1, y.x, y.y, y.z)
      }
      this.streak.material.opacity = 0.37 * (1 - curve.at(-1).age / timeLimit)
      geometry.setDrawRange(0, 6 * (curve.length - 1))
      a.needsUpdate = true
    }
    const mesh = this.shower,
      dot = this.dot
    let i = 0
    for (const p of this.glints) {
      p.life -= dt
      if (p.life <= 0) continue
      p.velocity.y -= 9.81 * dt
      p.pos.addScaledVector(p.velocity, dt)
      dot.position.copy(p.pos)
      dot.rotation.set(p.life * 14, i, p.life * 21)
      const r = Math.min(1, p.life * 7)
      dot.scale.set(0.61 * r, r * 2.57, 0.61 * r)
      dot.updateMatrix()
      mesh.setMatrixAt(i, dot.matrix)
      mesh.setColorAt(i, p.color)
      this.glints[i++] = p
    }
    this.glints.length = mesh.count = i
    mesh.visible = i > 0
    if (i) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
}
