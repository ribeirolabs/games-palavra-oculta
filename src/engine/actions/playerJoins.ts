import { config } from "../config";
import type { ActionHandlers } from "../types";

export default {
  // screens.md: only at the end of a round, never during the shop.
  playerJoins(state, { name }) {
    if (state.phase.kind !== "roundEnd") return state;
    if (state.players.length >= config.maxPlayers) return state;
    // Owner: no blank names and no two players with the same name.
    const key = name.trim().toLocaleLowerCase("pt-BR");
    const taken = state.players.some(
      (p) => p.name.trim().toLocaleLowerCase("pt-BR") === key,
    );
    if (key === "" || taken) return state;

    const scores = state.players.map((p) => p.score);
    const lastPlace = scores.length ? Math.min(...scores) : 0;

    return {
      ...state,
      players: [
        ...state.players,
        {
          id: `p${state.nextId}`,
          name: name.trim(),
          score: lastPlace,
          hand: [],
          status: "playing",
          // getting-last-place skips them until they have played a full round.
          joinedRound: state.roundNumber,
          streak: 0,
          streakFrozen: false,
          roundPoints: 0,
          wrongGuesses: 0,
          wrongLetters: 0,
          out: false,
        },
      ],
      nextId: state.nextId + 1,
    };
  },
} satisfies ActionHandlers;
