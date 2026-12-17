import {drawText, textWidth} from '../render/font.js';

// A clickable text button drawn on the canvas.
export class Button {
  constructor(label, x, y, action, {w = null, h = 13, align = 'center', key = null} = {}) {
    this.label = label;
    this.w = w ?? textWidth(label) + 12;
    this.h = h;
    this.x = align === 'center' ? Math.round(x - this.w / 2) : x;
    this.y = y;
    this.action = action;
    this.key = key;
    this.disabled = false;
  }

  hit(p) {
    return !this.disabled && p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h;
  }

  draw(ctx, hover, focused = false) {
    const lit = (hover || focused) && !this.disabled;
    ctx.fillStyle = lit ? '#ffd34a' : '#0b0e1a';
    ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.fillStyle = lit ? '#3a2a08' : '#2c3658';
    ctx.fillRect(this.x + 1, this.y + 1, this.w - 2, this.h - 2);
    ctx.fillStyle = lit ? '#ffe9a0' : '#3d4a78';
    ctx.fillRect(this.x + 1, this.y + 1, this.w - 2, 1);
    const label = typeof this.label === 'function' ? this.label() : this.label;
    drawText(ctx, label, this.x + this.w / 2, this.y + Math.floor((this.h - 7) / 2), this.disabled ? '#5a6488' : lit ? '#fff7d6' : '#f4ead0', {align: 'center'});
  }
}

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5, 7, 16, 0.86)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#5a6ea8';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
