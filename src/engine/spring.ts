export interface Spring2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function createSpring2D(x = 0, y = 0): Spring2D {
  return { x, y, vx: 0, vy: 0 };
}

/**
 * Critically/under-damped second-order spring update for smooth, weighty parallax drift.
 * Clamps dt so tab-switching never destabilizes the spring.
 */
export function stepSpring2D(
  spring: Spring2D,
  targetX: number,
  targetY: number,
  dt: number,
  stiffness = 24,
  damping = 9.5,
): Spring2D {
  const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
  const ax = (targetX - spring.x) * stiffness - spring.vx * damping;
  const ay = (targetY - spring.y) * stiffness - spring.vy * damping;

  spring.vx += ax * safeDt;
  spring.vy += ay * safeDt;
  spring.x += spring.vx * safeDt;
  spring.y += spring.vy * safeDt;

  return spring;
}

/**
 * Frame-rate independent exponential damping.
 */
export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = Math.min(Math.max(dt, 0), 0.1);
  return current + (target - current) * (1 - Math.exp(-lambda * safeDt));
}
