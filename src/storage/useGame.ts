import { useLiveQuery } from "dexie-react-hooks";
import { newLobby } from "../engine/actions/lobby";
import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { db, gameKey } from "./db";
import { followUp, newGame, noHistory, undo } from "./history";

/** The Dexie version returns a promise, which still fits. */
export type Dispatch = (action: ActionInput) => void;

/**
 * Reads, reduces and writes in one read-write transaction, saving the state
 * before each action for undo. With no record it starts from the empty lobby,
 * which is how `openLobby` creates it. Module-level, so its identity never
 * changes.
 */
async function dispatch(input: ActionInput): Promise<void> {
  // Time and randomness enter the game here, never inside the engine.
  if (input.type === "undo") return undo(Date.now());
  const action = { ...input, now: Date.now(), seed: Math.random() };
  await db.transaction("rw", [db.game, db.history], async () => {
    const current = await db.game.get(gameKey);
    const base = current ?? newLobby();
    const next = reduce(base, action);
    // Only openLobby creates the record; a refused action with none writes nothing.
    if (next === base && (current || action.type !== "openLobby")) return;
    if (newGame.has(action.type)) await db.history.clear();
    else if (
      current &&
      !noHistory.has(action.type) &&
      // Merges with the card play that opened it.
      !followUp.has(action.type)
    )
      await db.history.add({ state: current, at: action.now });
    // Not an action for undo, so `lastAction` still names what undo would undo.
    await db.game.put(
      noHistory.has(action.type)
        ? { ...next, lastAction: base.lastAction }
        : next,
      gameKey,
    );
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
