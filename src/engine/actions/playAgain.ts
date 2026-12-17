import type { ActionHandlers } from "../types";
import { buildGame } from "./createGame";
import { startRound } from "./startRound";

const handlers = {
  // screens.md: the podium offers play again. Same players and settings, a
  // new game and its first round in one action, like createGame. The deal's
  // events are dropped so the starting hands don't animate, and the evening's
  // used words stay used (owner decision 30).
  playAgain: (state, { now, seed }) => {
    if (state.phase.kind !== "podium") return state;
    const meta = { now, seed };
    const fresh = {
      ...buildGame(state, meta),
      events: [],
      heldBack: [],
      usedWords: state.usedWords,
    };
    const started = startRound(fresh, meta);
    return started === fresh ? state : started;
  },
} satisfies ActionHandlers;

export default handlers;
