// The world advances in fixed ticks, independent of the display's frame rate.
export const TPS = 17;
export const TICK_MS = 1000 / TPS;

export const SCREEN_W = 320;
export const SCREEN_H = 200;
export const VIEW_W = 320;
export const VIEW_H = 160;
export const PANEL_H = 40;
export const LEVEL_H = 160;

// Terrain pixel kinds.
export const AIR = 0;
export const EARTH = 1;
export const STEEL = 2;
export const ONEWAY_LEFT = 3;
export const ONEWAY_RIGHT = 4;

export const MAX_STEP_UP = 6;
export const MAX_STEP_DOWN = 3;
export const FALL_SPEED = 3;
export const LETHAL_FALL = 60;
export const GLIDE_OPENS_AFTER = 16;
export const FUSE_TICKS = 5 * TPS;
export const BRICKS_PER_BUILD = 12;

export const SKILLS = ['climb', 'glide', 'pop', 'stop', 'build', 'tunnel', 'delve', 'dig'];

export const SKILL_NAMES = {
  climb: 'Climber',
  glide: 'Glider',
  pop: 'Popper',
  stop: 'Stopper',
  build: 'Builder',
  tunnel: 'Tunneler',
  delve: 'Delver',
  dig: 'Digger',
};

export const SKILL_HELP = {
  climb: 'Scales any wall it meets, from then on.',
  glide: 'Floats down safely on a seed puff.',
  pop: 'Counts down from five, then pops a hole.',
  stop: 'Stands firm and turns everyone around.',
  build: 'Lays a staircase of twelve bricks.',
  tunnel: 'Punches a tunnel straight ahead.',
  delve: 'Digs a sloping tunnel down and forward.',
  dig: 'Digs straight down until it breaks out.',
};

// Release rate 1 to 99 maps to the ticks between arrivals.
export function releaseInterval(rate) {
  return 4 + Math.floor((99 - rate) / 2);
}
