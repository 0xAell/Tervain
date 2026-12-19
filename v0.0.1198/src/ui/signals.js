import { advice, trace, sendLight, returnWithWatch, lineState } from '../sim/signals.js'
import { pin, distance, metres, esc } from './postbook.js'

function reading(ui, lamp, back) {
  const g = ui.game,
    w = g.world.watchByRealm[lamp.realm],
    { count, next, paid } = lineState(g, w)
  const current = next || g.world.posts[w.home]
  const name = next ? next.name : g.world.townById[w.home].name + ' post'
  const ride = returnWithWatch(g, lamp)
  const choices = []
  if (!paid)
    choices.push({
      text: 'Mark ' + name + ' · ' + metres(distance(g.p, current)),
      fn: () => {
        pin(g, current.id)
        ui.closeTalk()
        ui.feed(name + ' marked on the compass.')
      },
    })
  if (ride.ok)
    choices.push({
      text: ride.description,
      fn: () => {
        ui.closeTalk()
        back(lamp)
      },
    })
  choices.push({ text: 'Leave the lamp.', fn: () => ui.closeTalk() })
  ui.dlg.hidden = false
  ui.talk.npc.title = w.name + ' · ' + count + '/3 lit'
  ui.say(
    'npc',
    lamp.note +
      (ride.ok && !paid ? ' Collect your pay at the post in ' + g.world.townById[w.home].name + '.' : ''),
  )
  ui.setTopics(choices)
}

// A manual plate, lit from the left. The interactive parts are real buttons
// so keyboard and pointer users turn the very same numbered mirrors.
export function openLens(ui, lamp, sound, back, release) {
  const g = ui.game,
    w = g.world.watchByRealm[lamp.realm],
    glass = lamp.glass
  ui.talk = { npc: { name: lamp.name, title: w.name }, queue: [], waiting: false }
  if (g.s.flags[lamp.id]) {
    reading(ui, lamp, back)
    return null
  }
  const desk = document.createElement('dialog')
  desk.className = 'lamp-desk'
  desk.setAttribute('aria-labelledby', 'lens-title')
  desk.innerHTML = `
    <section class="lens-inset">
      <div class="lens-paper">
        <header><span>${esc(w.name)} &nbsp; / &nbsp; ${['I', 'II', 'III'][lamp.index]}</span>
        <button data-leave aria-label="Leave the lamp">Esc</button></header>
        <h2 id="lens-title">${esc(lamp.name)}</h2>
        <p>${esc(lamp.note)}</p>
        <p>Send light from the gold sun to the green eye. Click a mirror or press its number to turn it.</p>
        <p class="lens-feedback" role="status" aria-live="polite"></p>
        <div class="lens-controls">
          <button data-advice>Hint <kbd>H</kbd></button>
          <button data-light disabled>Send light <kbd>E</kbd></button>
        </div>
      </div>
      <div class="mirror-slate" role="group" aria-label="Mirrors">
        <svg viewBox="-100 -60 600 420" aria-hidden="true">
          <defs>
            <pattern id="lens-dots" x="-50" y="-50" width="100" height="100" patternUnits="userSpaceOnUse">
              <path d="M0 100V0H100" fill="none" stroke="#efdb9c" stroke-width="1.5" opacity=".32"/>
              <path d="M50 43V57M43 50H57" stroke="#87c3b9" stroke-width="1.4" opacity=".55"/>
            </pattern>
          </defs>
          <rect x="-50" y="-50" width="500" height="400" fill="url(#lens-dots)"/>
          <g transform="translate(-74 ${glass.start * 100})" fill="#ffe3a0" stroke="#edb753" stroke-width="3">
            <circle r="21" fill="#183f40"/><circle r="9"/>
            ${Array.from({ length: 10 }, (_, k) => `<path d="M0 15V19" transform="rotate(${k * 36})"/>`).join('')}
          </g>
          <g transform="translate(474 ${glass.end * 100})" stroke="#6df8bc" stroke-width="3">
            <circle r="23" fill="#0d3339"/><path d="M-17 0Q0 -25 17 0Q0 25 -17 0Z" fill="none"/>
            <circle r="6" fill="#91ffe1"/>
          </g>
          <g fill="none" stroke-linecap="round" stroke-linejoin="round">
            <polyline class="warm" stroke="#ffd272" stroke-width="13" opacity=".24"/>
            <polyline class="trace" stroke="#fff1a4" stroke-width="4"/>
            <polyline class="spark" stroke="#fff" stroke-width="5" stroke-dasharray="2 30"/>
          </g>
        </svg>
        ${glass.mirrors
          .map(
            ({ x, y }, i) => `<button type="button" data-mirror="${i}"
          style="left:${(100 * (x + 1)) / 6}%;top:${(100 * (y + 0.6)) / 4.2}%"><span>${i + 1}</span><i></i></button>`,
          )
          .join('')}
      </div>
    </section>`
  const q = (s) => desk.querySelector(s)
  const buttons = [...desk.querySelectorAll('[data-mirror]')]
  let mask = glass.initial
  const beams = [...desk.querySelectorAll('polyline')]
  const text = q('.lens-feedback'),
    send = q('[data-light]')
  function update(hint = false) {
    const ray = trace(glass, mask)
    const help = hint ? advice(glass, mask) : null
    // Place both fittings a quarter-cell beyond the edge so the adjacent
    // mirrors cannot cover them. End at the edge of the receiver's iris.
    ray.points[0].x = -0.53
    if (ray.ok) ray.points.at(-1).x = 4.52
    const points = ray.points.map((p) => p.x * 100 + ',' + p.y * 100).join(' ')
    for (const p of beams) p.setAttribute('points', points)
    for (const [i, b] of buttons.entries()) {
      const right = !!(mask & (1 << i))
      b.classList.toggle('lean', right)
      b.classList.toggle('touched', ray.struck.includes(i))
      b.classList.toggle('indicated', i === help)
      const { x, y } = glass.mirrors[i]
      b.setAttribute(
        'aria-label',
        `Mirror ${i + 1}, row ${y + 1}, column ${x + 1}, ${right ? 'descending' : 'rising'}${ray.struck.includes(i) ? ', lit' : ''}`,
      )
    }
    send.disabled = !ray.ok
    desk.classList.toggle('connected', ray.ok)
    const last = ray.points.at(-1)
    text.textContent = ray.ok
      ? 'The eye is lit. Send the signal.'
      : help != null
        ? 'Turn mirror ' + (help + 1) + ' next.'
        : 'The beam leaves at the ' +
          (last.y < 0 ? 'top' : last.y > 3 ? 'bottom' : last.x < 0 ? 'left' : 'right') +
          ' edge.'
  }
  function turn(i) {
    if (!buttons[i]) return
    mask ^= 1 << i
    update()
    sound.note(i % 3)
    if (!send.disabled) sound.chime('item')
  }
  function close() {
    desk.close()
    desk.remove()
    release()
  }
  function cancel() {
    close()
    ui.closeTalk()
  }
  function sendNow() {
    if (send.disabled) return
    const result = sendLight(g, lamp, mask)
    if (!result.ok) {
      text.textContent = result.why
      return
    }
    close()
    sound.chime('item')
    reading(ui, lamp, back)
  }
  q('[data-leave]').onclick = cancel
  desk.oncancel = (e) => {
    e.preventDefault()
    cancel()
  }
  q('[data-advice]').onclick = () => update(true)
  send.onclick = sendNow
  buttons.forEach((b, i) => {
    b.onclick = () => turn(i)
  })
  document.body.append(desk)
  update()
  desk.showModal()
  buttons[0].focus({ preventScroll: true })
  return {
    key(e) {
      const key = e.key.toLowerCase()
      if (['tab', 'enter', ' '].includes(key)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      e.preventDefault()
      if (e.repeat) return
      if (key === 'escape') cancel()
      else if (key === 'e') sendNow()
      else if (key === 'h') update(true)
      else if (/^[1-6]$/.test(key)) turn(+key - 1)
    },
  }
}
