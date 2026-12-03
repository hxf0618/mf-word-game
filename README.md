# mf-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hxf0618/mf-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hxf0618/mf-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Crossweave** — an original word game where you grow a crossword instead of filling one. Every word you place must cross a word already on the board at a shared letter, so each word becomes the crossing your next word needs. Score the level target in 8 words to clear it; three levels with rising targets (50 / 85 / 120). Crossings pay +5, gold squares double a letter, and long words earn a length bonus. Hint and rack-swap help when the board walls you in.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — every script is a file under `game/`. `main.ts` at the repository root hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.

## How to play

- **Click a square** — that is where your word starts. The first word must cross the ★ in the middle.
- **Type a word** (or tap rack letters). New letters come from your 7-letter rack; letters already on the board are free.
- **Place it** with Enter or the Place button. Every word after the first must cross a word on the board.
- **→ Across / ↓ Down** button or Tab flips direction. **Esc** clears the word.
- **Hint** shows the best fitting word (3 per level). **Swap rack** deals fresh letters (3 per level).

## Layout

- `game/index.html` — the page, board and side panel
- `game/src/words.js` — the word list, letter values and rack drawing
- `game/src/board.js` — grid rules: placement validation, crossings, scoring, best-placement search
- `game/src/game.js` — levels, rack, hints, swaps, score and screens
- `game/src/render.js` — paints game state into the DOM
- `game/src/shots.js` — the staged screenshot scenes (real play, seeded)
- `game/src/main.js` — boot, input wiring and the scripted interaction test (`?test=1`)

## Screenshots

`1-start` — the how-to-play screen with the rules, controls and the twist. `2-play` — a level in progress after three words, rack and target bar visible. `3-end` — the end of a level, with the words played and the score.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rgp2h1ss&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
