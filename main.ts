// Topple Lab hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a desktop
// browser, no network). This program hands it in: it copies game/ and
// screenshots/ from beside this file into the output directory and writes
// /output/dossier.json with buildDossier from the vendored make.fun library,
// byte for byte what the gate rebuilds and compares. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: only text_max_bytes shapes the
// dossier bytes; the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list the cap breaches a plain
  // directory walk can see, so a local run says what to fix before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of capBreaches(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/** A quick walk of the output tree naming any file or count over its cap. */
function capBreaches(root: string): string[] {
  const lines: string[] = [];
  const walk = (dir: string, rel: string, onFile: (path: string, bytes: number) => void): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, path, onFile);
      else if (entry.isFile()) onFile(path, lstatSync(full).size);
    }
  };
  let gameFiles = 0;
  let gameBytes = 0;
  walk(join(root, 'game'), '', (path, bytes) => {
    gameFiles += 1;
    gameBytes += bytes;
    if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
      lines.push(`game/${path}: path over ${caps.game_path_max_bytes} bytes`);
    }
    if (path === 'index.html' && bytes > 1048576) lines.push(`game/index.html: ${bytes} bytes (max 1 MiB)`);
  });
  if (gameFiles > (caps.game_max_files ?? 993)) lines.push(`game/: ${gameFiles} files (max ${caps.game_max_files})`);
  if (gameBytes > (caps.game_max_bytes ?? 50331648)) lines.push(`game/: ${gameBytes} bytes (max ${caps.game_max_bytes})`);
  const shots = readdirSync(join(root, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
  if (shots.length > (caps.screenshots?.max ?? 4)) lines.push(`screenshots/: ${shots.length} files (max ${caps.screenshots?.max})`);
  for (const name of shots) {
    const full = join(root, 'screenshots', name);
    const bytes = lstatSync(full).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      lines.push(`screenshots/${name}: ${bytes} bytes (max ${caps.screenshots?.max_bytes})`);
    }
    const size = imageSize(readFileSync(full));
    if (size === null) {
      lines.push(`screenshots/${name}: not a PNG or JPEG image`);
    } else {
      const long = Math.max(size.width, size.height);
      const short = Math.min(size.width, size.height);
      if (long > 1280) lines.push(`screenshots/${name}: long side ${long}px (max 1280)`);
      if (short < 480) lines.push(`screenshots/${name}: short side ${short}px (min 480)`);
    }
  }
  return lines;
}

/** Pixel size of a PNG or JPEG held in memory, or null when it is neither. */
function imageSize(data: Buffer): { width: number; height: number } | null {
  if (data.length > 24 && data.readUInt32BE(0) === 0x89504e47 && data.toString('ascii', 12, 16) === 'IHDR') {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  }
  if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    // Walk the JPEG segments to the first start-of-frame marker.
    let at = 2;
    while (at + 9 < data.length) {
      if (data[at] !== 0xff) return null;
      const marker = data[at + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { height: data.readUInt16BE(at + 5), width: data.readUInt16BE(at + 7) };
      }
      at += 2 + data.readUInt16BE(at + 2);
    }
  }
  return null;
}
