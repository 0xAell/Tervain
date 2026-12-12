import './styles.css'
import { Voyage, readSave, saveKey } from './voyage.js'
import { View } from './view.js'
import { UI, $ } from './ui.js'
import { Sound } from './music.js'
import { dist, clamp, home } from './world.js'

let storageOK = true
function read(name) {
  try {
    return localStorage.getItem(name)
  } catch {
    storageOK = false
  }
}
function write(name, value) {
  try {
    localStorage.setItem(name, value)
  } catch {
    storageOK = false
  }
}
const saved = () => readSave(read(saveKey)) || readSave(read(saveKey + '.previous'))
const sound = new Sound(read(saveKey + '.audio') !== 'off')
const canvas = $('world')
let view
try {
  view = new View(canvas)
} catch (error) {
  $('ui').innerHTML =
    '<div id="veil"><section id="panel"><h2>The sea couldn’t load</h2><p>This voyage needs WebGL 2. Enable graphics acceleration or try another browser. Your save is safe.</p><button class="minor" onclick="location.reload()">Try again</button></section></div>'
  throw error
}
const keys = new Set(),
  touches = new Map()
let game = new Voyage(),
  ui = new UI(game, view, sound),
  stick = null
let time = 0,
  last = performance.now(),
  pinch = 0
ui.start(!!saved())

function handle(e) {
  switch (e.type) {
    case 'save': {
      const data = read(saveKey)
      if (data && readSave(data)) write(saveKey + '.previous', data)
      write(saveKey, JSON.stringify(game.s))
      if (!storageOK) ui.message('Saving is unavailable in this browser')
      break
    }
    case 'effect':
      view.effect(e, game)
      break
    case 'gain':
      view.hover = null
      ui.gain(e.key, e.n)
      break
    case 'message':
      ui.message(e.text)
      break
    case 'panel':
      ui.open(e.page)
      break
    case 'sound':
      sound.sfx(e.name, e.n)
      break
    case 'move':
      view.hover = null
      break
    case 'built':
      view.effect({ name: 'spark', p: game.actor, at: game.s.at, r: 5 }, game)
      break
    case 'note': {
      const o = game.current.objects.find((o) => o.note === e.n)
      if (o) view.effect({ name: 'spark', p: o, at: game.s.at, r: 2.4 }, game)
    }
  }
}
function start(reset = false) {
  const prior = reset ? undefined : saved()
  game = ui.g = new Voyage(prior, handle)
  view.yaw = 0
  view.zoom = 1
  view.hover = null
  ui.begin()
  game.commit()
  if (!prior) {
    sound.sfx('bell')
    game.say(
      4,
      'If you find this, I’m still up at the Spire. My arms are getting tired. Please, take Mallow to Bellhaven. Iva knows how to make the sea let go.',
      [['Follow the sound.']],
      'A note in your pocket',
    )
  }
}
function clear() {
  keys.clear()
  touches.clear()
  stick = null
  pinch = 0
  $('joystick').hidden = true
}
function activate(a) {
  sound.start()
  const [id, raw] = a.split('-'),
    n = Number(raw)
  const g = game
  if (id === 'audio') {
    sound.toggle()
    ui.volume()
    write(saveKey + '.audio', sound.enabled ? 'on' : 'off')
    if (ui.page) ui.open(ui.page)
    if (sound.enabled) sound.sfx('note', 1)
    return
  }
  if (id === 'full') {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen?.().catch(() => ui.message('Full screen unavailable'))
    return
  }
  if (id === 'close') {
    ui.close()
    return
  }
  if (id === 'reset') {
    ui.open('reset')
    return
  }
  if (id === 'new' || id === 'start') {
    clear()
    start(id === 'new')
    return
  }
  if (ui.title) return
  if (id === 'reply') {
    g.select(n)
    return
  }
  if (g.dialog) return
  if (id === 'title') {
    clear()
    g.commit()
    ui.close()
    ui.title = true
    ui.start(!!saved())
    $('hud').hidden = true
    $('title').hidden = false
    game = ui.g = new Voyage()
    view.initialized = false
    return
  }
  if (['map', 'pause', 'help', 'build', 'crew', 'log'].includes(id) && raw === undefined) {
    if ((g.battle || g.event) && id !== 'pause' && id !== 'help') {
      ui.message('Finish this encounter first')
      return
    }
    clear()
    sound.sfx('click')
    if (ui.page === id) ui.close()
    else ui.open(id)
    return
  }
  if (id === 'build' && raw !== undefined) {
    if (g.build(n)) {
      ui.close()
      if (g.ship) g.walk()
    }
    return
  }
  if (id === 'chime' && g.goal().action === 'music') {
    const o = g.current.objects.find((o) => o.note === n)
    if (o) g.order(o, { obj: o })
    return
  }
  if (id === 'sail') {
    ui.close()
    if (g.s.at === n) g.follow()
    else g.sailTo(n)
    return
  }
  if (id === 'walk') {
    ui.close()
    if (!g.ship && !g.deck) g.board()
    if (g.ship) g.walk()
    const o = home.objects.find((o) => o.who === n)
    if (o) g.order(o, { obj: o })
    return
  }
  if (id === 'deck' && ui.page) {
    ui.close()
    if (!g.deck) {
      if (!g.ship) g.board()
      g.walk()
    }
    return
  }
  if (id === 'guide') {
    ui.close()
    if (g.battle) g.ring()
    else if (!g.fishing) g.follow()
    return
  }
  if (ui.page) return
  if (id === 'ring') g.ring()
  if (id === 'dash') g.burst()
  if (id === 'deck') g.walk()
  if (id === 'interact') g.interact()
}
$('ui').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]')
  if (b && !b.disabled) {
    b.blur()
    activate(b.dataset.act)
  }
  if (e.target === $('veil')) ui.close()
})
const bindings = {
  KeyM: 'map',
  KeyB: 'build',
  KeyI: 'build',
  KeyJ: 'log',
  KeyF: 'interact',
  KeyE: 'interact',
  KeyQ: 'ring',
  Space: 'dash',
  KeyC: 'deck',
  KeyR: 'guide',
}
addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return
  const c = e.code
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault()
  if (e.repeat) return
  if (c === 'Escape') {
    if (ui.page) ui.close()
    else if (!ui.title && !game.dialog) activate('pause')
    return
  }
  if (ui.title) {
    if (c === 'Enter' && !ui.page) activate('start')
    return
  }
  if (game.dialog) {
    if (c === 'Enter' || c === 'KeyF' || c === 'Space') activate('reply-0')
    else if (/^Digit[1-3]$/.test(c)) activate('reply-' + (Number(c.at(-1)) - 1))
    return
  }
  if (bindings[c]) activate(bindings[c])
  if (!ui.paused) keys.add(c)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', clear)
function save() {
  if (!ui.title) game.commit()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save()
    clear()
    if (!ui.paused) ui.open('pause')
    sound.ctx?.suspend().catch(() => {})
  } else if (sound.enabled) sound.ctx?.resume().catch(() => {})
})
addEventListener('pagehide', save)
addEventListener('resize', () => view.resize())
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener(
  'wheel',
  (e) => {
    if (ui.paused) return
    e.preventDefault()
    view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.0009), 0.68, 1.85)
  },
  { passive: false },
)
const gap = () => {
  const [a, b] = touches.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
canvas.addEventListener('pointerdown', (e) => {
  if (ui.paused) return
  canvas.setPointerCapture(e.pointerId)
  const a = {
    x: e.clientX,
    y: e.clientY,
    x0: e.clientX,
    y0: e.clientY,
    drag: e.button === 2,
    stick: e.pointerType === 'touch' && e.clientX < innerWidth * 0.52 && e.clientY > innerHeight * 0.36,
  }
  touches.set(e.pointerId, a)
  if (touches.size === 2) {
    pinch = gap()
    for (const p of touches.values()) p.drag = true
    stick = null
    $('joystick').hidden = true
  }
})
canvas.addEventListener('pointermove', (e) => {
  if (ui.paused) return
  const a = touches.get(e.pointerId),
    x = e.clientX,
    y = e.clientY
  if (!a) {
    if (e.pointerType === 'mouse') {
      ui.mouseX = x
      ui.mouseY = y
      view.hover = view.pointer(game, x, y).obj
      canvas.style.cursor = view.hover ? 'pointer' : 'grab'
    }
    return
  }
  view.hover = null
  const dx = x - a.x
  a.x = x
  a.y = y
  if (touches.size === 2) {
    const d = gap()
    if (pinch && d > 0) view.zoom = clamp((view.zoom * pinch) / d, 0.68, 1.85)
    pinch = d
    return
  }
  if (Math.hypot(x - a.x0, y - a.y0) > 7) a.drag = true
  if (!a.drag) return
  if (a.stick) {
    const d = Math.max(40, Math.hypot(x - a.x0, y - a.y0))
    stick = { x: (x - a.x0) / d, z: (y - a.y0) / d }
    const el = $('joystick')
    el.hidden = false
    el.style.left = a.x0 + 'px'
    el.style.top = a.y0 + 'px'
    el.firstElementChild.style.transform = 'translate(' + stick.x * 40 + 'px,' + stick.z * 40 + 'px)'
  } else view.yaw -= dx * 0.006
})
function release(e) {
  const a = touches.get(e.pointerId)
  touches.delete(e.pointerId)
  if (a?.stick) {
    stick = null
    $('joystick').hidden = true
  }
  if (!a || a.drag || ui.paused || e.type !== 'pointerup') return
  const { obj, p } = view.pointer(game, e.clientX, e.clientY)
  if (obj && game.ship && !game.event) game.sailTo(obj.id)
  else if (obj && dist(game.actor, obj) < game.reach) game.interact(obj)
  else if (p) game.order(obj ?? p, obj ? { obj } : null)
}
canvas.addEventListener('pointerup', release)
canvas.addEventListener('pointercancel', release)
canvas.addEventListener('pointerleave', () => (view.hover = null))
const pressed = (a, b) => Number(keys.has(a) || keys.has(b))
function frame(now) {
  const dt = Math.min(0.125, (now - last) / 1000)
  last = now
  time += dt
  if (!ui.paused) {
    view.yaw += dt * (pressed('KeyZ') - pressed('KeyX')) * 1.8
    const dx = stick?.x ?? pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft')
    const dz = stick?.z ?? pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp')
    const a = view.rot - (game.deck ? game.s.boat.yaw : 0)
    const x = Math.cos(a) * dx + Math.sin(a) * dz,
      z = -Math.sin(a) * dx + Math.cos(a) * dz
    if (dx || dz) view.hover = null
    const count = Math.ceil(dt * 90)
    for (let j = 0; j < count; j++) game.tick(dt / count, x, z)
  }
  sound.tick(game, ui.title, !!ui.page)
  view.draw(game, time, dt, ui.title)
  ui.update(time)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
