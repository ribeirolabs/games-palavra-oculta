import { config } from "../config";
import { startAttack } from "../reaction";
import { peekNextPlayer } from "../turn";
import type { ActiveEffect, CardDefinition } from "../types";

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

  // `allCards()` runs hooks in file order, so Block's `turnStart` has already
  // run: a Block effect still on the player means this turn is lost, and the
  // Pressure waits for the next turn they play (owner decision 43).
  turnStart(state, player) {
    if (state.effects.some((e) => e.card === "block" && e.on === player))
      return { state, skip: false };
    const mine = (e: ActiveEffect) => e.card === "pressure" && e.on === player;
    if (!state.effects.some(mine)) return { state, skip: false };
    return {
      state: {
        ...state,
        effects: state.effects
          .filter((e) => !(mine(e) && e.spent))
          .map((e) => (mine(e) ? { ...e, spent: true } : e)),
      },
      skip: false,
    };
  },

  turnSeconds: (state, player) =>
    state.effects.some(
      (e) => e.card === "pressure" && e.on === player && e.spent,
    )
      ? config.pressureSeconds
      : null,
};

export default pressure;
