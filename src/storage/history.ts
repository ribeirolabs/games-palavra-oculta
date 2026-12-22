import { tickSeconds } from "../engine/config";
import { setPauseReason, timeLeft } from "../engine/timer";
import type { ActionInput, GameState, PauseReason } from "../engine/types";
import { db, gameKey, type HistoryEntry } from "./db";

/** Not actions for undo: they add no history entry. */
export const noHistory: ReadonlySet<ActionInput["type"]> = new Set([
  "setPause",
  "openCardDetails",
  "closeCardDetails",
  // Undoing only a timeout would restore a 0 s timer that expires again.
  "timerExpired",
  // The mode is the host's setup, not a game step; restore keeps it.
  "setScreenMode",
  // So is how long the clock ticks.
  "setTickSeconds",
]);

/**
 * The choices that finish a card play, and the shop's purchase after its
 * choice: they add no entry, so undo goes back to before the card or the
 * choice in one press. Unlike `noHistory`, `lastAction` still names
 * them (X-Ray's animation reads `choosePosition`).
 */
export const followUp: ReadonlySet<ActionInput["type"]> = new Set([
  "chooseTarget",
  "choosePosition",
  "chooseLetter",
  "chooseSteal",
  "chooseRedirectTarget",
  "shopBuy",
]);

/** Start a new game: they empty the history and add no entry. */
export const newGame: ReadonlySet<ActionInput["type"]> = new Set([
  "createGame",
  "playAgain",
]);

/** The host's own pauses, kept from the current state on undo. */
const hostReasons: readonly PauseReason[] = ["manual", "menu", "peek"];

/**
 * The saved state, with no events, its countdowns at the time they had left
 * and the host's current pauses, screen mode and ticking. Card details close.
 */
export function restore(
  entry: HistoryEntry,
  current: GameState,
  now: number,
): GameState {
  const saved = entry.state;
  const hold = (timer: GameState["turnTimer"]) =>
    timer && { ...timer, endsAt: null, remainingMs: timeLeft(timer, entry.at) };
  const held: GameState = {
    ...saved,
    settings: {
      ...saved.settings,
      screenMode: current.settings.screenMode,
      tickSeconds: tickSeconds(current.settings),
    },
    events: [],
    cardDetails: null,
    turnTimer: hold(saved.turnTimer),
    countdown: hold(saved.countdown),
    pauseReasons: [
      ...saved.pauseReasons.filter(
        (r) => r !== "cardDetails" && !hostReasons.includes(r),
      ),
      ...current.pauseReasons.filter((r) => hostReasons.includes(r)),
      "cardDetails",
    ],
  };
  // Resumes every timer no remaining reason stops, from the time it had left.
  return setPauseReason(held, "cardDetails", false, now);
}

/** Restores the last entry and drops it, in one transaction. Nothing left: no change. */
export async function undo(now: number): Promise<void> {
  await db.transaction("rw", [db.game, db.history], async () => {
    const entry = await db.history.toCollection().last();
    const current = await db.game.get(gameKey);
    if (!entry || !current) return;
    await db.game.put(restore(entry, current, now), gameKey);
    await db.history.delete(entry.id!);
  });
}
