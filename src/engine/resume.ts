import { cardSceneMs } from "./cardScene";
import { config } from "./config";
import { continueNextRound } from "./actions/nextRound";
import { lastPlaceHold } from "./getting/last-place";
import { drawPrize } from "./getting/prize";
import { holdTurnTimer, setPauseReason } from "./timer";
import type {
  Action,
  ActionMeta,
  GameState,
  HeldBack,
  PlayerId,
} from "./types";

/**
 * Runs what a full-hand choice or the last-place cards held back, in order: a
 * prize draw (getting-cards.md, both cards), then the shop or the round start.
 * Stops as soon as a card waits again.
 */
export function resumeHeldBack(state: GameState, meta: ActionMeta): GameState {
  if (state.phase.kind === "podium" || state.phase.kind === "lobby")
    return state;
  let next = state;
  for (const step of state.heldBack ?? []) {
    if (next.pendingCards.length > 0 || step.kind === "lastPlaceCards") break;
    if (step.kind === "prizeDraw") {
      next = drawPrize(
        { ...next, heldBack: next.heldBack?.filter((h) => h !== step) },
        step.player,
        meta,
      );
    } else {
      // Removes its own entry, or keeps it when nobody can play.
      next = continueNextRound(next, meta);
    }
  }
  return next;
}

/** A card waits: for a full-hand choice, or shown until the host continues. */
const isWaiting = (state: GameState) =>
  state.pendingCards.length > 0 || lastPlaceHold(state) !== null;

/** Drops the prize draws and the last-place cards of players who left. */
function withoutLeavers(state: GameState): GameState {
  const here = (id: PlayerId) => state.players.some((p) => p.id === id);
  const held = state.heldBack ?? [];
  const kept = held.flatMap((h): HeldBack[] => {
    if (h.kind === "prizeDraw") return here(h.player) ? [h] : [];
    if (h.kind !== "lastPlaceCards" || h.players.every(here)) return [h];
    const players = h.players.filter(here);
    return players.length > 0 ? [{ ...h, players }] : [];
  });
  return kept.length === held.length && kept.every((h) => held.includes(h))
    ? state
    : { ...state, heldBack: kept };
}

/**
 * cards.md, Hand rules: the game waits while a full-hand choice waits, or the
 * last-place cards are shown. Carries on with what was held back once neither
 * does, and turns the `incomingCard` pause on and off with the choices. The turn
 * timer or shop clock that goes on, or starts, still waits for the choice's scene, and
 * the turn timer for a played card's.
 */
export function settleIncoming(
  before: GameState,
  after: GameState,
  action: Action,
): GameState {
  let state = withoutLeavers(after);
  if (isWaiting(before) && !isWaiting(state)) {
    state = resumeHeldBack(state, action);
  }
  const has = state.pendingCards.length > 0;
  // A timer the resumed step started paused resumes at the same `now`.
  if (before.pendingCards.length > 0 !== has)
    state = setPauseReason(state, "incomingCard", has, action.now);
  const ms = choiceSceneMs(state);
  const held = holdTurnTimer(
    state,
    ms + cardSceneMs(state.events, action),
    action.now,
  );
  return holdShopClock(held, ms, action.now);
}

/** Owner decision 219: a running shop clock also waits for the choice's scene. */
function holdShopClock(state: GameState, ms: number, now: number): GameState {
  const timer = state.countdown;
  if (!timer || timer.kind !== "shop" || timer.endsAt === null || ms === 0)
    return state;
  return {
    ...state,
    countdown: { ...timer, endsAt: timer.endsAt + ms, heldUntil: now + ms },
  };
}

/** How long the choice just made plays; 0 without one. */
function choiceSceneMs(state: GameState): number {
  const made = state.events.find((e) => e.kind === "incomingCardResolved");
  if (!made) return 0;
  const { keep, refuse } = config.choiceWaitSeconds;
  return Math.round((made.discard === "new" ? refuse : keep) * 1000);
}
