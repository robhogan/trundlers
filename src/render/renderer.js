import {VIEW_W, VIEW_H, SCREEN_W, TPS, SKILLS} from '../engine/constants.js';
import {hash2, noise1} from '../engine/rng.js';
import {FW, FH, AX, AY, creatureFrame, SKILL_ICONS} from './sprites.js';
import {drawText} from './font.js';

export const PANEL = {
  statusY: 160,
  buttonsY: 170,
  buttonW: 16,
  buttonH: 30,
  mapX: 208,
  mapY: 170,
  mapW: 112,
  mapH: 30,
};

// Panel buttons, left to right.
export const BUTTONS = ['rateDown', 'rateUp', ...SKILLS, 'pause', 'nuke', 'fast'];

const UI = {
  panel: '#1c2238',
  panelLight: '#2c3658',
  button: '#33406a',
  buttonLight: '#5a6ea8',
  buttonDark: '#151a2c',
  selected: '#ffd34a',
  text: '#f4ead0',
  dim: '#8f97b8',
  good: '#7be05f',
  warn: '#ff8a5a',
};

export class Renderer {
  constructor(sprites) {
    this.sprites = sprites;
    this.game = null;
  }

  // #region Level setup

  setGame(game) {
    this.game = game;
    const t = game.terrain;
    this.terrainCanvas = new OffscreenCanvas(t.w, t.h);
    this.terrainCtx = this.terrainCanvas.getContext('2d');
    this.terrainImage = new ImageData(new Uint8ClampedArray(t.color.buffer), t.w, t.h);
    this.terrainCtx.putImageData(this.terrainImage, 0, 0);
    t.takeDirty();
    this.sky = makeSky(game.theme);
    this.far = makeFar(game.theme, game.def.theme, game.w);
    this.stars = makeStars(game);
    this.map = new OffscreenCanvas(PANEL.mapW, PANEL.mapH);
    this.mapCtx = this.map.getContext('2d');
    this.mapImage = this.mapCtx.createImageData(PANEL.mapW, PANEL.mapH);
    this.mapAge = Infinity;
  }

  syncTerrain() {
    const d = this.game.terrain.takeDirty();
    if (d) {
      this.terrainCtx.putImageData(this.terrainImage, 0, 0, d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0);
      this.mapAge = Infinity;
    }
  }

  // #endregion

  // #region World

  drawWorld(ctx, camX, frame, {hover = null, showCursor = null} = {}) {
    const g = this.game;
    this.syncTerrain();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.clip();
    ctx.drawImage(this.sky, 0, 0);
    this.drawBackdrop(ctx, camX, frame);
    ctx.drawImage(this.far, Math.round(camX * FAR_DEPTH), 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);

    const x0 = Math.round(camX);
    for (const d of g.decor) {
      this.drawDecor(ctx, d, x0, frame);
    }
    for (const e of g.exits) {
      const s = this.sprites.exit;
      const n = Math.floor(frame / 8) % s.n;
      ctx.drawImage(s.canvas, n * s.w, 0, s.w, s.h, e.x - 16 - x0, e.y - 28, s.w, s.h);
    }
    ctx.drawImage(this.terrainCanvas, x0, 0, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    for (const e of g.entrances) {
      const s = this.sprites.hatch;
      const n = g.hatchFrame();
      ctx.drawImage(s.canvas, n * s.w, 0, s.w, s.h, e.x - 18 - x0, e.y - 26, s.w, s.h);
    }
    for (const t of g.traps) {
      const s = this.sprites.snapper;
      const n = t.busy > 0 ? 4 + Math.min(7, Math.floor((28 - t.busy) / 3)) : Math.floor(frame / 12) % 4;
      ctx.drawImage(s.canvas, n * s.w, 0, s.w, s.h, t.x - 11 - x0, t.y - 25, s.w, s.h);
    }

    const cr = this.sprites.creature;
    for (const c of g.creatures) {
      if (!c.alive) continue;
      const sx = c.x - x0;
      if (sx < -FW || sx > VIEW_W + FW) continue;
      const [anim, n] = creatureFrame(c);
      const sheet = c.dir < 0 ? cr.left[anim] : cr.right[anim];
      ctx.drawImage(sheet, n * FW, 0, FW, FH, sx - AX, c.y - AY, FW, FH);
      if (c.fuse > 0) {
        const digit = Math.ceil(c.fuse / TPS);
        drawText(ctx, digit, sx - 1, c.y - 18, '#fff', {small: true, shadow: '#000'});
      }
    }

    for (const z of g.hazards) {
      this.drawHazard(ctx, z, x0, frame);
    }
    for (const p of g.particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x) - x0, Math.round(p.y), 1, 1);
    }
    if (hover) {
      this.drawSelection(ctx, hover.x - x0, hover.y, frame);
    }
    if (showCursor) {
      this.drawCursor(ctx, showCursor.x, showCursor.y, hover != null);
    }
    ctx.restore();
  }

  drawBackdrop(ctx, camX, frame) {
    const th = this.game.theme;
    for (const s of this.stars) {
      const x = Math.round(s.x - camX * s.depth);
      if (x < 0 || x >= VIEW_W) continue;
      let y = s.y;
      let a = s.a;
      if (th.snow) {
        y = (s.y + frame * s.speed) % VIEW_H;
      } else if (th.embers) {
        y = VIEW_H - ((VIEW_H - s.y + frame * s.speed) % VIEW_H);
        a *= 0.5 + 0.5 * Math.sin(frame / 9 + s.phase);
      } else if (th.motes) {
        y = s.y + Math.sin(frame / 40 + s.phase) * 3;
      } else {
        a *= 0.65 + 0.35 * Math.sin(frame / 25 + s.phase);
      }
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = s.color;
      ctx.fillRect(x, Math.round(y), s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  drawDecor(ctx, d, x0, frame) {
    const s = this.sprites[d.type];
    if (!s) return;
    const n = d.type === 'torch' ? Math.floor(frame / 5 + d.x) % s.n : (d.v ?? 0) % s.n;
    ctx.drawImage(s.canvas, n * s.w, 0, s.w, s.h, d.x - (s.w >> 1) - x0, d.y - s.h + 1, s.w, s.h);
    if (d.type === 'torch') {
      ctx.globalAlpha = 0.08 + 0.03 * Math.sin(frame / 4 + d.x);
      ctx.fillStyle = '#ffb04a';
      ctx.beginPath();
      ctx.arc(d.x - x0, d.y - s.h + 6, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawHazard(ctx, z, x0, frame) {
    const w = this.game.theme.water;
    const lava = z.type === 'lava';
    const colors = lava ? {deep: '#8f1d05', surface: '#ff6a1a', foam: '#ffd34a'} : w;
    const sx = z.x - x0;
    if (sx > VIEW_W || sx + z.w < 0) return;
    ctx.globalAlpha = lava ? 0.95 : 0.82;
    ctx.fillStyle = colors.deep;
    ctx.fillRect(sx, z.y + 2, z.w, z.h - 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.surface;
    ctx.fillRect(sx, z.y + 1, z.w, 2);
    ctx.fillStyle = colors.foam;
    const shift = Math.floor(frame / (lava ? 6 : 4));
    for (let x = 0; x < z.w; x++) {
      const wx = z.x + x;
      if ((wx + shift) % 9 < 2) ctx.fillRect(sx + x, z.y, 1, 1);
      if ((wx - shift + 4) % 13 === 0) ctx.fillRect(sx + x, z.y + 2, 1, 1);
    }
    if (lava) {
      for (let i = 0; i < z.w / 12; i++) {
        const bx = Math.floor(hash2(i, Math.floor(frame / 20), 5) * z.w);
        const life = frame % 20;
        if (life < 8) {
          ctx.fillStyle = life < 4 ? '#ffd34a' : '#ff8a2a';
          ctx.fillRect(sx + bx, z.y - Math.floor(life / 2), 1, 1);
        }
      }
    }
  }

  drawSelection(ctx, x, y, frame) {
    ctx.fillStyle = frame % 20 < 10 ? '#fff' : '#ffd34a';
    const l = x - 6;
    const r = x + 5;
    const t = y - 12;
    const b = y + 1;
    for (const [cx, cy, dx, dy] of [[l, t, 1, 1], [r, t, -1, 1], [l, b, 1, -1], [r, b, -1, -1]]) {
      ctx.fillRect(cx, cy, 1, 1);
      ctx.fillRect(cx + dx, cy, 1, 1);
      ctx.fillRect(cx + 2 * dx, cy, 1, 1);
      ctx.fillRect(cx, cy + dy, 1, 1);
      ctx.fillRect(cx, cy + 2 * dy, 1, 1);
    }
  }

  drawCursor(ctx, x, y, active) {
    const col = active ? '#ffd34a' : '#ffffff';
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 6, y - 1, 4, 3);
    ctx.fillRect(x + 3, y - 1, 4, 3);
    ctx.fillRect(x - 1, y - 6, 3, 4);
    ctx.fillRect(x - 1, y + 3, 3, 4);
    ctx.fillStyle = col;
    ctx.fillRect(x - 5, y, 3, 1);
    ctx.fillRect(x + 3, y, 3, 1);
    ctx.fillRect(x, y - 5, 1, 3);
    ctx.fillRect(x, y + 3, 1, 3);
    ctx.fillRect(x, y, 1, 1);
  }

  // #endregion

  // #region Panel

  drawPanel(ctx, s) {
    const g = this.game;
    ctx.fillStyle = '#0b0e1a';
    ctx.fillRect(0, PANEL.statusY, SCREEN_W, 10);
    let x = 3;
    if (s.label) {
      drawText(ctx, s.label, x, PANEL.statusY + 2, UI.text);
    }
    const pct = Math.floor((g.saved * 100) / g.count);
    const needPct = Math.ceil((g.need * 100) / g.count);
    const y = PANEL.statusY + 2;
    x = 104;
    x += drawText(ctx, 'OUT ', x, y, UI.dim);
    drawText(ctx, g.alive, x, y, UI.text);
    x = 150;
    x += drawText(ctx, 'HOME ', x, y, UI.dim);
    x += drawText(ctx, `${pct}%`, x, y, g.saved >= g.need ? UI.good : UI.text);
    drawText(ctx, `/${needPct}%`, x + 1, y, UI.dim);
    const secs = g.secondsLeft();
    const time = `${Math.floor(secs / 60)}-${String(secs % 60).padStart(2, '0')}`;
    x = 262;
    x += drawText(ctx, 'TIME ', x, y, UI.dim);
    drawText(ctx, time, x, y, secs < 30 && s.frame % 30 < 15 ? UI.warn : UI.text);

    ctx.fillStyle = UI.panel;
    ctx.fillRect(0, PANEL.buttonsY, SCREEN_W, PANEL.buttonH);
    BUTTONS.forEach((b, i) => this.drawButton(ctx, b, i, s));
    this.drawMinimap(ctx, s);
  }

  drawButton(ctx, b, i, s) {
    const g = this.game;
    const x = i * PANEL.buttonW;
    const y = PANEL.buttonsY;
    const w = PANEL.buttonW;
    const h = PANEL.buttonH;
    const active = (b === s.selected) || (b === 'pause' && s.paused) || (b === 'fast' && s.fast) || (b === 'nuke' && (s.nukeArmed || g.nuking));
    const pressed = s.pressed === b;
    ctx.fillStyle = active ? '#4a5a92' : UI.button;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = pressed ? UI.buttonDark : UI.buttonLight;
    ctx.fillRect(x + 1, y + 1, w - 2, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 2);
    ctx.fillStyle = pressed ? UI.buttonLight : UI.buttonDark;
    ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillRect(x + w - 2, y + 1, 1, h - 2);

    let count = null;
    if (b === 'rateDown') count = g.minRate;
    else if (b === 'rateUp') count = g.rate;
    else if (SKILLS.includes(b)) count = g.skills[b];
    if (count != null) {
      const label = count > 0 || !SKILLS.includes(b) ? String(count) : '';
      drawText(ctx, label, x + 8, y + 3, '#fff', {small: true, align: 'center'});
    }

    const cx = x + 8;
    const cy = y + 18;
    if (SKILLS.includes(b)) {
      const [anim, n] = SKILL_ICONS[b];
      const sheet = this.sprites.creature.right[anim];
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 9, w - 4, h - 11);
      ctx.clip();
      if (g.skills[b] === 0) ctx.globalAlpha = 0.35;
      const oy = b === 'glide' ? 4 : b === 'climb' ? 1 : 0;
      ctx.drawImage(sheet, n * FW, 0, FW, FH, cx - AX - (b === 'climb' ? -2 : 0) - (b === 'delve' || b === 'tunnel' ? 2 : 0), y + 27 - AY + oy, FW, FH);
      ctx.restore();
    } else if (b === 'rateDown' || b === 'rateUp') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 4, cy, 8, 2);
      if (b === 'rateUp') ctx.fillRect(cx - 1, cy - 3, 2, 8);
    } else if (b === 'pause') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 4, cy - 5, 3, 11);
      ctx.fillRect(cx + 1, cy - 5, 3, 11);
    } else if (b === 'fast') {
      ctx.fillStyle = '#fff';
      for (const ox of [-5, 0]) {
        for (let k = 0; k < 5; k++) {
          ctx.fillRect(cx + ox + k, cy - 4 + k, 1, 9 - 2 * k);
        }
      }
    } else if (b === 'nuke') {
      const flash = s.nukeArmed && s.frame % 10 < 5;
      ctx.fillStyle = flash ? '#fff' : '#ff5a3a';
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ff5a3a' : '#ffd34a';
      ctx.fillRect(cx - 1, cy - 1, 2, 3);
      ctx.fillStyle = '#fff';
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.fillRect(Math.round(cx + Math.cos(a) * 6.5), Math.round(cy + 1 + Math.sin(a) * 6.5), 1, 1);
      }
    }
    if (b === s.selected) {
      ctx.strokeStyle = UI.selected;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
  }

  drawMinimap(ctx, s) {
    const g = this.game;
    const {mapX, mapY, mapW, mapH} = PANEL;
    if (this.mapAge > 6) {
      const data = this.mapImage.data;
      const t = g.terrain;
      for (let my = 0; my < mapH; my++) {
        for (let mx = 0; mx < mapW; mx++) {
          const x0 = Math.floor((mx * t.w) / mapW);
          const x1 = Math.floor(((mx + 1) * t.w) / mapW);
          const y0 = Math.floor((my * t.h) / mapH);
          const y1 = Math.floor(((my + 1) * t.h) / mapH);
          let hit = 0;
          let col = 0;
          const stepX = Math.max(1, (x1 - x0) >> 2);
          for (let y = y0; y < y1; y += 2) {
            for (let x = x0; x < x1; x += stepX) {
              const v = t.color[y * t.w + x];
              if (v) {
                hit++;
                col = v;
              }
            }
          }
          const i = (my * mapW + mx) * 4;
          if (hit) {
            data[i] = (col & 255) * 0.5 + 60;
            data[i + 1] = ((col >>> 8) & 255) * 0.5 + 60;
            data[i + 2] = ((col >>> 16) & 255) * 0.5 + 40;
            data[i + 3] = 255;
          } else {
            data[i] = 8;
            data[i + 1] = 10;
            data[i + 2] = 20;
            data[i + 3] = 255;
          }
        }
      }
      this.mapCtx.putImageData(this.mapImage, 0, 0);
      this.mapAge = 0;
    }
    this.mapAge++;
    ctx.drawImage(this.map, mapX, mapY);
    const sx = mapW / g.w;
    const sy = mapH / g.h;
    ctx.fillStyle = '#ffd34a';
    for (const e of g.exits) {
      ctx.fillRect(mapX + Math.round(e.x * sx) - 1, mapY + Math.round(e.y * sy) - 2, 3, 3);
    }
    for (const c of g.creatures) {
      if (!c.alive) continue;
      ctx.fillStyle = c.fuse > 0 ? '#ff5a3a' : '#7be05f';
      ctx.fillRect(mapX + Math.floor(c.x * sx), mapY + Math.floor((c.y - 4) * sy), 1, 1);
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    const vw = Math.max(4, Math.round(VIEW_W * sx));
    ctx.strokeRect(mapX + Math.round(s.camX * sx) + 0.5, mapY + 0.5, vw - 1, mapH - 1);
  }

  // #endregion
}

const FAR_DEPTH = 0.25;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(Math.min(255, v * f)));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

// A distant silhouette layer that scrolls slower than the terrain.
function makeFar(theme, name, levelW) {
  const w = Math.ceil(VIEW_W + (levelW - VIEW_W) * FAR_DEPTH) + 1;
  const c = new OffscreenCanvas(w, VIEW_H);
  const ctx = c.getContext('2d');
  const base = theme.sky[theme.sky.length - 1];
  const near = shade(base, 1.35);
  const far = shade(base, 1.15);
  const ridge = (color, top, amp, freq, seed, jag = 0) => {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const n = noise1(x * freq, seed) * 0.75 + noise1(x * freq * 3.1, seed + 9) * 0.25;
      const j = jag ? Math.abs(((x * jag) % 2) - 1) * 6 : 0;
      const y = Math.round(top - n * amp - j);
      ctx.fillRect(x, y, 1, VIEW_H - y);
    }
  };
  switch (name) {
    case 'cavern': {
      ctx.fillStyle = far;
      for (let x = 0; x < w; x += 1) {
        const h = Math.max(0, noise1(x / 9, 41) - 0.35) * 70 + (hash2(Math.floor(x / 7), 0, 42) < 0.2 ? 14 : 0);
        ctx.fillRect(x, 0, 1, Math.round(h));
      }
      ridge(near, 150, 40, 1 / 23, 43);
      break;
    }
    case 'ruins': {
      ridge(far, 130, 26, 1 / 70, 51);
      ctx.fillStyle = near;
      for (let x = 20; x < w; x += 46 + Math.floor(hash2(x, 1, 52) * 40)) {
        const h = 30 + Math.floor(hash2(x, 2, 53) * 50);
        const broken = hash2(x, 3, 54) < 0.4;
        ctx.fillRect(x, VIEW_H - h, 8, h);
        ctx.fillRect(x - 2, VIEW_H - h, 12, 3);
        if (!broken && hash2(x, 4, 55) < 0.5) {
          ctx.fillRect(x, VIEW_H - h - 4, 30, 4);
          ctx.fillRect(x + 24, VIEW_H - h, 8, h);
        }
      }
      break;
    }
    case 'frost': {
      ridge(far, 120, 60, 1 / 45, 61, 0.21);
      ridge(near, 150, 34, 1 / 30, 62);
      break;
    }
    case 'ember': {
      ctx.fillStyle = far;
      for (let x = 0; x < w; x++) {
        const v = Math.abs(((x + 90) % 260) - 130) / 130;
        const y = Math.round(60 + v * 70 + noise1(x / 12, 71) * 8);
        ctx.fillRect(x, y, 1, VIEW_H - y);
      }
      ctx.fillStyle = 'rgba(255, 106, 26, 0.25)';
      for (let x = 130 - 90; x < w; x += 260) {
        ctx.fillRect(x - 6, 58, 12, 4);
      }
      ridge(near, 152, 18, 1 / 25, 72);
      break;
    }
    default: {
      ctx.fillStyle = 'rgba(255, 244, 214, 0.85)';
      ctx.beginPath();
      ctx.arc(Math.round(w * 0.3), 34, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.sky[1];
      ctx.beginPath();
      ctx.arc(Math.round(w * 0.3) + 5, 31, 10, 0, Math.PI * 2);
      ctx.fill();
      ridge(far, 125, 30, 1 / 80, 81);
      ridge(near, 148, 22, 1 / 50, 82);
    }
  }
  return c;
}

function makeSky(theme) {
  const c = new OffscreenCanvas(VIEW_W, VIEW_H);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  theme.sky.forEach((col, i) => grad.addColorStop(i / (theme.sky.length - 1), col));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  return c;
}

function makeStars(game) {
  const th = game.theme;
  const out = [];
  const n = th.snow ? 90 : th.embers ? 60 : th.motes ? 50 : 110;
  for (let i = 0; i < n; i++) {
    const depth = th.snow || th.embers ? 0.6 + hash2(i, 9, 3) * 0.3 : 0.15 + hash2(i, 9, 3) * 0.3;
    const span = VIEW_W + game.w * depth;
    out.push({
      x: hash2(i, 1, 1) * span,
      y: hash2(i, 2, 2) * VIEW_H * (th.stars ? 0.8 : 1),
      depth,
      size: hash2(i, 3, 3) < 0.15 ? 2 : 1,
      a: 0.25 + hash2(i, 4, 4) * 0.6,
      phase: hash2(i, 5, 5) * 6.28,
      speed: 0.15 + hash2(i, 6, 6) * 0.35,
      color: th.snow ? '#ffffff' : th.embers ? (i % 3 ? '#ff8a2a' : '#ffd34a') : th.motes ? (i % 2 ? th.motes : '#5ee0e6') : i % 7 === 0 ? '#ffe9a8' : '#cfd8ff',
    });
  }
  return out;
}
