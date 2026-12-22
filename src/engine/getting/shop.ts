import { config } from "../config";
import { nextStarter } from "../actions/startRound";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { ActionMeta, GameState, PlayerId } from "../types";
import type { GiveCards } from "./index";

// Scope (getting-cards.md, Card shop): before each round from the second on,
// each player in turn order buys one card or skips, with 15 seconds each. A
// player who can't afford the cheapest option gets a turn with no clock, where
// only Pular moves on (owner decision 215).

/** The lowest shop price, as the host set it in the lobby. */
function cheapest(state: GameState): number {
  return Math.min(...Object.values(state.settings.shopPrices));
}

/** A player missing from `players` isn't broke: nothing changes for them. */
function broke(state: GameState, id: PlayerId): boolean {
  const player = state.players.find((p) => p.id === id);
  return player !== undefined && player.score < cheapest(state);
}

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

/**
 * `roundNumber` is the round just played; `startRound` raises it. When nobody
 * can pay, the "nobody can buy" notice waits for Continuar, with no timer.
 */
export const openShop: GiveCards = (state, meta) => {
  if (state.roundNumber + 1 < config.shopFromRound) return state;
  // The coming round's turn order, from its starting player.
  const ids = state.players.map((p) => p.id);
  const start = Math.max(0, ids.indexOf(nextStarter(state)));
  const order = [...ids.slice(start), ...ids.slice(0, start)];
  if (state.players.every((p) => broke(state, p.id))) {
    return {
      ...state,
      phase: {
        kind: "shop",
        order,
        index: order.length,
        option: null,
        nobodyCanBuy: true,
      },
      countdown: null,
      events: [
        ...state.events,
        {
          id: state.nextId,
          kind: "shopSkipped",
          player: null,
          reason: "nobodyCanBuy",
        },
      ],
      nextId: state.nextId + 1,
    };
  }
  return seatFrom(
    { ...state, phase: { kind: "shop", order, index: 0, option: null } },
    0,
    meta,
  );
};

/** After a skip or a purchase: the next player's turn, or the round starts. */
export function nextShopper(state: GameState, meta: ActionMeta): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  return seatFrom(state, phase.index + 1, meta);
}

/**
 * The player at `index` gets the turn: with the 15 seconds, or with no clock
 * when broke, where only Pular moves on (owner decision 215). Past the end,
 * the round starts.
 */
function seatFrom(
  state: GameState,
  index: number,
  meta: ActionMeta,
): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  const id = phase.order[index];
  if (id === undefined) return endShop(state, meta);
  const seated: GameState = {
    ...state,
    phase: { ...phase, index, option: null },
  };
  return broke(state, id)
    ? { ...seated, countdown: null }
    : startShopTimer(seated, meta.now);
}

/** Clears the shop clock and starts the round at `meta.now`, keeping this action's events. */
export function endShop(state: GameState, meta: ActionMeta): GameState {
  const cleared: GameState = { ...state, countdown: null };
  // Called here, never at load time: reduce → actions → getting → reduce.
  const next = reduce(cleared, {
    type: "startRound",
    now: meta.now,
    seed: meta.seed,
  });
  // `reduce` starts from empty events; keep this action's skip or purchase.
  if (next === cleared) return cleared;
  return { ...next, events: [...cleared.events, ...next.events] };
}
