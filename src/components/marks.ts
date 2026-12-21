import { createContext, useEffect, useMemo, useState } from "react";

import {
  MARK_GONE_AT,
  nextLeaving,
  type Leaving,
} from "../animations/mark-exit.timing";
import { reducedMotion } from "../animations/motion";
import type { PublicPlayer, PublicView } from "../engine/types";

/** In the order they are drawn. */
const marks = [
  ["curse", "cursed"],
  ["block", "blocked"],
  ["toll", "tolled"],
  ["pressure", "pressured"],
] as const;

/** The cards whose marks go beside the player's name. */
export const marksOf = (player: PublicPlayer) =>
  marks.filter(([, flag]) => player[flag]).map(([card]) => card);

/** Now, on the document's timeline, as the exits' `start`. */
export const timelineNow = () => Number(document.timeline.currentTime ?? 0);

/**
 * The marks leaving the drawn players, for the scenes' copies of the row: a
 * mark lifted by one scene still leaves in the next one's copy.
 */
export const LeavingContext = createContext<Leaving>({});

/** The leaving marks on a view from `useMarkExits`. */
export const leavingOf = (view: PublicView): Leaving =>
  Object.fromEntries(
    view.players.flatMap((p) => {
      const { leaving } = p as PublicPlayer & { leaving?: Leaving[string] };
      return leaving ? [[p.id, leaving]] : [];
    }),
  );

/** `view` with each player's leaving marks on it; itself when none leave. */
export function withLeaving<V extends PublicView>(
  view: V,
  leaving: Leaving,
): V {
  if (Object.keys(leaving).length === 0) return view;
  return {
    ...view,
    players: view.players.map((p) =>
      leaving[p.id] ? { ...p, leaving: leaving[p.id] } : p,
    ),
  };
}

/**
 * `view` with the marks that leave its players, for `PlayerPanel` to draw
 * their exit. On the TV and the single screen (`stage`) an exit waits for the
 * moment the room sees why; in the admin's list it starts at once. Like
 * `useHeldRoundEnd`, it compares the views while rendering.
 */
export function useMarkExits<V extends PublicView>(view: V, stage: boolean): V {
  const [state, setState] = useState<{ last: V; leaving: Leaving }>({
    last: view,
    leaving: {},
  });
  let { leaving } = state;
  if (state.last !== view) {
    leaving = nextLeaving(
      leaving,
      state.last,
      view,
      timelineNow(),
      stage,
      reducedMotion(),
    );
    setState({ last: view, leaving });
  }

  // During a turn a finished exit goes; at the round's end it stays, drawn gone.
  const starts = Object.values(leaving)
    .flat()
    .flatMap((m) => (m.start === null ? [] : [m.start]));
  const next =
    view.turn && starts.length > 0
      ? Math.min(...starts) + MARK_GONE_AT * 1000
      : null;
  useEffect(() => {
    if (next === null) return;
    const timer = setTimeout(
      () =>
        setState((s) => ({
          ...s,
          leaving: nextLeaving(
            s.leaving,
            s.last,
            s.last,
            timelineNow(),
            stage,
            reducedMotion(),
          ),
        })),
      next - timelineNow() + 1,
    );
    return () => clearTimeout(timer);
  }, [next, leaving, stage]);

  return useMemo(() => withLeaving(view, leaving), [view, leaving]);
}
