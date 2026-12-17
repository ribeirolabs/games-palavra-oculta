import { config } from "../config";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { ActionMeta, GameState } from "../types";
import type { GiveCards } from "./index";

// Scope (getting-cards.md, Card shop): before each round from the second on,
// each player in turn order buys one card or skips, with 15 seconds each.

function startShopTimer(state: GameState, now: number): GameState {
  if (state.phase.kind !== "shop") return state;
  const { order, index } = state.phase;
  return startTimer(
    state,
    "countdown",
    {
      kind: "shop",
      owner: order[index] ?? null,
      durationMs: config.shopSeconds * 1000,
      onExpire: { type: "shopSkip" },
    },
    now,
  );
}

/** `roundNumber` is the round just played; `startRound` raises it. */
export const openShop: GiveCards = (state, meta) => {
  if (state.roundNumber + 1 < config.shopFromRound) return state;
  return startShopTimer(
    {
      ...state,
      phase: {
        kind: "shop",
        order: state.players.map((p) => p.id),
        index: 0,
        option: null,
      },
    },
    meta.now,
  );
};

/** After a skip or a purchase: the next player's turn, or the round starts. */
export function nextShopper(state: GameState, meta: ActionMeta): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  if (phase.index + 1 < phase.order.length) {
    return startShopTimer(
      { ...state, phase: { ...phase, index: phase.index + 1, option: null } },
      meta.now,
    );
  }
  const cleared: GameState = { ...state, countdown: null };
  // Called here, never at load time: reduce → actions → getting → reduce.
  const { now, seed } = meta;
  const next = reduce(cleared, { type: "startRound", now, seed });
  // `reduce` starts from empty events; keep this action's skip or purchase.
  if (next === cleared) return cleared;
  return { ...next, events: [...cleared.events, ...next.events] };
}
