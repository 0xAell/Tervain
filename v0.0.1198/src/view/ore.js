import * as THREE from 'three'
import { fragmentPose } from '../sim/fracture.js'

// Sample the vein in the unbroken stone. Vertices shared by two pieces always
// receive the same colour, including those on newly exposed cuts.
function vein(geometry) {
  const a = geometry.attributes.position
  const rock = new THREE.Color(0x645d59)
  const iron = new THREE.Color(0xd8a576)
  const colour = new THREE.Color()
  const rgb = []
  for (let i = 0; i < a.count; i++) {
    const u = a.getY(i) - 0.4 * a.getX(i) + 0.15 * Math.sin(7 * a.getZ(i))
    colour.copy(rock).lerp(iron, 0.84 * Math.exp(-32 * u * u))
    rgb.push(colour.r, colour.g, colour.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  return geometry
}
export function oreStone() {
  return vein(new THREE.DodecahedronGeometry(0.8, 0).scale(1, 0.7, 1))
}

// Cut along the twelve face normals, then from each surface triangle to
// the centre. Winding on the three interior sides opposes the exterior edge.
function wedges(outer) {
  const positions = []
  const pieces = []
  const groups = []
  const origin = new THREE.Vector3()
  const attr = outer.attributes.position
  for (let i = 0; i < attr.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(attr, i + k))
    const normal = THREE.Triangle.getNormal(a, b, c, new THREE.Vector3())
    let group = groups.findIndex((n) => n.dot(normal) > 0.99999)
    if (group < 0) group = groups.push(normal) - 1
    const axis = groups[group]
    const center = a.clone().add(b).add(c).multiplyScalar(0.25)
    const along = Math.atan2(axis.z, axis.x)
    const angle = (i / 3 + 1) * 2.399963
    const velocity = 1.1 + 0.22 * Math.cos(group * 3)
    pieces.push({
      group,
      center,
      axis: new THREE.Vector3(Math.sin(angle), 0.3, Math.cos(angle)).normalize(),
      dx: Math.cos(along) * velocity,
      dz: Math.sin(along) * velocity,
      lift: 3.8 + 0.5 * axis.y,
      kick: 0.18 * Math.sin(angle),
      spin: 4 * Math.cos(angle) + 2,
      veerX: Math.cos(angle) * 0.52,
      veerZ: Math.sin(angle) * 0.52,
    })
    for (const v of [a, b, c, b, a, origin, c, b, origin, a, c, origin]) positions.push(v.x, v.y, v.z)
  }
  return { pieces, positions }
}

// One recycled mesh and a ground-height sample per chip per strike. Cosmetic
// debris never joins navigation, picking, collision or the save.
export class OreBurst {
  constructor(outer, ground) {
    const { pieces, positions } = wedges(outer)
    this.pieces = pieces
    this.ground = ground
    this.original = new THREE.Float32BufferAttribute(positions, 3)
    this.points = this.original.clone().setUsage(THREE.DynamicDrawUsage)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', this.points)
    this.mesh = new THREE.Mesh(
      vein(geo),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    )
    this.mesh.name = 'Vein fragments'
    this.mesh.visible = false
    this.mesh.frustumCulled = false
    this.vertex = new THREE.Vector3()
    this.turn = new THREE.Quaternion()
  }
  strike(node, still = false) {
    if (still || node.kind !== 'ore') return false
    this.age = 0
    this.mesh.position.set(node.x, node.y + 0.1, node.z)
    this.mesh.rotation.y = node.x
    this.mesh.visible = true
    for (const piece of this.pieces) {
      const v = this.vertex.set(piece.center.x + 0.7 * piece.dx, 0, piece.center.z + 0.7 * piece.dz)
      v.applyQuaternion(this.mesh.quaternion).add(this.mesh.position)
      const h = this.ground(v.x, v.z) - node.y
      piece.floor = Math.min(piece.center.y + 0.35, THREE.MathUtils.clamp(h, -0.36, 0.36))
    }
    this.update(0)
    return true
  }
  update(dt, still = false) {
    if (!this.mesh.visible) return
    this.age += dt
    if (still || this.age >= 1.4) {
      this.mesh.visible = false
      return
    }
    let i = 0
    const v = this.vertex
    for (const piece of this.pieces) {
      const pose = fragmentPose(piece, this.age)
      this.turn.setFromAxisAngle(piece.axis, pose.spin)
      for (let j = 0; j < 12; j++, i++) {
        v.fromBufferAttribute(this.original, i)
          .sub(piece.center)
          .multiplyScalar(pose.size)
          .applyQuaternion(this.turn)
          .add(piece.center)
        this.points.setXYZ(i, v.x + pose.x, v.y + pose.y, v.z + pose.z)
      }
    }
    this.points.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
}
