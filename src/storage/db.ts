import Dexie, { type Table } from "dexie";
import type { GameState } from "../engine/types";

/** The game just before an action, and that action's `now`. */
export interface HistoryEntry {
  id?: number;
  state: GameState;
  at: number;
}

// Named for the game: every ribeirolabs.github.io site shares one origin.
export const db = new Dexie("palavra-oculta") as Dexie & {
  game: Table<GameState, string>;
  history: Table<HistoryEntry, number>;
};

// Outbound keys, so the record is the bare GameState.
db.version(2).stores({ game: "", history: "++id" });

/** The key of the one game record. */
export const gameKey = "current";
