// A read-only projection of the world. The editor owns a single actor and a
// transient shot list. No journey, journal, commands or input lock are created.
import rehearsal from '../data/wells-replay.json'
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

export function rehearse(world, stage, land, towns, waters, source) {
  const cast = world.npcs.filter((n) => !n.captain)
  const actors = cast.map((n) => n.id)
  const draft = new Game(world)
  let take = readTake(JSON.stringify(source), actors)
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
  const resize = () => {
    const { width, height } = frame.getBoundingClientRect()
    if (width < 1 || height < 1) return
    stage.renderer.setSize(width, height, false)
    stage.camera.aspect = width / height
    stage.camera.updateProjectionMatrix()
    invalidate()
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
    find('caption').textContent = line.value
    notice.textContent = line.value.trim() ? '' : 'Enter a line before exporting.'
  }
  find('insert').onclick = () => {
    if (take.cues.length >= 32) return
    take.cues.splice(selected + 1, 0, { ...cue() })
    select(selected + 1)
  }
  function move(by) {
    const at = selected + by
    if (at < 0 || at >= take.cues.length) return
    const [c] = take.cues.splice(selected, 1)
    take.cues.splice(at, 0, c)
    select(at)
  }
  find('earlier').onclick = () => move(-1)
  find('later').onclick = () => move(1)
  find('remove').onclick = () => {
    if (take.cues.length <= 1) return
    take.cues.splice(selected, 1)
    select(Math.min(selected, take.cues.length - 1))
  }
  const reset = () => {
    take = structuredClone(source)
    select(0)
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
      const valid = readTake(await file.text(), actors)
      take = valid
      select(0)
      notice.textContent = 'Scene loaded locally.'
    } catch (error) {
      notice.textContent = error.message
    }
  }
  find('save').onclick = () => {
    try {
      const text = JSON.stringify(take, null, 2) + '\n'
      readTake(text, actors)
      const file = new Blob([text], { type: 'application/json' })
      if (file.size > 65536) throw Error('Shorten the lines to stay below 64 KiB.')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = 'tidebound-take.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      notice.textContent = 'Scene exported. Your journey is untouched.'
    } catch (error) {
      notice.textContent = error.message
    }
  }
  function render() {
    const c = cue(),
      n = world.npcById[c.actor]
    const { elapsed } = locate(take, time)
    if (name !== c.actor) {
      if (person) stage.scene.remove(person.root)
      person = new Figure(n.look)
      name = c.actor
      stage.scene.add(person.root)
      person.root.position.set(n.x, n.y, n.z)
      person.root.rotation.y = n.yaw || 0
      land.settle(n)
    }
    const key = frameAt(world, n, c, elapsed, still.checked)
    stage.camera.position.set(...key.pos)
    stage.camera.lookAt(...key.look)
    stage.camera.fov = Math.min(85, c.fov + Math.max(0, 1.65 - stage.camera.aspect) * 20)
    stage.camera.updateProjectionMatrix()
    // Pose directly at the playhead, so dragging backwards is reversible.
    person.time = elapsed
    person.talk = 1
    person.animate(0, 0, { talk: true, performance: c })
    shared.time.value = time
    shared.player.value.copy(person.root.position)
    const light = stage.update(c.hour, world.realmById[n.realm]?.biome, n, 2)
    land.update(stage.camera.position, 5)
    towns.update(stage.camera.position, light.night, draft)
    waters.update(stage.scene)
    stage.render()
  }
  function tick(now) {
    if (playing && !document.hidden) {
      time = Math.min(duration(take), time + Math.max(0, Math.min(0.1, (now - last) / 1000)))
      sync()
      if (time >= duration(take)) pause()
    }
    last = now
    if (dirty > 0 && !document.hidden) {
      dirty--
      render()
    }
    requestAnimationFrame(tick)
  }
  resize()
  new ResizeObserver(resize).observe(frame)
  addEventListener('resize', resize)
  select(0)
  requestAnimationFrame(tick)
}
