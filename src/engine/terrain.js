import {AIR, STEEL, ONEWAY_LEFT, ONEWAY_RIGHT} from './constants.js';

// Pixel terrain: a kind per pixel for the simulation and a packed ABGR colour
// per pixel for drawing. Changes are tracked as a dirty rectangle so the
// renderer can upload only what moved.
export class Terrain {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.kind = new Uint8Array(w * h);
    this.color = new Uint32Array(w * h);
    this.dirty = {x0: 0, y0: 0, x1: w, y1: h};
  }

  kindAt(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) {
      return AIR;
    }
    return this.kind[y * this.w + x];
  }

  solid(x, y) {
    return this.kindAt(x, y) !== AIR;
  }

  anySolid(x0, y0, x1, y1) {
    const xa = Math.min(x0, x1);
    const xb = Math.max(x0, x1);
    for (let y = y0; y <= y1; y++) {
      for (let x = xa; x <= xb; x++) {
        if (this.solid(x, y)) {
          return true;
        }
      }
    }
    return false;
  }

  // Whether a creature working in direction dir (-1 or 1, or 0 for straight
  // down) can remove the pixel. One-way pixels give only in their direction.
  removable(x, y, dir) {
    const k = this.kindAt(x, y);
    if (k === STEEL) {
      return false;
    }
    if (k === ONEWAY_LEFT) {
      return dir <= 0;
    }
    if (k === ONEWAY_RIGHT) {
      return dir >= 0;
    }
    return true;
  }

  remove(x, y, dir) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) {
      return false;
    }
    const i = y * this.w + x;
    if (this.kind[i] === AIR || !this.removable(x, y, dir)) {
      return false;
    }
    this.kind[i] = AIR;
    this.color[i] = 0;
    this.touch(x, y);
    return true;
  }

  add(x, y, kind, color) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) {
      return false;
    }
    const i = y * this.w + x;
    if (this.kind[i] !== AIR) {
      return false;
    }
    this.kind[i] = kind;
    this.color[i] = color;
    this.touch(x, y);
    return true;
  }

  touch(x, y) {
    const d = this.dirty;
    if (d == null) {
      this.dirty = {x0: x, y0: y, x1: x + 1, y1: y + 1};
      return;
    }
    if (x < d.x0) d.x0 = x;
    if (y < d.y0) d.y0 = y;
    if (x + 1 > d.x1) d.x1 = x + 1;
    if (y + 1 > d.y1) d.y1 = y + 1;
  }

  takeDirty() {
    const d = this.dirty;
    this.dirty = null;
    return d;
  }
}
