import {SCREEN_W, SCREEN_H} from './engine/constants.js';
import {buildSprites} from './render/sprites.js';
import {Audio} from './audio/audio.js';
import {RATINGS} from './levels/index.js';
import {TitleScreen, ResultScreen, BriefScreen} from './ui/screens.js';
import {encodeProgress, decodeProgress, mergeProgress} from './progress-code.js';

const SETTINGS_KEY = 'trundlers.settings';
const PROGRESS_KEY = 'trundlers.progress';

function load(key, fallback) {
  try {
    return {...fallback, ...JSON.parse(localStorage.getItem(key) ?? '{}')};
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing can refuse storage; progress then lasts for the visit.
  }
}

class App {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', {alpha: false});
    this.ctx.imageSmoothingEnabled = false;
    this.settings = load(SETTINGS_KEY, {music: true, sound: true, rating: 0});
    this.progress = load(PROGRESS_KEY, {best: {}});
    this.unlockAll = new URLSearchParams(location.search).has('all');
    // Levels whose hint was revealed this visit.
    this.hintsShown = new Set();
    this.importFromUrl();
    this.audio = new Audio(this.settings);
    this.sprites = buildSprites();
    this.mouse = {x: 0, y: 0, inside: false, touch: false};
    this.keys = new Set();
    this.frame = 0;
    this.screen = null;
    this.go(this.startScreen());
    this.bindInput();
    this.fit();
    addEventListener('resize', () => this.fit());
    let last = performance.now();
    const loop = now => {
      const dt = Math.min(100, now - last);
      last = now;
      this.screen.update(dt);
      this.ctx.imageSmoothingEnabled = false;
      this.screen.draw(this.ctx);
      this.frame++;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // `?level=<id>` opens that level's briefing directly.
  startScreen() {
    const id = new URLSearchParams(location.search).get('level');
    for (const [r, rating] of RATINGS.entries()) {
      const i = rating.levels.findIndex(l => l.id === id);
      if (i >= 0 && this.isUnlocked(r, i)) {
        return new BriefScreen(this, r, i);
      }
    }
    return new TitleScreen(this);
  }

  go(screen) {
    this.screen = screen;
    this.canvas.style.cursor = screen.cursor ?? 'default';
  }

  // #region Settings and progress

  toggle(name) {
    this.settings[name] = !this.settings[name];
    this.saveSettings();
    if (name === 'music') {
      this.audio.refreshMusic();
    }
    if (name === 'music' || name === 'sound') {
      this.audio.applySession();
    }
  }

  progressCode() {
    return encodeProgress(this.progress);
  }

  // Returns how many levels improved, or null if `text` holds no intact code.
  loadProgressCode(text) {
    const best = decodeProgress(text);
    if (best == null) {
      return null;
    }
    const improved = mergeProgress(this.progress, best);
    save(PROGRESS_KEY, this.progress);
    return improved;
  }

  // A link ending in `#progress=<code>` loads that code, then drops it from the address.
  importFromUrl() {
    if (location.hash.startsWith('#progress=')) {
      this.loadProgressCode(decodeURIComponent(location.hash));
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  saveSettings() {
    save(SETTINGS_KEY, this.settings);
  }

  isUnlocked(rating, index) {
    if (this.unlockAll || index === 0) {
      return true;
    }
    const prev = RATINGS[rating].levels[index - 1];
    const best = this.progress.best[prev.id];
    return best != null && best >= prev.need;
  }

  nextLevel(rating, index) {
    if (index + 1 < RATINGS[rating].levels.length) {
      return [rating, index + 1];
    }
    if (rating + 1 < RATINGS.length) {
      return [rating + 1, 0];
    }
    return null;
  }

  finishLevel(rating, index, game) {
    const def = RATINGS[rating].levels[index];
    const prev = this.progress.best[def.id] ?? -1;
    if (game.endReason !== 'quit' && game.saved > prev) {
      this.progress.best[def.id] = game.saved;
      save(PROGRESS_KEY, this.progress);
    }
    this.go(new ResultScreen(this, rating, index, game));
  }

  fullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el);
    }
  }

  // #endregion

  // #region Input

  fit() {
    const vw = innerWidth;
    const vh = innerHeight;
    let s = Math.min(vw / SCREEN_W, vh / SCREEN_H);
    if (s >= 2) {
      s = Math.floor(s);
    }
    this.canvas.style.width = `${Math.floor(SCREEN_W * s)}px`;
    this.canvas.style.height = `${Math.floor(SCREEN_H * s)}px`;
  }

  toLogical(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor(((e.clientX - r.left) * SCREEN_W) / r.width),
      y: Math.floor(((e.clientY - r.top) * SCREEN_H) / r.height),
    };
  }

  bindInput() {
    const c = this.canvas;
    const track = e => {
      const p = this.toLogical(e);
      this.mouse.x = Math.max(0, Math.min(SCREEN_W - 1, p.x));
      this.mouse.y = Math.max(0, Math.min(SCREEN_H - 1, p.y));
      this.mouse.touch = e.pointerType === 'touch';
      return p;
    };
    c.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.audio.unlock();
      c.setPointerCapture?.(e.pointerId);
      this.mouse.inside = true;
      const p = track(e);
      this.screen.pointerDown?.(p, e);
    });
    c.addEventListener('pointermove', e => {
      this.mouse.inside = true;
      const p = track(e);
      this.screen.pointerMove?.(p, e);
    });
    c.addEventListener('pointerup', e => {
      this.audio.unlock();
      const p = track(e);
      this.screen.pointerUp?.(p, e);
      if (e.pointerType === 'touch') {
        this.mouse.inside = false;
      }
    });
    c.addEventListener('pointercancel', e => {
      this.screen.pointerCancel?.(track(e), e);
    });
    c.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch') {
        this.mouse.inside = false;
      }
    });
    // Touch activates audio on touchend, which also covers taps outside the canvas.
    addEventListener('touchend', () => this.audio.unlock(), {passive: true});
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        if (this.screen.camX != null && this.screen.game) {
          const g = this.screen.game;
          const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          this.screen.camX = Math.max(0, Math.min(g.w - 320, this.screen.camX + d * 0.25));
        }
      },
      {passive: false},
    );
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      this.audio.unlock();
      if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key)) {
        e.preventDefault();
      }
      const repeat = e.repeat && this.keys.has(e.key);
      this.keys.add(e.key);
      if (!repeat) {
        this.screen.key?.(e.key, true);
      }
    });
    addEventListener('keyup', e => {
      this.keys.delete(e.key);
      this.screen.key?.(e.key, false);
    });
    addEventListener('blur', () => {
      this.keys.clear();
      if (this.screen.game && this.screen.paused === false && !this.screen.game.done) {
        this.screen.paused = true;
      }
    });
  }

  // #endregion
}

window.trundlers = new App(document.getElementById('screen'));

if (location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
  navigator.serviceWorker?.register('sw.js').catch(error => {
    console.warn('Offline play is unavailable', error);
  });
}
