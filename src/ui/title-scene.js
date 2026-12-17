// The meadow behind the title menu, where a few trundlers potter about.
export const TITLE_SCENE = {
  id: 'title',
  name: 'Title',
  theme: 'meadow',
  width: 560,
  count: 16,
  need: 0,
  rate: 55,
  time: 99,
  skills: {},
  entrances: [{x: 50, y: 108}],
  exits: [],
  terrain: [
    {ground: [0, 560, 140, 6], m: 'earth', seed: 9, freq: 1 / 60},
    {blob: [300, 150, 70, 22], m: 'rock', seed: 4, rough: 0.2},
    {ground: [0, 560, 146, 4], m: 'earth', seed: 2, under: true},
    {rect: [0, 100, 6, 60], m: 'steel'},
    {rect: [554, 100, 6, 60], m: 'steel'},
  ],
  decor: [
    {type: 'shroom', x: 200, y: 137, v: 0},
    {type: 'shroom', x: 420, y: 137, v: 2},
  ],
};
