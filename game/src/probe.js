// Parachute probes: released from the belly pod, they fall slowly and
// drift with the storm outflow, so a good drop is aimed upwind of the
// ring. Scored as they cross the ring's altitude plane.
import { WORLD } from "./config.js";
import { dist2d } from "./random.js";

export function dropProbe(plane) {
  return {
    x: plane.x, y: plane.y, alt: plane.alt - 6,
    vx: Math.sin(plane.hdg) * plane.spd * 0.55,
    vy: Math.cos(plane.hdg) * plane.spd * 0.55,
    fall: 4, scored: false, hit: false, accuracy: 0, age: 0,
  };
}

// Returns "hit" | "miss" on the step the probe crosses the ring plane.
export function stepProbe(p, dt) {
  p.age += dt;
  const drag = Math.exp(-dt * 0.55);
  p.vx = p.vx * drag + WORLD.wind.x * (1 - drag);
  p.vy = p.vy * drag + WORLD.wind.y * (1 - drag);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.fall = Math.min(23, p.fall + dt * 13); // canopy opens, then steady sink
  const prevAlt = p.alt;
  p.alt -= p.fall * dt;
  if (!p.scored && prevAlt > WORLD.ring.alt && p.alt <= WORLD.ring.alt) {
    p.scored = true;
    const d = dist2d(p.x, p.y, WORLD.ring.x, WORLD.ring.y);
    p.accuracy = Math.max(0, Math.round(100 * (1 - d / (WORLD.ring.radius * 2.4))));
    p.hit = d <= WORLD.ring.radius;
    return p.hit ? "hit" : "miss";
  }
  return null;
}

export const probeDone = (p) => p.alt <= 0 || p.age > 90;
