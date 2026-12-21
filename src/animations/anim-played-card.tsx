import { useLayoutEffect, useRef, useState } from "react";

import { waitingOf } from "../components/StageFooter/wells";
import type { ValueIcon } from "../components/ValueIcons/icons";
import type { AnimationProps } from ".";
import { HAND_SLIDE } from "./anim-card-play.timing";
import {
  BADGE_AT,
  BADGE_POP,
  BUMP_AT,
  BUMP_DOWN,
  BUMP_UP,
  COVER,
  FLIGHT,
  GILD,
  GILD_AT,
  LAG,
  LANDS_AT,
  LIFT,
  PLAYED,
  SECOND,
} from "./anim-played-card.timing";
import { Before } from "./Before";
import { FlyingIcon } from "./FlyingIcon";
import {
  ease,
  leftFrom,
  moveHand,
  partsRoot,
  reducedMotion,
  stageParts,
  timeline,
  toLayer,
  track,
  type Box,
  type HandChange,
} from "./motion";

const { out, io, back } = ease;

/** A played card waits this far out of its well. */
const LIFTED = 28;

/** The art of a card at this box. */
const artOf = ({ x, y, w }: Box): Box => {
  const k = w / 186;
  return { x: x + 55 * k, y: y + 51 * k, w: 76 * k, h: 76 * k };
};
const centre = ({ x, y, w, h }: Box) => ({ x: x + w / 2, y: y + h / 2 });

/**
 * A played Dobro or Tudo ou nada lifts out of its well, and its icon flies from
 * its art to its place beside "Palavra vale". `WordValue` counts the number up
 * from there. Another Dobro slides in behind the first, and its icon flies into
 * the first one's.
 */
export default function PlayedCardAnimation({
  event,
  before: liveBefore,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount: what the scene draws doesn't follow later views.
  const [scene] = useState(() => {
    const isDouble = event.kind === "doublePlayed";
    if (!isDouble && event.kind !== "allOrNothingPlayed") return null;
    const player = liveBefore?.players.find((p) => p.id === event.player);
    if (!liveBefore || !player) return null;
    const card = isDouble ? "double" : "all-or-nothing";
    const icon: ValueIcon = isDouble
      ? { place: "waiting", times: 2 }
      : { place: "bet", closed: false };
    const hand: HandChange = {
      index: player.hand.findIndex((c) => !c.faceDown && c.card === card),
      change: "out",
      held: player.hand.length - 1,
      waiting: waitingOf(player),
    };
    const second = isDouble && player.waitingDouble !== null;
    return { before: liveBefore, icon, hand, second };
  });
  const [boxes, setBoxes] = useState<{
    info: Box;
    from: Box;
    to: Box;
  } | null>(null);

  // Measure the real screen first, then draw the copies over it.
  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (reducedMotion() || !scene || !layer || !main) return onDone();
    const { icon, hand, second } = scene;
    const { info } = stageParts(main, layer);
    const mark = main.querySelector(`[data-part="icon-${icon.place}"]`);
    const card = pileOf(main, icon)?.firstElementChild;
    // The first one stays in the well it was held in, lifted.
    const from = second
      ? leftFrom(main, layer, hand.index, hand.held, hand.waiting)
      : card && toLayer(card, layer);
    if (!info || !mark || !from) return onDone();
    // Beside the number at its own size, which an earlier count may still hold large.
    const worth = mark.closest<HTMLElement>('[data-part="worth"]')!.style;
    const grow = worth.getPropertyValue("--grow");
    worth.setProperty("--grow", "1");
    setBoxes({ info, from: artOf(from), to: toLayer(mark, layer) });
    worth.setProperty("--grow", grow);
  }, [scene, onDone]);

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    if (!layer || !main || !scene || !boxes) return;
    const { play, after, stop } = timeline();
    const { icon, hand, second } = scene;
    const pile = pileOf(main, icon);

    if (second) {
      // The others close the gap, and grow from a hand of four or five.
      moveHand(play, main, layer, hand, 0, HAND_SLIDE);
      play(
        pile?.firstElementChild,
        [{ translate: "-16px 14px" }, { translate: "0 0" }],
        0,
        SECOND,
        out,
      );
    } else
      play(
        pile,
        [{ translate: `0 ${LIFTED}px` }, { translate: "0 0" }],
        0,
        LIFT,
        out,
      );
    // The second's "×4" is already there, in place of "×2": it pops at once.
    play(
      pile?.querySelector('[data-part="double-badge"]'),
      [
        { scale: second ? 0.6 : 0.4, opacity: second ? 1 : 0 },
        { scale: 1, opacity: 1 },
      ],
      second ? 0 : BADGE_AT,
      BADGE_POP,
      back,
    );

    const across = layer.querySelector('[data-part="flying-icon"]');
    const down = across?.firstElementChild;
    const art = down?.firstElementChild;
    // It rides up with the card, so its art is never drawn twice.
    if (!second)
      play(
        across,
        [{ transform: `translateY(${LIFTED}px)` }, { transform: "none" }],
        0,
        LIFT,
        out,
      );
    const [a, b] = [centre(boxes.from), centre(boxes.to)];
    // The longer way round the number: beside it first, when it comes from the left.
    const [acrossAt, downAt] = a.x < b.x ? [0, LAG] : [LAG, 0];
    play(
      across,
      [{ translate: `${a.x - b.x}px 0` }, { translate: "0 0" }],
      acrossAt,
      FLIGHT,
      io,
    );
    play(
      down,
      [{ translate: `0 ${a.y - b.y}px` }, { translate: "0 0" }],
      downAt,
      FLIGHT,
      io,
    );
    play(
      art,
      [{ scale: boxes.from.w / boxes.to.w }, { scale: 1 }],
      0,
      LANDS_AT,
      io,
    );
    play(art, [{ color: "var(--color-advantage-icon)" }, {}], GILD_AT, GILD);
    play(
      art?.querySelector('[data-part="icon-ground"]'),
      [{ opacity: 0 }, { opacity: 1 }],
      0,
      COVER,
    );

    // The copies give way to the real ones in the same frame. Opacity, not
    // visibility: the real ones can still be clicked.
    const mark = main.querySelector(`[data-part="icon-${icon.place}"]`);
    const real = second ? stageParts(main, layer).infoLine : mark;
    play(real, [{ opacity: 0 }, { opacity: 1 }], LANDS_AT, 0);
    for (const copy of [across, layer.querySelector('[data-part="before"]')])
      play(copy, [{ opacity: 1 }, { opacity: 0 }], LANDS_AT, 0);
    // On both, so the real one takes over in the middle of it.
    for (const el of [across, mark])
      track(play, el, { scale: 1 }, [
        [BUMP_AT, BUMP_UP, { scale: 1.22 }, out],
        [BUMP_AT + BUMP_UP, BUMP_DOWN, { scale: 1 }, io],
      ]);
    after(PLAYED, onDone);
    return stop;
  }, [scene, boxes, onDone]);

  return (
    <div ref={root} className="absolute inset-0">
      {scene && boxes && (
        <>
          {scene.second && (
            // The old line, with "×2" in the icon until the second one lands.
            <Before
              view={scene.before}
              parts={{ info: boxes.info, early: [] }}
            />
          )}
          <FlyingIcon icon={scene.icon} box={boxes.to} />
        </>
      )}
    </div>
  );
}

/** The played card in the stage's hand. */
const pileOf = (main: HTMLElement, { place }: ValueIcon) =>
  main.querySelector(
    `[data-part="${place === "waiting" ? "waiting-double" : "waiting-bet"}"]`,
  );
