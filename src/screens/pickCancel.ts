import { msLeft } from "../components/CountdownRing/variants";
import { isPaused } from "../engine/timer";
import type { PublicTimer, PublicView } from "../engine/types";
import { stealChoice } from "./steal";

/**
 * Cancelar on a played card's open pick, for all three screens. It undoes the
 * play, card and time back (decision 110): only that play, never something
 * else done while picking, such as a player who leaves. That closes the window
 * for good, while a stopped or held clock only stops it.
 */
export function pickCancel(
  view: PublicView,
  now: number,
): {
  /** What to draw. At zero it is closed; `null` for a pick with no limit. */
  window: PublicTimer | null;
  /** Without a window, the caller still checks its own pauses. */
  usable: boolean;
} {
  const { phase, lastActionType, cancelWindow } = view;
  const undoesPlay =
    phase.kind === "choosingSteal"
      ? stealChoice(view)?.canCancel === true
      : lastActionType === "playCard";
  if (!cancelWindow) return { window: null, usable: undoesPlay };
  if (!undoesPlay)
    return {
      window: { ...cancelWindow, endsAt: null, remainingMs: 0 },
      usable: false,
    };
  return {
    window: cancelWindow,
    usable: !isPaused(cancelWindow, now) && msLeft(cancelWindow, now) > 0,
  };
}
