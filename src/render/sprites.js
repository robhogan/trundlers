// Procedural pixel art. Every sprite is drawn here in code, frame by frame,
// into atlases at startup.

export const FW = 20;
export const FH = 26;
// The foot pixel within a creature frame. It sits at the creature's (x, y).
export const AX = 9;
export const AY = 23;

const PAL = {
  H: '#ffb769',
  B: '#f07f2e',
  S: '#b4501c',
  W: '#ffe3b3',
  E: '#1a0f1f',
  L: '#7be05f',
  D: '#2f8a3b',
  F: '#5b2d14',
  T: '#a0662e',
  M: '#d4dce8',
  m: '#7d8796',
  K: '#e6b25c',
  k: '#a8782f',
  P: '#ffffff',
  p: '#c9cce0',
  C: '#2a2228',
  c: '#4a3a3a',
  R: '#ff5a2a',
  Y: '#ffd34a',
  G: '#8a8a96',
  w: '#ffffff',
};

const BODY_SIDE = ['.HHHH.', 'HBBBBB', 'BBBEBE', 'BBBBBB', 'SBBWWB', '.SSSS.'];
const BODY_FRONT = ['.HHHH.', 'HBBBBB', 'BEBBEB', 'BBBBBB', 'SBWWBS', '.SSSS.'];
const BODY_WORRY = ['.HHHH.', 'HBBBBB', 'BEBBEB', 'BBBBBB', 'SBEEBS', '.SSSS.'];
const BODY_SQUASH = ['.HHHHH.', 'HBBBEBE', 'BBBBBBB', 'SBBBWWB', '.SSSSS.'];
const BODY_UP = ['.HHHH.', 'HBBEBE', 'BBBBBB', 'BBBBBB', 'SBBWWB', '.SSSS.'];

class Frame {
  constructor(w = FW, h = FH) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }

  set(x, y, c) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h && c) {
      this.px[y * this.w + x] = PAL[c] ?? c;
    }
  }

  stamp(rows, x, y, map = null) {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const ch = row[dx];
        if (ch !== '.') {
          this.set(x + dx, y + dy, map?.[ch] ?? ch);
        }
      }
    });
  }

  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const t = n === 0 ? 0 : i / n;
      this.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), c);
    }
  }

  disc(cx, cy, r, c, edge = null) {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = x * x + y * y;
        if (d <= r * r + r * 0.6) {
          this.set(cx + x, cy + y, edge && d > (r - 1) * (r - 1) + 0.5 && (x > 0 || y > 0) ? edge : c);
        }
      }
    }
  }
}

function sprout(f, x, y, pose) {
  f.set(x, y, 'D');
  if (pose === 'up') {
    f.set(x, y - 1, 'L');
    f.set(x + 1, y - 2, 'L');
    f.set(x, y - 2, 'D');
  } else if (pose === 1) {
    f.set(x, y - 1, 'L');
    f.set(x + 1, y - 1, 'L');
    f.set(x + 1, y - 2, 'D');
  } else if (pose === -1) {
    f.set(x - 1, y - 1, 'L');
    f.set(x, y - 1, 'L');
    f.set(x - 1, y - 2, 'D');
  } else {
    f.set(x - 1, y - 1, 'L');
    f.set(x, y - 1, 'L');
    f.set(x + 1, y - 1, 'D');
  }
}

// A standing body with its feet on the anchor row.
function standing(f, {body = BODY_SIDE, bob = 0, dx = 0, sway = 0, feet = [-1, 1]} = {}) {
  const left = AX - 3 + dx;
  const top = AY - 6 - bob;
  for (const fx of feet) {
    f.set(AX + fx + dx, AY, 'F');
    if (bob > 0) {
      f.set(AX + fx + dx, AY - 1, 'S');
    }
  }
  f.stamp(body, left, top);
  sprout(f, left + 2, top - 1, sway);
  return {left, top};
}

function frames(n, draw) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = new Frame();
    draw(f, i);
    out.push(f);
  }
  return out;
}

const ANIMS = {
  walk: frames(8, (f, i) => {
    const s = Math.round(Math.sin((i / 8) * Math.PI * 2) * 1.6);
    const bob = i % 4 === 1 || i % 4 === 2 ? 1 : 0;
    standing(f, {bob, feet: [-1 + s, 1 - s], sway: i < 4 ? 0 : -1});
  }),

  fall: frames(4, (f, i) => {
    const {left, top} = standing(f, {body: BODY_UP, feet: [-2, 2], sway: 'up'});
    const up = i % 2;
    f.set(left - 1, top + 1 - up, 'S');
    f.set(left - 2, top - up, 'S');
    f.set(left + 6, top + 1 - up, 'S');
    f.set(left + 7, top - up, 'S');
  }),

  glide: frames(8, (f, i) => {
    const {left, top} = standing(f, {body: BODY_UP, feet: [-1, 1], sway: 'up'});
    const sway = i < 3 ? 0 : [0, 1, 1, 0, -1][i - 3] ?? 0;
    const sx = AX + 1;
    f.set(left + 3, top - 1, 'S');
    f.set(left + 5, top - 1, 'S');
    f.line(sx, top - 2, sx + sway, top - 6, 'T');
    const r = i < 3 ? i + 1 : 4;
    f.disc(sx + sway, top - 6 - r, r, 'P', 'p');
    if (r >= 3) {
      f.set(sx + sway - r - 1, top - 6 - r, 'p');
      f.set(sx + sway + r + 1, top - 6 - r, 'p');
      f.set(sx + sway, top - 7 - 2 * r, 'p');
    }
  }),

  climb: frames(8, (f, i) => {
    const left = AX - 5;
    const top = AY - 8 + (i % 4 < 2 ? 0 : 1);
    f.stamp(BODY_UP, left, top);
    sprout(f, left + 2, top - 1, 'up');
    const a = i % 4 < 2;
    f.set(AX, top + (a ? -1 : 1), 'S');
    f.set(AX, top + (a ? 4 : 2), 'S');
    f.set(AX - 1, AY - 1 + (a ? 0 : -1), 'F');
    f.set(AX, AY - 1 + (a ? -1 : 0), 'F');
  }),

  hoist: frames(8, (f, i) => {
    const left = AX - 5 + Math.floor(i / 3);
    const top = AY - 8;
    f.stamp(BODY_UP, left, top);
    sprout(f, left + 2, top - 1, 1);
    f.set(AX + 1, top - 1, 'S');
    f.set(AX + 2, top - 1, 'S');
    f.set(AX - 1, AY - 1, 'F');
    f.set(AX, AY - 2, 'F');
  }),

  build: frames(12, (f, i) => {
    if (i >= 8) {
      standing(f, {bob: i === 9 || i === 10 ? 1 : 0, feet: [-1, 1 + (i % 2)]});
      return;
    }
    const left = AX - 3;
    const top = AY - 5;
    f.set(AX - 1, AY, 'F');
    f.set(AX + 1, AY, 'F');
    f.stamp(BODY_SQUASH, left, top);
    sprout(f, left + 2, top - 1, 1);
    if (i < 3) {
      f.set(left - 1, top + 3, 'S');
      f.set(left - 2, top + 2, 'K');
      f.set(left - 3, top + 2, 'K');
    } else if (i < 7) {
      f.set(left + 7, top + 2, 'S');
      f.set(left + 8, top + 1, 'K');
      f.set(left + 9, top + 1, 'K');
      f.set(left + 10, top + 1, 'k');
    } else {
      f.set(left + 7, top + 3, 'S');
      f.set(left + 8, top + 4, 'S');
    }
  }),

  shrug: frames(9, (f, i) => {
    const up = i >= 2 && i <= 6;
    const {left, top} = standing(f, {body: BODY_FRONT, bob: up ? 1 : 0});
    if (up) {
      f.set(left - 1, top + 2, 'S');
      f.set(left - 2, top + 1, 'S');
      f.set(left + 6, top + 2, 'S');
      f.set(left + 7, top + 1, 'S');
    } else {
      f.set(left - 1, top + 4, 'S');
      f.set(left + 6, top + 4, 'S');
    }
  }),

  tunnel: frames(8, (f, i) => {
    const {left, top} = standing(f, {dx: 1, feet: [-2, 0], sway: 1});
    const high = i < 4;
    const out = i % 4 >= 2;
    const y = top + (high ? 2 : 4);
    f.set(left + 6, y, 'F');
    if (out) {
      f.set(left + 7, y, 'F');
      f.set(left + 8, y, 'F');
      f.set(left + 9, y - 1, 'w');
      f.set(left + 9, y + 1, 'w');
    }
  }),

  delve: frames(8, (f, i) => {
    const {left, top} = standing(f, {feet: [-2, 1], sway: 1});
    if (i < 3) {
      f.set(left + 5, top - 1, 'S');
      f.line(left + 5, top - 1, left + 2, top - 5, 'T');
      f.line(left, top - 6, left + 4, top - 6, 'M');
      f.set(left - 1, top - 5, 'm');
      f.set(left + 5, top - 5, 'm');
    } else if (i < 5) {
      f.set(left + 6, top + 1, 'S');
      f.line(left + 6, top + 1, left + 10, top, 'T');
      f.line(left + 11, top - 3, left + 11, top + 2, 'M');
      f.set(left + 11, top - 4, 'm');
      f.set(left + 11, top + 3, 'm');
    } else {
      f.set(left + 6, top + 3, 'S');
      f.line(left + 6, top + 3, left + 9, top + 6, 'T');
      f.line(left + 8, top + 7, left + 12, top + 5, 'M');
      f.set(left + 7, top + 8, 'm');
      if (i === 5) {
        f.set(left + 11, top + 3, 'T');
        f.set(left + 13, top + 2, 'F');
      }
    }
  }),

  dig: frames(8, (f, i) => {
    const left = AX - 3;
    const top = AY - 5;
    f.set(AX - 2, AY, 'F');
    f.set(AX + 2, AY, 'F');
    f.stamp(BODY_SQUASH, left, top);
    sprout(f, left + 2, top - 1, i % 2 ? 1 : -1);
    const a = i % 4 < 2;
    f.set(a ? AX - 1 : AX + 1, AY, 'S');
    f.set(a ? AX - 1 : AX + 1, AY - 1, 'S');
    if (i % 4 === 2) {
      f.set(AX - 5, AY - 4, 'T');
      f.set(AX + 5, AY - 5, 'F');
    } else if (i % 4 === 3) {
      f.set(AX - 6, AY - 6, 'F');
      f.set(AX + 6, AY - 7, 'T');
    }
  }),

  stop: frames(4, (f, i) => {
    const {left, top} = standing(f, {body: BODY_FRONT, feet: [-2, 2], sway: i % 2 ? 1 : 0});
    const y = top + 3 - (i % 2);
    f.set(left - 1, y, 'S');
    f.set(left - 2, y, 'S');
    f.set(left - 3, y - 1, 'S');
    f.set(left + 6, y, 'S');
    f.set(left + 7, y, 'S');
    f.set(left + 8, y - 1, 'S');
  }),

  ohno: frames(8, (f, i) => {
    const jig = i % 2 ? 1 : 0;
    const {left, top} = standing(f, {body: BODY_WORRY, dx: jig, sway: 'up'});
    f.set(left - 1, top + 1, 'S');
    f.set(left, top - 1, 'S');
    f.set(left + 6, top + 1, 'S');
    f.set(left + 5, top - 1, 'S');
    if (i % 4 < 2) {
      f.set(left + 7, top - 3, 'w');
      f.set(left - 2, top - 2, 'w');
    }
  }),

  splat: frames(16, (f, i) => {
    if (i < 3) {
      const w = 7 + i;
      for (let x = 0; x < w; x++) {
        f.set(AX - (w >> 1) + x, AY, 'S');
        f.set(AX - (w >> 1) + x, AY - 1, x === 2 || x === w - 3 ? 'E' : 'B');
        if (i === 0 && x > 0 && x < w - 1) f.set(AX - (w >> 1) + x, AY - 2, 'H');
      }
      return;
    }
    const w = Math.min(13, 9 + (i - 3));
    const fade = i > 10 ? i - 10 : 0;
    for (let x = 0; x < w; x++) {
      if ((x * 7 + i) % 6 < fade) continue;
      f.set(AX - (w >> 1) + x, AY, x % 3 === 0 ? 'S' : 'B');
    }
    if (i < 9) {
      f.set(AX - 4 - (i >> 1), AY - 2 - (i % 3), 'Y');
      f.set(AX + 4 + (i >> 1), AY - 3 + (i % 3), 'Y');
    }
    sprout(f, AX + 1, AY - 1, 0);
  }),

  drown: frames(18, (f, i) => {
    const sink = Math.floor(i / 2);
    const top = AY - 8 + sink;
    f.stamp(BODY_WORRY, AX - 3, top);
    sprout(f, AX - 1, top - 1, 'up');
    const wave = i % 4 < 2 ? 0 : 1;
    f.set(AX - 4 - wave, top - 1, 'S');
    f.set(AX + 3 + wave, top - 1, 'S');
    f.set(AX - 4, top - 2 + wave, 'S');
    f.set(AX + 3, top - 2 + wave, 'S');
    if (i > 3) {
      f.set(AX - 1 + (i % 3), AY - 10 - (i % 5), 'p');
      f.set(AX + 2 - (i % 4), AY - 13 - ((i + 2) % 4), 'P');
    }
  }),

  burn: frames(14, (f, i) => {
    if (i < 9) {
      f.stamp(BODY_WORRY, AX - 3, AY - 6, i < 3 ? null : {H: 'c', B: 'C', S: 'C', W: 'c', E: 'R'});
      for (let k = 0; k < 6; k++) {
        const fx = AX - 3 + k;
        const h = 2 + ((k * 5 + i * 3) % 4);
        for (let y = 0; y < h; y++) {
          f.set(fx, AY - 6 - y + (i % 2), y < h - 1 ? 'R' : 'Y');
        }
      }
    } else {
      for (let k = 0; k < 4; k++) {
        f.set(AX - 2 + k, AY - (i - 9) * 2 - k, 'G');
      }
      f.set(AX - 1, AY, 'C');
      f.set(AX, AY, 'C');
      f.set(AX + 1, AY, 'C');
    }
  }),

  exit: frames(10, (f, i) => {
    if (i < 6) {
      const bob = [0, 1, 2, 2, 1, 0][i];
      const {left, top} = standing(f, {body: BODY_FRONT, bob, sway: 'up', feet: bob ? [-1, 1] : [-1, 1]});
      f.set(left - 1, top, 'S');
      f.set(left - 2, top - 1, 'S');
      f.set(left + 6, top, 'S');
      f.set(left + 7, top - 1, 'S');
    } else {
      const k = i - 6;
      const rows = BODY_FRONT.slice(0, 6 - k * 2 + 1);
      f.stamp(rows, AX - 3, AY - rows.length + 1);
      f.set(AX - 5 - k, AY - 8 - k, 'Y');
      f.set(AX + 4 + k, AY - 9 - k, 'Y');
      f.set(AX, AY - 11 - k * 2, 'w');
    }
  }),
};

const ANIM_LENGTH = Object.fromEntries(Object.entries(ANIMS).map(([k, v]) => [k, v.length]));

function toCanvas(list, mirror) {
  const c = new OffscreenCanvas(list.length * list[0].w, list[0].h);
  const ctx = c.getContext('2d');
  list.forEach((f, n) => {
    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        const col = f.px[y * f.w + x];
        if (col) {
          ctx.fillStyle = col;
          const tx = mirror ? 2 * AX - x : x;
          if (tx >= 0 && tx < f.w) {
            ctx.fillRect(n * f.w + tx, y, 1, 1);
          }
        }
      }
    }
  });
  return c;
}

// #region Objects

const OBJ = {
  shell: '#6f8f3a',
  shellLight: '#b4cf63',
  shellDark: '#3d5620',
  inside: '#160a04',
  vine: '#3f9a3a',
  vineDark: '#21612a',
  stone: '#8a8478',
  stoneDark: '#5a544c',
  door: '#8a5226',
  doorDark: '#5a3214',
  glow: '#ffcf6a',
  flame: '#ff9a2a',
  flameHot: '#fff0a0',
  snapGreen: '#3fae4a',
  snapDark: '#1f6a2a',
  snapPink: '#ff7aa8',
  snapRed: '#c2305a',
};

function hatchFrames() {
  return Array.from({length: 11}, (_, i) => {
    const f = new Frame(36, 24);
    const cx = 18;
    const open = Math.round((i / 10) * 6);
    // Interior, visible as the halves part.
    for (let y = 4; y < 22; y++) {
      for (let x = -5; x <= 5; x++) {
        const dy = (y - 12) / 10;
        if ((x / 6) ** 2 + dy * dy <= 1) f.set(cx + x, y, OBJ.inside);
      }
    }
    for (let y = 2; y < 23; y++) {
      for (let x = -13; x <= 13; x++) {
        const dx = x / 13;
        const dy = (y - 12) / 10;
        if (dx * dx + dy * dy > 1) continue;
        const side = x < 0 ? -1 : 1;
        const px = cx + x + side * open;
        const ridge = Math.abs(x) % 4 === 1;
        let c = ridge ? OBJ.shellDark : OBJ.shell;
        if (x < -6 && y < 10) c = OBJ.shellLight;
        if (dy > 0.75) c = OBJ.shellDark;
        if (x === 0 && open > 0) continue;
        f.set(px, y, c);
      }
    }
    // The stalk it hangs from.
    f.line(cx, 0, cx, 3, OBJ.vine);
    f.set(cx + 1, 1, OBJ.vineDark);
    f.set(cx - 2, 2, OBJ.vine);
    f.set(cx - 3, 1, OBJ.vine);
    return f;
  });
}

function exitFrames() {
  return Array.from({length: 6}, (_, i) => {
    const f = new Frame(32, 30);
    const cx = 16;
    const by = 29;
    for (let y = 6; y <= by; y++) {
      for (let x = -15; x <= 15; x++) {
        const dx = x / 15;
        const dy = (by - y) / 23;
        if (dx * dx + dy * dy > 1) continue;
        const stone = (Math.floor((x + 20) / 4) + Math.floor(y / 3) * 3) % 5;
        let c = stone === 0 ? OBJ.stoneDark : stone === 3 ? '#a09888' : OBJ.stone;
        if ((x + 20) % 4 === 0 || y % 3 === 0) c = '#4a443c';
        if (y < 10 && x < 0) c = '#b8b0a0';
        f.set(cx + x, y, c);
      }
    }
    // Doorway with warm light inside.
    for (let y = 13; y <= by; y++) {
      for (let x = -6; x <= 6; x++) {
        const dx = x / 6.5;
        const dy = (by - y) / 16;
        if (dx * dx + dy * dy > 1) continue;
        const t = Math.max(0, 1 - Math.hypot(x / 6, (by - y) / 10));
        f.set(cx + x, y, t > 0.55 ? OBJ.glow : t > 0.3 ? '#c9822a' : t > 0.12 ? '#5a2e10' : OBJ.inside);
      }
    }
    // The round door, swung open.
    for (let y = 15; y <= by; y++) {
      f.set(cx - 9, y, OBJ.doorDark);
      f.set(cx - 8, y, OBJ.door);
      if (y % 4 === 0) f.set(cx - 8, y, OBJ.doorDark);
    }
    f.set(cx - 7, 22, OBJ.glow);
    // Lanterns.
    const flick = [0, 1, 0, 2, 1, 0][i];
    for (const lx of [cx - 12, cx + 12]) {
      f.set(lx, 12, '#3a3a3a');
      f.set(lx - 1, 13, '#3a3a3a');
      f.set(lx + 1, 13, '#3a3a3a');
      f.set(lx, 13, flick === 2 ? OBJ.flameHot : OBJ.glow);
      f.set(lx, 14, flick ? OBJ.flame : OBJ.glow);
      f.set(lx - 1, 14, '#3a3a3a');
      f.set(lx + 1, 14, '#3a3a3a');
      f.set(lx, 15, '#3a3a3a');
    }
    // Pennant on top.
    f.line(cx, 0, cx, 6, '#d8d0c0');
    const wave = i % 3;
    f.set(cx + 1, 0, '#ff5a7a');
    f.set(cx + 2, 0 + (wave === 1 ? 1 : 0), '#ff5a7a');
    f.set(cx + 3, 1, '#ff5a7a');
    f.set(cx + 1, 1, '#ff5a7a');
    f.set(cx + 2, 1, '#ffd34a');
    f.set(cx + 4, 1 + (wave === 2 ? 1 : 0), '#ff5a7a');
    f.set(cx + 1, 2, '#ff5a7a');
    return f;
  });
}

function snapperFrames() {
  // 0-3 idle, 4-11 snapping.
  return Array.from({length: 12}, (_, i) => {
    const f = new Frame(22, 26);
    const cx = 11;
    const by = 25;
    const sway = i < 4 ? [0, 1, 0, -1][i] : 0;
    f.line(cx, by, cx + sway, 12, OBJ.snapDark);
    f.line(cx + 1, by, cx + 1 + sway, 12, OBJ.snapGreen);
    for (const [lx, ly, d] of [[cx - 1, by - 2, -1], [cx + 2, by - 4, 1]]) {
      f.line(lx, ly, lx + 4 * d, ly - 2, OBJ.snapGreen);
      f.line(lx, ly + 1, lx + 3 * d, ly - 1, OBJ.snapDark);
    }
    const hx = cx + sway;
    const hy = 8;
    let gap = i < 4 ? 4 : [0, 0, 1, 0, 1, 2, 3, 4][i - 4];
    if (i >= 4 && i < 6) gap = 0;
    // Upper and lower jaw.
    for (let x = -6; x <= 6; x++) {
      const curve = Math.round((x * x) / 12);
      f.set(hx + x, hy - gap - 2 + curve, OBJ.snapGreen);
      f.set(hx + x, hy - gap - 1 + curve, x % 2 ? OBJ.snapPink : '#ffffff');
      f.set(hx + x, hy + gap + 2 - curve, OBJ.snapGreen);
      f.set(hx + x, hy + gap + 1 - curve, x % 2 ? OBJ.snapPink : '#ffffff');
      if (Math.abs(x) < 6) f.set(hx + x, hy - gap - 3 + curve, OBJ.snapDark);
    }
    for (let y = -gap; y <= gap; y++) {
      for (let x = -4; x <= 4; x++) {
        if (Math.abs(y) < gap) f.set(hx + x, hy + y, OBJ.snapRed);
      }
    }
    if (i >= 4 && i < 10) {
      f.set(hx - 2, hy, '#ffe3b3');
      f.set(hx + 2, hy - 1, '#f07f2e');
    }
    return f;
  });
}

function torchFrames() {
  return Array.from({length: 4}, (_, i) => {
    const f = new Frame(8, 20);
    f.line(4, 8, 4, 19, '#6b4220');
    f.line(3, 8, 3, 19, '#8a5a2b');
    f.set(2, 8, '#555');
    f.set(5, 8, '#555');
    const h = [5, 6, 5, 7][i];
    for (let y = 0; y < h; y++) {
      const w = y < 2 ? 1 : y < 4 ? 2 : 1;
      for (let x = -w + 1; x < w; x++) {
        f.set(3 + x + (y > 3 && i % 2 ? 1 : 0), 7 - y, y < 2 ? OBJ.flameHot : y < 4 ? OBJ.flame : '#ff5a2a');
      }
    }
    return f;
  });
}

function crystalFrame(seed) {
  const f = new Frame(16, 16);
  const cols = ['#5ee0e6', '#a77bff', '#ff8ad8'];
  const base = cols[seed % 3];
  for (const [x0, h, lean] of [[4, 10, -1], [7, 14, 0], [10, 8, 1], [12, 5, 1]]) {
    for (let y = 0; y < h; y++) {
      const x = x0 + Math.round((lean * y) / 4);
      f.set(x, 15 - y, y > h - 3 ? '#ffffff' : base);
      f.set(x + 1, 15 - y, '#3b1f73');
    }
  }
  return f;
}

function shroomFrame(seed) {
  const f = new Frame(16, 16);
  const caps = ['#ff6b6b', '#ffb84a', '#c77dff'];
  const cap = caps[seed % 3];
  const s = 4 + (seed % 3);
  f.line(8, 15, 8, 15 - s, '#f2e6d0');
  f.line(9, 15, 9, 15 - s, '#c9b89a');
  for (let x = -4; x <= 5; x++) {
    const h = x <= -4 || x >= 5 ? 1 : 2;
    for (let y = 0; y < h; y++) f.set(8 + x, 15 - s - y, cap);
  }
  for (let x = -3; x <= 4; x++) f.set(8 + x, 15 - s - 2, cap);
  f.set(7, 15 - s - 1, '#ffffff');
  f.set(10, 15 - s - 2, '#ffffff');
  return f;
}

// #endregion

export function buildSprites() {
  const right = {};
  const left = {};
  for (const [name, list] of Object.entries(ANIMS)) {
    right[name] = toCanvas(list, false);
    left[name] = toCanvas(list, true);
  }
  const single = list => ({canvas: toCanvas(list, false), w: list[0].w, h: list[0].h, n: list.length});
  return {
    creature: {right, left, length: ANIM_LENGTH},
    hatch: single(hatchFrames()),
    exit: single(exitFrames()),
    snapper: single(snapperFrames()),
    torch: single(torchFrames()),
    crystal: single([crystalFrame(0), crystalFrame(1), crystalFrame(2)]),
    shroom: single([shroomFrame(0), shroomFrame(1), shroomFrame(2)]),
  };
}

// Which animation and frame shows a creature in its current state.
export function creatureFrame(c) {
  switch (c.state) {
    case 'walk':
      return ['walk', c.frame % 8];
    case 'fall':
      return ['fall', c.frame % 4];
    case 'glide':
      return ['glide', c.frame < 3 ? c.frame : 3 + (Math.floor(c.frame / 2) % 5)];
    case 'climb':
      return ['climb', c.frame % 8];
    case 'hoist':
      return ['hoist', Math.min(7, c.frame)];
    case 'build':
      return ['build', c.frame % 12];
    case 'shrug':
      return ['shrug', Math.min(8, c.frame)];
    case 'tunnel':
      return ['tunnel', c.frame % 8];
    case 'delve':
      return ['delve', c.frame % 8];
    case 'dig':
      return ['dig', c.frame % 8];
    case 'stop':
      return ['stop', Math.floor(c.frame / 4) % 4];
    case 'ohno':
      return ['ohno', c.frame % 8];
    case 'splat':
      return ['splat', Math.min(15, c.frame)];
    case 'drown':
      return ['drown', Math.min(17, c.frame)];
    case 'burn':
      return ['burn', Math.min(13, c.frame)];
    case 'exit':
      return ['exit', Math.min(9, c.frame)];
    default:
      return ['walk', 0];
  }
}

// The pose used for each skill's panel icon.
export const SKILL_ICONS = {
  climb: ['climb', 2],
  glide: ['glide', 5],
  pop: ['ohno', 0],
  stop: ['stop', 0],
  build: ['build', 5],
  tunnel: ['tunnel', 2],
  delve: ['delve', 4],
  dig: ['dig', 2],
};
