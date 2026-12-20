// ANVIL hand-in: copies game/ and screenshots/ into the output directory
// and writes dossier.json through the kit's buildDossier. Sorted file
// order, fixed caps, no clock, no randomness — two runs, same bytes.
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function filesUnder(dir: string): string[] {
  const found: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d).sort()) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else found.push(relative(dir, full));
    }
  };
  walk(dir);
  return found.sort();
}

for (const part of ["game", "screenshots"]) {
  for (const rel of filesUnder(join(root, part))) {
    const dest = join(out, part, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(root, part, rel), dest);
  }
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "dossier.json"), buildDossier(root, CAPS));
console.log("ANVIL dossier written to", out);
