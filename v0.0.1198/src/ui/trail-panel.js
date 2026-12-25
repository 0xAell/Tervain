import * as THREE from 'three'
import { analyse, readTrail, replies, entrances } from '../sim/trail.js'
import { arrivals } from '../sim/approach.js'

const letters = ['A', 'B', 'C']
const number = (i) => String(i + 1).padStart(2, '0')
const bearing = (angle) =>
  ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'][(Math.round((angle * 4) / Math.PI) + 8) % 8]

export function routePanel({ find, stage, world, actors, current, select, pause, resize, invalidate, save }) {
  const marks = find('marks'),
    content = find('planner'),
    link = find('link'),
    choices = find('choices')
  const locations = new Map()
  let scouting = false,
    aerial = false
  const active = () => {
    const { story, i } = current()
    const step = story.steps[i],
      cue = story.take.cues[i]
    const n = world.npcById[cue.actor]
    return { story, i, step, cue, n }
  }
  function walks(n) {
    if (!locations.has(n.id)) locations.set(n.id, arrivals(world, n))
    return locations.get(n.id)
  }
  function check() {
    const report = find('count')
    try {
      const data = readTrail(JSON.stringify(current().story, null, 2) + '\n', actors)
      const { paths, ends } = analyse(data.steps)
      report.textContent =
        paths.toLocaleString('en') +
        (paths === 1 ? ' path' : ' paths') +
        ' · ' +
        ends.length +
        (ends.length === 1 ? ' ending' : ' endings')
      report.removeAttribute('data-error')
      find('begin').disabled = find('saveTrail').disabled = false
      find('begin').title = ''
      return data
    } catch (error) {
      report.textContent = error.message
      report.dataset.error = ''
      find('saveTrail').disabled = true
      // The button also takes the author to a repair from the Shots tab.
      find('begin').disabled = scouting
      find('begin').title = error.message
      return null
    }
  }

  function pick(index) {
    active().step.approach = index
    for (const area of [find('entrances'), marks]) {
      area.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)))
    }
    marks.querySelectorAll('path').forEach((p, i) => p.classList.toggle('chosen', index === i))
    check()
  }
  function connections() {
    const { story, i } = active(),
      strip = find('jumps')
    strip.replaceChildren()
    function jump(label, to) {
      const link = document.createElement(to === null ? 'b' : 'button')
      link.textContent = label
      link.title = label
      if (to !== null) {
        link.onclick = () => {
          select(to)
          const focus = find('jumps').querySelector('button') || find('plan')
          focus.focus({ preventScroll: true })
        }
      }
      strip.append(link)
    }
    const { incoming } = entrances(story, i)
    if (!incoming.length) jump(i === 0 ? 'Start' : 'Unlinked', null)
    for (const j of incoming) jump('From ' + number(j), j)
    for (const { label, to } of replies(story.steps, i + 1)) {
      if (to <= i + 1) jump(to ? 'Repair link' : 'End · ' + label, null)
      else jump('→ ' + number(to - 1) + ' · ' + label, to - 1)
    }
  }
  function list() {
    const { step, story, i } = active()
    choices.replaceChildren()
    link.value = String(step.choices.length)
    link.options[2].disabled = i === story.steps.length - 1
    for (const [j, choice] of step.choices.entries()) {
      const label = document.createElement('label')
      const input = document.createElement('input')
      input.type = 'text'
      input.maxLength = 48
      input.value = choice.label
      input.oninput = () => {
        choice.label = input.value
        connections()
        check()
      }
      label.append('Reply ' + (j + 1), input)
      const target = document.createElement('select')
      target.setAttribute('aria-label', 'Destination of reply ' + (j + 1))
      for (let k = i + 1; k < story.steps.length; k++) {
        const npc = world.npcById[story.take.cues[k].actor]
        target.add(new Option(number(k) + ' · ' + npc.name, String(k + 1)))
      }
      target.add(new Option('Finish route', '0'))
      if (choice.to !== 0 && choice.to <= i + 1)
        target.add(new Option('Choose a destination', String(choice.to)))
      target.value = String(choice.to)
      target.onchange = () => {
        choice.to = Number(target.value)
        list()
        check()
      }
      choices.append(label, target)
    }
    connections()
  }
  link.onchange = () => {
    const { step, story, i } = active()
    const count = Number(link.value)
    const first = step.choices[0] ?? {
      label: i + 1 < story.steps.length ? 'Continue' : 'Finish',
      to: i + 1 < story.steps.length ? i + 2 : 0,
    }
    const other = i + 3 <= story.steps.length && first.to !== i + 3 ? i + 3 : first.to === 0 ? i + 2 : 0
    step.choices =
      count === 0
        ? []
        : count === 1
          ? [first]
          : [first, { label: other ? 'Take another path' : 'Leave here', to: other }]
    list()
    check()
    choices.querySelector('input')?.select()
  }
  find('storyName').oninput = (e) => {
    const { story } = current()
    story.take.title = e.target.value
    find('title').textContent = story.take.title
    check()
  }
  find('saveTrail').onclick = () => {
    const data = check()
    if (data) save(data, 'tidebound-route.json', 'Route exported with its scene and replies.')
  }

  function sync() {
    check()
    if (!scouting) return
    const { story, i, step, n, cue } = active()
    const { walking, continuing, incoming } = entrances(story, i)
    aerial = walking
    find('frame').classList.toggle('scouting', aerial)
    marks.hidden = find('departure').hidden = find('entrances').hidden = !walking
    find('storyName').value = story.take.title
    find('voice').textContent = number(i) + ' · ' + n.name
    find('quote').textContent = cue.line
    find('staging').textContent = walking
      ? continuing
        ? 'Walk here on a change of speaker. Otherwise stay in place.'
        : 'Walk to the speaker. Travel between locations is a cut.'
      : !incoming.length
        ? 'Connect this shot to a previous line.'
        : 'Same speaker. The conversation continues in place.'
    list()
    if (!walking) return
    const approaches = walks(n)
    const tabs = find('entrances')
    tabs.replaceChildren()
    marks.replaceChildren()
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('aria-hidden', 'true')
    marks.append(svg)
    for (const [k, p] of approaches.entries()) {
      const control = document.createElement('button')
      control.textContent = letters[k] + ' · ' + bearing(p.yaw)
      control.title = p.distance.toFixed(1) + ' m to ' + n.name
      const pin = document.createElement('button')
      pin.textContent = letters[k]
      pin.setAttribute('aria-label', 'Approach ' + letters[k] + ' from ' + bearing(p.yaw))
      pin.title = control.title
      control.onclick = pin.onclick = () => pick(k)
      tabs.append(control)
      marks.append(pin)
      svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'))
    }
    const name = document.createElement('b')
    name.textContent = n.name
    marks.append(name)
    pick(step.approach)
  }
  function mode(on) {
    pause()
    scouting = on
    aerial = false
    find('frame').classList.remove('scouting')
    find('linear').hidden = on
    find('jumps').hidden = !on
    content.hidden = marks.hidden = !scouting
    find('byShot').hidden = scouting
    find('shots').setAttribute('aria-pressed', String(!scouting))
    find('plan').setAttribute('aria-pressed', String(scouting))
    sync()
    resize()
    invalidate()
  }
  find('shots').onclick = () => mode(false)
  find('plan').onclick = () => mode(true)

  // Reproject all three marks after a resize. Use the camera's real matrix
  // and the local ground height at each point, including the deck surface.
  function overhead(n) {
    const { camera } = stage
    const lanes = walks(n),
      center = new THREE.Vector3(n.x, n.y, n.z)
    for (const p of lanes) center.add(new THREE.Vector3(p.x, p.y, p.z))
    center.multiplyScalar(0.25)
    camera.fov = 45
    const reach = 35 / Math.min(1, Math.max(0.25, camera.aspect))
    camera.position.copy(center)
    camera.position.y += reach
    camera.position.z += reach * 0.32
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const w = marks.clientWidth,
      h = marks.clientHeight
    const at = (x, y, z) => {
      const p = new THREE.Vector3(x, y, z).project(camera)
      return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2]
    }
    const place = (el, [x, y]) => {
      el.style.left = x + 'px'
      el.style.top = y + 'px'
    }
    place(marks.querySelector('b'), at(n.x, n.y + 1.85, n.z))
    const pins = marks.querySelectorAll('button'),
      paths = marks.querySelectorAll('path')
    for (const [i, p] of lanes.entries()) {
      place(pins[i], at(p.x, p.y, p.z))
      let d = ''
      for (let k = 0; k <= 16; k++) {
        const x = n.x + ((p.x - n.x) * k) / 16,
          z = n.z + ((p.z - n.z) * k) / 16
        d += (k ? 'L' : 'M') + at(x, world.groundAt(x, z), z).join(',')
      }
      paths[i].setAttribute('d', d)
    }
  }
  return {
    mode,
    sync,
    walks,
    check,
    overhead,
    get aerial() {
      return aerial
    },
    get scouting() {
      return scouting
    },
  }
}
