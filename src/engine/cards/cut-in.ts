import { setPauseReason } from "../timer";
import type { CardDefinition } from "../types";

/**
 * Guess the word at any point of another player's turn (cards.md, Cut In).
 * `playCard`'s `outOfTurn` timing carries every limit.
 * The `reaction` reason stops the turn player's timer until `guessWord`
 * judges the guess: a hit closes the round, which drops the reason; a miss
 * counts for the guesser and resumes the turn with the time it had.
 */
const cutIn: CardDefinition = {
  id: "cut-in",
  type: "reaction",
  timing: "outOfTurn",
  needs: "nothing",

  canPlay: (state) => state.round !== null,

  play: (state, { player, roundsLeft }, { now }) =>
    setPauseReason(
      { ...state, phase: { kind: "cutInGuess", player, roundsLeft } },
      "reaction",
      true,
      now,
    ),
};

export default cutIn;
