#!/usr/bin/env node
// Draws the app icons from a 16x16 pixel design.
//
//   node tools/make-icons.mjs

import {writePng} from './png.mjs';

const PAL = {
  '.': null,
  k: [22, 32, 63],
  D: [47, 138, 59],
  L: [123, 224, 95],
  H: [255, 183, 105],
  B: [240, 127, 46],
  E: [26, 15, 31],
  W: [255, 227, 179],
  S: [180, 80, 28],
  F: [91, 45, 20],
  g: [124, 207, 74],
  e: [140, 88, 50],
};

const ART = [
  'kkkkkkkkkkkkkkkk',
  'kkkkkkLLkkkkkkkk',
  'kkkkkkkDLkkkkkkk',
  'kkkkkkkDkkkkkkkk',
  'kkkkkHHHHHkkkkkk',
  'kkkkHBBBBBBkkkkk',
  'kkkkBBBBEBEkkkkk',
  'kkkkBBBBBBBkkkkk',
  'kkkkBBBBBBBkkkkk',
  'kkkkSBBBWWBkkkkk',
  'kkkkkSSSSSkkkkkk',
  'kkkkkFkkkFkkkkkk',
  'gggggggggggggggg',
  'eeeeeeeeeeeeeeee',
  'eeeeeeeeeeeeeeee',
  'eeeeeeeeeeeeeeee',
];

function render(size, pad) {
  const rgba = new Uint8Array(size * size * 4);
  const inner = size - pad * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ax = Math.floor(((x - pad) * 16) / inner);
      const ay = Math.floor(((y - pad) * 16) / inner);
      const ch = ax >= 0 && ay >= 0 && ax < 16 && ay < 16 ? ART[ay][ax] : 'k';
      const c = PAL[ch] ?? PAL.k;
      const i = (y * size + x) * 4;
      rgba[i] = c[0];
      rgba[i + 1] = c[1];
      rgba[i + 2] = c[2];
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

writePng('icon.png', 512, 512, render(512, 0));
writePng('icon-maskable.png', 512, 512, render(512, 64));
writePng('apple-touch-icon.png', 192, 192, render(192, 0));
console.log('wrote icon.png, icon-maskable.png, apple-touch-icon.png');
