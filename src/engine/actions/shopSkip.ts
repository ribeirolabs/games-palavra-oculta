import { config } from "../config";
import { nextShopper } from "../getting/shop";
import type { Action, ActionHandlers, GameEvent, GameState } from "../types";

/**
 * Owner decisions 227 and 228: the next buyer's clock, or the round's first
 * turn clock, waits for the button's scene (and the shop's close).
 */
function moveOn(state: GameState, event: GameEvent, action: Action): GameState {
  const wait = config.shopWaitSeconds;
  return nextShopper(
    { ...state, events: [...state.events, event], nextId: state.nextId + 1 },
    action,
    Math.round(wait.skipped * 1000),
    Math.round((wait.lastSkipped + wait.close) * 1000),
  );
}

const handlers = {
  // Scope (getting-cards.md, Card shop): skipping costs nothing, even after
  // choosing an option with a full hand.
  shopSkip: (state, action) => {
    const { phase } = state;
    if (phase.kind !== "shop" || phase.bought) return state;
    const player = phase.order[phase.index];
    if (player === undefined) return state;
    return moveOn(
      state,
      { id: state.nextId, kind: "shopSkipped", player },
      action,
    );
  },
  // Scope (getting-cards.md, Card shop): after a purchase the shop waits for
  // Continuar. Like the notice's, it works under the host's pause, so the next
  // clock starts stopped.
  shopContinue: (state, action) => {
    const { phase } = state;
    if (phase.kind !== "shop" || !phase.bought || state.cardDetails !== null)
      return state;
    const player = phase.order[phase.index];
    if (player === undefined) return state;
    const next = moveOn(
      state,
      { id: state.nextId, kind: "shopContinued", player, option: phase.bought },
      action,
    );
    // Nobody can play: the shop stays, as at the notice.
    return next.phase.kind === "shop" && next.phase.bought ? state : next;
  },
} satisfies ActionHandlers;

export default handlers;
