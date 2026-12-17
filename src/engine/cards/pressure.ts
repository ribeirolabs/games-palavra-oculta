import { startAttack } from "../reaction";
import { peekNextPlayer } from "../turn";
import type { CardDefinition } from "../types";

/**
 * The next player has 5 seconds on their next turn (cards.md, Pressure). No
 * target choice: it goes to whoever plays next, past out players and players
 * a Block will skip. A reversed or deflected Pressure lands on the new target.
 */
const pressure: CardDefinition = {
  id: "pressure",
  type: "attack",
  timing: "turn",
  needs: "nothing",

  canPlay(state, player) {
    const next = peekNextPlayer(state);
    return next !== null && next !== player;
  },

  play(state, play, meta, choice) {
    if (choice?.kind === "target") {
      // From `landAttack`: `play.player` is whoever sent it last.
      return {
        ...state,
        effects: [
          ...state.effects,
          {
            id: state.nextId,
            card: "pressure",
            from: play.player,
            on: choice.target,
            sinceRound: state.roundNumber,
            spent: false,
          },
        ],
        nextId: state.nextId + 1,
      };
    }
    const target = peekNextPlayer(state);
    if (target === null) return state;
    return startAttack(
      state,
      {
        card: "pressure",
        from: play.player,
        target,
        chain: [],
        roundsLeft: play.roundsLeft ?? null,
      },
      meta,
    );
  },
};

export default pressure;
