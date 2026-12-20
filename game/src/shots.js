// Deterministic screenshot staging: ?shot=probe|hail|front|result&seed=7
// places the real simulation in a representative moment of each sortie —
// same state, same frame, every run. Nothing here draws or fakes a HUD.
import { newSortie } from "./flight.js";

export function stageShot(name) {
  if (name === "probe") {
    const s = newSortie(1);
    Object.assign(s.plane, {
      x: 430, y: 1920, alt: 1460, hdg: 0.62, spd: 57, throttle: 0.6,
      bank: 0.52, pitch: 0.12, vspeed: 9, fuel: 78, hull: 92, shake: 0.4,
    });
    s.time = 21.1; // a lightning slot, bolt over the rain shaft
    s.probesHit = 1; s.probesLeft = 3; s.bestAccuracy = 84;
    s.gust = 0.58; s.lift = 0.72; s.inHail = 0.1;
    s.probes = [{
      x: 1020, y: 2720, alt: 1360, vx: 14, vy: -6, fall: 16,
      scored: false, hit: false, accuracy: 0, age: 4.2,
    }];
    s.message = "Probe away — drifting with the outflow, 3 left in the pod";
    s.messageTime = 4;
    return s;
  }
  if (name === "hail") {
    const s = newSortie(2);
    Object.assign(s.plane, {
      x: 1180, y: 2920, alt: 1150, hdg: 0.58, spd: 64, throttle: 0.72,
      bank: -0.42, pitch: 0.05, vspeed: 3, fuel: 64, hull: 71, shake: 0.75,
    });
    s.time = 35.12;
    s.data = 46; s.gust = 0.82; s.lift = 0.45; s.inHail = 0.88;
    s.message = "Inside the core — hold the band, watch the hull";
    s.messageTime = 4;
    return s;
  }
  if (name === "front") {
    const s = newSortie(3);
    Object.assign(s.plane, {
      x: 8, y: -730, alt: 118, hdg: 0.03, spd: 38, throttle: 0.3,
      bank: 0.12, pitch: -0.2, vspeed: -5, fuel: 38, hull: 88, shake: 0.34,
    });
    s.time = 36; // FRONT 0:49 on the clock strip
    s.frontY = 540; // wall already over the far end, shadow on the strip
    s.gust = 0.44;
    s.message = "Strip ahead — dust wall behind it, land now";
    s.messageTime = 4;
    return s;
  }
  if (name === "result") {
    const s = newSortie(1);
    Object.assign(s.plane, {
      x: 260, y: 1420, alt: 1020, hdg: 0.72, spd: 61, throttle: 0.58,
      bank: -0.3, pitch: 0.04, vspeed: 1, fuel: 57, hull: 84, shake: 0.12,
    });
    s.time = 61;
    s.status = "won";
    s.endTitle = "DATA SECURED";
    s.endLine = "Three probes rode the updraft. The cell can collapse now.";
    s.probesHit = 3; s.probesLeft = 2; s.bestAccuracy = 87; s.score = 2846;
    s.gust = 0.18;
    return s;
  }
  return null;
}
