import { people, where, plans, islands, dist, TAU, notes, patterns, clamp } from './world.js'
import { species } from './encounters.js'
import { letters, endings } from './story.js'
import { icon, crest } from './icons.js'
import { mini, mapHTML, drawChart } from './chart.js'
import { price } from './voyage.js'
import { jobs } from './trade.js'

export const $ = (id) => document.getElementById(id)
const face = (n) =>
  '<span class="portrait ' +
  (n >= 6 ? 'town' : '') +
  '" style="background-position:' +
  (n % 3) * 50 +
  '% ' +
  (n % 6 >= 3 ? '100' : '0') +
  '%"></span>'
const key = (s) => '<kbd>' + s + '</kbd>'
const round = (id, ic, label) =>
  `<button class="round" data-act="${id}" aria-label="${label}" title="${label}">${icon(ic)}</button>`
const action = (act, label, ic = 'go') =>
  `<button class="primary" data-act="${act}">${label}${icon(ic)}</button>`
const button = (id, label) => `<button class="minor" data-act="${id}">${label}</button>`
const tabs = {
  map: ['map', 'Chart'],
  build: ['tool', 'Workshop'],
  crew: ['crew', 'Crew'],
  log: ['book', 'Journal'],
}
function stock(s) {
  return (
    '<div class="stock">' +
    Object.entries(s.bag)
      .map(([k, n]) => `<span class="${k}">${icon(k)}<b>${n}</b> ${where[k]}</span>`)
      .join('') +
    '</div>'
  )
}
function build(s) {
  return (
    stock(s) +
    (!s.joined[0] ? '<p>Bring Iva aboard at Bellhaven to open the workshop.</p>' : '') +
    '<div class="cards">' +
    plans
      .map((p, j) => {
        const ok = s.joined[0] && Object.entries(p.needs).every(([k, n]) => s.bag[k] >= n)
        return `<article><h3>${icon(p.icon)} ${p.name}</h3><p>${p.desc}</p><small>${s.built[j] ? 'On Mallow’s shell' : price(p)}</small>
    <button data-act="build-${j}" class="minor" ${!ok || s.built[j] ? 'disabled' : ''}>${s.built[j] ? icon('check') + ' Built' : ok ? 'Build ' + p.name.toLowerCase() : 'Gather materials'}</button></article>`
      })
      .join('') +
    '</div>'
  )
}
function crew(s) {
  const list = [5, 0, 1, 2, 3, 4]
  return (
    '<div class="cards crew">' +
    list
      .map((n) => {
        const p = people[n],
          on = n === 5 || s.joined[n]
        return `<article>${face(n)}<section><small>${p.job}</small><h3>${p.name}</h3><p>${p.bio}</p>${n !== 5 ? button(on ? 'walk-' + n : 'sail-' + n, on ? 'Visit aboard' : islands[n].name) : button('deck', 'Visit the shell')}</section></article>`
      })
      .join('') +
    '</div>'
  )
}
function journal(g) {
  const s = g.s,
    goal = g.goal()
  return `<div class="journal">
   <small>${s.ending ? 'After the last tide' : 'Your voyage'} · ${Math.floor(s.distance)} m sailed</small>
   <h3>${s.ending ? endings[s.ending][0] : goal.title}</h3>
   <p>${s.ending ? endings[s.ending][1] : 'Your sister Lark is holding back the sea at the Sunken Spire. Bring the four voices of Tervain to her before she loses her grip.'}</p>
   ${!s.ending ? button('guide', goal.body + ' →') : ''}
   <h3>Letters from Lark · ${s.letters.filter(Boolean).length} / 3</h3>
   <p>Three pieces of her handwriting might open another way at the Spire.</p>
   ${s.letters.map((yes, j) => `<p>${yes ? letters[j] : button('sail-' + (j + 5), islands[j + 5].name) + ' &nbsp; ' + ['Catch a bluefin.', 'Finish the race.', 'Answer the echo.'][j]}</p>`).join('')}
   <h3>Harbor deliveries · ${s.jobs.filter((j) => j === 2).length} / 4</h3>
   <p>Carry parcels between islanders to earn pearls. Four deliveries earn a festival pennant for Mallow.</p>
   ${jobs.map((job, j) => `<p>${s.jobs[j] === 2 ? icon('check') + ' ' + job.cargo : button('sail-' + (s.jobs[j] ? job.to : j), islands[s.jobs[j] ? job.to : j].name) + ' &nbsp; ' + (s.jobs[j] ? 'Take ' + job.cargo + ' to ' + people[6 + job.to].name : 'Meet ' + people[6 + j].name + ' for ' + job.cargo)}.</p>`).join('')}
   <h3>Field notes · ${s.book.filter(Boolean).length} / 8</h3>
   <p>Cast at a blue flag. Every third catch holds a pearl.</p>
   <div class="catches">${species.map((f, j) => '<small class="' + (s.book[j] ? '' : 'dim') + '">' + icon('fish') + (s.book[j] ? f : 'Unknown') + '</small>').join('')}</div>
   <p>${s.catchCount} caught · ${s.pets} pats for Pip${s.best ? ' · Best circuit ' + s.best.toFixed(1) + ' s' : ''}</p>
  </div>`
}
function controls() {
  return (
    '<div class="instructions">' +
    [
      ['WASD', 'Steer or walk. Tap a destination to travel.'],
      ['F', 'Interact, go ashore or reel in a fish.'],
      ['Q', 'Change the tide. In a fight, send out a pulse.'],
      ['Space', 'Surge at sea or dodge on land.'],
      ['C', 'Walk on Mallow or return to the helm.'],
      ['M / B', 'Open the chart or build on your shell.'],
      ['J', 'Read the journal and check your catch.'],
      ['Drag', 'Orbit the camera. Pinch or scroll to zoom.'],
    ]
      .map(([k, v]) => '<div>' + key(k) + '<span>' + v + '</span></div>')
      .join('') +
    '</div>'
  )
}
export class UI {
  constructor(game, view, sound) {
    this.g = game
    this.view = view
    this.sound = sound
    this.title = true
    this.page = ''
    this.lastMap = -1
    this.last = {}
    $('ui').innerHTML = `
    <div id="title">
      <div class="mast">${crest}<h1>Tervain</h1><div class="edition"><i></i>The Wandering Isle<i></i></div><div id="start"></div></div>
      <div class="utility"><span id="volume"></span>${round('full', 'full', 'Full screen')}</div>
      <footer class="title-footer"><span>TERVAIN &nbsp; 0.0.1189</span><nav aria-label="Prototype editions"><a href="../">0.0.1146</a> · <a href="../v0.0.1150/">0.0.1150</a> · <a href="../v0.0.1190/solo.html">0.0.1188 Rillbank</a> · <a href="../v0.0.1190/">0.0.1190</a> · <a href="../v0.0.1191/">0.0.1191</a> · <a href="credits.txt" target="_blank" rel="noopener">Credits</a></nav></footer>
    </div>
    <div id="hud" hidden>
      <div id="quest"><button data-act="guide" id="track"></button><div id="battle"></div><div id="tune"></div><div id="keys"></div></div>
      <div class="tools">
        <div>${round('pause', 'pause', 'Pause · Esc')}${round('log', 'book', 'Journal · J')}${round('build', 'tool', 'Workshop · B')}</div>
        <button id="compass" data-act="map" aria-label="Open chart" title="Chart · M"><canvas id="mini" width="220" height="220"></canvas></button>
      </div>
      <button id="guide" data-act="guide" aria-label="Go to objective" hidden></button>
      <div id="hint" hidden></div><div id="gains"></div><div id="toast" hidden></div>
      <div id="joystick" hidden><span></span></div>
      <div id="controls">
        <button id="move" data-act="help"></button>
        <button id="context" data-act="interact"></button>
        <div id="skills">
          <button id="deck" data-act="deck"></button>
          <button id="dash" data-act="dash"></button>
          <button id="tide" data-act="ring"></button>
        </div>
      </div>
    </div>
    <div id="talk" hidden></div>
    <div id="veil" hidden><section id="panel" role="dialog" aria-modal="true"></section></div>
    `
    this.volume()
    this.start(false)
  }
  html(id, str) {
    if (this.last[id] === str) return
    $(id).innerHTML = str
    this.last[id] = str
  }
  volume() {
    $('volume').innerHTML = round(
      'audio',
      this.sound.enabled ? 'sound' : 'mute',
      this.sound.enabled ? 'Mute sound' : 'Enable sound',
    )
  }
  start(saved) {
    $('start').innerHTML =
      action('start', saved ? 'Continue voyage' : 'Begin voyage', 'sail') +
      (saved ? button('reset', 'New voyage') : '')
  }
  begin() {
    this.title = false
    $('title').hidden = true
    $('hud').hidden = false
    this.view.hover = null
    this.lastMap = -1
    this.close()
  }
  get paused() {
    return !!(this.page || this.g.dialog || this.title)
  }
  close() {
    this.page = ''
    $('veil').hidden = true
    $('panel').innerHTML = ''
    this.view.hover = null
  }
  open(page) {
    const g = this.g,
      s = g.s
    if (g.dialog || (g.battle && tabs[page]) || (g.event && tabs[page])) return
    this.page = page
    this.view.hover = null
    $('veil').hidden = false
    const el = $('panel')
    const close = round('close', 'x', 'Close')
    el.className = tabs[page] ? 'wide' : 'small'
    if (page === 'pause' || page === 'help') {
      el.innerHTML = `<header><h2>${page === 'pause' ? 'At anchor' : 'How to play'}</h2>${close}</header>
        ${controls()}<div class="row">${action('close', 'Resume')}${round('audio', this.sound.enabled ? 'sound' : 'mute', 'Toggle sound')}${round('full', 'full', 'Full screen')}</div>${button('title', 'Save & return to title')}`
    } else if (page === 'reset') {
      el.innerHTML = `<header><h2>New voyage</h2>${close}</header><p>Starting over will replace this voyage on this device. Your older Tervain saves will stay where they are.</p>${action('new', 'Begin again')}${button('close', 'Keep my voyage')}`
    } else if (tabs[page]) {
      el.innerHTML = `<header><nav>${Object.entries(tabs)
        .map(
          ([id, [glyph, name]]) =>
            `<button class="${id === page ? 'chosen' : ''}" data-act="${id}">${icon(glyph)}${name}</button>`,
        )
        .join('')}</nav>${close}</header>
        <div class="scroll">${{ map: () => mapHTML(s), crew: () => crew(s), build: () => build(s), log: () => journal(g) }[page]()}</div>`
      if (page === 'map') drawChart($('chart'), s)
    }
  }
  message(text) {
    clearTimeout(this.clear)
    $('toast').textContent = text
    $('toast').hidden = false
    this.clear = setTimeout(() => ($('toast').hidden = true), 2450)
  }
  gain(k, n) {
    const el = document.createElement('span')
    el.className = k
    el.innerHTML = icon(k) + ' +' + n + ' ' + where[k]
    $('gains').append(el)
    setTimeout(() => el.remove(), 2030)
    if ($('gains').childElementCount > 4) $('gains').firstChild.remove()
  }
  showTalk(d) {
    $('talk').hidden = !d
    if (!d) return
    const p = people[d.who]
    $('talk').innerHTML =
      `<section class="dialog">${face(d.who)}<div><small>${p.job}</small><h2>${d.title || p.name}</h2><p>${d.text}</p>${this.g.s.ending && d.title === endings[this.g.s.ending][0] ? '<span class="credit">Tervain &nbsp; · &nbsp; The Wandering Isle<br>0xAell &nbsp; / &nbsp; <a href="./credits.txt" download>Credits</a></span>' : ''}
    <div class="answers">${d.options.map(([text], n) => `<button data-act="reply-${n}">${key(n + 1)}${text}${icon('go')}</button>`).join('')}</div></div></section>`
  }
  guide(q) {
    const g = this.g,
      v = this.view,
      el = $('guide')
    el.hidden = !q.p || !!(q.obj && !g.active(q.obj)) || this.page !== '' || g.battle || !!g.sequence
    if (el.hidden) return
    const d = dist(g.actor, q.p)
    const p = v.world(g, q.p, g.s.at, g.ship ? 6.8 : q.obj?.kind === 'npc' ? 2.87 : 2.23)
    let { x, y, behind } = v.project(p)
    const W = innerWidth,
      H = innerHeight
    if (behind) {
      x = W - x
      y = H - y
    }
    let a = Math.atan2(y - H / 2, x - W / 2)
    const edge = x < 34 || y < 115 || x > W - 34 || y > H - 124 || behind
    if (edge) {
      const r = Math.min(
        (W * 0.5 - 34) / Math.abs(Math.cos(a)),
        (H * 0.5 - Math.min(H * 0.29, 123)) / Math.abs(Math.sin(a)),
      )
      x = W / 2 + Math.cos(a) * r
      y = H / 2 + Math.sin(a) * r
    }
    if (W < 700 && x > W - 114) y = Math.max(181, y)
    el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)'
    const degrees = edge ? Math.round(((a - Math.PI / 2) * 180) / Math.PI) : 0
    el.style.setProperty('--angle', degrees + 'deg')
    this.html(
      'guide',
      '<span>' + icon('down') + '</span>' + (g.ship || edge ? '<b>' + Math.round(d) + ' m</b>' : ''),
    )
  }
  update(t) {
    if (this.title) return
    const g = this.g,
      { s } = g,
      v = this.view,
      d = g.dialog
    if (this.dialog !== d) {
      this.dialog = d
      this.showTalk(d)
      $('hud').hidden = !!d
      v.hover = null
    }
    if (this.page || d) return
    const q = g.goal(),
      b = g.battle,
      f = g.fishing,
      e = g.event
    this.guide(q)
    if (t - this.lastMap > 0.09) {
      mini($('mini'), g, v)
      this.lastMap = t
    }
    this.html(
      'track',
      `<span>${icon(b ? 'heart' : e ? 'wind' : s.ebb ? 'moon' : 'sun')}</span><section><small>${b ? 'Wave ' + Math.max(b.wave, 1) + ' of ' + (b.boss ? 3 : 2) : e ? e.left.toFixed(1) + ' s  ·  ' + e.idx + ' / 9' : s.ebb ? 'Low tide' : 'High tide'}</small><strong>${q.title}</strong><em>${q.body}</em></section>`,
    )
    this.html(
      'battle',
      b
        ? Array.from(
            { length: b.max },
            (_, j) => '<span class="' + (j < b.hp ? 'live' : 'dim') + '">' + icon('heart') + '</span>',
          ).join('')
        : '',
    )
    const pattern = patterns[s.at]
    this.html(
      'tune',
      pattern && s.listen[s.at] && !(s.at === 3 ? s.joined[3] : s.letters[2])
        ? pattern
            .map(
              (n, j) =>
                '<span class="tone n' +
                n +
                (j < (s.streak[s.at] || 0) ? ' played' : '') +
                (g.sequence?.idx === j + 1 ? ' play' : '') +
                '">' +
                (g.sequence && j >= g.sequence.idx ? '·' : notes[n]) +
                '</span>',
            )
            .join('')
        : '',
    )
    const playing = q.action === 'music'
    this.html(
      'keys',
      playing
        ? notes
            .map(
              (n, j) =>
                '<button class="tone n' +
                j +
                '" data-act="chime-' +
                j +
                '">' +
                icon(['sun', 'moon', 'star'][j]) +
                n +
                '</button>',
            )
            .join('')
        : '',
    )
    const h = v.hover
    $('hint').hidden = !h
    if (h) {
      $('hint').textContent = g.ship ? h.name : g.label(h)
      $('hint').style.left = clamp(this.mouseX || 0, 95, innerWidth - 95) + 'px'
      $('hint').style.top = Math.max(18, (this.mouseY || 0) - 48) + 'px'
    }
    const near = g.nearby
    const prompt = f
      ? f.splash
        ? 'Reel in!'
        : 'Wait for the splash'
      : near
        ? g.label(near)
        : g.ship && g.port && !e
          ? 'Land at ' + g.port.name
          : ''
    $('context').hidden = !prompt
    this.html('context', key('F') + prompt)
    $('context').classList.toggle('bite', !!f?.splash)
    $('deck').hidden = !!(b || e)
    this.html('deck', icon('sail') + '<span>' + (g.ship ? 'Walk on shell' : 'Return') + '</span>' + key('C'))
    this.html(
      'tide',
      icon('bell') +
        '<span>' +
        (b ? (g.strike ? 'Pulse now!' : 'Pulse') : s.ebb ? 'Raise tide' : 'Lower tide') +
        '</span>' +
        key('Q'),
    )
    this.html('dash', icon('wind') + '<span>' + (g.ship ? 'Surge' : 'Dodge') + '</span>' + key('Space'))
    $('tide').classList.toggle('ready', g.strike)
    $('tide').disabled = b ? b.pulse > 0 : g.rest > 0
    $('dash').disabled = g.ready > 0
    this.html(
      'move',
      g.route.length
        ? icon('compass') + '<span>Traveling · steer to cancel</span>'
        : key('WASD') + '<span>Move</span><i></i><span>Drag to orbit</span>',
    )
  }
}
