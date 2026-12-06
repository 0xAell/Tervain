export const interiorFloor = (room) => room === 2 ? 'stone' : 'wood';

export function footSurface(core, { x, z, built, room }) {
  if (room >= 0) return interiorFloor(room);
  if (built && core.DeckAt(x, z)) return 'wood';
  const bank = core.Bank(x, z);
  const track = Math.abs(z - (0.45 * Math.sin(x * 0.57) + 0.55));
  const pavedApproach = (x >= -16 && x <= -3.05) || (x >= 6.55 && x <= 13.3);
  if (pavedApproach && bank > 1.05 && track <= 0.52) return 'stone';
  return bank < 1.42 || track < 0.74 ? 'earth' : 'grass';
}
