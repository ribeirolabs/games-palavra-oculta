import { config } from "../config";
import { lastPlaceHold } from "../getting/last-place";
import { cleanName, nameIsFree } from "../names";
import type { ActionHandlers } from "../types";

export default {
  // screens.md: only at the end of a round, never during the shop.
  playerJoins(state, { name }) {
    if (state.phase.kind !== "roundEnd") return state;
    // getting-cards.md: a shown or waiting card holds everything, joins too.
    if (state.pendingCards.length > 0 || lastPlaceHold(state)) return state;
    if (state.players.length >= config.maxPlayers) return state;
    if (!nameIsFree(state.players, name)) return state;

    // screens.md, Player away: they don't count for who is last.
    const scores = state.players.filter((p) => !p.away).map((p) => p.score);
    const lastPlace = scores.length ? Math.min(...scores) : 0;

    return {
      ...state,
      players: [
        ...state.players,
        {
          id: `p${state.nextId}`,
          name: cleanName(name),
          score: lastPlace,
          hand: [],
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
