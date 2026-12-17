import type { ActionMeta, GameState, PlayerId } from "./types";

export type OfferAfterMiss = (
  state: GameState,
  player: PlayerId,
  meta: ActionMeta,
) => GameState | null;

/**
 * Called by letters and guesses after a miss is counted and before the turn
 * passes. Returns the state in the `afterMiss` phase when the player can use
 * an after-miss card, or `null`, and then the caller passes the turn:
 * `offerAfterMiss(next, player, action) ?? passTheTurn(...)`.
 * Placeholder: engine-after-miss-window replaces the body and keeps the type.
 */
export const offerAfterMiss: OfferAfterMiss = () => null;
