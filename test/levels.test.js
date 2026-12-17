import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels/index.js';
import {runSolution} from '../tools/solve.mjs';

for (const def of LEVELS) {
  test(`${def.id} ${def.name} can be won, and not by doing nothing`, () => {
    const res = runSolution(def);
    assert.equal(res.stepsDone, res.stepsTotal, 'every solution step applies');
    assert.ok(res.saved >= def.need, `solution saves ${res.saved} of ${def.need} needed`);
    assert.ok(runSolution(def, []).saved < def.need, 'doing nothing must not win');
    assert.ok(def.need <= def.count);
  });
}

test('level ids are unique', () => {
  const ids = LEVELS.map(l => l.id);
  assert.equal(new Set(ids).size, ids.length);
});
