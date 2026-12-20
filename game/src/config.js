// ANVIL — constants and the three sortie definitions.
// One storm cell, three different jobs: probe it, transect its hail core,
// then outrun its gust front back to the dirt strip.
export const WORLD = {
  strip: { x: 0, y: 0, heading: 0, length: 620, width: 46 },
  cell: { x: 1500, y: 3400, radius: 1150 },
  ring: { x: 1500, y: 3400, alt: 1150, radius: 300 },
  hailCore: { x: 1650, y: 3550, radius: 620, altLo: 850, altHi: 1450 },
  rainZone: { x: 1150, y: 3050, radius: 780 },
  wind: { x: 14, y: -6 }, // storm outflow, metres per second
};

export const SORTIES = [
  {
    id: 1, name: "PROBE DROP", clockLabel: "CELL", clock: 95,
    brief: "Drop 3 probes through the amber ring before the cell collapses.",
    banner: "PROBE DROP",
  },
  {
    id: 2, name: "HAIL TRANSECT", clockLabel: "WINDOW", clock: 100,
    brief: "Hold the 850-1450 m band inside the hail core until DATA is full. Hail eats the hull.",
    banner: "HAIL TRANSECT — HOLD THE BAND",
  },
  {
    id: 3, name: "GUST FRONT", clockLabel: "FRONT", clock: 85,
    brief: "The dust front is racing the strip. Land, stop, and shut down before it arrives.",
    banner: "GUST FRONT — LAND NOW",
  },
];

export const PLANE = {
  minSpeed: 24, stallSpeed: 34, maxSpeed: 92,
  maxAlt: 2600, turnRate: 0.62, climbRate: 26,
  fuelBurn: 0.55, probes: 6, probesNeeded: 3,
};

export const VIEW = { w: 1280, h: 480, horizon: 188, focal: 540 };
