import { heldByHost } from "../engine/reduce";
import type { HostView } from "../engine/types";
import type { Dispatch } from "../storage/useGame";

/**
 * "Jogar" on the open card: shown for a face-up card of the turn's player,
 * greyed while it can't be played. Null when there is no button to show.
 */
export function useCardPlay(view: HostView, dispatch: Dispatch) {
  const details = view.cardDetails;
  if (!details) return null;

  const { at, card, owner } = details;
  // Played already (decision 133), even with another Dobro in hand to play.
  const waiting = at.kind === "waiting";
  const inTurnHand =
    view.phase.kind === "turn" &&
    (waiting || (at.kind ?? "hand") === "hand") &&
    owner === view.turn?.player;
  if (!inTurnHand || card.faceDown) return null;

  // Undefined for any other card, and for a bet already played.
  const closedReason =
    !waiting && card.card === "all-or-nothing"
      ? view.allOrNothingClosed
      : undefined;

  return {
    closedReason,
    disabled:
      !view.openCardPlayable ||
      view.pauseReasons.some((r) => heldByHost.includes(r)),
    play: () => {
      // The engine refuses a card while its details are open.
      dispatch({ type: "closeCardDetails" });
      dispatch({ type: "playCard", player: owner, card: card.card });
    },
  };
}
