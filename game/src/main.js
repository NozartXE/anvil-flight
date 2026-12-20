// ANVIL entry point: wires input, simulation, renderer, HUD and audio
// into one loop. With ?shot=… it stages a frozen deterministic frame for
// screenshots instead of flying.
import { buildTerrain } from "./terrain.js";
import { newSortie, step } from "./flight.js";
import { render } from "./render.js";
import { drawHud } from "./hud.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { stageShot } from "./shots.js";
import { lightningAt } from "./storm.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const terrain = buildTerrain(seed);
const shotName = params.get("shot");

if (shotName) {
  const state = stageShot(shotName) || newSortie(1);
  render(ctx, state, terrain);
  drawHud(ctx, state);
  document.title = `ANVIL — ${shotName}`;
} else {
  const input = createInput(canvas);
  const audio = createAudio();
  let state = newSortie(1);
  let last = performance.now();
  let lastBoltSlot = -1;
  addEventListener("pointerdown", () => audio.unlock(), { once: true });
  addEventListener("keydown", () => audio.unlock(), { once: true });

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.take("Digit1")) state = newSortie(1);
    if (input.take("Digit2")) state = newSortie(2);
    if (input.take("Digit3")) state = newSortie(3);
    if (input.take("KeyR")) state = newSortie(state.sortie);
    if (input.take("KeyM")) audio.toggleMute();
    const events = step(state, input.read(), dt);
    for (const e of events) audio.event(e);
    const bolt = lightningAt(state.time);
    if (bolt && bolt.slot !== lastBoltSlot) {
      lastBoltSlot = bolt.slot;
      setTimeout(() => audio.event("thunder"), 650);
    }
    audio.update(state);
    render(ctx, state, terrain);
    drawHud(ctx, state);
    input.clearFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
