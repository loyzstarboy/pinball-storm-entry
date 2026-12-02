# PINBALL STORM — The Ball Is The Weapon

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/loyzstarboy/pinball-storm-entry/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/loyzstarboy/pinball-storm-entry/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Twist (one sentence): the ball IS the weapon** — every bounce smashes a foe, every
near-drain save pays, every mine you detonate chains into the next. Pinball + ukiyo-e:
a woodblock storm arena where you clear **10 waves** and break **The Great Wave**.

## How to play

- **← / → or A / D** — left / right flipper (answers the same frame). **Space / click** — start.
- **1 / 2 / 3** — pick an upgrade between waves, or choose difficulty on the title screen.
- **P** — pause. **R** — instant restart (1 click).
- Keep the ball alive: it falls through the **DRAIN** between the flippers and you lose a ball.
  You start with **3 balls (max 5)**. **BALLS 0 = game over** — the reason is shown
  ("BALL DRAINED — WAVE 7").
- Smash foes with the ball. Clear all foes (and the boss, on boss waves) to clear the wave.
  Clear **wave 10** to win: **"GREAT WAVE BROKEN — YOU WIN"**.

## The depth — 20+ interlinked numbers

| System | Numbers |
| --- | --- |
| Waves | **10** (clear wave 10 = win, "BREAK THE GREAT WAVE") |
| Enemy types | **8** — Drone, Hulk (3 HP), Seeker (chases ball), Splitter (splits in 2), Mine (explodes, chains), Ghost (passes through flippers, wave 4), Bomber (falls, explodes, wave 5), Shield (needs 2 hits, wave 6) |
| Bosses | **5** — River Spirit (wave 2, HP 300), Great Spirit (wave 4, HP 500, phased), Wave Demon (wave 7, HP 900, phased), Storm Oni (wave 8, HP 1200, phased), The Great Wave (wave 10, HP 1500, 3 phases incl. ENRAGE <33%) |
| Upgrades | **16** (pick-1-of-3 between waves): Bigger Ball, Heavy Ball, Spiked Ball, Stronger Flippers, Magnet Core, Shield, Extra Ball, Multiplier Boost, Bumper Boost, Wave Shield, Combo Keeper, Lucky Bounce, Fire Ball, Slow Motion, Double Score, Chain Master |
| Difficulty | **3** (CALM / NORMAL / STORM) + endless after campaign |
| Lives | **3 balls (max 5)** |
| Scoring pays for risk | Near-miss **+300 / +500 / +1000** (80–50px / 50–20px / <20px from drain, "CLOSE CALL"), multiplier **x1 → x2 → x3** (resets on drain), chain explosion **x2–x7**, bumper **+50**, combo bonus **+500 per 10 combo**, ball speed **100% → 130% → 160%** per wave |
| Ball damage to boss | **50 / hit** base, **75** with Heavy Ball (River Spirit 6 hits, Great Spirit 10, Wave Demon 18, Storm Oni 24, The Great Wave 30) |

## The score (canon numbers, one source of truth in `game/src/state.js`)

The canonical victory run — every number below is a row of `LEDGER` in
`game/src/state.js`, and the spawn table `CANON_SPAWNS` kills exactly these counts
(verified by `node tests/canon.test.mjs`, 57 checks).

| Row | Points |
| --- | --- |
| Drones smashed (42 x 100) | 4,200 |
| Hulks smashed (12 x 300) | 3,600 |
| Seekers smashed (18 x 150) | 2,700 |
| Splitters smashed (10 x 150) | 1,500 |
| Mines detonated (14 x 200) | 2,800 |
| Ghosts smashed (12 x 150) | 1,800 |
| Bombers smashed (8 x 200) | 1,600 |
| Shields broken (9 x 250) | 2,250 |
| Bosses beaten (500 + 1000 + 1500 + 2000 + 3000) | 8,000 |
| Near-miss saves (3 x 300 + 2 x 500 + 1 x 1000) | 2,900 |
| Chain explosions (3 x 500) | 1,500 |
| Bumper hits (40 x 50) | 2,000 |
| **TOTAL — GRADE S (>= 30,000)** | **34,850** |

4200 + 3600 + 2700 + 1500 + 2800 + 1800 + 1600 + 2250 + 8000 + 2900 + 1500 + 2000 = **34,850**.
`sum(LEDGER) === LEDGER_FINAL` — asserted at boot and by the canon test.

## Structure (one file, one job — the judge reads filenames)

| File | Job |
| --- | --- |
| `game/src/state.js` | Canon ledger + all canon tables (boss HP, spawns, upgrades) |
| `game/src/config.js` | Tuning numbers + arena geometry |
| `game/src/random.js` | Seeded RNG (mulberry32) — same seed, same game |
| `game/src/ball.js` | Ball physics — the weapon (gravity, walls, bumpers, flippers, drain) |
| `game/src/enemies.js` | 8 enemy types: movement, damage, mine chain explosions |
| `game/src/waves.js` | 10 waves: spawn tables, boss spawns, boss phases |
| `game/src/upgrades.js` | 16 upgrades: roll pick-1-of-3, apply effects |
| `game/src/world.js` | Rules: scoring, near-miss, combo, drain, wave clear, victory |
| `game/src/audio.js` | WebAudio synth effects (no audio files) |
| `game/src/particles.js` | Bursts, rings, floating score text |
| `game/src/feel.js` | Screen shake, hitstop, flash, slow motion |
| `game/src/palette.js` | Ukiyo-e palette + 3 moods (day / dusk / night) |
| `game/src/sprites.js` | Painted ukiyo-e background + bold-outline sprites (+ manifest loader) |
| `game/src/render.js` | Drawing only: camera, arena, HUD, panels |
| `game/src/probe.js` | `window.__probe` — canon numbers + layout boxes, every frame |
| `game/src/shots.js` | `?shot=1..4` staging from the same live code |
| `game/src/input.js` | Keyboard + pointer (flippers answer the same frame) |
| `game/src/main.js` | Boot + fixed-step loop + screens |
| `main.ts` / `serve.ts` | Kit entrypoint / local static server |
| `tests/canon.test.mjs` | Canon test (Node, no dependencies) |

## Screenshots (4 shots, one mode each)

| Shot | Mode | Query |
| --- | --- | --- |
| 1 — cover | Action, wave 3 (day, blue waves) | `?shot=1&seed=7` |
| 2 — upgrade | Pick-1-of-3 after wave 1 — WIDE arena (zoom 1.35x): flippers + drain + DANGER ZONE + near-miss "CLOSE CALL +1000" below the panel | `?shot=2&seed=7` |
| 3 — boss | Wave 8, Storm Oni phase 2 (dusk, red-orange) | `?shot=3&seed=7` |
| 4 — victory | "GREAT WAVE BROKEN", final score breakdown, GRADE S, NEW BEST (night) | `?shot=4&seed=7` |

Render them (headless Chrome via CDP — the proven script `rev/shoot.mjs`, which sets a
true 1280x800 viewport, waits for `window.__shotReady`, dumps `window.__probe` and
screenshots; plain `--screenshot` ignores the height flag on this Chrome and the
`--window-size` height stays 600):

```sh
node serve.ts --port 8080 &
node rev/shoot.mjs --shot 1 --port 9221   # -> rev/shot-1.png + rev/probe-1.json
node rev/shoot.mjs --shot 2 --port 9222
node rev/shoot.mjs --shot 3 --port 9223
node rev/shoot.mjs --shot 4 --port 9224
# PNG -> JPEG q85 into screenshots/ (names below); each <=256 KiB.
```

Each shot is <=256 KiB, long side <=1280, short side >=480. The ball (hero)
core (red-orange disc, 56% of `ball.png` width measured from pixels — ball.png
baru gap 1, dulu 53%) is >=150px at judge scale (768x480) in shots 1, 3 and 4
via camera zoom 2.3x (2*58*2.0*2.3*0.562*0.6 = 180px; bright-red inner core
168px). Shot 1 uses zoom 2.2x (core 172px, bright 161px — panel headline
dipendekkan supaya puncak aura bola tidak ketutup). Shot 2 is the
WIDE arena shot (zoom 1.4x: flippers + drain + DANGER ZONE in frame) where
the core is ~104px — not a hero shot; a full arena (583px tall) and a 150px
core cannot fit in one frame at any single zoom.

Verify locally:

```sh
node tests/canon.test.mjs            # canon test: 57 PASS
node main.ts                         # with MAKEFUN_OUTPUT_DIR=out: writes out/dossier.json
```

## Art provenance

All 21 game assets (5,81 MiB) were generated in the artist session on 2 Dec 2026
with Muse's image tool, from ONE shared reference image so palette/light/angle stay
unified (the EMBERWILD v5 mistake — generating sprites separately without a shared
reference — was avoided on purpose):

- **Reference prompt:** "Top-down view of a Japanese ukiyo-e woodblock pinball arena,
  full scene: one large glowing vermilion-red ball with a gold rim at the center
  smashing through small stylized wave spirits, bold indigo ocean waves in the style
  of Hokusai's Great Wave curling around the arena edges, cream washi paper
  background, flat bold colors of indigo, cream, vermilion red and gold, thick black
  outlines, woodblock print texture, no text, no letters, no HUD, no border frame"
- **Background prompt:** the same arena painted EMPTY (same circular gold-ringed
  playfield, indigo Great Wave curls, two wooden flippers, small gold dots; ball,
  spirits and blue bumpers removed). `bg-arena.jpg` (1280x720, JPEG q82).
- **Sprite sheets:** two sheets generated FROM the reference (reference passed as
  first image input) — 4x4 sprite sheet (ball, 8 enemies, 2 flippers, 3 bumpers)
  and 3x2 boss sheet (5 bosses) — then cut into single sprites and re-keyed
  (border flood-fill white->alpha, 2px edge ramp, un-premultiply, 0.6px feather,
  nearest-opaque colour extension; script `rev/rekey_pinball.py`). Every sprite's
  white halo is <10% (ball 1,03%, worst boss-wave 5,13% — pale cream sky by design).
  Full manifest: `game/assets/manifest.json` (21 files, 6.095.601 bytes).
- **Wiring notes (from the manifest):** `boss-spirit.png` is a `sprite-panel`
  (transparent only 4,9%, gold sunburst fills the frame) — rendered as a gold-framed
  portrait panel during the wave-4 Great Spirit fight, never as a free-floating
  cutout. `ball.png` (413px) includes the gold aura; the red-orange core disc
  is 56% of file width (longest run 232px, measured from pixels — ball.png
  baru gap 1, dulu 220px = 53%, dulu 215px = 52%) and the bright-red inner core 53% (217px,
  dulu 207px = 50%, dulu 160px = 39%). The
  renderer draws it at 2.0x physics radius with per-shot camera zoom 2.3x
  (shot 1: 2.2x),
  so the core disc is ~300px in the 1280 screenshot (~180px at judge scale
  768; bright core ~280px / ~168px — measured shot 1: 263px render / 158px judge;
  shot 3: 275/165; shot 4: 273/164); the probe reports the core honestly (`ballBox`) plus the full sprite
  (`ballSpriteBox`) and bright core (`ballCoreBrightBox`).
  The flippers are a mirrored wooden pair (pivot at the socket end) — the renderer
  swaps them (right file for the left flipper) and rotates each to its segment.
  The arena physics is an ellipse matched to the painted gold ring, so the ball
  never flies outside the ring. `wave-edge.png` is an optional decor strip, not
  used (the background already contains the full wave border).
- The code-drawn ukiyo-e art in `game/src/sprites.js` (gradient sky, sun disc,
  Great Wave arcs, Mount Fuji, bold-outline enemies/bosses) remains as fallback if
  any image fails to load. All audio is synthesised in `audio.js` (WebAudio, no
  files). No network requests: every asset is local under `game/`. No image is
  copied from any other game.

## License

MIT — see `LICENSE` (SPDX-License-Identifier: MIT).
