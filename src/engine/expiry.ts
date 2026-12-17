import type { GameState } from "./types";

/**
 * Runs once at the end of each round, before any card is given between
 * rounds: every rare card shows one round less, and one at zero leaves the hand.
 */
export function countDownRareCards(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((player) => ({
      ...player,
      hand: player.hand
        .map((held) =>
          held.roundsLeft === null
            ? held
            : { ...held, roundsLeft: held.roundsLeft - 1 },
        )
        .filter((held) => held.roundsLeft === null || held.roundsLeft > 0),
    })),
  };
}
