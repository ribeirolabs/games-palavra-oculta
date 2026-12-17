import type { CardDefinition } from "../types";

/**
 * Raises its player's wrong-guess limit by 1 for this round; two add up.
 * `playCard` already refuses it from an out player. The effect goes at round
 * end, so the next round uses the setting.
 */
const extraLife: CardDefinition = {
  id: "extra-life",
  type: "advantage",
  timing: "turn",
  needs: "nothing",

  canPlay: (state) => state.round !== null,

  play: (state, { player }) => ({
    ...state,
    effects: [
      ...state.effects,
      {
        id: state.nextId,
        card: "extra-life",
        from: player,
        on: player,
        sinceRound: state.roundNumber,
        spent: false,
      },
    ],
    nextId: state.nextId + 1,
  }),

  maxWrongGuesses: (state, player, base) =>
    base +
    state.effects.filter((e) => e.card === "extra-life" && e.on === player)
      .length,

  roundEnd(state) {
    if (!state.effects.some((e) => e.card === "extra-life")) return state;
    return {
      ...state,
      effects: state.effects.filter((e) => e.card !== "extra-life"),
    };
  },
};

export default extraLife;
