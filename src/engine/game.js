import {
  TPS,
  EARTH,
  STEEL,
  MAX_STEP_UP,
  MAX_STEP_DOWN,
  FALL_SPEED,
  LETHAL_FALL,
  GLIDE_OPENS_AFTER,
  FUSE_TICKS,
  BRICKS_PER_BUILD,
  SKILLS,
  releaseInterval,
} from './constants.js';
import {buildLevel} from './level-build.js';
import {mulberry32} from './rng.js';

// States in which a creature stands on the ground doing something, and so may
// be given a new job.
const GROUND_JOBS = new Set(['walk', 'shrug', 'build', 'tunnel', 'delve', 'dig']);
// States that end in the creature leaving play.
const FINAL = new Set(['splat', 'drown', 'burn', 'exit']);
// States in which a creature can wander into an exit, a hazard or a trap.
const EXPOSED = new Set(['walk', 'fall', 'glide', 'shrug', 'build', 'tunnel', 'delve', 'dig', 'stop', 'ohno']);

const HATCH_OPENS_AT = 20;
const HATCH_OPEN_TICKS = 10;
const OHNO_TICKS = 16;
const SPLAT_TICKS = 16;
const DROWN_TICKS = 18;
const BURN_TICKS = 14;
const EXIT_TICKS = 10;
const SHRUG_TICKS = 9;
const BUILD_CYCLE = 12;
const DELVE_CYCLE = 8;
const TRAP_BUSY = 28;
const TUNNEL_GRACE = 16;

export class Game {
  constructor(def) {
    this.def = def;
    const built = buildLevel(def);
    this.terrain = built.terrain;
    this.theme = built.theme;
    this.brickColor = built.brickColor;
    this.brickShade = built.brickShade;
    this.w = this.terrain.w;
    this.h = this.terrain.h;

    this.entrances = def.entrances.map(e => ({x: e.x, y: e.y, dir: e.dir ?? 1}));
    this.exits = def.exits.map(e => ({x: e.x, y: e.y}));
    this.hazards = (def.hazards ?? []).map(z => ({type: z.type, x: z.x, y: z.y, w: z.w, h: z.h}));
    this.traps = (def.traps ?? []).map(t => ({type: t.type ?? 'snapper', x: t.x, y: t.y, busy: 0}));
    this.decor = def.decor ?? [];

    this.skills = {};
    for (const s of SKILLS) {
      this.skills[s] = def.skills?.[s] ?? 0;
    }
    this.rate = def.rate;
    this.minRate = def.rate;
    this.count = def.count;
    this.need = def.need;

    this.creatures = [];
    this.released = 0;
    this.saved = 0;
    this.lost = 0;
    this.alive = 0;
    this.tick = 0;
    this.timeLeft = Math.round(def.time * 60 * TPS);
    this.spawnCooldown = 0;
    this.nextEntrance = 0;
    this.nuking = false;
    this.nukeIndex = 0;
    this.done = false;
    this.endReason = null;
    this.events = [];
    this.particles = [];
    this.rng = mulberry32(0x7a11 + def.width);
  }

  // #region Queries

  solid(x, y) {
    return this.terrain.solid(x, y);
  }

  hatchFrame() {
    const t = this.tick - HATCH_OPENS_AT;
    if (t < 0) {
      return 0;
    }
    return Math.min(HATCH_OPEN_TICKS, t);
  }

  secondsLeft() {
    return Math.ceil(this.timeLeft / TPS);
  }

  canAssign(c, skill) {
    if (!c.alive || FINAL.has(c.state) || c.state === 'ohno') {
      return false;
    }
    if ((this.skills[skill] ?? 0) <= 0) {
      return false;
    }
    switch (skill) {
      case 'climb':
        return !c.climber;
      case 'glide':
        return !c.glider;
      case 'pop':
        return c.fuse === 0;
      case 'stop':
        return GROUND_JOBS.has(c.state) && !this.creatures.some(o => o !== c && o.alive && o.state === 'stop' && Math.abs(o.x - c.x) < 12 && Math.abs(o.y - c.y) < 10);
      default:
        return GROUND_JOBS.has(c.state) && c.state !== skill;
    }
  }

  // Finds the creature under a point, preferring ones that can take the skill.
  // `reach` widens the hit box on every side, for fingertips.
  pick(px, py, skill, reach = 0) {
    let best = null;
    let bestScore = Infinity;
    let count = 0;
    for (const c of this.creatures) {
      if (!c.alive) {
        continue;
      }
      if (px < c.x - 5 - reach || px > c.x + 4 + reach || py < c.y - 11 - reach || py > c.y + 2 + reach) {
        continue;
      }
      count++;
      let score = Math.abs(px - c.x) + Math.abs(py - (c.y - 4));
      if (skill && !this.canAssign(c, skill)) {
        score += 1000;
      }
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return {creature: best, count, assignable: best != null && bestScore < 1000};
  }

  // #endregion

  // #region Player actions

  assign(c, skill) {
    if (!this.canAssign(c, skill)) {
      return false;
    }
    this.skills[skill]--;
    switch (skill) {
      case 'climb':
        c.climber = true;
        break;
      case 'glide':
        c.glider = true;
        break;
      case 'pop':
        c.fuse = FUSE_TICKS;
        break;
      case 'build':
        c.bricks = BRICKS_PER_BUILD;
        this.setState(c, 'build');
        break;
      default:
        this.setState(c, skill);
    }
    this.emit('assign', c.x, c.y);
    return true;
  }

  setRate(rate) {
    this.rate = Math.max(this.minRate, Math.min(99, rate));
  }

  nuke() {
    if (this.nuking || this.done) {
      return;
    }
    this.nuking = true;
    this.emit('nuke', 0, 0);
  }

  // #endregion

  // #region Simulation

  step() {
    if (this.done) {
      return;
    }
    this.tick++;
    if (this.timeLeft > 0) {
      this.timeLeft--;
      if (this.timeLeft === 0) {
        this.finish('time');
        return;
      }
    }
    if (this.tick === HATCH_OPENS_AT) {
      this.emit('hatch', this.entrances[0]?.x ?? 0, 0);
    }
    this.spawn();
    this.nukeNext();
    for (const c of this.creatures) {
      if (c.alive) {
        this.update(c);
      }
    }
    for (const t of this.traps) {
      if (t.busy > 0) {
        t.busy--;
      }
    }
    this.updateParticles();
    if ((this.released >= this.count || this.nuking) && this.tick > HATCH_OPENS_AT + HATCH_OPEN_TICKS && this.settled()) {
      this.finish(this.nuking ? 'nuke' : 'all');
    }
  }

  // Nothing more can happen once everyone left is a stopper with no fuse lit.
  settled() {
    return this.creatures.every(c => !c.alive || (c.state === 'stop' && c.fuse === 0));
  }

  finish(reason) {
    this.done = true;
    this.endReason = reason;
  }

  spawn() {
    if (this.nuking || this.released >= this.count || this.tick < HATCH_OPENS_AT + HATCH_OPEN_TICKS) {
      return;
    }
    if (this.spawnCooldown > 0) {
      this.spawnCooldown--;
      return;
    }
    const e = this.entrances[this.nextEntrance];
    this.nextEntrance = (this.nextEntrance + 1) % this.entrances.length;
    this.creatures.push({
      id: this.creatures.length,
      x: e.x,
      y: e.y,
      dir: e.dir,
      state: 'fall',
      frame: 0,
      fallDist: 0,
      climber: false,
      glider: false,
      fuse: 0,
      bricks: 0,
      alive: true,
      fate: null,
    });
    this.released++;
    this.alive++;
    this.spawnCooldown = releaseInterval(this.rate);
  }

  nukeNext() {
    if (!this.nuking) {
      return;
    }
    while (this.nukeIndex < this.creatures.length) {
      const c = this.creatures[this.nukeIndex++];
      if (c.alive && c.fuse === 0 && !FINAL.has(c.state) && c.state !== 'ohno') {
        c.fuse = FUSE_TICKS;
        return;
      }
    }
  }

  update(c) {
    if (c.fuse > 0) {
      c.fuse--;
      if (c.fuse === 0) {
        if (GROUND_JOBS.has(c.state) || c.state === 'stop') {
          this.setState(c, 'ohno');
          this.emit('ohno', c.x, c.y);
        } else {
          this.explode(c);
          return;
        }
      }
    }
    this[c.state](c);
    if (!c.alive) {
      return;
    }
    if (c.y > this.h + 8) {
      this.remove(c, 'lost');
      this.emit('fallout', c.x, this.h);
      return;
    }
    if (EXPOSED.has(c.state)) {
      this.checkSurroundings(c);
    }
  }

  checkSurroundings(c) {
    for (const e of this.exits) {
      if (c.x >= e.x - 2 && c.x <= e.x + 2 && c.y >= e.y - 9 && c.y <= e.y + 1 && c.state !== 'stop') {
        c.fuse = 0;
        this.setState(c, 'exit');
        this.emit('exit', c.x, c.y);
        return;
      }
    }
    for (const z of this.hazards) {
      if (c.x >= z.x && c.x < z.x + z.w && c.y >= z.y + 2 && c.y < z.y + z.h + 8) {
        c.fuse = 0;
        if (z.type === 'water') {
          this.setState(c, 'drown');
          this.emit('drown', c.x, c.y);
        } else {
          this.setState(c, 'burn');
          this.emit('burn', c.x, c.y);
        }
        return;
      }
    }
    for (const t of this.traps) {
      if (t.busy === 0 && c.x >= t.x - 4 && c.x <= t.x + 4 && c.y >= t.y - 8 && c.y <= t.y + 1) {
        t.busy = TRAP_BUSY;
        this.remove(c, 'lost');
        this.emit('snap', t.x, t.y);
        return;
      }
    }
  }

  setState(c, state) {
    c.state = state;
    c.frame = 0;
  }

  remove(c, fate) {
    c.alive = false;
    c.fate = fate;
    this.alive--;
    if (fate === 'saved') {
      this.saved++;
    } else {
      this.lost++;
    }
  }

  emit(type, x, y) {
    this.events.push({type, x, y});
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  // #endregion

  // #region Movement helpers

  onGround(c) {
    return this.solid(c.x, c.y + 1);
  }

  // Follows the ground down by up to MAX_STEP_DOWN pixels, or starts a fall.
  settle(c) {
    if (this.onGround(c)) {
      return true;
    }
    for (let d = 1; d <= MAX_STEP_DOWN; d++) {
      if (this.solid(c.x, c.y + 1 + d)) {
        c.y += d;
        return true;
      }
    }
    this.setState(c, 'fall');
    c.fallDist = 0;
    return false;
  }

  turnAtStoppers(c) {
    for (const b of this.creatures) {
      if (b === c || !b.alive || b.state !== 'stop' || Math.abs(c.y - b.y) > 8) {
        continue;
      }
      const dx = c.x - b.x;
      if (dx >= -5 && dx <= -1 && c.dir === 1) {
        c.dir = -1;
      } else if (dx >= 1 && dx <= 5 && c.dir === -1) {
        c.dir = 1;
      }
    }
  }

  // #endregion

  // #region States

  walk(c) {
    c.frame++;
    const nx = c.x + c.dir;
    if (nx < 0 || nx >= this.w) {
      c.dir = -c.dir;
      return;
    }
    if (this.solid(nx, c.y)) {
      let up = 1;
      while (up <= MAX_STEP_UP && this.solid(nx, c.y - up)) {
        up++;
      }
      if (up <= MAX_STEP_UP) {
        c.x = nx;
        c.y -= up;
      } else if (c.climber) {
        this.setState(c, 'climb');
      } else {
        c.dir = -c.dir;
      }
      return;
    }
    c.x = nx;
    if (this.settle(c)) {
      this.turnAtStoppers(c);
    }
  }

  fall(c) {
    c.frame++;
    for (let i = 0; i < FALL_SPEED; i++) {
      if (this.onGround(c)) {
        this.land(c);
        return;
      }
      c.y++;
      c.fallDist++;
      if (c.glider && c.fallDist >= GLIDE_OPENS_AFTER) {
        this.setState(c, 'glide');
        this.emit('glide', c.x, c.y);
        return;
      }
    }
  }

  land(c) {
    if (c.fallDist > LETHAL_FALL) {
      c.fuse = 0;
      this.setState(c, 'splat');
      this.emit('splat', c.x, c.y);
    } else {
      this.setState(c, 'walk');
    }
    c.fallDist = 0;
  }

  glide(c) {
    c.frame++;
    const speed = c.frame < 4 ? 2 : c.frame % 3 === 0 ? 2 : 1;
    for (let i = 0; i < speed; i++) {
      if (this.onGround(c)) {
        c.fallDist = 0;
        this.setState(c, 'walk');
        return;
      }
      c.y++;
    }
  }

  climb(c) {
    c.frame++;
    if (c.frame % 4 === 0) {
      return;
    }
    if (this.solid(c.x, c.y - 10)) {
      c.dir = -c.dir;
      c.x += c.dir;
      this.setState(c, 'fall');
      c.fallDist = 0;
      return;
    }
    if (!this.solid(c.x + c.dir, c.y) && !this.solid(c.x + c.dir, c.y - 3)) {
      // The wall went away beneath us.
      this.setState(c, 'fall');
      c.fallDist = 0;
      return;
    }
    c.y--;
    if (!this.solid(c.x + c.dir, c.y - 7)) {
      this.setState(c, 'hoist');
    }
  }

  hoist(c) {
    c.frame++;
    if (this.solid(c.x, c.y - 10)) {
      c.dir = -c.dir;
      c.x += c.dir;
      this.setState(c, 'fall');
      c.fallDist = 0;
      return;
    }
    c.y--;
    if (!this.solid(c.x + c.dir, c.y)) {
      c.x += c.dir;
      this.setState(c, 'walk');
    } else if (c.frame > 12) {
      this.setState(c, 'fall');
      c.fallDist = 0;
    }
  }

  build(c) {
    c.frame++;
    if (!this.onGround(c)) {
      this.setState(c, 'fall');
      c.fallDist = 0;
      return;
    }
    const phase = c.frame % BUILD_CYCLE;
    const d = c.dir;
    if (phase === 7) {
      for (let i = 0; i < 6; i++) {
        const shade = i === 0 || i === 5 ? this.brickShade : this.brickColor;
        this.terrain.add(c.x + i * d, c.y, EARTH, shade);
      }
      c.bricks--;
      this.emit(c.bricks < 3 ? 'lastbrick' : 'brick', c.x, c.y);
    } else if (phase === 0) {
      const ny = c.y - 1;
      const blocked =
        c.x + 2 * d < 0 ||
        c.x + 2 * d >= this.w ||
        this.terrain.anySolid(c.x + d, ny - 8, c.x + 2 * d, ny);
      if (blocked) {
        c.dir = -d;
        this.setState(c, 'walk');
        return;
      }
      c.x += 2 * d;
      c.y = ny;
      if (c.bricks === 0) {
        this.setState(c, 'shrug');
      }
    }
  }

  shrug(c) {
    c.frame++;
    if (!this.onGround(c)) {
      this.setState(c, 'fall');
      c.fallDist = 0;
      return;
    }
    if (c.frame >= SHRUG_TICKS) {
      this.setState(c, 'walk');
    }
  }

  // Shape of a tunnel cut: [dx, top, bottom] rows relative to the feet.
  static TUNNEL_CUT = [
    [1, -8, 0],
    [2, -8, 0],
    [3, -8, 0],
    [4, -8, 0],
    [5, -7, 0],
    [6, -5, -1],
  ];

  // Shape of a delving cut, which also clears the next foothold.
  static DELVE_CUT = [
    [1, -8, 0],
    [2, -7, 1],
    [3, -7, 1],
    [4, -5, 0],
  ];

  cutBlocked(c, cut) {
    for (const [dx, top, bottom] of cut) {
      for (let dy = top; dy <= bottom; dy++) {
        const x = c.x + dx * c.dir;
        const y = c.y + dy;
        if (this.solid(x, y) && !this.terrain.removable(x, y, c.dir)) {
          return true;
        }
      }
    }
    return false;
  }

  cut(c, cut) {
    for (const [dx, top, bottom] of cut) {
      for (let dy = top; dy <= bottom; dy++) {
        this.terrain.remove(c.x + dx * c.dir, c.y + dy, c.dir);
      }
    }
  }

  stopWorking(c) {
    this.emit('clink', c.x, c.y);
    this.setState(c, 'walk');
  }

  tunnel(c) {
    c.frame++;
    if (!this.settle(c)) {
      return;
    }
    if (c.frame % 2 !== 0) {
      return;
    }
    const d = c.dir;
    // A tunneler started a little short of a wall swings at the air until it
    // reaches it, rather than giving up at once.
    if (!this.terrain.anySolid(c.x + d, c.y - 8, c.x + 7 * d, c.y - 3) && c.frame > TUNNEL_GRACE) {
      this.setState(c, 'walk');
      return;
    }
    if (this.cutBlocked(c, Game.TUNNEL_CUT)) {
      this.stopWorking(c);
      return;
    }
    this.cut(c, Game.TUNNEL_CUT);
    if (c.frame % 8 === 0) {
      this.emit('chip', c.x, c.y);
    }
    if (c.x + d >= 0 && c.x + d < this.w) {
      c.x += d;
    }
  }

  delve(c) {
    c.frame++;
    if (!this.settle(c)) {
      return;
    }
    const phase = c.frame % DELVE_CYCLE;
    if (phase === 3) {
      if (this.cutBlocked(c, Game.DELVE_CUT)) {
        this.stopWorking(c);
        return;
      }
      this.cut(c, Game.DELVE_CUT);
      this.emit('chip', c.x, c.y);
    } else if (phase === 0) {
      const nx = c.x + 2 * c.dir;
      if (nx < 0 || nx >= this.w) {
        this.setState(c, 'walk');
        return;
      }
      c.x = nx;
      c.y += 1;
      this.settle(c);
    }
  }

  dig(c) {
    c.frame++;
    if (c.frame % 2 !== 0) {
      return;
    }
    const row = c.y + 1;
    let any = false;
    for (let dx = -4; dx <= 4; dx++) {
      if (this.solid(c.x + dx, row)) {
        any = true;
        if (Math.abs(dx) <= 2 && this.terrain.kindAt(c.x + dx, row) === STEEL) {
          this.stopWorking(c);
          return;
        }
      }
    }
    if (!any) {
      this.setState(c, 'fall');
      c.fallDist = 0;
      return;
    }
    for (let dx = -4; dx <= 4; dx++) {
      this.terrain.remove(c.x + dx, row, 0);
    }
    c.y++;
    if (c.frame % 8 === 0) {
      this.emit('chip', c.x, c.y);
    }
  }

  stop(c) {
    c.frame++;
    if (!this.onGround(c)) {
      this.setState(c, 'fall');
      c.fallDist = 0;
    }
  }

  ohno(c) {
    c.frame++;
    for (let i = 0; i < FALL_SPEED && !this.onGround(c); i++) {
      c.y++;
    }
    if (c.frame >= OHNO_TICKS) {
      this.explode(c);
    }
  }

  explode(c) {
    const cx = c.x;
    const cy = c.y - 3;
    for (let y = cy - 10; y <= cy + 10; y++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        const dx = (x - cx) / 8.5;
        const dy = (y - cy) / 10.5;
        if (dx * dx + dy * dy <= 1 && this.terrain.kindAt(x, y) !== STEEL) {
          this.terrain.remove(x, y, 0) || this.terrain.remove(x, y, 1) || this.terrain.remove(x, y, -1);
        }
      }
    }
    const colors = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#f9f9f9', '#ff9f45', '#c77dff'];
    for (let i = 0; i < 36; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = 1 + this.rng() * 3.5;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 2,
        life: 18 + Math.floor(this.rng() * 14),
        color: colors[i % colors.length],
      });
    }
    this.emit('pop', cx, cy);
    this.remove(c, 'lost');
    c.state = 'gone';
  }

  splat(c) {
    if (++c.frame >= SPLAT_TICKS) {
      this.remove(c, 'lost');
    }
  }

  drown(c) {
    if (++c.frame >= DROWN_TICKS) {
      this.remove(c, 'lost');
    }
  }

  burn(c) {
    if (++c.frame >= BURN_TICKS) {
      this.remove(c, 'lost');
    }
  }

  exit(c) {
    if (++c.frame >= EXIT_TICKS) {
      this.remove(c, 'saved');
    }
  }

  // #endregion

  updateParticles() {
    let n = 0;
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.35;
      p.life--;
      if (p.life > 0 && p.y < this.h + 4) {
        this.particles[n++] = p;
      }
    }
    this.particles.length = n;
  }
}

export function creatureLabel(c) {
  switch (c.state) {
    case 'walk':
    case 'shrug':
      if (c.climber && c.glider) return 'Athlete';
      if (c.climber) return 'Climber';
      if (c.glider) return 'Glider';
      return 'Walker';
    case 'fall':
      return 'Faller';
    case 'glide':
      return 'Glider';
    case 'climb':
    case 'hoist':
      return 'Climber';
    case 'build':
      return 'Builder';
    case 'tunnel':
      return 'Tunneler';
    case 'delve':
      return 'Delver';
    case 'dig':
      return 'Digger';
    case 'stop':
      return 'Stopper';
    case 'ohno':
      return 'Popper';
    default:
      return '';
  }
}
