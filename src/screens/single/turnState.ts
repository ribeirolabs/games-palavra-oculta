import { heldByHost } from "../../engine/reduce";
import { timeLeft } from "../../engine/timer";
import type { HostView } from "../../engine/types";
import type { Dispatch } from "../../storage/useGame";

/** What the host can do in the current turn. */
export function turnState(view: HostView, now: number) {
  // Derived from the view to match what the engine accepts, never a rule of its own.
  const locked = view.pauseReasons.some((r) => heldByHost.includes(r));
  const paused = view.pauseReasons.includes("manual");
  const atZero = !view.turnTimer || timeLeft(view.turnTimer, now) === 0;
  const max = view.settings.maxWrongLetters;
  const player = view.players.find((p) => p.id === view.turn?.player);
  const limited = max !== null && (player?.wrongLetters ?? 0) >= max;
  const canPass = !locked && (atZero || limited);
  const canCall = !locked && !limited;
  return { locked, paused, atZero, limited, canPass, canCall };
}

export function togglePause(view: HostView, dispatch: Dispatch) {
  const paused = view.pauseReasons.includes("manual");
  dispatch({ type: "setPause", reason: "manual", paused: !paused });
  // A focused button now takes Enter and Space: leave them to the shortcuts.
  if (document.activeElement instanceof HTMLButtonElement)
    document.activeElement.blur();
}
