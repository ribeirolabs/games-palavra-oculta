import { config } from "../config";
import { closeDetails } from "../actions/playerLeaves";
import { nextStarter } from "../actions/startRound";
import { reduce } from "../reduce";
import { holdTurnTimer, startTimer } from "../timer";
import type { ActionMeta, GameState, PlayerId } from "../types";
import type { GiveCards } from "./index";

// Scope (getting-cards.md, Card shop): before each round from the second on,
// each player in turn order buys one card or skips, with 15 seconds each. A
// player who can't afford the cheapest option gets a turn with no clock, where
// only Pular moves on (owner decision 215).
//
// screens.md, Player away: an away player gets no turn. They stay in the
// shop's `order` only while their seat hasn't passed, so they can still shop
// if they come back in time. During the notice, a broke one always stays.

/** The lowest shop price, as the host set it in the lobby. */
function cheapest(state: GameState): number {
  return Math.min(...Object.values(state.settings.shopPrices));
}

/** A player missing from `players` isn't broke: nothing changes for them. */
function broke(state: GameState, id: PlayerId): boolean {
  const player = state.players.find((p) => p.id === id);
  return player !== undefined && player.score < cheapest(state);
}

const isAway = (state: GameState, id: PlayerId): boolean =>
  state.players.find((p) => p.id === id)?.away === true;

/**
 * A payer still to shop went, away or for good, and only broke players are
 * left among `rest`, the seats from the current one on (owner decision 215).
 */
function onlyBrokeLeft(
  before: GameState,
  after: GameState,
  gone: PlayerId,
  rest: PlayerId[],
): boolean {
  if (isAway(before, gone) || broke(before, gone)) return false;
  const present = rest.filter((id) => !isAway(after, id));
  return present.length > 0 && present.every((id) => broke(after, id));
}

/** The first seat still to shop: a buyer waiting for Continuar has shopped. */
const firstLeft = ({ index, bought }: { index: number; bought?: unknown }) =>
  bought ? index + 1 : index;

/**
 * Owner decision 227: after a skip or a purchase's Continuar, the 15 seconds start when
 * the TV's scene ends, `waitMs` after `now`; `timeLeft` shows 15 until then.
 * No `onExpire`: at zero the shop waits for the host.
 */
function startShopTimer(
  state: GameState,
  now: number,
  waitMs: number,
): GameState {
  if (state.phase.kind !== "shop") return state;
  const { order, index } = state.phase;
  const started = startTimer(
    state,
    "countdown",
    {
      kind: "shop",
      owner: order[index] ?? null,
      durationMs: config.shopSeconds * 1000,
    },
    now,
  );
  const timer = started.countdown;
  if (!timer || timer.endsAt === null || waitMs === 0) return started;
  return {
    ...started,
    countdown: {
      ...timer,
      endsAt: timer.endsAt + waitMs,
      heldUntil: now + waitMs,
    },
  };
}

/** The "nobody can buy" notice: nobody has a turn and no clock runs. */
function showNotice(state: GameState, order: PlayerId[]): GameState {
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
  if (state.players.every((p) => p.away || broke(state, p.id))) {
    return showNotice(state, order);
  }
  return seatFrom(
    { ...state, phase: { kind: "shop", order, index: 0, option: null } },
    0,
    meta,
  );
};

/**
 * After a skip or a purchase's Continuar: the next player's turn, its clock waiting
 * `waitMs` for the TV's scene, or the round starts, its first turn clock
 * waiting `closeMs` for the scene and the shop's close (owner decision 228).
 */
export function nextShopper(
  state: GameState,
  meta: ActionMeta,
  waitMs = 0,
  closeMs = 0,
): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  return seatFrom(state, phase.index + 1, meta, waitMs, closeMs);
}

/**
 * The player at `index` gets the turn: with the 15 seconds, or with no clock
 * when broke, where only Pular moves on (owner decision 215). Away players
 * from there on are passed and leave the order. Past the end, the round starts.
 */
function seatFrom(
  state: GameState,
  index: number,
  meta: ActionMeta,
  waitMs = 0,
  closeMs = 0,
): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  const rest = phase.order.slice(index);
  const passed = rest.findIndex((id) => !isAway(state, id));
  const id = rest[passed];
  if (id === undefined) return endShop(state, meta, closeMs);
  const order = [...phase.order.slice(0, index), ...rest.slice(passed)];
  const seated: GameState = {
    ...state,
    phase: { kind: "shop", order, index, option: null },
  };
  return broke(state, id)
    ? { ...seated, countdown: null }
    : startShopTimer(seated, meta.now, waitMs);
}

/**
 * Clears the shop clock and starts the round at `meta.now`, keeping this
 * action's events. The first turn clock waits `closeMs` for the TV's scene.
 */
export function endShop(
  state: GameState,
  meta: ActionMeta,
  closeMs = 0,
): GameState {
  const cleared: GameState = { ...state, countdown: null };
  // Called here, never at load time: reduce → actions → getting → reduce.
  const next = reduce(cleared, {
    type: "startRound",
    now: meta.now,
    seed: meta.seed,
  });
  // `reduce` starts from empty events; keep this action's skip or purchase.
  if (next === cleared) return cleared;
  return {
    ...holdTurnTimer(next, closeMs, meta.now),
    events: [...cleared.events, ...next.events],
  };
}

/**
 * `player` left during the shop; `removed` is the game without them. When a
 * payer still to shop leaves only broke players from the current place on,
 * the "nobody can buy" notice comes up (owner decision 215).
 */
export function leaveShop(
  before: GameState,
  removed: GameState,
  player: PlayerId,
  meta: ActionMeta,
): GameState {
  const { phase } = before;
  if (phase.kind !== "shop") return removed;
  const at = phase.order.indexOf(player);
  const order = phase.order.filter((id) => id !== player);
  if (
    at >= firstLeft(phase) &&
    onlyBrokeLeft(before, removed, player, order.slice(firstLeft(phase)))
  ) {
    return showNotice(removed, order);
  }
  if (at === phase.index) {
    // screens.md: on their shop turn, they skip and pay nothing. No
    // `shopSkipped`: the screens could no longer find the player.
    return nextShopper(
      { ...removed, phase: { ...phase, order, index: at - 1 } },
      meta,
    );
  }
  const index = at !== -1 && at < phase.index ? phase.index - 1 : phase.index;
  return { ...removed, phase: { ...phase, order, index } };
}

/**
 * The host marks `player` away, or back when `away` is false, during the shop
 * (screens.md, Player away). `state` still has the flag as it was.
 */
export function awayInShop(
  state: GameState,
  player: PlayerId,
  away: boolean,
  meta: ActionMeta,
): GameState {
  const { phase } = state;
  if (phase.kind !== "shop") return state;
  const { order, index } = phase;
  const at = order.indexOf(player);
  const marked = closeDetails(
    {
      ...state,
      players: state.players.map((p) => {
        if (p.id !== player) return p;
        if (away) return { ...p, away };
        const present = { ...p };
        delete present.away;
        return present;
      }),
    },
    meta.now,
  );
  if (away) {
    // The notice hides whose seat has passed, but not from a payer: they would
    // still be shopping. A broke player keeps the seat for a reopened shop.
    if (phase.nobodyCanBuy && broke(state, player)) return marked;
    // On their turn or after it, the seat has passed: as when they leave.
    if (at <= index) return leaveShop(state, marked, player, meta);
    return onlyBrokeLeft(state, marked, player, order.slice(firstLeft(phase)))
      ? showNotice(marked, order)
      : marked;
  }
  if (!phase.nobodyCanBuy || at === -1 || broke(marked, player)) return marked;
  // Owner decision 238: the shop reopens on their turn. That passes the seats
  // before theirs, so whoever is still away there leaves the order.
  const before = order.slice(0, at).filter((id) => !isAway(marked, id));
  return seatFrom(
    { ...marked, phase: { ...phase, order: [...before, ...order.slice(at)] } },
    before.length,
    meta,
  );
}
