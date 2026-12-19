// "The Six Shores". 6/8 at 60 dotted quarters per minute, in D minor.
// Each line gives a bass, the four open strings of the broken chord, then
// melody pairs in eighths. Zero in the melody is a breath.
const tune = [
  [38, [50, 57, 62, 65], []],
  [38, [48, 55, 62, 64], [0, 4.5, 62, 0.5, 65, 0.5, 67, 0.5]],

  [38, [50, 57, 62, 65], [69, 2.25, 74, 0.75, 72, 1.5, 69, 0.5, 67, 1]],
  [36, [53, 57, 60, 65], [69, 2, 65, 0.75, 64, 0.25, 60, 1.5, 0, 0.5, 62, 0.5, 64, 0.5]],
  [34, [50, 58, 62, 65], [65, 1.5, 67, 0.5, 69, 1, 70, 2.25, 69, 0.75]],
  [36, [48, 55, 60, 64], [67, 2.5, 64, 0.5, 62, 1.75, 0, 0.5, 64, 0.75]],

  [41, [50, 57, 60, 65], [65, 2, 69, 1, 74, 1.5, 76, 0.5, 77, 1]],
  [43, [48, 55, 60, 64], [76, 2, 74, 1, 72, 1.5, 69, 0.5, 67, 1]],
  [31, [50, 55, 58, 65], [69, 1.5, 70, 0.5, 67, 1, 65, 1.5, 64, 0.5, 62, 1]],
  [33, [52, 57, 61, 67], [64, 2.75, 61, 2, 0, 1.25]],

  [41, [48, 57, 60, 65], [72, 2, 69, 0.5, 72, 0.5, 77, 2, 76, 1]],
  [40, [48, 55, 60, 64], [76, 1.5, 74, 0.5, 72, 1, 67, 1.75, 0, 0.25, 69, 1]],
  [34, [50, 55, 58, 62], [70, 2, 69, 0.5, 70, 0.5, 74, 2.25, 72, 0.75]],
  [33, [50, 57, 62, 65], [69, 2.5, 0, 0.5, 65, 1, 69, 1, 74, 1]],
  [34, [50, 58, 62, 65], [77, 2, 76, 1, 74, 1.5, 72, 0.5, 70, 1]],
  [33, [52, 57, 61, 67], [76, 1.5, 74, 1, 73, 0.5, 69, 1.5, 67, 0.5, 64, 1]],

  [38, [50, 57, 62, 65], [69, 2, 72, 0.25, 74, 0.75, 72, 1.5, 69, 0.5, 67, 1]],
  [36, [53, 57, 60, 65], [69, 2, 65, 0.75, 64, 0.25, 60, 1.5, 0, 0.5, 62, 0.5, 64, 0.5]],
  [34, [50, 58, 62, 65], [65, 1.5, 67, 0.5, 69, 1, 70, 1.5, 72, 0.5, 74, 1]],
  [36, [48, 55, 60, 64], [67, 1.5, 72, 0.5, 74, 1, 76, 2.25, 79, 0.75]],
  [31, [50, 55, 58, 65], [77, 2, 74, 1, 72, 1.5, 74, 0.5, 70, 1]],
  [33, [52, 57, 61, 67], [69, 1.5, 67, 0.5, 64, 1, 61, 1.75, 0, 0.25, 64, 1]],
  [38, [50, 57, 62, 65], [62, 5.75, 0, 0.25]],
  [38, [50, 57, 62, 69], []],
]
export const BAR = 2
export const MEASURES = tune.length
export const PUZZLE = [74, 77, 81]

const colours = {
  heartland: ['whistle', 'lute'],
  fjord: ['fiddle', 'harp'],
  ember: ['viol', 'lute'],
  highland: ['whistle', 'harp'],
  desert: ['reed', 'lute'],
  fen: ['reed', 'harp'],
  isle: ['fiddle', 'glass'],
  sea: ['fiddle', 'lute'],
}
const rolls = [
  [0, 1, 2, 3, 1, 2],
  [0, 2, 1, 3, 2, 1],
  [0, 1, 3, 2, 1, 3],
  [0, 2, 3, 1, 2, 1],
]
const accents = [1, 0.55, 0.71, 0.88, 0.53, 0.64]

// The time line never restarts at a border. In a four-verse cycle the first
// statement gives way to broken chords, an answer, and scattered echoes.
export function arrange(bar, { biome, combat, night, sky } = {}, title = false) {
  const i = bar % MEASURES
  const verse = title ? 0 : Math.floor(bar / MEASURES) % 4
  const [bass, strings, line] = tune[i]
  const [solo, pick] = colours[sky ? 'highland' : biome] || colours.heartland
  const bridge = i >= 10 && i < 16
  const reprise = i >= 16 && i < 22
  const coda = i >= 22
  const sparse = !title && (night || verse === 1 || verse === 3)
  const voice = bridge ? (solo === 'fiddle' ? 'whistle' : 'fiddle') : solo
  const swell = (i < 2 ? 0.78 : bridge ? 1.08 : reprise ? 1.14 : 1) * (sparse ? 0.77 : 1)
  const notes = []
  function add(kind, key, at, duration, level, pan) {
    // A raised sixth over the plateau, a flattened second in the south.
    if (biome === 'highland' && key % 12 === 10) key++
    if (biome === 'desert' && key % 12 === 4 && bass !== 33) key--
    notes.push({ kind, key, at: at / 3, duration, level: level * swell, pan })
  }

  if (combat) {
    for (const beat of [0, 2, 3, 4.5, 5]) {
      add('viol', bass + (beat === 3 ? 12 : 0), beat, 0.28, beat % 3 ? 0.065 : 0.11, -0.16)
      add('drum', 0, beat, 0.33, beat % 3 ? 0.07 : 0.19, 0.04)
    }
    add('fiddle', strings[1], 0, 1.9, 0.05, 0.3)
    add('lute', strings[2], 0, 0.8, 0.072, -0.25)
    add('lute', strings[3], 3, 0.95, 0.06, -0.25)
    return notes
  }

  if (i === 23) {
    add('harp', 69, 0.1, 2.1, 0.055, -0.31)
    add('glass', 74, 0.62, 2.7, 0.038, 0.14)
    return notes
  }
  if (verse === 3 && i % 4 > 1 && !coda) return notes

  add('viol', bass, 0, coda ? 4.4 : 2.15, i < 2 ? 0.069 : 0.096, -0.09)
  if (!sparse || i % 2 === 0) {
    add('bow', strings[1], 0.08, coda ? 3.8 : 2.24, 0.043, 0.36)
    if (bridge || reprise || coda) add('bow', strings[2], 0.17, coda ? 4.2 : 2.32, 0.037, -0.4)
  }

  const roll = rolls[(i + verse) % rolls.length]
  for (let j = 0; j < 6; j++) {
    if ((sparse && j % 3 === 1) || (i === 9 && j > 3)) continue
    const tick = coda ? j * 0.27 : j + [0, 0.035, -0.009, 0.02, 0.018, -0.027][j]
    const key = coda ? [50, 57, 62, 65, 69, 74][j] : strings[roll[j]]
    add(pick, key, tick, coda ? 2.9 : 1.64, accents[j] * 0.103, -0.32)
  }

  if (!sparse || (night && verse === 0 && i % 4 < 2)) {
    let tick = 0
    for (let n = 0; n < line.length; n += 2) {
      const key = line[n]
      const length = line[n + 1]
      if (key) {
        const level = length < 0.75 ? 0.059 : tick === 0 ? 0.089 : 0.078
        const pitch = key - (voice === 'viol' || night || verse === 2 ? 12 : 0)
        add(voice, pitch, tick, length / 3 + 0.064, level, 0.1)
        if (reprise && length >= 1.5 && !night) add('reed', key - 12, tick + 0.04, length / 3, 0.035, -0.12)
      }
      tick += length
    }
  } else if (i % 2 === 0) {
    add('glass', strings[2] + 12, 3, 2.12, 0.031, 0.27)
  }

  if (title && bridge) {
    add('harp', strings[1] + 12, 1.5, 1.25, 0.049, 0.19)
    add('harp', strings[2] + 12, 4.5, 1.15, 0.058, 0.21)
  }
  if (reprise && !sparse) {
    // A quiet lower counterline rises into the last cadence.
    const reply = [
      [53, 57],
      [57, 60],
      [62, 65],
      [64, 67],
      [65, 62],
      [61, 57],
    ][i - 16]
    add('fiddle', reply[0], 0, 1.16, 0.046, 0.48)
    add('fiddle', reply[1], 3, 1.1, 0.04, 0.46)
  }

  // A second player answers from across the quay.
  if (!sparse && [0, 3, 5, 9, 11, 13].includes(i)) {
    const answer = i === 9 ? [76, 73, 69] : [strings[3] + 12, strings[2] + 12, strings[1] + 12]
    answer.forEach((key, n) => add('harp', key, (i ? 3.5 : 0.15) + 0.75 * n, 1.7, 0.049 - n * 0.005, 0.42))
  }
  if (!sparse && !coda && (bridge || reprise || biome === 'ember' || biome === 'sea' || (title && i >= 6))) {
    add('drum', 0, 0, 0.43, i === 16 ? 0.181 : 0.145, 0.015)
    add('drum', 0, 3, 0.27, 0.064, -0.08)
    if (reprise || i === 15) add('drum', 0, 5.5, 0.18, 0.042, 0.13)
  }
  return notes
}
