import type { ActionInput, GameState } from "../engine/types";

/** The Dexie version returns a promise, which still fits. */
export type Dispatch = (action: ActionInput) => void;

/**
 * Placeholder until `storage-game-record`: there is never a game.
 * `state` is `undefined` while loading and `null` when there is no record.
 */
export function useGame(): {
  state: GameState | null | undefined;
  dispatch: Dispatch;
} {
  return { state: null, dispatch: () => {} };
}
