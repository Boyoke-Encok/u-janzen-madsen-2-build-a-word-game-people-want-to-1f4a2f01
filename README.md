# Riddle Rain

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Boyoke-Encok/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Boyoke-Encok/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Riddle Rain** — a word game people want to play. Read the riddle at the top, then catch
the word's syllables as they rain down, in order, with your basket. Decoys rain with them:
catch the right syllable for points (combos pay more), catch a wrong one and you lose a
heart. Spell the whole word before the clock runs out for a bonus. Five riddles, three
hearts, one full game from start to finish.

The twist: you never type a letter — you *catch* the word's syllables as they fall, in
order, while decoy syllables rain down with them. The riddle is the puzzle; the falling
tiles are the race.

## How to play

1. Read the riddle at the top — it hides one word.
2. Syllable tiles rain down. Catch them **in order** with your basket.
3. Right syllable: +10 pts (combos pay more). Wrong one: −1 heart.
4. Spell the whole word before the clock runs out for a bonus.
5. Five riddles, three hearts. `H` reveals the next syllable (−15 pts).

## Controls

- **← →** or **A / D** or mouse — move the basket
- **H** — hint (reveals the next syllable, −15 pts)
- **P** — pause
- **Space** or click — start / play again

## Run it

Serve `game/` with any static server and open `index.html` in desktop Chrome — no install,
no network:

```sh
node serve.ts        # then open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` is the game, one job per file:
  - `config.js` (tuning + palette), `words.js` (the riddle word bank), `world.js` (rules:
    falling tiles, catching, hearts, clock, score), `input.js` (keyboard + mouse),
    `render.js` (every screen, drawn on canvas), `shots.js` (deterministic screenshot
    scenes), `audio.js` (synthesized sound effects), `main.js` (boot + the one loop).
- `screenshots/` — real renders of the game's own code in headless Chrome.
- `vendor/makefun-game.ts` — the dossier library, unchanged from the kit.
- `LICENSE` — MIT.

## Screenshots

1. `1-howto.jpg` — the title screen with the rules, the twist and the controls.
2. `2-play.jpg` — a riddle in progress: two syllables caught, feedback on screen.
3. `3-solved.jpg` — the moment a word is spelled, with its bonus banner.
4. `4-end.jpg` — the end of the game, with the score and the words spelled.

## License

MIT — see [LICENSE](LICENSE).
