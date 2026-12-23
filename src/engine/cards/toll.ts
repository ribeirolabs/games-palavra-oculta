import type { CardDefinition, GameState, PlayerId } from "../types";

/** cards.md: the target must still be in the round. */
const inRound = (state: GameState, id: PlayerId) =>
  state.players.some((p) => p.id === id && !p.out);

/**
 * If the target guesses the word this round, the Toll player takes half of
 * the guess's final points from them. Several Tolls on one guesser each take
 * half of what is left, in the order they landed, rounding down for the taker
 * (owner decision 48). Letter points are never touched.
 */
const toll: CardDefinition = {
  id: "toll",
  type: "attack",
  timing: "turn",
  needs: "target",

  canPlay: (state, player) =>
    state.round !== null &&
    state.players.some((p) => p.id !== player && !p.out && !p.away),

  canTarget: (state, _from, target) => inRound(state, target),

  play(state, { player }, _meta, choice) {
    if (choice?.kind !== "target") return state;
    return {
      ...state,
      effects: [
        ...state.effects,
        {
          id: state.nextId,
          card: "toll",
          from: player,
          on: choice.target,
          sinceRound: state.roundNumber,
          spent: false,
        },
      ],
      nextId: state.nextId + 1,
    };
  },

  afterGuessScored(state, guesser, points) {
    let left = points;
    let players = state.players;
    for (const effect of state.effects) {
      if (effect.card !== "toll" || effect.on !== guesser) continue;
      const taken = Math.floor(left / 2);
      left -= taken;
      players = players.map((p) => {
        const change =
          p.id === effect.from ? taken : p.id === guesser ? -taken : 0;
        return change === 0
          ? p
          : {
              ...p,
              score: p.score + change,
              roundPoints: p.roundPoints + change,
            };
      });
    }
    return players === state.players ? state : { ...state, players };
  },

  roundEnd(state) {
    if (!state.effects.some((e) => e.card === "toll")) return state;
    return {
      ...state,
      effects: state.effects.filter((e) => e.card !== "toll"),
    };
  },

  mark: (state, player) =>
    state.effects.some((e) => e.card === "toll" && e.on === player)
      ? "tolled"
      : null,
};

export default toll;
