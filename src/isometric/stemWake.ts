// Measure contact along a travelled segment. No pointer intent, rendering
// clock, saved state or camera coordinates enter the simulation.
export interface Passage {
  x: number;
  z: number;
  time: number;
  mounted: boolean;
}
export interface Contact {
  born: number;
  pressure: number;
}
export interface Sweep {
  from: Passage;
  dx: number;
  dz: number;
  length2: number;
  dt: number;
  radius: number;
  force: number;
}

export function brush(from?: Passage, to?: Passage): Sweep | undefined {
  if (!from || !to) return;
  const dt = to.time - from.time;
  if (!(dt > 0 && dt <= 0.2)) return;
  const dx = to.x - from.x,
    dz = to.z - from.z,
    length2 = dx * dx + dz * dz;
  const speed = Math.sqrt(length2) / dt;
  if (!(speed >= 0.05 && speed <= 22)) return;
  return {
    from,
    dx,
    dz,
    length2,
    dt,
    radius: to.mounted ? 1.94 : 1.42,
    force: Math.min(1, (to.mounted ? 0.85 : 0.57) + speed * 0.04),
  };
}

export function touch(x: number, z: number, line: Sweep): Contact | undefined {
  const { from, dx, dz, length2, dt, radius, force } = line;
  const rx = x - from.x,
    rz = z - from.z;
  const t = Math.min(1, (rx * dx + rz * dz) / length2);
  // Once past a root, let it rebound instead of pressing it on every frame.
  if (t < 0) return;
  const d2 = (rx - t * dx) ** 2 + (rz - t * dz) ** 2;
  const falloff = 1 - d2 / (radius * radius);
  if (falloff <= 0) return;
  // Ground +x points right, +z points left. Project the normal to push
  // stems outwards. A head-on brush bends along the direction of travel.
  const normal = ((rx * dz - rz * dx) * (dx + dz)) / length2;
  const sign = Math.abs(normal) > 0.04 ? Math.sign(normal) : dx >= dz ? 1 : -1;
  return { born: from.time + t * dt, pressure: sign * force * falloff * falloff };
}

export function bendAt(contact: Contact | undefined, time: number) {
  if (!contact) return 0;
  const age = time - contact.born;
  if (age < 0 || age >= 1) return 0;
  return contact.pressure * Math.exp(-4.4 * age) * Math.cos(age * 6.8) * (1 - age * age);
}
