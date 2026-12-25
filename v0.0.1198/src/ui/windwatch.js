import { flight, advance, poseAt } from '../sim/kite.js'
import { passages, markPassage } from '../sim/windwatch.js'
import { fmtTime } from '../sim/routes.js'
import { SignalKite } from '../view/signal-kite.js'

const layout = `
  <header>
    <div><small>Harbour signals</small><h2></h2></div>
    <nav aria-label="Flight controls">
      <button data-view><span>Wide view</span><kbd>B</kbd></button>
      <button data-restart>Retry<kbd>R</kbd></button>
      <button data-hide>Hide<kbd>H</kbd></button>
      <button data-back>Land<kbd>Esc</kbd></button>
    </nav>
  </header>
  <section class="fly">
    <div class="instrument" aria-label="Signal chart. Drag the white kite into the gold ring.">
      <div class="signal"></div><div class="needle"></div>
    </div>
    <div class="order">
      <small role="status"></small>
      <strong></strong>
      <progress value="0" max="36" aria-label="Hold position"></progress>
      <p>Steer with WASD, arrows or drag. Set three signals to read departures.</p>
      <button data-trim>Hold to guide<kbd>Space</kbd></button>
    </div>
  </section>
  <section class="passages" hidden>
    <small>Three signals set</small>
    <h3 tabindex="-1">Mark a landing on your compass</h3>
    <div></div>
  </section>
`
function place(marker, x, y) {
  marker.style.left = 50 * (x + 1) + '%'
  marker.style.top = 50 * (1 - y) + '%'
}
function hint(f, x, y) {
  if (f.hold) return 'Hold steady'
  const along = x - f.x,
    up = y - f.y
  const angles = [
    'Right',
    'Up and right',
    'Up',
    'Up and left',
    'Left',
    'Down and left',
    'Down',
    'Down and right',
  ]
  return Math.hypot(along, up) < 0.17
    ? 'Ease the line'
    : angles[(Math.round((Math.atan2(up, along) * 4) / Math.PI) + 8) % 8]
}

export class WindWatch {
  constructor(stage, game, pier, sound, leave, practice = null) {
    this.practice = practice
    this.game = game
    this.port = pier.owner
    this.camera = stage.camera
    this.kite = new SignalKite(stage, pier)
    this.sound = sound
    this.leave = leave
    this.keys = new Set()
    this.wide = false
    const el = (this.el = document.createElement('section'))
    el.id = 'windwatch'
    el.tabIndex = -1
    el.setAttribute('aria-label', 'Signal kite')
    el.innerHTML = layout
    document.body.append(el)
    this.find = (s) => el.querySelector(s)
    this.find('h2').textContent = game.world.townById[this.port].name
    this.find('[data-back]').onclick = () => leave()
    this.find('[data-restart]').onclick = () => this.reset()
    this.find('[data-hide]').onclick = () => this.hide()
    this.find('[data-view]').onclick = () => this.view()
    this.dial = this.find('.instrument')
    this.target = this.find('.signal')
    this.marker = this.find('.needle')
    this.order = this.find('.order strong')
    this.indicator = this.find('progress')
    const trim = (this.trim = this.find('[data-trim]'))
    const drag = (e) => {
      const box = this.dial.getBoundingClientRect()
      this.aim = [(2 * (e.clientX - box.left)) / box.width - 1, 1 - (2 * (e.clientY - box.top)) / box.height]
    }
    for (const target of [this.dial, trim]) {
      target.onpointerdown = (e) => {
        if (this.pointer != null || e.button !== 0) return
        e.preventDefault()
        this.pointer = e.pointerId
        target.setPointerCapture(e.pointerId)
        if (target === trim) this.guide = true
        else drag(e)
      }
      target.onpointerup =
        target.onpointercancel =
        target.onlostpointercapture =
          (e) => {
            if (this.pointer === e.pointerId) this.release()
          }
    }
    this.dial.onpointermove = (e) => {
      if (e.pointerId === this.pointer && !this.guide) drag(e)
    }
    if (practice) {
      this.find('header small').textContent = 'Practice · ' + practice.number + ' / ' + practice.total
      this.find('.order p').textContent =
        'Steer with WASD, arrows or drag. Set three signals at each harbour.'
      this.find('[data-back]').firstChild.textContent = 'Menu'
    }
    this.reset()
  }
  release() {
    this.pointer = null
    this.aim = null
    this.guide = false
  }
  clear() {
    this.keys.clear()
    this.release()
  }
  reset() {
    this.clear()
    this.f = flight(this.port)
    this.rows = null
    this.find('.fly').hidden = false
    this.find('.passages').hidden = true
    this.kite.fixed = null
    for (const tail of this.kite.streams) tail.started = false
    this.signal()
    this.el.focus({ preventScroll: true })
  }
  hide() {
    this.el.classList.toggle('bare')
    this.el.focus({ preventScroll: true })
  }
  view() {
    if (!this.quiet) this.wide = !this.wide
  }
  key(e, down) {
    const k = e.key.toLowerCase()
    if (e.metaKey || e.ctrlKey || e.altKey) {
      if (!down) this.keys.delete(k)
      return
    }
    if (k === 'tab') return
    if (k === 'enter' && e.target !== this.trim) return
    e.preventDefault()
    if (!down) {
      this.keys.delete(k)
      return
    }
    if (e.repeat) return
    if (k === 'k' || k === 'escape') return this.leave()
    if (k === 'r') return this.reset()
    if (k === 'h') return this.hide()
    if (k === 'b') return this.view()
    if (this.rows && /^[1-9]$/.test(k)) return this.rows[Number(k) - 1]?.button.click()
    this.keys.add(k)
  }
  signal() {
    const f = this.f
    if (f.index === f.course.length) return this.read()
    place(this.target, ...f.course[f.index])
    this.find('[role=status]').textContent = 'Signal ' + (f.index + 1) + ' of ' + f.course.length
  }
  finishCourse() {
    const { number, total, next, advance } = this.practice
    const done = number === total
    this.clear()
    this.el.classList.remove('bare')
    this.find('.fly').hidden = true
    this.find('.passages').hidden = false
    this.find('h3').textContent = done
      ? 'All ' + total + ' harbours signalled'
      : this.find('h2').textContent + ' answered'
    const button = document.createElement('button')
    button.dataset.course = ''
    const key = document.createElement('kbd'),
      label = document.createElement('b'),
      note = document.createElement('span')
    key.textContent = '1'
    label.textContent = done ? 'Fly another circuit' : 'Fly at ' + next
    note.textContent = done ? 'Back to ' + next : 'Practice · No journey progress saved'
    button.append(key, label, note)
    button.onclick = advance
    this.find('.passages div').replaceChildren(button)
    this.rows = [{ button }]
    button.focus({ preventScroll: true })
  }
  read() {
    if (this.practice) return this.finishCourse()
    const list = this.find('.passages div')
    list.replaceChildren()
    this.rows = passages(this.game, this.port).map(({ landing, to }, index) => {
      const button = document.createElement('button')
      const key = document.createElement('kbd'),
        label = document.createElement('b'),
        time = document.createElement('span')
      key.textContent = String(index + 1)
      label.textContent = (landing.kind === 'sea' ? 'Quay' : 'Mast') + ' · ' + to
      button.append(key, label, time)
      button.onclick = () => {
        const name = markPassage(this.game, this.port, landing.id)
        if (name) this.leave(name)
      }
      list.append(button)
      return { button, time }
    })
    this.clear()
    this.find('.fly').hidden = true
    this.find('.passages').hidden = false
    this.find('h3').focus({ preventScroll: true })
    this.lastClock = -1
  }
  update(dt, quiet, night) {
    const view = this.find('[data-view]')
    if (this.quiet !== quiet || this.prevWide !== this.wide) {
      this.quiet = quiet
      this.prevWide = this.wide
      view.disabled = quiet
      view.firstElementChild.textContent = quiet ? 'Steady view' : this.wide ? 'Follow kite' : 'Wide view'
    }
    const f = this.f,
      before = f.index
    const down = (a, b) => Number(this.keys.has(a) || this.keys.has(b))
    let x = down('d', 'arrowright') - down('a', 'arrowleft')
    let y = down('w', 'arrowup') - down('s', 'arrowdown')
    if (this.aim) {
      x = (this.aim[0] - f.x) * 4 - 0.18 * f.vx
      y = (this.aim[1] - f.y) * 4 - 0.18 * f.vy
    }
    const assist = this.guide || this.keys.has(' ') || this.keys.has('enter')
    advance(f, dt, x, y, assist)
    this.kite.draw(f, poseAt(f), dt, this.camera, this.wide, quiet, night, innerWidth, innerHeight)
    if (f.index !== before) {
      this.sound.note(before)
      this.signal()
    }
    if (!this.rows) {
      place(this.marker, f.x, f.y)
      this.trim.classList.toggle('held', assist)
      this.indicator.value = f.hold
      const message = hint(f, ...f.course[f.index])
      if (this.order.textContent !== message) this.order.textContent = message
    } else if (!this.practice && Math.floor(this.game.s.t) !== this.lastClock) {
      this.lastClock = Math.floor(this.game.s.t)
      passages(this.game, this.port).forEach(({ ship, docked, locked, departure }, i) => {
        const { time, button } = this.rows[i]
        button.disabled = locked
        time.textContent = locked
          ? 'Closed · Present the six seals at Wellcross Keep'
          : ship + (docked ? ' · Docked · Leaves in ' : ' · Leaves in ') + fmtTime(departure)
      })
    }
  }
  close() {
    this.clear()
    this.camera.clearViewOffset()
    this.kite.close()
    this.el.remove()
  }
}
