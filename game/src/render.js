// Chase-view renderer: teal-grey sky, one supercell with a layered
// cumulonimbus tower and spreading anvil, patchwork farmland projected
// under the aircraft, and the high-wing probe plane flown from behind.
// Everything is drawn from simulation state; staged shots only set state.
import { VIEW, WORLD } from "./config.js";
import { clamp, hash2 } from "./random.js";
import { lightningAt } from "./storm.js";

const { w: W, h: H, horizon: HOR, focal: F } = VIEW;

export function projector(plane) {
  const sin = Math.sin(plane.hdg), cos = Math.cos(plane.hdg);
  const camH = plane.alt * 0.5 + 72;
  return function project(x, y, alt = 0) {
    const dx = x - plane.x, dy = y - plane.y;
    const f = dx * sin + dy * cos;
    const l = dx * cos - dy * sin;
    if (f < 24) return null;
    return {
      x: W / 2 + (l * F) / f,
      y: HOR + ((camH - alt * 0.5) * F) / f,
      f, scale: F / f,
    };
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, state) {
  // Storm sky: deep teal-grey aloft cooling toward a warm horizon glow,
  // so the cell sits in weather with depth, not on a flat wash.
  const g = ctx.createLinearGradient(0, 0, 0, HOR + 90);
  g.addColorStop(0, "#46626e");
  g.addColorStop(0.34, "#6d8a90");
  g.addColorStop(0.62, "#9db2a8");
  g.addColorStop(0.86, "#c9c9ac");
  g.addColorStop(1, "#e2d6ae");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Cool shadow mass upper-left, opposite the sun: the storm side.
  const shade = ctx.createRadialGradient(W * 0.08, -40, 30, W * 0.08, -40, W * 0.62);
  shade.addColorStop(0, "rgba(38,56,66,0.42)");
  shade.addColorStop(0.6, "rgba(38,56,66,0.16)");
  shade.addColorStop(1, "rgba(38,56,66,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, HOR + 40);
  // Warm horizon glow band hugging the skyline, brightest sun-side.
  const glow = ctx.createLinearGradient(0, HOR - 64, 0, HOR + 26);
  glow.addColorStop(0, "rgba(246,224,168,0)");
  glow.addColorStop(0.78, "rgba(246,224,168,0.34)");
  glow.addColorStop(1, "rgba(246,224,168,0.1)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, HOR - 64, W, 90);
  // Sun glow low on the right, the light every cloud edge answers to.
  const sun = ctx.createRadialGradient(W * 0.86, 66, 8, W * 0.86, 66, 340);
  sun.addColorStop(0, "rgba(255,238,196,0.85)");
  sun.addColorStop(0.25, "rgba(250,224,170,0.32)");
  sun.addColorStop(1, "rgba(250,224,170,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, HOR + 60);
  // Far stratus left and right of the cell: ragged clusters of
  // overlapping flattened lobes at uneven heights/depths — never clean
  // ellipse shelves that read as pale ribbons pasted on the sky.
  for (let i = 0; i < 9; i++) {
    const x = hash2(i, 3, 21) * W, y = 34 + hash2(i, 5, 21) * 96;
    const rw = 130 + hash2(i, 7, 21) * 260;
    const rh = 9 + hash2(i, 9, 21) * 10;
    const lobes = 4 + Math.floor(hash2(i, 11, 21) * 3);
    for (let k = 0; k < lobes; k++) {
      const seed = i * 47 + k * 13 + 5;
      const lx = x + ((k / Math.max(1, lobes - 1)) - 0.5) * rw * 1.55
        + (hash2(seed, 1, 231) - 0.5) * rw * 0.34;
      const ly = y + (hash2(seed, 2, 231) - 0.5) * rh * 1.5;
      const lrx = rw * (0.24 + hash2(seed, 3, 231) * 0.34);
      const lry = rh * (0.55 + hash2(seed, 4, 231) * 0.85);
      // Dark belly lobe hanging unevenly under this segment only.
      ctx.fillStyle = `rgba(74,96,104,${0.2 + hash2(seed, 5, 231) * 0.2})`;
      blobPath(ctx, lx + (hash2(seed, 6, 231) - 0.5) * lrx * 0.5,
        ly + lry * (0.55 + hash2(seed, 7, 231) * 0.6), lrx * 0.92, lry * 0.72, seed * 3 + 1);
      ctx.fill();
      ctx.fillStyle = `rgba(216,224,218,${0.34 + hash2(seed, 8, 231) * 0.26})`;
      blobPath(ctx, lx, ly, lrx, lry, seed);
      ctx.fill();
      if (hash2(seed, 9, 231) > 0.4) {
        ctx.fillStyle = `rgba(248,240,214,${0.16 + hash2(seed, 10, 231) * 0.2})`;
        blobPath(ctx, lx + lrx * 0.28, ly - lry * 0.5, lrx * 0.52, lry * 0.42, seed * 5 + 2);
        ctx.fill();
      }
    }
  }
  void state;
}

// One irregular cauliflower head: seeded lumpy outline (never a clean
// ellipse), a hard dark belly under a lit crown, and striation arcs
// dragged across the flank. Stacked wild, the tower reads as weather.
function puffPath(ctx, x, y, rx, ry, seed, roundBottom = false, opts = {}) {
  const n = 11;
  const under = roundBottom ? 1.08 : (opts.under ?? 0.62);
  const amp = opts.lump ?? 0.44; // wild lumps: no two heads share a silhouette
  const lean = opts.lean ?? 0; // top sheared sideways vs the belly
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const lump = 1 - amp / 2 + hash2(seed, i % n, 131) * amp;
    const px = x + Math.cos(a) * rx * lump - Math.sin(a) * rx * lean;
    // Flatten the underside: storm tiers sit on a shelf, they don't ball.
    // Mammatus pouches are the exception — they hang, so they stay round.
    const py = y + Math.sin(a) * ry * lump * (Math.sin(a) > 0 ? under : 1.12);
    if (i === 0) ctx.moveTo(px, py);
    else {
      const pa = ((i - 0.5) / n) * Math.PI * 2;
      const qx = x + Math.cos(pa) * rx * 1.04 - Math.sin(pa) * rx * lean;
      const qy = y + Math.sin(pa) * ry * (Math.sin(pa) > 0 ? under + 0.08 : 1.18);
      ctx.quadraticCurveTo(qx, qy, px, py);
    }
  }
  ctx.closePath();
}

// Irregular churn blob: seeded ragged outline, never a clean ellipse —
// a smooth oval edge is exactly what reads as a pasted-on trace.
function blobPath(ctx, x, y, rx, ry, seed) {
  const n = 9;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const lump = 0.58 + hash2(seed, i % n, 149) * 0.72;
    const px = x + Math.cos(a) * rx * lump;
    const py = y + Math.sin(a) * ry * (0.6 + hash2(seed, i % n, 151) * 0.66);
    if (i === 0) ctx.moveTo(px, py);
    else {
      const pa = ((i - 0.5) / n) * Math.PI * 2;
      ctx.quadraticCurveTo(
        x + Math.cos(pa) * rx * (0.72 + hash2(seed, i, 153) * 0.5),
        y + Math.sin(pa) * ry * (0.7 + hash2(seed, i, 155) * 0.5), px, py);
    }
  }
  ctx.closePath();
}

function puff(ctx, x, y, rx, ry, tone, seed = 1, opts = {}) {
  const g = ctx.createRadialGradient(x + rx * 0.45, y - ry * 0.85, rx * 0.08, x - rx * 0.2, y + ry * 0.3, rx * 1.25);
  g.addColorStop(0, tone.lit);
  g.addColorStop(0.66, tone.mid);
  g.addColorStop(0.94, tone.dark);
  g.addColorStop(1, tone.belly);
  puffPath(ctx, x, y, rx, ry, seed, opts.roundBottom, opts);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  puffPath(ctx, x, y, rx, ry, seed, opts.roundBottom, opts);
  ctx.clip();
  // Hard-edged dark belly: the tier's shadowed underside. opts.belly
  // scales its contrast (mammatus hangs paler than the tower tiers).
  const bellyK = opts.belly ?? 1;
  const bg = ctx.createLinearGradient(0, y - ry * 0.1, 0, y + ry * 0.85);
  bg.addColorStop(0, "rgba(24,32,40,0)");
  bg.addColorStop(0.55, `rgba(24,32,40,${0.25 * bellyK})`);
  bg.addColorStop(1, `rgba(16,22,30,${0.37 * bellyK})`);
  ctx.fillStyle = bg;
  ctx.fillRect(x - rx * 1.3, y - ry * 0.1, rx * 2.6, ry);
  if (opts.texture) {
    // Textured underside: seeded dark/light blotches churned through the
    // belly so a close tier is weather, not a smooth shaded disc.
    for (let b = 0; b < 7; b++) {
      const bx = x + (hash2(seed, b, 157) - 0.5) * rx * 1.7;
      const by = y + ry * (0.05 + hash2(seed, b, 159) * 0.75);
      const br = rx * (0.16 + hash2(seed, b, 161) * 0.3);
      ctx.fillStyle = hash2(seed, b, 163) > 0.42
        ? `rgba(18,26,34,${0.04 + hash2(seed, b, 165) * 0.08})`
        : `rgba(226,234,230,${0.05 + hash2(seed, b, 165) * 0.09})`;
      blobPath(ctx, bx, by, br, br * (0.34 + hash2(seed, b, 167) * 0.4), seed * 3 + b * 17);
      ctx.fill();
    }
  }
  // Striations as broad, faint cloud banding — wide soft sheared
  // layers across the flank, never thin lines that read as scratches.
  // Each band is two passes: a very wide whisper under a narrower
  // core, both round-capped and stopping short of the silhouette.
  ctx.lineCap = "round";
  const bandAlpha = (opts.striateAlpha ?? 0.3) * 0.62;
  const nStriate = opts.striations ?? 3;
  for (let sLine = 0; sLine < nStriate; sLine++) {
    const sf = nStriate === 1 ? 0.5 : sLine / (nStriate - 1);
    const yy = y - ry * 0.34 + sf * ry * 0.92 + (hash2(seed, sLine, 137) - 0.5) * ry * 0.22;
    const x0 = x - rx * (0.8 - sf * 0.24), y0 = yy + ry * 0.26;
    const cxq = x + rx * (hash2(seed, sLine, 139) - 0.5) * 0.5, cyq = yy - ry * 0.08;
    const x1 = x + rx * (0.76 - sf * 0.2), y1 = yy - ry * (0.16 + hash2(seed, sLine, 141) * 0.18);
    for (const [wScale, aScale, dy] of [[0.3, 0.34, ry * 0.05], [0.15, 0.62, 0]]) {
      ctx.strokeStyle = `rgba(34,46,56,${bandAlpha * aScale})`;
      ctx.lineWidth = Math.max(1.6, ry * wScale);
      ctx.beginPath();
      ctx.moveTo(x0, y0 + dy);
      ctx.quadraticCurveTo(cxq, cyq + dy, x1, y1 + dy);
      ctx.stroke();
    }
    // Faint lit lip above some bands: sheared layers catching light.
    if (hash2(seed, sLine, 143) > 0.45) {
      ctx.strokeStyle = `rgba(240,242,230,${bandAlpha * 0.4})`;
      ctx.lineWidth = Math.max(1.4, ry * 0.11);
      ctx.beginPath();
      ctx.moveTo(x0 + rx * 0.1, y0 - ry * 0.17);
      ctx.quadraticCurveTo(cxq, cyq - ry * 0.17, x1 - rx * 0.08, y1 - ry * 0.15);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Hard sun rim on the upper right arc. Anvil heads pass a low rim
  // scale: a full ellipse arc on a flat cap reads as a saucer ring.
  const rimScale = opts.rim ?? 1;
  if (rimScale > 0) {
    ctx.save();
    ctx.globalAlpha = rimScale;
    ctx.strokeStyle = tone.rim;
    ctx.lineWidth = Math.max(1.5, ry * 0.11);
    ctx.beginPath(); ctx.ellipse(x, y - ry * 0.08, rx * 0.96, ry * 1.02, 0, -1.55, -0.62); ctx.stroke();
    // Thin bright core just inside the rim: a hard lit edge against the
    // core, so the head threatens by contrast of edge, not dark tone.
    if (rimScale > 0.6) ctx.strokeStyle = "rgba(255,244,214,0.3)"; else ctx.strokeStyle = "rgba(255,244,214,0)";
    ctx.lineWidth = Math.max(0.9, ry * 0.045);
    ctx.beginPath(); ctx.ellipse(x, y - ry * 0.08, rx * 0.88, ry * 0.94, 0, -1.45, -0.82); ctx.stroke();
    ctx.restore();
  }
}

const TONES = {
  base: { lit: "#96a6ae", mid: "#75868f", dark: "#556873", belly: "#41535f", rim: "rgba(240,220,180,0.45)" },
  mid: { lit: "#e4eae4", mid: "#9db0b1", dark: "#677b86", belly: "#475965", rim: "rgba(255,236,196,0.7)" },
  top: { lit: "#f6f0e0", mid: "#c6d2cf", dark: "#8a999f", belly: "#62737c", rim: "rgba(255,240,205,0.95)" },
};

function drawStorm(ctx, state, project) {
  const base = project(WORLD.cell.x, WORLD.cell.y, 0);
  if (!base || base.f > 14000) return null;
  const u = base.scale; // pixels per metre at the cell
  const cx = base.x, groundY = Math.min(base.y, HOR + 150);
  const towerH = clamp(1850 * u, 90, 262);
  const baseY = groundY - 120 * u; // cloud base shelf above the fields
  const topY = baseY - towerH;
  // Narrower, taller-feeling column: the anvil overhangs a tight tower,
  // so the silhouette threatens instead of spreading like cotton.
  const towerW = clamp(560 * u, 46, 380);

  // Anvil: spreading cap sheared hard right, but built as two stacked
  // rows of tall irregular heads — never one row of flat saucers. The
  // back row sits higher and paler; the front row breaks the edge with
  // wild heights and widths, rims kept faint so no ring outlines form.
  for (let row = 0; row < 2; row++) {
    const count = row === 0 ? 8 : 10;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const seed = 300 + row * 211 + i * 17;
      const x = cx - towerW * (1.08 - row * 0.1) + t * towerW * (2.95 - row * 0.14)
        + (hash2(i, row + 2, 31) - 0.5) * towerW * 0.3;
      const y = topY + row * towerH * 0.055 + Math.abs(t - 0.4) * towerH * 0.1
        + (hash2(i, row + 4, 31) - 0.5) * towerH * 0.11;
      const rx = towerW * (0.27 - Math.abs(t - 0.42) * 0.1)
        * (0.58 + Math.pow(hash2(i, row + 6, 31), 1.3) * 1.05);
      const ry = towerH * (0.125 + hash2(i, row + 8, 31) * 0.085);
      puff(ctx, x, y, rx, ry, TONES.top, seed, { rim: row === 0 ? 0.3 : 0.45 });
    }
  }
  // Small satellite heads chewing the cap's top and side edges.
  for (let i = 0; i < 7; i++) {
    const t = hash2(i, 12, 31);
    const x = cx - towerW * 1.12 + t * towerW * 3.05;
    const y = topY - towerH * (0.015 + hash2(i, 14, 31) * 0.07) + Math.abs(t - 0.4) * towerH * 0.1;
    puff(ctx, x, y, towerW * (0.09 + hash2(i, 16, 31) * 0.11),
      towerH * (0.07 + hash2(i, 18, 31) * 0.05), TONES.top, 560 + i * 29, { rim: 0.35 });
  }
  ctx.strokeStyle = "rgba(30,40,50,0.26)";
  ctx.lineWidth = Math.max(1.2, towerH * 0.011);
  ctx.beginPath();
  ctx.moveTo(cx - towerW * 1.15, topY + towerH * 0.1);
  ctx.quadraticCurveTo(cx + towerW * 0.4, topY + towerH * 0.16, cx + towerW * 1.95, topY + towerH * 0.13);
  ctx.stroke();
  // Tower body: tiers of TALL wild-sized heads — narrower and deeper
  // than a shelf disc, each carrying stacked sub-lobes, ragged toothed
  // undersides and heavy striation, so a frame-filling tower (hail
  // shot) reads as boiling cauliflower, never a stack of saucers.
  const tiers = 10;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1); // 0 at base, 1 at top
    const y = baseY - t * towerH * 0.88 + (hash2(tier, 71, 39) - 0.5) * towerH * 0.05;
    const halfW = towerW * (0.66 - Math.sin(t * Math.PI) * 0.2 + t * 0.06);
    // Asymmetric tier: centre wanders and each flank reaches a
    // different distance, so no tier is a centred cartoon shelf and
    // the silhouette never stacks in even steps (hail shot).
    const tierShift = (hash2(tier, 73, 39) - 0.5) * towerW * 0.3;
    const asymL = 0.72 + hash2(tier, 75, 39) * 0.62;
    const asymR = 0.72 + hash2(tier, 77, 39) * 0.62;
    const tone = t < 0.3 ? TONES.base : t < 0.74 ? TONES.mid : TONES.top;
    const count = 4 + Math.floor(hash2(tier, 1, 39) * 3); // 4-6, varies
    for (let i = 0; i < count; i++) {
      const fx = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
      const jitter = (hash2(tier, i, 37) - 0.5) * towerW * 0.52;
      const x = cx + tierShift + fx * halfW * (fx < 0 ? asymL : asymR) + jitter + t * towerW * 0.16;
      const wild = 0.52 + Math.pow(hash2(i, tier, 43), 1.4) * 1.15; // 0.52-1.67
      const rx = towerW * 0.205 * (1 - Math.abs(fx) * 0.22) * wild;
      const ry = towerH * 0.175 * (0.62 + hash2(i, tier, 47) * 0.95);
      const hy = y + (hash2(i, tier, 41) - 0.5) * towerH * 0.17;
      const seed = tier * 61 + i * 7 + 11;
      const headOpts = {
        rim: 0.98, lump: 0.47, under: 0.7, texture: true,
        belly: t < 0.3 ? 0.34 : 0.56,
        striations: 4, striateAlpha: t < 0.3 ? 0.14 : 0.21,
        lean: (hash2(i, tier, 169) - 0.5) * 0.34,
      };
      puff(ctx, x, hy, rx, ry, tone, seed, headOpts);
      // Stacked sub-lobes riding the head's crown and flank: thickness
      // you can see, breaking the single-disc silhouette.
      const subs = 1 + Math.floor(hash2(i, tier, 171) * 2); // 1-2
      for (let s = 0; s < subs; s++) {
        puff(ctx,
          x + (hash2(seed, s, 173) - 0.5) * rx * 1.25,
          hy - ry * (0.55 + hash2(seed, s, 175) * 0.55),
          rx * (0.42 + hash2(seed, s, 177) * 0.4),
          ry * (0.5 + hash2(seed, s, 179) * 0.45),
          tone, seed * 5 + s * 31 + 3,
          { rim: 0.92, lump: 0.5, under: 0.76, texture: true, belly: t < 0.3 ? 0.34 : 0.56, striations: 3, striateAlpha: 0.21 });
      }
      // Uneven flank overhang on some heads: a lobe jutting sideways
      // and sagging below its parent, breaking the tier's even edge.
      if (hash2(i, tier, 233) > 0.44) {
        const oside = hash2(i, tier, 235) > 0.5 ? 1 : -1;
        puff(ctx,
          x + oside * rx * (0.85 + hash2(i, tier, 237) * 0.55),
          hy + ry * (0.18 + hash2(i, tier, 239) * 0.62),
          rx * (0.38 + hash2(i, tier, 241) * 0.42),
          ry * (0.42 + hash2(i, tier, 243) * 0.5),
          tone, seed * 11 + 7,
          { rim: 0.9, lump: 0.56, under: 0.92, texture: true, belly: t < 0.3 ? 0.34 : 0.56, striations: 2, striateAlpha: 0.18, lean: oside * (0.1 + hash2(i, tier, 245) * 0.24) });
      }
    }
    // Satellite lumps breaking both tier edges at uneven heights and
    // drops — one side may jut far while the other stays tucked.
    for (const side of [-1, 1]) {
      if (hash2(tier, side + 9, 49) < 0.22) continue;
      const reach = side < 0 ? asymL : asymR;
      puff(ctx, cx + tierShift + side * halfW * reach * (0.98 + hash2(tier, side + 11, 49) * 0.42) + t * towerW * 0.16,
        y + (hash2(tier, side + 15, 49) - 0.62) * towerH * 0.13,
        towerW * (0.07 + hash2(tier, side + 13, 49) * 0.1),
        towerH * (0.07 + hash2(tier, side + 17, 49) * 0.08), tone, 700 + tier * 19 + (side > 0 ? 3 : 0),
        { rim: 0.92, lump: 0.54, under: 0.88, texture: true, belly: t < 0.3 ? 0.34 : 0.56, striations: 3, striateAlpha: 0.22, lean: side * 0.14 });
    }
    // Ragged toothed shadow under the tier — broken segments with
    // hanging teeth at uneven depths, NEVER one clean ellipse arc
    // (that arc is what turned each tier into a saucer rim).
    const shelfCx = cx + tierShift + t * towerW * 0.16;
    ctx.lineCap = "round";
    for (let seg = 0; seg < 16; seg++) {
      if (hash2(tier, seg, 181) < 0.18) continue; // gaps in the shadow
      const sf0 = seg / 16, sf1 = (seg + 0.72 + hash2(tier, seg, 183) * 0.5) / 16;
      const sx0 = shelfCx + (sf0 - 0.5) * 2 * halfW * 1.02;
      const sx1 = shelfCx + (sf1 - 0.5) * 2 * halfW * 1.02;
      const sag0 = Math.sin(sf0 * Math.PI) * towerH * 0.035;
      const sag1 = Math.sin(Math.min(1, sf1) * Math.PI) * towerH * 0.035;
      const sy0 = y + towerH * 0.07 + sag0 + (hash2(tier, seg, 185) - 0.5) * towerH * 0.045;
      const sy1 = y + towerH * 0.07 + sag1 + (hash2(tier, seg + 40, 185) - 0.5) * towerH * 0.045;
      ctx.strokeStyle = `rgba(22,30,38,${0.21 + hash2(tier, seg, 187) * 0.22})`;
      ctx.lineWidth = Math.max(1.3, towerH * (0.012 + hash2(tier, seg, 189) * 0.02));
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.quadraticCurveTo((sx0 + sx1) / 2, Math.max(sy0, sy1) + towerH * 0.014, sx1, sy1);
      ctx.stroke();
      // Hanging tooth: a small dark lobe dripping off the underside.
      if (hash2(tier, seg, 191) > 0.45) {
        const tx = (sx0 + sx1) / 2 + (hash2(tier, seg, 193) - 0.5) * towerW * 0.05;
        const tr = towerW * (0.035 + hash2(tier, seg, 195) * 0.055);
        ctx.fillStyle = `rgba(24,33,42,${0.23 + hash2(tier, seg, 197) * 0.2})`;
        blobPath(ctx, tx, Math.max(sy0, sy1) + tr * 0.5, tr, tr * (0.9 + hash2(tier, seg, 199) * 0.9),
          tier * 101 + seg * 13);
        ctx.fill();
      }
    }
  }
  // Mammatus: pouches hanging from the anvil underside, drawn AFTER the
  // tower so they stay visible against its top tiers. CLUSTERED, not
  // spaced: irregular cluster centres with 1-3 overlapping pouches of
  // wildly different size, drop, aspect and lean, pale low-contrast
  // bellies — a sagging storm underside, never a row of dark beads.
  const mammaTones = [
    { lit: "#e8ede4", mid: "#bfcdc9", dark: "#93a7ac", belly: "#768a91", rim: "rgba(255,240,205,0.4)" },
    { lit: "#e0e8e2", mid: "#b4c4c2", dark: "#869aa1", belly: "#6e828a", rim: "rgba(255,240,205,0.35)" },
    { lit: "#eff2e6", mid: "#c9d4cb", dark: "#9fb0b0", belly: "#81959a", rim: "rgba(255,240,205,0.45)" },
  ];
  let mammaX = cx - towerW * 1.04;
  for (let c = 0; c < 9 && mammaX < cx + towerW * 1.82; c++) {
    // Wild cluster spacing: tight groups, then a bare stretch of underside.
    mammaX += towerW * (0.06 + Math.pow(hash2(c, 21, 33), 1.6) * 0.52);
    const members = 1 + Math.floor(hash2(c, 23, 33) * 3); // 1-3 overlapping
    const clusterDrop = towerH * (0.1 + hash2(c, 25, 33) * 0.16);
    for (let m = 0; m < members; m++) {
      const seed = 400 + c * 37 + m * 13;
      const x = mammaX + (hash2(seed, 3, 33) - 0.5) * towerW * 0.24;
      const drop = clusterDrop + towerH * (hash2(seed, 5, 33) - 0.32) * 0.17;
      const rx = towerW * (0.035 + Math.pow(hash2(seed, 7, 33), 1.7) * 0.19);
      // Aspect varies hard: tall narrow sacks beside wide shallow swells.
      const ry = rx * (0.42 + hash2(seed, 9, 33) * 1.15) + towerH * 0.012;
      const y = topY + drop;
      ctx.save();
      ctx.globalAlpha = 0.5 + hash2(seed, 11, 33) * 0.18;
      // Faint contact shadow only — a strong one stamps each pouch out
      // as a separate dark bead against the tower.
      ctx.fillStyle = `rgba(22,30,38,${0.03 + hash2(seed, 13, 33) * 0.05})`;
      blobPath(ctx, x + rx * 0.3, y + ry * 0.78, rx * 1.05, ry * 0.5, seed * 3);
      ctx.fill();
      puff(ctx, x, y, rx, ry, mammaTones[Math.floor(hash2(seed, 15, 33) * 3)], seed, {
        rim: 0.14 + hash2(seed, 17, 33) * 0.16, roundBottom: true,
        belly: 0.1 + hash2(seed, 19, 33) * 0.14, // low-contrast belly
        lump: 0.58 + hash2(seed, 27, 33) * 0.3,
        lean: (hash2(seed, 29, 33) - 0.5) * 0.5,
        striations: 1, striateAlpha: 0.08,
      });
      // Lit shoulder on some pouches only, broken arc, varied strength.
      if (hash2(seed, 31, 33) > 0.38) {
        ctx.strokeStyle = `rgba(246,238,214,${0.2 + hash2(seed, 35, 33) * 0.3})`;
        ctx.lineWidth = Math.max(1, ry * 0.13);
        const a0 = Math.PI * (1.02 + hash2(seed, 37, 33) * 0.2);
        ctx.beginPath();
        ctx.ellipse(x, y - ry * 0.1, rx * 0.82, ry * 0.92, 0, a0, a0 + Math.PI * (0.24 + hash2(seed, 39, 33) * 0.34));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Dark ragged shelf-cloud base, the storm's brow over the rain shaft.
  for (let i = 0; i < 8; i++) {
    const fx = i / 7 - 0.5;
    const rx = towerW * (0.22 + hash2(i, 2, 51) * 0.24);
    puff(ctx, cx + fx * towerW * 1.9 + (hash2(i, 4, 51) - 0.5) * towerW * 0.2,
      baseY + towerH * (0.01 + hash2(i, 6, 51) * 0.045), rx, towerH * 0.065, TONES.base, 900 + i * 23,
      { rim: 0.9, lump: 0.46, belly: 0.36, striations: 3, striateAlpha: 0.18 });
  }
  // Lightning: branched bolt from base to fields, brief and bright.
  const bolt = lightningAt(state.time);
  if (bolt) {
    ctx.save();
    ctx.globalAlpha = bolt.strength;
    ctx.strokeStyle = "#fff6d8";
    ctx.shadowColor = "#ffe9a8"; ctx.shadowBlur = 16;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    bolt.points.forEach((pt, i) => {
      const x = cx + pt.fx * towerW, y = baseY + pt.fy * (groundY - baseY + 30);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }
  return { cx, baseY, groundY, towerW, u };
}

function drawRainCurtain(ctx, storm, state) {
  if (!storm) return;
  const { cx, baseY, groundY, towerW } = storm;
  const slant = towerW * 0.34; // outflow pushes the shaft sideways
  const topL = cx - towerW * 0.78, topR = cx + towerW * 0.3;
  const g = ctx.createLinearGradient(0, baseY, 0, groundY + 40);
  g.addColorStop(0, "rgba(84,102,112,0.42)");
  g.addColorStop(1, "rgba(96,114,120,0.08)");
  poly(ctx, [
    { x: topL, y: baseY }, { x: topR, y: baseY },
    { x: topR - slant, y: groundY + 46 }, { x: topL - slant, y: groundY + 46 },
  ], g);
  // Rain streaks inside the curtain, slanted with the outflow.
  ctx.strokeStyle = "rgba(205,222,226,0.4)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const fx = hash2(i, 3, 53), fy = (hash2(i, 5, 53) + state.time * 0.55) % 1;
    const x = topL + fx * (topR - topL) - slant * fy;
    const y = baseY + fy * (groundY + 40 - baseY);
    ctx.moveTo(x, y); ctx.lineTo(x - slant * 0.05, y + 13);
  }
  ctx.stroke();
}

function drawGround(ctx, state, terrain, project) {
  // Base wash so gaps between fields never show sky.
  const g = ctx.createLinearGradient(0, HOR, 0, H);
  g.addColorStop(0, "#8b9a68"); g.addColorStop(1, "#64804a");
  ctx.fillStyle = g; ctx.fillRect(0, HOR, W, H - HOR);
  // Distant patchwork bands so the horizon is farmland, not a slab.
  const bandTones = ["#93a45e", "#b3a25e", "#7d9a54", "#a8a05e", "#869e58", "#bcab68"];
  for (let band = 0; band < 7; band++) {
    const y0 = HOR + Math.pow(band / 7, 1.7) * 130;
    const y1 = HOR + Math.pow((band + 1) / 7, 1.7) * 130;
    for (let seg = 0; seg < 14; seg++) {
      ctx.fillStyle = bandTones[Math.floor(hash2(band, seg, 97) * bandTones.length)];
      ctx.globalAlpha = 0.55;
      const x0 = (seg / 14) * W + (hash2(seg, band, 99) - 0.5) * 30;
      ctx.fillRect(x0, y0, W / 14 + 34, Math.max(1, y1 - y0));
    }
  }
  ctx.globalAlpha = 1;
  // Grain, tree clusters and converging roads/river inside the far bands
  // so the horizon reads as worked farmland, not striped slabs.
  for (let i = 0; i < 260; i++) {
    const gx = hash2(i, 2, 101) * W;
    const gy = HOR + Math.pow(hash2(i, 4, 101), 1.6) * 128;
    const gs = 1 + hash2(i, 6, 101) * (2 + (gy - HOR) * 0.05);
    ctx.fillStyle = hash2(i, 8, 101) > 0.72 ? "rgba(52,74,40,0.55)" : "rgba(240,232,196,0.28)";
    ctx.beginPath(); ctx.ellipse(gx, gy, gs * 1.7, gs * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 46; i++) { // distant shelter-belt clusters
    const gx = hash2(i, 12, 103) * W;
    const gy = HOR + 6 + Math.pow(hash2(i, 14, 103), 1.5) * 104;
    const gs = 2 + (gy - HOR) * 0.09 * (0.6 + hash2(i, 16, 103));
    ctx.fillStyle = `rgba(46,68,38,${0.4 + hash2(i, 18, 103) * 0.4})`;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(gx + (hash2(i, k, 105) - 0.5) * gs * 4.4, gy - gs * hash2(i, k, 107) * 0.7,
        gs * (0.55 + hash2(i, k, 109) * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Hedgerow seams stitching the far bands into fields: broken dark
  // boundary strokes at uneven depths, never continuous ruled lines.
  ctx.lineCap = "round";
  for (let i = 0; i < 42; i++) {
    const hy = HOR + 4 + Math.pow(hash2(i, 21, 229), 1.55) * 116;
    const hx = hash2(i, 23, 229) * W;
    const hlen = 36 + hash2(i, 25, 229) * (60 + (hy - HOR) * 1.1);
    ctx.strokeStyle = `rgba(52,74,42,${0.16 + hash2(i, 27, 229) * 0.2})`;
    ctx.lineWidth = 1 + (hy - HOR) * 0.022;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(hx + hlen * 0.5, hy + (hash2(i, 29, 229) - 0.5) * 5, hx + hlen, hy + (hash2(i, 31, 229) - 0.5) * 7);
    ctx.stroke();
  }
  // Irregular field patches over the far bands: jittered trapezoids
  // and flattened blobs at wild widths/depths with varied tone, some
  // split diagonally — they break every horizontal band edge so the
  // horizon is a patchwork, not striped ribbon.
  const patchTones = ["#9aa85c", "#b8a862", "#7f9c52", "#a9a45e", "#8ba35a", "#c0b06c", "#74924e"];
  for (let i = 0; i < 96; i++) {
    const py = HOR + 3 + Math.pow(hash2(i, 2, 247), 1.5) * 122;
    const px = hash2(i, 4, 247) * W;
    const pw = 46 + Math.pow(hash2(i, 6, 247), 1.4) * (150 + (py - HOR) * 1.6);
    const ph = 4 + hash2(i, 8, 247) * (7 + (py - HOR) * 0.22);
    const skew = (hash2(i, 10, 247) - 0.5) * pw * 0.55;
    ctx.globalAlpha = 0.22 + hash2(i, 12, 247) * 0.3;
    ctx.fillStyle = patchTones[Math.floor(hash2(i, 14, 247) * patchTones.length)];
    ctx.beginPath();
    ctx.moveTo(px - pw / 2 + (hash2(i, 16, 247) - 0.5) * 14, py + (hash2(i, 18, 247) - 0.5) * ph);
    ctx.lineTo(px + pw / 2 + (hash2(i, 20, 247) - 0.5) * 14, py + (hash2(i, 22, 247) - 0.5) * ph);
    ctx.lineTo(px + pw / 2 + skew, py + ph);
    ctx.lineTo(px - pw / 2 + skew * 0.6, py + ph * (0.7 + hash2(i, 24, 247) * 0.6));
    ctx.closePath(); ctx.fill();
    // Diagonal split: half the patch in a second tone, cut corner to
    // corner the way real field boundaries ignore the band grid.
    if (hash2(i, 26, 247) > 0.52) {
      ctx.globalAlpha = 0.18 + hash2(i, 28, 247) * 0.26;
      ctx.fillStyle = patchTones[Math.floor(hash2(i, 30, 247) * patchTones.length)];
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, py);
      ctx.lineTo(px + pw / 2, py + ph * 0.3);
      ctx.lineTo(px - pw / 2 + skew * 0.6, py + ph);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Diagonal ditches and dirt tracks slashing across the bands at
  // perspective angles: water glints, pale tracks, dark drains.
  ctx.lineCap = "round";
  for (let i = 0; i < 30; i++) {
    const dx0 = hash2(i, 2, 251) * W;
    const dy0 = HOR + 4 + Math.pow(hash2(i, 4, 251), 1.4) * 96;
    const dlen = 34 + hash2(i, 6, 251) * (70 + (dy0 - HOR) * 1.2);
    const dslant = (hash2(i, 8, 251) - 0.5) * dlen * 1.15;
    const kind = hash2(i, 10, 251);
    ctx.strokeStyle = kind > 0.72
      ? `rgba(150,186,172,${0.3 + hash2(i, 12, 251) * 0.3})`
      : kind > 0.38
        ? `rgba(214,198,156,${0.3 + hash2(i, 12, 251) * 0.32})`
        : `rgba(52,74,42,${0.24 + hash2(i, 12, 251) * 0.26})`;
    ctx.lineWidth = 1 + (dy0 - HOR) * 0.03 + hash2(i, 14, 251) * 1.4;
    ctx.beginPath();
    ctx.moveTo(dx0, dy0);
    ctx.quadraticCurveTo(dx0 + dslant * 0.5, dy0 + dlen * 0.16,
      dx0 + dslant, dy0 + dlen * (0.24 + hash2(i, 16, 251) * 0.2));
    ctx.stroke();
  }
  // Roads and the river running through to the horizon (perspective lines).
  for (const [vx, bx, col, lw] of [
    [0.3, 0.06, "rgba(206,192,154,0.75)", 5], [0.62, 0.78, "rgba(206,192,154,0.65)", 4],
    [0.16, -0.08, "rgba(140,178,162,0.8)", 7], [0.84, 1.04, "rgba(206,192,154,0.5)", 3],
  ]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(W * vx, HOR + 2);
    ctx.quadraticCurveTo(W * (vx + bx) / 2, HOR + 62, W * bx, HOR + 132);
    ctx.stroke();
  }
  const haze = ctx.createLinearGradient(0, HOR, 0, HOR + 70);
  haze.addColorStop(0, "rgba(205,212,190,0.5)"); haze.addColorStop(1, "rgba(205,212,190,0)");
  ctx.fillStyle = haze; ctx.fillRect(0, HOR, W, 70);
  const p = state.plane;
  const visible = [];
  for (const f of terrain.fields) {
    const dx = f.x - p.x, dy = f.y - p.y;
    if (dx * dx + dy * dy > 7200 * 7200) continue;
    const corners = [
      project(f.x - f.w / 2, f.y - f.h / 2), project(f.x + f.w / 2, f.y - f.h / 2),
      project(f.x + f.w / 2, f.y + f.h / 2), project(f.x - f.w / 2, f.y + f.h / 2),
    ];
    if (corners.some((c) => !c)) continue;
    visible.push({ f, corners, depth: Math.max(...corners.map((c) => c.f)) });
  }
  visible.sort((a, b) => b.depth - a.depth);
  for (const { f, corners } of visible) {
    poly(ctx, corners, f.tone);
    if (f.shade < 1) poly(ctx, corners, `rgba(30,44,26,${(1 - f.shade) * 0.55})`);
    else poly(ctx, corners, `rgba(255,246,210,${(f.shade - 1) * 0.5})`);
    if (f.rows && corners[0].f < 2600) {
      ctx.strokeStyle = "rgba(52,66,34,0.35)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        ctx.moveTo(corners[0].x + (corners[3].x - corners[0].x) * t, corners[0].y + (corners[3].y - corners[0].y) * t);
        ctx.lineTo(corners[1].x + (corners[2].x - corners[1].x) * t, corners[1].y + (corners[2].y - corners[1].y) * t);
      }
      ctx.stroke();
    }
  }
  // River ribbon.
  ctx.lineCap = "round";
  for (const [width, color] of [[26, "#5d8577"], [17, "#7fae9d"], [7, "#a8c8b8"]]) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    let pen = false;
    for (const pt of terrain.river) {
      const s = project(pt.x, pt.y);
      if (!s) { pen = false; continue; }
      ctx.lineWidth = Math.min(46, Math.max(1, width * s.scale));
      if (!pen) { ctx.moveTo(s.x, s.y); pen = true; } else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
  }
  // Roads.
  ctx.strokeStyle = "rgba(196,182,148,0.85)";
  for (const road of terrain.roads) {
    ctx.beginPath(); let pen = false;
    for (let i = 0; i <= 24; i++) {
      const x = road[0].x + (road[1].x - road[0].x) * i / 24;
      const y = road[0].y + (road[1].y - road[0].y) * i / 24;
      const s = project(x, y);
      if (!s) { pen = false; continue; }
      ctx.lineWidth = Math.max(1, 11 * s.scale);
      if (!pen) { ctx.moveTo(s.x, s.y); pen = true; } else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
  }
}

function drawStrip(ctx, state, project) {
  const s = WORLD.strip;
  const corners = [
    project(s.x - s.width, s.y - s.length / 2), project(s.x + s.width, s.y - s.length / 2),
    project(s.x + s.width, s.y + s.length / 2), project(s.x - s.width, s.y + s.length / 2),
  ];
  if (corners.some((c) => !c)) return;
  // Dark mown apron first: the pale strip must punch out of the fields.
  const apron = [
    project(s.x - s.width - 34, s.y - s.length / 2 - 30), project(s.x + s.width + 34, s.y - s.length / 2 - 30),
    project(s.x + s.width + 34, s.y + s.length / 2 + 30), project(s.x - s.width - 34, s.y + s.length / 2 + 30),
  ];
  if (!apron.some((c) => !c)) poly(ctx, apron, "rgba(58,76,40,0.85)");
  poly(ctx, corners, "#dcbf8c");
  ctx.strokeStyle = "rgba(66,48,26,0.95)"; ctx.lineWidth = 2.6;
  ctx.beginPath(); corners.forEach((c,i)=>i?ctx.lineTo(c.x,c.y):ctx.moveTo(c.x,c.y)); ctx.closePath(); ctx.stroke();
  poly(ctx, corners, "rgba(90,70,44,0.12)");
  // White centreline dashes the whole length: a runway at a glance.
  ctx.fillStyle = "rgba(250,246,232,0.95)";
  for (let i = 0; i < 7; i++) {
    const yy = s.y - s.length / 2 + 70 + i * 76;
    const a = project(s.x - 3.4, yy), b = project(s.x + 3.4, yy + 38);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(1.6, Math.abs(b.x - a.x)), Math.max(1.6, Math.abs(b.y - a.y)));
  }
  // Wheel ruts and threshold bars.
  ctx.strokeStyle = "rgba(84,64,40,0.55)";
  for (const off of [-0.4, 0.4]) {
    const a = project(s.x + off * s.width, s.y - s.length / 2);
    const b = project(s.x + off * s.width, s.y + s.length / 2);
    if (a && b) { ctx.lineWidth = Math.max(1, 3.2 * a.scale); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  ctx.fillStyle = "rgba(245,240,224,0.9)";
  for (let i = -2; i <= 2; i++) {
    const a = project(s.x + i * 13 - 4, s.y - s.length / 2 + 16);
    const b = project(s.x + i * 13 + 4, s.y - s.length / 2 + 58);
    if (a && b) ctx.fillRect(a.x, Math.min(a.y, b.y), Math.max(1.5, b.x - a.x), Math.abs(b.y - a.y));
  }
  // Edge markers and a windsock, flattened by the outflow.
  for (let i = 0; i <= 6; i++) {
    for (const side of [-1, 1]) {
      const m = project(s.x + side * (s.width + 9), s.y - s.length / 2 + i * s.length / 6);
      if (m) {
        ctx.fillStyle = i % 2 ? "#f4eedd" : "#e07830";
        ctx.beginPath(); ctx.arc(m.x, m.y, Math.max(1.8, 5 * m.scale), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(60,44,24,0.8)"; ctx.lineWidth = 1; ctx.stroke();
      }
    }
  }
  const sockBase = project(s.x + 92, s.y - 190, 0);
  if (sockBase) {
    const hgt = 42 * sockBase.scale;
    ctx.strokeStyle = "#e8e2d2"; ctx.lineWidth = Math.max(1, 2 * sockBase.scale);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockBase.x, sockBase.y - hgt); ctx.stroke();
    const flap = Math.sin(state.time * 9) * 3 * sockBase.scale;
    poly(ctx, [
      { x: sockBase.x, y: sockBase.y - hgt },
      { x: sockBase.x + 52 * sockBase.scale, y: sockBase.y - hgt + 7 * sockBase.scale + flap },
      { x: sockBase.x, y: sockBase.y - hgt + 13 * sockBase.scale },
    ], "#e07830");
  }
}

function drawTownAndTrees(ctx, state, terrain, project) {
  const items = [];
  for (const hse of terrain.houses) {
    const s = project(hse.x, hse.y);
    if (s && s.f < 5200) items.push({ kind: "house", s, hse });
  }
  for (const tree of terrain.trees) {
    const s = project(tree.x, tree.y);
    if (s && s.f < 4200) items.push({ kind: "tree", s, tree });
  }
  items.sort((a, b) => b.s.f - a.s.f);
  for (const item of items) {
    const { s } = item;
    if (item.kind === "tree") {
      // Cluster of 3 uneven crowns, tone/alpha varied per tree — a
      // shelter belt clump, not identical green billiard balls.
      const r = Math.max(1.4, item.tree.s * s.scale);
      const seed = Math.round(item.tree.x * 0.37 + item.tree.y * 0.73);
      ctx.fillStyle = "rgba(40,58,34,0.35)";
      ctx.beginPath(); ctx.ellipse(s.x + r * 0.5, s.y, r * 1.15, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      const tones = ["#3e6034", "#4c6e3c", "#5d7f42", "#46683a"];
      for (let k = 0; k < 3; k++) {
        const ox = (hash2(seed, k, 113) - 0.5) * r * 1.5;
        const oy = -r * (0.55 + hash2(seed, k, 115) * 0.75);
        const cr = r * (0.55 + hash2(seed, k, 117) * 0.62);
        ctx.globalAlpha = 0.82 + hash2(seed, k, 119) * 0.18;
        ctx.fillStyle = tones[Math.floor(hash2(seed, k, 121) * tones.length)];
        ctx.beginPath(); ctx.arc(s.x + ox, s.y + oy, cr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(150,180,110,0.75)";
      ctx.beginPath(); ctx.arc(s.x + r * 0.34, s.y - r * 1.18, r * 0.42, 0, Math.PI * 2); ctx.fill();
    } else {
      const wpx = Math.max(2, item.hse.w * s.scale), hpx = Math.max(1.6, item.hse.h * s.scale);
      ctx.fillStyle = item.hse.wall;
      ctx.fillRect(s.x - wpx / 2, s.y - hpx, wpx, hpx);
      poly(ctx, [
        { x: s.x - wpx * 0.62, y: s.y - hpx }, { x: s.x, y: s.y - hpx * 1.75 }, { x: s.x + wpx * 0.62, y: s.y - hpx },
      ], item.hse.roof);
      if (wpx > 9) {
        ctx.fillStyle = "rgba(52,58,64,0.85)";
        ctx.fillRect(s.x - wpx * 0.28, s.y - hpx * 0.62, wpx * 0.16, hpx * 0.3);
        ctx.fillRect(s.x + wpx * 0.12, s.y - hpx * 0.62, wpx * 0.16, hpx * 0.3);
      }
    }
  }
  void state;
}

function drawFront(ctx, state, project) {
  if (state.sortie !== 3) return;
  const y = state.frontY;
  const left = project(-3200, y, 0), right = project(3200, y, 0);
  if (!left || !right) return;
  // The front's ground shadow racing ahead of the dust, eating the
  // fields (and the strip's far end) before the wall itself arrives.
  const shL = project(-3200, y - 340, 0), shR = project(3200, y - 340, 0);
  if (shL && shR) {
    const sg = ctx.createLinearGradient(0, left.y, 0, shL.y);
    sg.addColorStop(0, "rgba(74,56,34,0.52)");
    sg.addColorStop(1, "rgba(74,56,34,0)");
    poly(ctx, [left, right, shR, shL], sg);
  }
  // Ragged crest silhouette: boiling heads at uneven heights, never a
  // straight-topped band. Crest points are world-projected so the wall
  // looms correctly as it closes on the strip.
  const crest = [];
  for (let i = 0; i <= 52; i++) {
    const wx = -3200 + (6400 * i) / 52;
    // Two seeded octaves at modest amplitude: a boiling, uneven top
    // edge — never the big smooth swells that read as sand dunes, and
    // never pointed enough to read as mountain peaks.
    const alt = 760 + hash2(i, 2, 61) * 300 + hash2(i, 9, 61) * 190
      + Math.sin(state.time * 1.6 + i * 1.9) * 34;
    const pt = project(wx, y, alt);
    if (pt) crest.push(pt);
  }
  if (crest.length < 3) return;
  // Crest outline smoothed through segment midpoints: boiling humps,
  // never straight dune/mountain facets between crest points.
  const crestPath = () => {
    ctx.beginPath();
    ctx.moveTo(crest[0].x, crest[0].y);
    for (let i = 1; i < crest.length - 1; i++) {
      const mx = (crest[i].x + crest[i + 1].x) / 2;
      const my = (crest[i].y + crest[i + 1].y) / 2;
      ctx.quadraticCurveTo(crest[i].x, crest[i].y, mx, my);
    }
    ctx.lineTo(crest[crest.length - 1].x, crest[crest.length - 1].y);
    ctx.lineTo(right.x, right.y); ctx.lineTo(left.x, left.y); ctx.closePath();
  };
  const topY = Math.min(...crest.map((c) => c.y));
  // Far parallax dust layer behind the main wall: a paler, cooler
  // crest line riding unevenly above the near crest, so the haboob
  // has atmospheric depth planes instead of one flat cut-out face.
  // Only its upper band survives the main wall fill below.
  const farCrest = crest.map((c, i) => ({
    x: c.x + (hash2(i, 3, 253) - 0.5) * 26,
    y: c.y - 16 - hash2(i, 5, 253) * 34 - Math.sin(i * 0.7) * 7,
  }));
  const farG = ctx.createLinearGradient(0, topY - 56, 0, left.y);
  farG.addColorStop(0, "rgba(206,178,138,0.32)");
  farG.addColorStop(0.5, "rgba(188,152,108,0.42)");
  farG.addColorStop(1, "rgba(168,130,88,0.5)");
  ctx.beginPath();
  ctx.moveTo(farCrest[0].x, farCrest[0].y);
  for (let i = 1; i < farCrest.length - 1; i++) {
    const mx = (farCrest[i].x + farCrest[i + 1].x) / 2;
    const my = (farCrest[i].y + farCrest[i + 1].y) / 2;
    ctx.quadraticCurveTo(farCrest[i].x, farCrest[i].y, mx, my);
  }
  ctx.lineTo(farCrest[farCrest.length - 1].x, farCrest[farCrest.length - 1].y);
  ctx.lineTo(right.x, right.y); ctx.lineTo(left.x, left.y); ctx.closePath();
  ctx.fillStyle = farG; ctx.fill();
  // Soft churn smudges on the exposed far band only.
  for (let i = 0; i < 30; i++) {
    const fx = hash2(i, 7, 253);
    const bx = left.x + (right.x - left.x) * fx;
    const by = topY - 34 + hash2(i, 9, 253) * 44;
    const br = 26 + hash2(i, 11, 253) * 70;
    const bg2 = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    bg2.addColorStop(0, hash2(i, 13, 253) > 0.5
      ? "rgba(226,198,152,0.2)" : "rgba(150,114,74,0.2)");
    bg2.addColorStop(1, "rgba(190,156,110,0)");
    ctx.fillStyle = bg2;
    blobPath(ctx, bx, by, br * 1.5, br * 0.42, i * 31 + 7);
    ctx.fill();
  }
  const g = ctx.createLinearGradient(0, topY, 0, left.y);
  g.addColorStop(0, "rgba(186,148,100,0.34)");
  g.addColorStop(0.4, "rgba(160,116,70,0.86)");
  g.addColorStop(0.82, "rgba(138,98,58,0.96)");
  g.addColorStop(1, "rgba(116,82,48,0.98)");
  crestPath();
  ctx.fillStyle = g; ctx.fill();
  // Dark churning base where the outflow scours the ground.
  const bg = ctx.createLinearGradient(0, left.y - 54, 0, left.y + 8);
  bg.addColorStop(0, "rgba(88,62,36,0)");
  bg.addColorStop(1, "rgba(88,62,36,0.66)");
  ctx.fillStyle = bg;
  ctx.fillRect(Math.min(left.x, right.x), left.y - 54, Math.abs(right.x - left.x), 62);
  // Churn inside the wall body: seeded rolling lobes across the whole
  // face — lit crowns and dark bellies at wild sizes, denser and darker
  // toward the scouring base — clipped to the crest silhouette so the
  // mass boils without spilling into sky or fields. A haboob face is
  // turbulent everywhere, not a smooth brown slab under a ragged top.
  ctx.save();
  crestPath();
  ctx.clip();
  const wallH = Math.max(30, left.y - topY);
  // Large-scale value variation across the whole face: a few huge,
  // very soft warm-lit and cool-shadow masses (sun side brighter,
  // storm side heavier) so the wall is modelled at the biggest scale
  // first — churn detail then sits inside real light, not on a slab.
  // Alphas stay low and balanced: volume without darkening overall.
  for (let i = 0; i < 9; i++) {
    const fx = hash2(i, 2, 257);
    const fy = hash2(i, 4, 257);
    const mx = left.x + (right.x - left.x) * fx;
    const my = topY + fy * wallH;
    const mr = 190 + Math.pow(hash2(i, 6, 257), 1.3) * 330;
    const litMass = fx + (1 - fy) * 0.35 > 0.62; // upper/right catches sun
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
    if (litMass) {
      mg.addColorStop(0, `rgba(238,206,152,${0.13 + hash2(i, 8, 257) * 0.1})`);
      mg.addColorStop(0.6, "rgba(226,190,136,0.05)");
      mg.addColorStop(1, "rgba(226,190,136,0)");
    } else {
      mg.addColorStop(0, `rgba(92,62,36,${0.12 + hash2(i, 8, 257) * 0.1})`);
      mg.addColorStop(0.6, "rgba(96,66,38,0.05)");
      mg.addColorStop(1, "rgba(96,66,38,0)");
    }
    ctx.fillStyle = mg;
    blobPath(ctx, mx, my, mr * (1.15 + hash2(i, 10, 257) * 0.5), mr * 0.52, i * 53 + 11);
    ctx.fill();
  }
  // Sun-side warm wash hugging the right flank of the face.
  const sunWash = ctx.createLinearGradient(left.x, 0, right.x, 0);
  sunWash.addColorStop(0, "rgba(84,58,34,0.14)");
  sunWash.addColorStop(0.45, "rgba(120,88,52,0)");
  sunWash.addColorStop(1, "rgba(242,212,158,0.16)");
  ctx.fillStyle = sunWash;
  ctx.fillRect(Math.min(left.x, right.x), topY - 10, Math.abs(right.x - left.x), wallH + 20);
  for (let i = 0; i < 120; i++) {
    const fx = hash2(i, 21, 141);
    const fy = Math.pow(hash2(i, 23, 141), 0.82);
    const x = left.x + (right.x - left.x) * fx + Math.sin(state.time * 0.8 + i * 1.31) * 4;
    const y = topY + 12 + fy * (wallH - 6);
    const r = 24 + Math.pow(hash2(i, 25, 141), 1.35) * 96 * (0.55 + fy * 0.65);
    const dark = hash2(i, 27, 141) > 0.46;
    const a = 0.11 + hash2(i, 29, 141) * 0.14;
    // Each lobe is a CLUSTER of 3-5 overlapping ragged blobs at uneven
    // offsets/scales with a fast-fading gradient — the union has no
    // oval outline left to read as a pale trace on the wall.
    const parts = 3 + Math.floor(hash2(i, 31, 141) * 3);
    for (let p = 0; p < parts; p++) {
      const seed = i * 41 + p * 7 + 3;
      const px = x + (hash2(seed, 1, 201) - 0.5) * r * 2.05;
      const py = y + (hash2(seed, 2, 201) - 0.5) * r * 0.62;
      const pr = r * (0.46 + hash2(seed, 3, 201) * 0.6);
      const rg = ctx.createRadialGradient(px, py - pr * 0.4, 2, px, py + pr * 0.14, pr);
      if (dark) {
        rg.addColorStop(0, `rgba(96,64,34,${a * 1.2})`);
        rg.addColorStop(0.42, `rgba(88,58,32,${a * 1.3})`);
        rg.addColorStop(0.8, "rgba(88,58,32,0)");
        rg.addColorStop(1, "rgba(92,62,34,0)");
      } else {
        rg.addColorStop(0, `rgba(230,196,138,${a * 0.7})`);
        rg.addColorStop(0.4, `rgba(212,170,110,${a * 0.42})`);
        rg.addColorStop(0.8, "rgba(220,178,116,0)");
        rg.addColorStop(1, "rgba(214,172,112,0)");
      }
      ctx.fillStyle = rg;
      blobPath(ctx, px, py, pr * (1.15 + hash2(seed, 4, 201) * 0.9),
        pr * (0.4 + hash2(seed, 5, 201) * 0.42), seed);
      ctx.fill();
    }
  }
  // Small tight knots where lobes collide — the grain of the churn,
  // ragged blobs in pairs, never single pale ovals.
  for (let i = 0; i < 115; i++) {
    const fx = hash2(i, 35, 143), fy = Math.pow(hash2(i, 37, 143), 0.9);
    const x = left.x + (right.x - left.x) * fx;
    const y = topY + 10 + fy * wallH;
    const r = 7 + hash2(i, 39, 143) * 26;
    const darkKnot = hash2(i, 41, 143) > 0.5;
    for (let p = 0; p < 2; p++) {
      const seed = i * 29 + p * 11 + 5;
      ctx.fillStyle = darkKnot
        ? `rgba(80,52,28,${0.15 + hash2(seed, 43, 143) * 0.17})`
        : `rgba(236,204,146,${0.04 + hash2(seed, 43, 143) * 0.06})`;
      blobPath(ctx, x + (hash2(seed, 1, 203) - 0.5) * r * 1.1,
        y + (hash2(seed, 2, 203) - 0.5) * r * 0.55,
        r * (0.7 + hash2(seed, 3, 203) * 0.8), r * (0.32 + hash2(seed, 4, 203) * 0.4), seed);
      ctx.fill();
    }
  }
  // Curved horizontal striations dragged through the face by the
  // outflow: long bowed bands, dark under lit, never straight rules.
  ctx.lineCap = "round";
  for (let i = 0; i < 54; i++) {
    const fy = Math.pow(hash2(i, 47, 145), 0.92);
    const x = left.x + (right.x - left.x) * hash2(i, 49, 145);
    const y = topY + 16 + fy * (wallH - 12);
    const len = 90 + hash2(i, 51, 145) * 260;
    const bow = (hash2(i, 53, 145) - 0.32) * 34;
    const lit = hash2(i, 55, 145) > 0.52;
    ctx.strokeStyle = lit
      ? `rgba(230,196,140,${0.09 + hash2(i, 57, 145) * 0.1})`
      : `rgba(82,52,28,${0.26 + hash2(i, 57, 145) * 0.25})`;
    ctx.lineWidth = 2 + hash2(i, 59, 145) * 4.4;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y + bow * 0.4);
    ctx.quadraticCurveTo(x, y - bow, x + len / 2, y + bow * 0.25);
    ctx.stroke();
  }
  // Depth-layered rolling lobes through the wall BODY: the face below
  // the crest boils in three depth planes — far lobes small and pale,
  // near lobes large with a dark under-roll shadow cast on the lobe
  // below and a lit crown near wall tone. Scale varies wildly; crowns
  // stay muted (no bright spots, no clean ovals) and shadow is always
  // answered by a lit crown, so the wall gains volume without going
  // darker overall.
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 34 : layer === 1 ? 26 : 17;
    for (let i = 0; i < count; i++) {
      const seed = layer * 317 + i * 43 + 19;
      const fx = hash2(seed, 1, 221);
      const fy = 0.06 + Math.pow(hash2(seed, 2, 221), 0.9) * 0.9;
      const x = left.x + (right.x - left.x) * fx
        + Math.sin(state.time * (0.5 + layer * 0.35) + i * 1.73) * (2 + layer * 2.4);
      const y = topY + fy * wallH;
      const depthK = 0.52 + layer * 0.42; // far plane small, near plane big
      const r = (26 + Math.pow(hash2(seed, 3, 221), 1.3) * 104) * depthK * (0.7 + fy * 0.55);
      const aK = 0.55 + layer * 0.34;
      // Inter-lobe shadow: this lobe's under-roll darkening what is
      // beneath it — offset down and sun-opposite, ragged, soft-edged.
      const shG = ctx.createRadialGradient(x - r * 0.18, y + r * 0.34, 2, x - r * 0.1, y + r * 0.4, r * 1.05);
      shG.addColorStop(0, `rgba(78,50,26,${0.2 * aK})`);
      shG.addColorStop(0.55, `rgba(82,54,28,${0.13 * aK})`);
      shG.addColorStop(1, "rgba(82,54,28,0)");
      ctx.fillStyle = shG;
      blobPath(ctx, x - r * 0.1, y + r * 0.38, r * (1.15 + hash2(seed, 4, 221) * 0.55),
        r * (0.42 + hash2(seed, 5, 221) * 0.3), seed * 3 + 1);
      ctx.fill();
      // Lobe body: cluster of ragged sub-blobs, mid wall tone.
      const parts = 3 + Math.floor(hash2(seed, 6, 221) * 3);
      for (let p = 0; p < parts; p++) {
        const ps = seed * 7 + p * 13 + 5;
        const px = x + (hash2(ps, 1, 223) - 0.5) * r * 1.7;
        const py = y + (hash2(ps, 2, 223) - 0.5) * r * 0.52;
        const pr = r * (0.44 + hash2(ps, 3, 223) * 0.58);
        const rg = ctx.createRadialGradient(px + pr * 0.3, py - pr * 0.45, 2, px, py + pr * 0.12, pr);
        rg.addColorStop(0, `rgba(222,186,130,${0.17 * aK})`);
        rg.addColorStop(0.45, `rgba(186,142,90,${0.15 * aK})`);
        rg.addColorStop(0.82, "rgba(172,128,78,0)");
        rg.addColorStop(1, "rgba(172,128,78,0)");
        ctx.fillStyle = rg;
        blobPath(ctx, px, py, pr * (1.1 + hash2(ps, 4, 223) * 0.8),
          pr * (0.42 + hash2(ps, 5, 223) * 0.4), ps);
        ctx.fill();
      }
      // Lit rolling crown on the near planes only: a broken muted arc
      // hugging the lobe top, answering its shadow with volume.
      if (layer > 0 && hash2(seed, 7, 221) > 0.3) {
        ctx.strokeStyle = `rgba(234,202,150,${(0.13 + hash2(seed, 8, 221) * 0.13) * aK})`;
        ctx.lineWidth = Math.max(1.6, r * 0.1);
        const a0 = Math.PI * (1.06 + hash2(seed, 9, 221) * 0.24);
        ctx.beginPath();
        ctx.ellipse(x + r * 0.08, y - r * 0.1, r * (0.78 + hash2(seed, 10, 221) * 0.3),
          r * 0.46, 0, a0, a0 + Math.PI * (0.34 + hash2(seed, 11, 221) * 0.36));
        ctx.stroke();
      }
    }
  }
  // Scalloped shadow just under the crest line: boiling overhang
  // shading that breaks the smooth dune-like crest edge.
  for (let i = 0; i < crest.length; i++) {
    const c = crest[i];
    const sr = 17 + hash2(i, 3, 207) * 42;
    ctx.fillStyle = `rgba(84,56,30,${0.17 + hash2(i, 5, 207) * 0.18})`;
    blobPath(ctx, c.x + (hash2(i, 7, 207) - 0.5) * 40, c.y + sr * 0.42,
      sr * (1.1 + hash2(i, 9, 207) * 0.8), sr * 0.5, i * 17 + 3);
    ctx.fill();
  }
  ctx.restore();
  // Boiling dust heads ON the crest: many small uneven rolling heads
  // interpolated along the crest line itself, each a cluster of ragged
  // sub-blobs over a dark under-roll, tops lit close to wall tone (no
  // pale spots). The top edge stays alive and ragged at every x —
  // a churning haboob lip, not a dune ridge or a mountain skyline.
  const crestYat = (fx) => {
    const pos = clamp(fx, 0, 1) * (crest.length - 1);
    const i0 = Math.floor(pos), i1 = Math.min(crest.length - 1, i0 + 1);
    return crest[i0].y + (crest[i1].y - crest[i0].y) * (pos - i0);
  };
  for (let i = 0; i < 64; i++) {
    const fx = (i + hash2(i, 6, 63) * 0.9) / 64;
    const x = left.x + (right.x - left.x) * fx;
    const r = 13 + Math.pow(hash2(i, 4, 61), 1.25) * 46;
    const yy = crestYat(fx) - r * (0.12 + hash2(i, 8, 63) * 0.4)
      + Math.sin(state.time * 2.4 + i * 1.7) * 4;
    const ha = 0.8 + hash2(i, 11, 63) * 0.45;
    // Dark under-roll first: the head's shadowed belly chewing the crest.
    ctx.fillStyle = `rgba(86,58,32,${0.2 + hash2(i, 13, 63) * 0.16})`;
    blobPath(ctx, x + (hash2(i, 15, 63) - 0.5) * r, yy + r * 0.62,
      r * (1.05 + hash2(i, 17, 63) * 0.6), r * 0.46, i * 43 + 9);
    ctx.fill();
    for (let p = 0; p < 3; p++) {
      const seed = i * 37 + p * 13 + 7;
      const px = x + (hash2(seed, 1, 205) - 0.5) * r * 1.9;
      const py = yy + (hash2(seed, 2, 205) - 0.5) * r * 0.62;
      const pr = r * (0.48 + hash2(seed, 3, 205) * 0.55);
      const rg = ctx.createRadialGradient(px, py - pr * 0.36, 2, px, py, pr);
      rg.addColorStop(0, `rgba(218,182,126,${0.5 * ha})`);
      rg.addColorStop(0.5, `rgba(164,120,72,${0.5 * ha})`);
      rg.addColorStop(0.82, "rgba(150,110,66,0)");
      rg.addColorStop(1, "rgba(150,110,66,0)");
      ctx.fillStyle = rg;
      blobPath(ctx, px, py, pr * (1.05 + hash2(seed, 4, 205) * 0.55),
        pr * (0.62 + hash2(seed, 5, 205) * 0.5), seed);
      ctx.fill();
    }
    // Faint lit arc on some heads only — a rolling lip catching light,
    // kept near wall tone so it never reads as a bright spot.
    if (hash2(i, 19, 63) > 0.42) {
      ctx.strokeStyle = `rgba(232,200,148,${0.16 + hash2(i, 21, 63) * 0.16})`;
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      const a0 = Math.PI * (1.05 + hash2(i, 23, 63) * 0.25);
      ctx.beginPath();
      ctx.ellipse(x, yy - r * 0.08, r * 0.86, r * 0.6, 0, a0, a0 + Math.PI * (0.3 + hash2(i, 25, 63) * 0.35));
      ctx.stroke();
    }
  }
  // Second, smaller row rolling just under the lip, darker: depth in
  // the churn right where the eye checks the silhouette.
  for (let i = 0; i < 44; i++) {
    const fx = (i + hash2(i, 31, 63)) / 44;
    const x = left.x + (right.x - left.x) * fx;
    const r = 9 + hash2(i, 33, 63) * 30;
    const yy = crestYat(fx) + r * (0.7 + hash2(i, 35, 63) * 1.1);
    ctx.fillStyle = hash2(i, 37, 63) > 0.45
      ? `rgba(92,62,34,${0.16 + hash2(i, 39, 63) * 0.15})`
      : `rgba(206,168,112,${0.13 + hash2(i, 39, 63) * 0.12})`;
    blobPath(ctx, x, yy, r * (1.15 + hash2(i, 41, 63) * 0.7), r * 0.52, i * 53 + 4);
    ctx.fill();
  }
  // Broken scallop rim-light along the crest itself: short lit arcs
  // following crest segments (gaps where heads shadow the lip), warm
  // and near wall tone — the edge catches sun against the far layer
  // without a bright outline or darkening the face.
  ctx.lineCap = "round";
  for (let i = 0; i < crest.length - 1; i++) {
    if (hash2(i, 3, 259) < 0.34) continue; // shadowed gaps in the rim
    const a = crest[i], b = crest[i + 1];
    const lift = 2.5 + hash2(i, 5, 259) * 5;
    ctx.strokeStyle = `rgba(244,216,166,${0.22 + hash2(i, 7, 259) * 0.26})`;
    ctx.lineWidth = 1.6 + hash2(i, 9, 259) * 2.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - lift * 0.4);
    ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - lift, b.x, b.y - lift * 0.4);
    ctx.stroke();
  }
  // Near foreground dust veil at the frame edges: a few huge soft
  // translucent lobes low over the wall base left/right (never the
  // strip centre), the closest depth plane of the outflow.
  for (let i = 0; i < 8; i++) {
    const edge = i % 2 === 0 ? hash2(i, 2, 261) * 0.24 : 0.76 + hash2(i, 2, 261) * 0.24;
    const vx = left.x + (right.x - left.x) * edge;
    const vy = left.y - hash2(i, 4, 261) * wallH * 0.34;
    const vr = 90 + Math.pow(hash2(i, 6, 261), 1.3) * 190;
    const vg = ctx.createRadialGradient(vx, vy, 4, vx, vy, vr);
    vg.addColorStop(0, hash2(i, 8, 261) > 0.45
      ? "rgba(222,186,132,0.16)" : "rgba(104,72,42,0.15)");
    vg.addColorStop(0.65, "rgba(190,152,102,0.05)");
    vg.addColorStop(1, "rgba(190,152,102,0)");
    ctx.fillStyle = vg;
    blobPath(ctx, vx, vy, vr * 1.45, vr * 0.5, i * 67 + 13);
    ctx.fill();
  }
  // Horizontal dust streaks tearing south under the crest.
  ctx.strokeStyle = "rgba(226,196,148,0.4)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const fx = hash2(i, 3, 67), fy = hash2(i, 5, 67);
    const x = left.x + (right.x - left.x) * fx;
    const yy = topY + 26 + fy * Math.max(20, left.y - topY - 40);
    const len = 26 + hash2(i, 7, 67) * 70;
    ctx.moveTo(x, yy); ctx.lineTo(x - len * 0.24, yy + len * 0.16);
  }
  ctx.stroke();
  // Dust haze swallowing the sky above the wall.
  const hz = ctx.createLinearGradient(0, 0, 0, Math.max(60, topY + 70));
  hz.addColorStop(0, "rgba(172,138,94,0.2)");
  hz.addColorStop(1, "rgba(172,138,94,0)");
  ctx.fillStyle = hz;
  ctx.fillRect(0, 0, W, Math.max(60, topY + 70));
}

function drawRingAndProbes(ctx, state, project) {
  if (state.sortie === 1) {
    const c = project(WORLD.ring.x, WORLD.ring.y, WORLD.ring.alt);
    if (c) {
      const r = clamp(WORLD.ring.radius * c.scale, 12, 190);
      const pulse = 1 + Math.sin(state.time * 3.4) * 0.035;
      ctx.save();
      ctx.shadowColor = "rgba(255,176,64,0.9)"; ctx.shadowBlur = 14;
      ctx.strokeStyle = "#ffb040"; ctx.lineWidth = Math.max(2.4, r * 0.045);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r * pulse, r * 0.62 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,214,140,0.85)"; ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 0.8, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // Updraft motes spiralling up through the ring.
      ctx.fillStyle = "rgba(255,226,170,0.75)";
      for (let i = 0; i < 22; i++) {
        const a = hash2(i, 2, 71) * Math.PI * 2 + state.time * (0.7 + hash2(i, 3, 71));
        const rr = r * (0.25 + hash2(i, 4, 71) * 0.65);
        const yy = c.y + ((hash2(i, 5, 71) + state.time * 0.16) % 1 - 0.5) * r * 1.5;
        ctx.beginPath(); ctx.arc(c.x + Math.cos(a) * rr, yy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  for (const probe of state.probes) {
    const s = project(probe.x, probe.y, probe.alt);
    if (!s) continue;
    const u = clamp(s.scale, 0.02, 0.5);
    const canopyW = Math.max(26, 96 * u);
    // Canopy, lines, instrument box with a blinking beacon.
    ctx.fillStyle = "#e07830";
    ctx.beginPath(); ctx.ellipse(s.x, s.y - canopyW * 0.42, canopyW / 2, canopyW * 0.24, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#f2e8d8";
    ctx.beginPath(); ctx.ellipse(s.x, s.y - canopyW * 0.42, canopyW * 0.18, canopyW * 0.24, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "rgba(240,238,228,0.9)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x - canopyW / 2, s.y - canopyW * 0.42); ctx.lineTo(s.x, s.y);
    ctx.moveTo(s.x + canopyW / 2, s.y - canopyW * 0.42); ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.fillStyle = "#39434c";
    ctx.fillRect(s.x - canopyW * 0.13, s.y, canopyW * 0.26, canopyW * 0.3);
    if (Math.sin(state.time * 7 + probe.age * 3) > 0) {
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath(); ctx.arc(s.x, s.y + canopyW * 0.15, Math.max(1.4, canopyW * 0.07), 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawPlane(ctx, state) {
  const p = state.plane;
  const shakeX = Math.sin(state.time * 37) * p.shake * 5;
  const shakeY = Math.cos(state.time * 43) * p.shake * 4;
  const cx = W / 2 + shakeX, cy = 336 + shakeY - p.pitch * 12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.62);
  const s = 1.06;
  ctx.scale(s, s);
  // Shadow-side wing first, then fuselage, then lit wing: built, layered.
  const wing = (side, fill, tip) => {
    poly(ctx, [
      { x: side * 14, y: -16 }, { x: side * 148, y: -30 }, { x: side * 152, y: -16 },
      { x: side * 120, y: -4 }, { x: side * 16, y: 2 },
    ], fill);
    poly(ctx, [
      { x: side * 128, y: -27 }, { x: side * 148, y: -30 }, { x: side * 152, y: -16 }, { x: side * 130, y: -13 },
    ], tip);
  };
  wing(-1, "#cfd6d2", "#e07830");
  // Tailplane and fin behind the wing line.
  poly(ctx, [{ x: -52, y: 52 }, { x: 52, y: 52 }, { x: 44, y: 66 }, { x: -44, y: 66 }], "#c3ccc8");
  poly(ctx, [{ x: -5, y: 30 }, { x: 5, y: 30 }, { x: 7, y: 68 }, { x: -7, y: 68 }], "#e07830");
  // Fuselage: tapered body seen from behind-above, orange cheatline.
  const body = ctx.createLinearGradient(-24, 0, 24, 0);
  body.addColorStop(0, "#aeb8b4"); body.addColorStop(0.45, "#eef0ea"); body.addColorStop(1, "#98a49e");
  poly(ctx, [
    { x: -17, y: -34 }, { x: 17, y: -34 }, { x: 21, y: 8 }, { x: 13, y: 58 },
    { x: -13, y: 58 }, { x: -21, y: 8 },
  ], body);
  poly(ctx, [{ x: -19, y: 12 }, { x: 19, y: 12 }, { x: 17, y: 22 }, { x: -17, y: 22 }], "#e07830");
  // Canopy glass with a sky reflection streak.
  const glass = ctx.createLinearGradient(-14, -30, 14, 6);
  glass.addColorStop(0, "#9fc4cc"); glass.addColorStop(0.5, "#3d5a66"); glass.addColorStop(1, "#22363f");
  poly(ctx, [{ x: -13, y: -30 }, { x: 13, y: -30 }, { x: 15, y: -4 }, { x: -15, y: -4 }], glass);
  ctx.strokeStyle = "rgba(230,246,250,0.75)"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-8, -27); ctx.lineTo(3, -8); ctx.stroke();
  wing(1, "#e8ece6", "#e07830");
  // Registration on the lit wing.
  ctx.fillStyle = "rgba(44,56,64,0.8)";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.save(); ctx.translate(58, -13); ctx.rotate(-0.045); ctx.fillText("ANVIL-1", 0, 0); ctx.restore();
  // Struts from lower fuselage to each wing.
  ctx.strokeStyle = "#5c6862"; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-14, 26); ctx.lineTo(-86, -8);
  ctx.moveTo(14, 26); ctx.lineTo(86, -8);
  ctx.stroke();
  // Fixed gear legs and wheels.
  ctx.strokeStyle = "#46524c"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-12, 30); ctx.lineTo(-30, 62); ctx.moveTo(12, 30); ctx.lineTo(30, 62); ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#242a2c";
    ctx.beginPath(); ctx.ellipse(side * 32, 66, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c8cdc6";
    ctx.beginPath(); ctx.arc(side * 32, 66, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Belly probe pod with amber door.
  poly(ctx, [{ x: -11, y: 24 }, { x: 11, y: 24 }, { x: 8, y: 46 }, { x: -8, y: 46 }], "#39434c");
  ctx.fillStyle = "#ffb040"; ctx.fillRect(-7, 36, 14, 5);
  // Propeller disc at the nose, blurred arc + spinner.
  ctx.save();
  ctx.translate(0, -40);
  ctx.fillStyle = "rgba(40,48,52,0.16)";
  ctx.beginPath(); ctx.ellipse(0, 0, 54, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(40,48,52,0.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 54, 13, 0, 0, Math.PI * 2); ctx.stroke();
  const bladeA = state.time * (14 + p.throttle * 46);
  ctx.strokeStyle = "rgba(34,40,44,0.75)"; ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeA) * -50, Math.sin(bladeA) * -11);
  ctx.lineTo(Math.cos(bladeA) * 50, Math.sin(bladeA) * 11);
  ctx.stroke();
  ctx.fillStyle = "#e07830";
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
  // Ground shadow, shrinking with altitude.
  const shadowScale = clamp(1 - p.alt / 3200, 0.25, 1);
  ctx.fillStyle = `rgba(34,46,30,${0.3 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(cx + 26, Math.min(H - 26, cy + 96 + p.alt * 0.02), 118 * shadowScale, 15 * shadowScale, p.bank * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawWeather(ctx, state) {
  // Hail pellets streaking past the camera inside the core.
  if (state.inHail > 0.3) {
    ctx.strokeStyle = "rgba(240,248,250,0.85)";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    const n = Math.floor(40 + state.inHail * 130);
    for (let i = 0; i < n; i++) {
      const fx = hash2(i, 2, 83), fy = (hash2(i, 3, 83) + state.time * 1.9) % 1;
      const x = fx * W, y = fy * H;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 17);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(220,232,236,0.14)";
    ctx.fillRect(0, 0, W, H);
  }
  // Vignette to seat the frame.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, "rgba(20,30,34,0)");
  v.addColorStop(1, "rgba(20,30,34,0.34)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// When a sortie ends, the result panel sits over the tower's dark
// mass. A feathered pale haze thins that mass locally behind the
// panel footprint so the banner reads against weather, not a dark
// clump — the anvil above the panel is left exactly as built.
function drawResultHaze(ctx, state) {
  if (state.status === "flying") return;
  const cx = W / 2, cy = 158;
  // Very wide feather with alpha reaching zero long before the edge:
  // the thinning behind the panel must have no readable boundary —
  // a tighter falloff left a pale smudge rim around the footprint.
  const g = ctx.createRadialGradient(cx, cy, 24, cx, cy, 560);
  g.addColorStop(0, "rgba(216,224,212,0.4)");
  g.addColorStop(0.34, "rgba(212,221,209,0.3)");
  g.addColorStop(0.62, "rgba(210,220,208,0.16)");
  g.addColorStop(0.85, "rgba(210,220,208,0.045)");
  g.addColorStop(1, "rgba(210,220,208,0)");
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(1, 0.4); ctx.translate(-cx, -cy);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, 560, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Pale wisps above the panel, each a radial gradient fading to
  // zero at its own edge — flat-filled blobs left a smudge outline.
  for (let i = 0; i < 14; i++) {
    const x = cx - 320 + hash2(i, 3, 211) * 640;
    const y = 70 + hash2(i, 5, 211) * 66;
    const r = 52 + hash2(i, 7, 211) * 92;
    const wa = 0.07 + hash2(i, 9, 211) * 0.09;
    const wg = ctx.createRadialGradient(x, y, 2, x, y, r);
    wg.addColorStop(0, `rgba(222,228,216,${wa})`);
    wg.addColorStop(0.6, `rgba(222,228,216,${wa * 0.45})`);
    wg.addColorStop(1, "rgba(222,228,216,0)");
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, 0.34 + hash2(i, 11, 211) * 0.2); ctx.translate(-x, -y);
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function render(ctx, state, terrain) {
  const project = projector(state.plane);
  drawSky(ctx, state);
  const storm = drawStorm(ctx, state, project);
  drawGround(ctx, state, terrain, project);
  drawRainCurtain(ctx, storm, state);
  drawStrip(ctx, state, project);
  drawTownAndTrees(ctx, state, terrain, project);
  drawFront(ctx, state, project);
  drawRingAndProbes(ctx, state, project);
  drawPlane(ctx, state);
  drawWeather(ctx, state);
  drawResultHaze(ctx, state);
}
