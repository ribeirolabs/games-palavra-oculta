import { useLiveQuery } from "dexie-react-hooks";
import { newLobby } from "../engine/actions/lobby";
import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { db, gameKey } from "./db";

/** The Dexie version returns a promise, which still fits. */
export type Dispatch = (action: ActionInput) => void;

/**
 * Reads, reduces and writes in one read-write transaction. With no record it
 * starts from the empty lobby, which is how `openLobby` creates it. Module-level,
 * so its identity never changes.
 */
async function dispatch(input: ActionInput): Promise<void> {
  // Time and randomness enter the game here, never inside the engine.
  const action = { ...input, now: Date.now(), seed: Math.random() };
  await db.transaction("rw", db.game, async () => {
    const current = await db.game.get(gameKey);
    const next = reduce(current ?? newLobby(), action);
    if (next !== current) await db.game.put(next, gameKey);
  });
}

/** `state` is `undefined` while loading and `null` when there is no record. */
export function useGame(): {
  state: GameState | null | undefined;
  dispatch: Dispatch;
} {
  const state = useLiveQuery(() => db.game.get(gameKey).then((s) => s ?? null));
  return { state, dispatch };
}
