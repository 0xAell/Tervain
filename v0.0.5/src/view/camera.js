// Third-person camera that keeps out of the ground, a conversation camera over the shoulder, and scripted shots.
import * as THREE from 'three'

const v = new THREE.Vector3()
const ease = (t) => t * t * (3 - 2 * t)

export class Rig {
  constructor(camera, world) {
    this.cam = camera
    this.world = world
    this.yaw = 0
    this.pitch = 0.28
    this.dist = 6.5
    this.want = 6.5
    this.focus = new THREE.Vector3()
    this.mode = 'follow'
    this.shot = null
    this.dialogue = null
    this.shake = 0
  }

  forward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }
  }

  look(dx, dy) {
    this.yaw -= dx * 0.0024
    this.pitch = Math.max(-0.5, Math.min(1.2, this.pitch + dy * 0.002))
  }

  zoom(d) {
    this.want = Math.max(2.4, Math.min(28, this.want * (1 + d * 0.001)))
  }

  // Free height for the camera at (x, z): ground, roofs are ignored but water is respected.
  floor(x, z) {
    const s = this.world.terrain.sample(x, z)
    return Math.max(s.h, s.water) + 0.6
  }

  update(dt, target, opts = {}) {
    if (this.shot) return this.play(dt)
    if (this.dialogue) return this.talk(dt)
    const head = target.y + 1.55
    const fx = target.x
    const fz = target.z
    this.focus.lerp(v.set(fx, head, fz), Math.min(1, dt * 14))
    if (opts.vessel && !opts.free) {
      // Riding a barge or ship: pull back so the whole deck is in view.
      this.want = Math.max(this.want, opts.vessel === 'sky' ? 12 : 9)
    }
    this.dist += (this.want - this.dist) * Math.min(1, dt * 6)
    let d = this.dist
    const cp = Math.cos(this.pitch)
    // Keep the camera out of hills between it and the runner.
    for (let k = 0; k < 6; k++) {
      const x = this.focus.x + Math.sin(this.yaw) * cp * d
      const z = this.focus.z + Math.cos(this.yaw) * cp * d
      const y = this.focus.y + Math.sin(this.pitch) * d
      if (y > this.floor(x, z) || d < 1.2) break
      d *= 0.8
    }
    const x = this.focus.x + Math.sin(this.yaw) * cp * d
    const z = this.focus.z + Math.cos(this.yaw) * cp * d
    let y = this.focus.y + Math.sin(this.pitch) * d
    y = Math.max(y, this.floor(x, z))
    this.cam.position.set(x, y, z)
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      this.cam.position.x += (Math.random() - 0.5) * this.shake * 0.5
      this.cam.position.y += (Math.random() - 0.5) * this.shake * 0.5
    }
    this.cam.lookAt(this.focus.x, this.focus.y + 0.2, this.focus.z)
  }

  // Over the runner's shoulder, framing the person speaking.
  talk(dt) {
    const D = this.dialogue
    const a = D.a
    const b = D.b
    const dx = b.x - a.x
    const dz = b.z - a.z
    const len = Math.hypot(dx, dz) || 1
    const side = D.side || 1
    const px = -dz / len
    const pz = dx / len
    const speakerIsNpc = D.speaker !== 'you'
    const from = speakerIsNpc ? a : b
    const to = speakerIsNpc ? b : a
    const dir = speakerIsNpc ? 1 : -1
    const back = speakerIsNpc ? 2.3 : 2.0
    const wantPos = v.set(from.x - (dx / len) * dir * back + px * side * 1.05 * dir, from.y + 1.9, from.z - (dz / len) * dir * back + pz * side * 1.05 * dir)
    const k = Math.min(1, dt * 3.5)
    this.cam.position.lerp(wantPos, D.snap ? 1 : k)
    D.snap = false
    const look = new THREE.Vector3(to.x, to.y + 1.58, to.z)
    D.look = D.look ? D.look.lerp(look, k) : look
    this.cam.lookAt(D.look)
  }

  // Scripted shot: a list of keys { t, pos: [x,y,z], look: [x,y,z] }, played once.
  playShot(keys, done) {
    this.shot = { keys, t: 0, done }
  }

  play(dt) {
    const S = this.shot
    S.t += dt
    const keys = S.keys
    const end = keys[keys.length - 1].t
    if (S.t >= end) {
      const last = keys[keys.length - 1]
      this.cam.position.set(...last.pos)
      this.cam.lookAt(...last.look)
      const done = S.done
      this.shot = null
      done?.()
      return
    }
    let i = 0
    while (i < keys.length - 2 && keys[i + 1].t < S.t) i++
    const A = keys[i]
    const B = keys[i + 1]
    const t = ease((S.t - A.t) / (B.t - A.t))
    this.cam.position.set(A.pos[0] + (B.pos[0] - A.pos[0]) * t, A.pos[1] + (B.pos[1] - A.pos[1]) * t, A.pos[2] + (B.pos[2] - A.pos[2]) * t)
    this.cam.lookAt(A.look[0] + (B.look[0] - A.look[0]) * t, A.look[1] + (B.look[1] - A.look[1]) * t, A.look[2] + (B.look[2] - A.look[2]) * t)
  }

  skip() {
    if (this.shot) this.shot.t = 1e9
  }
}
