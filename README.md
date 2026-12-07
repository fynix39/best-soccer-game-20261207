# Piala RT 07 — The Village Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/fynix39/best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/fynix39/best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5v5 soccer game for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
It runs offline in a desktop browser from static files — no network, no build step.

## The game

Sunday, 4pm, Lapangan Kampung. **RT 07 Sebelas** — the orange shirts — defend
the village's honour in **Piala RT 07**, a three-round knockout cup against the
neighbouring alleys: RW 03 FC in the quarter-final, Gang Melati in the
semi-final, and RT 05 United in the final. The crowd is the whole village —
neighbours on the terraces, a bakso cart, Warung Bu Sri's iced tea — and it
erupts every time the ball crosses the line.

- **A complete match**: full pitch, two goals, two teams in readable kits, a
  ball you can see at speed, a scoreboard, and a clock that runs to full-time.
- **Depth, not chasing**: passing with a lead, charged lofted shots, pressing,
  and a stamina system — sprint too much and your players go tired, slow, and
  wayward. Build the move; don't just chase the ball.
- **Feel**: sliding passes, shots that rise with a shadow and a trail, a crowd
  that jumps and waves on every goal, confetti, and synthesized WebAudio
  whistles, kicks, and cheers.
- **Modes**: the three-round **Tournament** (draws go to a five-kick penalty
  shootout), a single **Friendly**, and a quick **Penalty Shootout**.
- **Three opponents, three styles**: RW 03 parks the bus, Gang Melati presses
  in pairs, RT 05 United attacks all out — and each round plays faster and
  bolder than the last.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move your player (yellow ring) |
| J / X | Pass to the best team-mate in that direction |
| K / Z (hold) | Charge a shot, release to shoot — higher and harder with power |
| Space | Switch controlled player / tackle by running into the carrier |
| Shift | Sprint (drains stamina — manage it) |
| P | Pause · M mute · 1 / 2 / 3 pick a mode on the menu |

Mouse works on the menus, and the penalty shootout is aimed with the arrow keys.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. The screenshots are staged
from the game's own code with `?shot=cover|menu|penalty|goal&seed=7`.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/index.html` — the page; `game/src/` is the game, one job per file:
  `config` (numbers, teams, rounds), `rng` (seeded randomness), `pitch`
  (geometry and the painted field), `players` (movement and stamina), `ball`
  (physics, loft, trail), `ai` (pressing, marking, shooting, goalkeeping),
  `match` (clock, goals, restarts, tournament, penalties), `crowd` (the
  village around the pitch), `render` (everything the eye sees), `input`
  (keyboard and mouse), `audio` (synthesized WebAudio sounds), `main` (loop).
- `screenshots/` — four real renders of the game, the first one the cover.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

MIT licensed. Built from scratch for the bounty above.
