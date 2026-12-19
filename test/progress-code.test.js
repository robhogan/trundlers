import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encodeProgress, decodeProgress, mergeProgress} from '../src/progress-code.js';
import {LEVELS} from '../src/levels/index.js';

test('a code round-trips every level', () => {
  const best = Object.fromEntries(LEVELS.map((l, i) => [l.id, i * 3]));
  assert.deepEqual(decodeProgress(encodeProgress({best})), best);
});

test('an empty record makes a valid code', () => {
  assert.deepEqual(decodeProgress(encodeProgress({best: {}})), {});
});

test('a code is found inside a pasted message or link', () => {
  const code = encodeProgress({best: {b1: 10, b2: 8}});
  assert.deepEqual(decodeProgress(`Here you go: ${code} \n`), {b1: 10, b2: 8});
  assert.deepEqual(decodeProgress(`https://example.github.io/trundlers/#progress=${code}`), {b1: 10, b2: 8});
});

for (const [name, mangle] of [
  ['a code cut short', c => c.slice(0, -6) + c.slice(-5)],
  ['an edited score', c => c.replace('b1=10', 'b1=99')],
  ['text with no code', () => 'hello'],
]) {
  test(`rejects ${name}`, () => {
    assert.equal(decodeProgress(mangle(encodeProgress({best: {b1: 10, b2: 8}}))), null);
  });
}

test('merging keeps the better result for each level and counts improvements', () => {
  const progress = {best: {b1: 10, b2: 5}};
  assert.equal(mergeProgress(progress, {b1: 7, b2: 9, x9: 4}), 2);
  assert.deepEqual(progress.best, {b1: 10, b2: 9, x9: 4});
});
