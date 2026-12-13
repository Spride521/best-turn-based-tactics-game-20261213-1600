// Hand-in program for Tideglass Wardens.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, so the
// dossier the judge reads is byte-for-byte the one the gate rebuilds.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

// The caps this bounty publishes: 160 KiB of dossier text, at most 4
// screenshots of at most 256 KiB, game/ within 993 entries and 48 MiB.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  cpSync(join(repoRoot, name), join(outputDir, name), {
    recursive: true,
    dereference: false,
  });
}

mkdirSync(outputDir, { recursive: true });
copyTree("game");
copyTree("screenshots");

const dossier = buildDossier(outputDir, CAPS);
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(
  "Tideglass Wardens handed in: game/, screenshots/ and dossier.json (" +
    dossier.length +
    " bytes) written to " +
    outputDir
);
