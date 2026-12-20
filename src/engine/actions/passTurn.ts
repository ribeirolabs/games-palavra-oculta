import { setPauseReason, timeLeft } from "../timer";
import { passTheTurn } from "../turn";
import type { ActionHandlers } from "../types";

// rules.md, Turns: the host passes when the turn timer reaches zero, or when
// a player at the wrong-letter limit chooses not to guess.
const handlers = {
  passTurn: (state, { now }) => {
    const { turn, turnTimer, settings } = state;
    // cards.md: while a full-hand choice waits, nothing else happens.
    if (state.phase.kind !== "turn" || !turn || state.pendingCards.length > 0)
      return state;
    const atZero = turnTimer === null || timeLeft(turnTimer, now) === 0;
    const player = state.players.find((p) => p.id === turn.player);
    const limited =
      settings.maxWrongLetters !== null &&
      player !== undefined &&
      player.wrongLetters >= settings.maxWrongLetters;
    if (!atZero && !limited) return state;
    const next = passTheTurn(state, now);
    // A waiting Double ends with the turn. Its open details must not keep
    // time held with no modal left to close.
    return next.cardDetails?.kind === "waiting"
      ? setPauseReason(
          { ...next, cardDetails: null },
          "cardDetails",
          false,
          now,
        )
      : next;
  },
} satisfies ActionHandlers;

export default handlers;
