# WRECKLIGHT

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/globalcuan/makefun-best-survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/globalcuan/makefun-best-survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original 2D canvas survival game for make.fun's [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) bounty. The Kestrel is gone and the tide is rising: you wash ashore on a storm-wracked island and survive one night at a time. Gather wood, stone and berries by day while the light holds; craft a campfire and a palisade wall from what you gathered; at night the dusk crabs hunt the dark — fight them off or hold the firelight. Health and hunger drain as you work, rain and fog roll over the island, and every piece of timber spent on a wall is a piece that cannot feed the fire.

Pure vanilla JavaScript on a single canvas — no libraries, no build step, no network requests. WASD/arrows to move, E to gather, C to craft, F to eat, click or Space to strike.

## Run it

Serve the static game and open it in a desktop browser:

```sh
node serve.ts   # then open http://localhost:8080/
```

Or build the submission dossier (copies `game/` and `screenshots/` and writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — the dossier builder (kit harness entrypoint)
- `serve.ts` — tiny static server for local play and screenshots
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/index.html` — the playable page; `game/src/` holds the game, one job per file:
  - `world.js` — seeded island generation, day/night cycle, weather
  - `player.js` — movement, health and hunger
  - `craft.js` — gathering, recipes, building the campfire and palisade
  - `creatures.js` — dusk crab behaviour
  - `hud.js` — health/hunger bars, pack inventory, crafting panel, title and game-over screens
  - `render.js` — canvas drawing of the world, structures, creatures and effects
  - `input.js` — keyboard and mouse state
  - `random.js` — seeded RNG and value noise
  - `config.js` — shared tuning constants
  - `shots.js` — deterministic screenshot staging (`?shot=start|day|build|night&seed=7`)
  - `main.js` — the game loop and wiring
- `screenshots/` — four real renders of the game (title at dawn, daytime gathering, campfire + palisade built, night under crab attack), indexed by `shots.json`
