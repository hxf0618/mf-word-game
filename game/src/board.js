// Crossweave board: a 9x9 grid the player grows into a crossword, one word at a
// time. Every word after the first must cross a word already on the board at a
// shared letter. Pure logic, no DOM: Node can import this file for tests.
import { LETTER_VALUES, WORD_SET } from './words.js';

export const SIZE = 9;
export const CENTER = 4;

export function emptyGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(""));
}

export function gridHasLetters(grid) {
  return grid.some((row) => row.some((cell) => cell !== ""));
}

export function inBounds(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

/** Cells a word of `len` would occupy from (row, col) going `dir` ('H' | 'V'). */
export function wordCells(word, row, col, dir) {
  const cells = [];
  for (let i = 0; i < word.length; i += 1) {
    cells.push(dir === "H" ? [row, col + i] : [row + i, col]);
  }
  return cells;
}

/**
 * Validate placing `word` at (row, col) in `dir` on `grid` with `rack`.
 * Returns { ok, reason } or { ok: true, crossings, needed, score }.
 * `needed` are the rack letters the word consumes (crossing letters are free:
 * they are already on the board). `score` counts letter values, +5 per
 * crossing, +5/+10/+15 length bonus for 5/6/7+ letters, doubled on star cells.
 */
export function validatePlacement(grid, word, row, col, dir, rack, starCells) {
  const w = word.toLowerCase();
  if (w.length < 3) return { ok: false, reason: "Words need at least 3 letters." };
  if (!WORD_SET.has(w)) return { ok: false, reason: `"${w.toUpperCase()}" is not in the word list.` };
  const cells = wordCells(w, row, col, dir);
  if (!cells.every(([r, c]) => inBounds(r, c))) {
    return { ok: false, reason: "That word runs off the board." };
  }
  const firstWord = !gridHasLetters(grid);
  let crossings = 0;
  const needed = [];
  for (let i = 0; i < cells.length; i += 1) {
    const [r, c] = cells[i];
    const existing = grid[r][c];
    if (existing !== "") {
      if (existing !== w[i]) {
        return { ok: false, reason: `It clashes with "${existing.toUpperCase()}" on the board.` };
      }
      crossings += 1;
    } else {
      needed.push(w[i]);
    }
  }
  if (firstWord) {
    const coversCenter = cells.some(([r, c]) => r === CENTER && c === CENTER);
    if (!coversCenter) return { ok: false, reason: "The first word must cross the ★ in the middle." };
  } else if (crossings === 0) {
    return { ok: false, reason: "Every word must cross a word already on the board." };
  }
  if (needed.length === 0) {
    return { ok: false, reason: "That word is already on the board — spell something new." };
  }
  // Rack check: the player must hold every letter the word adds.
  const rackLeft = [...rack];
  for (const letter of needed) {
    const at = rackLeft.indexOf(letter);
    if (at === -1) return { ok: false, reason: `Your rack has no "${letter.toUpperCase()}" for that word.` };
    rackLeft.splice(at, 1);
  }
  // No stray neighbours: a placed letter must not sit beside a board letter
  // in the perpendicular direction unless that letter is part of a crossing.
  for (let i = 0; i < cells.length; i += 1) {
    const [r, c] = cells[i];
    if (grid[r][c] !== "") continue;
    const perp = dir === "H" ? [[r - 1, c], [r + 1, c]] : [[r, c - 1], [r, c + 1]];
    for (const [pr, pc] of perp) {
      if (inBounds(pr, pc) && grid[pr][pc] !== "") {
        return { ok: false, reason: "Letters may only touch where words cross." };
      }
    }
  }
  let score = 0;
  for (let i = 0; i < cells.length; i += 1) {
    const [r, c] = cells[i];
    let value = LETTER_VALUES[w[i]];
    if (grid[r][c] === "" && starCells && starCells.has(`${r},${c}`)) value *= 2;
    score += value;
  }
  score += crossings * 5;
  if (w.length === 5) score += 5;
  else if (w.length === 6) score += 10;
  else if (w.length >= 7) score += 15;
  return { ok: true, crossings, needed, score };
}

/** Write a validated placement onto a copy of the grid. */
export function applyPlacement(grid, word, row, col, dir) {
  const next = grid.map((r) => [...r]);
  const w = word.toLowerCase();
  for (let i = 0; i < w.length; i += 1) {
    if (dir === "H") next[row][col + i] = w[i];
    else next[row + i][col] = w[i];
  }
  return next;
}

/**
 * Find the best-scoring legal placement for `rack` on `grid`, or null.
 * Tries every dictionary word at every start cell and direction; used by the
 * Hint button and by the screenshot autopilot, so it plays by the real rules.
 */
export function findBestPlacement(grid, rack, starCells, dictionary) {
  let best = null;
  const firstWord = !gridHasLetters(grid);
  for (const word of dictionary) {
    for (const dir of ["H", "V"]) {
      const maxRow = dir === "H" ? SIZE - 1 : SIZE - word.length;
      const maxCol = dir === "H" ? SIZE - word.length : SIZE - 1;
      for (let row = 0; row <= maxRow; row += 1) {
        for (let col = 0; col <= maxCol; col += 1) {
          if (firstWord) {
            // First word must cover the centre: skip starts that cannot.
            const covers =
              dir === "H"
                ? row === CENTER && col <= CENTER && col + word.length - 1 >= CENTER
                : col === CENTER && row <= CENTER && row + word.length - 1 >= CENTER;
            if (!covers) continue;
          }
          const check = validatePlacement(grid, word, row, col, dir, rack, starCells);
          if (!check.ok) continue;
          if (!best || check.score > best.score) {
            best = { word, row, col, dir, score: check.score, crossings: check.crossings, needed: check.needed };
          }
        }
      }
    }
  }
  return best;
}
