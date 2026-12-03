// Crossweave game state: levels, rack, hints, swaps, score and screens.
// No DOM here either: the renderer paints this state, the tests drive it.
import { DICTIONARY, drawRack } from './words.js';
import {
  SIZE, CENTER, emptyGrid, applyPlacement, findBestPlacement, validatePlacement,
} from './board.js';

export const LEVELS = [
  { target: 50, words: 8, stars: 4 },
  { target: 85, words: 8, stars: 5 },
  { target: 120, words: 8, stars: 6 },
];
export const BEST_KEY = "crossweave-best";

/** Mulberry32: a tiny seeded RNG so ?seed=N replays the same game. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Star (double-letter) cells for a level: fixed pattern, shuffled by seed. */
export function starCellsForLevel(levelIndex, random) {
  const spots = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (r === CENTER && c === CENTER) continue;
      spots.push(`${r},${c}`);
    }
  }
  for (let i = spots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  return new Set(spots.slice(0, LEVELS[levelIndex].stars));
}

export function createGame(seed) {
  const random = createRandom(seed);
  const game = {
    seed,
    random,
    screen: "title", // title | play | levelClear | gameOver
    levelIndex: 0,
    grid: emptyGrid(),
    rack: [],
    stars: new Set(),
    score: 0,
    levelScore: 0,
    wordsLeft: LEVELS[0].words,
    wordsPlayed: [],
    hintsLeft: 3,
    swapsLeft: 3,
    best: 0,
    message: "",
    messageKind: "",
    lastPlacement: null, // { word, row, col, dir, score } — highlighted
    hint: null, // { word, row, col, dir } — hinted placement, highlighted
    levelResult: null, // { won, levelScore, target } for end screens
  };
  startLevel(game, 0);
  return game;
}

export function startLevel(game, levelIndex) {
  const level = LEVELS[levelIndex];
  game.levelIndex = levelIndex;
  game.grid = emptyGrid();
  game.stars = starCellsForLevel(levelIndex, game.random);
  game.rack = drawRack(game.random);
  game.levelScore = 0;
  game.wordsLeft = level.words;
  game.wordsPlayed = [];
  game.hintsLeft = 3;
  game.swapsLeft = 3;
  game.lastPlacement = null;
  game.hint = null;
  game.message = `Level ${levelIndex + 1}: score ${level.target} in ${level.words} words.`;
  game.messageKind = "info";
  game.screen = "play";
}

function refillRack(game, used) {
  const left = [...game.rack];
  for (const letter of used) {
    const at = left.indexOf(letter);
    if (at !== -1) left.splice(at, 1);
  }
  // Fresh letters, but never a third copy of a letter already held twice:
  // a rack of four I's is legal, but it is not fun to play.
  while (left.length < 7) {
    let letter = drawRack(game.random, 1)[0];
    for (let tries = 0; tries < 10 && left.filter((l) => l === letter).length >= 2; tries += 1) {
      letter = drawRack(game.random, 1)[0];
    }
    left.push(letter);
  }
  game.rack = left;
}

/**
 * Play `word` at (row, col) going `dir`. Returns true when the word lands.
 * On failure sets game.message with the reason and returns false.
 */
export function placeWord(game, word, row, col, dir) {
  const check = validatePlacement(game.grid, word, row, col, dir, game.rack, game.stars);
  if (!check.ok) {
    game.message = check.reason;
    game.messageKind = "error";
    game.hint = null;
    return false;
  }
  game.grid = applyPlacement(game.grid, word, row, col, dir);
  refillRack(game, check.needed);
  game.score += check.score;
  game.levelScore += check.score;
  game.wordsLeft -= 1;
  game.wordsPlayed.push({ word: word.toLowerCase(), score: check.score, crossings: check.crossings });
  game.lastPlacement = { word: word.toLowerCase(), row, col, dir, score: check.score };
  game.hint = null;
  const level = LEVELS[game.levelIndex];
  if (game.levelScore >= level.target) {
    game.levelResult = { won: true, levelScore: game.levelScore, target: level.target };
    game.message = `Level clear! ${game.levelScore} points — target was ${level.target}.`;
    game.messageKind = "good";
    game.screen = game.levelIndex + 1 < LEVELS.length ? "levelClear" : "gameOver";
    if (game.screen === "gameOver") game.levelResult.won = true;
  } else if (game.wordsLeft <= 0) {
    game.levelResult = { won: false, levelScore: game.levelScore, target: level.target };
    game.message = `Out of words — ${game.levelScore} of ${level.target} points.`;
    game.messageKind = "error";
    game.screen = "gameOver";
  } else {
    const crossNote = check.crossings > 0 ? ` Crossed ${check.crossings} word${check.crossings > 1 ? "s" : ""} (+${check.crossings * 5}).` : "";
    game.message = `"${word.toUpperCase()}" scored ${check.score} points.${crossNote}`;
    game.messageKind = "good";
  }
  return true;
}

/** Next level after a clear, or restart from level 1 after game over. */
export function advance(game) {
  if (game.screen === "levelClear") startLevel(game, game.levelIndex + 1);
  else startLevel(game, 0);
}

export function restart(game) {
  game.score = 0;
  startLevel(game, 0);
}

/** Spend one hint: find the best placement and highlight it. */
export function useHint(game) {
  if (game.hintsLeft <= 0) {
    game.message = "No hints left this level.";
    game.messageKind = "error";
    return null;
  }
  const best = findBestPlacement(game.grid, game.rack, game.stars, DICTIONARY);
  if (!best) {
    game.message = "No word fits — swap some letters.";
    game.messageKind = "error";
    return null;
  }
  game.hintsLeft -= 1;
  game.hint = best;
  game.message = `Hint: "${best.word.toUpperCase()}" fits for ${best.score} points — click it to place it.`;
  game.messageKind = "info";
  return best;
}

/** Swap the whole rack for fresh letters (3 per level). */
export function swapRack(game) {
  if (game.swapsLeft <= 0) {
    game.message = "No swaps left this level.";
    game.messageKind = "error";
    return false;
  }
  game.swapsLeft -= 1;
  game.rack = drawRack(game.random);
  game.hint = null;
  game.message = "Fresh letters — swaps left: " + game.swapsLeft + ".";
  game.messageKind = "info";
  return true;
}

/** Let the autopilot play `count` words by the real rules (screenshots). */
export function autopilotPlay(game, count) {
  let played = 0;
  while (played < count && game.screen === "play") {
    const best = findBestPlacement(game.grid, game.rack, game.stars, DICTIONARY);
    if (!best) break;
    placeWord(game, best.word, best.row, best.col, best.dir);
    played += 1;
  }
  return played;
}
