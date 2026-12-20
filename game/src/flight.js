// Flight model and sortie rules. Pure simulation, no drawing: the node
// smoke test flies this exact code headlessly to prove each sortie can
// be won by flying it and lost by doing nothing.
import { PLANE, SORTIES, WORLD } from "./config.js";
import { clamp, dist2d } from "./random.js";
import { downdraftAt, frontYAt, hailAt, inDataBand, turbulenceAt, updraftAt } from "./storm.js";
import { dropProbe, probeDone, stepProbe } from "./probe.js";

export function newSortie(id) {
  const def = SORTIES[id - 1];
  const starts = {
    1: { x: 650, y: 1850, alt: 1380, hdg: 0.55, spd: 60 },
    2: { x: 700, y: 2300, alt: 1150, hdg: 0.62, spd: 62 },
    3: { x: -430, y: 920, alt: 400, hdg: 3.55, spd: 56 },
  };
  const s = starts[id];
  return {
    sortie: id, def, time: 0, clock: def.clock, status: "flying",
    endTitle: "", endLine: "",
    plane: {
      ...s, throttle: 0.62, bank: 0, pitch: 0, vspeed: 0,
      fuel: 100, hull: 100, grounded: false, shake: 0,
    },
    probesLeft: PLANE.probes, probesHit: 0, bestAccuracy: 0, probes: [],
    data: 0, dropCooldown: 0, message: def.brief, messageTime: 6,
    gust: 0, inHail: 0, lift: 0, frontY: frontYAt(0, def.clock),
    landed: false, score: 0,
  };
}

function end(state, won, title, line) {
  state.status = won ? "won" : "lost";
  state.endTitle = title;
  state.endLine = line;
  const p = state.plane;
  state.score = Math.round(
    state.probesHit * 300 + state.data * 6 + state.bestAccuracy * 2 +
    (won ? 500 + Math.max(0, state.clock - state.time) * 4 : 0) +
    p.hull * 1.5 + p.fuel);
}

export function step(state, input, dt) {
  if (state.status !== "flying") return [];
  const events = [];
  const p = state.plane;
  state.time += dt;
  state.dropCooldown = Math.max(0, state.dropCooldown - dt);
  state.messageTime = Math.max(0, state.messageTime - dt);

  // Throttle and speed: the aircraft chases its throttle speed, and
  // climbing bleeds speed while diving buys it back.
  p.throttle = clamp(p.throttle + (input.throttle || 0) * dt * 0.55, 0, 1);
  const target = p.grounded ? p.throttle * 46 : PLANE.minSpeed + p.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  p.spd += clamp(target - p.spd, -14 * dt, 11 * dt) - (input.pitch || 0) * 7 * dt;
  p.spd = clamp(p.spd, p.grounded ? 0 : 12, 118);

  // Banked turns: turn rate fades at low speed, bank is what you see.
  const authority = clamp((p.spd - 20) / 34, 0.25, 1);
  p.bank += ((input.turn || 0) * 0.85 - p.bank) * Math.min(1, dt * 4.5);
  p.hdg += p.bank * PLANE.turnRate * authority * dt;
  p.pitch += ((input.pitch || 0) - p.pitch) * Math.min(1, dt * 4);

  // Vertical: pitch command, stall sink, storm lift and rain downdraft.
  const lift = updraftAt(p.x, p.y, p.alt);
  const down = downdraftAt(p.x, p.y);
  const stalled = p.spd < PLANE.stallSpeed && !p.grounded;
  let vs = p.pitch * PLANE.climbRate * authority + lift * 21 - down * 13;
  if (stalled) vs -= (PLANE.stallSpeed - p.spd) * 0.85;
  p.vspeed += (vs - p.vspeed) * Math.min(1, dt * 2.6);
  state.lift = lift;
  state.gust = turbulenceAt(p.x, p.y, p.alt);
  p.shake = state.gust * (0.6 + 0.4 * Math.sin(state.time * 31)) + (stalled ? 0.35 : 0);

  p.x += Math.sin(p.hdg) * p.spd * dt + WORLD.wind.x * state.gust * 0.22 * dt;
  p.y += Math.cos(p.hdg) * p.spd * dt + WORLD.wind.y * state.gust * 0.22 * dt;
  p.alt += p.vspeed * dt;
  p.alt = Math.min(p.alt, PLANE.maxAlt);

  // Fuel burns with throttle; a low pass over the strip refuels.
  p.fuel = Math.max(0, p.fuel - PLANE.fuelBurn * (0.35 + p.throttle) * dt * 1.0);
  const overStrip = Math.abs(p.x - WORLD.strip.x) < 130 && Math.abs(p.y - WORLD.strip.y) < 420;
  if (overStrip && p.alt < 130 && p.alt > 4 && state.sortie !== 3) {
    if (p.fuel < 99) { p.fuel = Math.min(100, p.fuel + 26 * dt); events.push("refuel"); }
  }
  if (p.fuel <= 0) { p.throttle = 0; if (p.spd > 40) p.spd -= 6 * dt; }

  // Hail: data only inside the core and the band; hull pays everywhere.
  const hail = hailAt(p.x, p.y, p.alt);
  state.inHail = hail;
  if (hail > 0.12) {
    p.hull -= hail * 1.55 * dt;
    if (state.sortie === 2 && inDataBand(p.alt)) {
      state.data = Math.min(100, state.data + hail * 4.6 * dt);
    }
    if ((state.time * 7) % 1 < dt * 7) events.push("hailhit");
  }

  // Probes.
  if (input.drop && state.sortie === 1 && state.probesLeft > 0 && state.dropCooldown <= 0) {
    state.probes.push(dropProbe(p));
    state.probesLeft--; state.dropCooldown = 1.1;
    events.push("drop");
    state.message = `Probe away — ${state.probesLeft} left in the pod`;
    state.messageTime = 3;
  }
  for (const probe of state.probes) {
    const verdict = stepProbe(probe, dt);
    if (verdict === "hit") {
      state.probesHit++;
      state.bestAccuracy = Math.max(state.bestAccuracy, probe.accuracy);
      state.message = `Probe through the ring — accuracy ${probe.accuracy}% (${state.probesHit}/${PLANE.probesNeeded})`;
      state.messageTime = 4; events.push("hit");
    } else if (verdict === "miss") {
      state.message = `Probe missed the ring — accuracy ${probe.accuracy}%`;
      state.messageTime = 4; events.push("miss");
    }
  }
  state.probes = state.probes.filter((probe) => !probeDone(probe));

  // Ground contact: a landing on the strip, or a crash anywhere else.
  if (p.alt <= 0) {
    p.alt = 0;
    const onStrip = Math.abs(p.x - WORLD.strip.x) < WORLD.strip.width + 20 &&
      Math.abs(p.y - WORLD.strip.y) < WORLD.strip.length / 2;
    const aligned = Math.abs(Math.sin(p.hdg)) < 0.5;
    if (onStrip && aligned && p.vspeed > -11 && p.spd < 78) {
      p.grounded = true;
      p.spd = Math.max(0, p.spd - (input.brake ? 26 : 9) * dt);
      p.x += Math.sin(p.hdg) * p.spd * dt;
      p.y += Math.cos(p.hdg) * p.spd * dt;
      if (state.sortie === 3 && p.spd < 2.5) {
        state.landed = true;
        end(state, true, "STRIP REACHED", "Stopped on the dirt with the front still short of the fence.");
        events.push("win");
        return events;
      }
      if (p.spd > 42 && p.throttle > 0.55) { p.grounded = false; p.alt = 3; p.vspeed = 4; }
    } else if (!p.grounded) {
      p.hull = 0;
      end(state, false, "CRASHED", onStrip ? "Came in too hot or crooked for the dirt strip." : "The farmland is not a runway.");
      events.push("crash");
      return events;
    }
  } else {
    p.grounded = false;
  }

  // Sortie verdicts.
  if (p.hull <= 0) {
    end(state, false, "HULL LOST", "The cell chewed through the airframe.");
    events.push("crash");
  } else if (state.sortie === 1 && state.probesHit >= PLANE.probesNeeded) {
    end(state, true, "DATA SECURED", "Three probes rode the updraft. The cell can collapse now.");
    events.push("win");
  } else if (state.sortie === 1 && state.probesLeft === 0 && state.probes.length === 0) {
    end(state, false, "PROBES SPENT", "The pod is empty and the ring never got its three.");
    events.push("lose");
  } else if (state.sortie === 2 && state.data >= 100) {
    end(state, true, "TRANSECT COMPLETE", "A full hail core on tape, and the wings still attached.");
    events.push("win");
  } else if (state.sortie === 3) {
    state.frontY = frontYAt(state.time, state.clock);
    if (state.frontY <= 0) {
      end(state, false, "FRONT CLOSED THE STRIP", "Dust over the fence line. Nobody lands in that.");
      events.push("lose");
    }
  }
  if (state.status === "flying" && state.time >= state.clock) {
    const titles = { 1: "CELL COLLAPSED", 2: "DATA WINDOW CLOSED", 3: "FRONT CLOSED THE STRIP" };
    end(state, false, titles[state.sortie], "The storm kept its own schedule.");
    events.push("lose");
  }
  return events;
}

export const headingDeg = (hdg) => ((Math.round(hdg * 180 / Math.PI) % 360) + 360) % 360;
export const distToRing = (p) => dist2d(p.x, p.y, WORLD.ring.x, WORLD.ring.y);
