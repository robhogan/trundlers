import {BREEZY} from './breezy.js';
import {KNOTTY} from './knotty.js';
import {GNARLY} from './gnarly.js';
import {HAVOC} from './havoc.js';

export const RATINGS = [
  {id: 'breezy', name: 'Breezy', levels: BREEZY},
  {id: 'knotty', name: 'Knotty', levels: KNOTTY},
  {id: 'gnarly', name: 'Gnarly', levels: GNARLY},
  {id: 'havoc', name: 'Havoc', levels: HAVOC},
];

export const LEVELS = RATINGS.flatMap(r => r.levels.map((l, i) => ({...l, rating: r.id, number: i + 1})));
