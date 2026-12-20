// The supercell as a physical object: an updraft column under the ring,
// a hail core that pays data and charges hull, a rain shaft that pushes
// the aircraft down, and a gust front that walks toward the strip.
import { WORLD } from "./config.js";
import { clamp, dist2d, hash2 } from "./random.js";

// 0..1 strength of the updraft column at a point (strongest at the ring).
export function updraftAt(x, y, alt) {
  const d = dist2d(x, y, WORLD.ring.x, WORLD.ring.y);
  const core = clamp(1 - d / 720, 0, 1);
  const band = clamp(1 - Math.abs(alt - WORLD.ring.alt) / 1500, 0.25, 1);
  return core * core * band;
}

// 0..1 hail intensity; only the core, only in the data band pays out.
export function hailAt(x, y, alt) {
  const h = WORLD.hailCore;
  const d = dist2d(x, y, h.x, h.y);
  const core = clamp(1 - d / h.radius, 0, 1);
  const inBand = alt >= h.altLo && alt <= h.altHi ? 1 : 0.35;
  return core * inBand;
}

export function inDataBand(alt) {
  return alt >= WORLD.hailCore.altLo && alt <= WORLD.hailCore.altHi;
}

// Downdraft strength inside the slanted rain shaft.
export function downdraftAt(x, y) {
  const r = WORLD.rainZone;
  const d = dist2d(x, y, r.x, r.y);
  return clamp(1 - d / r.radius, 0, 1);
}

// Turbulence grows toward the core and inside the hail shaft.
export function turbulenceAt(x, y, alt) {
  return clamp(updraftAt(x, y, alt) * 0.9 + hailAt(x, y, alt) * 0.7, 0, 1);
}

// The gust front is a line south of the cell walking toward the strip.
// frontY starts far north and decreases; it reaches the strip at 0.
export function frontYAt(elapsed, clock) {
  const t = clamp(elapsed / clock, 0, 1);
  return 2600 * (1 - t) - 60;
}

// Deterministic lightning: a strike every ~7 s, jagged by hash.
export function lightningAt(time) {
  const slot = Math.floor(time / 7);
  const phase = time - slot * 7;
  if (phase > 0.22) return null;
  const seedX = hash2(slot, 41, 7);
  const points = [];
  let x = -0.55 + seedX * 1.1;
  for (let i = 0; i <= 7; i++) {
    points.push({ fx: x, fy: i / 7 });
    x += (hash2(slot, i, 9) - 0.5) * 0.16;
  }
  return { points, strength: 1 - phase / 0.22, slot };
}
