// A trail wraps a portable take. Playback only visits existing cues and has
// no commands, inventory changes, URLs or game-state callbacks.
import { readTake } from './direction.js'

const blank = () => ({ approach: 0, choices: [] })
export function newTrail(take, wells = false) {
  const steps = take.cues.map(blank)
  if (wells) {
    steps[1].choices = [
      { label: 'Who pays the toll?', to: 3 },
      { label: 'Where is the gate?', to: 5 },
    ]
    steps[3].choices = [{ label: 'Take Hanne’s testimony', to: 0 }]
  }
  return { format: 'tidebound.trail/1', take, steps }
}

// One-based numbers match the strip in the studio. Zero seals the route.
// With no authored link, play the adjacent shot just like a plain take.
export function replies(steps, shot) {
  const choices = steps[shot - 1]?.choices
  if (!choices) throw Error('The route has ended.')
  if (choices.length) return choices
  return shot === steps.length ? [{ label: 'Finish', to: 0 }] : [{ label: 'Continue', to: shot + 1 }]
}
// The destination may be reached both as a cut and mid-conversation.
// Report that distinction from the edges, not the order in the shot strip.
export function entrances({ steps, take }, i) {
  const incoming = []
  for (let j = 0; j < i; j++) if (replies(steps, j + 1).some((r) => r.to === i + 1)) incoming.push(j)
  const same = (j) => take.cues[j].actor === take.cues[i].actor
  return { incoming, walking: i === 0 || incoming.some((j) => !same(j)), continuing: incoming.some(same) }
}
export function guide(steps) {
  if (!steps.length) throw Error('Choose a starting shot.')
  return { shot: 1, visited: [1] }
}
export function choose(path, steps, option) {
  const next = replies(steps, path.shot)[option]
  if (!Number.isInteger(option) || !next) throw Error('Choose a reply.')
  path.shot = next.to
  if (path.shot) path.visited.push(path.shot)
}

// Forward links give an exact count even when two paths meet at a later shot.
// At most 32 shots and two exits per shot, well within a JS safe integer.
export function analyse(steps) {
  const visits = steps.map(() => 0),
    ends = []
  visits[0] = 1
  let paths = 0
  for (let i = 0; i < steps.length; i++) {
    const shot = i + 1
    if (!visits[i]) throw Error('No route reaches shot ' + shot + '. Check the earlier choices.')
    const labels = new Set(),
      targets = new Set()
    for (const reply of replies(steps, shot)) {
      if (
        !exact(reply, ['label', 'to']) ||
        typeof reply.label !== 'string' ||
        !reply.label.trim() ||
        reply.label.length > 48
      )
        throw Error('Write a reply of 1–48 characters at shot ' + shot + '.')
      const { to } = reply,
        label = reply.label.trim().toLowerCase()
      if (!Number.isInteger(to) || to < 0 || to > steps.length || (to && to <= shot))
        throw Error('Choose a later shot or finish at shot ' + shot + '.')
      if (targets.has(to) || labels.has(label))
        throw Error('Use two different replies and destinations at shot ' + shot + '.')
      targets.add(to)
      labels.add(label)
      if (to) visits[to - 1] += visits[i]
      else {
        paths += visits[i]
        ends.push(shot)
      }
    }
  }
  return { paths, ends, visits }
}

function exact(record, keys) {
  return (
    record &&
    typeof record === 'object' &&
    !Array.isArray(record) &&
    Object.keys(record).length === keys.length &&
    keys.every((key) => Object.hasOwn(record, key))
  )
}

export function readTrail(text, actors) {
  if (typeof text !== 'string' || text.length > 65536 || new TextEncoder().encode(text).length > 65536)
    throw Error('Choose a scene or route up to 64 KiB.')
  let file
  try {
    file = JSON.parse(text)
  } catch {
    throw Error('That file is not JSON.')
  }
  if (file?.format !== 'tidebound.trail/1') return newTrail(readTake(text, actors))
  if (!exact(file, ['format', 'take', 'steps']) || !Array.isArray(file.steps))
    throw Error('Choose a Tidebound route with a scene and stops.')
  const take = readTake(JSON.stringify(file.take), actors)
  if (file.steps.length !== take.cues.length) throw Error('Each shot needs exactly one stop.')
  file.steps.forEach((step, i) => {
    if (
      !exact(step, ['approach', 'choices']) ||
      !Number.isInteger(step.approach) ||
      step.approach < 0 ||
      step.approach > 2 ||
      !Array.isArray(step.choices) ||
      step.choices.length > 2
    )
      throw Error('Check the approach and replies at shot ' + (i + 1) + '.')
  })
  analyse(file.steps)
  return { format: file.format, take, steps: file.steps }
}

// Retain the identity of every explicit link when the time line is edited.
// If its destination was deleted, leave a visible repair instead of guessing.
export function changeOrder(story, i, action) {
  const { cues } = story.take,
    steps = story.steps
  const refs = new Map()
  for (const step of steps)
    for (const choice of step.choices) {
      if (choice.to) refs.set(choice, cues[choice.to - 1])
    }
  if (action === 'duplicate') {
    if (cues.length >= 32) return i
    cues.splice(i + 1, 0, { ...cues[i] })
    steps.splice(i + 1, 0, { ...blank(), approach: steps[i].approach })
    i++
  } else if (action === 'remove') {
    if (cues.length < 2) return i
    cues.splice(i, 1)
    steps.splice(i, 1)
    i = Math.min(i, cues.length - 1)
  } else {
    const next = i + (action === 'earlier' ? -1 : 1)
    if (next < 0 || next >= cues.length) return i
    for (const list of [cues, steps]) list.splice(next, 0, ...list.splice(i, 1))
    i = next
  }
  for (const [choice, cue] of refs) choice.to = cues.indexOf(cue) + 1 || -1
  return i
}
