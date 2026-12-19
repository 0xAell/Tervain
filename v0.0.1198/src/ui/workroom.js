import { HOUSES, GOODS } from '../data/houses.js'
import { LETTERS, TRADES, RECEIPTS, totalOf } from '../data/measures.js'
import { pin, distance, metres } from './postbook.js'
import { HouseView } from '../view/wayhouse.js'

const stations = {
  bed: { x: -2.55, z: 0.86, yaw: -Math.PI / 2, title: 'Guest bed' },
  bench: { x: 0, z: -0.93, yaw: Math.PI, title: 'Scales' },
  book: { x: 2.74, z: 0.44, yaw: Math.PI / 2, title: 'Ledger' },
  exit: { x: 0, z: 2.98, yaw: 0, title: 'Return outside' },
}
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const button = (key, label, extra = '') =>
  '<button data-room="' + key + '" ' + extra + '>' + label + '</button>'
const names = (g, id) => g.world.townById[id].name
const time = (g) =>
  [Math.floor(g.hour()), Math.floor(g.hour() * 60) % 60].map((x) => String(x).padStart(2, '0')).join(':')

// The room is a local cutaway. Only completed jobs, the clock, inventory
// and ledger survive crossing the threshold. A restored save is outdoors.
export class Workroom {
  constructor(id, ui, stage, mats, sound, leave, save) {
    this.id = id
    this.game = ui.game
    this.post = ui.game.post
    this.sound = sound
    this.leave = leave
    this.save = save
    this.mask = this.post.s.stamps[id] || 0
    this.mode = 'floor'
    this.player = { x: 0, z: 2.04, yaw: Math.PI, speed: 0 }
    this.keys = new Set()
    this.actor = new HouseView(stage, mats, this.post, id)
    const home = (this.home = HOUSES[id])
    this.town = names(this.game, id)
    const el = (this.el = document.querySelector('#workroom'))
    el.innerHTML =
      '<div class="room-banner"><div><small>' +
      this.town +
      '　 /　 ' +
      home.name +
      '</small><h2>' +
      TRADES[home.supply] +
      '</h2></div><b></b>' +
      button('leave', 'Leave <kbd>Esc</kbd>') +
      '</div>' +
      '<div class="room-map">' +
      ['bed', 'bench', 'book'].map((k) => button(k, stations[k].title, 'class="go-' + k + '"')).join('') +
      '</div>' +
      '<div class="room-foot"><span>WASD to move　·　E to use　·　Or click a station</span></div>' +
      '<article class="room-paper" hidden></article>'
    this.paper = el.querySelector('article')
    this.foot = el.querySelector('.room-foot span')
    this.map = el.querySelector('.room-map')
    this.banner = el.querySelector('.room-banner')
    el.onclick = (e) => {
      const btn = e.target.closest('button[data-room]')
      if (btn && !btn.disabled) this.act(btn.dataset.room)
    }
    ui.hud.hidden = true
    el.hidden = false
    this.clock()
    this.refresh()
  }

  clock() {
    this.banner.querySelector('b').textContent = 'Day ' + (this.post.day + 1) + '　 ·　 ' + time(this.game)
  }

  key(e, down) {
    const k = e.key.toLowerCase()
    if (k === 'tab' || e.metaKey || e.ctrlKey || e.altKey) return
    if (!down) {
      this.keys.delete(k)
      return
    }
    if ((k === 'enter' || k === ' ') && this.el.contains(document.activeElement)) return
    e.preventDefault()
    if (
      this.mode === 'floor' &&
      ['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)
    ) {
      this.walkTo = null
      this.keys.add(k)
      return
    }
    if (e.repeat) return
    if (k === 'h') this.el.classList.toggle('room-photo')
    else if (k === 'escape') this.act(this.mode === 'floor' ? 'leave' : 'floor')
    else if (k === 'e' || k === 'enter') {
      if (this.mode === 'floor' && this.near) this.arrive(this.near)
      else if (this.mode === 'bench' && this.paper.querySelector('[data-room=seal]:enabled')) this.act('seal')
    } else if (/^[1-5]$/.test(k)) {
      const option = this.paper.querySelector('[data-slot="' + k + '"]')
      if (this.mode !== 'floor' && option && !option.disabled) this.act(option.dataset.room)
    } else if (k === 'f5') this.save()
  }

  act(action) {
    this.sound.click()
    if (action === 'leave') {
      this.leave()
      return
    }
    if (action === 'floor') {
      this.note = ''
      this.mode = 'floor'
      this.locked = false
    } else if (Object.hasOwn(stations, action)) {
      this.el.classList.remove('room-photo')
      if (this.mode !== 'floor') this.mode = 'floor'
      this.note = ''
      this.keys.clear()
      this.walkTo = action
    } else if (action.startsWith('piece-') && this.mode === 'bench' && !this.post.s.stamps[this.id]) {
      const n = +action.slice(6)
      this.mask ^= 1 << n
      this.sound.note(n % 3)
      this.note = ''
    } else if (action === 'seal' && this.mode === 'bench') {
      const r = this.post.weigh(this.id, this.mask)
      this.note = r.ok ? r.text : r.why
      if (r.ok) {
        this.sound.chime()
        this.save()
      }
    } else if (action.startsWith('wake-') && this.mode === 'bed') {
      const r = this.post.lodge(this.id, action.slice(5))
      this.note = r.ok ? r.text : r.why
      if (r.ok) {
        this.clock()
        this.save()
      }
    } else if (action.startsWith('mark-') && this.mode === 'book') {
      const site = action.slice(5)
      pin(this.game, 'post:' + site)
      this.note = 'Marked ' + names(this.game, site) + ' on your compass.'
      this.save()
    }
    this.refresh()
  }

  arrive(id) {
    if (id === 'exit') return this.leave()
    this.mode = id
    this.walkTo = null
    this.note = ''
    this.keys.clear()
    this.player.yaw = stations[id].yaw
    this.sound.click()
    this.refresh()
  }

  refresh() {
    const on = this.mode === 'floor'
    this.map.hidden = this.foot.parentElement.hidden = !on
    this.paper.hidden = on
    this.el.dataset.view = this.mode
    if (on) {
      this.paper.innerHTML = ''
      return
    }
    const text =
      this.mode === 'bench' ? this.scaleText() : this.mode === 'bed' ? this.lodgeText() : this.ledgerText()
    this.paper.innerHTML =
      text +
      '<p role="status" class="room-note">' +
      (this.note || '') +
      '</p>' +
      button('floor', 'Back to the room <kbd>Esc</kbd>', 'class="room-back"')
  }

  scaleText() {
    const P = this.post,
      { weights, target } = P.measure(this.id)
    const sum = totalOf(weights, this.mask),
      good = this.home.supply
    const approved = P.s.stamps[this.id]
    const title = '<small>Common measure　 /　 ' + GOODS[good].name + '</small>'
    if (approved)
      return (
        title +
        '<h2>The mark holds</h2><p>You signed for this scale. Deliver goods from ' +
        this.town +
        ' to a household that needs them. You can sell a bundle or use it for their repair.</p>' +
        button('book', 'Find a buyer in the ledger')
      )
    return (
      title +
      '<h2>Balance the pans</h2><p>Match the sealed parcel with brass weights. Select a weight again to lift it off.</p>' +
      '<div class="room-reading"><b>' +
      target +
      ' oz</b><i>' +
      (target === sum ? '=' : target < sum ? '&lt;' : '&gt;') +
      '</i><b>' +
      sum +
      ' oz</b></div>' +
      '<div class="room-pieces">' +
      weights
        .map((w, i) =>
          button(
            'piece-' + i,
            w + '<kbd>' + (i + 1) + '</kbd>',
            'data-slot="' +
              (i + 1) +
              '" aria-label="' +
              w +
              ' ounces" aria-pressed="' +
              !!(this.mask & (1 << i)) +
              '"',
          ),
        )
        .join('') +
      '</div>' +
      '<p class="room-rule">' +
      (sum === target
        ? 'Balanced. One free bundle and 25 XP.'
        : Math.abs(sum - target) +
          ' oz too ' +
          (sum < target ? 'light' : 'heavy') +
          '. Use the number keys or click.') +
      '</p>' +
      button('seal', 'Stamp the measure · 15 min <kbd>E</kbd>', sum !== target ? 'disabled' : '')
    )
  }

  lodgeText() {
    const wake = [
      ['hour', 'One hour'],
      ['dawn', 'Next dawn · 06:00'],
      ['dusk', 'Next dusk · 18:00'],
    ]
    return (
      '<small>Hospitality　 /　 ' +
      time(this.game) +
      '</small><h2>A bed for the night</h2><p>' +
      this.home.name +
      ' has left a key in the door. Rest for free and recover your health and stamina. Ships keep their own time.</p>' +
      wake
        .map(([id, n], i) =>
          button('wake-' + id, n + ' <kbd>' + (i + 1) + '</kbd>', 'data-slot="' + (i + 1) + '"'),
        )
        .join('')
    )
  }

  ledgerText() {
    const home = this.home,
      P = this.post,
      s = P.s,
      good = home.supply
    const customers = Object.values(this.game.world.posts)
      .filter((p) => HOUSES[p.town].demand === good)
      .sort((a, b) => distance(a, this.game.p) - distance(b, this.game.p))
    const line = s.proofs[good]
      ? RECEIPTS[good]
      : s.stamps[this.id]
        ? 'Deliver one bundle of ' +
          GOODS[good].name.toLowerCase() +
          ' from here for the trade’s first receipt. Earn 8 extra coin and a learning point.'
        : 'Sign the scales at the workbench to start a shipment.'
    return (
      '<small>Letter found at the desk</small><h2>' +
      home.title +
      '</h2><blockquote>' +
      LETTERS[this.id] +
      '</blockquote>' +
      '<p><b>' +
      P.serviceCount +
      ' / 6 trades signed</b>　' +
      line +
      '</p><small>Buyers of ' +
      GOODS[good].name.toLowerCase() +
      '</small>' +
      customers
        .slice(0, 3)
        .map((o, i) =>
          button(
            'mark-' + o.town,
            'Pin ' +
              names(this.game, o.town) +
              ' · ' +
              metres(distance(o, this.game.p)) +
              ' <kbd>' +
              (i + 1) +
              '</kbd>',
            'data-slot="' + (i + 1) + '"',
          ),
        )
        .join('')
    )
  }

  walk(dt) {
    const p = this.player,
      k = this.keys
    let x = Number(k.has('d') || k.has('arrowright')) - Number(k.has('a') || k.has('arrowleft'))
    let z = Number(k.has('s') || k.has('arrowdown')) - Number(k.has('w') || k.has('arrowup'))
    const dst = stations[this.walkTo]
    if (dst) {
      x = dst.x - p.x
      z = dst.z - p.z
      if (Math.hypot(x, z) < 0.095) {
        p.speed = 0
        this.arrive(this.walkTo)
        return
      }
    }
    const step = Math.min(3.43 * dt, Math.hypot(x, z)),
      d = Math.hypot(x, z) || 1
    const px = clamp(p.x + (x * step) / d, -2.65, 2.904)
    const pz = clamp(p.z + (z * step) / d, -1.046, 3.473)
    p.speed = dt > 0 ? Math.hypot(px - p.x, pz - p.z) / dt : 0
    if (p.speed > 0.1) {
      const r = Math.atan2(x, z) - p.yaw
      p.yaw += Math.atan2(Math.sin(r), Math.cos(r)) * Math.min(1, 17 * dt)
      this.cadence = (this.cadence || 0) + dt * p.speed
      if (this.cadence > 0.85) {
        this.cadence = 0
        this.sound.step('wood')
      }
    }
    p.x = px
    p.z = pz
    this.near = Object.keys(stations).find((i) => distance(p, stations[i]) < (i === 'exit' ? 0.68 : 1.26))
    const msg = this.near
      ? 'E　 ·　 ' + stations[this.near].title
      : 'WASD to move　·　E to use　·　Or click a station'
    if (this.foot.textContent !== msg) this.foot.textContent = msg
  }
  update(dt) {
    if (this.mode === 'floor') this.walk(dt)
    else this.player.speed = 0
    this.actor.draw(
      dt,
      this.player,
      this.mask,
      this.mode,
      this.game.hour(),
      this.paper.hidden ? 0 : this.paper.offsetWidth,
    )
    // Each button tracks an anchor on the room, even during camera motion.
    if (this.mode === 'floor') {
      for (const id of ['bed', 'bench', 'book']) {
        const spot = stations[id]
        const pos = this.actor.eye
          .set(spot.x * 1.34, id === 'bench' ? 2.68 : 1.4, spot.z * 1.93)
          .project(this.actor.camera)
        const node = this.map.querySelector('.go-' + id)
        node.style.left = 50 + pos.x * 50 + '%'
        node.style.top = clamp(50 - pos.y * 50, 19, 80) + '%'
        node.classList.toggle('near', id === this.near)
      }
    }
  }
  close() {
    this.el.hidden = true
    this.el.classList.remove('room-photo')
    this.el.onclick = null
    this.el.innerHTML = ''
    this.actor.dispose()
  }
}
