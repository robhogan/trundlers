# Trundlers

A pixel puzzle game in the browser: https://robhogan.github.io/trundlers/

Trundlers drop from a seed pod and walk wherever their feet take them, over cliffs and into water included. Give them jobs to make a safe path to the burrow door, and get enough of them home before time runs out.

Plain HTML, CSS and JavaScript with no dependencies and no build step. GitHub Pages serves the root of `main`. Every sprite, texture, sound and tune is generated in code at startup.

## Playing

There are eight jobs: Climber, Glider, Popper, Stopper, Builder, Tunneler, Delver and Digger. Pick one on the panel, then click or tap a trundler to give it the job.

- `1`–`8` choose a job, `-` and `+` change the release rate.
- `P` or `Space` pauses, `F` fast-forwards, `N` twice pops everyone.
- Arrow keys, `A` and `D`, the screen edges, a right-drag, a finger drag or the mini map scroll the view.
- `Esc` opens the menu to restart or give up.

There are 32 levels across four ratings: Breezy, Knotty, Gnarly and Havoc. Clearing a level unlocks the next in its rating. Progress is saved in the browser. Add `?all` to the URL to unlock every level.

## Development

- `npm start` serves the game at http://localhost:8000.
- `npm test` runs the engine tests and proves every level can be won.
- `src/engine/` is the simulation. It has no DOM dependencies, so the tools and tests run it in Node, and it is deterministic, so a scripted solution always replays the same way.
- `src/levels/` holds the levels. Each is a list of terrain shapes plus a `solution`: the job assignments that win it.
- `src/render/`, `src/ui/` and `src/audio/` draw the game, run the screens and make the sound.
- `sw.js` caches the game for offline play. Add any new file to its `FILES` list.

Tools for designing levels:

- `node tools/verify-levels.mjs [id ...]` replays solutions and checks that doing nothing loses.
- `node tools/trace.mjs <id> --who 0,1` prints creatures' state changes while a solution plays.
- `node tools/render-level.mjs <id> out.png --final --trace` draws a level, the paths taken and the terrain left behind.
