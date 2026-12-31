import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/nunito-sans'
import './styles.css'
import './mariner.css'
import './workroom.css'
import './windwatch.css'
import './ledger.css'
import './rehearsal.css'
import './trail.css'
import { rehearse } from './ui/rehearsal.js'
import { Workroom } from './ui/workroom.js'
import { WindWatch } from './ui/windwatch.js'
import { launchPoint } from './sim/windwatch.js'
import { townRounds, watchAt } from './sim/neighbours.js'
import { carry } from './view/handloads.js'
import { local } from './sim/commons.js'
import * as THREE from 'three'
import worldData from './data/world.json'
import chronicle from './data/chronicle.json'
import { World } from './sim/world.js'
import { Game } from './sim/game.js'
import { Journal, byline } from './sim/journal.js'
import { Controller } from './sim/player.js'
import { Bestiary } from './sim/creatures.js'
import { guide, dockFor } from './sim/itinerary.js'
import { heightOn } from './sim/deck.js'
import { vesselPose, fmtTime, nextDeparture } from './sim/routes.js'
import { FrameTrail, delivery } from './sim/direction.js'
import { scoreCaption, phraseAt } from './sim/speech.js'
import wellTake from './data/last-turn.json'
import { Stage } from './view/scene.js'
import { Land } from './view/land.js'
import { Waters } from './view/water.js'
import { Flora } from './view/flora.js'
import { Footing } from './view/footing.js'
import { Headland } from './view/headland.js'
import { PostLife } from './view/postlife.js'
import { Towns } from './view/towns.js'
import { Vessels } from './view/vessels.js'
import { Figure, Beast } from './view/figures.js'
import { Steel } from './view/steel.js'
import { Rig } from './view/camera.js'
import { shared } from './view/materials.js'
import { Chart } from './ui/chart.js'
import { openSite, pin, metres, distance } from './ui/postbook.js'
import { UI } from './ui/ui.js'
import { offerJourney } from './ui/portable.js'
import { Sound } from './audio.js'

const $ = (s) => document.querySelector(s)
const status = (t) => ($('#title .status').textContent = t)
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
const journal = new Journal()
const prefs = journal.preferences()
const sound = new Sound()
if (prefs.volumes) for (const [k, v] of Object.entries(prefs.volumes)) sound.vol[k] = v

let world, game, stage, land, waters, flora, towns, vessels, rig, ctl, beasts, ui, chart
let player, postLife, headland, footing, steel
const npcViews = new Map()
const residentViews = new Map()
const rounds = new Map()
const beastViews = new Map()
const keys = new Set()
const input = { x: 0, y: 0, sprint: false, jump: false, walk: false }
let mouse = { lmb: false, rmb: false }
let swing = 0
let struck = false
let recoil = 0
let alertTime = 0
let running = false
let paused = false
let lastPlace = ''
let autosave = 0
let poses = []
let lights = []
let skipping = null
let stepPhase = 0
let workroom = null
let windwatch = null
const kiteHint = document.querySelector('#kite-hint')
const tmpV = new THREE.Vector3()
const contacts = new FrameTrail()
const motion = matchMedia('(prefers-reduced-motion: reduce)')

async function boot() {
  status('Raising the six shores…')
  await nextFrame()
  world = new World(worldData, chronicle)
  status('Setting the watch…')
  for (const [i, town] of world.towns.entries()) {
    if (i % 4 === 0) await nextFrame()
    townRounds(world, town, rounds)
  }
  status('Filling the sea…')
  await nextFrame()
  stage = new Stage($('#world'), prefs.quality || 'medium')
  waters = new Waters(world, stage.scene)
  land = new Land(world, stage.scene)
  status('Planting the woods…')
  await nextFrame()
  flora = new Flora(world, stage.scene, stage.Q)
  towns = new Towns(world, stage.scene)
  postLife = new PostLife(world, stage.scene, towns.mats)
  headland = new Headland(world, stage.scene, towns.mats)
  footing = new Footing(stage.scene, world)
  vessels = new Vessels(world, stage.scene)
  waters.sea.uniforms.uShip.value = vessels.trail
  rig = new Rig(stage.camera, world)
  rig.reduced = motion.matches
  motion.addEventListener('change', () => { rig.reduced = motion.matches })
  for (let i = 0; i < 12; i++) {
    const L = new THREE.PointLight(0xffb060, 0, 22, 1.6)
    L.visible = false
    stage.scene.add(L)
    lights.push(L)
  }
  if (new URLSearchParams(location.search).get('director') === '1')
    return rehearse(world, stage, land, towns, waters, wellTake, lights[0])
  const flight = new URLSearchParams(location.search).get('flight')
  if (flight) return flyCircuit(flight)
  // Start on the sheltered side of the tide clock.
  titleAngle(0)
  land.settle(stage.camera.position)
  towns.update(stage.camera.position, 0)
  stage.update(16.96, 'heartland', { ...world.plans.wellcross.lantern, y: 8 }, 1)
  waters.update(stage.scene)
  stage.render()
  status('')
  const { save, recovered } = journal.current(world)
  $('#title .buttons').hidden = false
  $('#title [data-act=continue]').hidden = !save
  $('#title [data-act=new]').onclick = () => {
    if (!save || confirm('Begin again? The rolling save will be replaced. Your three bookmarks are safe.')) {
      if (save && !journal.reset()) return status('Storage unavailable. Your previous journey is safe.')
      start(null)
    }
  }
  $('#title [data-act=keys]').onclick = () => $('#instructions').showModal()
  if (save) {
    const info = $('#title .saveinfo')
    info.hidden = false
    info.textContent = (recovered ? 'Recovered · ' : 'Saved · ') + byline(save, world)
  } else if (journal.unavailable) status('Storage unavailable. You can play, but progress will not be saved.')
  $('#title [data-act=continue]').onclick = () => start(save)
  offerJourney(world, journal, status, start, () => running)
  titleLoop()
  if (review) window.__accord.ready = true
}

function titleAngle(t) {
  const pier = world.plans.wellcross.surfaces.find((s) => s.kind === 'pier')
  // Leave space for the title without cropping the tower on wide screens.
  // Orbit the real clock and let the scheduled traffic pass behind it.
  const camera = stage.camera
  const aspect = Math.min(2.4, camera.aspect)
  const angle = -0.39 + 0.13 * Math.sin(t * 0.065)
  const radius = 53 + 2.4 * Math.cos(t * 0.081) + Math.max(0, aspect - 1.82) * 6
  const dx = 38 + radius * Math.cos(angle),
    dz = 7 + radius * Math.sin(angle)
  const point = local(pier, dx, dz)
  const offset = Math.atan(0.526 * aspect * Math.tan((camera.fov * Math.PI) / 360))
  const view = local(pier, dx - 76 * Math.cos(angle - offset), dz - 76 * Math.sin(angle - offset))
  camera.position.set(point.x, 14.7 + 0.9 * Math.cos(t * 0.104), point.z)
  camera.lookAt(view.x, 14.2, view.z)
}

let titleStart, lastTitle
function titleLoop() {
  if (running) return
  const now = performance.now()
  titleStart ??= now
  if (document.hidden || (lastTitle && now - lastTitle < 1000 / 30 - 1)) return requestAnimationFrame(titleLoop)
  lastTitle = now
  const t = (now - titleStart) * 0.001
  titleAngle(rig.reduced ? 0 : t)
  shared.time.value = t
  land.update(stage.camera.position, 4)
  towns.prepare(stage.camera.position, 3)
  const p = []
  for (const r of world.routes) for (const s of r.ships) p.push(vesselPose(r, t * 3, {}, s.k))
  vessels.update(0.016, p, stage.camera.position)
  headland.update(t, 16.96 + t / 60, 0, stage.camera.position)
  stage.update(16.96, 'heartland', { ...world.plans.wellcross.lantern, y: 8 }, 0.033)
  waters.update(stage.scene)
  stage.render()
  requestAnimationFrame(titleLoop)
}

// The circuit owns only a flight, a camera, and scenery. No campaign clock,
// journal slots, crew state or quest rewards cross into this view.
function flyCircuit(firstPort) {
  const harbours = Object.keys(signalHours)
  const first = Math.max(0, harbours.indexOf(firstPort))
  const tour = new Game(world)
  let leg = 0,
    pier,
    hour,
    last = 0,
    closed = false
  const port = (n) => harbours[(first + n) % harbours.length]
  const menu = () => {
    closed = true
    windwatch.close()
    windwatch = null
    const url = new URL(location.href)
    url.searchParams.delete('flight')
    location.assign(url)
  }
  const launch = () => {
    windwatch?.close()
    const id = port(leg)
    hour = signalHours[id]
    pier = world.plans[id].surfaces.find((s) => s.kind === 'pier')
    Object.assign(tour.p, { x: pier.x, y: pier.y, z: pier.z })
    windwatch = new WindWatch(stage, tour, pier, sound, menu, {
      number: leg + 1,
      total: harbours.length,
      next: world.townById[port(leg + 1)].name,
      advance() {
        leg = (leg + 1) % harbours.length
        launch()
      },
    })
    shared.player.value.set(pier.x, pier.y, pier.z)
    land.settle(pier)
    flora.update(pier, true)
    towns.update(pier, 0, tour)
    last = 0
  }
  const draw = (now) => {
    if (closed) return
    requestAnimationFrame(draw)
    if (document.hidden) {
      last = 0
      return
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60
    last = now
    shared.time.value += dt
    const t = shared.time.value
    windwatch.update(dt, rig.reduced, shared.night.value)
    const cam = stage.camera.position
    land.update(cam, 4)
    towns.update(cam, shared.night.value, tour)
    const traffic = []
    for (const r of world.routes) for (const s of r.ships) traffic.push(vesselPose(r, t * 3, {}, s.k))
    vessels.update(dt, traffic, cam)
    headland.update(t, hour, shared.night.value, cam)
    stage.update(hour, 'sea', pier, dt)
    waters.update(stage.scene)
    stage.render()
  }
  $('#title').hidden = true
  launch()
  addEventListener('pointerdown', () => sound.start(), { once: true })
  addEventListener('keydown', () => sound.start(), { once: true })
  addEventListener('keydown', (e) => windwatch?.key(e, true))
  document.addEventListener('visibilitychange', () => {
    last = 0
    windwatch?.clear()
  })
  requestAnimationFrame(draw)
}

const signalHours = {
  wellcross: 8.5,
  southwatch: 10,
  hoarhaven: 12,
  ashquay: 15,
  duneport: 17.7,
  stiltwater: 18.4,
  moot_harbor: 7.5,
}

function start(save) {
  sound.start()
  game = new Game(world, save)
  if (!game.s.track) game.s.track = 'main_prologue'
  ctl = new Controller(world, game)
  beasts = new Bestiary(world, game)
  player = new Figure(
    { outfit: 'runner', hair: '#5a3a24', build: 'plain', seed: 3 },
    { sword: true, scabbard: true },
  )
  stage.scene.add(player.root)
  steel = new Steel(stage.scene)
  ui = new UI(world, game, {
    click: () => sound.click(),
    endTalk: () => (rig.dialogue = null),
    house: enterHouse,
    speaker: (who, line) => {
      if (rig.dialogue) {
        rig.dialogue.speaker = who
        const directed = who === 'npc' ? delivery(wellTake, ui.talk?.npc?.id, line) : null
        rig.dialogue.voice = who === 'npc' || who === 'you' ? scoreCaption(line, directed) : null
        rig.dialogue.seconds = 0
        rig.dialogue.face = null
      }
    },
    panel: (tab) => {
      if (tab === 'chart') chart.open()
      if (tab) {
        document.exitPointerLock?.()
        keys.clear()
        mouse.rmb = mouse.lmb = false
      }
    },
    cart: rideCart,
    journal,
    save: () => saveGame(true),
    load: () => location.reload(),
    restart: () => {
      if (confirm('Start a new chronicle? Your current save will be replaced.')) {
        if (!journal.reset()) return ui.feed('Cannot clear the rolling save.', 'bad')
        location.reload()
      }
    },
    quality: () => stage.quality,
    volumes: () => sound.vol,
    setting: (k, v) => {
      if (k === 'quality') {
        stage.setQuality(v)
        flora.setQuality(stage.Q)
        prefs.quality = v
      } else {
        sound.setVolume(k, +v)
        prefs.volumes = sound.vol
      }
      journal.configure(prefs)
    },
  })
  chart = new Chart($('#panel [data-view=chart]'), world, game, {
    post: (id) => {
      pin(game, 'post:' + id)
      ui.closePanel()
      ui.feed('Post marked on your compass.')
    },
    cart: rideCart,
    message: (t) => ui.feed(t),
  })
  for (const o of world.objects) if (game.s.flags['lit:' + o.id]) towns.setObjectState(o.id, true)
  $('#title').hidden = true
  $('#hud').hidden = false
  running = true
  rig.yaw = game.p.yaw + Math.PI
  settleAround(game.p)
  last = performance.now()
  requestAnimationFrame(loop)
  if (!save) {
    saveGame(false)
    rig.pitch = 0.11
    intro()
  } else ui.feed('Chronicle restored.')
}

function clearHands() {
  document.exitPointerLock?.()
  keys.clear()
  mouse.lmb = mouse.rmb = input.jump = false
  swing = alertTime = 0
}

function watchPier() {
  if (game.s.onboard || !ctl.grounded || ctl.swimming || swing || alertTime || beasts.inCombat()) return null
  return launchPoint(world, game.p)
}

kiteHint.onclick = () => {
  if (running && !windwatch && !workroom && !skipping && !cine && !ui.talk && !ui.tab && ui.shop.hidden && game.p.hp > 0)
    flyKite()
}

function flyKite() {
  const pier = watchPier()
  if (!pier) return ui.feed('Stand on a sea pier out of danger to fly the kite.')
  clearHands()
  ui.hud.hidden = true
  windwatch = new WindWatch(stage, game, pier, sound, landKite)
}

function landKite(pin) {
  windwatch.close()
  windwatch = null
  clearHands()
  stage.camera.fov = rig.lens
  stage.camera.updateProjectionMatrix()
  ui.hud.hidden = false
  if (pin) ui.feed('Marked on your compass · ' + pin, 'gold')
}

function enterHouse(id) {
  if (workroom || !game.post.invited(id)) return
  ui.closeTalk()
  clearHands()
  saveGame(false)
  workroom = new Workroom(id, ui, stage, towns.mats, sound, leaveHouse, () => saveGame(false))
}

function leaveHouse() {
  workroom.close()
  workroom = null
  clearHands()
  ui.hud.hidden = false
  settleAround(game.p)
  saveGame(false)
}

function settleAround(p) {
  rig.focus.set(p.x, p.y + 1.6, p.z)
  rig.update(0.016, p)
  land.settle(stage.camera.position)
  flora.update(p, true)
  towns.update(p, 0)
}

function teleport(townId) {
  cine?.end()
  const T = world.townById[townId]
  const sp = world.spawnPoint(townId, T.dock ? 'pier' : 'plaza')
  Object.assign(game.p, { x: sp.x, y: sp.y, z: sp.z })
  game.s.onboard = null
  resetArea()
  ui.feed(`Teleported to ${T.name} (test).`)
}

function rideCart(id) {
  if (beasts.inCombat() || skipping || cine || ctl.swimming) {
    ui.closePanel()
    ui.feed('Get to safety before taking the cart.', 'bad')
    return
  }
  const trip = game.post.cart(id, true)
  ui.closePanel()
  if (!trip.ok) return ui.feed(trip.why, 'bad')
  keys.clear()
  swing = 0
  mouse.lmb = mouse.rmb = input.jump = false
  resetArea()
  saveGame(false)
  const p = game.p
  const gate = world.plans[id].anchors.plaza
  rig.yaw = p.yaw + Math.PI
  const near = [p.x + Math.sin(rig.yaw) * 7, p.y + 3, p.z + Math.cos(rig.yaw) * 7]
  const look = [gate.x, p.y + 1.4, gate.z]
  cinematic(
    ['The post cart reaches ' + world.townById[id].name + '.'],
    [
      { t: 0, pos: [p.x + 8, p.y + 38, p.z + 14], look },
      { t: 3.2, pos: near, look },
    ],
  )
}

function resetArea() {
  ctl = new Controller(world, game)
  beasts.live.clear()
  beasts.awake.clear()
  for (const v of beastViews.values()) {
    stage.scene.remove(v.root)
    v.dispose?.()
  }
  beastViews.clear()
  settleAround(game.p)
}

// ----- cinematics -----
function cinematic(lines, keys, done) {
  // The frame clock owns both text and lens. A hidden tab cannot race past the story.
  let current = 0
  const span = keys.at(-1).t / Math.max(1, lines.length)
  ui.letterbox(lines[0] || '')
  const shot = {
    next() {
      if (++current >= lines.length) return shot.end()
      rig.shot.t = current * span
      ui.letterbox(lines[current])
    },
    end() {
      if (cine !== shot) return
      rig.shot = null
      ui.letterbox(null)
      cine = null
      done?.()
    },
  }
  cine = shot
  rig.playShot(keys, shot.end, (t) => {
    const index = Math.min(lines.length - 1, Math.floor(t / span))
    if (index > current) {
      current = index
      ui.letterbox(lines[current])
    }
  })
}
let cine = null

function intro() {
  const wc = world.townById.wellcross
  const p = game.p
  const d = wc.dir
  const pier = world.plans.wellcross.surfaces.find((s) => s.kind === 'pier')
  const spot = (x, y, z) => {
    const pt = local(pier, x, z)
    return [pt.x, y, pt.z]
  }
  cinematic(
    chronicle.intro,
    [
      { t: 0, pos: spot(85, 43, 29), look: spot(21, 15, -28) },
      { t: 7.4, pos: spot(8, 24, -19), look: spot(-4, 11, -84) },
      { t: 14.3, pos: [p.x + d[0] * 6.4, p.y + 2.3, p.z + d[1] * 6.4], look: [p.x, p.y + 1.75, p.z] },
    ],
    () => {
      game.s.seen.intro = true
      game.s.seen['arrive:rillmarch'] = true
      saveGame(false)
    },
  )
}

function arrival(R, T) {
  if (game.s.seen['arrive:' + R.id] || cine) return
  game.s.seen['arrive:' + R.id] = true
  const c = T || { x: R.cx, z: R.cz }
  const y = world.terrain.height(c.x, c.z)
  cinematic(
    [R.summary],
    [
      { t: 0, pos: [c.x + 240, y + 120, c.z + 160], look: [c.x, y + 10, c.z] },
      { t: 7, pos: [c.x - 200, y + 90, c.z + 220], look: [c.x, y + 8, c.z] },
    ],
  )
}

function finale(ending) {
  const E = chronicle.epilogue
  const lines = [E.opening, E.endings[ending] || E.endings.written]
  for (const [f, text] of Object.entries(E.flags || {})) if (game.s.flags[f]) lines.push(text)
  if (game.post.serviceCount === 6)
    lines.push(
      'At six very different counters, a pound now weighs a pound. The first fair scale bears your mark.',
    )
  lines.push('The chronicle is complete. The six shores are yours to wander.')
  const st = world.places.moot_stone
  const y = st.y
  const end = lines.length * 7
  const shot = (t, x, h, z, l) => ({ t, pos: [st.x + x, y + h, st.z + z], look: [st.x, y + l, st.z] })
  sound.bell(0.17)
  cinematic(lines, [
    shot(0, 3.2, 3.5, 4.8, 2.15),
    shot(Math.min(8, end * 0.22), -2.5, 3.1, 5.7, 3.5),
    shot(Math.min(15, end * 0.41), -2.8, 5.2, 9.2, 6.5),
    shot(end * 0.55, 1.7, 4.4, 15.8, 5.7),
    shot(end * 0.82, 10, 20, 29, 4.6),
    shot(end, 24, 43, 45, 2),
  ])
}

// ----- input -----
addEventListener('keydown', (e) => {
  if (!running) return
  if (e.target === kiteHint && (e.key === 'Enter' || e.key === ' ')) return
  if (game.p.hp <= 0) {
    e.preventDefault()
    return
  }
  if (windwatch) return windwatch.key(e, true)
  if (workroom) return workroom.key(e, true)
  const k = e.key
  if (cine) {
    if (k === ' ') cine.next()
    if (k === 'Escape') cine.end()
    e.preventDefault()
    return
  }
  // A merchant or trainer owns all input while over the conversation.
  if (!ui.shop.hidden) {
    if (k === 'Escape') ui.closeShop()
    return
  }
  if (ui.talk && ui.key(k)) {
    e.preventDefault()
    return
  }
  if (
    e.repeat &&
    !['w', 's', 'a', 'd', 'Shift', 'Control', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)
  )
    return
  const panelKey = { r: 'road', m: 'chart', j: 'journal', c: 'character', i: 'pack' }[k.toLowerCase()]
  if (panelKey && !ui.talk) {
    if (ui.tab === panelKey) ui.closePanel()
    else ui.openPanel(panelKey)
    return
  }
  if (k === 'Escape') {
    if (ui.tab) ui.closePanel()
    else ui.openPanel('menu')
    return
  }
  if (k === 'F5') {
    e.preventDefault()
    saveGame(true)
    return
  }
  if (ui.tab || ui.talk) return
  if (skipping) return
  if (k.toLowerCase() === 'k' && !e.ctrlKey && !e.metaKey && !e.altKey) return flyKite()
  if (k.toLowerCase() === 'q') {
    const item = game.count('healing_draught') ? 'healing_draught' : 'strong_draught'
    if (!game.use(item))
      ui.feed(game.p.hp >= game.maxHp() ? 'Already at full health.' : 'No draughts in your pack.')
  }
  if (k.toLowerCase() === 'b' && game.s.onboard && ctl.vessel) {
    rig.wide = !rig.wide
    rig.changeBerth(ctl.vessel)
    return
  }
  if (k.toLowerCase() === 'h') {
    $('#hud').classList.toggle('photo')
    return
  }
  if (k.toLowerCase() === 'f') {
    mouse.lmb = true
    return
  }
  if (k.toLowerCase() === 'v') {
    mouse.rmb = true
    return
  }
  if (k === 'Tab') {
    e.preventDefault()
    available(true)
    return
  }
  if (k.toLowerCase() === 'e') {
    interact()
    return
  }
  if (k.toLowerCase() === 't') restMenu()
  if (k === ' ') input.jump = true
  keys.add(k.toLowerCase())
  if (k === ' ') e.preventDefault()
})
addEventListener('keyup', (e) => {
  if (windwatch) return windwatch.key(e, false)
  if (workroom) return workroom.key(e, false)
  const k = e.key.toLowerCase()
  if (k === 'f') mouse.lmb = false
  if (k === 'v') mouse.rmb = false
  keys.delete(k)
})
addEventListener('blur', () => {
  windwatch?.clear()
  workroom?.keys.clear()
  keys.clear()
  mouse.lmb = mouse.rmb = input.jump = false
})
const canvas = $('#world')
canvas.addEventListener('mousedown', (e) => {
  if (!running || windwatch || workroom || game.p.hp <= 0 || ui.tab || ui.talk || !ui.shop.hidden || cine || skipping) return
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.()?.catch?.(() => ui.feed('Use the arrow keys to look around.'))
    return
  }
  if (e.button === 0) mouse.lmb = true
  if (e.button === 2) mouse.rmb = true
})
addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.lmb = false
  if (e.button === 2) mouse.rmb = false
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas && running && !windwatch && !ui.talk && !cine) rig.look(e.movementX, e.movementY)
})
canvas.addEventListener('wheel', (e) => running && !windwatch && rig.zoom(e.deltaY), { passive: true })

// ----- interaction -----
function interactables() {
  const p = game.p
  const out = []
  const near = (o, r) => Math.hypot(o.x - p.x, o.z - p.z) < r && Math.abs((o.y ?? p.y) - p.y) < 3
  const ob = game.s.onboard
  if (ob) {
    const v = world.vessel(ob.route, game.s.t, {}, ob.ship)
    if (v.at)
      out.push({
        kind: 'cross',
        o: dockFor(world, ob.route, v.at),
        text: 'Step ashore · ' + world.townById[v.at].name,
      })
  } else if (!ctl.swimming)
    for (const landing of world.network.landings) {
      if (!near(landing, 4.6) || Math.abs(p.y - landing.y) > 1.8) continue
      const r = landing.route
      const next = nextDeparture(r, landing.from, game.s.t)
      const name = world.townById[landing.to].name
      const locked = r.requires && !game.s.flags[r.requires]
      const text = locked
        ? 'Concord · sealed until the Moot'
        : (next.docked ? 'Board ' : 'Wait for ') + r.ships[next.ship].name + ' · ' + name
      out.push({ kind: 'cross', o: landing, text })
    }
  for (const s of world.sites)
    if (
      Math.abs(s.x - p.x) < 4.5 &&
      near(s, 4.5) &&
      !game.s.onboard &&
      (!game.s.post.landmarks[s.id] || s.kind === 'song')
    ) {
      out.push({
        kind: 'road',
        o: s,
        text: s.kind === 'post' ? 'Visit ' + s.name + ' · post & freight' : s.name,
      })
    }
  for (const n of world.npcs)
    if (n.x != null && near(n, 3.4)) out.push({ kind: 'npc', o: n, text: `Talk to ${n.name}` })
  for (const o of world.objects)
    if (near(o, o.kind === 'altar' || o.kind === 'sluice' ? 7 : o.kind === 'beacon' ? 12 : 3.4))
      out.push({ kind: 'object', o, text: o.verb })
  for (const s of world.stations)
    if (near(s, 3))
      out.push({ kind: 'station', o: s, text: s.kind === 'smithy' ? 'Work the anvil' : 'Brew at the table' })
  for (const l of world.loreStones)
    if (near(l, 3)) out.push({ kind: 'lore', o: l, text: 'Read the carved stone' })
  for (const n of world.nodes)
    if (Math.abs(n.x - p.x) < 3 && Math.abs(n.z - p.z) < 3 && near(n, 2.6) && game.canPick(n))
      out.push({ kind: 'node', o: n, text: `Gather ${world.items[n.item].name}` })
  const town = world.locate(p.x, p.z).town
  if (town)
    for (const pr of world.plans[town.id].props)
      if (pr.kind === 'board' && near(pr, 3))
        out.push({ kind: 'board', o: { ...pr, town }, text: 'Read the departure board' })
  out.sort((a, b) => Math.hypot(a.o.x - p.x, a.o.z - p.z) - Math.hypot(b.o.x - p.x, b.o.z - p.z))
  // Moving neighbours never steal a quest or berth prompt. They join
  // the end of the Tab cycle, with the nearest speaker first.
  if (!ob && !ctl.swimming) {
    const people = []
    for (const v of residentViews.values()) if (v.fig.root.visible && near(v, 3.6)) people.push(v)
    people.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))
    for (const o of people) out.push({ kind: 'neighbour', o, text: 'Talk to ' + o.name + ' · ' + o.title })
  }
  return out
}

// Crowded quays can place the notice board, a person and a berth within
// the same reach. Keep a deliberate selection until the runner walks away.
let selectedInteraction
function available(cycle = false) {
  const items = interactables()
  const key = (it) => it.kind + ':' + (it.o.id || it.o.x + ',' + it.o.z)
  const index = items.findIndex((it) => key(it) === selectedInteraction)
  if (index < 0) selectedInteraction = null
  if (!items.length) return
  const which = (Math.max(index, 0) + (cycle ? 1 : 0)) % items.length
  const item = items[which]
  if (cycle) selectedInteraction = key(item)
  if (items.length > 1) item.text += '  ·  Tab ' + (which + 1) + '/' + items.length
  return item
}
function interact() {
  const it = available()
  if (!it) return
  const p = game.p
  if (it.kind === 'cross') {
    if (beasts.inCombat()) return ui.feed('Finish the fight first.', 'bad')
    const landing = it.o,
      r = landing.route
    if (!game.s.onboard && r.requires && !game.s.flags[r.requires])
      return ui.feed('Bring six seals to Iselde Varr at Wellcross Keep.')
    if (ctl.cross(landing)) {
      keys.clear()
      input.jump = false
      rig.yaw = p.yaw + Math.PI
      rig.pitch = 0.16
      rig.want = 6.5
      rig.focus.set(p.x, p.y + 1.55, p.z)
    } else if (!game.s.onboard) {
      skipUntil(
        () =>
          r.ships.some((s) => {
            const v = world.vessel(r.id, game.s.t, {}, s.k)
            return v.at === landing.from && v.departsIn > 25
          }),
        'The lines are fast. Press E to board for ' + world.townById[landing.to].name + '.',
      )
    }
    return
  }
  if (it.kind === 'road') {
    document.exitPointerLock?.()
    if (beasts.inCombat()) return ui.feed('Finish the fight first.', 'bad')
    if (it.o.kind === 'post' || it.o.kind === 'song') {
      const s = it.o
      p.yaw = Math.atan2(s.x - p.x, s.z - p.z)
      rig.dialogue = {
        a: { x: p.x, y: p.y, z: p.z },
        b: s,
        speaker: 'npc',
        snap: true,
        post: true,
        stone: s.kind === 'song',
      }
    }
    openSite(ui, it.o, sound)
    return
  }
  if (it.kind === 'npc' || it.kind === 'neighbour') {
    const n = it.o
    // Keep a speaking distance so the camera can frame both faces.
    const gap = Math.hypot(p.x - n.x, p.z - n.z)
    if (gap < 2.2 && !game.s.onboard) {
      const ux = (p.x - n.x) / (gap || 1)
      const uz = (p.z - n.z) / (gap || 1)
      const r = world.resolve(n.x + ux * 2.2, n.z + uz * 2.2, 0.4, {})
      p.x = r.x
      p.z = r.z
      p.y = world.groundAt(p.x, p.z, p.y)
    }
    rig.dialogue = { a: { x: p.x, y: p.y, z: p.z }, b: { x: n.x, y: n.y, z: n.z }, speaker: 'npc', snap: true }
    p.yaw = Math.atan2(n.x - p.x, n.z - p.z)
    document.exitPointerLock?.()
    ui.openTalk(n)
  } else if (it.kind === 'object') {
    const o = it.o
    const r = game.useObject(o.id)
    if (r.needChoice) {
      document.exitPointerLock?.()
      ui.objectScene(o, r.step, (i) => {
        const res = game.useObject(o.id, i)
        if (res.ok) lightObject(o)
        return res
      })
    } else if (r.ok) {
      lightObject(o)
      if (r.step?.lines?.length) {
        document.exitPointerLock?.()
        ui.objectScene(o, { lines: r.step.lines }, null)
      } else if (r.partial) ui.feed(`${o.name} lit.`, 'gold')
    } else if (r.why) ui.feed(r.why, 'bad')
    else if (o.kind === 'sluice') {
      document.exitPointerLock?.()
      const m = game.post.mill()
      const lines = [
        ['narrator', m.rule],
        ['narrator', m.hasWater ? 'Water runs to Millrest. ' + m.report : 'The millrace is closed.'],
      ]
      const f = game.s.flags
      if (!(f.wells_turn || f.wells_free || f.wells_kept)) {
        lines.push(['narrator', 'For a change of hours, speak with Odo Fenn in Rillford and Hanne Lusk at Millrest.'])
      }
      ui.objectScene({ name: 'Upper Rill · Water ledger' }, { lines }, null)
    } else ui.feed(o.kind === 'lantern' ? 'The lantern is cold and dry.' : 'Nothing to be done here yet.')
  } else if (it.kind === 'station') {
    document.exitPointerLock?.()
    ui.openCraft(it.o)
  } else if (it.kind === 'lore') {
    const text = game.readLore(it.o.id)
    document.exitPointerLock?.()
    ui.objectScene({ name: 'A carved stone' }, { lines: [['narrator', text]] }, null)
  } else if (it.kind === 'node') {
    if (game.pick(it.o.id)) towns.burst.strike(it.o, rig.reduced)
  } else if (it.kind === 'board') {
    const T = it.o.town
    const lines = world.routes
      .filter((r) => r.from === T.id || r.to === T.id)
      .map((r) => ['narrator', ui.departureLine(r, { town: T.id })])
    document.exitPointerLock?.()
    ui.objectScene(
      { name: `${T.name} departures` },
      { lines: lines.length ? lines : [['narrator', 'No sailings from here.']] },
      null,
    )
  }
}

function lightObject(o) {
  if (o.kind === 'lantern' || o.kind === 'beacon' || o.kind === 'altar') {
    game.s.flags['lit:' + o.id] = true
    towns.setObjectState(o.id, true)
  }
}

// ----- resting and waiting -----
function restMenu() {
  if (beasts.inCombat()) return ui.feed('Not with enemies about.', 'bad')
  const opts = []
  const ob = game.s.onboard
  if (ob) {
    const r = world.routeById[ob.route]
    // Landfall is the next quay or mast, not the one we may still be moored at.
    const now = world.vessel(r.id, game.s.t, {}, ob.ship)
    const from = now.phase === 'docked' ? now.at : null
    opts.push({
      text: 'Rest until landfall',
      fn: () =>
        skipUntil(() => {
          const v = world.vessel(r.id, game.s.t, {}, ob.ship)
          return v.phase === 'docked' && v.at !== from
        }, 'You wake to the lines being made fast.'),
    })
  } else {
    const town = world.locate(game.p.x, game.p.z).town
    if (town) {
      for (const r of world.routes.filter(
        (r) => (r.from === town.id || r.to === town.id) && !(r.requires && !game.s.flags[r.requires]),
      )) {
        const other = world.townById[r.from === town.id ? r.to : r.from]
        opts.push({
          text: `Wait for the next sailing to ${other.name}`,
          fn: () =>
            skipUntil(
              () =>
                r.ships.some((s) => {
                  const v = world.vessel(r.id, game.s.t, {}, s.k)
                  return v.phase === 'docked' && v.at === town.id && v.departsIn > 25
                }),
              `The ${r.kind === 'sea' ? 'ship' : 'barge'} for ${other.name} is in.`,
            ),
        })
      }
    }
  }
  opts.push({ text: 'Rest for an hour', fn: () => skipFor(60) })
  opts.push({
    text: 'Rest until morning',
    fn: () => skipFor(((((7 - game.hour()) % 24) + 24) % 24) * 60 || 1440),
  })
  opts.push({
    text: 'Rest until evening',
    fn: () => skipFor(((((19 - game.hour()) % 24) + 24) % 24) * 60 || 1440),
  })
  opts.push({ text: 'Never mind', fn: () => ui.closeTalk() })
  document.exitPointerLock?.()
  ui.talk = { npc: { name: 'Rest', title: '' }, queue: [], after: null, waiting: false }
  ui.dlg.hidden = false
  ui.say(
    'narrator',
    `It is ${String(Math.floor(game.hour())).padStart(2, '0')}:${String(Math.floor((game.hour() % 1) * 60)).padStart(2, '0')}. How long will you rest?`,
  )
  ui.setTopics(
    opts.map((o) => ({
      text: o.text,
      fn: () => {
        ui.closeTalk()
        o.fn()
      },
    })),
  )
}

function skipFor(seconds) {
  skipping = { left: seconds }
}

function skipUntil(test, done) {
  let t = 0
  const base = game.s.t
  const max = 3600
  while (t < max) {
    game.s.t = base + t
    if (t > 2 && test()) break
    t += 1
  }
  game.s.t = base
  skipping = { left: t, done }
}

// ----- saving -----
function saveGame(loud) {
  if (game.p.hp <= 0) return false
  const available = !journal.unavailable
  const stored = journal.store(game)
  if (!stored && (available || loud)) ui.feed('Cannot save. Check your browser storage.', 'bad')
  if (stored && loud) ui.feed('Saved.', 'gold')
  return stored
}

// ----- the frame -----
let last = 0
function loop(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
  last = now
  frame(dt)
  requestAnimationFrame(loop)
}

function frame(dt) {
  if (workroom) {
    workroom.update(dt)
    return
  }
  const p = game.p
  if (windwatch && (p.hp <= 0 || !watchPier() || ui.tab || ui.talk || cine || !ui.shop.hidden || skipping)) landKite()
  // Suspend gameplay while the CSS fade runs. A loaded knockout has no pending
  // damage event, so drive the transition from health rather than the event.
  if (p.hp <= 0) {
    if (!game.downTime) {
      skipping = null
      keys.clear()
      mouse.lmb = mouse.rmb = input.jump = false
      swing = 0
      cine?.end()
      ui.closeTalk()
      ui.closePanel()
      ui.shop.hidden = true
      $('#hud .fade').classList.add('on')
      for (const e of game.events.splice(0)) handleEvent(e)
    }
    game.tick(dt)
    if (p.hp > 0) {
      resetArea()
      $('#hud .fade').classList.remove('on')
    }
    return
  }
  sound.duck?.(!!ui.talk || !!ui.tab)
  const busy = !!(ui.tab || ui.talk || cine || !ui.shop.hidden)
  shared.time.value += dt
  if (skipping) {
    // Time passes quickly: the world moves on while the screen dims.
    const step = Math.min(skipping.left, Math.max(30, skipping.left * 0.08))
    for (let i = 0; i < step; i += 5) {
      game.tick(Math.min(5, step - i))
      poses = ctl.vesselPoses(game.s.t)
      if (game.s.onboard) ctl.update(0, { x: 0, y: 0 }, rig.forward(), poses)
    }
    skipping.left -= step
    $('#hud .fade').classList.toggle('on', skipping.left > 0)
    if (skipping.left <= 0) {
      if (skipping.done) ui.feed(skipping.done, 'gold')
      if (game.s.onboard) rig.passage = null
      skipping = null
      $('#hud .fade').classList.remove('on')
      flora.update(p, true)
    }
  } else if (!ui.tab && !ui.talk && ui.shop.hidden)
    game.tick(dt, ctl.sprinting, mouse.rmb && !busy, beasts.inCombat())
  poses = ctl.vesselPoses(game.s.t)

  // Movement.
  if (!busy && !skipping) {
    const dx = Number(keys.has('arrowright')) - Number(keys.has('arrowleft'))
    const dy = Number(keys.has('arrowdown')) - Number(keys.has('arrowup'))
    if (dx || dy) rig.look(dx * dt * 920, dy * dt * 620)
  }
  input.x = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0)
  input.y = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0)
  input.sprint = keys.has('shift')
  input.walk = keys.has('control')
  ctl.locked = !!windwatch || busy || p.hp <= 0 || swing > 0.55 || !!skipping
  const fwd = rig.forward()
  ctl.blocking = mouse.rmb && !busy && !game.s.onboard && !ctl.swimming && swing <= 0 && !mouse.lmb
  input.face = ctl.blocking ? Math.atan2(fwd.x, fwd.z) : null
  if (ctl.blocking) input.sprint = false
  ctl.update(dt, ctl.locked ? { x: 0, y: 0 } : input, fwd, poses)
  input.jump = false
  if (game.s.onboard && !ctl.locked && ctl.moving === false) {
    /* standing on deck */
  }

  // Combat.
  if (mouse.lmb && swing <= 0 && !busy && p.sp >= 6 && !ctl.swimming && !game.s.onboard && p.hp > 0) {
    swing = 1
    struck = false
    p.sp -= 6
    sound.swing()
    p.yaw = Math.atan2(fwd.x, fwd.z)
  }
  if (swing > 0 && p.hp > 0) {
    swing = Math.max(0, swing - dt / game.swingTime())
    if (!struck && swing < 0.55) {
      struck = true
      const hits = beasts.strike(game.damage())
      for (const h of hits) {
        steel.impact(p, h.c, h.crit ? 'counter' : 'hit')
        sound.hit(h.crit)
        rig.shake = 0.15
        if (h.crit) ui.feed((h.counter ? 'Counter · ' : 'Clean strike · ') + h.n, 'gold')
      }
    }
  }
  if (!busy && p.hp > 0) beasts.update(dt, ctl)
  if (p.hp <= 0) return
  game.checkReach()

  // Location, arrivals and saving.
  const loc = world.locate(p.x, p.z)
  const R = loc.realm
  let place = loc.town ? loc.town.name : R ? R.name : 'The Sundered Sea'
  let region = R ? (R.id === 'moot' ? 'Neutral ground' : `Realm ${R.numeral} of VI · ${R.name}`) : 'Open water'
  if (game.s.onboard) {
    const r = world.routeById[game.s.onboard.route]
    place = `Aboard the ${r.ships[game.s.onboard.ship].name}`
    region = r.name
  }
  if (!skipping && !game.s.onboard) {
    const key = (R?.id || 'sea') + ':' + (loc.town?.id || '')
    if (key !== lastPlace) {
      const first = game.visit(R?.id, loc.town?.id)
      if (R && first) {
        ui.banner(R.id === 'moot' ? 'Neutral ground' : `Realm ${R.numeral} of VI`, R.name, R.epithet)
        if (game.s.seen.intro || R.id !== 'rillmarch') arrival(R, loc.town)
        saveGame(false)
      } else if (loc.town && lastPlace.split(':')[1] !== loc.town.id)
        ui.banner(R?.name || '', loc.town.name, '')
      lastPlace = key
    }
  }
  autosave += dt
  if (autosave > 120 && !busy) {
    autosave = 0
    saveGame(false)
  }

  // Events from the rules.
  for (const e of game.events.splice(0)) handleEvent(e)

  // View.
  const vessel = game.s.onboard ? world.routeById[game.s.onboard.route].kind : null
  if (windwatch) windwatch.update(dt, rig.reduced, shared.night.value)
  else rig.update(dt, p, { vessel, pose: ctl.vessel, speed: ctl.moving && !vessel ? ctl.speed : 0 })
  const cam = stage.camera.position
  land.update(cam, 5)
  flora.update(p)
  shared.player.value.set(p.x, p.y, p.z)
  const night = shared.night.value
  towns.update(cam, night, game)
  waters.fresh.uniforms.uGate.value.w = towns.sluiceFlow ?? 0
  towns.updateNodes(p, game)
  towns.burst.update(dt, rig.reduced)
  vessels.update(dt, poses, cam)
  player.root.visible = !rig.dialogue?.stone || !obscuresFace(p.x, p.y, p.z)
  player.root.position.set(p.x, p.y, p.z)
  player.root.rotation.y = p.yaw
  if (game.s.onboard && ctl.vessel) {
    player.root.rotation.x = ctl.vessel.pitch
    player.root.rotation.z = ctl.vessel.roll
  } else player.root.rotation.set(0, p.yaw, 0)
  recoil = Math.max(0, recoil - dt)
  alertTime = swing || ctl.blocking || beasts.inCombat() ? 3 : Math.max(0, alertTime - dt)
  if (rig.dialogue?.voice) {
    const d = rig.dialogue
    d.seconds += dt
    d.face = d.seconds <= d.voice.seconds ? phraseAt(d.voice, d.seconds) : null
  }
  player.animate(dt, ctl.moving ? ctl.speed : 0, {
    weapon: p.weapon,
    peaceful: alertTime <= 0 || !!ui.talk || !!game.s.onboard,
    swing,
    guard: ctl.blocking,
    swim: ctl.swimming,
    talk: rig.dialogue?.speaker === 'you' && !!rig.dialogue.face,
    speech: rig.dialogue?.speaker === 'you' ? rig.dialogue.face : null,
    grounded: ctl.grounded,
    vy: ctl.vy,
    hurt: recoil,
    still: rig.reduced || !!vessel,
  })
  const level = world.terrain.waterLevel(p.x, p.z)
  contacts.update(dt, p, level, ctl.swimming, !!vessel || (!ctl.swimming && !!world.surfaceAt(p.x, p.z)), player.footstep)
  for (let i = 0; i < contacts.marks.length; i++) {
    const m = contacts.marks[i]
    shared.contacts.value[i].set(m.x, m.z, m.age, m.strength)
  }
  steel.update(dt, player.blade, swing)
  updateFootsteps()
  headland.update(shared.time.value, game.hour(), night, cam)
  postLife.update(dt, game, ui, sound)
  if (postLife.friend) {
    const pos = postLife.friend.root.position
    postLife.friend.root.visible = !obscuresFace(pos.x, pos.y, pos.z)
  }
  updatePeople(dt, night)
  updateBeasts(dt)
  footing.update(game, postLife, residentViews, npcViews, beastViews)
  updateLights(night)
  const biome = game.s.onboard && vessel === 'sea' ? 'sea' : R?.biome || 'sea'
  stage.update(game.hour(), biome, p, dt)
  waters.update(stage.scene)

  // Audio.
  const G = world.heightGrid()
  let shore = 0
  for (let a = 0; a < 6; a++) {
    const x = p.x + Math.cos(a) * 90
    const z = p.z + Math.sin(a) * 90
    const i = Math.floor(((x - G.x0) / G.W) * G.tw)
    const j = Math.floor(((z - G.z0) / G.D) * G.th)
    if (i >= 0 && j >= 0 && i < G.tw && j < G.th && G.h[j * G.tw + i] < 0) shore += 1 / 6
  }
  sound.ambience({
    biome,
    height: p.y,
    shore: Math.min(1, shore * 1.4),
    ember: R?.biome === 'ember',
    sky: !!windwatch || vessel === 'sky',
    night: night > 0.5,
    combat: beasts.inCombat(),
  })

  // HUD.
  if (!busy || ui.talk) {
    const marks = []
    const bearing = (o) => Math.atan2(o.x - p.x, -(o.z - p.z))
    const q = game.tracked()
    const tg = q && game.target(q.id)
    if (tg) marks.push({ bearing: bearing(tg), kind: 'quest', icon: '◆' })
    if (game.s.waypoint) marks.push({ bearing: bearing(game.s.waypoint), kind: 'way', icon: '▼' })
    for (const v of poses)
      if (Math.hypot(v.x - p.x, v.z - p.z) < 1500 && Math.hypot(v.x - p.x, v.z - p.z) > 30)
        marks.push({ bearing: bearing(v), kind: 'ship', icon: v.route.kind === 'sea' ? '⚓' : '◇' })
    const post = loc.town && world.posts[loc.town.id]
    if (post && !game.s.onboard && !game.s.waypoint && distance(p, post) > 5)
      marks.push({ bearing: bearing(post), kind: 'post', icon: '✦' })
    const it = !busy && available()
    const travel = guide(game, game.s.waypoint || tg)
    const way = travel.point
    const cue = $('.way-leg')
    cue.hidden = !travel.heading || busy || !!skipping
    const coming = travel.riding?.at && travel.riding?.departsIn > 0
    const hint = game.s.onboard
      ? (coming ? 'Departs in ' + fmtTime(travel.riding.departsIn) : travel.heading) +
        '  ·  B ' +
        (rig.wide ? 'Deck' : 'Wide') +
        ' view'
      : travel.heading
    if (!cue.hidden && cue.textContent !== hint) cue.textContent = hint
    if (way && way !== game.s.waypoint && way !== tg)
      marks.push({ bearing: bearing(way), kind: 'way', icon: '➤' })
    const arrow = $('.aim')
    arrow.hidden = !way || !!it || busy || !!skipping
    if (!arrow.hidden) {
      const dir = bearing(way) + rig.yaw
      const a = Math.atan2(Math.sin(dir), Math.cos(dir))
      const rad = Math.min(1, Math.abs(a) / 0.53)
      const reach = Math.max(0, Math.min(43, 50 - 5300 / innerWidth))
      arrow.style.left = 50 + Math.sign(a) * rad * reach + '%'
      arrow.classList.toggle('guided', !!game.s.waypoint)
      arrow.innerHTML =
        '<span style="transform:rotate(' +
        a.toFixed(2) +
        'rad)">⟡</span>' +
        (Math.abs(a) > 1.9 ? (a < 0 ? '↶ ' : '↷ ') : '') +
        metres(distance(p, way))
    }
    if (!windwatch) kiteHint.hidden = !!cine || busy || !watchPier()
    ui.updateHud({ place, region, camYaw: rig.yaw, marks, prompt: it ? it.text : null })
    foeBar()
  }
  if (ui.tab === 'chart' && Math.floor(game.s.t) !== chart._lastT) {
    chart._lastT = Math.floor(game.s.t)
    chart.tick()
  }
  stage.render()
}

function foeBar() {
  const el = $('#hud .foe')
  let best = null
  let bd = 30
  for (const c of beasts.list()) {
    if (c.state !== 'chase' && c.state !== 'attack') continue
    const d = Math.hypot(c.x - game.p.x, c.z - game.p.z)
    if (d < bd) {
      bd = d
      best = c
    }
  }
  el.hidden = !best
  if (best) {
    el.querySelector('b').textContent = best.def.name
    const cue = el.querySelector('em')
    cue.textContent =
      best.open > 0
        ? 'F   ·   Counter'
        : best.wind > 0
          ? best.wind <= 0.19
            ? 'V   ·   Parry'
            : 'Incoming attack'
          : ''
    cue.dataset.ready = String(best.open > 0 || (best.wind > 0 && best.wind <= 0.19))
    el.querySelector('s').style.width = Math.max(0, (best.hp / best.def.hp) * 100) + '%'
  }
}

function handleEvent(e) {
  const W = world
  switch (e.type) {
    case 'stone-song':
      postLife.listen(e.id, e.notes)
      break
    case 'stone-note':
      postLife.strike(e.id, e.note)
      break
    case 'post':
      ui.feed(e.text, 'gold')
      sound.chime('done')
      saveGame(false)
      break
    case 'item':
      ui.feed(`+${e.n} ${W.items[e.item].name}`)
      sound.chime('item')
      break
    case 'coin':
      ui.feed(`+${e.n} coin`, 'gold')
      break
    case 'xp':
      if (e.n >= 40) ui.feed(`+${e.n} experience`)
      break
    case 'lp':
      ui.feed(`+${e.n} learning points`, 'gold')
      break
    case 'level':
      ui.feed(`Level ${e.level}. Ten learning points to spend with a trainer.`, 'gold')
      sound.chime('level')
      break
    case 'quest':
      ui.feed(`${e.kind === 'main' ? 'Chronicle' : 'New task'}: ${e.title}`, 'gold')
      sound.chime('quest')
      break
    case 'quest-step':
      ui.feed(`${e.title}: ${e.text}`)
      sound.chime('quest')
      break
    case 'quest-done':
      ui.feed(`Done: ${e.title}`, 'gold')
      sound.chime('done')
      saveGame(false)
      break
    case 'standing': {
      const f = W.factions[e.faction]
      if (f)
        ui.feed(
          `${f.name} ${e.n > 0 ? 'think better of you' : 'think less of you'} (${e.n > 0 ? '+' : ''}${e.n})`,
          e.n > 0 ? '' : 'bad',
        )
      break
    }
    case 'progress':
      ui.feed(`${W.quests[e.id].title}: ${e.n} of ${e.of}`)
      break
    case 'trained':
      ui.feed(`Trained: ${e.what}${e.value ? ' ' + e.value : ''}`, 'gold')
      break
    case 'healed':
      ui.feed(`+${e.n} health`)
      break
    case 'parry':
      steel.impact(e, game.p, 'parry')
      sound.block()
      rig.shake = 0.089
      ui.feed('Parry · Strike now', 'gold')
      break
    case 'hurt':
      recoil = 0.3
      if (e.blocked) sound.block()
      else {
        sound.hit(false)
        rig.shake = 0.25
      }
      break
    case 'down':
      ui.feed('You fall.', 'bad')
      break
    case 'message':
      ui.feed(e.text)
      break
    case 'board': {
      const r = W.routeById[e.route]
      ui.feed(`Aboard the ${r.ships[e.ship].name}: ${r.name}. Press T to rest until landfall.`)
      sound.bell(0.3)
      break
    }
    case 'disembark':
      rig.want = 6.5
      rig.boom = 6.5
      ui.feed(`Ashore at ${W.townById[e.at]?.name || 'the quay'}.`)
      break
    case 'finale':
      setTimeout(() => finale(e.ending), 600)
      break
  }
}

function updateFootsteps() {
  if (!ctl.moving || !ctl.grounded || !player.footstep) return
  {
    const s = world.surfaceAt(game.p.x, game.p.z)
    const t = world.terrain.sample(game.p.x, game.p.z)
    sound.step(
      game.s.onboard || s
        ? 'wood'
        : ctl.swimming
          ? 'water'
          : t.pave > 0.4 || t.road > 0.4
            ? 'stone'
            : t.biome === 4
              ? 'sand'
              : 'grass',
    )
  }
}

// Cull a passing extra only when it would sit between speaker and lens.
function obscuresFace(x, y, z) {
  const c = stage.camera.position
  const b = rig.dialogue ? (rig.dialogue.speaker === 'you' ? rig.dialogue.a : rig.dialogue.b) : game.p
  const dx = b.x - c.x,
    dz = b.z - c.z
  const along = ((x - c.x) * dx + (z - c.z) * dz) / (dx * dx + dz * dz || 1)
  if (along < -0.1 || along > (rig.dialogue ? 1.1 : 0.96)) return false
  const h = c.y + (b.y + 1.55 - c.y) * along
  if (y > h + 0.39 || y + 2.22 < h) return false
  return Math.hypot(c.x + dx * along - x, c.z + dz * along - z) < (rig.dialogue ? 0.85 : 0.5)
}

function updatePeople(dt, night) {
  const p = game.p
  // Named people: shown within 160 m; captains ride their vessels.
  for (const n of world.npcs) {
    if (n.captain) {
      const v = poses.find((q) => q.route.id === n.vessel && q.ship === n.ship)
      if (!v) continue
      const lz = v.route.kind === 'sea' ? -11.2 : -4.4
      n.x = v.x + Math.sin(v.yaw) * lz
      n.z = v.z + Math.cos(v.yaw) * lz
      n.y = heightOn(v, 0, lz)
      n.yaw = v.yaw
    }
    const d = Math.hypot(n.x - p.x, n.z - p.z)
    let view = npcViews.get(n.id)
    if (d < 160) {
      if (!view) {
        view = new Figure(n.look, { sword: n.look.outfit === 'soldier' || n.look.outfit === 'warden' })
        npcViews.set(n.id, view)
        stage.scene.add(view.root)
      }
      view.root.visible = ui.talk?.npc === n || !obscuresFace(n.x, n.y, n.z)
      view.root.position.set(n.x, n.y, n.z)
      const talking = ui.talk?.npc === n
      let yaw = n.yaw ?? 0
      if (d < 7 || talking) yaw = Math.atan2(p.x - n.x, p.z - n.z)
      view.root.rotation.y +=
        Math.atan2(Math.sin(yaw - view.root.rotation.y), Math.cos(yaw - view.root.rotation.y)) *
        Math.min(1, dt * 5)
      view.animate(dt, 0, {
        talk: talking && rig.dialogue?.speaker === 'npc' && !!rig.dialogue.face,
        speech: talking && rig.dialogue?.speaker === 'npc' ? rig.dialogue.face : null,
      })
    } else if (view) view.root.visible = false
  }
  if (rig.dialogue && ui.talk?.npc?.x != null) {
    const n = ui.talk.npc
    rig.dialogue.b = { x: n.x, y: n.y, z: n.z, yaw: n.yaw }
    rig.dialogue.a = { x: p.x, y: p.y, z: p.z }
  }
  // A shift can be sampled at any hour, including after rest and travel.
  // Unload skeletons between ports and retain the much smaller routes.
  const hour = game.hour()
  for (const q of rounds.values()) {
    const town = world.townById[q.town]
    let v = residentViews.get(q.id)
    const outside = Math.hypot(town.x - p.x, town.z - p.z) > town.R + 190
    const point = outside ? null : watchAt(q, hour, v || {})
    if (!point) {
      if (v) {
        stage.scene.remove(v.fig.root)
        residentViews.delete(q.id)
      }
      continue
    }
    const d = Math.hypot(point.x - p.x, point.z - p.z)
    if (!v && d > 155) continue
    if (!v) {
      v = {
        ...point,
        id: q.id,
        town: q.town,
        realm: q.realm,
        name: q.name,
        title: q.title,
        greeting: q.greeting,
        neighbour: true,
        night: q.night,
        fig: new Figure(q.look),
      }
      if (q.night) carry(v.fig, 'lamp')
      else if (['Tally clerk', 'Letter carrier', 'Runner'].includes(q.title)) carry(v.fig, 'letters')
      else if (q.title === 'Street cook') carry(v.fig, 'fruit')
      v.fig.root.rotation.y = v.yaw
      residentViews.set(q.id, v)
      stage.scene.add(v.fig.root)
    }
    const body = v.fig.root
    const speaking = ui.talk?.npc === v
    v.y = world.groundAt(v.x, v.z)
    body.visible = speaking || (d < 160 && !obscuresFace(v.x, v.y, v.z))
    body.position.set(v.x, v.y, v.z)
    const yaw = speaking || (!v.speed && d < 4) ? Math.atan2(p.x - v.x, p.z - v.z) : v.yaw
    const angle = yaw - body.rotation.y
    body.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 7)
    const stopped = v.lastHour === hour || speaking
    if (body.visible) {
      const speech = speaking && rig.dialogue?.speaker === 'npc' ? rig.dialogue.face : null
      v.fig.animate(dt, stopped ? 0 : v.speed, { talk: !!speech, speech })
    }
    v.lastHour = hour
  }
}

function updateBeasts(dt) {
  const seen = new Set()
  for (const c of beasts.list()) {
    seen.add(c.key)
    let v = beastViews.get(c.key)
    if (!v) {
      v = new Beast({ ...c.def, name: c.def.name })
      beastViews.set(c.key, v)
      stage.scene.add(v.root)
    }
    v.root.position.set(c.x, c.y, c.z)
    v.root.rotation.y = c.yaw
    v.animate(dt, c)
  }
  for (const [k, v] of beastViews)
    if (!seen.has(k)) {
      stage.scene.remove(v.root)
      v.dispose?.()
      beastViews.delete(k)
    }
}

function updateLights(night) {
  const p = game.p
  if (night < 0.15) {
    for (const L of lights) L.visible = false
    return
  }
  const want = stage.Q.lights
  const lamps = []
  for (const v of residentViews.values())
    if (v.night && v.fig.root.visible) lamps.push([v.x, v.y + 1.03, v.z, true])
  const near = towns.lampsAt
    .concat(lamps)
    .map((l) => [l, (l[0] - p.x) ** 2 + (l[2] - p.z) ** 2])
    .filter((x) => x[1] < 140 * 140)
    .sort((a, b) => a[1] - b[1])
    .slice(0, want)
  lights.forEach((L, i) => {
    const l = near[i]
    L.visible = !!l
    if (l) {
      L.position.set(l[0][0], l[0][1], l[0][2])
      L.intensity = night * (l[0][3] ? 2.4 : 9) * (0.92 + Math.sin(shared.time.value * 9 + i) * 0.08)
    }
  })
}

// Hooks for automated play tests: state reads and the same actions a player takes.
const review = new URLSearchParams(location.search).get('review') === '1'
if (review)
  window.__accord = {
    get stage() {
      return stage
    },
    get rig() {
      return rig
    },
    get vessels() {
      return vessels
    },
    get kite() {
      if (!windwatch) return null
      const { tick, x, y, index, hold, bank } = windwatch.f
      return { port: windwatch.port, tick, x, y, index, hold, bank, wide: windwatch.wide || rig.reduced }
    },
    get effects() {
      return { burst: towns.burst.mesh.visible, contacts: contacts.marks.filter((m) => m.strength).length }
    },
    get wildlife() {
      return [...beasts.list()].map(({ key, type, x, z, state, hp, wind }) => ({
        key,
        type,
        x,
        z,
        state,
        hp,
        wind,
      }))
    },
    ready: false,
    get neighbours() {
      return [...residentViews.values()].map(({ x, y, z, id, name, title, night, speed }) => ({
        x,
        y,
        z,
        id,
        name,
        title,
        night,
        speed,
      }))
    },
    get world() {
      return world
    },
    get game() {
      return game
    },
    teleport: (id) => teleport(id),
    interact: () => interact(),
    state: () => ({
      running,
      cine: !!cine,
      t: game?.s.t,
      hour: game?.hour(),
      x: game?.p.x,
      z: game?.p.z,
      onboard: game?.s.onboard,
      realm: game ? world.locate(game.p.x, game.p.z).realm?.id : null,
      town: game ? world.locate(game.p.x, game.p.z).town?.id : null,
      quests: game
        ? Object.fromEntries(Object.entries(game.s.quests).map(([k, v]) => [k, v.state + ':' + v.step]))
        : {},
      tiles: land?.group.children.length,
      calls: stage?.renderer.info.render.calls,
      triangles: stage?.renderer.info.render.triangles,
    }),
    skipCine: () => cine?.end(),
    // Skip the long walk between encounters for the production campaign test.
    // No rewards, inventory, time or dialogue are changed here.
    approach: (x, z, y, yaw) => {
      cine?.end()
      Object.assign(game.p, { x, z, y: world.groundAt(x, z, y), yaw: yaw + Math.PI })
      rig.yaw = yaw
      rig.pitch = 0.24
      rig.want = rig.dist = 5.6
      resetArea()
    },
    // Stand at a town anchor and set the camera, for screenshots.
    place: (townId, anchor = 'plaza', yaw = null, pitch = null, dist = null) => {
      cine?.end()
      const sp = world.spawnPoint(townId, anchor)
      game.s.seen['arrive:' + world.townById[townId].realm] = true
      Object.assign(game.p, { x: sp.x, y: sp.y, z: sp.z })
      game.s.onboard = null
      if (yaw != null) rig.yaw = yaw
      if (pitch != null) rig.pitch = pitch
      if (dist != null) rig.want = rig.dist = dist
      settleAround(game.p)
      return sp
    },
    setHour: (h) => {
      game.s.t += ((((h - game.hour()) % 24) + 24) % 24) * 60
    },
    openPanel: (tab) => ui.openPanel(tab),
    rest: (s) => skipFor(s),
    boardNext: (routeId) => {
      // Walk aboard the next moored vessel on a route at this town (for tests).
      const r = world.routeById[routeId]
      const t = world.locate(game.p.x, game.p.z).town
      skipUntil(() =>
        r.ships.some((s) => {
          const v = world.vessel(r.id, game.s.t, {}, s.k)
          return v.phase === 'docked' && v.at === t.id && v.departsIn > 20
        }),
      )
    },
    skipping: () => !!skipping,
    // Step onto whichever vessel of a route is moored here (tests and the chart's quick travel).
    boardNow: (routeId) => {
      const v = poses
        .filter((q) => q.route.id === routeId && q.phase === 'docked')
        .sort(
          (a, b) => Math.hypot(a.x - game.p.x, a.z - game.p.z) - Math.hypot(b.x - game.p.x, b.z - game.p.z),
        )[0]
      if (!v) return false
      Object.assign(game.p, { x: v.x, y: v.y, z: v.z })
      ctl.update(0.016, { x: 0, y: 0 }, rig.forward(), poses)
      return !!game.s.onboard
    },
    attack: () => {
      mouse.lmb = true
      setTimeout(() => (mouse.lmb = false), 80)
    },
    nearZone: (type) => {
      const z = world.zones.find((q) => q.type === type)
      const [x, zz] = z.spawns[0]
      game.s.onboard = null
      Object.assign(game.p, { x: x + 14, z: zz, y: world.groundAt(x + 14, zz) })
      game.s.seen['arrive:' + z.realm] = true
      settleAround(game.p)
      return z.id
    },
    // Client coordinates of a world point on the open chart.
    chartPoint: (x, z) => {
      const [px, py] = chart.toScreen(x, z)
      const r = chart.canvas.getBoundingClientRect()
      return { x: r.left + px / chart.dpr, y: r.top + py / chart.dpr }
    },
    look: (yaw, pitch, dist) => {
      rig.yaw = yaw
      rig.pitch = pitch
      rig.want = rig.dist = dist
    },
  }

boot().catch((e) => {
  status('Could not start: ' + e.message)
  console.error(e)
})
