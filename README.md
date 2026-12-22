# sambal-circuit-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Xyzar29/sambal-circuit-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Xyzar29/sambal-circuit-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

🌶 **Sambal Circuit GP** — an original island kart racer in the browser: 8 karts, 5 laps around a chili volcano, drift-boosts, item boxes and a dirt shortcut. Pick one of four karts, beat seven rivals with racing-line AI, and cross the finish first.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step and no network: `game/index.html` also plays straight from disk in desktop Chrome. `node main.ts` (with `MAKEFUN_OUTPUT_DIR` set) writes the entry dossier.

## How to play

| Action | Keys |
| --- | --- |
| Drive | `WASD` / arrow keys, or hold the mouse and steer toward the pointer |
| Drift | Hold `SHIFT` (or `C`) while steering — release for a boost; longer drifts charge a bigger one |
| Use item | `SPACE` / `E`, or right-click |
| Pause / mute | `P` / `ESC` · `M` |
| Touch | On-screen buttons appear on touch devices |

Hold accelerate as the last start light goes out for a **rocket start**. Grab `?` boxes for a position-weighted item roulette:

- 🌶 **Sambal Boost** — chili-fire speed burst
- 🥥 **Coconut Cannon** — homing shot that spins a rival out
- 🫧 **Bubble Shield** — blocks one hit
- 🍈 **Durian Drop** — spiky trap left behind you
- 🌧 **Monsoon Squall** — slows everyone ahead of you

## The race

- **4 selectable karts** (Rara, Bimo, Sinta, Gede) trading top speed, acceleration and grip, against **7 named rivals** who take racing lines, drift corners, dodge traps, fire items and rubber-band to keep the pack honest.
- **5 laps, ~85 seconds**, three difficulties (Chill / Pro / Turbo), live standings with gaps, lap and best-lap times, minimap, wrong-way warning and a full results screen with rematch.
- **The circuit**: a pre-rendered tropical island — lagoon, sand, palm groves, lighthouse, a lava volcano in the infield, chili-red kerbs, boost pads and a narrow **dirt shortcut** through the west esses. Grass and sand drag hard; the shortcut is quick but unforgiving.
- **Sound is synthesised live** with WebAudio: engine pitch follows speed, an original island groove (bass, marimba arp, shaker), and effects for pickups, boosts, hits, countdown and the finish. No audio files, no libraries, no assets — every name, drawing and note is original code.

## Code map

- `game/src/config.js` — roster, items, tuning
- `game/src/track.js` — spline circuit, surfaces, shortcut, scenery
- `game/src/race.js` — kart physics, drift model, rival AI, items, standings
- `game/src/render.js` — island pre-render, karts, HUD, menus, results
- `game/src/audio.js` — WebAudio engine, music and effects
- `game/src/main.js` — input, camera, game states, screenshot scenes (`?shot=grid|race|drift|finish`)
- `main.ts` / `serve.ts` — dossier entrypoint and local static server

---

<sub>Entered on [make.fun](https://make.fun/?ref=86zc8pnt&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
