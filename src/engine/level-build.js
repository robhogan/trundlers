import {AIR, EARTH, STEEL, ONEWAY_LEFT, ONEWAY_RIGHT, LEVEL_H} from './constants.js';
import {Terrain} from './terrain.js';
import {MATERIALS, THEMES, pack, unpack, mix, scale} from './materials.js';
import {noise1, noise2} from './rng.js';

// Level terrain is a list of shape operations painted in order:
//
//   {rect: [x, y, w, h], m: 'earth'}
//   {oval: [cx, cy, rx, ry], m: 'rock'}
//   {poly: [x0, y0, x1, y1, ...], m: 'brick'}
//   {blob: [cx, cy, rx, ry], m: 'rock', rough: 0.3, seed: 1}
//   {ground: [x0, x1, top, amp], m: 'earth', seed: 2}   (fills down to the bottom)
//   {..., erase: true}                                   (cuts the shape out)
//   {..., under: true}                                   (paints only into air)
//   {..., oneway: 'left' | 'right'}                      (marks existing terrain)
//
// The 'steel' material is indestructible.

function shapeOf(op) {
  if (op.rect) {
    const [x, y, w, h] = op.rect;
    return {x0: x, y0: y, x1: x + w - 1, y1: y + h - 1, test: () => true};
  }
  if (op.oval) {
    const [cx, cy, rx, ry] = op.oval;
    return {
      x0: Math.floor(cx - rx),
      y0: Math.floor(cy - ry),
      x1: Math.ceil(cx + rx),
      y1: Math.ceil(cy + ry),
      test: (x, y) => {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        return dx * dx + dy * dy <= 1;
      },
    };
  }
  if (op.blob) {
    const [cx, cy, rx, ry] = op.blob;
    const rough = op.rough ?? 0.25;
    const seed = op.seed ?? 7;
    return {
      x0: Math.floor(cx - rx * (1 + rough)),
      y0: Math.floor(cy - ry * (1 + rough)),
      x1: Math.ceil(cx + rx * (1 + rough)),
      y1: Math.ceil(cy + ry * (1 + rough)),
      test: (x, y) => {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const a = Math.atan2(dy, dx);
        const r = 1 + rough * (noise1((a + Math.PI) * 2.2, seed) - 0.5) * 2 + rough * 0.4 * (noise2(x / 5, y / 5, seed) - 0.5);
        return dx * dx + dy * dy <= r * r;
      },
    };
  }
  if (op.poly) {
    const p = op.poly;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]);
      x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]);
      y1 = Math.max(y1, p[i + 1]);
    }
    return {
      x0: Math.floor(x0),
      y0: Math.floor(y0),
      x1: Math.ceil(x1),
      y1: Math.ceil(y1),
      test: (x, y) => {
        const px = x + 0.5;
        const py = y + 0.5;
        let inside = false;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
            inside = !inside;
          }
        }
        return inside;
      },
    };
  }
  if (op.ground) {
    const [gx0, gx1, top, amp] = op.ground;
    const seed = op.seed ?? 3;
    const freq = op.freq ?? 1 / 40;
    return {
      x0: gx0,
      y0: Math.floor(top - amp),
      x1: gx1 - 1,
      y1: LEVEL_H - 1,
      test: (x, y) => y >= top + Math.round((noise1(x * freq, seed) - 0.5) * 2 * amp),
    };
  }
  throw new Error(`Unknown terrain shape: ${JSON.stringify(op)}`);
}

const ARROW_W = 10;
const ARROW_H = 9;

// A chevron pattern so one-way terrain shows which way it gives.
function onArrow(x, y, dir) {
  const ax = ((x % ARROW_W) + ARROW_W) % ARROW_W;
  const ay = y % ARROW_H;
  const dy = Math.abs(ay - 4);
  const tip = dir > 0 ? 6 - dy : 2 + dy;
  return ax === tip || ax === tip + (dir > 0 ? -1 : 1);
}

export function buildLevel(def) {
  const w = def.width;
  const h = LEVEL_H;
  const terrain = new Terrain(w, h);
  const theme = THEMES[def.theme] ?? THEMES.meadow;
  const matNames = Object.keys(MATERIALS);
  const mat = new Uint8Array(w * h);

  for (const op of def.terrain) {
    const s = shapeOf(op);
    const x0 = Math.max(0, s.x0);
    const x1 = Math.min(w - 1, s.x1);
    const y0 = Math.max(0, s.y0);
    const y1 = Math.min(h - 1, s.y1);
    const m = op.m ?? 'earth';
    const mIndex = matNames.indexOf(m);
    if (mIndex < 0 && !op.erase && !op.oneway) {
      throw new Error(`Unknown material ${m}`);
    }
    const kind = MATERIALS[m]?.steel ? STEEL : EARTH;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!s.test(x, y)) {
          continue;
        }
        const i = y * w + x;
        if (op.erase) {
          terrain.kind[i] = AIR;
          mat[i] = 0;
        } else if (op.oneway) {
          if (terrain.kind[i] === EARTH) {
            terrain.kind[i] = op.oneway === 'left' ? ONEWAY_LEFT : ONEWAY_RIGHT;
          }
        } else if (!op.under || terrain.kind[i] === AIR) {
          terrain.kind[i] = kind;
          mat[i] = mIndex + 1;
        }
      }
    }
  }

  // Colour every pixel, then shade by exposure: a top layer where a surface
  // faces the sky, dark undersides and lit left edges.
  const solid = (x, y) => x >= 0 && x < w && y >= 0 && y < h && terrain.kind[y * w + x] !== AIR;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const k = terrain.kind[i];
      if (k === AIR) {
        continue;
      }
      const material = MATERIALS[matNames[mat[i] - 1]];
      let c = material.color(x, y);
      if (k !== STEEL) {
        if (material.top) {
          const depth = material.top.depth(x);
          let d = 0;
          while (d < depth && solid(x, y - d - 1)) {
            d++;
          }
          if (d < depth && y - d - 1 >= 0) {
            c = material.top.color(x, y, d);
          }
        }
        if (!solid(x, y + 1)) {
          c = scale(c, 0.62);
        } else if (!solid(x, y + 2)) {
          c = scale(c, 0.8);
        }
        if (!solid(x - 1, y)) {
          c = scale(c, 1.15);
        } else if (!solid(x + 1, y)) {
          c = scale(c, 0.85);
        }
        if (k === ONEWAY_LEFT || k === ONEWAY_RIGHT) {
          if (onArrow(x, y, k === ONEWAY_RIGHT ? 1 : -1)) {
            c = mix(c, [255, 255, 255], 0.55);
          } else {
            c = scale(c, 0.85);
          }
        }
      }
      terrain.color[i] = pack(c);
    }
  }

  return {terrain, theme, brickColor: pack(theme.brick), brickShade: pack(scale(theme.brick, 0.7))};
}

export {unpack};
