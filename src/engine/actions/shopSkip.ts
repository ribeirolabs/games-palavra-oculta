import { config } from "../config";
import { nextShopper } from "../getting/shop";
import type { ActionHandlers } from "../types";

// Scope (getting-cards.md, Card shop): skipping costs nothing, even after
// choosing an option with a full hand.
const handlers = {
  shopSkip: (state, action) => {
    const { phase } = state;
    if (phase.kind !== "shop") return state;
    const player = phase.order[phase.index];
    if (player === undefined) return state;
    const skipped = {
      ...state,
      events: [
        ...state.events,
        { id: state.nextId, kind: "shopSkipped" as const, player },
      ],
      nextId: state.nextId + 1,
    };
    // Owner decision 222: the next buyer's clock waits for the skip's scene.
    const waitMs = Math.round(config.shopWaitSeconds.skipped * 1000);
    return nextShopper(skipped, action, waitMs);
  },
} satisfies ActionHandlers;

export default handlers;
