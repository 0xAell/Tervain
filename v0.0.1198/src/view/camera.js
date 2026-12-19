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
    this.passage = null
    this.wide = true
  }

  forward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }
  }

  look(dx, dy) {
    this.yaw -= dx * 0.0024
    this.pitch = Math.max(-0.5, Math.min(1.2, this.pitch + dy * 0.002))
  }

  zoom(d) {
    const wide = this.passage && this.wide
    this.want = THREE.MathUtils.clamp(
      this.want * (1 + d * 0.001),
      wide ? 21 : 2.4,
      wide ? 65 : this.passage ? 9 : 28,
    )
  }

  // Orbit off the quarter when boarding, including a saved game at sea.
  // A deck view brings the runner and the crew back to readable scale.
  changeBerth(pose) {
    const sea = pose.route.kind === 'sea'
    const gang = this.world.network.landings.find((l) => l.route === pose.route && l.from === pose.at)
    const side =
      gang && (gang.x - pose.x) * Math.cos(pose.yaw) - (gang.z - pose.z) * Math.sin(pose.yaw) > 0 ? 1 : -1
    this.passage = { yaw: pose.yaw, route: pose.route }
    this.yaw = pose.yaw + Math.PI + side * (this.wide ? 1.07 : 0.43)
    this.dist = this.want = this.boom = this.wide ? (sea ? 36 : 34) : 5.9
    this.pitch = this.wide ? (sea ? 0.27 : 0.14) : 0.21
  }

  // Free height for the camera at (x, z): ground, roofs are ignored but water is respected.
  floor(x, z) {
    const s = this.world.terrain.sample(x, z)
    return Math.max(s.h, s.water) + 0.6
  }

  update(dt, target, opts = {}) {
    if (this.shot) return this.play(dt)
    if (this.dialogue) return this.talk(dt)
    const pose = opts.vessel && opts.pose
    const newlyAboard = pose && this.passage?.route !== pose.route
    const landed = !pose && this.passage
    if (pose) {
      if (newlyAboard) this.changeBerth(pose)
      // Carry the current orbit, including any look-around, through a turn.
      this.yaw += THREE.MathUtils.euclideanModulo(pose.yaw - this.passage.yaw + Math.PI, 2 * Math.PI) - Math.PI
      this.passage.yaw = pose.yaw
    } else if (landed) {
      this.passage = null
      this.wide = true
      this.pitch = 0.17
      this.dist = this.want = this.boom = 6.5
      this.yaw = target.yaw + Math.PI
    }
    const wide = pose && this.wide
    const center = wide ? pose : target
    const head = center.y + (wide ? (opts.vessel === 'sky' ? 8.23 : 6.4) : 1.55)
    this.focus.lerp(
      v.set(center.x, head, center.z),
      pose || landed || this.focus.distanceToSquared(v) > 100 ? 1 : Math.min(1, dt * 14),
    )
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
    // Sweep along the whole boom. A clear endpoint can still put a
    // wall between the lens and the runner. Ease out, retract immediately.
    if (!opts.vessel) {
      const sx = Math.sin(this.yaw) * cp,
        sz = Math.cos(this.yaw) * cp
      for (let step = 0.32; step < d; step += 0.28) {
        const rx = this.focus.x + sx * step,
          rz = this.focus.z + sz * step
        const pos = this.world.resolve(rx, rz, 0.11)
        if (
          Math.hypot(pos.x - rx, pos.z - rz) > 0.005 ||
          this.focus.y + Math.sin(this.pitch) * step < this.floor(rx, rz) - 0.15
        ) {
          d = Math.max(0.18, step - 0.32)
          break
        }
      }
    }
    this.boom = Math.min(d, (this.boom ?? d) + dt * 7)
    d = this.boom
    const x = this.focus.x + Math.sin(this.yaw) * cp * d
    const z = this.focus.z + Math.cos(this.yaw) * cp * d
    let y = this.focus.y + Math.sin(this.pitch) * d
    // When a wall is directly behind the runner, lift the lens above
    // their shoulders while retracting. Ease the lift back into the normal
    // orbit together with the arm, without changing the input heading.
    const tight = pose ? 0 : ease(THREE.MathUtils.clamp((3.12 - d) / 2.74, 0, 1))
    y = Math.max(y + tight * 2.73, this.floor(x, z))
    this.cam.position.set(x, y, z)
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      this.cam.position.x += (Math.random() - 0.5) * this.shake * 0.5
      this.cam.position.y += (Math.random() - 0.5) * this.shake * 0.5
    }
    this.cam.lookAt(this.focus.x, this.focus.y + 0.2 - tight * 0.59, this.focus.z)
  }

  // Over the runner's shoulder, framing the person speaking.
  talk(dt) {
    const D = this.dialogue
    const a = D.a
    const b = D.b
    if (D.courier) {
      // Frame the bell, the courier's face and both antlers above the
      // conversation panel. Stay on the centreline through narrow bridges.
      const hart = b.pack
      const mx = (b.x + hart.x) * 0.5, mz = (b.z + hart.z) * 0.5
      const yaw = hart.yaw + (b.heading === b.to ? 0.16 : -0.16)
      const arm = Math.min(6.8, Math.max(3.35, 3.4 / this.cam.aspect))
      const x = mx + Math.sin(yaw) * arm, z = mz + Math.cos(yaw) * arm
      const y = (b.y + hart.y) * 0.5
      this.cam.position.set(x, Math.max(y + 1.72, this.floor(x,z) + 0.93), z)
      this.cam.lookAt(mx, y + 1.12, mz)
      return
    }
    if (D.lamp) {
      // The watch report fills the lower third. Keep the moving shutters
      // and gimbal above it, even when the runner faces away from the lens.
      const yaw = b.yaw + 0.31
      const x = b.x + Math.sin(yaw) * 6.9
      const z = b.z + Math.cos(yaw) * 6.9
      this.cam.position.set(x, Math.max(b.y + 4.86, this.floor(x, z) + 1.32), z)
      this.cam.lookAt(b.x, b.y + 5.45, b.z)
      return
    }
    if (D.stone) {
      const yaw = b.yaw + 0.23
      const x = b.x + Math.sin(yaw) * 3.74,
        z = b.z + Math.cos(yaw) * 3.74
      this.cam.position.set(x, Math.max(b.y + 2.04, this.floor(x, z) + 0.58), z)
      this.cam.lookAt(b.x, b.y + 1.57, b.z)
      return
    }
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
    const back = D.post ? 1.36 : speakerIsNpc ? 2.3 : 2.0
    const wantPos = v.set(
      from.x - (dx / len) * dir * back + px * side * 1.05 * dir,
      from.y + 1.9,
      from.z - (dz / len) * dir * back + pz * side * 1.05 * dir,
    )
    // The counter itself is solid. Only shorten the free part of the
    // boom, between the runner's back and the camera, if a wall intrudes.
    if (!D.side) {
      const free = (side) => {
        let reach = 0
        for (let t = 0.2; t <= 1.01; t += 0.2) {
          const x = from.x + (wantPos.x - from.x + px * (side - 1) * 1.05 * dir) * t
          const z = from.z + (wantPos.z - from.z + pz * (side - 1) * 1.05 * dir) * t
          const p = this.world.resolve(x, z, 0.13)
          if (Math.hypot(x - p.x, z - p.z) > 0.02 || this.floor(x, z) > wantPos.y) break
          reach = t
        }
        return reach
      }
      const left = free(1),
        right = free(-1)
      D.side = left >= right ? 1 : -1
      D.reach = Math.max(0.28, left, right)
      if (D.side < 0) {
        wantPos.x -= px * 2.1 * dir
        wantPos.z -= pz * 2.1 * dir
      }
    }
    wantPos.x = from.x + (wantPos.x - from.x) * D.reach
    wantPos.z = from.z + (wantPos.z - from.z) * D.reach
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
    this.cam.position.set(
      A.pos[0] + (B.pos[0] - A.pos[0]) * t,
      A.pos[1] + (B.pos[1] - A.pos[1]) * t,
      A.pos[2] + (B.pos[2] - A.pos[2]) * t,
    )
    this.cam.lookAt(
      A.look[0] + (B.look[0] - A.look[0]) * t,
      A.look[1] + (B.look[1] - A.look[1]) * t,
      A.look[2] + (B.look[2] - A.look[2]) * t,
    )
  }

  skip() {
    if (this.shot) this.shot.t = 1e9
  }
}
