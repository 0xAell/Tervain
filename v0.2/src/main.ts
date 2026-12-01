// Tervain 0.2 changes: fork version, isolated storage, and arrival copy.
// Game shell: input, fixed-step loop, save slots, QA flags, menus.
// QA flags: ?seed=N ?save=slot ?fresh=1 ?bot=1 ?class=reaver|vessel ?fixture=p1|p2|boss|bossrush|bossp2|inventory|victory|death|z2 ?mute=1 ?nofps=1 ?touch=1
import {
  createSim, step, respawn, makeSave, equipItem, grantPocketReward, grantBossReward, NULL_INPUT,
  type Sim, type Input, type SaveData,
} from './sim/sim'
import { SIM_DT, ZONE, CLASSES } from './sim/content'
import { botInput } from './sim/bot'
import { Renderer } from './render/renderer'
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

type Mode = 'title' | 'class' | 'play' | 'dead' | 'victory' | 'pause' | 'inventory'

const app = document.getElementById('app')!
const renderer = new Renderer(app)
const hud = new Hud((x, y, z) => renderer.worldToScreen(x, y, z))
const sfx = new Sfx()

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
if (Q.get('nofps') === '1') hud.fpsVisible = false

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
  hud.showPause(opt.muted)
}

function resumePlay(): void {
  resetHeldInput()
  mode = 'play'
  hud.closePanel()
}

function pauseForFocusLoss(): void {
  resetHeldInput()
  if (!BOT && sim && mode === 'play') enterPause()
}

addEventListener('keydown', (e) => {
  if (e.repeat) return
  keys.add(e.code)
  sfx.unlock()
  if (e.code === 'KeyQ') pressed.skill = true
  if (e.code === 'KeyF') pressed.parry = true
  if (e.code === 'Space') { pressed.dodge = true; e.preventDefault() }
  if (e.code === 'Digit1' || e.code === 'KeyR') pressed.flask = true
  if (e.code === 'KeyE') pressed.interact = true
  if (e.code === 'KeyM') { opt.muted = !opt.muted; sfx.setMuted(opt.muted); persistOpt() }
  if (e.code === 'KeyV') hud.fpsVisible = !hud.fpsVisible
  if (e.code === 'Tab' && sim && mode === 'play') {
    e.preventDefault()
    resetHeldInput()
    mode = 'inventory'
    hud.showInventory(sim)
  }
  if (e.code === 'Escape') {
    if (mode === 'play') enterPause()
    else if (mode === 'pause' || mode === 'inventory') resumePlay()
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY })
addEventListener('mousedown', (e) => { sfx.unlock(); if (e.button === 0) lmb = true })
addEventListener('mouseup', (e) => { if (e.button === 0) lmb = false })
// Touch/pen pointerdown also unlocks audio — mousedown above already covers desktop, but a
// pure-touch first tap on a touch-only device may not synthesize a compatibility mousedown.
addEventListener('pointerdown', () => sfx.unlock(), { passive: true })
addEventListener('blur', pauseForFocusLoss)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseForFocusLoss()
})
addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('hm-mute-toggle', () => { opt.muted = !opt.muted; sfx.setMuted(opt.muted); persistOpt() })

function persistOpt(): void { localStorage.setItem(OPT_KEY, JSON.stringify(opt)) }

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
    aimX, aimZ,
    attack: lmb || touchAttackHeld,
    skill: pressed.skill, parry: pressed.parry,
    dodge: pressed.dodge, flask: pressed.flask, interact: pressed.interact,
  }
  pressed.skill = pressed.parry = pressed.dodge = pressed.flask = pressed.interact = false
  return inp
}

// ---------- save ----------
function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as SaveData
    return s.v === 1 || s.v === 2 || s.v === 3 ? s : null
  } catch { return null }
}
function writeSave(s: Sim): void { localStorage.setItem(SAVE_KEY, JSON.stringify(makeSave(s))) }

// ---------- flow ----------
function startNewJourney(classId: 'reaver' | 'vessel'): void {
  // Replace the previous slot as soon as the player commits to a class. Asset
  // loading can take seconds; closing the tab during that wait must not revive
  // the old journey on the next Continue.
  writeSave(createSim(SEED, classId))
  startWhenAssetsReady(() => startGame(classId, null))
}

function startGame(classId: 'reaver' | 'vessel', save: SaveData | null): void {
  sim = createSim(SEED, classId, save)
  const cls = CLASSES.find(c => c.id === classId)!
  renderer.setClass(classId, cls.tint)
  applyFixture(sim)
  deaths = 0
  playT = 0
  hud.closePanel()
  hud.setBotBadge(BOT)
  hud.banner(sim.pz > ZONE.zone2GateZ ? 'THE DROWNED OSSUARY' : ZONE.name.toUpperCase())
  if (FIXTURE === 'inventory') {
    mode = 'inventory'
    hud.showInventory(sim)
  } else {
    mode = 'play'
  }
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
  if (FIXTURE === 'p1') { s.px = 0; s.pz = 16 }
  if (FIXTURE === 'p2') { clearPocket('p1'); s.px = 0; s.pz = 34 }
  if (FIXTURE === 'inventory') clearPockets()
  if (FIXTURE === 'boss' || FIXTURE === 'bossrush' || FIXTURE === 'bossp2') {
    clearZone1()
    s.checkpoint = 'barrow-door'
    s.px = 0; s.pz = 58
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
    s.px = 0; s.pz = 91.5
  }
}

hud.onChoice = (c) => {
  switch (c.t) {
    case 'newgame': startNewJourney(c.classId); break
    case 'continue': {
      const save = loadSave()
      if (save) startWhenAssetsReady(() => startGame(save.classId, save))
      break
    }
    case 'respawn': if (sim) { respawn(sim); resumePlay() } break
    case 'resume': resumePlay(); break
    case 'equip':
      if (sim && equipItem(sim, c.itemId)) {
        writeSave(sim)
        hud.showInventory(sim)
      }
      break
    case 'restartAtShrine': if (sim) { sim.hp = 0; sim.dead = true; respawn(sim); resumePlay() } break
    case 'title': showTitle(); break
  }
}

function showTitle(): void {
  resetHeldInput()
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

  if (sim && (mode === 'play' || mode === 'dead' || mode === 'victory')) {
    if (mode === 'play') {
      acc += dtReal
      let guard = 0
      while (acc >= SIM_DT && guard < 6) {
        renderer.beforeTick(sim) // tick N-1 snapshot for render interpolation
        const inp = gatherInput(sim)
        const events = step(sim, inp)
        playT += SIM_DT
        renderer.onEvents(events)
        renderer.vfx.onEvents(events, sim)
        hud.onEvents(events, sim)
        sfx.onEvents(events)
        const gainedReward = events.some(ev => ev.t === 'itemGain')
        for (const ev of events) {
          if (ev.t === 'save' || ev.t === 'pocketCleared' || ev.t === 'gateOpen' || ev.t === 'victory' || ev.t === 'bossDown') writeSave(sim)
          if (ev.t === 'gateOpen') sfx.prewarmBossBed() // decode the boss bed before the arena, not during the fight
          if (ev.t === 'slam' || ev.t === 'bossSpawn') renderer.addShake(0.7)
          if (ev.t === 'rush') renderer.addShake(0.45)
          if (ev.t === 'parry') renderer.addShake(0.3)
          if (ev.t === 'bossDown') {
            renderer.addShake(0.9)
            if (!gainedReward) hud.banner('THE BARROW KNIGHT FALLS')
          }
          if (ev.t === 'zone2') hud.banner('THE DROWNED OSSUARY')
          if (ev.t === 'playerHit') renderer.addShake(0.35)
        }
        if (sim.dead) {
          deaths++
          if (BOT) { respawn(sim) } else { mode = 'dead'; hud.showDeath(sim.souls) }
          resetHeldInput()
          break
        }
        if (sim.victory && mode === 'play') {
          resetHeldInput()
          mode = 'victory'
          hud.showVictory(sim, playT, deaths)
          break
        }
        acc -= SIM_DT
        guard++
      }
      if (acc >= SIM_DT) acc = 0 // dropped ticks under heavy stall
    }
    {
      const barrow = sim.enemies.find(e => e.kind === 'barrow')
      const bossActive = !!barrow && barrow.state !== 'idle' && barrow.state !== 'dead'
      sfx.setMusicState(sim.dead ? 'off' : bossActive ? 'boss' : 'explore')
    }
    renderer.setAimMarker(mode === 'play' && !BOT ? renderer.groundPoint(mouseX, mouseY) : null)
    renderer.sync(sim, dtReal, now, mode === 'play' ? Math.min(1, acc / SIM_DT) : 1)
    hud.sync(sim, fpsSmooth)
  } else if (sim) {
    renderer.sync(sim, dtReal, now)
    hud.sync(sim, fpsSmooth)
  } else {
    // ambient title backdrop: slow camera drift over the mere
    const t = now / 1000
    const idle = createIdleSimOnce()
    renderer.sync(idle, dtReal, now)
    idle.px = Math.sin(t * 0.05) * 2
    idle.pz = 20 + Math.sin(t * 0.033) * 14
  }
}

let idleSim: Sim | null = null
function createIdleSimOnce(): Sim {
  if (!idleSim) {
    idleSim = createSim(1, 'reaver')
    renderer.setClass('reaver', 0x000000)
    // hide the "player" for the title backdrop by sinking it
    idleSim.px = 0; idleSim.pz = 26
  }
  return idleSim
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
  get fps() { return fpsSmooth },
  bot: BOT,
}

// Cold-load: the title screen must not wait for ~21MB of GLBs. Show it immediately,
// load assets in the background, and gate only the transition into play (avatars are
// instanced from the resolved cache at startGame time, so starting early would lock
// in capsule placeholders). QA paths (?fixture/?bot/?class) keep full-ready semantics
// so shots and probes never race the loader.
let assetsLoaded = false
const assetsReady = renderer.preloadAssets().finally(() => {
  assetsLoaded = true
  window.__hmReady = true
})

function startWhenAssetsReady(go: () => void): void {
  if (assetsLoaded) { go(); return }
  hud.banner('ENTERING RILLFORD FORD…')
  void assetsReady.finally(go)
}

if (FIXTURE || BOT || FORCED_CLASS) {
  void assetsReady.finally(() => {
    startGame(FORCED_CLASS ?? 'reaver', null)
  })
} else {
  showTitle()
}
requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame) })
