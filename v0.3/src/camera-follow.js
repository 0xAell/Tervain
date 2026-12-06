// Critically damped follow with a goal that moves linearly between frame samples.
// Keep velocity through a turn so the camera can slow down before changing direction.
export function followCamera(target, velocity, previousGoal, goal, dt, verticalRate) {
  if (dt <= 0) {
    target.copy(goal);
    velocity.set(0, 0, 0);
  } else {
    for (const axis of ['x', 'y', 'z']) {
      const rate = axis === 'y' ? verticalRate : 12;
      const goalSpeed = (goal[axis] - previousGoal[axis]) / dt;
      const travelLag = 2 * goalSpeed / rate;
      const offset = target[axis] - previousGoal[axis] + travelLag;
      const speed = velocity[axis] - goalSpeed;
      const slope = speed + rate * offset;
      const decay = Math.exp(-rate * dt);
      target[axis] = goal[axis] - travelLag + (offset + slope * dt) * decay;
      velocity[axis] = goalSpeed + (speed - rate * slope * dt) * decay;
    }
  }
  previousGoal.copy(goal);
}
