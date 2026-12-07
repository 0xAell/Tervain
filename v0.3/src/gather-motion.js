// The traveler's Work clip reaches its lowest right-hand position at .5.
// Each cycle starts there, lifts through the loop boundary, then returns to contact.
const liftFractions = [.48, .61, .66, .43, .56];
export const gatherFollowThrough = .092;

export function gatherWorkPhase(progress, tool) {
  const lift = liftFractions[tool] ?? liftFractions[0];
  if (progress < lift) {
    const portion = progress / lift;
    return .5 + .5 * portion * (2 - portion);
  }
  const portion = (progress - lift) / (1 - lift);
  return .5 * portion * portion;
}
