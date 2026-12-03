// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh seeded game, steered by the same best-placement
// search the Hint button uses, so every frame is what a real game looks like
// and the same seed always gives the same frame.
import { createGame, autopilotPlay, LEVELS } from './game.js';

/**
 * Stage the named scene on `game` (start, play or end) and return the best
 * score to show. The game object itself is mutated into the scene's state.
 */
export function stageShot(name, game) {
  if (name !== "play" && name !== "end") {
    game.screen = "title";
    game.message = "Click a square, then type a word.";
    game.messageKind = "info";
    return 0;
  }
  game.screen = "play";
  if (name === "play") {
    autopilotPlay(game, 3);
    return game.score;
  }
  // End: play the whole level out until it clears or runs out of words.
  autopilotPlay(game, LEVELS[0].words);
  if (game.screen === "play") {
    // No fitting word left: the level ends here, out of words.
    game.levelResult = { won: false, levelScore: game.levelScore, target: LEVELS[0].target };
    game.message = `Out of words — ${game.levelScore} of ${LEVELS[0].target} points.`;
    game.messageKind = "error";
    game.screen = "gameOver";
  }
  if (game.score > game.best) game.best = game.score;
  return game.best;
}
