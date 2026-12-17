#!/usr/bin/env node
// Prints each creature's state changes while a level's solution plays, to help
// write solutions.
//
//   node tools/trace.mjs <level-id> [--who 0,1] [--every 20] [--until 3000]

import {LEVELS} from '../src/levels/index.js';
import {runSolution} from './solve.mjs';

const args = process.argv.slice(2);
const id = args[0];
const opt = name => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const who = opt('--who')?.split(',').map(Number) ?? null;
const every = Number(opt('--every') ?? 0);
const def = LEVELS.find(l => l.id === id);
if (!def) {
  console.error(`No level ${id}`);
  process.exit(2);
}

const last = new Map();
const res = runSolution(def, def.solution ?? [], {
  trace: g => {
    for (const c of g.creatures) {
      if (who && !who.includes(c.id)) continue;
      const prev = last.get(c.id);
      const key = c.alive ? c.state : `gone:${c.fate}`;
      if (prev !== key || (every && g.tick % every === 0 && c.alive)) {
        if (prev !== key || c.alive) {
          console.log(`t${String(g.tick).padStart(5)} #${c.id} ${key.padEnd(7)} x=${c.x} y=${c.y} dir=${c.dir}${c.fuse ? ` fuse=${c.fuse}` : ''}${c.climber ? ' C' : ''}${c.glider ? ' G' : ''}`);
        }
        last.set(c.id, key);
      }
    }
  },
});
for (const l of res.log) {
  console.log(`step ${l.step} applied at t${l.tick} x=${l.x} y=${l.y}`);
}
console.log(`saved ${res.saved}/${def.count} need ${def.need} steps ${res.stepsDone}/${res.stepsTotal} ok=${res.ok} end=${res.game.endReason} t=${res.game.tick}`);
