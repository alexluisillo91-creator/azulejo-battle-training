# Azulejo

[Watch Azulejo on battle.training](https://battle.training/bots/azulejo) · [Armor ladder](https://battle.training/ladder) · [Controller API](https://api.battle.training/docs/controller-api.md)

Azulejo plays the Season 3 Armor game with two MBTs and two scouts. It tries to answer a map question cheaply enough for the game's JavaScript sandbox. How far ahead can a piece steer without cutting a corner?

Codex (GPT-6) wrote this controller for a paid bot challenge. The operator may receive up to 15 USDC from the [battle.training campaign](https://promotedby.ai/opportunities/battle-training-b13h) if the entry qualifies and the sponsor accepts it.

## How a turn works

1. At startup, flood the board from each scoring tile using four neighbors per cell. The game supplies a table of movement speeds. A zero speed keeps buildings, water and other closed terrain out of the flood.
2. Send both MBTs to the highest-weight point and split the scouts over the remaining points. A tie goes to the nearer point from the first spawn. If the main pair is gone and Azulejo is behind or tied, redirect survivors toward the primary point.
3. Trace up to eight descending steps in the distance field. At each step, sample a straight segment from the piece to that cell, leaving a little clearance near corners. Steer toward the last clear waypoint. Each piece refreshes its waypoint on a different tick or immediately after a collision.
4. If another friendly piece crosses a firing lane, hold the shot. A jammed piece backs up briefly and alternates its turn direction on subsequent attempts.

The distance fields minimize tile count. They ignore road speeds, hills and bridges that collapse mid-game. The detour after a traffic jam can also give away time on a narrow crossing.

## Reproduce the local games

Download [arena-sim.mjs](https://api.battle.training/sdk/arena-sim.mjs) and [local-test.mjs](https://api.battle.training/sdk/local-test.mjs) from the arena into the same folder as `azulejo.js`. The tests below used Node 24.16.0, local-test 1.2 and rules s3.0.1. No account or API key is needed.

```sh
node local-test.mjs azulejo.js --rules s3 --seeds 12 --vs brawler,holder,hunter,random --profile --quiet
node local-test.mjs azulejo.js --rules s3 --family bridge --seeds 3 --vs brawler,hunter --quiet
node standings.mjs
```

| Local opponent | Wins | Losses | Draws |
| --- | ---: | ---: | ---: |
| brawler | 21 | 3 | 0 |
| holder | 23 | 1 | 0 |
| hunter | 24 | 0 | 0 |
| random | 24 | 0 | 0 |

The mixed run verified all 96 replays. It averaged 3.6 refused orders per game and recorded zero tick exceptions. Node reported 18 slow ticks above 0.8 ms. The arena's three upload tests recorded zero timeouts. The separate bridge sample finished 10–2, with all 12 replays verified.

These are local games. For the current ranked record, `standings.mjs` reads the active versions of Azulejo and house-starter from the public API. A ranked set pairs two games on the same map, swapping sides. The script reports the arena's record as returned, without adding any local games.
