import {SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, TICK_MS, SKILLS, SKILL_NAMES, SKILL_HELP} from '../engine/constants.js';
import {Game, creatureLabel} from '../engine/game.js';
import {Renderer, PANEL, BUTTONS} from '../render/renderer.js';
import {FW, FH, AX, AY, SKILL_ICONS} from '../render/sprites.js';
import {drawText, drawOutlined, textWidth, wrap} from '../render/font.js';
import {RATINGS} from '../levels/index.js';
import {TITLE_SONG} from '../audio/songs.js';
import {Button, panel} from './widgets.js';
import {TITLE_SCENE} from './title-scene.js';

const RATE_REPEAT_MS = 70;
const RATE_DELAY_MS = 320;
const NUKE_CONFIRM_MS = 2000;
const END_DELAY_MS = 1600;
// How far a finger may slide, in CSS pixels, before a tap turns into a scroll.
const TOUCH_SLOP_PX = 12;
const MOUSE_SLOP_PX = 6;
// How far around a fingertip to look for a creature, in game pixels.
const TOUCH_REACH = 6;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// #region Menu screen base

class MenuScreen {
  constructor(app) {
    this.app = app;
    this.buttons = [];
    this.focus = -1;
    this.cursor = 'default';
  }

  hovered() {
    const m = this.app.mouse;
    return m.inside ? this.buttons.find(b => b.hit(m)) : null;
  }

  drawButtons(ctx) {
    const h = this.hovered();
    this.buttons.forEach((b, i) => b.draw(ctx, b === h, i === this.focus));
  }

  pointerDown(p) {
    const b = this.buttons.find(b => b.hit(p));
    if (b) {
      this.app.audio.play('select');
      b.action();
      return true;
    }
    return false;
  }

  key(k) {
    const enabled = this.buttons.filter(b => !b.disabled);
    if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'Tab') {
      this.moveFocus(1);
    } else if (k === 'ArrowUp' || k === 'ArrowLeft') {
      this.moveFocus(-1);
    } else if ((k === 'Enter' || k === ' ') && this.buttons[this.focus] && !this.buttons[this.focus].disabled) {
      this.app.audio.play('select');
      this.buttons[this.focus].action();
    } else {
      const b = enabled.find(b => b.key && b.key === k.toLowerCase());
      if (b) {
        this.app.audio.play('select');
        b.action();
      }
    }
  }

  moveFocus(d) {
    const n = this.buttons.length;
    if (n === 0) return;
    let i = this.focus;
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      if (!this.buttons[i].disabled) break;
    }
    this.focus = i;
  }
}

// #endregion

// #region Title

export class TitleScreen extends MenuScreen {
  constructor(app) {
    super(app);
    this.renderer = new Renderer(app.sprites);
    this.newScene();
    const s = app.settings;
    const cx = SCREEN_W / 2;
    this.buttons = [
      new Button('PLAY', cx, 76, () => app.go(new SelectScreen(app)), {w: 96, key: 'p'}),
      new Button('HOW TO PLAY', cx, 92, () => app.go(new HelpScreen(app)), {w: 96, key: 'h'}),
      new Button(() => `MUSIC: ${s.music ? 'ON' : 'OFF'}`, cx, 108, () => app.toggle('music'), {w: 96, key: 'm'}),
      new Button(() => `SOUND: ${s.sound ? 'ON' : 'OFF'}`, cx, 124, () => app.toggle('sound'), {w: 96, key: 's'}),
      new Button('FULL SCREEN', cx, 140, () => app.fullscreen(), {w: 96, key: 'f'}),
      new Button('MOVE PROGRESS', cx, 156, () => app.go(new ProgressScreen(app)), {w: 96, key: 'v'}),
    ];
    this.focus = 0;
    app.audio.playSong(TITLE_SONG);
  }

  newScene() {
    this.scene = new Game(TITLE_SCENE);
    this.renderer.setGame(this.scene);
    this.acc = 0;
    this.camX = 0;
  }

  update(dt) {
    this.acc += dt;
    while (this.acc >= TICK_MS) {
      this.acc -= TICK_MS;
      this.scene.step();
      this.scene.takeEvents();
      // Give the odd walker a job, for show.
      if (this.scene.tick % 37 === 0) {
        const walkers = this.scene.creatures.filter(c => c.alive && c.state === 'walk' && c.x > 40 && c.x < this.scene.w - 40);
        const c = walkers[Math.floor(Math.random() * walkers.length)];
        const jobs = ['build', 'build', 'tunnel', 'glide', 'climb', 'stop'];
        if (c) {
          const job = jobs[Math.floor(Math.random() * jobs.length)];
          this.scene.skills[job] = 99;
          if (job !== 'stop' || this.scene.creatures.filter(o => o.alive && o.state === 'stop').length < 2) {
            this.scene.assign(c, job);
          }
        }
      }
      const stoppers = this.scene.creatures.filter(o => o.alive && o.state === 'stop');
      if (stoppers.length && this.scene.tick % 200 === 0) {
        this.scene.skills.pop = 9;
        this.scene.assign(stoppers[0], 'pop');
      }
      if (this.scene.done || this.scene.tick > 4000) {
        this.newScene();
      }
    }
    this.camX = (0.5 - 0.5 * Math.cos(this.app.frame / 700)) * (this.scene.w - VIEW_W);
  }

  draw(ctx) {
    const f = this.app.frame;
    ctx.fillStyle = this.scene.theme.sky[0];
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    ctx.save();
    ctx.translate(0, SCREEN_H - VIEW_H);
    this.renderer.drawWorld(ctx, this.camX, f);
    ctx.restore();
    drawLogo(ctx, SCREEN_W / 2, 14, f);
    drawText(ctx, 'GUIDE THE LITTLE WALKERS HOME', SCREEN_W / 2, 52, '#cfd8ff', {align: 'center', shadow: '#000'});
    this.drawButtons(ctx);
  }
}

export function drawLogo(ctx, cx, y, frame) {
  const text = 'TRUNDLERS';
  const scale = 3;
  const w = textWidth(text, {scale}) + 2 * scale * (text.length - 1);
  let x = Math.round(cx - w / 2);
  const colors = ['#ff9a3c', '#ffb84a', '#ffd34a', '#7be05f', '#5ee0e6', '#7be05f', '#ffd34a', '#ffb84a', '#ff9a3c'];
  [...text].forEach((ch, i) => {
    const bob = Math.round(Math.sin(frame / 14 + i * 0.7) * 1.5);
    const cw = textWidth(ch, {scale});
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 2; dy++) {
        drawText(ctx, ch, x + dx * 2, y + bob + dy * 2, '#1a0f1f', {scale});
      }
    }
    drawText(ctx, ch, x, y + bob, colors[i], {scale});
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y + bob, cw, 2 * scale);
    ctx.clip();
    drawText(ctx, ch, x, y + bob, '#fff7d6', {scale});
    ctx.restore();
    x += cw + scale * 3;
  });
}

// #endregion

// #region Level select

export class SelectScreen extends MenuScreen {
  constructor(app) {
    super(app);
    this.rating = app.settings.rating ?? 0;
    this.build();
  }

  build() {
    const app = this.app;
    this.buttons = [];
    RATINGS.forEach((r, i) => {
      const b = new Button(r.name.toUpperCase(), 6 + i * 62, 22, () => {
        this.rating = i;
        app.settings.rating = i;
        app.saveSettings();
        this.build();
      }, {w: 58, align: 'left'});
      b.tab = i;
      this.buttons.push(b);
    });
    const levels = RATINGS[this.rating].levels;
    levels.forEach((l, i) => {
      const unlocked = app.isUnlocked(this.rating, i);
      const b = new Button('', 10, 42 + i * 16, () => app.go(new BriefScreen(app, this.rating, i)), {w: 300, h: 14, align: 'left'});
      b.level = l;
      b.index = i;
      b.disabled = !unlocked;
      this.buttons.push(b);
    });
    this.buttons.push(new Button('BACK', SCREEN_W / 2, 184, () => app.go(new TitleScreen(app)), {w: 70}));
    if (this.focus < 0 || this.focus >= this.buttons.length) {
      this.focus = RATINGS.length;
    }
  }

  key(k) {
    if (k === 'Escape') {
      this.app.go(new TitleScreen(this.app));
      return;
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      this.rating = (this.rating + (k === 'ArrowLeft' ? RATINGS.length - 1 : 1)) % RATINGS.length;
      this.app.settings.rating = this.rating;
      this.build();
      return;
    }
    super.key(k);
  }

  update() {}

  draw(ctx) {
    drawBackdrop(ctx, this.app.frame);
    drawText(ctx, 'CHOOSE A LEVEL', SCREEN_W / 2, 7, '#ffd34a', {align: 'center', shadow: '#000'});
    const h = this.hovered();
    for (const [i, b] of this.buttons.entries()) {
      if (b.tab != null) {
        const on = b.tab === this.rating;
        b.draw(ctx, b === h || on, i === this.focus);
        continue;
      }
      if (b.level) {
        const lit = (b === h || i === this.focus) && !b.disabled;
        ctx.fillStyle = lit ? 'rgba(255, 211, 74, 0.18)' : i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        const id = b.level.id;
        const best = this.app.progress.best[id];
        const done = best != null && best >= b.level.need;
        const col = b.disabled ? '#4a5270' : lit ? '#fff7d6' : '#f4ead0';
        drawText(ctx, String(b.index + 1).padStart(2, ' '), b.x + 4, b.y + 4, b.disabled ? '#4a5270' : '#ffd34a');
        drawText(ctx, b.disabled ? '^' : b.level.name, b.x + 22, b.y + 4, col);
        if (done) {
          const pct = Math.floor((best * 100) / b.level.count);
          drawText(ctx, `${pct}%`, b.x + b.w - 18, b.y + 4, '#7be05f', {align: 'right'});
          drawText(ctx, '~', b.x + b.w - 10, b.y + 4, '#7be05f');
        }
        continue;
      }
      b.draw(ctx, b === h, i === this.focus);
    }
  }
}

// #endregion

// #region Briefing

export class BriefScreen extends MenuScreen {
  constructor(app, rating, index) {
    super(app);
    this.rating = rating;
    this.index = index;
    this.def = RATINGS[rating].levels[index];
    const g = new Game(this.def);
    this.preview = levelPreview(g, app.sprites);
    const pw = this.preview.width;
    const ph = this.preview.height;
    this.previewH = Math.min(64, Math.round((ph * 304) / pw));
    // The stats take four rows under the preview, and the hint goes below them.
    this.hintY = 40 + this.previewH + 8 + 40;
    this.buttons = [
      new Button('BACK', 80, 182, () => app.go(new SelectScreen(app)), {w: 70}),
      new Button("LET'S GO!", 240, 182, () => this.start(), {w: 90}),
    ];
    // The hint gives the trick away, so it waits until asked for.
    if (this.def.hint && !app.hintsShown.has(this.def.id)) {
      this.hintButton = new Button('SHOW HINT', SCREEN_W / 2, this.hintY + 1, () => this.showHint(), {w: 80, key: 'h'});
      this.buttons.push(this.hintButton);
    }
    this.focus = 1;
  }

  showHint() {
    this.app.hintsShown.add(this.def.id);
    this.buttons = this.buttons.filter(b => b !== this.hintButton);
    this.hintButton = null;
  }

  start() {
    this.app.go(new PlayScreen(this.app, this.rating, this.index));
  }

  key(k) {
    if (k === 'Escape') {
      this.app.go(new SelectScreen(this.app));
    } else {
      super.key(k);
    }
  }

  pointerDown(p) {
    if (!super.pointerDown(p) && p.y < 176) {
      this.start();
    }
  }

  update() {}

  draw(ctx) {
    const d = this.def;
    drawBackdrop(ctx, this.app.frame);
    const r = RATINGS[this.rating];
    drawText(ctx, `${r.name} ${this.index + 1}`, SCREEN_W / 2, 6, '#8f97b8', {align: 'center'});
    const scale = textWidth(d.name, {scale: 2}) <= 300 ? 2 : 1;
    drawText(ctx, d.name, SCREEN_W / 2, 18, '#ffd34a', {align: 'center', scale, shadow: '#000'});

    const sw = 304;
    const sh = this.previewH;
    const sx = (SCREEN_W - sw) / 2;
    ctx.fillStyle = '#000';
    ctx.fillRect(sx - 1, 39, sw + 2, sh + 2);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.preview, sx, 40, sw, sh);
    ctx.imageSmoothingEnabled = false;

    let y = 40 + sh + 8;
    const lines = [
      ['TRUNDLERS', `${d.count}`],
      ['GET HOME', `${d.need}  (${Math.ceil((d.need * 100) / d.count)}%)`],
      ['RELEASE RATE', `${d.rate}`],
      ['TIME', `${d.time} MINUTE${d.time === 1 ? '' : 'S'}`],
    ];
    for (const [k, v] of lines) {
      drawText(ctx, k, 150, y, '#8f97b8', {align: 'right'});
      drawText(ctx, v, 162, y, '#f4ead0');
      y += 10;
    }
    if (this.hintButton) {
      y += 15;
    } else if (d.hint) {
      for (const line of wrap(d.hint, 290)) {
        drawText(ctx, line, SCREEN_W / 2, y + 2, '#7be05f', {align: 'center'});
        y += 9;
      }
    }
    // The skills on offer.
    const iy = Math.max(y + 4, 146);
    SKILLS.forEach((s, i) => {
      const x = SCREEN_W / 2 - 4 * 20 + i * 20 + 2;
      const n = d.skills?.[s] ?? 0;
      drawSkillIcon(ctx, this.app.sprites, s, x + 8, iy + 20, n === 0);
      drawText(ctx, n, x + 8, iy + 22, n ? '#fff' : '#4a5270', {small: true, align: 'center'});
    });
    this.drawButtons(ctx);
  }
}

export function drawSkillIcon(ctx, sprites, skill, cx, bottom, dim = false) {
  const [anim, n] = SKILL_ICONS[skill];
  const sheet = sprites.creature.right[anim];
  ctx.save();
  if (dim) ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.rect(cx - 9, bottom - 20, 18, 20);
  ctx.clip();
  const oy = skill === 'glide' ? 3 : 0;
  ctx.drawImage(sheet, n * FW, 0, FW, FH, cx - AX + (skill === 'climb' ? 2 : 0) - (skill === 'delve' || skill === 'tunnel' ? 2 : 0), bottom - AY - 1 + oy, FW, FH);
  ctx.restore();
}

function levelPreview(game, sprites) {
  const t = game.terrain;
  const c = new OffscreenCanvas(t.w, t.h);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, t.h);
  game.theme.sky.forEach((col, i) => grad.addColorStop(i / (game.theme.sky.length - 1), col));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, t.w, t.h);
  const tc = new OffscreenCanvas(t.w, t.h);
  tc.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(t.color.slice().buffer), t.w, t.h), 0, 0);
  for (const e of game.exits) {
    const s = sprites.exit;
    ctx.drawImage(s.canvas, 0, 0, s.w, s.h, e.x - 16, e.y - 28, s.w, s.h);
  }
  ctx.drawImage(tc, 0, 0);
  for (const e of game.entrances) {
    const s = sprites.hatch;
    ctx.drawImage(s.canvas, 0, 0, s.w, s.h, e.x - 18, e.y - 26, s.w, s.h);
  }
  for (const z of game.hazards) {
    ctx.fillStyle = z.type === 'water' ? game.theme.water.surface : '#ff6a1a';
    ctx.fillRect(z.x, z.y, z.w, z.h);
  }
  for (const tr of game.traps) {
    const s = sprites.snapper;
    ctx.drawImage(s.canvas, 0, 0, s.w, s.h, tr.x - 11, tr.y - 25, s.w, s.h);
  }
  return c;
}

// #endregion

// #region Play

export class PlayScreen {
  constructor(app, rating, index) {
    this.app = app;
    this.rating = rating;
    this.index = index;
    this.def = RATINGS[rating].levels[index];
    this.renderer = new Renderer(app.sprites);
    this.cursor = 'none';
    this.restart();
  }

  restart() {
    const g = new Game(this.def);
    this.game = g;
    this.renderer.setGame(g);
    const e = g.entrances[0];
    this.camX = clamp(this.def.start ?? e.x - VIEW_W / 2, 0, Math.max(0, g.w - VIEW_W));
    this.selected = SKILLS.find(s => g.skills[s] > 0) ?? SKILLS[0];
    this.paused = false;
    this.fast = false;
    this.acc = 0;
    this.endTimer = 0;
    this.menu = null;
    this.nukeArmedAt = -Infinity;
    this.held = null;
    this.pointers = new Map();
    this.hover = null;
    this.pressed = null;
    this.time = 0;
    this.app.audio.playSong(g.theme.music);
  }

  // #region Input

  pointerDown(p, e) {
    if (this.menu) {
      const b = this.menu.find(b => b.hit(p));
      if (b) {
        this.app.audio.play('select');
        b.action();
      }
      return;
    }
    const touch = e.pointerType === 'touch';
    if (p.y < VIEW_H) {
      if (p.x >= VIEW_W - 13 && p.y < 12) {
        this.openMenu();
        return;
      }
      if (touch || e.button === 1 || e.button === 2) {
        // A touch gives its skill when the finger lifts, unless it slid into a scroll.
        this.pointers.set(e.pointerId, {
          view: true,
          touch,
          p,
          startX: e.clientX,
          x: p.x,
          camX: this.camX,
          scrolling: false,
          target: touch ? this.pickAt(p, TOUCH_REACH).creature : null,
        });
        return;
      }
      this.tryAssign(p, 0);
      return;
    }
    // Fingers land a little high, so for touch the status row counts as part of the buttons.
    if (p.y >= (touch ? PANEL.statusY : PANEL.buttonsY)) {
      if (p.x >= PANEL.mapX) {
        this.pointers.set(e.pointerId, {map: true});
        this.scrollToMap(p.x);
        return;
      }
      const b = BUTTONS[Math.floor(p.x / PANEL.buttonW)];
      if (b) {
        this.pointers.set(e.pointerId, {button: b});
        this.press(b);
      }
    }
  }

  pointerMove(p, e) {
    const t = this.pointers.get(e.pointerId);
    if (t?.map) {
      this.scrollToMap(p.x);
    } else if (t?.view) {
      if (!t.scrolling && Math.abs(e.clientX - t.startX) > (t.touch ? TOUCH_SLOP_PX : MOUSE_SLOP_PX)) {
        // Scroll from here, so the view doesn't jump by the slop.
        t.scrolling = true;
        t.x = p.x;
        t.camX = this.camX;
      }
      if (t.scrolling) {
        this.camX = clamp(t.camX - (p.x - t.x) * (t.touch ? 1 : 2), 0, Math.max(0, this.game.w - VIEW_W));
      }
    }
  }

  pointerUp(p, e) {
    const t = this.release(e);
    if (t?.view && t.touch && !t.scrolling && !this.menu) {
      this.tap(t, p);
    }
  }

  // The system took the touch over, e.g. for a screen-edge gesture, so it does nothing.
  pointerCancel(p, e) {
    this.release(e);
  }

  release(e) {
    const t = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (t?.button != null) {
      if (this.pressed === t.button) this.pressed = null;
      if (this.held?.button === t.button) this.held = null;
    }
    return t;
  }

  // Walkers move on while the finger is down, so the creature under it when it
  // landed comes first.
  tap(t, p) {
    const g = this.game;
    if (t.target != null && g.canAssign(t.target, this.selected)) {
      g.assign(t.target, this.selected);
    } else {
      this.tryAssign(p.y < VIEW_H ? p : t.p, TOUCH_REACH);
    }
  }

  pickAt(p, reach) {
    return this.game.pick(Math.round(p.x + this.camX), p.y, this.selected, reach);
  }

  tryAssign(p, reach) {
    const hit = this.pickAt(p, reach);
    if (hit.assignable) {
      this.game.assign(hit.creature, this.selected);
    } else if (hit.creature) {
      this.app.audio.play('deny');
    }
  }

  scrollToMap(x) {
    const g = this.game;
    const wx = ((x - PANEL.mapX) / PANEL.mapW) * g.w;
    this.camX = clamp(wx - VIEW_W / 2, 0, Math.max(0, g.w - VIEW_W));
  }

  press(b) {
    const g = this.game;
    this.pressed = b;
    if (b === 'rateDown' || b === 'rateUp') {
      const d = b === 'rateUp' ? 1 : -1;
      g.setRate(g.rate + d);
      this.held = {button: b, d, next: this.time + RATE_DELAY_MS};
      this.app.audio.play('select');
    } else if (SKILLS.includes(b)) {
      this.select(b);
    } else if (b === 'pause') {
      this.paused = !this.paused;
      this.app.audio.play('select');
    } else if (b === 'fast') {
      this.fast = !this.fast;
      this.app.audio.play('select');
    } else if (b === 'nuke') {
      this.nukeButton();
    }
  }

  select(skill) {
    if (this.selected !== skill) {
      this.selected = skill;
      this.app.audio.play('select');
    }
  }

  nukeButton() {
    if (this.game.nuking) return;
    if (this.time - this.nukeArmedAt < NUKE_CONFIRM_MS) {
      this.game.nuke();
      this.paused = false;
    } else {
      this.nukeArmedAt = this.time;
      this.app.audio.play('select');
    }
  }

  key(k, down) {
    if (!down) {
      if (k === '-' || k === '_' || k === '=' || k === '+') this.held = null;
      return;
    }
    if (this.menu) {
      if (k === 'Escape') this.closeMenu();
      else if (k === 'r' || k === 'R') this.restart();
      else if (k === 'q' || k === 'Q') this.quit();
      return;
    }
    const n = Number(k);
    if (n >= 1 && n <= 8) {
      this.select(SKILLS[n - 1]);
    } else if (k === '-' || k === '_') {
      this.press('rateDown');
    } else if (k === '=' || k === '+') {
      this.press('rateUp');
    } else if (k === 'p' || k === 'P' || k === ' ') {
      this.press('pause');
    } else if (k === 'f' || k === 'F') {
      this.press('fast');
    } else if (k === 'n' || k === 'N') {
      this.nukeButton();
    } else if (k === 'Escape') {
      this.openMenu();
    }
  }

  openMenu() {
    const cx = SCREEN_W / 2;
    this.menu = [
      new Button('RESUME', cx, 66, () => this.closeMenu(), {w: 110}),
      new Button('RESTART LEVEL', cx, 84, () => this.restart(), {w: 110}),
      new Button('GIVE UP', cx, 102, () => this.quit(), {w: 110}),
    ];
  }

  closeMenu() {
    this.menu = null;
  }

  quit() {
    this.menu = null;
    this.game.finish('quit');
    this.endTimer = END_DELAY_MS;
  }

  // #endregion

  update(dt) {
    const g = this.game;
    const app = this.app;
    this.time += dt;
    const m = app.mouse;
    // Scrolling by keys and by resting the pointer on the screen edge.
    let scroll = 0;
    if (app.keys.has('ArrowLeft') || app.keys.has('a') || app.keys.has('A')) scroll -= 1;
    if (app.keys.has('ArrowRight') || app.keys.has('d') || app.keys.has('D')) scroll += 1;
    if (m.inside && !m.touch && !this.menu && m.y < VIEW_H && this.pointers.size === 0) {
      if (m.x < 4) scroll -= 1;
      if (m.x > VIEW_W - 5) scroll += 1;
    }
    if (scroll) {
      const speed = app.keys.has('Shift') ? 0.6 : 0.3;
      this.camX = clamp(this.camX + scroll * dt * speed, 0, Math.max(0, g.w - VIEW_W));
    }
    if (this.held && this.time >= this.held.next) {
      g.setRate(g.rate + this.held.d);
      this.held.next = this.time + RATE_REPEAT_MS;
    }

    if (!this.paused && !this.menu && !g.done) {
      this.acc += dt * (this.fast ? 4 : 1);
      let n = 0;
      while (this.acc >= TICK_MS && n < 20) {
        g.step();
        this.acc -= TICK_MS;
        n++;
      }
      if (n === 20) this.acc = 0;
      for (const ev of g.takeEvents()) {
        if (ev.type === 'hatch') {
          app.audio.play('hatch');
          setTimeout(() => app.audio.play('go'), 500);
        } else {
          app.audio.play(ev.type);
        }
      }
    }

    this.hover = null;
    if (m.inside && !m.touch && m.y < VIEW_H && !this.menu) {
      const hit = g.pick(Math.round(m.x + this.camX), m.y, this.selected);
      if (hit.creature) {
        this.hover = hit;
      }
    }

    if (g.done) {
      this.endTimer += dt;
      if (this.endTimer >= END_DELAY_MS) {
        app.finishLevel(this.rating, this.index, g);
      }
    }
  }

  draw(ctx) {
    const g = this.game;
    const app = this.app;
    const m = app.mouse;
    const h = this.hover;
    const showCursor = m.inside && !m.touch && m.y < VIEW_H && !this.menu ? {x: Math.floor(m.x), y: Math.floor(m.y)} : null;
    this.renderer.drawWorld(ctx, this.camX, app.frame, {hover: h?.creature, showCursor});
    // Menu hotspot.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(VIEW_W - 13, 1, 12, 10);
    ctx.fillStyle = '#cfd8ff';
    for (let i = 0; i < 3; i++) ctx.fillRect(VIEW_W - 10, 3 + i * 3, 6, 1);

    let label = '';
    if (h) {
      label = `${creatureLabel(h.creature)} ${h.count}`;
    } else if (this.time - this.nukeArmedAt < NUKE_CONFIRM_MS && !g.nuking) {
      label = 'AGAIN TO NUKE!';
    } else if (this.paused) {
      label = 'PAUSED';
    } else if (this.fast) {
      label = 'FAST FORWARD';
    }
    this.renderer.drawPanel(ctx, {
      label,
      selected: this.selected,
      paused: this.paused,
      fast: this.fast,
      nukeArmed: this.time - this.nukeArmedAt < NUKE_CONFIRM_MS,
      pressed: this.pressed,
      frame: app.frame,
      camX: this.camX,
    });
    if (g.tick < 40 && !this.menu) {
      drawOutlined(ctx, this.def.name, VIEW_W / 2, 20, '#ffd34a', '#000', {align: 'center'});
    }
    if (this.menu) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
      panel(ctx, 90, 44, 140, 78);
      drawText(ctx, 'PAUSED', SCREEN_W / 2, 52, '#ffd34a', {align: 'center'});
      const hb = m.inside ? this.menu.find(b => b.hit(m)) : null;
      for (const b of this.menu) b.draw(ctx, b === hb);
    }
  }
}

// #endregion

// #region Results

const VERDICTS = [
  [1, 'Every last one home. Flawless!'],
  [0.85, 'Superb trundling. They will sing songs about you.'],
  [0, 'Job done. On to the next one!'],
];

export class ResultScreen extends MenuScreen {
  constructor(app, rating, index, game) {
    super(app);
    this.rating = rating;
    this.index = index;
    this.def = RATINGS[rating].levels[index];
    this.saved = game.saved;
    this.count = game.count;
    this.need = game.need;
    this.reason = game.endReason;
    this.passed = game.saved >= game.need;
    const cx = SCREEN_W / 2;
    const next = app.nextLevel(rating, index);
    this.buttons = [];
    if (this.passed && next) {
      this.buttons.push(new Button('NEXT LEVEL', cx, 132, () => app.go(new BriefScreen(app, next[0], next[1])), {w: 110}));
    }
    this.buttons.push(new Button(this.passed ? 'PLAY AGAIN' : 'TRY AGAIN', cx, this.buttons.length ? 148 : 132, () => app.go(new PlayScreen(app, rating, index)), {w: 110}));
    this.buttons.push(new Button('LEVEL LIST', cx, this.buttons.length === 2 ? 164 : 148, () => app.go(new SelectScreen(app)), {w: 110}));
    this.focus = 0;
    app.audio.stopSong();
    app.audio.play(this.passed ? 'win' : 'lose');
  }

  key(k) {
    if (k === 'Escape') {
      this.app.go(new SelectScreen(this.app));
    } else {
      super.key(k);
    }
  }

  update() {}

  message() {
    if (this.reason === 'quit') {
      return 'You gave up. The trundlers forgive you. Mostly.';
    }
    if (this.passed) {
      const ratio = this.saved / this.count;
      return VERDICTS.find(([r]) => ratio >= r)[1];
    }
    if (this.saved === 0) {
      return 'Not a single trundler made it. Oof.';
    }
    if (this.need - this.saved <= Math.max(1, Math.round(this.count * 0.05))) {
      return 'So close! Just a whisker short.';
    }
    return 'Not enough made it home. Have another go!';
  }

  draw(ctx) {
    drawBackdrop(ctx, this.app.frame);
    const cx = SCREEN_W / 2;
    const title = this.reason === 'time' ? "TIME'S UP!" : this.reason === 'quit' ? 'LEVEL ABANDONED' : 'ALL TRUNDLERS ACCOUNTED FOR';
    drawText(ctx, title, cx, 22, '#cfd8ff', {align: 'center'});
    const pct = Math.floor((this.saved * 100) / this.count);
    const needPct = Math.ceil((this.need * 100) / this.count);
    drawText(ctx, `${pct}%`, cx, 40, this.passed ? '#7be05f' : '#ff8a5a', {align: 'center', scale: 3, shadow: '#000'});
    drawText(ctx, `HOME: ${this.saved} OF ${this.count}`, cx, 68, '#f4ead0', {align: 'center'});
    drawText(ctx, `NEEDED: ${this.need}  (${needPct}%)`, cx, 80, '#8f97b8', {align: 'center'});
    let y = 98;
    for (const line of wrap(this.message(), 280)) {
      drawText(ctx, line, cx, y, '#ffd34a', {align: 'center'});
      y += 10;
    }
    this.drawButtons(ctx);
  }
}

// #endregion

// #region Help

const HELP_PAGES = 3;

// #region Move progress

// Copies progress out as a code, or loads one in, so a player can carry their
// progress to another device or to a fork of the game on another site.
export class ProgressScreen extends MenuScreen {
  constructor(app) {
    super(app);
    this.message = '';
    this.pending = null;
    const cx = SCREEN_W / 2;
    this.buttons = [
      new Button('COPY MY CODE', cx, 112, () => this.copy(), {w: 110, key: 'c'}),
      new Button('LOAD A CODE', cx, 128, () => this.load(), {w: 110, key: 'l'}),
      new Button('BACK', cx, 184, () => app.go(new TitleScreen(app)), {w: 70}),
    ];
    this.focus = 0;
  }

  // The clipboard and dialogs need a user activation, which a touch only grants
  // when the finger lifts, so buttons here act on release.
  pointerDown(p) {
    this.pending = this.buttons.find(b => b.hit(p)) ?? null;
    return this.pending != null;
  }

  pointerUp(p) {
    const b = this.pending;
    this.pending = null;
    if (b != null && b.hit(p)) {
      this.app.audio.play('select');
      b.action();
    }
  }

  copy() {
    const code = this.app.progressCode();
    const done = () => {
      this.message = 'Copied! Now open the other game and choose LOAD A CODE.';
    };
    const fallback = () => {
      globalThis.prompt?.('Copy this code:', code);
      done();
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(done, fallback);
    } else {
      fallback();
    }
  }

  load() {
    const text = globalThis.prompt?.('Paste a progress code:');
    if (text == null || text.trim() === '') {
      return;
    }
    const improved = this.app.loadProgressCode(text);
    if (improved == null) {
      this.message = "That code didn't work. Try copying it again.";
    } else if (improved === 0) {
      this.message = 'Nothing new in that code: you were already there.';
    } else {
      this.message = `Done! ${improved} level${improved === 1 ? '' : 's'} updated.`;
    }
  }

  key(k) {
    if (k === 'Escape') {
      this.app.go(new TitleScreen(this.app));
    } else {
      super.key(k);
    }
  }

  update() {}

  draw(ctx) {
    drawBackdrop(ctx, this.app.frame);
    const cx = SCREEN_W / 2;
    drawText(ctx, 'MOVE PROGRESS', cx, 8, '#ffd34a', {align: 'center', scale: 2, shadow: '#000'});
    const text = [
      'Your progress lives on this device. To carry it to another device, or to another copy of Trundlers, copy your code here.',
      '',
      'Then open the other game, come to this screen, and load the code. You keep your best result on every level.',
    ];
    let y = 34;
    for (const para of text) {
      for (const line of para === '' ? [''] : wrap(para, 280)) {
        drawText(ctx, line, 20, y, '#f4ead0', {shadow: '#000'});
        y += 9;
      }
    }
    this.drawButtons(ctx);
    if (this.message) {
      for (const [i, line] of wrap(this.message, 280).entries()) {
        drawText(ctx, line, cx, 150 + i * 9, '#9fe07a', {align: 'center', shadow: '#000'});
      }
    }
  }
}

// #endregion

export class HelpScreen extends MenuScreen {
  constructor(app) {
    super(app);
    this.page = 0;
    this.build();
  }

  build() {
    const app = this.app;
    this.buttons = [new Button('BACK', 60, 184, () => app.go(new TitleScreen(app)), {w: 70})];
    if (this.page < HELP_PAGES - 1) {
      this.buttons.push(new Button('MORE >', 260, 184, () => {
        this.page++;
        this.build();
      }, {w: 70}));
    } else {
      this.buttons.push(new Button('PLAY', 260, 184, () => app.go(new SelectScreen(app)), {w: 70}));
    }
    if (this.page > 0) {
      this.buttons.push(new Button('< PREV', SCREEN_W / 2, 184, () => {
        this.page--;
        this.build();
      }, {w: 70}));
    }
    this.focus = 1;
  }

  key(k) {
    if (k === 'Escape') {
      this.app.go(new TitleScreen(this.app));
    } else {
      super.key(k);
    }
  }

  update() {}

  draw(ctx) {
    drawBackdrop(ctx, this.app.frame);
    const cx = SCREEN_W / 2;
    if (this.page === 0) {
      drawText(ctx, 'HOW TO PLAY', cx, 8, '#ffd34a', {align: 'center', scale: 2, shadow: '#000'});
      const text = [
        'Trundlers drop from the seed pod and walk wherever their feet take them, over cliffs and into water included.',
        '',
        'Give them jobs to make a safe path to the burrow door. Pick a job on the panel, then click a trundler.',
        '',
        'Get enough home before time runs out to clear the level. Each level only offers so many of each job.',
      ].join('\n');
      let y = 32;
      for (const line of wrap(text, 296)) {
        drawText(ctx, line, 12, y, '#f4ead0');
        y += 10;
      }
      const s = this.app.sprites;
      const f = Math.floor(this.app.frame / 4) % 8;
      ctx.drawImage(s.hatch.canvas, 10 * s.hatch.w, 0, s.hatch.w, s.hatch.h, 60, 140, s.hatch.w, s.hatch.h);
      ctx.drawImage(s.creature.right.walk, f * FW, 0, FW, FH, 150 - AX, 172 - AY, FW, FH);
      ctx.drawImage(s.exit.canvas, (Math.floor(this.app.frame / 8) % 6) * s.exit.w, 0, s.exit.w, s.exit.h, 230, 144, s.exit.w, s.exit.h);
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(40, 173, 240, 3);
    } else if (this.page === 1) {
      drawText(ctx, 'THE JOBS', cx, 6, '#ffd34a', {align: 'center', scale: 2, shadow: '#000'});
      SKILLS.forEach((sk, i) => {
        const y = 26 + i * 19;
        drawSkillIcon(ctx, this.app.sprites, sk, 20, y + 17);
        drawText(ctx, `${i + 1} ${SKILL_NAMES[sk]}`, 36, y + 2, '#ffd34a');
        drawText(ctx, SKILL_HELP[sk], 36, y + 10, '#f4ead0');
      });
    } else {
      drawText(ctx, 'CONTROLS', cx, 8, '#ffd34a', {align: 'center', scale: 2, shadow: '#000'});
      const rows = [
        ['CLICK / TAP', 'Give the chosen job'],
        ['1 - 8', 'Choose a job'],
        ['- / +', 'Release rate down, up'],
        ['P OR SPACE', 'Pause'],
        ['F', 'Fast forward'],
        ['N TWICE', 'Nuke: everyone pops'],
        ['ARROWS, A D', 'Scroll (SHIFT: faster)'],
        ['SCREEN EDGE', 'Scroll with the mouse'],
        ['RIGHT DRAG', 'Scroll (or drag a finger)'],
        ['MINI MAP', 'Click to jump there'],
        ['ESC', 'Menu: restart or give up'],
      ];
      rows.forEach(([k, v], i) => {
        drawText(ctx, k, 118, 32 + i * 12, '#ffd34a', {align: 'right'});
        drawText(ctx, v, 128, 32 + i * 12, '#f4ead0');
      });
    }
    drawText(ctx, `${this.page + 1}/${HELP_PAGES}`, 310, 6, '#5a6488', {align: 'right'});
    this.drawButtons(ctx);
  }
}

// #endregion

// Shared starry backdrop for the menu screens.
export function drawBackdrop(ctx, frame) {
  const grad = ctx.createLinearGradient(0, 0, 0, SCREEN_H);
  grad.addColorStop(0, '#070b1d');
  grad.addColorStop(1, '#1d2a4a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  for (let i = 0; i < 70; i++) {
    const x = (i * 97) % SCREEN_W;
    const y = (i * 53 + Math.floor(i / 3) * 17) % SCREEN_H;
    const a = 0.2 + 0.3 * (0.5 + 0.5 * Math.sin(frame / 30 + i));
    ctx.fillStyle = `rgba(207, 216, 255, ${a})`;
    ctx.fillRect(x, y, 1, 1);
  }
}
