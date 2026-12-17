import type { ActionHandlers } from "../types";
import { newLobby } from "./lobby";

const handlers = {
  // screens.md: the podium offers back to lobby. Same players, order and
  // settings, ready to change; everything else is a new lobby. `nextId` stays
  // so a player added now can't reuse an old id.
  backToLobby: (state) => {
    if (state.phase.kind !== "podium") return state;
    return {
      ...newLobby(),
      settings: state.settings,
      players: state.players.map(({ id, name }) => ({
        id,
        name,
        score: 0,
        hand: [],
        joinedRound: 0,
        streak: 0,
        streakFrozen: false,
        roundPoints: 0,
        wrongGuesses: 0,
        wrongLetters: 0,
        out: false,
      })),
      nextId: state.nextId,
    };
  },
} satisfies ActionHandlers;

export default handlers;
