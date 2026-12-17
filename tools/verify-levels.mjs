#!/usr/bin/env node
// Proves every level can be won by replaying its scripted solution, and that
// none can be won by doing nothing.
//
//   node tools/verify-levels.mjs [level-id ...]

import {LEVELS} from '../src/levels/index.js';
import {runSolution} from './solve.mjs';

const only = process.argv.slice(2);
let failed = 0;
for (const def of LEVELS) {
  if (only.length > 0 && !only.includes(def.id)) {
    continue;
  }
  const res = runSolution(def);
  const idle = runSolution(def, []);
  const unused = Object.entries(res.game.skills)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${s}:${n}`)
    .join(' ');
  const secs = Math.round(res.game.timeLeft / 17);
  const problems = [];
  if (!res.ok) {
    problems.push(`solution saves ${res.saved}/${def.need} after ${res.stepsDone}/${res.stepsTotal} steps`);
  }
  if (idle.saved >= def.need) {
    problems.push(`doing nothing saves ${idle.saved}`);
  }
  if (def.need > def.count) {
    problems.push('needs more than it releases');
  }
  if (problems.length > 0) {
    failed++;
  }
  console.log(
    `${problems.length ? 'FAIL' : 'ok  '} ${def.id.padEnd(10)} ${def.name.padEnd(28)} saved ${String(res.saved).padStart(3)}/${String(def.count).padEnd(3)} need ${String(def.need).padStart(3)} idle ${String(idle.saved).padStart(3)} spare ${secs}s left [${unused}]${problems.length ? '  <- ' + problems.join('; ') : ''}`,
  );
}
process.exit(failed ? 1 : 0);
