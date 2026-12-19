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

There are 40 levels across five ratings: Breezy, Knotty, Gnarly, Havoc and Quest. Quest levels are long journeys, each needing most of the eight jobs. Clearing a level unlocks the next in its rating, and the first level of every rating is open from the start. Progress is saved in the browser. Add `?all` to the URL to unlock every level.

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

## Forking and moving progress

Progress is saved in the browser's storage for the site the game runs on, so a fork on another site (say `yourname.github.io/trundlers`) starts empty. To carry progress over, choose **MOVE PROGRESS** on the title screen, then **COPY MY CODE** in the original. Then open the fork, go to the same screen and choose **LOAD A CODE**. The code is plain text (`TRUNDLERS1:b1=10,b2=9:074e`), so it can also be sent in a message or an email to another device. A link ending in `#progress=<code>` loads it too. Loading keeps the best result for every level, so it never loses progress, and codes work in both directions.

Moving progress with a code is the reliable way. A home-screen app on iPhone and iPad keeps its own storage, apart from Safari, and browsers don't let one site read another's storage, even through an embedded frame.

To keep codes working, a fork should:

- **Keep level ids:** The code stores results by each level's `id` (`b1`, `k3` and so on). Keep the ids of the levels you inherit, even if you rename, reorder or move them. Give every new level a new id, and never reuse an id for a different level. Leftover results for ids the fork doesn't have are kept and ignored.
- **Keep the meaning of a result:** A result is the most trundlers saved on that level, and a level unlocks when the one before it reaches its `need`. If you change a level's `count` or `need` a lot, give it a new id instead.
- **Keep the code format:** Keep `src/progress-code.js` as it is, so codes from either game load in the other.
