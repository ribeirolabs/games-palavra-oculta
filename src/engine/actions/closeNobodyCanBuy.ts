import { endShop } from "../getting/shop";
import type { ActionHandlers } from "../types";

// Owner decision 215: the "nobody can buy" notice waits for Continuar, which
// starts the round. Like the last-place Continuar, it works under the host's
// pause, so the turn clock starts stopped.
const handlers = {
  closeNobodyCanBuy: (state, meta) => {
    const { phase } = state;
    if (
      phase.kind !== "shop" ||
      !phase.nobodyCanBuy ||
      state.cardDetails !== null
    ) {
      return state;
    }
    const started = endShop(state, meta);
    // Nobody can play: the notice stays, as at the shop's end.
    return started.phase.kind === "shop" ? state : started;
  },
} satisfies ActionHandlers;

export default handlers;
