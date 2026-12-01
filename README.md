# Emberfall Homestead

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Djebrix/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Djebrix/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

Entry for [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) on make.fun.

## The game

A complete original survival game that runs offline in a desktop browser from
static files. You wash up on a wild island with an axe, a hoe and a watering
can. Grow the garden, feed the fire, survive five nights.

- **Farm:** hoe grass into garden beds, plant carrot / pumpkin / moonberry
  seeds, keep the soil watered with the can (refill at the pond), harvest
  when ripe. Wet soil grows crops four times faster; rain waters them free.
- **Gather:** chop pines for wood, mine boulders for stone, cut tall grass
  for fibre, pick berries from the bushes.
- **Build:** campfire (light + warmth, wolves keep their distance), fence
  (wolves cannot cross), torch (carry light, swing to scare wolves off),
  signal fire — light it and live to dawn to be rescued.
- **Survive:** health, hunger, thirst and warmth all drain. Eat what you
  grow, drink at the pond, stay near firelight at night. Wolves hunt after
  dark and grow bolder every night. Day 6 dawn with a lit signal fire wins.

## Controls

WASD / arrows move · mouse aims and uses the selected tool · E interact
(harvest, pick berries, drink, light/feed a fire, cut grass) · 1–6 tools
(axe, pickaxe, hoe, watering can, torch, seeds) · R change seed · B build
· Q eat a berry · F eat a crop · P pause · M mute.

## Run

```sh
node serve.ts
# open http://localhost:8080 — game/index.html, no network requests
```

## Files

- `game/index.html` + `game/src/` — the whole game, plain ES modules, no
  libraries: `main.js` (bootstrap), `game.js` (loop, days, win/lose),
  `world.js` (seeded island), `farm.js` (beds and crops), `craft.js`
  (recipes), `entities.js` (wolves), `player.js` (tools and stats),
  `render.js` (world, HUD, screens), `audio.js` (synthesized sound),
  `input.js`, `shots.js` (deterministic screenshot scenes).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored library.
- `screenshots/` — four real renders of the game: garden day (cover),
  wolf night, signal-fire dawn, title screen.

## Determinism

The island is generated from a seed (`?seed=`); the same seed always gives
the same island, and the `?shot=` scenes always give the same frame.
