// The shipwright and the movement controller use the same deck plan.
// +Z is the bow. The gangway meets the straight middle of either side.
export const DECK = {
  sea: { hw: 3.1, hd: 14.6, beam: 3.6, half: 16, cabin: -12.6, keel: 3.35, ends: 0.82 },
  sky: { hw: 2.2, hd: 7.6, beam: 2.5, half: 8.5, cabin: -4.8, keel: 1.64, ends: 0.77 },
}

export function beamAt(deck, z) {
  const t = Math.min(1, Math.abs(z) / deck.half)
  const pinch = z > 0 ? Math.max(0, (t - 0.42) / 0.58) ** 2 * 0.959 : (1 - deck.ends) * t ** 3
  return deck.beam * (1 - pinch)
}

export function standingWidth(deck, z) {
  return Math.max(0.12, Math.min(deck.hw, beamAt(deck, z) - 0.3))
}

// Rotation order YXZ, matching the view. Roll and pitch lift the bow
// and gunwales by different amounts as the ship turns and heels.
export function heightOn(v, x, z) {
  return v.y + 0.038 + x * Math.sin(v.roll) * Math.cos(v.pitch) - z * Math.sin(v.pitch)
}
