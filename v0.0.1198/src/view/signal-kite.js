// The pilot's pennant. The two cloth panels share the woven pattern across
// their centre seam. Tiny pleats take the gust first and the tails follow.
import * as THREE from 'three'

function silk() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 640
  const c = canvas.getContext('2d')
  const shape = (paint, ...points) => {
    c.beginPath()
    for (const point of points) c.lineTo(...point)
    c.closePath()
    c.fillStyle = paint
    c.fill()
  }
  const coin = (r, color) => {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  const ink = '#192e40',
    wax = '#ffda8a',
    ivory = '#fff1bf',
    red = '#bb391c'
  c.translate(512, 292)
  c.fillStyle = red
  c.fillRect(-513, -300, 1026, 660)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    shape('#ee642c', [0, -291], [514, -118], [514, 171], [0, 300])
    shape(ink, [0, 67], [514, -152], [514, 351], [0, 355])
    shape('#087978', [0, 99], [514, -133], [514, 48], [0, 236])
    shape(wax, [0, 201], [513, -103], [513, -78], [0, 228])
    shape(ivory, [0, -97], [514, -154], [0, -70])
    shape('#812922', [0, -130], [514, -152], [0, -104])
    for (let i = 0; i < 5; i++) {
      const x = 188 + i * 48,
        y = 41 - i * 24
      shape(ivory, [x, y], [x + 28, y - 16], [x + 4, y + 9], [x - 26, y + 26])
    }
    c.restore()
  }
  shape(wax, [0, -290], [167, -12], [0, 344], [-167, -12])
  shape(ink, [0, -277], [158, -14], [0, 311], [-158, -14])
  c.fillStyle = '#dbac52'
  c.fillRect(-3, -290, 6, 648)
  for (let i = 0; i < 16; i++) {
    c.rotate(Math.PI / 8)
    shape(i % 2 ? wax : ivory, [-9, -62], [0, i % 4 === 3 ? -132 : i % 2 ? -106 : -89], [9, -62])
  }
  coin(70, wax)
  coin(63, ink)
  coin(56, '#e15622')
  coin(43, wax)
  // Warp and weft catch the same light on both sides.
  c.setTransform(1, 0, 0, 1, 0, 0)
  for (let x = 0; x < 1024; x += 6) {
    c.fillStyle = 'rgba(255,228,175,.08)'
    c.fillRect(x, 0, 1, 640)
    c.fillStyle = 'rgba(40,12,5,.08)'
    c.fillRect(0, x, 1024, 1)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const width = 2.52
const bottom = (u) =>
  -1.48 +
  1.39 * Math.sin(u * 3.9) +
  0.61 * u -
  0.55 * Math.sin(Math.PI * u) ** 2 -
  0.27 * Math.sin(u * 10) +
  2.05 * Math.pow(u, 6)
const top = (u) => 1.36 - 0.8 * Math.sin(u * 1.81) + 0.18 * u
const cols = 48,
  rows = 12,
  segments = 20
const index = (i, j) => i * (rows + 1) + j
function canopy(texture) {
  const pos = [],
    uv = [],
    colors = [],
    faces = []
  for (let i = 0; i <= cols; i++) {
    const x = ((i / cols) * 2 - 1) * width,
      u = Math.abs(x / width)
    const low = bottom(u),
      high = top(u)
    for (let j = 0; j <= rows; j++) {
      const v = j / rows,
        y = low + (high - low) * v
      const shade = (0.81 + 0.18 * Math.sin(Math.PI * v)) * (i % 6 === 0 ? 0.81 : 1)
      const trim = j === 0 || j === rows || i === 0 || i === cols
      pos.push(x, y, 0)
      uv.push(0.5 + x / (2 * width), 1 - (292 - y * 208) / 640)
      colors.push(shade, shade, shade)
      if (trim) colors.splice(-3, 3, 1, 0.85, 0.62)
      if (i < cols && j < rows) {
        const a = index(i, j),
          b = index(i + 1, j)
        faces.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.4)
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ map: texture, vertexColors: true, side: THREE.DoubleSide }),
  )
}

// End-to-end, inextensible silk strip. The head is pinned to a wing. Solve
// forward and back to keep slack from collecting on the leading links.
class Streamer {
  constructor(side) {
    this.side = side
    this.length = 0.145
    this.nodes = Array.from({ length: segments + 1 }, () => new THREE.Vector3())
    this.last = this.nodes.map(() => new THREE.Vector3())
    const geom = new THREE.BufferGeometry(),
      color = [],
      faces = []
    this.pos = new THREE.BufferAttribute(new Float32Array((segments + 1) * 6), 3).setUsage(
      THREE.DynamicDrawUsage,
    )
    for (let i = 0; i <= segments; i++) {
      const c = new THREE.Color(i === 0 || i % 6 < 2 ? 0xffcf63 : side < 0 ? 0xa12f19 : 0x057c7e)
      color.push(c.r, c.g, c.b, c.r * 0.74, c.g * 0.7, c.b * 0.6)
      const a = i * 2
      if (i < segments) faces.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    geom.setAttribute('position', this.pos)
    geom.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    geom.setIndex(faces)
    this.mesh = new THREE.Mesh(
      geom,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    )
    this.mesh.frustumCulled = false
    this.started = false
    this.prevAnchor = new THREE.Vector3()
    this.delta = new THREE.Vector3()
  }
  update(f, anchor, dt, quiet) {
    const count = Math.max(1, Math.ceil(dt * 100)),
      h = dt / count,
      ds = this.length
    const chain = this.nodes
    if (!this.started || anchor.distanceToSquared(chain[0]) > 7 || dt === 0) {
      for (let i = 0; i <= segments; i++) {
        chain[i].copy(anchor)
        chain[i].y -= i * ds * 0.8
        chain[i].z += i * ds * 0.6
        this.last[i].copy(chain[i])
      }
      this.prevAnchor.copy(anchor)
      this.started = true
      this.previousStep = h
    }
    for (let n = 1; n <= count && h > 0; n++) {
      chain[0].lerpVectors(this.prevAnchor, anchor, n / count)
      const drag = (Math.exp(-h * 5) * h) / (this.previousStep || h)
      this.previousStep = h
      for (let i = 1; i <= segments; i++) {
        const v = chain[i],
          old = this.last[i]
        this.delta.subVectors(v, old).multiplyScalar(drag)
        old.copy(v)
        v.add(this.delta)
        const wave = Math.sin(f.tick * 0.14 - i * 0.24 + this.side)
        v.x += (f.wind * 3 + wave * (quiet ? 1 : 7) + this.side * 2) * h * h
        v.y -= h * h * (14 + wave * (quiet ? 0.3 : 2))
        v.z += h * h * (9 + 3 * f.wind)
      }
      for (let pass = 0; pass < 8; pass++)
        for (let j = 1; j <= segments; j++) {
          const i = pass % 2 ? segments - j + 1 : j
          const a = chain[i - 1],
            b = chain[i]
          const d = this.delta.subVectors(b, a),
            len = d.length()
          if (len < 1e-7) continue
          d.multiplyScalar(((len - ds) / len) * (i === 1 ? 1 : 0.5))
          if (i !== 1) a.add(d)
          b.sub(d)
        }
    }
    this.prevAnchor.copy(anchor)
    // One last outward pass bounds stretch after a fast bank.
    for (let i = 0; i <= segments; i++) {
      const p = chain[i]
      if (i) {
        const offset = this.delta.subVectors(p, chain[i - 1])
        if (offset.lengthSq() < 1e-10) offset.set(0, -1, 0)
        p.copy(chain[i - 1]).add(offset.setLength(ds))
      }
      const w = 0.085 * (1 - (0.54 * i) / segments),
        twist = 0.55 * Math.sin(i * 0.4 - f.tick * 0.105)
      for (let k = 0; k < 2; k++) {
        const a = (k ? 1 : -1) * w
        this.pos.setXYZ(i * 2 + k, p.x + a * Math.cos(twist), p.y, p.z + a * Math.sin(twist))
      }
    }
    this.pos.needsUpdate = true
  }
}

export class SignalKite {
  constructor(stage, pier, texture = silk()) {
    const base = (this.base = new THREE.Group())
    base.name = 'signal-kite'
    const length = pier.hd - 6
    base.position.set(pier.x + Math.sin(pier.yaw) * length, pier.y + 1, pier.z + Math.cos(pier.yaw) * length)
    base.rotation.y = pier.yaw
    this.canopy = canopy(texture)
    this.streams = [new Streamer(-1), new Streamer(1)]
    const line = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
    this.line = new THREE.Line(
      line,
      new THREE.LineBasicMaterial({ color: 0xffe6b4, opacity: 0.6, transparent: true, depthWrite: false }),
    )
    this.line.frustumCulled = false
    base.add(this.canopy, this.line, ...this.streams.map((s) => s.mesh))
    stage.scene.add(base)
    this.eye = new THREE.Vector3()
    this.target = new THREE.Vector3()
    this.temp = new THREE.Vector3()
    this.bearing = new THREE.Vector3()
    this.gaze = new THREE.Vector3()
  }
  draw(f, pose, dt, camera, wide, quiet, night, w = 1200, h = 760) {
    const cloth = this.canopy,
      pos = cloth.geometry.attributes.position
    cloth.position.set(pose.x, pose.y, pose.z)
    cloth.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ')
    cloth.material.color.setScalar(1 - 0.61 * night)
    for (let i = 0; i <= cols; i++) {
      const edge = (i / cols) * 2 - 1,
        u = Math.abs(edge)
      const belly = 0.2 * Math.abs(Math.sin((i * Math.PI) / 6))
      for (let j = 0; j <= rows; j++) {
        const v = j / rows
        const wave = Math.sin(f.tick * 0.125 + edge * 5 + v * 3) * (quiet ? 0.014 : 0.053)
        pos.setZ(
          index(i, j),
          0.37 * (1 - u * u) + belly * Math.sin(v * Math.PI) + (1 - v) * u * (wave + f.wind * 0.08),
        )
      }
    }
    pos.needsUpdate = true
    cloth.updateMatrix()
    for (const ribbon of this.streams) {
      ribbon.mesh.material.color.copy(cloth.material.color)
      const i = cols / 2 + 19 * ribbon.side
      const anchor = this.temp.fromBufferAttribute(pos, index(i, 0)).applyMatrix4(cloth.matrix)
      ribbon.update(f, anchor, dt, quiet)
    }
    const line = this.line.geometry.attributes.position
    line.setXYZ(1, pose.x, pose.y, pose.z)
    line.needsUpdate = true

    // The wide view has a fixed horizon. The close view follows the line
    // from leeward and lets the sail lead its camera slightly on a turn.
    const fixed = wide || quiet
    const snap = fixed || this.fixed !== fixed || w !== this.w || h !== this.h
    const delta = snap ? 1 : 1 - Math.exp(-6 * dt)
    // A fixed lens must fit the full arc, including the lowest signal, in
    // the clear space next to the instrument or above it on tall screens.
    if (this.fixed !== fixed || w !== this.w || h !== this.h) {
      this.w = w
      this.h = h
      const compact = w <= 650 || h <= 525
      const side = compact ? (h <= 430 ? 240 : 356) : 450
      const lower = compact ? (h <= 430 ? 136 : 195) : 242
      const upper = w <= 425 ? 100 : 78
      const right = Math.min((w - side) / 1.45, h - upper) > Math.min(w / 1.45, h - upper - lower)
      const width = right ? w - side : w
      const height = right ? h - upper : h - upper - lower
      this.arc = Math.max(1.12, (1.56 * h) / Math.max(width, 140), (1.13 * h) / Math.max(height, 130))
      if (fixed) camera.setViewOffset(w, h, right ? -side / 2 : 0, ((right ? 0 : lower) - upper) / 2, w, h)
      else camera.clearViewOffset()
    }
    const pad = fixed ? this.arc : Math.max(1, 1.34 / camera.aspect)
    this.fixed = fixed
    if (fixed) {
      this.bearing.set(0, 38 + 12 * pad, 40 + 37 * pad)
      this.gaze.set(0, 32.7, 36)
    } else {
      this.bearing.set(pose.x * 0.97, pose.y + 2.4 * pad, pose.z + 10.7 * pad)
      this.gaze.set(pose.x + f.vx * 0.78, pose.y - 0.63 + f.vy * 0.35, pose.z)
    }
    this.eye.lerp(this.bearing, delta)
    this.target.lerp(this.gaze, snap ? 1 : 1 - Math.exp(-10 * dt))
    const lens = fixed ? 50 : 51 + 3.4 * Math.min(1, Math.hypot(f.vx, f.vy))
    if (Math.abs(camera.fov - lens) > 0.01) {
      camera.fov += (lens - camera.fov) * delta
      camera.updateProjectionMatrix()
    }
    camera.position.copy(this.base.localToWorld(this.temp.copy(this.eye)))
    camera.lookAt(this.base.localToWorld(this.temp.copy(this.target)))
  }
  close() {
    this.base.removeFromParent()
    this.base.traverse((obj) => {
      obj.geometry?.dispose()
      obj.material?.map?.dispose()
      obj.material?.dispose()
    })
  }
}
