import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import '@fontsource-variable/nunito-sans'
import './styles.css'
import * as THREE from 'three'
import worldData from './data/world.json'
import chronicle from './data/chronicle.json'
import { World } from './sim/world.js'
import { Game, SAVE_KEY, readSave } from './sim/game.js'
import { Controller } from './sim/player.js'
import { Bestiary } from './sim/creatures.js'
import { vesselPose, fmtTime } from './sim/routes.js'
import { Stage } from './view/scene.js'
import { Land } from './view/land.js'
import { Waters } from './view/water.js'
import { Flora } from './view/flora.js'
import { Towns } from './view/towns.js'
import { Vessels } from './view/vessels.js'
import { Figure, Beast } from './view/figures.js'
import { Rig } from './view/camera.js'
import { shared } from './view/materials.js'
import { Chart } from './ui/chart.js'
import { UI } from './ui/ui.js'
import { Sound } from './audio.js'

const $ = (s) => document.querySelector(s)
const status = (t) => ($('#title .status').textContent = t)
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
const prefs = JSON.parse(localStorage.getItem('tervain.accord.prefs') || '{}')
const sound = new Sound()
if (prefs.volumes) for (const [k, v] of Object.entries(prefs.volumes)) sound.vol[k] = v

let world, game, stage, land, waters, flora, towns, vessels, rig, ctl, beasts, ui, chart
let player
const npcViews = new Map()
const residentViews = new Map()
const beastViews = new Map()
const keys = new Set()
const input = { x: 0, y: 0, sprint: false, jump: false, walk: false }
let mouse = { lmb: false, rmb: false }
let swing = 0
let struck = false
let running = false
let paused = false
let lastPlace = ''
let autosave = 0
let poses = []
let lights = []
let skipping = null
let stepPhase = 0
const tmpV = new THREE.Vector3()

async function boot() {
  status('Raising the six shores…')
  await nextFrame()
  world = new World(worldData, chronicle)
  status('Filling the sea…')
  await nextFrame()
  stage = new Stage($('#world'), prefs.quality || 'medium')
  waters = new Waters(world, stage.scene)
  land = new Land(world, stage.scene)
  status('Planting the woods…')
  await nextFrame()
  flora = new Flora(world, stage.scene, stage.Q)
  towns = new Towns(world, stage.scene)
  vessels = new Vessels(world, stage.scene)
  rig = new Rig(stage.camera, world)
  for (let i = 0; i < 12; i++) {
    const L = new THREE.PointLight(0xffb060, 0, 22, 1.6)
    L.visible = false
    stage.scene.add(L)
    lights.push(L)
  }
  // An aerial view of Wellcross behind the title.
  const wc = world.townById.wellcross
  stage.camera.position.set(wc.x + 520, 210, wc.z + 380)
  stage.camera.lookAt(wc.x, 20, wc.z)
  land.settle(stage.camera.position)
  towns.update(stage.camera.position, 0)
  stage.update(9, 'heartland', { x: wc.x, y: 0, z: wc.z }, 1)
  waters.update(stage.scene)
  stage.render()
  status('')
  const save = readSave(localStorage.getItem(SAVE_KEY) || '')
  $('#title .buttons').hidden = false
  $('#title [data-act=continue]').hidden = !save
  $('#title [data-act=new]').onclick = () => start(null)
  $('#title [data-act=continue]').onclick = () => start(save)
  titleLoop()
  window.__accord.ready = true
}

function titleLoop() {
  if (running) return
  const wc = world.townById.wellcross
  const t = performance.now() / 1000
  stage.camera.position.set(wc.x + Math.cos(t * 0.03) * 560, 200, wc.z + Math.sin(t * 0.03) * 560)
  stage.camera.lookAt(wc.x, 10, wc.z)
  shared.time.value = t
  land.update(stage.camera.position, 4)
  const p = []
  for (const r of world.routes) for (const s of r.ships) p.push(vesselPose(r, t * 3, {}, s.k))
  vessels.update(0.016, p, stage.camera.position)
  stage.update(8.5, 'heartland', { x: wc.x, y: 0, z: wc.z }, 0.016)
  waters.update(stage.scene)
  stage.render()
  requestAnimationFrame(titleLoop)
}

function start(save) {
  sound.start()
  game = new Game(world, save)
  if (!game.s.track) game.s.track = 'main_prologue'
  ctl = new Controller(world, game)
  beasts = new Bestiary(world, game)
  player = new Figure({ outfit: 'runner', hair: '#5a3a24', build: 'plain', seed: 3 }, { sword: true })
  stage.scene.add(player.root)
  ui = new UI(world, game, {
    click: () => sound.click(),
    endTalk: () => (rig.dialogue = null),
    speaker: (who) => {
      if (rig.dialogue) rig.dialogue.speaker = who
    },
    panel: (tab) => {
      if (tab === 'chart') chart.open()
      if (tab) document.exitPointerLock?.()
    },
    save: () => saveGame(true),
    load: () => location.reload(),
    restart: () => {
      if (confirm('Start a new chronicle? Your current save will be replaced.')) {
        localStorage.removeItem(SAVE_KEY)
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
      localStorage.setItem('tervain.accord.prefs', JSON.stringify(prefs))
    },
  })
  chart = new Chart($('#panel [data-view=chart]'), world, game, {
    teleport: (id) => {
      teleport(id)
      ui.closePanel()
    },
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
  if (!save) intro()
  else ui.feed('Chronicle restored.')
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

function resetArea() {
  ctl = new Controller(world, game)
  beasts.live.clear()
  beasts.awake.clear()
  for (const v of beastViews.values()) stage.scene.remove(v.root)
  beastViews.clear()
  settleAround(game.p)
}

// ----- cinematics -----
function cinematic(lines, keys, done) {
  const queue = [...lines]
  ui.letterbox(queue.shift() || '')
  const step = () => {
    if (!queue.length) return
    ui.letterbox(queue.shift())
  }
  const timer = setInterval(step, (keys[keys.length - 1].t * 1000) / Math.max(1, lines.length))
  cine = {
    next: step,
    end: () => {
      clearInterval(timer)
      rig.shot = null
      ui.letterbox(null)
      cine = null
      done?.()
    },
  }
  rig.playShot(keys, () => cine?.end())
}
let cine = null

function intro() {
  const wc = world.townById.wellcross
  const p = game.p
  const d = wc.dir
  const out = [wc.x + d[0] * 600, 120, wc.z + d[1] * 600]
  cinematic(
    chronicle.intro,
    [
      { t: 0, pos: out, look: [wc.x, 30, wc.z] },
      { t: 12, pos: [wc.x + d[0] * 260 + d[1] * 160, 60, wc.z + d[1] * 260 - d[0] * 160], look: [wc.x, 15, wc.z] },
      { t: 24, pos: [p.x + 6, p.y + 4, p.z + 8], look: [p.x, p.y + 1.5, p.z] },
    ],
    () => {
      game.s.seen.intro = true
      ui.banner('Realm I of VI', 'Rillmarch', 'The Heartland of the Wells')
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
  lines.push('The chronicle is complete. The six shores are yours to wander.')
  const st = world.places.moot_stone
  const y = st.y
  cinematic(lines, [
    { t: 0, pos: [st.x + 30, y + 12, st.z + 20], look: [st.x, y + 2, st.z] },
    { t: lines.length * 7, pos: [st.x - 60, y + 50, st.z - 80], look: [st.x, y, st.z] },
  ])
}

// ----- input -----
addEventListener('keydown', (e) => {
  if (!running) return
  if (game.p.hp <= 0) {
    e.preventDefault()
    return
  }
  const k = e.key
  if (cine) {
    if (k === ' ') cine.next()
    if (k === 'Escape') cine.end()
    e.preventDefault()
    return
  }
  if (ui.talk && ui.key(k)) {
    e.preventDefault()
    return
  }
  if (!ui.shop.hidden && k === 'Escape') {
    ui.shop.hidden = true
    return
  }
  const panelKey = { m: 'chart', j: 'journal', c: 'character', i: 'pack' }[k.toLowerCase()]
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
  if (k.toLowerCase() === 'e') interact()
  if (k.toLowerCase() === 't') restMenu()
  if (k === ' ') input.jump = true
  keys.add(k.toLowerCase())
  if (k === ' ') e.preventDefault()
})
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
addEventListener('blur', () => keys.clear())
const canvas = $('#world')
canvas.addEventListener('mousedown', (e) => {
  if (!running || game.p.hp <= 0 || ui.tab || ui.talk || cine) return
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.()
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
  if (document.pointerLockElement === canvas && running && !ui.talk && !cine) rig.look(e.movementX, e.movementY)
})
canvas.addEventListener('wheel', (e) => running && rig.zoom(e.deltaY), { passive: true })

// ----- interaction -----
function interactables() {
  const p = game.p
  const out = []
  const near = (o, r) => Math.hypot(o.x - p.x, o.z - p.z) < r && Math.abs((o.y ?? p.y) - p.y) < 3
  for (const n of world.npcs) if (n.x != null && near(n, 3.4)) out.push({ kind: 'npc', o: n, text: `Talk to ${n.name}` })
  for (const o of world.objects) if (near(o, o.kind === 'altar' || o.kind === 'sluice' ? 7 : o.kind === 'beacon' ? 12 : 3.4)) out.push({ kind: 'object', o, text: o.verb })
  for (const s of world.stations) if (near(s, 3)) out.push({ kind: 'station', o: s, text: s.kind === 'smithy' ? 'Work the anvil' : 'Brew at the table' })
  for (const l of world.loreStones) if (near(l, 3)) out.push({ kind: 'lore', o: l, text: 'Read the carved stone' })
  for (const n of world.nodes) if (Math.abs(n.x - p.x) < 3 && Math.abs(n.z - p.z) < 3 && near(n, 2.6) && game.canPick(n)) out.push({ kind: 'node', o: n, text: `Gather ${world.items[n.item].name}` })
  const town = world.locate(p.x, p.z).town
  if (town) for (const pr of world.plans[town.id].props) if (pr.kind === 'board' && near(pr, 3)) out.push({ kind: 'board', o: { ...pr, town }, text: 'Read the departure board' })
  out.sort((a, b) => Math.hypot(a.o.x - p.x, a.o.z - p.z) - Math.hypot(b.o.x - p.x, b.o.z - p.z))
  return out
}

function interact() {
  const it = interactables()[0]
  if (!it) return
  const p = game.p
  if (it.kind === 'npc') {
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
    else ui.feed(o.kind === 'lantern' ? 'The lantern is cold and dry.' : 'Nothing to be done here yet.')
  } else if (it.kind === 'station') {
    document.exitPointerLock?.()
    ui.openCraft(it.o)
  } else if (it.kind === 'lore') {
    const text = game.readLore(it.o.id)
    document.exitPointerLock?.()
    ui.objectScene({ name: 'A carved stone' }, { lines: [['narrator', text]] }, null)
  } else if (it.kind === 'node') {
    game.pick(it.o.id)
  } else if (it.kind === 'board') {
    const T = it.o.town
    const lines = world.routes
      .filter((r) => r.from === T.id || r.to === T.id)
      .map((r) => ['narrator', ui.departureLine(r, { town: T.id })])
    document.exitPointerLock?.()
    ui.objectScene({ name: `${T.name} departures` }, { lines: lines.length ? lines : [['narrator', 'No sailings from here.']] }, null)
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
    opts.push({ text: 'Rest until landfall', fn: () => skipUntil(() => { const v = world.vessel(r.id, game.s.t, {}, ob.ship); return v.phase === 'docked' && v.at !== from }, 'You wake to the lines being made fast.') })
  } else {
    const town = world.locate(game.p.x, game.p.z).town
    if (town) {
      for (const r of world.routes.filter((r) => (r.from === town.id || r.to === town.id) && !(r.requires && !game.s.flags[r.requires]))) {
        const other = world.townById[r.from === town.id ? r.to : r.from]
        opts.push({ text: `Wait for the next sailing to ${other.name}`, fn: () => skipUntil(() => r.ships.some((s) => { const v = world.vessel(r.id, game.s.t, {}, s.k); return v.phase === 'docked' && v.at === town.id && v.departsIn > 25 }), `The ${r.kind === 'sea' ? 'ship' : 'barge'} for ${other.name} is in.`) })
      }
    }
  }
  opts.push({ text: 'Rest for an hour', fn: () => skipFor(60) })
  opts.push({ text: 'Rest until morning', fn: () => skipFor((((7 - game.hour()) % 24) + 24) % 24 * 60 || 1440) })
  opts.push({ text: 'Rest until evening', fn: () => skipFor((((19 - game.hour()) % 24) + 24) % 24 * 60 || 1440) })
  opts.push({ text: 'Never mind', fn: () => ui.closeTalk() })
  document.exitPointerLock?.()
  ui.talk = { npc: { name: 'Rest', title: '' }, queue: [], after: null, waiting: false }
  ui.dlg.hidden = false
  ui.say('narrator', `It is ${String(Math.floor(game.hour())).padStart(2, '0')}:${String(Math.floor((game.hour() % 1) * 60)).padStart(2, '0')}. How long will you rest?`)
  ui.setTopics(opts.map((o) => ({ text: o.text, fn: () => { ui.closeTalk(); o.fn() } })))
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
  if (game.p.hp <= 0) return
  localStorage.setItem(SAVE_KEY, game.serialize())
  if (loud) ui.feed('Saved.', 'gold')
}

// ----- the frame -----
let last = 0
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  frame(dt)
  requestAnimationFrame(loop)
}

function frame(dt) {
  const p = game.p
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
      skipping = null
      $('#hud .fade').classList.remove('on')
      flora.update(p, true)
    }
  } else game.tick(dt, ctl.sprinting, mouse.rmb && !busy, beasts.inCombat())
  poses = ctl.vesselPoses(game.s.t)

  // Movement.
  input.x = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0)
  input.y = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0)
  input.sprint = keys.has('shift')
  input.walk = keys.has('control')
  ctl.locked = busy || p.hp <= 0 || swing > 0.55 || !!skipping
  const fwd = rig.forward()
  ctl.blocking = mouse.rmb && !busy && !game.s.onboard
  ctl.update(dt, ctl.locked ? { x: 0, y: 0 } : input, fwd, poses)
  input.jump = false
  if (game.s.onboard && !ctl.locked && ctl.moving === false) {
    /* standing on deck */
  }

  // Combat.
  if (mouse.lmb && swing <= 0 && !busy && p.sp >= 6 && !game.s.onboard && p.hp > 0) {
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
        sound.hit(h.crit)
        rig.shake = 0.15
        if (h.crit) ui.feed(`Clean strike: ${h.n}.`, 'gold')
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
      } else if (loc.town && lastPlace.split(':')[1] !== loc.town.id) ui.banner(R?.name || '', loc.town.name, '')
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
  rig.update(dt, p, { vessel })
  const cam = stage.camera.position
  land.update(cam, 5)
  flora.update(p)
  shared.player.value.set(p.x, p.y, p.z)
  const night = shared.night.value
  towns.update(cam, night)
  towns.updateNodes(p, game)
  vessels.update(dt, poses, cam)
  player.root.position.set(p.x, p.y, p.z)
  player.root.rotation.y = p.yaw
  if (game.s.onboard && ctl.vessel) {
    player.root.rotation.x = ctl.vessel.pitch
    player.root.rotation.z = ctl.vessel.roll
  } else player.root.rotation.set(0, p.yaw, 0)
  player.animate(dt, ctl.moving ? ctl.speed : 0, { swing: swing, guard: ctl.blocking, swim: ctl.swimming, talk: false })
  updateFootsteps(dt)
  updatePeople(dt, night)
  updateBeasts(dt)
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
  sound.ambience({ biome: R?.biome || 'sea', height: p.y, shore: Math.min(1, shore * 1.4), ember: R?.biome === 'ember', sky: vessel === 'sky', night: night > 0.5, combat: beasts.inCombat() })

  // HUD.
  if (!busy || ui.talk) {
    const marks = []
    const bearing = (o) => Math.atan2(o.x - p.x, -(o.z - p.z))
    const q = game.tracked()
    const tg = q && game.target(q.id)
    if (tg) marks.push({ bearing: bearing(tg), kind: 'quest', icon: '◆' })
    if (game.s.waypoint) marks.push({ bearing: bearing(game.s.waypoint), kind: 'way', icon: '▼' })
    for (const v of poses) if (Math.hypot(v.x - p.x, v.z - p.z) < 1500 && Math.hypot(v.x - p.x, v.z - p.z) > 30) marks.push({ bearing: bearing(v), kind: 'ship', icon: v.route.kind === 'sea' ? '⛵' : '◉' })
    const it = !busy && interactables()[0]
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
    el.querySelector('s').style.width = Math.max(0, (best.hp / best.def.hp) * 100) + '%'
  }
}

function handleEvent(e) {
  const W = world
  switch (e.type) {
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
      if (f) ui.feed(`${f.name} ${e.n > 0 ? 'think better of you' : 'think less of you'} (${e.n > 0 ? '+' : ''}${e.n})`, e.n > 0 ? '' : 'bad')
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
    case 'hurt':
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
      ui.feed(`Ashore at ${W.townById[e.at]?.name || 'the quay'}.`)
      break
    case 'finale':
      setTimeout(() => finale(e.ending), 600)
      break
  }
}

let stepClock = 0
function updateFootsteps(dt) {
  if (!ctl.moving || !ctl.grounded) return
  stepClock += dt * (ctl.speed / 1.5)
  if (stepClock > 1) {
    stepClock = 0
    const s = world.surfaceAt(game.p.x, game.p.z)
    const t = world.terrain.sample(game.p.x, game.p.z)
    sound.step(game.s.onboard || s ? 'wood' : ctl.swimming ? 'water' : t.pave > 0.4 || t.road > 0.4 ? 'stone' : t.biome === 4 ? 'sand' : 'grass')
  }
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
      n.y = v.y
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
      view.root.visible = true
      view.root.position.set(n.x, n.y, n.z)
      const talking = ui.talk?.npc === n
      let yaw = n.yaw ?? 0
      if (d < 7 || talking) yaw = Math.atan2(p.x - n.x, p.z - n.z)
      view.root.rotation.y += Math.atan2(Math.sin(yaw - view.root.rotation.y), Math.cos(yaw - view.root.rotation.y)) * Math.min(1, dt * 5)
      view.animate(dt, 0, { talk: talking && rig.dialogue?.speaker === 'npc' })
    } else if (view) view.root.visible = false
  }
  if (rig.dialogue && ui.talk?.npc?.x != null) {
    const n = ui.talk.npc
    rig.dialogue.b = { x: n.x, y: n.y, z: n.z }
    rig.dialogue.a = { x: p.x, y: p.y, z: p.z }
  }
  // Townsfolk walk their streets by day; a few keep the night.
  for (const r of world.residents) {
    const T = world.townById[r.town]
    const d = Math.hypot(T.x - p.x, T.z - p.z)
    let v = residentViews.get(r.id)
    const out = night > 0.6 ? r.night : true
    if (d < T.R + 180 && out) {
      const plan = world.plans[r.town]
      if (!v) {
        v = { fig: new Figure(r.look), at: plan.nodes[r.start], to: null, pause: Math.random() * 4 }
        v.x = v.at[0]
        v.z = v.at[1]
        residentViews.set(r.id, v)
        stage.scene.add(v.fig.root)
      }
      v.fig.root.visible = true
      let speed = 0
      if (v.pause > 0) v.pause -= dt
      else {
        if (!v.to) v.to = plan.nodes[Math.floor(Math.random() * plan.nodes.length)]
        const dx = v.to[0] - v.x
        const dz = v.to[1] - v.z
        const len = Math.hypot(dx, dz)
        if (len < 0.6) {
          v.to = null
          v.pause = 2 + Math.random() * 8
        } else {
          speed = 1.35
          const r2 = world.resolve(v.x + (dx / len) * speed * dt, v.z + (dz / len) * speed * dt, 0.35, {})
          v.x = r2.x
          v.z = r2.z
          v.fig.root.rotation.y = Math.atan2(dx, dz)
          // Give up on a target that walls keep us from.
          v.stuck = (v.stuck || 0) + (Math.hypot(r2.x - v.x, r2.z - v.z) < 0.001 ? dt : 0)
        }
      }
      v.fig.root.position.set(v.x, world.groundAt(v.x, v.z), v.z)
      if (Math.hypot(v.x - p.x, v.z - p.z) < 120) v.fig.animate(dt, speed)
    } else if (v) v.fig.root.visible = false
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
  const near = towns.lampsAt
    .map((l) => [l, (l[0] - p.x) ** 2 + (l[2] - p.z) ** 2])
    .filter((x) => x[1] < 140 * 140)
    .sort((a, b) => a[1] - b[1])
    .slice(0, want)
  lights.forEach((L, i) => {
    const l = near[i]
    L.visible = !!l
    if (l) {
      L.position.set(l[0][0], l[0][1], l[0][2])
      L.intensity = night * 9 * (0.92 + Math.sin(shared.time.value * 9 + i) * 0.08)
    }
  })
}

// Hooks for automated play tests: state reads and the same actions a player takes.
window.__accord = {
  ready: false,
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
    quests: game ? Object.fromEntries(Object.entries(game.s.quests).map(([k, v]) => [k, v.state + ':' + v.step])) : {},
    tiles: land?.group.children.length,
    calls: stage?.renderer.info.render.calls,
    triangles: stage?.renderer.info.render.triangles,
  }),
  skipCine: () => cine?.end(),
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
    skipUntil(() => r.ships.some((s) => { const v = world.vessel(r.id, game.s.t, {}, s.k); return v.phase === 'docked' && v.at === t.id && v.departsIn > 20 }))
  },
  skipping: () => !!skipping,
  // Step onto whichever vessel of a route is moored here (tests and the chart's quick travel).
  boardNow: (routeId) => {
    const v = poses.filter((q) => q.route.id === routeId && q.phase === 'docked').sort((a, b) => Math.hypot(a.x - game.p.x, a.z - game.p.z) - Math.hypot(b.x - game.p.x, b.z - game.p.z))[0]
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
