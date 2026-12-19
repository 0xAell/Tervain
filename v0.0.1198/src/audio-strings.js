// A plucked string excites many modes at once. The pick position selects
// which harmonics ring, stiffness pulls the upper partials a little sharp
// and each mode has its own decay. The two-pole recurrence avoids a sine
// or exponential per sample. The resulting soundboard is reused by pitch.
const RATE = 24000

function ring(data, hz, level, decay, onset = 0) {
  const phase = (2 * Math.PI * hz) / RATE
  const radius = Math.exp(-1 / (decay * RATE))
  const feedback = 2 * radius * Math.cos(phase)
  const damping = radius * radius
  let previous = 0
  let value = level * Math.sin(phase)
  const end = Math.min(data.length, Math.ceil(onset + 7 * decay * RATE))
  for (let i = onset; i < end; i++) {
    data[i] += value
    const next = feedback * value - damping * previous
    previous = value
    value = next
  }
}

export function pluckedString(ctx, fundamental, harp, random) {
  const buf = ctx.createBuffer(1, RATE * 3, RATE)
  const data = buf.getChannelData(0)
  const pick = (harp ? 0.22 : 0.138) + 0.035 * random()
  const loss = harp ? 0.67 : 0.44
  for (let n = 1; n <= 18; n++) {
    const hz = fundamental * n * Math.sqrt(1 + 0.000067 * n * n)
    if (hz > RATE * 0.41) break
    const weight = Math.sin(Math.PI * n * pick) / n ** (harp ? 1.58 : 1.12)
    const decay = loss / (0.93 + 0.077 * n ** 1.62)
    ring(data, hz, weight, decay)
    // The second string of a course has its own tuning and pickup time.
    if (n < 6) ring(data, hz * 1.0028, weight * 0.41, decay * 0.86, 57)
  }
  for (const [frequency, level] of [
    [108, 0.083],
    [202, 0.076],
    [430, 0.038],
    [930, 0.017],
  ]) {
    ring(data, frequency, level, 0.042)
  }
  for (let i = 0; i < 510; i++) data[i] += (random() - 0.5) * 0.105 * (1 - i / 510) ** 2
  for (let i = 0; i < 57; i++) data[i] *= i / 57
  for (let i = 0; i < 124; i++) data[data.length - i - 1] *= i / 124
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  for (let i = 0; i < data.length; i++) data[i] /= peak
  return buf
}
