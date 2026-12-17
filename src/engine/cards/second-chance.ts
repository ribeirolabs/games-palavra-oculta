import type { CardDefinition } from "../types";

/**
 * Keeps the turn after a wrong letter or a wrong word guess. `offerAfterMiss`
 * and `playCard` carry every limit: only in the pause, only for the player who
 * missed and never after a miss that puts them out. By the time `play` runs,
 * `playCard` has closed the pause and the turn timer resumes with the time it
 * had left, so the same turn simply goes on.
 */
const secondChance: CardDefinition = {
  id: "second-chance",
  type: "advantage",
  timing: "afterMiss",
  needs: "nothing",

  canPlay: () => true,

  play: (state) => state,
};

export default secondChance;
