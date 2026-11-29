# Topple Lab — a physics sandbox workshop

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zzlau777/topple-lab/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zzlau777/topple-lab/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Entered in the make.fun [Best Physics Sandbox Game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) bounty.

Build it, break it, blow it up. **Topple Lab** is a 2D physics sandbox game
that runs offline in a desktop browser from its own static files: a hand-rolled
rigid-body engine (impulse collisions with friction and restitution, pin and
spring joints, motorised wheels, explosions and sleeping) drives a workshop
where you stack towers, span bridges, assemble cars and set off bombs.

## Play

Serve the `game/` folder with any static server — `node serve.ts` from this
repository works — and open it in desktop Chrome. No build step, no network.

- **Tools** (left toolbar): drag and throw parts, spawn crates, balls, planks
  (drag to size them), wheels and bombs, pin or spring two parts together,
  erase. Five materials — wood, steel, stone, ice, rubber — each with its own
  density, grip and bounce.
- **Scenes** (top bar): Tower, Bridge, Car Ramp, Dominoes, Pyramid, Ball Pit.
- **Challenges**: *Clear the Deck* (knock five crates off a platform),
  *Bucket Ball* (park the red ball in the bucket), *Bridge Run* (drive the
  car across a breakable bridge), *Demolition* (blow a nine-crate tower
  down with the bombs at its feet), *High Rise* (stack parts until one
  rests above the target line).
- **Toggles**: pause, gravity (Earth / Moon / Zero-G), car drive motors,
  slow motion, sound, and a Detonate button for every bomb on the bench.
  Keys: Space detonates, P pauses, G cycles gravity, M toggles the motors,
  C clears the bench.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged.
- `game/` — the game itself: `index.html`, `style.css`, and `game/src/`
  split by job: `engine.js` (physics), `parts.js` (part factories),
  `scenes.js` (preset builds), `challenges.js` (goals), `render.js`
  (canvas painting), `particles.js` (dust, sparks, confetti), `input.js`
  (mouse tools), `sound.js` (synthesised WebAudio), `materials.js`,
  `random.js` (seeded RNG), `ui.js` (toolbar wiring) and `main.js`
  (game state and loop).

MIT licensed.
