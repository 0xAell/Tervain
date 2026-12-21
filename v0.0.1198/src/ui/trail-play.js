import { Vector3 } from 'three'
import { Figure } from '../view/figures.js'
import { Rig } from '../view/camera.js'
import { Approach } from '../sim/approach.js'
import { guide, replies, choose } from '../sim/trail.js'

const number = (n) => String(n).padStart(2, '0')
const movement = ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight']

// A fixed view for reduced motion. The lane points straight up the screen,
// so the movement keys keep the same meaning on both camera settings.
export function frameWalk(camera, { actor: n, start: a, forward: f }) {
  const x = (n.x + a.x) / 2,
    z = (n.z + a.z) / 2,
    y = (n.y + a.y) / 2 + 0.83
  const reach = Math.max(8.7 + a.distance * 0.82, 7.3 / camera.aspect)
  camera.position.set(x - f.x * reach * 0.44, y + reach * 0.9, z - f.z * reach * 0.44)
  camera.lookAt(x, y, z)
}

export function trial({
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
  restore,
}) {
  const held = new Set()
  const keys = find('keys'),
    speaker = find('speaker'),
    spoken = find('spoken'),
    actions = find('actions')
  const edit = find('exitRoute'),
    retry = find('resetLeg'),
    beacon = find('beacon')
  let path = null,
    story,
    passage,
    hero,
    rig,
    elapsed,
    assist,
    focusBefore
  const cue = () => story.take.cues[path.shot - 1]
  const actor = () => world.npcById[cue().actor]
  const phase = () => root.dataset.leg
  function show(mode, name, text, hint) {
    held.clear()
    assist = false
    root.dataset.leg = mode
    actions.replaceChildren()
    find('talk').scrollTop = 0
    speaker.textContent = name
    spoken.textContent = text
    keys.textContent = hint
    find('speech').setAttribute('aria-live', mode === 'walk' ? 'off' : 'polite')
    retry.hidden = beacon.hidden = mode !== 'walk' && mode !== 'ready'
    if (path.shot) {
      const n = actor()
      find('stop').textContent = number(path.shot) + ' · ' + world.townById[n.town].name
    } else find('stop').textContent = story.take.title
  }
  function action(text, click) {
    const button = document.createElement('button')
    button.textContent = text
    button.onclick = click
    actions.append(button)
    if (actions.children.length === 1) button.focus({ preventScroll: true })
    return button
  }
  function end() {
    show('done', 'Route complete', path.visited.map(number).join('   →   '), 'Your journey has not changed.')
    action('Walk again', () => {
      path = guide(story.steps)
      walk()
    })
    action('Back to scene', leave)
    resize()
  }
  function talk() {
    const c = cue(),
      n = actor()
    hero.root.visible = false
    elapsed = 0
    const choices = replies(story.steps, path.shot)
    show('line', n.name, c.line, choices.length === 1 ? 'Enter to continue' : 'Choose a reply · 1 or 2')
    choices.forEach((option, i) =>
      action(option.label, () => {
        choose(path, story.steps, i)
        if (!path.shot) return end()
        if (cue().actor === n.id) talk()
        else walk()
      }),
    )
    resize()
  }
  function walk() {
    const n = actor(),
      step = story.steps[path.shot - 1]
    const start = panel.walks(n)[step.approach]
    passage = new Approach(world, n, start)
    elapsed = 0
    rig = new Rig(stage.camera, world)
    rig.yaw = start.yaw
    rig.lens = stage.camera.fov = 51
    rig.dist = rig.want = 4.8
    rig.pitch = 0.21
    stage.camera.updateProjectionMatrix()
    hero.root.visible = true
    show('walk', 'Meet ' + n.name, '', 'WASD or arrows to walk · E to talk · Esc to edit')
    action('Walk to speaker', () => {
      held.clear()
      assist = !assist
    })
    resize()
  }
  function begin() {
    const data = panel.check()
    if (!data) {
      panel.mode(true)
      find('notice').textContent = find('count').textContent
      return
    }
    pause()
    focusBefore = { top: root.scrollTop, side: root.querySelector('aside').scrollTop }
    story = data
    path = guide(story.steps)
    hero = new Figure({ outfit: 'runner', hair: '#5a3a24', build: 'plain', seed: 3 })
    stage.scene.add(hero.root)
    find('talk').hidden = find('hud').hidden = false
    root.dataset.leg = 'walk'
    root.scrollTop = 0
    resize()
    walk()
  }
  function leave() {
    if (!path) return
    path = null
    held.clear()
    stage.scene.remove(hero.root)
    hero = rig = passage = story = null
    delete root.dataset.leg
    find('talk').hidden = find('hud').hidden = true
    actions.replaceChildren()
    restore()
    resize()
    root.scrollTop = focusBefore.top
    root.querySelector('aside').scrollTop = focusBefore.side
    find('begin').focus({ preventScroll: true })
  }
  function update(dt, repaint = false) {
    if (!path) return
    if (phase() === 'done') {
      if (repaint) {
        const ending = story.take.cues[path.visited.at(-1) - 1]
        portrait(ending, ending.seconds, ending.seconds)
      }
      return
    }
    const c = cue(),
      n = actor()
    const still = find('still').checked
    elapsed += dt
    if (phase() === 'line') {
      if (repaint || elapsed <= c.seconds + dt)
        portrait(c, Math.min(c.seconds, elapsed), Math.min(c.seconds, elapsed))
      return
    }
    const has = (a, b) => Number(held.has(a) || held.has(b))
    const x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft')
    const y = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown')
    passage.advance(dt, { x, y, assist })
    const p = passage.game.p,
      body = passage.body
    if (passage.ready && phase() === 'walk') {
      show('ready', n.name, 'Ready to speak', 'E or Enter to talk · Esc to edit')
      action('Talk', talk)
    } else if (phase() === 'walk') {
      const distance = passage.distance.toFixed(1) + ' m'
      if (spoken.textContent !== distance) spoken.textContent = distance
      const message = assist ? 'Stop' : 'Walk to speaker'
      if (actions.firstChild.textContent !== message) actions.firstChild.textContent = message
    }
    const cast = subject(n)
    cast.time = elapsed
    cast.talk = 0
    cast.root.rotation.y = Math.atan2(p.x - n.x, p.z - n.z)
    cast.animate(0, 0, { still, peaceful: true })
    hero.root.position.set(p.x, p.y, p.z)
    hero.root.rotation.y = p.yaw
    hero.animate(dt, body.speed, {
      still,
      peaceful: true,
      grounded: body.grounded,
      vy: body.vy,
      swim: body.swimming,
    })
    rig.reduced = still
    if (still) {
      if (stage.camera.fov !== 51) {
        stage.camera.fov = 51
        stage.camera.updateProjectionMatrix()
      }
      frameWalk(stage.camera, passage)
    } else rig.update(dt, p, { speed: body.speed })
    present(n, c.hour, elapsed, hero.root.position)
    const anchor = new Vector3(n.x, n.y + 2.46, n.z).project(stage.camera)
    beacon.style.left = 50 + Math.max(-45, Math.min(45, 50 * anchor.x)) + '%'
    beacon.style.top = 50 - Math.max(-39, Math.min(45, 50 * anchor.y)) + '%'
  }
  const blur = () => {
    held.clear()
    assist = false
  }
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', blur)
  window.addEventListener('keydown', (e) => {
    if (!path || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape') {
      e.preventDefault()
      leave()
      return
    }
    if (e.repeat && ['Enter', 'Space', 'KeyE', 'Digit1', 'Digit2'].includes(e.code)) {
      e.preventDefault()
      return
    }
    if (e.code === 'KeyE' && phase() === 'ready') {
      e.preventDefault()
      talk()
      return
    }
    if (phase() === 'walk' && movement.includes(e.code)) {
      e.preventDefault()
      held.add(e.code)
      assist = false
    }
    if (e.code === 'Digit1' || e.code === 'Digit2') {
      e.preventDefault()
      actions.children[e.code === 'Digit1' ? 0 : 1]?.click()
    }
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  edit.onclick = leave
  retry.onclick = walk
  find('begin').onclick = begin
  return {
    get active() {
      return !!path
    },
    update,
    begin,
  }
}
