import { lastPlaceHold } from "../getting/last-place";
import type { ActionHandlers } from "../types";

// getting-cards.md, Last place: Continuar. Its own action, so a double press on
// Próxima rodada can't skip the cards. What was held back then runs in
// `settleIncoming`.
const handlers = {
  closeLastPlaceCards: (state) => {
    if (
      state.phase.kind !== "roundEnd" ||
      state.cardDetails !== null ||
      !lastPlaceHold(state)
    ) {
      return state;
    }
    return {
      ...state,
      heldBack: state.heldBack?.filter((h) => h.kind !== "lastPlaceCards"),
      events: [...state.events, { id: state.nextId, kind: "lastPlaceClosed" }],
      nextId: state.nextId + 1,
    };
  },
} satisfies ActionHandlers;

export default handlers;
