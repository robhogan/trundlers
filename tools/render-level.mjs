#!/usr/bin/env node
// Renders a level to a PNG for design work, optionally with the paths its
// solution's creatures take and the terrain as it ends up.
//
//   node tools/render-level.mjs <level-id> [out.png] [--trace] [--final] [--scale 2]

import {LEVELS} from '../src/levels/index.js';
import {Game} from '../src/engine/game.js';
import {runSolution} from './solve.mjs';
import {writePng} from './png.mjs';

const args = process.argv.slice(2);
const id = args[0];
const out = args[1] && !args[1].startsWith('--') ? args[1] : `/tmp/trundlers-${id}.png`;
const wantTrace = args.includes('--trace');
const wantFinal = args.includes('--final');
const scaleArg = args.indexOf('--scale');
const S = scaleArg >= 0 ? Number(args[scaleArg + 1]) : 2;

const def = LEVELS.find(l => l.id === id);
if (!def) {
  console.error(`No level ${id}. Known: ${LEVELS.map(l => l.id).join(', ')}`);
  process.exit(2);
}

let game = new Game(def);
const marks = [];
if (wantTrace || wantFinal) {
  const res = runSolution(def, def.solution ?? [], {
    trace: g => {
      if (wantTrace && g.tick % 2 === 0) {
        for (const c of g.creatures) {
          if (c.alive) {
            marks.push([c.x, c.y, c.id]);
          }
        }
      }
    },
  });
  console.log(`saved ${res.saved}/${def.count} need ${def.need} steps ${res.stepsDone}/${res.stepsTotal} ok=${res.ok} ticks=${res.game.tick}`);
  if (wantFinal) {
    game = res.game;
  }
}

const w = game.w * S;
const h = game.h * S;
const rgba = new Uint8Array(w * h * 4);
const put = (x, y, r, g, b) => {
  for (let sy = 0; sy < S; sy++) {
    for (let sx = 0; sx < S; sx++) {
      const px = x * S + sx;
      const py = y * S + sy;
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const i = (py * w + px) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }
};
for (let y = 0; y < game.h; y++) {
  for (let x = 0; x < game.w; x++) {
    const v = game.terrain.color[y * game.w + x];
    if (v) {
      put(x, y, v & 255, (v >>> 8) & 255, (v >>> 16) & 255);
    } else {
      put(x, y, 14 + (x % 100 === 0 ? 30 : 0), 16, 30 + (y % 20 === 0 ? 14 : 0));
    }
  }
}
for (const z of game.hazards) {
  for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) put(x, y, z.type === 'water' ? 40 : 220, z.type === 'water' ? 90 : 60, z.type === 'water' ? 200 : 20);
}
const palette = [[255, 80, 80], [80, 255, 120], [90, 160, 255], [255, 230, 80], [255, 120, 255], [80, 255, 255]];
for (const [x, y, cid] of marks) {
  const [r, g, b] = palette[cid % palette.length];
  put(x, y, r, g, b);
}
for (const e of game.entrances) {
  for (let dx = -6; dx <= 6; dx++) put(e.x + dx, e.y - 2, 255, 255, 0);
}
for (const e of game.exits) {
  for (let dy = -10; dy <= 0; dy++) {
    put(e.x - 3, e.y + dy, 0, 255, 0);
    put(e.x + 3, e.y + dy, 0, 255, 0);
  }
}
for (const t of game.traps) {
  for (let dx = -4; dx <= 4; dx++) put(t.x + dx, t.y, 255, 0, 255);
}
writePng(out, w, h, rgba);
console.log(out);
