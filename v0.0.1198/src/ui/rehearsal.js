// The editor and its walk-through use disposable game state. No save manager,
// quest commands or control of a live journey are connected.
import { newTrail, readTrail, changeOrder } from '../sim/trail.js'
import { routePanel } from './trail-panel.js'
import { trial } from './trail-play.js'
import sample from '../data/seventh-cup.json'
import rehearsal from '../data/wells-replay.json'
import { scoreLine, phraseAt } from '../sim/speech.js'
import { Figure } from '../view/figures.js'
import { shared } from '../view/materials.js'
import { controls, duration, frameAt, locate, readTake } from '../sim/direction.js'
import { Game } from '../sim/game.js'
import { fmtTime } from '../sim/routes.js'

const titles = {
  seconds: 'Duration',
  hour: 'Sun',
  angle: 'Bearing',
  arc: 'Arc',
  distance: 'Distance',
  push: 'Push in',
  fov: 'Lens',
  brows: 'Brow lift',
  eyes: 'Eyes open',
  jaw: 'Speech',
}
const ord = (i) => String(i + 1).padStart(2, '0')
const readout = (key, value) => {
  if (key === 'hour') return fmtTime(Math.round(60 * value))
  if (key === 'seconds') return value.toFixed(1) + ' s'
  if (key === 'distance') return value.toFixed(2) + ' m'
  if (['push', 'brows', 'eyes', 'jaw'].includes(key)) return Math.round(value * 100) + '%'
  return value + '°'
}

export function rehearse(world, stage, land, towns, waters, source, bounce) {
  // One of the journey's pooled lamps doubles as a soft, off-axis fill.
  // Keep it in the scene between cuts to reuse the same shader variant.
  bounce.visible = true
  bounce.color.set(0xffdbaf)
  bounce.distance = 3.9
  const cast = world.npcs.filter((n) => !n.captain)
  const actors = cast.map((n) => n.id)
  const draft = new Game(world)
  const launchSample = new URLSearchParams(location.search).get('story') === 'cup'
  const initial = () =>
    launchSample
      ? readTrail(JSON.stringify(sample), actors)
      : newTrail(readTake(JSON.stringify(source), actors), true)
  let story = initial()
  let take = story.take
  const root = document.querySelector('#director')
  const find = (id) => root.querySelector('[data-reel="' + id + '"]')
  const canvas = stage.renderer.domElement
  const frame = find('frame'),
    track = find('track'),
    actor = find('actor'),
    line = find('line')
  const scrub = find('scrub'),
    play = find('play'),
    notice = find('notice')
  const still = find('still')
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  still.checked = media.matches
  media.addEventListener('change', () => {
    still.checked = media.matches
    invalidate()
  })
  document.querySelector('#title').hidden = true
  root.hidden = false
  frame.prepend(canvas)
  // Setting the WebGL buffer size clears its contents, even for a no-op.
  // ResizeObserver runs after rAF. Make it schedule a draw, never erase one.
  let pendingSize = true
  const resize = () => {
    pendingSize = true
    invalidate()
  }
  const fit = () => {
    if (!pendingSize) return
    const { width, height } = frame.getBoundingClientRect()
    if (width < 1 || height < 1) return
    pendingSize = false
    const ratio = stage.renderer.getPixelRatio()
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio))
      stage.renderer.setSize(width, height, false)
    stage.camera.aspect = width / height
    stage.camera.updateProjectionMatrix()
  }

  let time = 0,
    selected = -1,
    playing = false,
    person = null,
    name = '',
    last = 0,
    dirty = 8
  const sliders = new Map()
  const cue = () => take.cues[selected]
  const startTime = (i) => take.cues.slice(0, i).reduce((t, c) => t + c.seconds, 0)
  const select = (i) => {
    pause()
    time = startTime(i)
    sync(true)
  }
  const invalidate = () => {
    dirty = 8
  }
  const pause = () => {
    playing = false
    play.textContent = 'Play'
    play.setAttribute('aria-pressed', 'false')
  }
  const toggle = () => {
    if (panel.scouting) panel.mode(false)
    if (playing) return pause()
    if (time >= duration(take)) time = 0
    last = performance.now()
    playing = true
    play.textContent = 'Pause'
    play.setAttribute('aria-pressed', 'true')
    sync()
  }
  const ledger = find('ledger'),
    shift = find('shift')
  find('results').onclick = () => {
    pause()
    ledger.showModal()
  }
  find('close').onclick = () => ledger.close()
  shift.onchange = () => {
    const names = { wells_kept: 'Keep the bar', wells_turn: 'Share the flow', wells_free: 'Break the bar' }
    const signed = (n) => (n > 0 ? '+' + n : String(n))
    const rows = find('branches')
    rows.replaceChildren()
    for (const r of rehearsal.results) {
      const tr = rows.insertRow()
      tr.insertCell().textContent = names[r.rule]
      const coins = tr.insertCell()
      coins.textContent = r[shift.value]
      coins.style.setProperty('--gain', (r[shift.value] / (rehearsal.days * 8)) * 100 + '%')
      for (const value of r.standing) tr.insertCell().textContent = signed(value)
    }
  }
  shift.onchange()
  for (const n of cast) {
    actor.add(new Option(n.name + ' · ' + world.townById[n.town].name, n.id))
  }
  for (const [key, [min, max, step]] of Object.entries(controls)) {
    const label = document.createElement('label')
    const output = document.createElement('output')
    const input = document.createElement('input')
    input.setAttribute('aria-label', titles[key])
    Object.assign(input, { type: 'range', min, max, step })
    input.oninput = () => {
      pause()
      const at = startTime(selected)
      cue()[key] = input.valueAsNumber
      if (key === 'seconds') time = Math.min(time, at + cue().seconds - 0.001)
      output.textContent = readout(key, cue()[key])
      if (key === 'seconds') drawStrip()
      sync()
    }
    label.append(titles[key], input, output)
    sliders.set(key, { input, output })
    find(['brows', 'eyes', 'jaw'].includes(key) ? 'face' : 'camera').append(label)
  }
  function drawStrip() {
    track.replaceChildren()
    take.cues.forEach((c, i) => {
      const button = document.createElement('button')
      const no = document.createElement('span')
      no.textContent = ord(i)
      button.append(no, world.npcById[c.actor].name.split(' ')[0])
      button.onclick = () => select(i)
      button.style.flexGrow = c.seconds
      button.setAttribute('aria-current', String(i === selected))
      track.append(button)
    })
    scrub.max = duration(take)
  }
  function sync(force = false) {
    const { index } = locate(take, time)
    if (force || index !== selected) {
      selected = index
      const c = cue(),
        n = world.npcById[c.actor]
      actor.value = c.actor
      line.value = c.line
      find('title').textContent = take.title
      find('label').textContent = 'Shot ' + ord(index) + ' / ' + take.cues.length
      find('place').textContent = world.townById[n.town].name
      find('name').textContent = n.name
      find('caption').textContent = c.line
      find('earlier').disabled = index === 0
      find('later').disabled = index === take.cues.length - 1
      find('remove').disabled = take.cues.length === 1
      find('insert').disabled = take.cues.length >= 32
      for (const [key, { input, output }] of sliders) {
        input.value = c[key]
        output.textContent = readout(key, c[key])
      }
      drawStrip()
      const b = track.children[index]
      track.scrollLeft = b.offsetLeft - track.offsetLeft - (track.clientWidth - b.offsetWidth) / 2
      paintMap()
      panel.sync()
    }
    scrub.value = time
    find('clock').textContent = time.toFixed(1) + ' / ' + duration(take).toFixed(1) + ' s'
    invalidate()
  }
  // The same route, at a glance. Project the actual height field and the
  // authored stops. The path is a storyboard, not a claim about walkability.
  const map = find('route'),
    ctx = map.getContext('2d')
  let pins = []
  function paintMap() {
    const stops = take.cues.map((c) => world.npcById[c.actor])
    const xs = stops.map((n) => n.x),
      zs = stops.map((n) => n.z)
    const left = Math.min(...xs),
      top = Math.min(...zs)
    const dx = Math.max(...xs) - left,
      dz = Math.max(...zs) - top
    const unit = Math.max(3, (dx + 400) / (map.width - 120), (dz + 400) / (map.height - 86))
    const ox = (2 * left + dx - map.width * unit) / 2,
      oz = (2 * top + dz - map.height * unit) / 2
    const grid = world.heightGrid()
    const [x0, z0, x1, z1] = world.data.bounds
    for (let i = 0; i < map.width; i += 3)
      for (let j = 0; j < map.height; j += 3) {
        const gx = Math.floor(((ox + i * unit - x0) / (x1 - x0)) * grid.tw)
        const gz = Math.floor(((oz + j * unit - z0) / (z1 - z0)) * grid.th)
        const h = gx >= 0 && gz >= 0 && gx < grid.tw && gz < grid.th ? grid.h[gz * grid.tw + gx] : -1
        ctx.fillStyle =
          h < 0 ? '#153945' : h < 10 ? '#6a775a' : h < 45 ? '#526650' : h < 90 ? '#3e5747' : '#30463a'
        ctx.fillRect(i, j, 3, 3)
      }
    pins = stops.map((n) => ({ x: (n.x - ox) / unit, y: (n.z - oz) / unit }))
    ctx.lineWidth = 3
    ctx.strokeStyle = '#ffeaaa'
    ctx.setLineDash([8, 5])
    ctx.beginPath()
    for (const pt of pins) ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
    ctx.setLineDash([])
    for (const i of [...pins.keys(), selected]) {
      const { x, y } = pins[i]
      ctx.fillStyle = i === selected ? '#ffca70' : '#fff3d1'
      ctx.strokeStyle = '#153039'
      ctx.beginPath()
      ctx.arc(x, y, i === selected ? 12 : 8, 0, 2 * Math.PI)
      ctx.fill()
      ctx.stroke()
    }
    map.setAttribute(
      'aria-label',
      'Shot route through ' +
        stops
          .map((n) => world.townById[n.town].name)
          .filter((n, i, a) => a[i - 1] !== n)
          .join(', '),
    )
  }
  map.onclick = (e) => {
    const x = (e.offsetX * map.width) / map.clientWidth,
      y = (e.offsetY * map.height) / map.clientHeight
    const near = pins.map((p, i) => ({ i, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d)
    if (near[0].d < 45) select(near[0].i)
  }
  actor.onchange = () => {
    cue().actor = actor.value
    select(selected)
  }
  line.oninput = () => {
    pause()
    cue().line = line.value
    panel.check()
    find('caption').textContent = line.value
    notice.textContent = line.value.trim() ? '' : 'Enter a line before exporting.'
  }
  for (const [id, action] of [
    ['insert', 'duplicate'],
    ['earlier', 'earlier'],
    ['later', 'later'],
    ['remove', 'remove'],
  ]) {
    find(id).onclick = () => select(changeOrder(story, selected, action))
  }
  const reset = () => {
    story = initial()
    take = story.take
    select(0)
    panel.mode(false)
    notice.textContent = 'Original scene restored.'
  }
  find('reset').onclick = reset
  play.onclick = toggle
  still.onchange = invalidate
  scrub.oninput = () => {
    pause()
    time = scrub.valueAsNumber
    sync()
  }
  find('load').onclick = () => find('file').click()
  find('file').onchange = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    pause()
    try {
      if (file.size > 65536) throw Error('Choose a file up to 64 KiB.')
      const valid = readTrail(await file.text(), actors)
      if (walking.active) return
      story = valid
      take = valid.take
      select(0)
      panel.mode(false)
      notice.textContent = 'Scene loaded locally.'
    } catch (error) {
      notice.textContent = error.message
    }
  }
  find('save').onclick = () => save(take, 'tidebound-take.json', 'Scene exported. Your journey is untouched.')
  function save(data, filename, message) {
    try {
      const text = JSON.stringify(data, null, 2) + '\n'
      readTrail(text, actors)
      const file = new Blob([text], { type: 'application/json' })
      if (file.size > 65536) throw Error('Shorten the lines to stay below 64 KiB.')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = filename
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      notice.textContent = message
    } catch (error) {
      notice.textContent = error.message
    }
  }
  function subject(n) {
    if (name !== n.id) {
      if (person) stage.scene.remove(person.root)
      person = new Figure(n.look)
      name = n.id
      stage.scene.add(person.root)
      person.root.position.set(n.x, n.y, n.z)
      land.settle(n)
    }
    person.root.rotation.y = n.yaw || 0
    return person
  }
  let reading
  function portrait(c, elapsed, clock) {
    if (
      !reading ||
      reading.cue !== c ||
      reading.line !== c.line ||
      reading.track.seconds !== c.seconds ||
      reading.track.jaw !== c.jaw ||
      reading.track.brows !== c.brows ||
      reading.track.eyes !== c.eyes
    ) {
      reading = { cue: c, line: c.line, track: scoreLine(c) }
    }
    const n = world.npcById[c.actor]
    subject(n)
    const key = frameAt(world, n, c, elapsed, still.checked)
    stage.camera.position.set(...key.pos)
    stage.camera.lookAt(...key.look)
    stage.camera.fov = Math.min(85, c.fov + Math.max(0, 1.65 - stage.camera.aspect) * 20)
    stage.camera.updateProjectionMatrix()
    // Pose directly at the playhead, so dragging backwards is reversible.
    person.time = elapsed
    person.talk = 1
    person.animate(0, 0, { talk: true, speech: phraseAt(reading.track, elapsed) })
    present(n, c.hour, clock, person.root.position, true)
  }
  function present(n, hour, clock, contact, close = false) {
    shared.time.value = clock
    shared.player.value.copy(contact)
    const light = stage.update(hour, world.realmById[n.realm]?.biome, n, 2)
    bounce.intensity = close ? 1.3 + 2.8 * light.night : 0
    const azimuth = (n.yaw ?? 0) - 0.6
    bounce.position.set(n.x + 1.24 * Math.sin(azimuth), n.y + 2.18, n.z + 1.24 * Math.cos(azimuth))
    land.update(stage.camera.position, 5)
    towns.update(stage.camera.position, light.night, draft)
    waters.update(stage.scene)
    stage.render()
  }
  const panel = routePanel({
    find,
    stage,
    world,
    actors,
    select,
    current: () => ({ story, i: selected }),
    pause,
    resize,
    invalidate,
    save,
  })
  const walking = trial({
    root,
    find,
    stage,
    world,
    panel,
    subject,
    present,
    portrait,
    pause,
    resize,
    restore: () => sync(true),
  })
  function render() {
    const c = cue()
    if (!panel.aerial) return portrait(c, locate(take, time).elapsed, time)
    const n = world.npcById[c.actor]
    subject(n)
    person.time = 0
    person.talk = 0
    person.animate(0, 0, { still: true })
    panel.overhead(n)
    present(n, c.hour, time, person.root.position)
  }
  function tick(now) {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
    if (!document.hidden) fit()
    if (walking.active && !document.hidden) walking.update(dt, dirty > 0)
    if (playing && !document.hidden) {
      time = Math.min(duration(take), time + dt)
      sync()
      if (time >= duration(take)) pause()
    }
    last = now
    if (dirty > 0 && !document.hidden) {
      dirty--
      if (!walking.active) render()
    }
    requestAnimationFrame(tick)
  }
  resize()
  new ResizeObserver(resize).observe(frame)
  addEventListener('resize', resize)
  select(0)
  if (launchSample) {
    find('cup').hidden = true
    find('results').hidden = true
    panel.mode(true)
    walking.begin()
  }
  requestAnimationFrame(tick)
}
