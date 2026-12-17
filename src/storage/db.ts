import Dexie, { type Table } from "dexie";
import type { GameState } from "../engine/types";

// Named for the game: every ribeirolabs.github.io site shares one origin.
export const db = new Dexie("palavra-oculta") as Dexie & {
  game: Table<GameState, string>;
};

// Outbound keys, so the record is the bare GameState.
db.version(1).stores({ game: "" });

/** The key of the one game record. */
export const gameKey = "current";
