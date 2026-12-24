import { useEffect } from "react";

import type { HostView } from "../../engine/types";
import { useShortcuts } from "../../hooks/useShortcuts";
import type { Dispatch } from "../../storage/useGame";
import { isCovered } from "../single/covered";

/**
 * The combos the admin screen binds, for the chips too. Space only in the
 * turn and only while nothing covers it: the engine doesn't refuse `setPause`
 * under the menu or a peek, so this is the guard. Card details and a waiting
 * card already pause every timer.
 */
export function adminKeys(view: HostView, typing = false): readonly string[] {
  return view.phase.kind === "turn" &&
    view.turn &&
    !isCovered(view) &&
    // Decision 153: no pause from a typed guess, but Space resumes one.
    (!typing || view.pauseReasons.includes("manual"))
    ? ["Space"]
    : [];
}

/** Space pauses and resumes the turn. A moment's own keys win (no `capture`). */
export function useAdminShortcuts(
  view: HostView,
  dispatch: Dispatch,
  typing: boolean,
): void {
  useShortcuts(
    adminKeys(view, typing).includes("Space")
      ? {
          Space: () =>
            dispatch({
              type: "setPause",
              reason: "manual",
              paused: !view.pauseReasons.includes("manual"),
            }),
        }
      : {},
  );

  // For every admin moment: a mouse click leaves the button focused in Chrome,
  // and a focused button takes Space (see `pressesControl`), so clicking Errou
  // and pressing Space would judge again. Keyboard presses have `detail` 0, so
  // a host who tabs to a button keeps its native Space and Enter.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const b =
        event.target instanceof Element ? event.target.closest("button") : null;
      if (event.detail > 0 && b && b === document.activeElement) b.blur();
    };
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);
}
