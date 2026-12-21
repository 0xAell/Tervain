/** Flat-ground driving rules shared by Bellwether Vale, its port tests and the Jillclimb replay. */
export const RIDE = {
  /** Walking and galloping pace, and the slow back-up when steered straight behind (m/s). */
  walk: 2.1, run: 6.2, back: 0.9,
  /** Speeding up and slowing down (m/s²): it gathers itself, and pulls up a little quicker. */
  accel: 3.4, brake: 6.5,
  /** Most it can turn (rad/s): sharp from a standstill, wide at a gallop. */
  turnStill: 2.4, turnRun: 1.15,
  /** Input this far behind the deer's facing (rad) backs it up instead of turning it round. */
  backCone: 2.5,
  /** How far the rider leans into a turn (rad per rad/s × m/s), and at most. */
  lean: 0.045, leanMax: 0.24,
} as const;

/** Gallop stamina: drains while galloping, recovers walking or standing; spent, the deer will not gallop until `resume`. */
export const MOUNT_STAMINA = { max: 100, drain: 10, recover: 15, spent: 4, resume: 30 } as const;

export interface RideMotion { speed: number; yaw: number }

/**
 * One step of the reins. `dirX/dirZ` is the wanted way of travel (unit), `mag` how hard it is pushed. The deer turns
 * toward it at a bounded rate and speeds up or slows down toward its pace; steered straight behind it backs up slowly.
 */
export function steerMount(state: RideMotion, dirX: number, dirZ: number, mag: number, gallop: boolean, dt: number): RideMotion & { turn: number } {
  let target = 0, turn = 0;
  const pace = Math.min(1, Math.abs(state.speed) / RIDE.run);
  const maxTurn = (RIDE.turnStill + (RIDE.turnRun - RIDE.turnStill) * pace) * dt;
  if (mag > 0.05) {
    const wanted = Math.atan2(dirX, dirZ);
    const angle = Math.atan2(Math.sin(wanted - state.yaw), Math.cos(wanted - state.yaw));
    // The signed half-turn can flip across the float/double boundary. Break
    // that tie toward positive yaw. Near a standstill the back-up rule wins.
    const diff = Math.abs(angle) >= Math.PI - 0.00001 ? Math.PI : angle;
    if (Math.abs(diff) > RIDE.backCone && state.speed < 0.5) target = -RIDE.back * mag;
    else {
      turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
      target = (gallop ? RIDE.run : RIDE.walk) * mag * Math.max(0.25, Math.cos(diff));
    }
  }
  const rising = Math.abs(target) > Math.abs(state.speed) && Math.sign(target) !== -Math.sign(state.speed);
  const rate = (rising ? RIDE.accel : RIDE.brake) * dt;
  const speed = state.speed + Math.max(-rate, Math.min(rate, target - state.speed));
  const yaw = Math.atan2(Math.sin(state.yaw + turn), Math.cos(state.yaw + turn));
  return { speed, yaw, turn: dt > 0 ? turn / dt : 0 };
}

/** A threshold tie counts as walking. At 120 Hz a float and a double can
 * straddle 2.4 m/s by under 0.00001 m/s and flip a whole frame of stamina. */
export function isGalloping(requested: boolean, speed: number): boolean {
  return requested && speed - (RIDE.walk + 0.3) > 0.00001;
}

/** The gallop stamina after one step: drained galloping, recovering otherwise. */
export function mountStaminaStep(stamina: number, galloping: boolean, dt: number): number {
  return galloping ? Math.max(0, stamina - MOUNT_STAMINA.drain * dt) : Math.min(MOUNT_STAMINA.max, stamina + MOUNT_STAMINA.recover * dt);
}
