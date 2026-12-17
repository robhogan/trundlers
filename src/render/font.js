// Bitmap fonts: a 5x7 face for text and a 3x5 face for small counters.

const BIG = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '..#..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '.#.#.', '#####', '.#.#.'],
  // A lock and a tick for the level list.
  '^': ['.###.', '#...#', '#...#', '#####', '##.##', '##.##', '#####'],
  '~': ['.....', '....#', '...##', '#.##.', '###..', '.#...', '.....'],
};

const NARROW = new Set(['.', ',', ':', ';', '!', "'", '(', ')']);

const SMALL = {
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '..#', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  '-': ['...', '...', '###', '...', '...'],
  '+': ['...', '.#.', '###', '.#.', '...'],
};

function glyphMetrics(rows, ch) {
  if (!NARROW.has(ch)) {
    return {left: 0, width: rows[0].length};
  }
  let left = rows[0].length;
  let right = -1;
  for (const r of rows) {
    for (let i = 0; i < r.length; i++) {
      if (r[i] === '#') {
        left = Math.min(left, i);
        right = Math.max(right, i);
      }
    }
  }
  return {left, width: right - left + 1};
}

function makeAtlas(table, h) {
  const chars = Object.keys(table);
  const w = 5;
  const canvas = new OffscreenCanvas(chars.length * (w + 1), h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  const index = new Map();
  chars.forEach((ch, i) => {
    const rows = table[ch];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '#') {
          ctx.fillRect(i * (w + 1) + x, y, 1, 1);
        }
      }
    });
    const m = glyphMetrics(rows, ch);
    index.set(ch, {sx: i * (w + 1) + m.left, w: m.width});
  });
  return {canvas, index, h};
}

let big = null;
let small = null;
const tinted = new Map();

function atlases() {
  if (big == null) {
    big = makeAtlas(BIG, 7);
    small = makeAtlas(SMALL, 5);
  }
}

function tint(atlas, color) {
  const key = `${atlas.h}:${color}`;
  let c = tinted.get(key);
  if (c == null) {
    c = new OffscreenCanvas(atlas.canvas.width, atlas.canvas.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(atlas.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    tinted.set(key, c);
  }
  return c;
}

export function textWidth(text, {scale = 1, small: useSmall = false} = {}) {
  atlases();
  const atlas = useSmall ? small : big;
  let w = 0;
  for (const ch of String(text).toUpperCase()) {
    const g = atlas.index.get(ch);
    w += (g ? g.w : 3) + 1;
  }
  return Math.max(0, w - 1) * scale;
}

// Draws text with its top-left at (x, y), or centred or right-aligned on x.
export function drawText(ctx, text, x, y, color = '#fff', {scale = 1, align = 'left', shadow = null, small: useSmall = false} = {}) {
  atlases();
  const atlas = useSmall ? small : big;
  const str = String(text).toUpperCase();
  const w = textWidth(str, {scale, small: useSmall});
  let cx = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? x - w : x;
  if (shadow) {
    drawText(ctx, str, cx + scale, y + scale, shadow, {scale, small: useSmall});
  }
  const img = tint(atlas, color);
  for (const ch of str) {
    const g = atlas.index.get(ch);
    if (g) {
      ctx.drawImage(img, g.sx, 0, g.w, atlas.h, cx, y, g.w * scale, atlas.h * scale);
      cx += (g.w + 1) * scale;
    } else {
      cx += 4 * scale;
    }
  }
  return w;
}

// Draws text with a one-pixel outline all round, for labels over scenery.
export function drawOutlined(ctx, text, x, y, color, outline = '#000', opts = {}) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
    drawText(ctx, text, x + dx, y + dy, outline, opts);
  }
  drawText(ctx, text, x, y, color, opts);
}

// Wraps text to lines no wider than maxWidth.
export function wrap(text, maxWidth, opts = {}) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, opts) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}
