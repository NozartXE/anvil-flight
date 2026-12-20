// The farmland under the storm: patchwork fields, a river bend, a small
// town and the dirt strip the gust front is racing. Generated once from
// the seed; the renderer projects it, nothing here draws.
import { mulberry, hash2 } from "./random.js";
import { WORLD } from "./config.js";

const FIELD_TONES = [
  "#7d9b4e", "#93a856", "#b5a55c", "#6d8f4a", "#a8a05e",
  "#81995a", "#c0ac66", "#74924f", "#9aa356", "#8a9a52",
];

export function buildTerrain(seed) {
  const rnd = mulberry(seed * 7919 + 13);
  const fields = [];
  const cell = 420;
  for (let gx = -11; gx <= 11; gx++) {
    for (let gy = -8; gy <= 14; gy++) {
      const tone = FIELD_TONES[Math.floor(hash2(gx, gy, seed) * FIELD_TONES.length)];
      fields.push({
        x: gx * cell + (hash2(gx, gy, 3) - 0.5) * 60,
        y: gy * cell + (hash2(gx, gy, 5) - 0.5) * 60,
        w: cell - 14, h: cell - 14, tone,
        rows: hash2(gx, gy, 7) > 0.45,
        shade: 0.9 + hash2(gx, gy, 11) * 0.2,
      });
    }
  }
  // River: a sine bend running south-west of the strip.
  const river = [];
  for (let i = 0; i <= 60; i++) {
    const y = -3200 + i * 150;
    river.push({ x: -1750 + Math.sin(i * 0.32) * 420 + Math.sin(i * 0.09) * 260, y });
  }
  // Town: two streets of houses south-east of the strip.
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const street = i % 2;
    houses.push({
      x: 780 + street * 190 + (rnd() - 0.5) * 90,
      y: -1250 + Math.floor(i / 2) * 96 + (rnd() - 0.5) * 40,
      w: 34 + rnd() * 26, h: 26 + rnd() * 18,
      roof: ["#8a4a3a", "#74504a", "#96604a", "#6d5a52"][i % 4],
      wall: ["#d8cdb4", "#cbbfa4", "#e2d8c2", "#c4b294"][i % 4],
    });
  }
  // Shelter belts and lone trees scattered over the fields.
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const x = (rnd() - 0.5) * 8600, y = rnd() * 8200 - 3000;
    if (Math.abs(x - WORLD.strip.x) < 160 && Math.abs(y) < 480) continue;
    trees.push({ x, y, s: 8 + Math.pow(rnd(), 1.6) * 30, tone: rnd() });
  }
  // Roads: one east-west past the town, one north to the cell's shadow.
  const roads = [
    [{ x: -4200, y: -1420 }, { x: 4200, y: -1420 }],
    [{ x: 240, y: -3200 }, { x: 240, y: 5200 }],
  ];
  return { fields, river, houses, trees, roads, strip: WORLD.strip };
}
