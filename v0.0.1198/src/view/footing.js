// One transparent draw for contact at shoes, hooves and cargo. Keeping
// these pools of shade small also lets them follow sloping market streets.
import * as THREE from 'three'

function softDisc() {
  const side = 64,
    data = new Uint8Array(side * side * 4)
  for (let i = 0; i < side * side; i++) {
    const u = ((i % side) + 0.5) / side - 0.5,
      v = (Math.floor(i / side) + 0.5) / side - 0.5
    const r = 4 * (u * u + v * v)
    data.set([255, 255, 255, Math.round(155 * Math.pow(Math.max(0, 1 - r), 3.5))], i * 4)
  }
  const image = new THREE.DataTexture(data, side, side)
  image.magFilter = image.minFilter = THREE.LinearFilter
  image.needsUpdate = true
  return image
}

const up = new THREE.Vector3(0, 1, 0)
export class Footing {
  constructor(scene, world) {
    const mat = new THREE.MeshBasicMaterial({
      map: softDisc(),
      color: 0x130d17,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, 100)
    this.shade.count = 0
    this.shade.frustumCulled = false
    this.shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.temp = new THREE.Object3D()
    this.normal = new THREE.Vector3()
    this.W = world
    this.shade.renderOrder = 3
    scene.add(this.shade)
  }
  add(point, r, onboard = false) {
    const { x, y, z } = point
    if (this.shade.count >= 100 || (x - this.p.x) ** 2 + (z - this.p.z) ** 2 > 55 ** 2) return
    const h = onboard ? y : this.W.groundAt(x, z, y)
    if (!onboard && Math.abs(y - h) > 1.45) return
    const normal = this.normal
    if (onboard || this.W.surfaceAt(x, z)) normal.copy(up)
    else {
      const dx = this.W.terrain.height(x - 0.23, z) - this.W.terrain.height(x + 0.23, z)
      const dz = this.W.terrain.height(x, z - 0.23) - this.W.terrain.height(x, z + 0.23)
      normal.set(dx, 0.46, dz).normalize()
    }
    this.temp.position.set(x, h + 0.037, z)
    this.temp.quaternion.setFromUnitVectors(up, normal)
    this.temp.scale.set(r, 1, r * 0.76)
    this.temp.updateMatrix()
    this.shade.setMatrixAt(this.shade.count++, this.temp.matrix)
  }
  update(g, postLife, extras, named, beasts) {
    this.p = g.p
    this.shade.count = 0
    this.add(g.p, 1.72, !!g.s.onboard)
    if (postLife.friend?.root.visible) this.add(postLife.friend.root.position, 1.56, !!g.s.onboard)
    for (const v of extras.values()) if (v.fig.root.visible) this.add(v.fig.root.position, 1.42)
    for (const v of named.values()) if (v.root.visible) this.add(v.root.position, 1.65)
    for (const v of beasts.values()) if (v.root.visible) this.add(v.root.position, 2.13)
    for (const v of postLife.active.values()) this.add(v.root.position, 3.64)
    this.shade.instanceMatrix.needsUpdate = true
  }
}
