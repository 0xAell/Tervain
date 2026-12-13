// Small native-pixel attachments for the Vale's existing figures and their weapon poses.
import { Atlas } from '../../../src/isometric/atlas'
import { project } from '../../../src/isometric/projection'
import { facing } from '../../../src/isometric/simulation'
import type { Stamp } from '../../../src/isometric/reflections'
import type { Valley } from '../../../src/isometric/simulation'
import { heroPose } from '../../../src/isometric/heroPose'
import { PLAYER } from '../sim/content'
import type { Enemy, Sim } from '../sim/sim'
import { enemyAttackTiming } from '../sim/sim'

const mix = (a: number, b: number, f: number) => Math.round(a + (b - a) * f)
function armourClips(atlas: Atlas, source: string, name: string, shadows: number[], lights: number[]) {
  for (const action of ['idle', 'walk', 'attack']) {
    const sourceKey = source + '--' + (action === 'attack' && !atlas.has(source + '--attack') ? 'work' : action)
    const count = atlas.frameCount(sourceKey)
    const body = atlas.surface(sourceKey)
    const sheet = document.createElement('canvas')
    sheet.width = body.width * count
    sheet.height = body.height
    const ink = sheet.getContext('2d', { willReadFrequently: true })!
    for (let i = 0; i < count; i++) ink.drawImage(atlas.surface(sourceKey, i), i * body.width, 0)
    const rgba = ink.getImageData(0, 0, sheet.width, sheet.height)
    for (let i = 0; i < rgba.data.length; i += 4) {
      if (rgba.data[i + 3] === 0) continue
      const r = rgba.data[i]!, g = rgba.data[i + 1]!, b = rgba.data[i + 2]!
      const value = Math.max(r, g, b) / 255
      // The dark plate retains the cut of the original tunic. The red hood becomes a bronze helm.
      const bronze = name === 'ford-knight' && r > 1.45 * g && b > 1.2 * g
      const top = bronze ? [251, 198, 105] : lights
      for (let channel = 0; channel < 3; channel++)
        rgba.data[i + channel] = mix(shadows[channel]!, top[channel]!, value ** 1.1)
    }
    ink.putImageData(rgba, 0, 0)
    atlas.addAnimation(name + '--' + action, sheet, body.width, body.height)
  }
}

type Pixel = (x: number, y: number, w: number, h: number, color: string) => void
function sprite(atlas: Atlas, name: string, width: number, height: number, paint: (rect: Pixel) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const g = canvas.getContext('2d')!
  paint((x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h) })
  atlas.addAnimation(name, canvas, width, height)
}
export function prepareCombatArt(a: Atlas) {
  armourClips(a, 'bandit', 'ford-knight', [22, 24, 31], [185, 188, 161])
  armourClips(a, 'shrine_warden', 'ford-warden', [19, 26, 39], [166, 201, 186])
  armourClips(a, 'bandit', 'ford-wight', [29, 29, 47], [174, 194, 182])
  sprite(a, 'relic-barrow-crown', 12, 7, p => {
    p(0, 1, 2, 4, '#47332b'); p(5, 0, 2, 5, '#58402e'); p(10, 1, 2, 4, '#47332b')
    p(1, 3, 10, 3, '#9b7138'); p(2, 5, 8, 2, '#795235'); p(2, 4, 8, 1, '#efce78')
    p(5, 3, 2, 3, '#69494c'); p(6, 3, 1, 1, '#ffa489')
  })
  sprite(a, 'relic-barrow-heart', 7, 7, p => {
    p(1, 0, 2, 2, '#b6ab81'); p(4, 0, 2, 2, '#a79a71'); p(1, 2, 5, 3, '#764541')
    p(2, 3, 3, 3, '#c16c59'); p(3, 5, 1, 2, '#79494a'); p(2, 2, 2, 1, '#f6c779')
  })
  sprite(a, 'relic-drowned-idol', 6, 9, p => {
    p(2, 0, 2, 2, '#d8be78'); p(1, 2, 4, 6, '#3a655e'); p(0, 4, 6, 2, '#547a6b')
    p(2, 2, 2, 2, '#b7dac4'); p(2, 7, 2, 2, '#688976')
  })
  sprite(a, 'relic-mourning-edge', 5, 10, p => {
    p(2, 0, 1, 8, '#3a4146'); p(3, 1, 1, 5, '#c0ccb9'); p(0, 6, 5, 2, '#967449')
    p(2, 7, 1, 3, '#583e39')
  })
  for (const [name, rim, core] of [['ford-ice', '#568c9d', '#dcf6da'], ['ford-ember', '#b55443', '#ffe1a5']]) {
    sprite(a, name!, 7, 7, p => {
      p(2, 0, 2, 7, rim!); p(0, 2, 7, 2, rim!); p(1, 1, 4, 4, rim!); p(2, 2, 3, 3, core!); p(3, 1, 1, 5, core!)
    })
  }
}

export function combatHero(
  sim: Sim,
  valley: Valley,
  atlas: Atlas,
  at: { x: number; z: number },
  walking: boolean,
  counter: number,
  reduced = false
): Stamp {
  const face = facing(sim.faceX, sim.faceZ)
  const side = face.replace('west', 'east')
  let key = 'hero-' + face
  let frame = 0, width = 38, flip = false, sway = 0
  const screenFacing = Math.sign(project(sim.faceX, sim.faceZ).x) || 1
  const fraction = (key: string, amount: number) => Math.min(atlas.frameCount(key) - 1,
    Math.max(0, Math.floor(amount * atlas.frameCount(key))))
  if (valley.activity || valley.swimming) return { ...at, ...heroPose(valley, atlas, width) }
  if (sim.dead) {
    key += '--idle'
    return { ...at, key, width, frame: 0, fall: -1.16 }
  }
  if (sim.dodgeT >= 0) {
    const dodgeFace = facing(sim.dodgeDX, sim.dodgeDZ)
    const dashKey = 'hero-' + dodgeFace + '--dash'
    key = atlas.has(dashKey) ? dashKey : 'hero-' + dodgeFace + '--walk'
    const progress = sim.dodgeT / PLAYER.dodgeTime
    frame = fraction(key, progress)
    if (!reduced) {
      const dodgeScreen = Math.sign(project(sim.dodgeDX, sim.dodgeDZ).x) || screenFacing
      sway = dodgeScreen * Math.sin(progress * Math.PI) * 0.42
    }
  } else if (counter < 0.2 || sim.parryT >= 0) {
    key += counter < 0.2 ? '--sword-counter' : '--sword-guard'; width *= 1.5
    frame = fraction(key, counter < 0.2 ? counter / 0.2 : sim.parryT / PLAYER.parryWindow)
    if (!reduced && counter < 0.2) sway = screenFacing * 0.28 * (1 - counter / 0.2)
  } else if (sim.atk !== 'idle') {
    if (sim.cls.melee) {
      key += '--sword-attack'; width *= 1.5
      const amount = sim.atk === 'windup' ? 0.44 * sim.atkT / sim.cls.windup
        : sim.atk === 'active' ? 0.44 + 0.33 * sim.atkT / sim.cls.active
        : 0.77 + 0.23 * sim.atkT / sim.cls.recover
      frame = fraction(key, amount)
      if (!reduced) {
        sway = sim.atk === 'windup'
          ? -screenFacing * 0.22 * (sim.atkT / sim.cls.windup)
          : sim.atk === 'active'
            ? screenFacing * 0.34
            : screenFacing * 0.16 * (1 - sim.atkT / sim.cls.recover)
      }
    } else {
      const clip = sim.atk === 'windup' ? 'draw' : 'loose'
      key = 'hero-' + side + '--' + clip; width *= 1.5; flip = face.includes('west')
      frame = fraction(key, sim.atk === 'windup' ? sim.atkT / sim.cls.windup : (sim.atkT + 0.05) / 0.22)
    }
  } else if (sim.sipT >= 0) {
    key = 'hero-' + (face.startsWith('north') ? 'north-east' : 'south-east') + '--work'
    width *= 1.5; flip = face.includes('west'); frame = fraction(key, sim.sipT / PLAYER.flaskSip)
  } else if (!sim.cls.melee) {
    key = 'hero-' + side + (walking ? '--bowstep' : '--ready')
    width *= 1.5; flip = face.includes('west')
    frame = walking ? Math.floor(valley.gait.phase * atlas.frameCount(key) * 0.5) : 0
  } else {
    key += walking ? '--walk' : '--idle'
    frame = walking ? Math.floor(valley.gait.phase * atlas.frameCount(key) * 0.5) : Math.floor(valley.time * 5)
  }
  return { ...at, key, frame, width, flip, ...(sway ? { sway } : {}) }
}

export function enemyStamp(e: Enemy, sim: Sim, at: { x: number; z: number }, reduced: boolean): Stamp | undefined {
  if (e.state === 'dead' && e.t >= 0.46) return
  const body = e.pocket === 'cut' ? 'thornback' : { husk: 'bandit', warden: 'ford-warden', wight: 'ford-wight', barrow: 'ford-knight' }[e.kind]
  const moving = e.state === 'chase' || e.state === 'return'
  const attack = e.state === 'windup' || e.state === 'active' || e.state === 'recover' && e.t >= 0
  const action = attack ? 'attack' : moving ? 'walk' : 'idle'
  let frame = Math.floor(sim.time * (moving ? 8 : 4.5) + e.id * 1.37)
  let sway = 0
  const enemyScreenDir = Math.sign(project(e.faceX, e.faceZ).x) || 1
  if (attack) {
    const timing = enemyAttackTiming(e, sim)
    frame = e.state === 'windup' ? Math.min(3, Math.floor(4 * e.t / timing.windup))
      : e.state === 'active' ? 4 : Math.min(6, 5 + Math.floor(2 * e.t / timing.recover))
    if (!reduced) {
      sway = e.state === 'windup'
        ? -enemyScreenDir * 0.24 * Math.min(1, e.t / Math.max(0.01, timing.windup))
        : e.state === 'active'
          ? enemyScreenDir * 0.36
          : enemyScreenDir * 0.14 * Math.max(0, 1 - e.t / Math.max(0.01, timing.recover))
    }
  }
  const dead = e.state === 'dead'
  const recoilDir = Math.sign(project(e.x - sim.px, e.z - sim.pz).x) || 1
  const hurtPulse = !reduced && !dead && e.hurtT > 0 ? Math.round(Math.sin((e.hurtT / 0.14) * Math.PI) * 2) * recoilDir : 0
  const fallProgress = dead ? Math.min(1, e.t / 0.22) : 0
  return { ...at, key: body + '--' + action, frame, flip: e.faceX < e.faceZ,
    width: (e.pocket === 'cut' ? 48 : e.kind === 'barrow' ? 48 : 34) * (e.elite ? 1.11 : 1), wakeId: 'encounter-' + e.id, moving,
    reflect: !dead, alpha: dead ? Math.max(0, 1 - Math.max(0, e.t - 0.16) / 0.30) : 1,
    fall: dead && !reduced ? fallProgress * 1.15 : 0,
    lift: dead && !reduced && fallProgress < 1 ? Math.round(Math.sin(fallProgress * Math.PI) * 5) : 0,
    airborne: dead && !reduced && fallProgress > 0 && fallProgress < 1,
    settleAge: dead && !reduced ? e.t - 0.20 : undefined,
    ...(sway ? { sway } : {}),
    ...(hurtPulse ? { impact: { x: hurtPulse, y: 0 } } : {}),
    tint: !reduced && e.hurtT > 0.09 ? '#fff0d5' : undefined }
}
