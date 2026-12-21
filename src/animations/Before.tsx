import type { ReactNode } from "react";

import { HandSlots } from "../components/StageFooter/StageFooter";
import { waitingOf } from "../components/StageFooter/wells";
import { StageInfo, StagePlayers } from "../components/StageView/StageView";
import type { PublicView } from "../engine/types";
import { useNow } from "../hooks/useTicker";
import type { Box, StageParts } from "./motion";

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

/** The row, the line and the hand as they were before the action, over the real ones. */
export function Before({
  view,
  parts,
}: {
  view: PublicView;
  parts: StageParts;
}) {
  const now = useNow();
  const player = view.players.find((p) => p.id === view.turn?.player);
  return (
    <div data-part="before" inert>
      {parts.players && (
        // Centred, as on the stage: the row is narrower once the round is over.
        <div
          data-part="before-players"
          className="absolute left-1/2 -translate-x-1/2"
          style={{ top: parts.players.y }}
        >
          <StagePlayers view={view} now={now} />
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
