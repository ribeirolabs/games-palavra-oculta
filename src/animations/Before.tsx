import { useContext, useState, type ReactNode } from "react";

import { HandSlots } from "../components/StageFooter/StageFooter";
import { waitingOf } from "../components/StageFooter/wells";
import { LeavingContext, timelineNow, withLeaving } from "../components/marks";
import { StageInfo, StagePlayers } from "../components/StageView/StageView";
import type { PublicTimer, PublicView } from "../engine/types";
import { useNow } from "../hooks/useTicker";
import { nextLeaving } from "./mark-exit.timing";
import { reducedMotion, type Box, type StageParts } from "./motion";

/** Places `children`, drawn at `w` px wide, over `box`. */
export function Over({
  box,
  w,
  children,
}: {
  box: Box;
  w: number;
  children: ReactNode;
}) {
  return (
    <div className="absolute" style={{ left: box.x, top: box.y }}>
      <div style={{ zoom: box.w / w }}>{children}</div>
    </div>
  );
}

/**
 * The row, the line and the hand as they were before the action, over the real
 * ones. Given the view `after` it, the marks the action lifts leave the old row
 * as they leave the real one: a Curse lifted by the letter that ends the round
 * plays its exit here, and stays gone.
 */
export function Before({
  view: before,
  after,
  parts,
  turnTimer,
}: {
  view: PublicView;
  after?: PublicView;
  parts: StageParts;
  /** The turn's countdown, once it may tell what the action gave it. */
  turnTimer?: PublicTimer | null;
}) {
  // The marks still leaving from an earlier scene, as the real row draws them.
  const pending = useContext(LeavingContext);
  const [view] = useState(() =>
    after
      ? withLeaving(
          before,
          nextLeaving(
            pending,
            before,
            after,
            timelineNow(),
            true,
            reducedMotion(),
          ),
        )
      : before,
  );
  const now = useNow();
  const player = view.players.find((p) => p.id === view.turn?.player);
  return (
    <div data-part="before" inert>
      {parts.players && (
        // Centred, as on the stage.
        <div
          data-part="before-players"
          className="absolute left-1/2 -translate-x-1/2"
          style={{ top: parts.players.y }}
        >
          <StagePlayers
            view={turnTimer === undefined ? view : { ...view, turnTimer }}
            now={now}
          />
        </div>
      )}
      {parts.info && (
        <div
          data-part="before-info"
          className="absolute"
          style={{
            left: parts.info.x,
            top: parts.info.y,
            width: parts.info.w,
          }}
        >
          <StageInfo view={view} />
        </div>
      )}
      {parts.hand && (
        // Three 189 px wells and two 12 px gaps, as in the footer.
        <Over box={parts.hand} w={591}>
          <div className="isolate flex gap-3">
            <HandSlots hand={player?.hand ?? []} waiting={waitingOf(player)} />
          </div>
        </Over>
      )}
    </div>
  );
}
