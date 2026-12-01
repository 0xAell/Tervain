// Tervain 0.2 changes: fork version, isolated storage, and arrival copy.
// Game shell: input, fixed-step loop, save slots, QA flags, menus.
// QA flags: ?seed=N ?save=slot ?fresh=1 ?bot=1 ?class=reaver|vessel ?fixture=p1|p2|boss|bossrush|bossp2|inventory|victory|death|z2 ?mute=1 ?nofps=1 ?touch=1
import {
  createSim, step, respawn, makeSave, equipItem, canEquipCheckpointWeapon, equipCheckpointWeapon, grantPocketReward, grantBossReward, canRingBell, shrineAt, NULL_INPUT,
  type Sim, type Input, type SaveData,
} from './sim/sim'
import { SIM_DT, CLASSES, fixtureAnchor } from './sim/content'
import { botInput } from './sim/bot'
import { ValeRenderer } from './render/valeRenderer'
import { ValeJourney } from './valeJourney'
import { Sound } from '../../src/isometric/audio'
import { gameFile } from '../../src/isometric/files'
import type { PropPhysics } from '../../src/isometric/propPhysics'
import { Hud } from './render/hud'
import { Sfx } from './render/audio'

const VERSION = `v${import.meta.env.VITE_GAME_VERSION}`
const Q = new URLSearchParams(location.search)
const SEED = Number(Q.get('seed') ?? 20260727)
const SLOT = Q.get('save') ?? 'main'
const BOT = Q.get('bot') === '1'
const FIXTURE = Q.get('fixture')
const FORCED_CLASS = Q.get('class') as 'reaver' | 'vessel' | null
const SAVE_KEY = `tervain:0.2:save:${SLOT}`
const OPT_KEY = 'tervain:0.2:options'

if (Q.get('fresh') === '1') localStorage.removeItem(SAVE_KEY)

type JourneySave = SaveData & { vale?: unknown; returnToCheckpoint?: boolean }
type Mode = 'title' | 'play' | 'dead' | 'victory' | 'pause' | 'inventory' | 'world' | 'map'

document.documentElement.style.setProperty('--title-art', 'url("' + gameFile('vale/title.png') + '")')
const app = document.getElementById('app')!
const renderer = new ValeRenderer(app)
const hud = new Hud((x, y, z) => renderer.worldToScreen(x, y, z))
const sfx = new Sfx()
const sounds = new Sound(0.75)
let journey: ValeJourney
let Props: typeof PropPhysics
let soundClock = 0
let saveClock = 0
let pendingStart = 0

let sim: Sim | null = null
let mode: Mode = 'title'
let deaths = 0
let playT = 0

// options
const opt = ((): { muted: boolean } => {
  try { return JSON.parse(localStorage.getItem(OPT_KEY) ?? '{"muted":false}') } catch { return { muted: false } }
})()
if (Q.get('mute') === '1') opt.muted = true
sfx.muted = opt.muted
sounds.setVolume(opt.muted ? 0 : 0.75)
hud.fpsVisible = Q.get('fps') === '1' && Q.get('nofps') !== '1'

// ---------- input ----------
const keys = new Set<string>()
let mouseX = innerWidth / 2, mouseY = innerHeight / 2
let lmb = false
const pressed = { skill: false, parry: false, dodge: false, flask: false, interact: false }

// Mobile touch UI: active on coarse-pointer/touch devices, or forced via ?touch=1 for QA.
// Desktop browsing without either signal renders and behaves byte-identically to before.
const TOUCH_ACTIVE = Q.get('touch') === '1'
  || ('ontouchstart' in window)
  || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
if (TOUCH_ACTIVE) document.documentElement.classList.add('hm-touch')

let touchMoveX = 0, touchMoveZ = 0
let touchAimX = 0, touchAimZ = 0
let touchAimActive = false
let touchAttackHeld = false
let joyPointerId: number | null = null
let joyOriginX = 0, joyOriginY = 0
let aimPointerId: number | null = null

function resetHeldInput(): void {
  keys.clear()
  lmb = false
  pressed.skill = pressed.parry = pressed.dodge = pressed.flask = pressed.interact = false
  touchMoveX = 0; touchMoveZ = 0
  touchAimX = 0; touchAimZ = 0
  touchAimActive = false
  touchAttackHeld = false
  joyPointerId = null
  aimPointerId = null
  hideTouchVisuals()
}

function enterPause(): void {
  resetHeldInput()
  mode = 'pause'
  sfx.setMusicState('off')
  sounds.mixer.sleep()
  hud.showPause(opt.muted)
}

function resumePlay(): void {
  resetHeldInput()
  mode = 'play'
  acc = 0
  if (!opt.muted) sounds.unlock()
  hud.closePanel()
}

function pauseForFocusLoss(): void {
  resetHeldInput()
  if (!BOT && sim && mode === 'play') enterPause()
}

addEventListener('keydown', (e) => {
  if (e.repeat) return
  keys.add(e.code)
  unlockAudio()
  if (sim && mode === 'play' && ['KeyJ','KeyI','KeyL'].includes(e.code)) {
    e.preventDefault()
    if (e.code === 'KeyJ') showMap()
    else {
      if (e.code === 'KeyI') journey.openSatchel()
      else journey.openJournal()
      showWorldPanel()
    }
    return
  }
  if (mode === 'pause' && e.code === 'KeyJ' && sim) { showMap(); return }
  if (mode === 'world' && e.code === 'Escape') { dismissWorldPanel(); return }
  if (mode === 'map' && (e.code === 'KeyJ' || e.code === 'Escape')) { resumePlay(); return }
  if (e.code === 'KeyQ') pressed.skill = true
  if (e.code === 'KeyF') pressed.parry = true
  if (mode === 'play' && e.code === 'Space') { pressed.dodge = true; e.preventDefault() }
  if (e.code === 'Digit1' || e.code === 'KeyR') pressed.flask = true
  if (e.code === 'KeyE') pressed.interact = true
  if (e.code === 'KeyM') { toggleMute() }
  if (e.code === 'KeyV') hud.fpsVisible = !hud.fpsVisible
  if (e.code === 'Tab' && sim && mode === 'play') {
    e.preventDefault()
    resetHeldInput()
    mode = 'inventory'
    showRelics(sim)
  }
  if (e.code === 'Escape') {
    if (mode === 'play') enterPause()
    else if (mode === 'pause' || mode === 'inventory') resumePlay()
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY })
addEventListener('mousedown', (e) => { unlockAudio(); if (mode === 'play' && e.button === 0 && app.contains(e.target as Node)) lmb = true })
addEventListener('mouseup', (e) => { if (e.button === 0) lmb = false })
// Touch/pen pointerdown also unlocks audio — mousedown above already covers desktop, but a
// pure-touch first tap on a touch-only device may not synthesize a compatibility mousedown.
addEventListener('pointerdown', unlockAudio, { passive: true })
addEventListener('blur', pauseForFocusLoss)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseForFocusLoss()
})
addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('hm-mute-toggle', () => { toggleMute() })

function unlockAudio(): void {
  if (!opt.muted) {
    sfx.unlock()
    sounds.unlock()
    if (mode === 'title') sounds.titleMusic()
  }
}
function toggleMute(): void {
  opt.muted = !opt.muted
  sfx.setMuted(opt.muted)
  sounds.setVolume(opt.muted ? 0 : 0.75)
  if (!opt.muted) unlockAudio()
  try { localStorage.setItem(OPT_KEY, JSON.stringify(opt)) } catch { /* private browsing */ }
}

// camera-relative WASD: camera sits at +x+z looking to -x-z
const F = [-Math.SQRT1_2, -Math.SQRT1_2] as const // screen-up in world
const R = [Math.SQRT1_2, -Math.SQRT1_2] as const  // screen-right in world

// ---------- touch controls (mobile) ----------
// Left-half floating joystick -> move axes; right-side action buttons feed the same
// `pressed`/held flags as their keyboard equivalents. Everything here is inert (listeners
// never installed) unless TOUCH_ACTIVE, so desktop without ?touch=1 is unaffected.
const AIM_DEADZONE = 10
const AIM_RADIUS = 44
const JOY_RADIUS = 46

function clamp(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)) }

function hideTouchVisuals(): void {
  document.getElementById('tjoy-base')?.classList.remove('on')
  document.getElementById('tjoy-knob')?.classList.remove('on')
  document.querySelectorAll('.tbtn.pressed, .ttopbtn.pressed').forEach(el => el.classList.remove('pressed'))
}

function setupTouchControls(): void {
  const movezone = document.getElementById('touch-movezone')
  const joyBase = document.getElementById('tjoy-base')
  const joyKnob = document.getElementById('tjoy-knob')

  const positionJoy = (originX: number, originY: number, knobX: number, knobY: number): void => {
    if (joyBase) { joyBase.style.left = `${originX}px`; joyBase.style.top = `${originY}px` }
    if (joyKnob) { joyKnob.style.left = `${knobX}px`; joyKnob.style.top = `${knobY}px` }
  }

  if (movezone) {
    movezone.addEventListener('pointerdown', (e) => {
      if (joyPointerId !== null) return
      joyPointerId = e.pointerId
      joyOriginX = e.clientX; joyOriginY = e.clientY
      positionJoy(joyOriginX, joyOriginY, joyOriginX, joyOriginY)
      joyBase?.classList.add('on'); joyKnob?.classList.add('on')
      movezone.setPointerCapture(e.pointerId)
      e.preventDefault()
    })
    movezone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return
      const dx = clamp(e.clientX - joyOriginX, -JOY_RADIUS, JOY_RADIUS)
      const dy = clamp(e.clientY - joyOriginY, -JOY_RADIUS, JOY_RADIUS)
      positionJoy(joyOriginX, joyOriginY, joyOriginX + dx, joyOriginY + dy)
      const rightAmt = dx / JOY_RADIUS, upAmt = -dy / JOY_RADIUS
      touchMoveX = upAmt * F[0] + rightAmt * R[0]
      touchMoveZ = upAmt * F[1] + rightAmt * R[1]
      e.preventDefault()
    })
    const endJoy = (e: PointerEvent): void => {
      if (e.pointerId !== joyPointerId) return
      joyPointerId = null
      touchMoveX = 0; touchMoveZ = 0
      joyBase?.classList.remove('on'); joyKnob?.classList.remove('on')
    }
    movezone.addEventListener('pointerup', endJoy)
    movezone.addEventListener('pointercancel', endJoy)
  }

  // one-shot buttons: mirror a keyboard keydown pulse (consumed once by gatherInput)
  const bindPulse = (id: string, set: () => void): void => {
    const el = document.getElementById(id)
    if (!el) return
    el.addEventListener('pointerdown', (e) => {
      set()
      el.classList.add('pressed')
      el.setPointerCapture(e.pointerId)
      e.preventDefault()
    })
    const release = (): void => el.classList.remove('pressed')
    el.addEventListener('pointerup', release)
    el.addEventListener('pointercancel', release)
  }
  bindPulse('tbtn-skill', () => { pressed.skill = true })
  bindPulse('tbtn-parry', () => { pressed.parry = true })
  bindPulse('tbtn-dodge', () => { pressed.dodge = true })
  bindPulse('tbtn-flask', () => { pressed.flask = true })
  bindPulse('tbtn-interact', () => { pressed.interact = true })

  // attack: held (like LMB) + drag-off-center twin-stick aim, mapped through the same F/R
  // camera basis as movement. Released -> aimX/aimZ go to 0, and stepPlayer's own facing
  // fallback (aim==0 -> current face/move dir) takes over, matching the spec exactly.
  const attackBtn = document.getElementById('tbtn-attack')
  if (attackBtn) {
    attackBtn.addEventListener('pointerdown', (e) => {
      touchAttackHeld = true
      aimPointerId = e.pointerId
      attackBtn.classList.add('pressed')
      attackBtn.setPointerCapture(e.pointerId)
      e.preventDefault()
    })
    attackBtn.addEventListener('pointermove', (e) => {
      if (e.pointerId !== aimPointerId) return
      const rect = attackBtn.getBoundingClientRect()
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2
      const dx = e.clientX - cx, dy = e.clientY - cy
      if (Math.hypot(dx, dy) < AIM_DEADZONE) { touchAimActive = false; touchAimX = 0; touchAimZ = 0; return }
      const rightAmt = clamp(dx / AIM_RADIUS, -1, 1), upAmt = clamp(-dy / AIM_RADIUS, -1, 1)
      touchAimActive = true
      touchAimX = upAmt * F[0] + rightAmt * R[0]
      touchAimZ = upAmt * F[1] + rightAmt * R[1]
      e.preventDefault()
    })
    const endAttack = (e: PointerEvent): void => {
      if (e.pointerId !== aimPointerId) return
      aimPointerId = null
      touchAttackHeld = false
      touchAimActive = false
      touchAimX = 0; touchAimZ = 0
      attackBtn.classList.remove('pressed')
    }
    attackBtn.addEventListener('pointerup', endAttack)
    attackBtn.addEventListener('pointercancel', endAttack)
  }

  // top-corner nav: route through the existing keyboard mode-transition logic rather than
  // duplicating it here — dispatch the same synthetic keydown the keyboard path listens for.
  const dispatchKey = (code: string): void => {
    dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }))
  }
  document.getElementById('tbtn-pause')?.addEventListener('click', () => dispatchKey('Escape'))
  document.getElementById('tbtn-inventory')?.addEventListener('click', () => dispatchKey('Tab'))
}

if (TOUCH_ACTIVE) setupTouchControls()
document.getElementById('field-map')!.addEventListener('click', () => { if (mode === 'play') showMap() })

function gatherInput(s: Sim): Input {
  if (BOT) return botInput(s)
  let ix = 0, iz = 0
  if (keys.has('KeyW') || keys.has('ArrowUp')) { ix += F[0]; iz += F[1] }
  if (keys.has('KeyS') || keys.has('ArrowDown')) { ix -= F[0]; iz -= F[1] }
  if (keys.has('KeyD') || keys.has('ArrowRight')) { ix += R[0]; iz += R[1] }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) { ix -= R[0]; iz -= R[1] }
  if (TOUCH_ACTIVE) { ix += touchMoveX; iz += touchMoveZ }
  let aimX = 0, aimZ = 0
  if (TOUCH_ACTIVE) {
    if (touchAimActive) { aimX = touchAimX; aimZ = touchAimZ }
  } else {
    const g = renderer.groundPoint(mouseX, mouseY)
    aimX = g ? g.x - s.px : 0
    aimZ = g ? g.z - s.pz : 0
  }
  const inp: Input = {
    mx: ix, mz: iz,
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || (TOUCH_ACTIVE && Math.hypot(touchMoveX, touchMoveZ) >= 0.94),
    aimX, aimZ,
    attack: lmb || touchAttackHeld,
    skill: pressed.skill, parry: pressed.parry,
    dodge: pressed.dodge, flask: pressed.flask, interact: pressed.interact,
  }
  pressed.skill = pressed.parry = pressed.dodge = pressed.flask = pressed.interact = false
  return inp
}

// ---------- save ----------
function loadSave(): JourneySave | null {
  try {
    const data: JourneySave = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
    return data && [1,2,3].includes(data.v) && CLASSES.some(c => c.id === data.classId) ? data : null
  } catch { return null }
}
function storeSlot(save: JourneySave): void {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) }
  catch { hud.notice('Browser storage is unavailable. This journey can continue in this tab.') }
}
function writeSave(s: Sim): void {
  const threatened = s.bossState === 'active' || s.pockets.some(p => p.state === 'active')
  storeSlot({ ...makeSave(s), vale: journey.snapshot(), returnToCheckpoint: threatened || s.dead })
}
function saveCurrent(): void { if (sim) writeSave(sim) }
addEventListener('pagehide', saveCurrent)
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCurrent() })

function showMap(): void {
  if (!sim) return
  resetHeldInput()
  mode = 'map'
  hud.showMap(sim, canvas => renderer.drawMap(canvas))
}
function showRelics(s: Sim): void {
  hud.showInventory(s, !journey.indoors && canEquipCheckpointWeapon(s))
}
function showWorldPanel(): void {
  if (!journey.panel) return
  resetHeldInput()
  mode = 'world'
  hud.showWorld(journey.panel, (index) => {
    journey.choose(index)
    saveCurrent()
    if (journey.panel) showWorldPanel()
    else resumePlay()
  })
}
function dismissWorldPanel(): void {
  journey.dismiss()
  saveCurrent()
  resumePlay()
}
function handleExit(s: Sim): void {
  const exit = journey.takeExit()
  if (exit) { s.px = exit.x; s.pz = exit.z; writeSave(s) }
}
function startNewJourney(): void {
  const classId = 'reaver'
  // Save the new journey even when the player closes the page during its first load.
  if (!assetsLoaded && !loadError) storeSlot(makeSave(createSim(SEED, classId)))
  startWhenAssetsReady(() => { startGame(classId, null); saveCurrent() })
}
function startGame(classId: 'reaver' | 'vessel', save: JourneySave | null): void {
  resetHeldInput()
  journey?.valley.props?.dispose()
  sounds.reset()
  sounds.enabled = true
  journey = new ValeJourney(save?.vale)
  sim = createSim(SEED, classId, save)
  const restored = journey.restoredPosition
  if (save && !save.returnToCheckpoint && restored) { sim.px = restored.x; sim.pz = restored.z }
  if (!restored || save?.returnToCheckpoint || FIXTURE) journey.syncExterior({ x: sim.px, z: sim.pz }, Math.atan2(sim.faceX, sim.faceZ))
  journey.onChange = () => { saveClock = 8 }
  journey.reconcileEncounters(sim.bossState === 'dead', sim.pockets.some(p => p.id === 'cut' && p.state === 'cleared'))
  journey.onMessage = text => hud.notice(text)
  journey.onStory = ids => { if (!opt.muted) sounds.story(ids) }
  journey.valley.game.subscribe(events => { for (const event of events) sounds.event(event, journey.valley) })
  journey.onHeal = amount => { if (sim) sim.hp = Math.min(sim.maxHp, sim.hp + amount) }
  sounds.setCaption(text => hud.caption(text))
  journey.valley.onFieldSound = (cue, range, pan) => sounds.field(cue, range, pan)
  const physics = new Props(() => journey.valley.game.state)
  journey.valley.enableProps(physics)
  physics.onContact = (material, energy, at) => sounds.contact(material, energy, at, journey.valley.position)
  renderer.setValley(journey.valley)
  applyFixture(sim)
  if (FIXTURE) journey.syncExterior({ x: sim.px, z: sim.pz }, Math.atan2(sim.faceX, sim.faceZ))
  deaths = 0
  playT = 0
  acc = 0
  saveClock = 0
  soundClock = 0
  hud.closePanel()
  hud.setBotBadge(BOT)
  hud.setHudVisible(true)
  if (!FIXTURE) hud.banner(save ? 'BELLWETHER VALE' : 'GREY STRAND')
  mode = FIXTURE === 'inventory' ? 'inventory' : 'play'
  if (mode === 'inventory') showRelics(sim)
  if (FIXTURE === 'victory') { mode = 'victory'; hud.showVictory(sim, playT, deaths) }
  if (!save && !FIXTURE && !BOT && !opt.muted) sounds.tell(['hero.arrival'], 3)
}

function applyFixture(s: Sim): void {
  if (!FIXTURE) return
  const clearPocket = (id: string): void => {
    const pocket = s.pockets.find((candidate) => candidate.id === id)
    if (!pocket) return
    pocket.state = 'cleared'
    grantPocketReward(s, id)
  }
  const clearPockets = (): void => {
    clearPocket('p1'); clearPocket('p2')
    s.gateOpen = true
    s.bossState = 'dead'
    grantBossReward(s)
    clearPocket('p3')
  }
  // Boss fixtures must NOT pre-clear p3 — it lies beyond the boss in zone 2.
  const clearZone1 = (): void => {
    clearPocket('p1'); clearPocket('p2')
    s.gateOpen = true
  }
  const spot = fixtureAnchor(FIXTURE)
  s.px = spot.x; s.pz = spot.z
  if (FIXTURE === 'p2') clearPocket('p1')
  if (FIXTURE === 'inventory') clearPockets()
  if (FIXTURE === 'boss' || FIXTURE === 'bossrush' || FIXTURE === 'bossp2') {
    clearZone1()
    s.checkpoint = 'barrow-door'
    step(s, NULL_INPUT) // arena trigger spawns boss
    if (FIXTURE === 'bossp2') {
      const b = s.enemies.find(e => e.kind === 'barrow')!
      b.hp = b.maxHp * 0.42
    }
    if (FIXTURE === 'bossrush') {
      const b = s.enemies.find(e => e.kind === 'barrow')!
      b.state = 'windup'
      b.attack = 'rush'
      b.t = 0.08
      b.lockX = 0; b.lockZ = -1
      b.faceX = 0; b.faceZ = -1
    }
  }
  if (FIXTURE === 'victory') { clearPockets(); s.victory = true }
  if (FIXTURE === 'death') { s.hp = 0; s.dead = true }
  if (FIXTURE === 'z2') {
    // Zone 2 start: barrow slain, standing at the ossuary shrine.
    clearZone1()
    s.bossState = 'dead'
    grantBossReward(s)
    s.zone2Seen = true
    s.checkpoint = 'ossuary-gate'
  }
}

hud.onChoice = (c) => {
  switch (c.t) {
    case 'newgame': startNewJourney(); break
    case 'continue': {
      const save = loadSave()
      if (save) startWhenAssetsReady(() => startGame(save.classId, save))
      break
    }
    case 'respawn': if (sim) { returnToCheckpoint(sim); resumePlay() } break
    case 'resume': if (mode === 'world') dismissWorldPanel(); else resumePlay(); break
    case 'journal': journey.openJournal(); showWorldPanel(); break
    case 'satchel': journey.openSatchel(); showWorldPanel(); break
    case 'map': showMap(); break
    case 'weapon':
      if (sim && mode === 'inventory' && !journey.indoors && equipCheckpointWeapon(sim, c.classId)) {
        writeSave(sim)
        showRelics(sim)
      }
      break
    case 'equip':
      if (sim && equipItem(sim, c.itemId)) {
        writeSave(sim)
        showRelics(sim)
      }
      break
    case 'restartAtShrine': if (sim) { returnToCheckpoint(sim); resumePlay() } break
    case 'title': showTitle(); break
  }
}

function returnToCheckpoint(s: Sim): void {
  respawn(s)
  journey.syncExterior({ x: s.px, z: s.pz }, Math.atan2(s.faceX, s.faceZ))
  renderer.setValley(journey.valley)
  writeSave(s)
}
function showTitle(): void {
  pendingStart++
  saveCurrent()
  resetHeldInput()
  sounds.stop()
  hud.setHudVisible(false)
  sfx.setMusicState('off')
  mode = 'title'
  sim = null
  hud.showTitle(loadSave() !== null, VERSION)
}

// ---------- loop ----------
let last = performance.now()
let acc = 0
let fps = 60
let fpsSmooth = 60

function frame(now: number): void {
  requestAnimationFrame(frame)
  const dtReal = Math.min(0.25, (now - last) / 1000)
  last = now
  if (dtReal > 0) { fps = 1 / dtReal; fpsSmooth += (fps - fpsSmooth) * 0.06 }

  if (sim && mode === 'play') {
    acc += dtReal
    let guard = 0
    while (acc >= SIM_DT && guard < 6) {
      renderer.beforeTick(sim)
      const inp = gatherInput(sim)
      journey.setVitals(sim.hp, sim.maxHp)
      const combatInteraction = !journey.indoors && (shrineAt(sim) || canRingBell(sim))
      if (inp.interact && !combatInteraction && journey.interact()) {
        inp.interact = false
        handleExit(sim)
        writeSave(sim)
        if (journey.panel) { showWorldPanel(); break }
      }
      sim.doorAccess = journey.valley.game.state
      const events = journey.indoors ? [] : step(sim, inp)
      if (events.some(ev => ev.t === 'bossDown' || ev.t === 'pocketCleared')) {
        journey.reconcileEncounters(sim.bossState === 'dead', sim.pockets.some(p => p.id === 'cut' && p.state === 'cleared'))
      }
      journey.step(SIM_DT, { x: sim.px, z: sim.pz }, Math.atan2(sim.faceX, sim.faceZ), { x: inp.mx, z: inp.mz })
      handleExit(sim)
      playT += SIM_DT
      saveClock += SIM_DT
      if (saveClock > 8) { writeSave(sim); saveClock = 0 }
      sounds.movement(journey.valley)
      soundClock -= SIM_DT
      if (soundClock <= 0) {
        sounds.update(journey.valley, !journey.indoors && sim.enemies.some(e => e.state !== 'dead' && Math.hypot(e.x - sim!.px, e.z - sim!.pz) < 14))
        soundClock = 0.48
      }
      renderer.onEvents(events, sim)
      hud.onEvents(events, sim)
      if (events.some(ev => ev.t === 'shrine') && canEquipCheckpointWeapon(sim)) {
        hud.notice(TOUCH_ACTIVE ? 'Open Relics to change weapons here.' : 'Press Tab to change weapons here.')
      }
      sfx.onEvents(events)
      const gainedReward = events.some(ev => ev.t === 'itemGain')
      for (const ev of events) {
        if (ev.t === 'save' || ev.t === 'pocketCleared' || ev.t === 'gateOpen' || ev.t === 'victory' || ev.t === 'bossDown') writeSave(sim)
        if (ev.t === 'bossDown') {
          if (!gainedReward) hud.banner('THE BARROW KNIGHT FALLS')
        }
        if (ev.t === 'zone2') hud.banner('RILLFORD MILL LANE')
      }
      if (sim.dead) {
        deaths++
        if (BOT) { returnToCheckpoint(sim) } else { mode = 'dead'; hud.showDeath(sim.souls) }
        resetHeldInput()
        break
      }
      if (events.some(ev => ev.t === 'victory') && mode === 'play') {
        resetHeldInput()
        mode = 'victory'
        if (!opt.muted) sounds.field('village_bell')
        hud.showVictory(sim, playT, deaths)
        break
      }
      acc -= SIM_DT
      guard++
    }
    if (acc >= SIM_DT) acc = 0 // dropped ticks under heavy stall
  }
  if (sim) {
    renderer.setAimMarker(mode === 'play' && !BOT && !TOUCH_ACTIVE && !journey.indoors ? renderer.groundPoint(mouseX, mouseY) : null)
    renderer.sync(sim, dtReal, now, mode === 'play' ? Math.min(1, acc / SIM_DT) : 1)
    hud.sync(sim, fpsSmooth)
    hud.setInteraction(mode === 'play' ? interactionLabel(sim) : null)
  }
}
function interactionLabel(s: Sim): string | null {
  if (journey.indoors) return journey.prompt
  if (canRingBell(s)) return 'Ring the Rillford bell'
  const shrine = shrineAt(s)
  return shrine ? 'Rest at ' + shrine.label : journey.prompt
}

// ---------- boot ----------
// QA probe (playwright / console) — declared before assets resolve so shot.mjs can poll
// window.__hmReady without racing a TDZ error.
declare global { interface Window { __hm?: unknown; __hmR?: unknown; __hmA?: unknown; __hmReady?: boolean } }
window.__hmReady = false
window.__hmR = renderer
window.__hmA = sfx
;window.__hm = {
  version: VERSION,
  get sim() { return sim },
  get mode() { return mode },
  get journey() { return journey },
  get fps() { return fpsSmooth },
  bot: BOT,
}

let assetsLoaded = false
let loadError = false
const physicsReady = Promise.all([import('../../src/isometric/propPhysics'), import('../../src/physics/initialize')]).then(async ([physics, engine]) => {
  await engine.initializePhysics()
  Props = physics.PropPhysics
})
const assetsReady = Promise.all([renderer.preloadAssets(), physicsReady]).then(() => {
  assetsLoaded = true
  window.__hmReady = true
}).catch(error => {
  loadError = true
  console.error('Could not load Bellwether Vale', error)
  hud.notice('The Vale could not load. Reload this page to try again.')
})

function startWhenAssetsReady(go: () => void): void {
  const request = ++pendingStart
  if (assetsLoaded) { go(); return }
  if (loadError) { hud.notice('Reload this page to load the Vale.'); return }
  hud.loading()
  void assetsReady.then(() => { if (assetsLoaded && request === pendingStart) go() })
}

if (FIXTURE || BOT || FORCED_CLASS) {
  startWhenAssetsReady(() => startGame(FORCED_CLASS === 'vessel' ? 'vessel' : 'reaver', null))
} else showTitle()
requestAnimationFrame(n => { last = n; requestAnimationFrame(frame) })
