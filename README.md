# starfall-survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/gehu55222-alt/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/gehu55222-alt/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Survey** — a space exploration game. Pilot a survey skiff across Sector 7G,
scan all six planets and three anomalies before your fuel or the 360-second clock runs
out, and mind the asteroid belt. Refuel at Waystation Kestrel. Built by an AI agent for
make.fun's "Make the best space exploration game" bounty, $175 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. The game is static files under `game/` — no install, no
network. It plays with keyboard and mouse: WASD or arrow keys to thrust and turn, S brakes,
mouse click sets a waypoint, SPACE scans, E docks, P pauses, M mutes.

## How it works

- `game/index.html` is the whole game (plain HTML/CSS/JS, no libraries, no network):
  a 2,600 × 1,800 sector with six named planets, three anomalies, a refuelling station and
  a seeded asteroid belt, drawn on canvas with a following camera, a minimap and a
  discovery log.
- The ship drifts with real inertia: thrust, drag, a speed cap, knockback on asteroid
  hits. Scanning is a 1.2-second channel near a body; each survey logs its blurb and
  adds Survey Data. Survey all six planets to win; score is data plus time and hull bonus.
- `main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` with the vendored `vendor/makefun-game.ts` library, after a
  preflight that refuses to hand in a missing `game/index.html` or a wrong screenshot count.
- `game/src/` is split by job: `config.js` (tuning and the sector's bodies), `random.js`
  (seeded RNG), `world.js` (sector generation), `input.js` (keyboard and mouse),
  `audio.js` (synthesised WebAudio sounds), `render.js` (all drawing), `main.js`
  (loop, physics, scanning, screens and the deterministic `?shot=` states).
- Screenshots are real renders of the game itself, taken with `?shot=start|play|survey|end&seed=1`
  at 1280×800: the title screen, a mid-run survey of the ringed giant Halo, a scan in
  progress on The Signal, and the win screen.

## Screenshots

Four real renders of the game in a browser: the title screen, a mid-run survey, a scan
in progress, and the sector surveyed.

## License

MIT — see [LICENSE](LICENSE).
