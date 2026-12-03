// Crossweave renderer: paints game state into the DOM. No rules live here —
// it only shows what game.js decided, so a screenshot is the game itself.
import { SIZE, CENTER, wordCells, validatePlacement } from './board.js';
import { LEVELS } from './game.js';

function el(id) {
  return document.getElementById(id);
}

/** Build the board grid and rack tiles once; later renders only update them. */
export function buildShell(callbacks) {
  const board = el("board");
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);
      cell.setAttribute("aria-label", `row ${r + 1} column ${c + 1}`);
      cell.addEventListener("click", () => callbacks.onCell(r, c));
      board.appendChild(cell);
    }
  }
  const rack = el("rack");
  for (let i = 0; i < 7; i += 1) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.addEventListener("click", () => callbacks.onTile(tile.textContent));
    rack.appendChild(tile);
  }
}

/**
 * Paint everything. `ui` is the view state main.js keeps: the anchor cell the
 * player picked, the direction, and the word typed so far.
 */
export function render(game, ui) {
  const level = LEVELS[game.levelIndex];
  el("level-label").textContent = `Level ${game.levelIndex + 1} of ${LEVELS.length}`;
  el("score-value").textContent = String(game.score);
  el("target-value").textContent = `${game.levelScore} / ${level.target} pts`;
  el("target-bar").style.width = `${Math.min(100, (game.levelScore / level.target) * 100)}%`;
  el("words-left").textContent = `${game.wordsLeft} word${game.wordsLeft === 1 ? "" : "s"} left`;
  el("hints-left").textContent = `Hints ${game.hintsLeft}`;
  el("swaps-left").textContent = `Swaps ${game.swapsLeft}`;
  el("best-value").textContent = String(game.best);

  const msg = el("message");
  msg.textContent = game.message;
  msg.className = `message ${game.messageKind}`;

  // Rack tiles.
  const tiles = el("rack").children;
  for (let i = 0; i < tiles.length; i += 1) {
    tiles[i].textContent = (game.rack[i] ?? "").toUpperCase();
  }

  // Word preview: where the typed word would land from the anchor.
  const word = ui.word.toLowerCase();
  const preview = new Map();
  let previewOk = null;
  if (word.length > 0) {
    const check = validatePlacement(game.grid, word, ui.anchor.row, ui.anchor.col, ui.dir, game.rack, game.stars);
    previewOk = check.ok;
    for (const [r, c] of wordCells(word, ui.anchor.row, ui.anchor.col, ui.dir)) {
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) preview.set(`${r},${c}`, check.ok ? "preview-ok" : "preview-bad");
    }
  }

  // Board cells.
  const cells = el("board").children;
  const lastCells = new Set();
  if (game.lastPlacement) {
    for (const [r, c] of wordCells(game.lastPlacement.word, game.lastPlacement.row, game.lastPlacement.col, game.lastPlacement.dir)) {
      lastCells.add(`${r},${c}`);
    }
  }
  const hintCells = new Set();
  if (game.hint) {
    for (const [r, c] of wordCells(game.hint.word, game.hint.row, game.hint.col, game.hint.dir)) {
      hintCells.add(`${r},${c}`);
    }
  }
  for (let i = 0; i < cells.length; i += 1) {
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    const cell = cells[i];
    const letter = game.grid[r][c];
    const key = `${r},${c}`;
    cell.textContent = letter ? letter.toUpperCase() : "";
    cell.classList.toggle("filled", letter !== "");
    cell.classList.toggle("star", game.stars.has(key) && letter === "");
    cell.classList.toggle("center", r === CENTER && c === CENTER && letter === "");
    cell.classList.toggle("anchor", r === ui.anchor.row && c === ui.anchor.col);
    cell.classList.toggle("last", lastCells.has(key));
    cell.classList.toggle("hint", hintCells.has(key));
    const previewClass = preview.get(key);
    cell.classList.toggle("preview-ok", previewClass === "preview-ok");
    cell.classList.toggle("preview-bad", previewClass === "preview-bad");
  }

  // Direction + place button state.
  el("dir-btn").textContent = ui.dir === "H" ? "→ Across" : "↓ Down";
  el("place-btn").disabled = word.length < 3;
  el("hint-btn").disabled = game.hintsLeft <= 0 || game.screen !== "play";
  el("swap-btn").disabled = game.swapsLeft <= 0 || game.screen !== "play";
  el("preview-line").textContent =
    word.length === 0
      ? "Click a square, then type a word — or tap rack letters."
      : previewOk === true
        ? `✓ "${word.toUpperCase()}" fits here`
        : previewOk === false
          ? `✗ "${word.toUpperCase()}" does not fit here`
          : "";

  // Words played this level.
  const played = el("played-list");
  played.innerHTML = "";
  for (const entry of [...game.wordsPlayed].reverse().slice(0, 6)) {
    const li = document.createElement("li");
    li.innerHTML = `<span>${entry.word.toUpperCase()}</span><span>+${entry.score}</span>`;
    played.appendChild(li);
  }
  if (game.wordsPlayed.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No words yet — the first one crosses the ★.";
    played.appendChild(li);
  }

  // Overlays.
  el("title-screen").classList.toggle("hidden", game.screen !== "title");
  const end = el("end-screen");
  const showEnd = game.screen === "levelClear" || game.screen === "gameOver";
  end.classList.toggle("hidden", !showEnd);
  if (showEnd && game.levelResult) {
    el("end-title").textContent =
      game.screen === "levelClear" ? `Level ${game.levelIndex + 1} clear!` : "Out of words";
    el("end-sub").textContent =
      game.screen === "levelClear"
        ? `You scored ${game.levelResult.levelScore} points — target was ${game.levelResult.target}.`
        : `You scored ${game.levelResult.levelScore} of ${game.levelResult.target} points this level.`;
    el("end-score").textContent = `Total score: ${game.score}  ·  Best: ${game.best}`;
    el("end-btn").textContent =
      game.screen === "levelClear" ? `Next: Level ${game.levelIndex + 2}` : "Play again";
    const words = el("end-words");
    words.innerHTML = "";
    for (const entry of game.wordsPlayed) {
      const li = document.createElement("li");
      li.innerHTML = `<span>${entry.word.toUpperCase()}</span><span>+${entry.score}</span>`;
      words.appendChild(li);
    }
  }

  // Screen-reader status.
  el("status").textContent = game.message;
}
