// Procedural, articulated figures. The controller owns world position and yaw.
// Pose the skeleton in local metres, including the feet, equipment and cloth.
import * as THREE from 'three'
import { Actor, cloth, TAU, mix, ease, damp } from './figure-mesh.js'
import { sway } from './handloads.js'
import { armament, person, sword } from './figure-tailor.js'
import { creature } from './figure-fauna.js'

const { sin, cos, atan2, acos, hypot } = Math
const side = (i) => (i % 2 ? 1 : -1)
const pair = (bones, name) => [bones[name + '0'], bones[name + '1']]
const emptyState = {}
const thigh = 0.43,
  shin = 0.416
const weaponAngles = new THREE.Euler()
const armRotation = new THREE.Quaternion()

// Each foot travels backwards at ground speed while planted, rolls off the toe,
// then swings past the other ankle. The faster gaits have a real flight phase.
function footfall(out, phase, stride, duty, run, move, s, guard, cut, air, fall) {
  const q = phase - Math.floor(phase + 0.5)
  const reach = Math.min(0.45, stride * duty * 0.5)
  const u = (q / duty) * 2
  let z,
    pitch,
    lift = 0
  if (Math.abs(u) <= 1) {
    z = -reach * u
    pitch = 0.42 * ease(0.45, 1, u) - 0.14 * ease(0.47, 1, -u)
  } else {
    const swing = ((q < 0 ? q + 1 : q) - duty * 0.5) / (1 - duty)
    const wave = sin(Math.PI * swing)
    z = -reach * cos(Math.PI * swing) - (0.041 + 0.219 * run) * sin(TAU * swing)
    lift = (0.083 + 0.26 * run) * wave * wave * (1 + 0.58 * cos(Math.PI * swing))
    pitch = mix(0.42, -0.14, swing) + (0.21 + 0.59 * run) * wave
  }
  const set = (0.032 + 0.14 * guard + 0.178 * cut) * s
  out.z = mix(mix(set, z, move), s * (0.29 - 0.13 * fall), air)
  out.pitch = mix(pitch * move, (s < 0 ? 0.92 : 0.13) + 0.2 * fall, air)
  const sole = out.pitch > 0 ? 0.193 : -0.085
  out.y =
    0.084 * cos(out.pitch) +
    sole * sin(out.pitch) +
    lift * move +
    air * (s < 0 ? 0.22 : 0.15) * (1 - 0.69 * fall)
  return out.y + Math.sqrt(Math.max(0.001, (thigh + shin - 0.002) ** 2 - out.z ** 2))
}

// Solve the two-link leg in the sagittal plane, then counter-rotate the boot
// so heel and toe meet the floor independently of the bend at the knee.
function plant(hip, knee, ankle, foot, y, swim, kick) {
  const drop = y - foot.y
  const d = THREE.MathUtils.clamp(hypot(drop, foot.z), 0.075, thigh + shin)
  const bend = acos(THREE.MathUtils.clamp((d * d - thigh * thigh - shin * shin) / (2 * thigh * shin), -1, 1))
  const angle = atan2(-foot.z, drop) - atan2(shin * sin(bend), thigh + shin * cos(bend))
  hip.rotation.x = mix(angle, 0.11 + 0.23 * kick, swim)
  knee.rotation.x = mix(bend, 0.35 - 0.24 * kick, swim)
  ankle.rotation.x = mix(foot.pitch - angle - bend, 0.61, swim)
}

export class Figure extends Actor {
  constructor(look, opts = {}) {
    const p = person(look)
    super(p, p.height, 1.8)
    this.root.name = look.outfit || 'villager'
    this.body.name = 'Costume'
    this.legs = pair(this.joints, 'hip')
    this.knees = pair(this.joints, 'knee')
    this.ankles = pair(this.joints, 'ankle')
    this.arms = pair(this.joints, 'arm')
    this.elbows = pair(this.joints, 'elbow')
    this.hands = pair(this.joints, 'wrist')
    this.feet = [{}, {}]
    if (opts.sword) {
      this.blade = new THREE.Mesh(sword(), cloth)
      this.blade.name = 'Worn blade'
      this.blade.position.set(0, -0.063, 0.012)
      this.blade.castShadow = this.blade.receiveShadow = true
      this.hands[1].add(this.blade)
      if (opts.scabbard) {
        this.sheath = new THREE.Mesh(armament('worn_blade').sheath, cloth)
        this.sheath.castShadow = this.sheath.receiveShadow = true
        this.sheath.name = 'Road scabbard'
        this.sheath.position.set(-0.227, 0.167, 0.134)
        this.joints.pelvis.add(this.sheath)
      }
    }
    this.robe = p.robe
    this.phase = (p.seed % 37) / 37
    this.time = (p.seed % 103) * 0.127
    this.move = this.run = this.swing = this.talk = this.swim = this.guard = this.air = this.landing = 0
    this.dryOff = 0
    this.soaked = false
    this.animate(0, 0)
  }

  // The simulation supplies speed in m/s, a descending swing fraction, and
  // optional grounded, vy and hurt values. No simulated position is changed.
  animate(dt, speed, state = emptyState) {
    const { pelvis, chest, head, chin, lids, skirt, train, hem, bag, scarf, fringe } = this.joints
    const v = Math.max(0, speed) / this.inner.scale.y
    const gait = ease(1.9, 3.3, v)
    const hz = mix(v / (1.2 + 0.2 * Math.min(2, v)), Math.min(2.12, 1.12 + 0.102 * v), gait)
    const t = (this.time += dt)
    this.phase = (this.phase + hz * dt) % 1
    const beat = this.phase * TAU
    const airborne = state.grounded === false && !state.swim
    if (!airborne && this.air > 0.72 && !state.swim) this.landing = this.air
    this.landing = damp(this.landing, 0, 17, dt)
    const air = (this.air = damp(this.air, +airborne, 19, dt))
    const fall = ease(-3, 6, -(state.vy || 0))
    const move = (this.move = damp(this.move, ease(0, 0.9, v), 15, dt))
    const run = (this.run = damp(this.run, gait, 12, dt))
    const swim = (this.swim = damp(this.swim, state.swim ? 1 : 0, 12, dt))
    // On dry land the runner wipes spray from the brow with the free sleeve.
    // Action and dialogue always take the arm back immediately.
    if (state.swim && swim > 0.75) this.soaked = true
    if (!state.swim && !airborne && this.soaked) {
      this.soaked = false
      this.dryOff = 1
    }
    if (state.talk || state.swing || state.guard || state.hurt || state.swim || this.load || state.still)
      this.dryOff = 0
    this.dryOff = Math.max(0, this.dryOff - dt)
    const wipe = ease(0.05, 0.48, this.dryOff) * (1 - ease(0.62, 0.96, this.dryOff)) * (1 - run)
    const guard = (this.guard = damp(this.guard, state.guard && !state.swing ? 1 : 0, 18, dt))
    const talk = (this.talk = damp(this.talk, state.talk ? 1 : 0, 7, dt))
    const speech = state.speech
    const recoil = ease(0, 0.27, state.hurt || 0)
    const breath = sin(t * 2.04) + 0.25 * sin(t * 3.61)
    const step = sin(beat) * move
    const bob = sin(beat) ** 2
    const sweep = sin(beat - 0.32) * move
    const roll = sin(beat + 0.4) * move
    // The controller resolves damage at swing < .55. The blade crosses the
    // forward line at that instant, with time left to follow through and recover.
    const progress = 1 - (state.swing || 0)
    const up = ease(0, 0.29, progress)
    const across = ease(0.29, 0.61, progress)
    const release = 1 - ease(0.64, 1, progress)
    const wind = up * release
    const cut = across * release
    this.swing = state.swing || 0
    const strike = wind * sin(across * Math.PI)
    const duty = mix(0.597, 0.375 - 0.13 * ease(3, 8.2, v), run)
    // A heel touches down at the beginning of each support interval. Use
    // unwrapped phases for this frame so the event survives a cycle boundary.
    const contact = this.phase + duty / 2
    this.footstep =
      !airborne && !state.swim && v > 0.12 && Math.floor(2 * contact) !== Math.floor(2 * (contact - hz * dt))
    let hipY = 0.92 + move * (-0.067 * bob + run * (-0.113 + 0.202 * bob))
    hipY -= 0.082 * guard + 0.057 * wind + 0.079 * this.landing + 0.045 * recoil
    for (let i = 0; i < 2; i++) {
      const limit = footfall(
        this.feet[i],
        this.phase + i * 0.5,
        hz > 0 ? v / hz : 1.4,
        duty,
        run,
        move,
        side(i),
        guard,
        wind,
        air,
        fall,
      )
      hipY = Math.min(hipY, limit)
    }
    pelvis.position.set(
      0.018 * move * cos(beat) + 0.006 * sin(t * 0.93),
      mix(hipY, 1.087 + 0.029 * sin(t * 3), swim),
      0.138 * strike - 0.048 * recoil,
    )
    pelvis.rotation.set(swim * 0.93, 0.095 * step + 0.21 * wind - 0.41 * cut, 0.011 * roll)
    const lean =
      move * (0.046 + 0.135 * run) + 0.115 * this.landing + 0.075 * guard + 0.201 * strike - 0.191 * recoil
    chest.rotation.set(
      0.01 * breath + lean,
      -0.231 * sweep + 0.43 * wind - 0.8 * cut - 0.21 * guard,
      0.032 * roll - 0.1 * wind + 0.14 * cut + 0.013 * breath,
    )
    chest.position.y = 0.105 + 0.0047 * breath * (1 - run)
    head.rotation.set(
      -0.68 * lean +
        0.021 * breath +
        talk * (speech ? 0.054 * speech.beat : 0.081 * sin(t * 6)) -
        0.711 * swim,
      0.105 * sweep -
        0.42 * wind +
        0.79 * cut +
        0.178 * guard +
        (0.063 * sin(t * 0.85) + 0.046 * sin(t * 1.62)) * (1 - move),
      -0.026 * roll - 0.074 * talk * sin(t * 2.4),
    )
    const blink = (t + 0.32 * sin(t * 1.21)) % 4.07
    lids.scale.y = 0.076 + 0.924 * ease(0, 0.089, Math.abs(blink - 0.104))
    chin.rotation.x = talk * (0.048 + 0.027 * sin(t * 17) + 0.021 * sin(t * 23)) + 0.023 * run
    const acting = speech ?? state.performance
    const rise = acting ? acting.brows : state.talk ? 0.18 + 0.22 * sin(t * 4.1) : -recoil * 0.6
    this.joints.brow0.position.y = this.joints.brow1.position.y = 0.146 + rise * 0.012
    this.joints.brow0.rotation.z = 0.16 * rise
    this.joints.brow1.rotation.z = -0.16 * rise
    if (speech) {
      lids.scale.y = speech.eyes
      chin.rotation.x = speech.jaw * 0.165
    } else if (acting) {
      lids.scale.y *= acting.eyes
      chin.rotation.x *= 0.15 + 1.72 * acting.jaw
    }
    head.rotation.x += 0.16 * wipe
    head.rotation.z += 0.09 * wipe
    skirt.rotation.set(0.03 * move + 0.055 * run, -0.11 * step, 0.033 * step)
    skirt.scale.z = 1 + move * (this.robe ? 0.39 : 0.115) + 0.34 * guard

    for (let i = 0; i < 2; i++) {
      const s = side(i)
      plant(this.legs[i], this.knees[i], this.ankles[i], this.feet[i], hipY, swim, s * sin(t * 8))
      this.legs[i].rotation.z = s * (0.016 + 0.063 * guard + 0.11 * wind + 0.059 * air)
      this.ankles[i].rotation.y = s * (0.102 - 0.071 * move + 0.087 * guard)
      const pump = s * sin(beat + 0.18) * move
      const natural = 0.014 * sin(1.37 * t + s) * (1 - move)
      let x = 0.077 + 0.331 * run + natural + pump * (0.341 + 0.343 * run)
      let yaw = s * 0.087
      let roll = s * (0.091 + 0.074 * run + 0.23 * air + 0.013 * breath)
      let bend = -0.221 - 0.881 * run - 0.139 * move - 0.128 * pump
      const gesture =
        talk *
        (0.6 + 0.34 * sin(t * 3.21 + s) + 0.12 * sin(t * 5.9)) *
        (speech ? 0.83 + 0.17 * speech.beat : 1)
      x -= (i && this.blade ? 0.045 : 0.37) * gesture
      bend -= (i && this.blade ? 0.12 : 0.95) * gesture
      roll += s * gesture * 0.23
      x = mix(x, -1.32 + s * 1.46 * sin(t * 4.42), swim)
      bend = mix(bend, -0.29 - 0.24 * s * cos(t * 4.42), swim)
      roll = mix(roll, s * (0.72 + 0.43 * sin(t * 4.42)), swim)
      if (i === 1) {
        // Shorten the sword arm's arc at speed so the point clears the ground.
        if (this.blade) x = mix(x, 0.31 + 0.24 * pump, run * 0.7)
        x = mix(x, -0.68, guard)
        yaw = mix(yaw, -0.69, guard)
        bend = mix(bend, -1.18, guard)
        roll = mix(roll, 0.22, guard)
        x = mix(x, -1.956 + 0.98 * across, wind)
        yaw = mix(yaw, 0.43 - 1.07 * across, wind)
        bend = mix(bend, -0.85 + 0.48 * across + 0.381 * strike, wind)
        roll = mix(roll, 0.43 - 0.54 * across, wind)
      } else {
        x = mix(x, -0.45, guard)
        bend = mix(bend, -1.19, guard)
        yaw = mix(yaw, 0.78, guard)
        x = mix(x, -0.48 + 0.99 * across, wind)
        bend = mix(bend, -0.82 + 0.36 * across, wind)
        roll -= 0.39 * wind
      }
      if (wipe && i === 0) {
        x = mix(x, -0.59, wipe)
        bend = mix(bend, -2.21, wipe)
        yaw = mix(yaw, 0.39 + (0.58 - this.dryOff) * 1.9, wipe)
        roll = mix(roll, -0.46, wipe)
      }
      if (this.load && i === 0) {
        roll = -0.32
        x = 0.089 + 0.115 * pump
        bend = -0.68 + 0.13 * pump
        yaw = 0.06
      }
      this.arms[i].rotation.set(x + 0.297 * recoil, yaw, roll, 'YXZ')
      this.elbows[i].rotation.x = bend - 0.17 * air
      this.hands[i].rotation.z = s * (0.073 * run + 0.164 * gesture)
    }
    if (this.load) sway(this, step, breath)
    if (this.blade) {
      const rest = this.sheath && state.peaceful && !state.guard && !state.swing
      if (this.sheath) {
        const kit = armament(state.weapon)
        this.blade.geometry = kit.blade
        this.sheath.geometry = kit.sheath
        this.sheath.visible = !!rest && swim < 0.4
        this.sheath.rotation.set(-2.105 + move * 0.053 * sin(beat * 2), 0.11, 0.134 + 0.032 * roll, 'YXZ')
      }
      this.blade.visible = !rest && swim < 0.4
      const down = 2.127 + 0.082 * step - 0.21 * run
      const pitch = mix(mix(down, 0.78, guard), 0.15 + 1.963 * across + 0.421 * strike, wind)
      const yaw = mix(mix(0.396 + 0.156 * run, -1.031, guard), 1.02 - 2.22 * across, wind)
      weaponAngles.set(pitch, yaw, 0.291 - 0.93 * cut, 'YXZ')
      // A stable target angle in actor space, relative to the moving wrist.
      armRotation
        .copy(pelvis.quaternion)
        .multiply(chest.quaternion)
        .multiply(this.arms[1].quaternion)
        .multiply(this.elbows[1].quaternion)
        .multiply(this.hands[1].quaternion)
        .invert()
      this.blade.quaternion.setFromEuler(weaponAngles).premultiply(armRotation)
    }

    if (train) {
      const gust = move * (0.151 + 0.397 * run) + 0.42 * air
      train.rotation.set(
        0.061 + gust + 0.057 * sin(t * 2.3) + 0.089 * move * cos(2 * beat - 0.8),
        -0.13 * step - 0.23 * cut,
        0.08 * sweep + 0.055 * sin(t * 1.42),
      )
      hem.rotation.set(
        0.061 + 0.091 * sin(t * 3.27) + 0.146 * move * sin(2 * beat - 1.1),
        0.088 * sin(t * 2.02),
        0.066 * sin(t * 2.52) + 0.09 * step,
      )
      if (bag) {
        bag.rotation.set(0.022 + 0.033 * move * (1 + sin(beat * 2 - 0.57)), 0.047 * sweep, 0.042 * roll)
        scarf.rotation.set(
          0.029 + 0.83 * gust + 0.083 * sin(t * 2.86),
          0.116 * step,
          -0.069 - 0.118 * move + 0.064 * sin(t * 2.7),
        )
        fringe.rotation.set(
          0.087 * sin(t * 4.51) + 0.176 * move * sin(beat * 2 - 0.5),
          0.162 * sin(t * 2.7),
          0.116 * sin(t * 3.9) - 0.106 * step,
        )
      }
    }
  }
}

// Deduce link lengths and signed bends from the authored resting pose. A wolf's
// elbows fold backwards, the stifles forward. The lower hock stays in the mesh.
function limbLinks(knee, foot, sign) {
  const k = knee.position,
    f = foot.position
  const a = hypot(k.y, k.z),
    b = hypot(f.y, f.z)
  const pitch = atan2(-k.z, -k.y)
  return {
    a,
    b,
    sign,
    pitch,
    bend: atan2(-f.z, -f.y) - pitch,
    height: -k.y - f.y,
    offset: k.z + f.z,
  }
}

function strideAnimal(leg, knee, foot, link, cycle, travel, move, run, ground) {
  const { a, b, sign, pitch, bend, height, offset } = link
  const q = cycle - Math.floor(cycle + 0.5)
  const duty = 0.59 - 0.29 * run
  const support = Math.abs(q) <= 0.5 * duty
  const swing = support ? 0 : ((q < 0 ? q + 1 : q) - duty * 0.5) / (1 - duty)
  const arc = sin(Math.PI * swing)
  const z = offset + move * travel * (support ? -q : -0.5 * duty * cos(Math.PI * swing))
  const drop = height + ground - move * arc * (0.117 + 0.151 * run)
  const d = THREE.MathUtils.clamp(hypot(z, drop), Math.abs(a - b) + 0.001, a + b - 0.001)
  const angle = sign * acos(THREE.MathUtils.clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1))
  leg.rotation.x = atan2(-z, drop) - atan2(b * sin(angle), a + b * cos(angle)) - pitch
  knee.rotation.x = angle - bend
  foot.rotation.x = -leg.rotation.x - knee.rotation.x + 0.49 * arc * move
}

export class Beast extends Actor {
  constructor(def) {
    const p = creature(def)
    super(p, def.scale ?? 1, 2.55)
    this.def = def
    this.body.name = def.name || def.body
    this.height = p.height
    this.legs = []
    this.knees = []
    this.feet = []
    this.links = []
    this.quadruped = def.body === 'wolf' || def.body === 'boar'
    for (let i = 0; this.joints['leg' + i]; i++) {
      const leg = this.joints['leg' + i],
        knee = this.joints['knee' + i],
        foot = this.joints['foot' + i]
      leg.userData.side = Math.sign(leg.position.x)
      this.legs.push(leg)
      this.knees.push(knee)
      this.feet.push(foot)
      if (this.quadruped) this.links.push(limbLinks(knee, foot, i < 2 ? -1 : 1))
    }
    this.wings = def.body === 'bird' ? pair(this.joints, 'wing') : []
    this.wrists = this.wings.length ? pair(this.joints, 'wrist') : []
    this.claws = this.joints.claw0 ? pair(this.joints, 'claw') : []
    this.pincers = this.claws.length ? pair(this.joints, 'pincer') : []
    this.phase = Math.random()
    this.time = Math.random() * 9
    this.move = this.wind = this.impact = this.collapse = 0
    this.flash = new THREE.Color()
  }

  animate(dt, c) {
    const { spine, head, jaw, ear0, ear1, tail, tip, sting } = this.joints
    const type = this.def.body
    const bird = type === 'bird',
      reptile = type === 'lizard',
      pig = type === 'boar'
    const dead = c.state === 'dead',
      attack = c.state === 'attack'
    this.root.visible = !(dead && c.dead > 8)
    if (!this.root.visible) return
    const speed = dead ? 0 : (c.speed || 0) / this.inner.scale.y
    const move = (this.move = damp(this.move, ease(0, 0.85, speed), 12, dt))
    const run = ease(2.1, 4.9, speed)
    const fall = (this.collapse = dead
      ? Math.min(1, Math.max((c.dead || 0) * 2.24, this.collapse + dt * 2.24))
      : 0)
    const t = (this.time += dt * (1 - fall))
    const freq = this.quadruped ? 0.81 + speed * 0.26 : 0.91 + speed * 0.44
    this.phase = (this.phase + dt * freq * move) % 1
    const beat = this.phase * TAU
    const recoil = ease(0, 0.3, c.hurt || 0)
    const breath = sin(2.84 * t)
    const alert = c.state === 'chase' || attack
    // The simulation counts down a 420 ms tell. Snap forward before contact
    // and keep the weight over the front legs for the first part of recovery.
    const wind = attack && c.wind > 0 ? 1 - c.wind / 0.42 : 0
    const pull = ease(0, 0.68, wind) * (1 - ease(0.7, 1, wind))
    if (attack && this.wind > 0 && !wind && c.cd > 0) this.impact = 1
    else this.impact = damp(this.impact, 0, 9, dt)
    this.wind = wind
    const hit = Math.max(this.impact, ease(0.7, 1, wind))
    const sniff = !alert && !dead ? (1 - move) * ease(0.23, 0.98, sin(t * 1.53)) : 0
    const heave = 0.009 * breath - move * (0.035 + 0.032 * cos(2 * beat)) - 0.071 * pull + 0.047 * hit
    const gait = move * sin(beat)
    const lunge = 0.281 * hit - 0.116 * pull - 0.09 * recoil
    const lean = (pig ? 0.14 : -0.145) * pull + (pig ? -0.135 : 0.164) * hit - 0.19 * recoil
    spine.position.set(0, this.height + heave, lunge)
    spine.rotation.set(lean + 0.047 * gait * run, (reptile ? 0.244 : 0.036) * gait, 0.039 * move * cos(beat))
    head.rotation.set(
      (pig ? 0.252 : reptile ? 0.165 : 0.349) * sniff +
        0.031 * breath +
        0.075 * pull -
        0.111 * hit -
        0.133 * recoil,
      (alert ? 0 : 0.19 * sin(1.33 * t) * (1 - move)) - (reptile ? 0.389 : 0.053) * gait,
      0.039 * sin(t * 2.08) * (1 - move),
    )
    if (jaw) jaw.rotation.x = 0.063 + 0.049 * breath + 0.493 * pull + 0.14 * hit + 0.071 * move
    if (ear0) {
      const flick = ease(0.839, 1, sin(t * 4.07))
      ear0.rotation.set(-0.46 * pull, 0.093 * breath, 0.36 * flick)
      ear1.rotation.set(-0.46 * pull, -0.13 * breath, -0.29 * ease(0.811, 1, cos(t * 3.01)))
    }
    if (tail) {
      const wag = 0.168 * sin(t * 2.41) + 0.262 * move * sin(beat + 0.4)
      tail.rotation.set(0.049 * breath + 0.269 * move + 0.193 * pull, wag, 0.054 * breath)
      if (tip)
        tip.rotation.set(
          0.067 * sin(t * 2.71) + 0.184 * move,
          (reptile ? 1.8 : 0.96) * wag,
          0.053 * sin(t * 2.36),
        )
      if (reptile) {
        tail.rotation.x = 0.014 * breath - spine.rotation.x + 0.119 * pull + 0.042 * move + 0.076 * fall
        tip.rotation.x = 0.021 * sin(t * 2.67)
        tail.rotation.y += 0.37 * gait
      }
      if (sting) {
        tail.rotation.set(0.032 * breath - 0.317 * pull + 0.46 * hit, 0.12 * wag, 0.094 * sin(t * 1.68))
        tip.rotation.set(0.13 * breath - 0.26 * pull + 0.621 * hit, 0.096 * wag, 0.013 * gait)
        sting.rotation.x = -0.151 * pull + 0.64 * hit
      }
    }

    for (let i = 0; i < this.legs.length; i++) {
      const s = side(i)
      const leg = this.legs[i],
        knee = this.knees[i],
        foot = this.feet[i]
      const pair = Math.floor(i / 2)
      // Offset each contact separately as the animal pitches over its legs.
      const sway = (leg.position.x + knee.position.x + foot.position.x) * sin(spine.rotation.z)
      const pitch = (leg.position.z + knee.position.z + foot.position.z) * sin(spine.rotation.x)
      const ground = heave + sway - pitch
      if (this.quadruped) {
        // Diagonal pairs trot together, then separate into a four-beat gallop.
        const cycle = this.phase + (i % 2) * (0.5 - 0.365 * run) + pair * (0.5 - 0.053 * run)
        const travel = Math.min(speed / freq, (pig ? 0.45 : 0.601) / (0.59 - 0.29 * run))
        strideAnimal(leg, knee, foot, this.links[i], cycle, travel, move, run, ground)
        leg.rotation.z = s * (0.071 * pull + 0.052 * recoil + (s > 0 ? 0.213 : -0.083) * fall)
      } else {
        const q = beat + Math.PI * (pair + (i % 2))
        const lift = Math.max(0, sin(q)) * move
        leg.rotation.y = s * (reptile ? 0.579 : 0.401) * move * cos(q)
        // Keep the foot below the high knee in stance. Folding the legs
        // over the carapace is a different collapse from a mammal's side roll.
        const support = THREE.MathUtils.clamp(-ground / Math.abs(knee.position.x), -0.57, 0.57)
        const fold = ease(0.22, 1, fall)
        leg.rotation.z = s * (support + 0.29 * lift + 0.53 * fold)
        knee.rotation.z = -s * (support + 0.21 * lift - 0.71 * fold)
        foot.rotation.y = -leg.rotation.y
      }
    }
    for (let i = 0; i < this.claws.length; i++) {
      const s = side(i)
      this.claws[i].rotation.set(
        -0.11 * sin(2.45 * t + i) - 0.569 * pull + 0.149 * hit,
        s * (0.3 * pull - 0.319 * hit + 0.029 * breath),
        s * 0.054 * breath,
      )
      this.pincers[i].rotation.y = s * (0.071 * sin(t * 2.59 + i) - 0.339 * pull + 0.34 * hit)
    }
    if (bird) {
      // Harriers glide between bursts. Primaries fold a fraction of a stroke
      // behind the elbows and flare to brake when the talons come forward.
      const flap = t * (TAU * 2.73)
      const power = (alert ? 1 : 0.12 + 0.88 * ease(-0.56, 0.46, sin(t * 1.63))) * (1 - fall)
      spine.position.y = 0.037 * sin(t * 2.18) - 0.091 * power * sin(flap) - 0.19 * hit
      spine.rotation.z = 0.077 * sin(t * 1.92)
      for (let i = 0; i < 2; i++) {
        const s = side(i)
        this.wings[i].rotation.set(
          0.064 * cos(flap) * power,
          s * (0.119 * move + 0.331 * hit),
          s * (0.147 + 0.681 * sin(flap) * power + 0.441 * pull + 0.29 * fall),
        )
        this.wrists[i].rotation.set(
          -0.095 * power * sin(flap),
          s * (0.129 + 0.291 * fall),
          s * (-0.191 + 0.481 * sin(flap - 1.17) * power - 0.849 * fall),
        )
      }
    }

    // Keep the trunk on the ground throughout a roll. A downed harrier
    // must also fall through its simulated flight height before settling.
    const angle = ease(0, 1, fall) * (this.quadruped ? Math.PI * 0.49 : 0.061)
    const rest = bird
      ? 0.18
      : this.quadruped
        ? pig
          ? 0.433
          : 0.298
        : type === 'stalker'
          ? -0.333
          : reptile
            ? -0.14
            : -0.176
    this.inner.rotation.z = angle
    const height = rest * fall * this.inner.scale.y - (bird ? (c.fly || 0) * fall : 0)
    this.inner.position.set(this.height * sin(angle) * this.inner.scale.y, height, 0)
  }
}
