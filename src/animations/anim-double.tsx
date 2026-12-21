import { useLayoutEffect, useRef, useState } from "react";

import { WordBoard } from "../components/WordBoard/WordBoard";
import type { AnimationProps } from ".";
import { BUMP, doubleEndedSeconds, FLY, SCORE_POP } from "./anim-double.timing";
import { Before } from "./Before";
import {
  dropDouble,
  ease,
  flyDouble,
  panelScore,
  partsRoot,
  reducedMotion,
  stageParts,
  timeline,
  toLayer,
  track,
  type StageParts,
} from "./motion";

const { out } = ease;

/**
 * A Double that ends outside a letter: it flies to the score after a right
 * guess, or drops when the turn ends. One that ends with a letter plays inside
 * anim-letter.
 */
export default function DoubleAnimation({
  event: liveEvent,
  before: liveBefore,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount: what the scene draws doesn't follow later views.
  const [{ event, before }] = useState(() => ({
    event: liveEvent,
    before: liveBefore,
  }));
  const [parts, setParts] = useState<StageParts | null>(null);
  const ended = event.kind === "doubleEnded";

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const main = partsRoot(root.current);
    if (reducedMotion() || !main || !before) onDone();
    else if (root.current) setParts(stageParts(main, root.current));
  }, [before, onDone]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !parts || !before) return;
    const { play, after, stop } = timeline();

    if (event.kind === "doubleEnded") {
      // Until the scene unmounts, so nothing shows between it and the next one
      for (const part of [
        parts.row,
        parts.infoLine,
        parts.board,
        ...parts.early,
      ])
        play(part, [{ visibility: "hidden" }, { visibility: "hidden" }], 0, 0);

      const pile = el.querySelector<HTMLElement>(
        '[data-part="waiting-double"]',
      );
      const score = panelScore(
        el,
        before.players.findIndex((p) => p.id === event.player),
      );
      if (event.scored && score) {
        const landAt = SCORE_POP + FLY;
        flyDouble(play, pile, toLayer(score, el), el, landAt);
        // Only a bump: the round end counts the points. A track, so the
        // score keeps its size until the card lands.
        track(play, score, { scale: 1 }, [
          [landAt, 0, { scale: 1.35 }],
          [landAt, BUMP, { scale: 1 }, out],
        ]);
      } else dropDouble(play, pile, 0);
      after(doubleEndedSeconds(event.scored), onDone);
    }
    return stop;
  }, [parts, event, before, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {ended && before && parts && (
        <>
          {parts.boardBox && (
            <div
              data-part="board"
              className="absolute"
              style={{ left: parts.boardBox.x, top: parts.boardBox.y }}
            >
              <WordBoard
                look="stage"
                tiles={before.tiles}
                prizePosition={before.prizePosition}
                maxWidth={parts.boardBox.w}
              />
            </div>
          )}
          <Before view={before} parts={parts} />
        </>
      )}
    </div>
  );
}
