import { setPauseReason } from "../timer";
import type { ActionHandlers } from "../types";

/**
 * screens.md, Card details: any card in a hand opens its details, which hold
 * every timer until the host closes them. Opening another card switches to
 * it. Only `{ owner, index }` is stored, so a face-down defense stays unnamed.
 */
export default {
  openCardDetails(state, { owner, index, now }) {
    const hand = state.players.find((p) => p.id === owner)?.hand;
    if (!hand || !Number.isInteger(index) || index < 0 || index >= hand.length)
      return state;
    const open = state.cardDetails;
    if (open?.owner === owner && open.index === index) return state;
    return setPauseReason(
      { ...state, cardDetails: { owner, index } },
      "cardDetails",
      true,
      now,
    );
  },

  closeCardDetails(state, { now }) {
    if (!state.cardDetails) return state;
    return setPauseReason(
      { ...state, cardDetails: null },
      "cardDetails",
      false,
      now,
    );
  },
} satisfies ActionHandlers;
