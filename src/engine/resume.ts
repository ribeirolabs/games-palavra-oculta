import { setPauseReason } from "./timer";
import type { ActionMeta, GameState } from "./types";

/**
 * cards.md, Hand rules: the game waits while a full-hand choice waits. Turns
 * the `incomingCard` pause on when the first card starts waiting and off when
 * the last one goes, and drops held-back prize draws of players who left.
 */
export function settleIncoming(
  before: GameState,
  after: GameState,
  meta: ActionMeta,
): GameState {
  const had = before.pendingCards.length > 0;
  const has = after.pendingCards.length > 0;
  const ids = after.players.map((p) => p.id);
  const kept = (after.heldBack ?? []).filter(
    (h) => h.kind !== "prizeDraw" || ids.includes(h.player),
  );
  const state =
    kept.length === (after.heldBack ?? []).length
      ? after
      : { ...after, heldBack: kept };
  return had === has
    ? state
    : setPauseReason(state, "incomingCard", has, meta.now);
}
