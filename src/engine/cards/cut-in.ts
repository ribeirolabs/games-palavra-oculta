import { setPauseReason } from "../timer";
import type { CardDefinition } from "../types";

/**
 * Guess the word during another player's turn, before their first letter or
 * card (cards.md, Cut In). Second Chance isn't counted. `playCard`'s
 * `outOfTurn` timing carries every limit.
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

  play: (state, { player }, { now }) =>
    setPauseReason(
      { ...state, phase: { kind: "cutInGuess", player } },
      "reaction",
      true,
      now,
    ),
};

export default cutIn;
