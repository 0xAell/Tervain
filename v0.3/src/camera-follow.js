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


// Ease toward a short lead based on actual movement, including when a route bends.
export function leadCamera(lead, previous, traveler, dt, active) {
  if (dt <= 0 || !active) {
    lead.set(0, 0, 0);
  } else {
    const x = traveler.x - previous.x, z = traveler.z - previous.z;
    const distance = Math.hypot(x, z);
    const scale = distance > 0 ? Math.min(.19 / dt, .82 / distance) : 0;
    const blend = 1 - Math.exp(-9 * dt);
    lead.x += (x * scale - lead.x) * blend;
    lead.z += (z * scale - lead.z) * blend;
  }
  previous.copy(traveler);
}
