import { continueNextRound } from "./actions/nextRound";
import { drawPrize } from "./getting/prize";
import { setPauseReason } from "./timer";
import type { ActionMeta, GameState } from "./types";

/**
 * Runs what a full-hand choice held back, in order: a prize draw
 * (getting-cards.md, both cards), then the shop or the round start. Stops as
 * soon as a card waits again.
 */
export function resumeHeldBack(state: GameState, meta: ActionMeta): GameState {
  if (state.phase.kind === "podium" || state.phase.kind === "lobby")
    return state;
  let next = state;
  for (const step of state.heldBack ?? []) {
    if (next.pendingCards.length > 0) break;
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

/**
 * cards.md, Hand rules: the game waits while a full-hand choice waits. Turns
 * the `incomingCard` pause on when the first card starts waiting and off when
 * the last one goes, carrying on with what was held back, and drops held-back
 * prize draws of players who left.
 */
export function settleIncoming(
  before: GameState,
  after: GameState,
  meta: ActionMeta,
): GameState {
  const had = before.pendingCards.length > 0;
  const ids = after.players.map((p) => p.id);
  const kept = (after.heldBack ?? []).filter(
    (h) => h.kind !== "prizeDraw" || ids.includes(h.player),
  );
  let state =
    kept.length === (after.heldBack ?? []).length
      ? after
      : { ...after, heldBack: kept };
  if (had && state.pendingCards.length === 0) {
    state = resumeHeldBack(state, meta);
  }
  const has = state.pendingCards.length > 0;
  // A timer the resumed step started paused resumes at the same `now`.
  return had === has
    ? state
    : setPauseReason(state, "incomingCard", has, meta.now);
}
