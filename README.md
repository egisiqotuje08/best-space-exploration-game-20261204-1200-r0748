# The Quiet Choir

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![entry rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/egisiqotuje08/best-space-exploration-game-20261204-1200-r0748/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![entry reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/egisiqotuje08/best-space-exploration-game-20261204-1200-r0748/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration survey flown against a wall of noise. Ten silent worlds each hold a
harmonic tone; record any five, then dock at the Home Beacon before the Dissonance front
eats the system from the east. Thrust burns fuel and drift is free, gravity wells bend a
course, echo lanes halve the burn for a salvage toll, and every recorded tone changes the
map — a lane opens, a mine belt is charted, a fuel cache is marked, the front timetable
resolves. Around that core sits a small economy: a contract board (deliveries, charting,
races against the noise) pays salvage, the Choir Market reprices cache yields, lane tolls
and home fuel every half minute, and the Choirworks sells four permanent fittings — a
cheaper drive, a longer scan ear, mine-proof plating, and a cache scoop. Built for
the make.fun bounty [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## Play

Serve the `game/` folder with any static file server and open it in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

Controls: WASD or arrow keys thrust, click a world (or TAB) to plot a priced course,
SPACE scans inside the cyan ring, R restarts, M mutes. The game is plain static files
with no network requests and no build step; all sound is synthesised with WebAudio.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and ES modules under `game/src/`
  split by job, one task per file and none over 300 lines: world data, ship flight, route
  planner, scan pulse, discoveries, contracts, market, upgrades, the Dissonance front;
  rendering by layer (`render-palette`, `render-labels`, `render-backdrop`, `render-worlds`,
  `render-surfaces`, `render-lanes`, `render-chart`, `render-scan`, `render-ship`, composed
  by `render-map`); the console by section (`hud-shared`, `hud-console`, `hud-board`,
  `hud-screens`, composed by `hud-panels`); input and sound; game state, simulation and the
  scripted self-test; screenshot staging (`shot-helpers`, `shot-scenes`, `shot-staging`);
  and the main loop.
- `screenshots/` — four renders of the game taken by its maker; the first is the cover.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` with the vendored make.fun library.
- `ANALISIS.md` — the design analysis: eight concepts scored against the judge criteria.

Run the hand-in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
The game also carries a scripted self-test: open `index.html?test=1` and it drives the
real simulation through thrust, scanning, discovery, route-bending, contracts, the market,
upgrades and docking (17 checks).

## License

MIT — see `LICENSE`.
