import { useLayoutEffect, useRef, useState } from "react";

import { waitingOf } from "../components/StageFooter/wells";
import { WordBoard } from "../components/WordBoard/WordBoard";
import type { AnimationProps } from ".";
import {
  BADGE_AFTER,
  BADGE_POP,
  BUMP,
  doubleEndedSeconds,
  FLY,
  LIFT,
  SCORE_POP,
  SECOND,
} from "./anim-double.timing";
import { HAND_SLIDE } from "./anim-card-play.timing";
import { Before } from "./Before";
import {
  dropDouble,
  ease,
  flyDouble,
  moveHand,
  panelScore,
  partsRoot,
  placesChange,
  reducedMotion,
  stageParts,
  timeline,
  toLayer,
  track,
  type HandChange,
  type StageParts,
} from "./motion";

const { out, back } = ease;

/**
 * A Double outside a letter: played, it lifts out of its well; ended, it flies
 * to the score after a right guess, or drops when the turn ends. One that ends
 * with a letter plays inside anim-letter.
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

    if (event.kind === "doublePlayed") {
      const main = partsRoot(el);
      const pile = main?.querySelector('[data-part="waiting-double"]');
      const player = before.players.find((p) => p.id === event.player);
      const second = !!player?.waitingDouble;
      const hand: HandChange | undefined = player && {
        index: player.hand.findIndex((c) => !c.faceDown && c.card === "double"),
        change: "out",
        held: player.hand.length - 1,
        waiting: waitingOf(player),
      };
      // Behind the first one, it leaves its place: from a hand of four or
      // five, the others close the gap and grow meanwhile. The first one stays
      // in the place it was held in, so no place changes.
      if (second && main && hand && placesChange(hand))
        moveHand(play, main, el, hand, 0, HAND_SLIDE);
      if (second)
        play(
          pile?.firstElementChild,
          [{ translate: "-16px 14px" }, { translate: "0 0" }],
          0,
          SECOND,
          out,
        );
      else
        play(
          pile,
          [{ translate: "0 28px" }, { translate: "0 0" }],
          0,
          LIFT,
          out,
        );
      // The second's "×4" is already there, in place of "×2": it pops at once.
      const popAt = second ? 0 : LIFT + BADGE_AFTER;
      play(
        pile?.querySelector('[data-part="double-badge"]'),
        [
          { scale: 0.6, opacity: second ? 1 : 0 },
          { scale: 1, opacity: 1 },
        ],
        popAt,
        BADGE_POP,
        back,
      );
      after(second ? SECOND : popAt + BADGE_POP, onDone);
    } else if (event.kind === "doubleEnded") {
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
