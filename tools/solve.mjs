import {Game} from '../src/engine/game.js';

// Plays a level's scripted solution. A solution is a list of steps run in
// order; each waits until its conditions hold, then acts:
//
//   {who: 3, x: 220, skill: 'dig'}     creature 3 reaches x 220, give it Digger
//   {who: 3, y: 90, state: 'fall', skill: 'glide'}
//   {tick: 400, rate: 80}              at tick 400, set the release rate
//   {tick: 900, nuke: true}
//
// Conditions: who, x, y, dir, state, tick, minY, maxY. Every step must apply
// within `limit` ticks of becoming current, or the run fails.
export function runSolution(def, steps = def.solution ?? [], {trace = null, limit = 20000} = {}) {
  const game = new Game(def);
  const log = [];
  let index = 0;
  let waiting = 0;
  while (!game.done) {
    while (index < steps.length) {
      const s = steps[index];
      const c = s.who != null ? game.creatures[s.who] : null;
      const ready =
        (s.tick == null || game.tick >= s.tick) &&
        (s.who == null ||
          (c != null &&
            c.alive &&
            (s.x == null || c.x === s.x) &&
            (s.y == null || c.y === s.y) &&
            (s.minY == null || c.y >= s.minY) &&
            (s.maxY == null || c.y <= s.maxY) &&
            (s.dir == null || c.dir === s.dir) &&
            (s.state == null || c.state === s.state) &&
            (s.skill == null || (c != null && game.canAssign(c, s.skill)))));
      if (!ready) {
        break;
      }
      if (s.rate != null) {
        game.setRate(s.rate);
      }
      if (s.nuke) {
        game.nuke();
      }
      if (s.skill) {
        game.assign(c, s.skill);
      }
      log.push({step: index, tick: game.tick, x: c?.x, y: c?.y});
      index++;
      waiting = 0;
    }
    if (index < steps.length && ++waiting > limit) {
      break;
    }
    game.step();
    game.takeEvents();
    if (trace) {
      trace(game);
    }
  }
  return {
    game,
    saved: game.saved,
    need: game.need,
    stepsDone: index,
    stepsTotal: steps.length,
    ok: index === steps.length && game.saved >= game.need,
    log,
  };
}
