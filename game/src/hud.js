// Instruments and mission furniture: big ALT/SPD/HDG readouts, fuel,
// hull and probe gauges, the storm clock, a radar minimap of the cell,
// and the result panel kept small and high so the aircraft stays visible.
import { PLANE, VIEW, WORLD } from "./config.js";
import { clamp } from "./random.js";
import { headingDeg } from "./flight.js";

const { w: W, h: H } = VIEW;
const INK = "#f2f4ec";
const AMBER = "#ffb040";

function panel(ctx, x, y, w, h, alpha = 0.58) {
  ctx.fillStyle = `rgba(18,28,34,${alpha})`;
  ctx.strokeStyle = "rgba(190,214,214,0.4)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
}

function gauge(ctx, x, y, w, label, value, color, text) {
  ctx.fillStyle = "rgba(226,236,232,0.85)";
  ctx.font = "700 10px system-ui, sans-serif";
  ctx.fillText(label, x, y + 9);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x + 44, y, w, 10, 4); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x + 44, y, Math.max(0, w * clamp(value, 0, 1)), 10, 4); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText(text, x + 50 + w, y + 9);
}

const clockText = (sec) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, "0")}`;

function drawMinimap(ctx, state) {
  const cx = W - 104, cy = 118, r = 82;
  ctx.save();
  ctx.fillStyle = "rgba(14,26,32,0.66)";
  ctx.strokeStyle = "rgba(170,210,208,0.55)";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.clip();
  const toMap = (x, y) => ({
    x: cx + (x - 700) * 0.0142,
    y: cy - (y - 1500) * 0.0142,
  });
  // Range rings and sweep.
  ctx.strokeStyle = "rgba(140,190,186,0.3)"; ctx.lineWidth = 1;
  for (const rr of [28, 55]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
  const sweep = state.time * 0.9;
  const sg = ctx.createConicGradient ? null : null;
  void sg;
  ctx.strokeStyle = "rgba(140,230,200,0.65)";
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweep) * r, cy + Math.sin(sweep) * r); ctx.stroke();
  // The cell: red core, amber hail, green rain — weather radar colours.
  const cell = toMap(WORLD.cell.x, WORLD.cell.y);
  const blobs = [
    [WORLD.cell.radius * 0.0165, "rgba(92,168,96,0.55)"],
    [WORLD.cell.radius * 0.011, "rgba(232,196,64,0.6)"],
    [WORLD.hailCore.radius * 0.0165, "rgba(216,84,52,0.75)"],
  ];
  for (const [rr, color] of blobs) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cell.x, cell.y, rr, 0, Math.PI * 2); ctx.fill();
  }
  // Gust front line walking south.
  if (state.sortie === 3) {
    const a = toMap(-3200, state.frontY), b = toMap(3200, state.frontY);
    ctx.strokeStyle = "#e8a558"; ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Ring, strip, probes, aircraft.
  const ring = toMap(WORLD.ring.x, WORLD.ring.y);
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ring.x, ring.y, 7, 0, Math.PI * 2); ctx.stroke();
  const strip = toMap(WORLD.strip.x, WORLD.strip.y);
  ctx.fillStyle = "#f2f4ec";
  ctx.fillRect(strip.x - 2, strip.y - 9, 4, 18);
  ctx.fillStyle = AMBER;
  for (const probe of state.probes) {
    const pp = toMap(probe.x, probe.y);
    ctx.beginPath(); ctx.arc(pp.x, pp.y, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  const me = toMap(state.plane.x, state.plane.y);
  ctx.save();
  ctx.translate(me.x, me.y); ctx.rotate(state.plane.hdg);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = "rgba(226,236,232,0.9)";
  ctx.font = "700 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CELL RADAR", cx, cy + r + 15);
  ctx.textAlign = "left";
}

export function drawHud(ctx, state) {
  const p = state.plane;
  // Mission banner, top centre.
  const banner = state.status === "flying"
    ? (state.sortie === 1 ? `${state.def.banner} — ${PLANE.probesNeeded - state.probesHit} TO GO`
      : state.sortie === 2 ? `${state.def.banner} · DATA ${Math.floor(state.data)}%`
      : state.def.banner)
    : state.endTitle;
  ctx.font = "800 21px system-ui, sans-serif";
  const bw = ctx.measureText(banner).width + 44;
  panel(ctx, W / 2 - bw / 2, 12, bw, 36, 0.62);
  ctx.fillStyle = INK; ctx.textAlign = "center";
  ctx.fillText(banner, W / 2, 37);
  ctx.textAlign = "left";

  // Storm clock strip under the banner.
  const remain = Math.max(0, state.clock - state.time);
  const clockLabel = `${state.def.clockLabel} ${clockText(remain)}`;
  ctx.font = "800 15px system-ui, sans-serif";
  const cw = ctx.measureText(clockLabel).width + 30;
  panel(ctx, W / 2 - cw / 2, 54, cw, 26, 0.5);
  ctx.fillStyle = remain < 20 ? "#ff7a5c" : AMBER;
  ctx.textAlign = "center"; ctx.fillText(clockLabel, W / 2, 72); ctx.textAlign = "left";

  // Big flight instruments, left.
  panel(ctx, 14, 14, 196, 118);
  ctx.fillStyle = "rgba(170,210,208,0.9)";
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillText("ALT", 28, 40); ctx.fillText("SPD", 28, 76); ctx.fillText("HDG", 28, 112);
  ctx.fillStyle = INK;
  ctx.font = "800 27px system-ui, sans-serif";
  ctx.fillText(`${Math.round(p.alt)}`, 72, 44);
  ctx.fillText(`${Math.round(p.spd * 1.94)}`, 72, 80);
  ctx.fillText(`${String(headingDeg(p.hdg)).padStart(3, "0")}°`, 72, 116);
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.fillStyle = "rgba(226,236,232,0.75)";
  ctx.fillText("m", 168, 44); ctx.fillText("kt", 168, 80);
  const vs = `${p.vspeed >= 0 ? "+" : ""}${p.vspeed.toFixed(0)} m/s`;
  ctx.fillStyle = state.lift > 0.3 ? "#9fe8b0" : "rgba(226,236,232,0.75)";
  ctx.fillText(vs, 128, 116);

  // Gauges, bottom left.
  panel(ctx, 14, H - 104, 268, 90);
  gauge(ctx, 26, H - 92, 128, "FUEL", p.fuel / 100, p.fuel < 22 ? "#ff7a5c" : "#7fc46a", `${Math.round(p.fuel)}%`);
  gauge(ctx, 26, H - 70, 128, "HULL", p.hull / 100, p.hull < 35 ? "#ff7a5c" : "#6ab4c4", `${Math.round(p.hull)}%`);
  if (state.sortie === 1) {
    gauge(ctx, 26, H - 48, 128, "PROBE", state.probesLeft / PLANE.probes, AMBER,
      `${state.probesHit}/${PLANE.probesNeeded} · ${state.probesLeft} left`);
  } else if (state.sortie === 2) {
    gauge(ctx, 26, H - 48, 128, "DATA", state.data / 100, AMBER, `${Math.floor(state.data)}%`);
  } else {
    gauge(ctx, 26, H - 48, 128, "FRONT", 1 - remain / state.clock, "#e8a558", clockText(remain));
  }
  gauge(ctx, 26, H - 26, 128, "GUST", state.gust, state.gust > 0.65 ? "#ff7a5c" : "#c4b46a",
    state.gust > 0.65 ? "SEVERE" : state.gust > 0.3 ? "ROUGH" : "LIGHT");

  // Warnings and the running message line.
  if (p.spd < PLANE.stallSpeed && !p.grounded && state.status === "flying") {
    ctx.fillStyle = "#ff7a5c"; ctx.font = "800 17px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.fillText("STALL", W / 2, 112); ctx.textAlign = "left";
  }
  if (state.inHail > 0.25 && state.status === "flying") {
    ctx.fillStyle = "#ffd76a"; ctx.font = "800 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.sortie === 2 ? "HAIL CORE — DATA RECORDING" : "HAIL — HULL TAKING DAMAGE", W / 2, 112);
    ctx.textAlign = "left";
  }
  if (state.messageTime > 0 && state.status === "flying") {
    ctx.font = "600 14px system-ui, sans-serif";
    const mw = ctx.measureText(state.message).width + 32;
    panel(ctx, W / 2 - mw / 2, H - 76, mw, 28, 0.5);
    ctx.fillStyle = INK; ctx.textAlign = "center";
    ctx.fillText(state.message, W / 2, H - 57); ctx.textAlign = "left";
  }

  drawMinimap(ctx, state);

  // Controls hint, bottom right, quiet.
  ctx.fillStyle = "rgba(240,244,236,0.72)";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("W/S pitch · A/D bank · SHIFT/CTRL throttle · SPACE probe · B brake · 1/2/3 sortie · R restart · M mute", W - 14, H - 12);
  ctx.textAlign = "left";

  if (state.status !== "flying") drawResult(ctx, state);
}

function drawResult(ctx, state) {
  const won = state.status === "won";
  const w = 560, h = 132, x = W / 2 - w / 2, y = 96;
  panel(ctx, x, y, w, h, 0.72);
  ctx.strokeStyle = won ? "rgba(159,232,176,0.8)" : "rgba(255,122,92,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = won ? "#9fe8b0" : "#ff9a7c";
  ctx.font = "800 30px system-ui, sans-serif";
  ctx.fillText(state.endTitle, W / 2, y + 42);
  ctx.fillStyle = INK;
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText(state.endLine, W / 2, y + 66);
  const stats = state.sortie === 1
    ? `Probes ${state.probesHit}/${PLANE.probesNeeded} · best accuracy ${state.bestAccuracy}% · hull ${Math.round(state.plane.hull)}%`
    : state.sortie === 2
      ? `Data ${Math.floor(state.data)}% · hull ${Math.round(state.plane.hull)}% · fuel ${Math.round(state.plane.fuel)}%`
      : `Front ${clockText(Math.max(0, state.clock - state.time))} away · hull ${Math.round(state.plane.hull)}% · fuel ${Math.round(state.plane.fuel)}%`;
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText(`${stats} · SCORE ${state.score}`, W / 2, y + 92);
  ctx.fillStyle = "rgba(226,236,232,0.8)";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillText("Press 1 / 2 / 3 for a sortie, R to fly this one again", W / 2, y + 114);
  ctx.textAlign = "left";
}
