import { config } from "../config";
import { nextStarter } from "../actions/startRound";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { ActionMeta, GameState, PlayerId } from "../types";
import type { GiveCards } from "./index";

// Scope (getting-cards.md, Card shop): before each round from the second on,
// each player in turn order buys one card or skips, with 15 seconds each. A
// player who can't afford the cheapest option is skipped; when nobody can,
// the shopping round is skipped.

/** How long the TV's scene for one broke skip lasts. anim-shop-skip plays it for exactly this long. */
export const BROKE_SCENE_MS = 1500;
/** How long the TV's "nobody can buy" notice lasts. anim-shop-skip plays it for exactly this long. */
export const NOBODY_CAN_BUY_MS = 2500;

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
 * can pay, only the "nobody can buy" notice is added: no `shop` phase, no timer.
 */
export const openShop: GiveCards = (state, meta) => {
  if (state.roundNumber + 1 < config.shopFromRound) return state;
  if (state.players.every((p) => broke(state, p.id))) {
    return {
      ...state,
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
  // The coming round's turn order, from its starting player.
  const ids = state.players.map((p) => p.id);
  const start = Math.max(0, ids.indexOf(nextStarter(state)));
  const order = [...ids.slice(start), ...ids.slice(0, start)];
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
 * From `index` on: a `broke` skip for each player who can't pay, then the
 * first one who can gets the turn, or the round starts. The next clock waits
 * for the broke scenes.
 */
function seatFrom(
  state: GameState,
  index: number,
  meta: ActionMeta,
): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  const events = [...state.events];
  let nextId = state.nextId;
  let i = index;
  for (; i < phase.order.length; i++) {
    const id = phase.order[i];
    if (id === undefined || !broke(state, id)) break;
    events.push({
      id: nextId++,
      kind: "shopSkipped",
      player: id,
      reason: "broke",
    });
  }
  const skipped: GameState = { ...state, events, nextId };
  const now = meta.now + (i - index) * BROKE_SCENE_MS;
  if (i < phase.order.length) {
    return startShopTimer(
      { ...skipped, phase: { ...phase, index: i, option: null } },
      now,
    );
  }
  const cleared: GameState = { ...skipped, countdown: null };
  // Called here, never at load time: reduce → actions → getting → reduce.
  const next = reduce(cleared, { type: "startRound", now, seed: meta.seed });
  // `reduce` starts from empty events; keep this action's skips or purchase.
  if (next === cleared) return cleared;
  return { ...next, events: [...cleared.events, ...next.events] };
}
