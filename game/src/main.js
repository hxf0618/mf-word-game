// Crossweave boot: wires the DOM to the game state, reads ?seed= and
// ?shot=start|play|end (stages that scene instead of starting a fresh game
// and sets window.__shotReady for a screenshot), and ?test=1 runs a scripted
// interaction test through the real buttons and writes its result into the
// page for the test runner to read.
import { BEST_KEY, createGame, placeWord, useHint, swapRack, advance, restart } from './game.js';
import { buildShell, render } from './render.js';
import { stageShot } from './shots.js';
import { findBestPlacement } from './board.js';
import { DICTIONARY } from './words.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get("seed") ?? "", 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get("shot");
const testMode = params.get("test") === "1";

const game = createGame(seed);
const ui = { anchor: { row: 4, col: 4 }, dir: "H", word: "" };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? "0", 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}
game.best = readBest();

const input = document.getElementById("word-input");

function paint() {
  render(game, ui);
  input.value = ui.word.toUpperCase();
}

function tryPlace() {
  if (ui.word.length < 3) return;
  const placed = placeWord(game, ui.word, ui.anchor.row, ui.anchor.col, ui.dir);
  if (placed) {
    ui.word = "";
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
  }
  paint();
}

buildShell({
  onCell(row, col) {
    if (game.screen !== "play") return;
    ui.anchor = { row, col };
    paint();
  },
  onTile(letter) {
    if (game.screen !== "play") return;
    if (ui.word.length < 7) {
      ui.word += letter.toLowerCase();
      paint();
      input.focus();
    }
  },
});

input.addEventListener("input", () => {
  ui.word = input.value.toLowerCase().replace(/[^a-z]/g, "").slice(0, 7);
  paint();
});
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    tryPlace();
  } else if (event.key === "Escape") {
    ui.word = "";
    paint();
  } else if (event.key === "Tab") {
    event.preventDefault();
    ui.dir = ui.dir === "H" ? "V" : "H";
    paint();
  }
});
document.getElementById("dir-btn").addEventListener("click", () => {
  ui.dir = ui.dir === "H" ? "V" : "H";
  paint();
});
document.getElementById("place-btn").addEventListener("click", tryPlace);
document.getElementById("hint-btn").addEventListener("click", () => {
  const hint = useHint(game);
  if (hint) {
    ui.anchor = { row: hint.row, col: hint.col };
    ui.dir = hint.dir;
    ui.word = hint.word;
  }
  paint();
});
document.getElementById("swap-btn").addEventListener("click", () => {
  swapRack(game);
  paint();
});
document.getElementById("start-btn").addEventListener("click", () => {
  game.screen = "play";
  paint();
  input.focus();
});
document.getElementById("end-btn").addEventListener("click", () => {
  advance(game);
  ui.word = "";
  ui.anchor = { row: 4, col: 4 };
  ui.dir = "H";
  paint();
  input.focus();
});

if (shot) {
  game.best = stageShot(shot, game);
  paint();
  window.__shotReady = true;
} else {
  game.screen = "title";
  paint();
}

if (testMode) runInteractionTest();

/**
 * Scripted interaction test: drives the real buttons and inputs, never the
 * state functions directly, and reports pass/fail per step into the page.
 */
function runInteractionTest() {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail ?? "" });
  const countLetters = () =>
    game.grid.flat().filter((c) => c !== "").length;

  // 1. Start the game from the title screen.
  document.getElementById("start-btn").click();
  check("start button opens play screen", game.screen === "play", `screen=${game.screen}`);

  // 2. Place the best fitting word through the real input + Place button.
  const best = findBestPlacement(game.grid, game.rack, game.stars, DICTIONARY);
  check("solver finds a first word", !!best, best ? best.word : "none");
  if (best) {
    ui.anchor = { row: best.row, col: best.col };
    ui.dir = best.dir;
    ui.word = best.word;
    paint();
    const before = countLetters();
    document.getElementById("place-btn").click();
    check("place button lands the word", countLetters() === before + best.needed.length, `letters ${before} -> ${countLetters()}`);
    check("score increases", game.score === best.score, `score=${game.score} expected=${best.score}`);
    check("words left decreases", game.wordsLeft === 7, `wordsLeft=${game.wordsLeft}`);
  }

  // 3. An invalid word is rejected with a message and no score change.
  const scoreBefore = game.score;
  ui.word = "zzz";
  paint();
  document.getElementById("place-btn").click();
  check("invalid word rejected", game.score === scoreBefore && game.messageKind === "error", game.message);

  // 4. Hint button finds a placement and fills it in.
  document.getElementById("hint-btn").click();
  check("hint finds a word", !!game.hint, game.hint ? game.hint.word : "none");
  check("hint fills the input", ui.word === (game.hint ? game.hint.word : ""), `input=${ui.word}`);

  // 5. Swap deals a fresh rack.
  const rackBefore = [...game.rack];
  document.getElementById("swap-btn").click();
  check("swap changes the rack", game.rack.join("") !== rackBefore.join(""), `${rackBefore.join("")} -> ${game.rack.join("")}`);

  // 6. Direction toggle flips Across/Down.
  const dirBefore = ui.dir;
  document.getElementById("dir-btn").click();
  check("direction toggle flips", ui.dir !== dirBefore, `${dirBefore} -> ${ui.dir}`);

  const passed = results.filter((r) => r.ok).length;
  const report = { passed, total: results.length, results };
  const div = document.createElement("div");
  div.id = "test-result";
  div.textContent = JSON.stringify(report);
  document.body.appendChild(div);
  document.title = `TEST ${passed}/${results.length} passed`;
  window.__testDone = true;
}
