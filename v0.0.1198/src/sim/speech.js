// Caption timing, in seconds. Vowels open the mouth, lip closures and
// punctuation leave room to breathe. No recording or speech service is used.
const softStop = ',:;—–、，'
const fullStop = '.!?…！？。'
const spaces = ' \t\n\r '
const mute = 'bmpбмп'
const vowels = 'aeiouyáéíóúüàèöøåôâаоуыэяёюие'
const limit = (n) => Math.max(0, Math.min(1, n))
const smooth = (n) => n * n * (3 - 2 * n)

export function scoreLine({ line, seconds, brows, eyes, jaw }) {
  const letters = line.toLowerCase()
  const beats = [],
    breaks = []
  let weight = 0,
    start = true
  for (let i = 0; i < letters.length; i++) {
    const c = letters[i]
    const stop = fullStop.includes(c) ? 5.1 : softStop.includes(c) ? 3.4 : 0
    const space = spaces.includes(c),
      vowel = vowels.includes(c)
    const length = stop || (space ? 0.78 : vowel ? 1.28 : 0.75)
    const center = weight + length / 2
    if (stop) {
      breaks.push(center)
      start = true
    } else if (!space) {
      const shut = mute.includes(c)
      // A short bridge between sounds keeps adjacent vowels in one stroke.
      const open = shut ? 0 : vowel ? ('aáаяoо'.includes(c) ? 1 : 0.8) : 0.29
      beats.push({ at: center, open, accent: start ? 1 : 0 })
      start = false
    } else start = true
    weight += length
  }
  const hold = Math.min(0.17, seconds * 0.11)
  const pace = (seconds - 2 * hold) / Math.max(1, weight)
  const convert = (t) => hold + t * pace
  for (const beat of beats) beat.at = convert(beat.at)
  const blinks = []
  for (let time = 2.32; time < seconds - 0.22; time += 3.55) {
    let when = time
    for (const point of breaks) {
      const gap = convert(point)
      if (Math.abs(gap - time) < 0.64 && gap < seconds - 0.22) {
        when = gap
        break
      }
    }
    blinks.push(when)
  }
  return { beats, blinks, seconds, brows, eyes, jaw, pace }
}

// Hand-authored lines have directed timing. Give the other caption cards
// a conservative reading time and the same rests between words.
export function scoreCaption(line, authored) {
  if (authored) return scoreLine(authored)
  return scoreLine({
    line,
    seconds: Math.min(18, Math.max(1.8, 1 + line.length * 0.057)),
    brows: 0.1,
    eyes: 1,
    jaw: 0.74,
  })
}

// Pure sampling also works backwards in the studio. Bound articulation
// speed on dense cards and cap each pulse on unusually slow lines.
export function phraseAt(track, time) {
  const { seconds, beats, blinks, pace } = track
  const t = Math.min(seconds, Math.max(0, time))
  const span = Math.max(0.082, Math.min(0.22, pace * 1.48))
  let lo = 0,
    hi = beats.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (beats[mid].at < t - 0.28) lo = mid + 1
    else hi = mid
  }
  let speech = 0,
    beat = 0
  for (let i = lo; i < beats.length; i++) {
    const d = beats[i].at - t
    if (d > 0.28) break
    const dist = Math.abs(d)
    if (dist < span) speech = Math.max(speech, beats[i].open * smooth(1 - dist / span))
    if (beats[i].accent) beat = Math.max(beat, smooth(1 - dist / 0.28))
  }
  const on = smooth(limit(Math.min(t, seconds - t) / 0.14))
  let lids = 1
  for (const blink of blinks) {
    const d = t - blink
    const open = smooth(limit(Math.abs(d) / (d < 0 ? 0.065 : 0.118)))
    lids = Math.min(lids, 0.08 + 0.92 * open)
  }
  return {
    jaw: track.jaw * speech * on,
    eyes: track.eyes * lids,
    brows: track.brows + (1 - Math.abs(track.brows)) * 0.14 * beat * on,
    beat: beat * on,
  }
}

// Ten-thousandths avoid drift when passing weights through JSON and Wasm.
// Blender is one-indexed. Frame 1 corresponds to t=0. The last sample rests.
export function lineKeys(track) {
  const frames = [],
    fps = 24
  for (let i = 0; i <= Math.ceil(track.seconds * fps); i++) {
    const pose = phraseAt(track, i / fps)
    frames.push([
      Math.round(pose.brows * 10000) || 0,
      Math.round(pose.eyes * 10000),
      Math.round(pose.jaw * 10000),
    ])
  }
  return { format: 'tervain.face/1', fps, frames }
}
