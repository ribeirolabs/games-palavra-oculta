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
    // Owner decisions 227 and 228: the next buyer's clock, or the round's
    // first turn clock, waits for the skip's scene (and the shop's close).
    const wait = config.shopWaitSeconds;
    return nextShopper(
      skipped,
      action,
      Math.round(wait.skipped * 1000),
      Math.round((wait.lastSkipped + wait.close) * 1000),
    );
  },
} satisfies ActionHandlers;

export default handlers;
